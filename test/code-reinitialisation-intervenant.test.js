/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Code de réinitialisation émis par un intervenant au dossier (et refusé hors dossier). */

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { accorderLienDossier } from "../functions/lib/liens-dossier.js";
import { lireCompte } from "../functions/lib/journal-compte.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { codePour } from "../functions/lib/totp.js";
import { champsNom, solutionCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const MOT = "phrase-de-compte-solide";
const NOUVEAU = "phrase-nouvelle-de-compte";

function milieu(extra = {}) {
  return {
    DEMO_USER: "porte-demo",
    DEMO_PASS: "phrase-secrete-de-demonstration",
    SESSION_SECRET: "secret-de-session-pour-les-tests",
    ALTCHA_SECRET: "secret-altcha-pour-les-tests",
    PASSWORD_PEPPER: "poivre-de-test-distinct",
    ADMIN_USER: "responsable",
    ADMIN_PASS: "phrase-administration-distincte",
    ...extra,
  };
}

function emballerSqlite(db) {
  return {
    prepare(sql) {
      const fabriquer = (params) => ({
        bind(...nouveaux) { return fabriquer(nouveaux); },
        async run() {
          const info = db.prepare(sql).run(...params);
          return { success: true, meta: { changes: info.changes } };
        },
        async first() { return db.prepare(sql).get(...params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...params) }; },
      });
      return fabriquer([]);
    },
  };
}

async function deriver(motDePasse, selBase64) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(selBase64, "base64"), iterations: 100_000 }, cle, 256);
  return Buffer.from(bits).toString("hex");
}

const selAleatoire = () => Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");

function navigateur(env) {
  const pot = new Map();
  async function appel(chemin, { method = "GET", champs, json } = {}) {
    const entetes = new Headers({ Origin: ORIGINE });
    if (pot.size) entetes.set("Cookie", [...pot].map(([k, v]) => `${k}=${v}`).join("; "));
    let body;
    if (json) {
      body = JSON.stringify(json);
      entetes.set("Content-Type", "application/json");
    } else if (champs) {
      body = new URLSearchParams(champs);
      entetes.set("Content-Type", "application/x-www-form-urlencoded");
    }
    const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
    const reponse = await onRequest({ request, env, next: async () => new Response("demo ouverte"), waitUntil: () => {} });
    for (const ligne of reponse.headers.getSetCookie?.() ?? []) {
      const [paire] = ligne.split(";");
      const i = paire.indexOf("=");
      if (/Max-Age=0/i.test(ligne)) pot.delete(paire.slice(0, i));
      else pot.set(paire.slice(0, i), paire.slice(i + 1));
    }
    return { reponse, texte: await reponse.text(), statut: reponse.status, lieu: reponse.headers.get("location") };
  }
  return { appel };
}

async function demander(env, nav, { identifiant, role = "intervenant", nom = "Samir Benali", mot = MOT }) {
  const sel = selAleatoire();
  const champs = { ...champsNom(nom), identifiant, role, motif: "", sel, empreinte: await deriver(mot, sel), iterations: "100000", altcha: await solutionCaptcha(env) };
  let cle = null;
  if (role !== "membre") {
    const amorce = JSON.parse((await nav.appel("/connexion/2fa/amorce", { method: "POST" })).texte);
    cle = amorce.cle;
    Object.assign(champs, { jeton_2fa: amorce.jeton, code_2fa: await codePour(cle), conserve: "oui" });
  }
  const reponse = await nav.appel("/connexion/demande", { method: "POST", champs });
  assert.equal(reponse.statut, 200, reponse.texte.slice(0, 200));
  return { reponse, cle, compte: await creerStockage(env).parIdentifiant(identifiant) };
}

async function ouvrirAdmin(env, nav) {
  const entree = await nav.appel("/connexion", { method: "POST", champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin", altcha: await solutionCaptcha(env) } });
  assert.equal(entree.lieu, "/admin");
  const page = await nav.appel("/admin");
  return page.texte.match(/name="jeton" value="([^"]+)"/)[1];
}

async function approuver(env, compte) {
  const admin = navigateur(env);
  const jeton = await ouvrirAdmin(env, admin);
  await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
  return jeton;
}

async function connecterIntervenant(env, identifiant, cle, mot = MOT) {
  const nav = navigateur(env);
  const sel = (await creerStockage(env).parIdentifiant(identifiant)).sel;
  await nav.appel("/connexion", { method: "POST", champs: { identifiant, empreinte: await deriver(mot, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
  const entre = await nav.appel("/connexion/code", { method: "POST", champs: { code: await codePour(cle) } });
  assert.equal(entre.lieu, "/#/intervenant/tableau", entre.texte.slice(0, 200));
  return nav;
}

for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), ...extra }), db };
  };

  test(`[${mode}] intervenant au dossier : le code de réinitialisation est émis une fois, journalisé, utilisable`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { env } = fabrique();
    const usagerNav = navigateur(env);
    const { compte: usager } = await demander(env, usagerNav, { identifiant: "louise.m", role: "membre", nom: "Louise Martin" });
    const { compte: intervenant, cle } = await demander(env, navigateur(env), { identifiant: "samir@exemple.ca", nom: "Samir Benali" });
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const confirmer = (await admin.appel("/admin?onglet=comptes")).texte.match(/confirmer-courriel#([A-Za-z0-9_-]{43})/)?.[1];
    assert.ok(confirmer);
    await navigateur(env).appel("/confirmer-courriel", { method: "POST", champs: { jeton: confirmer } });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: usager.id } });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: intervenant.id } });
    await accorderLienDossier(env, intervenant.id, usager.id);
    t.mock.timers.tick(30_000);
    const session = await connecterIntervenant(env, "samir@exemple.ca", cle);
    const emission = await session.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(emission.statut, 200, emission.texte);
    const { ok, code } = JSON.parse(emission.texte);
    assert.equal(ok, true);
    assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
    const journal = await lireCompte(env, usager.id);
    assert.ok(journal.some((e) => e.evenement === "code_comptoir" && /Samir Benali/.test(e.detail)));
    assert.doesNotMatch(JSON.stringify(journal), new RegExp(code.replace("-", "\\-")));

    const seconde = await session.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(seconde.statut, 200);
    assert.notEqual(JSON.parse(seconde.texte).code, code, "un nouveau code remplace le précédent");

    const sel = selAleatoire();
    const usage = await usagerNav.appel("/connexion/code-reinitialisation", {
      method: "POST",
      champs: { identifiant: "louise.m", code: JSON.parse(seconde.texte).code, sel_nouveau: sel, empreinte_nouvelle: await deriver(NOUVEAU, sel), iterations: "100000" },
    });
    assert.match(usage.texte, /Mot de passe enregistré/);
  });

  test(`[${mode}] intervenant hors dossier, et organisme sans lien : 403`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { env } = fabrique();
    const { compte: usager } = await demander(env, navigateur(env), { identifiant: "louise.m", role: "membre", nom: "Louise Martin" });
    const { compte: auDossier, cle: cleDedans } = await demander(env, navigateur(env), { identifiant: "samir@exemple.ca", nom: "Samir Benali" });
    const { compte: horsDossier, cle: cleHors } = await demander(env, navigateur(env), { identifiant: "lea@exemple.ca", nom: "Lea Roy" });
    const { compte: organisme, cle: cleOrg } = await demander(env, navigateur(env), { identifiant: "halte@exemple.ca", nom: "Halte Relais" });
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const page = (await admin.appel("/admin?onglet=comptes")).texte;
    const jetons = [...page.matchAll(/confirmer-courriel#([A-Za-z0-9_-]{43})/g)].map((m) => m[1]);
    assert.equal(jetons.length, 3);
    for (const j of jetons) await navigateur(env).appel("/confirmer-courriel", { method: "POST", champs: { jeton: j } });
    for (const compte of [usager, auDossier, horsDossier, organisme]) {
      await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
    }
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "role", id: organisme.id, role: "organisme" } });
    await accorderLienDossier(env, auDossier.id, usager.id);
    t.mock.timers.tick(30_000);
    const sessionHors = await connecterIntervenant(env, "lea@exemple.ca", cleHors);
    const refuse = await sessionHors.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(refuse.statut, 403);
    assert.doesNotMatch(refuse.texte, /louise\.m|code/);

    const sessionOrg = await connecterIntervenant(env, "halte@exemple.ca", cleOrg);
    const refuseOrg = await sessionOrg.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(refuseOrg.statut, 403);

    const sessionOk = await connecterIntervenant(env, "samir@exemple.ca", cleDedans);
    assert.equal((await sessionOk.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } })).statut, 200);
  });

  test(`[${mode}] usager connecté : 403 ; sans session : 401`, async () => {
    const { env } = fabrique();
    const { compte: usager } = await demander(env, navigateur(env), { identifiant: "louise.m", role: "membre", nom: "Louise Martin" });
    await approuver(env, usager);
    const anonyme = await navigateur(env).appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(anonyme.statut, 401);
    const nav = navigateur(env);
    const sel = (await creerStockage(env).parIdentifiant("louise.m")).sel;
    const entree = await nav.appel("/connexion", { method: "POST", champs: { identifiant: "louise.m", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) } });
    assert.ok(entree.lieu && !/connexion/.test(entree.lieu), entree.lieu);
    const refuse = await nav.appel("/api/code-reinitialisation", { method: "POST", json: { identifiant: "louise.m" } });
    assert.equal(refuse.statut, 403);
  });
}
