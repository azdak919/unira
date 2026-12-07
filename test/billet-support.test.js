/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Billet de support sans session : même réponse, ALTCHA, limite, rattachement silencieux. */

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { listerBilletsSupport } from "../functions/lib/billets-support.js";
import { accorderLienDossier } from "../functions/lib/liens-dossier.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { codePour } from "../functions/lib/totp.js";
import { champsNom, solutionCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const MOT = "phrase-de-compte-solide";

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
  async function appel(chemin, { method = "GET", champs } = {}) {
    const entetes = new Headers({ Origin: ORIGINE });
    if (pot.size) entetes.set("Cookie", [...pot].map(([k, v]) => `${k}=${v}`).join("; "));
    let body;
    if (champs) {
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

async function ouvrirAdmin(env, nav) {
  const entree = await nav.appel("/connexion", { method: "POST", champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin", altcha: await solutionCaptcha(env) } });
  assert.equal(entree.lieu, "/admin");
  return (await nav.appel("/admin")).texte.match(/name="jeton" value="([^"]+)"/)[1];
}

const champsBillet = (env, extra = {}) => ({
  prenom: "Louise",
  nom_famille: "Martin",
  naissance_jour: "15",
  naissance_mois: "6",
  naissance_annee: "1990",
  joindre: "",
  moyen: "",
  message: "Je n’arrive plus à ouvrir mon compte.",
  altcha: undefined,
  ...extra,
});

for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), ...extra }) };
  };

  test(`[${mode}] billet de support : même réponse avec ou sans compte, visible à l’administration`, async () => {
    const { env } = fabrique();
    const page = await navigateur(env).appel("/connexion/support");
    assert.equal(page.statut, 200);
    assert.match(page.texte, /Ouvrir un billet de support/);
    assert.match(page.texte, /Dernier recours si vous n’avez pas de code ni de courriel/);
    assert.equal((page.texte.match(/class="notice"/g) || []).length, 1);
    assert.match(page.texte, /name="prenom"/);
    assert.match(page.texte, /name="nom_famille"/);
    assert.match(page.texte, /autocomplete="given-name"/);
    assert.match(page.texte, /autocomplete="family-name"/);
    assert.doesNotMatch(page.texte, /<label class="champ">Prénom et nom/);
    assert.match(page.texte, /name="moyen"/);
    assert.match(page.texte, />Autre</);
    assert.match(page.texte, /<label class="champ">Nom/);
    assert.doesNotMatch(page.texte, /Nom de famille/);
    assert.doesNotMatch(page.texte, /Coordonnées/);
    assert.match(page.texte, /class="champ champ-joindre"/);
    assert.match(page.texte, /data-libelle-joindre/);
    assert.match(page.texte, /fieldset class="joindre"/);

    const sansCompte = await navigateur(env).appel("/connexion/support", {
      method: "POST",
      champs: { ...champsBillet(), altcha: await solutionCaptcha(env) },
    });
    assert.equal(sansCompte.statut, 200);
    assert.match(sansCompte.texte, /Votre message a été reçu/);
    assert.doesNotMatch(sansCompte.texte, /aucun compte|introuvable|n’existe pas|Louise Martin/);

    const nav = navigateur(env);
    const sel = selAleatoire();
    const demande = await nav.appel("/connexion/demande", {
      method: "POST",
      champs: { ...champsNom("Louise Martin"), identifiant: "louise.m", role: "membre", motif: "", sel, empreinte: await deriver(MOT, sel), iterations: "100000", altcha: await solutionCaptcha(env) },
    });
    assert.equal(demande.statut, 200);
    const compte = await creerStockage(env).parIdentifiant("louise.m");
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });

    const avecCompte = await navigateur(env).appel("/connexion/support", {
      method: "POST",
      champs: { ...champsBillet(), moyen: "telephone", joindre: "555-1234", altcha: await solutionCaptcha(env) },
    });
    assert.equal(avecCompte.statut, 200);
    assert.equal(avecCompte.texte.replace(/\s+/g, " ").includes("Votre message a été reçu"), true);
    // La page de succès d’un compte existant est la même que sans compte.
    assert.equal(avecCompte.texte.includes("Votre message a été reçu"), sansCompte.texte.includes("Votre message a été reçu"));

    const billets = await listerBilletsSupport(env);
    assert.equal(billets.length, 2);
    const rattache = billets.find((b) => b.compte_id);
    const libre = billets.find((b) => !b.compte_id);
    assert.ok(libre, "sans compte : pas de rattachement");
    assert.equal(rattache.compte_id, compte.id);
    assert.equal(rattache.joindre, "555-1234");
    assert.equal(rattache.moyen, "telephone");
    assert.equal(rattache.prenom, "Louise");
    assert.equal(rattache.nom_famille, "Martin");

    const journal = await admin.appel("/admin?onglet=journal");
    assert.match(journal.texte, /Billet de support ouvert/);
    assert.match(journal.texte, /Louise Martin/);
    assert.match(journal.texte, /dossier rattaché/);
  });

  test(`[${mode}] billet de support : champs incomplets refusés, l’intervenant au dossier voit le billet rattaché`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { env } = fabrique();
    const incomplet = await navigateur(env).appel("/connexion/support", {
      method: "POST",
      champs: { prenom: "A", nom_famille: "", naissance_jour: "15", naissance_mois: "6", naissance_annee: "1990", message: "abc", altcha: await solutionCaptcha(env) },
    });
    assert.equal(incomplet.statut, 400);

    const nav = navigateur(env);
    const selU = selAleatoire();
    await nav.appel("/connexion/demande", {
      method: "POST",
      champs: { ...champsNom("Louise Martin"), identifiant: "louise.m", role: "membre", motif: "", sel: selU, empreinte: await deriver(MOT, selU), iterations: "100000", altcha: await solutionCaptcha(env) },
    });
    const usager = await creerStockage(env).parIdentifiant("louise.m");
    const selI = selAleatoire();
    const amorce = JSON.parse((await nav.appel("/connexion/2fa/amorce", { method: "POST" })).texte);
    await nav.appel("/connexion/demande", {
      method: "POST",
      champs: {
        ...champsNom("Samir Benali"), identifiant: "samir@exemple.ca", role: "intervenant", motif: "",
        sel: selI, empreinte: await deriver(MOT, selI), iterations: "100000", altcha: await solutionCaptcha(env),
        jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "oui",
      },
    });
    const intervenant = await creerStockage(env).parIdentifiant("samir@exemple.ca");
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const lien = (await admin.appel("/admin?onglet=comptes")).texte.match(/confirmer-courriel#([A-Za-z0-9_-]{43})/)?.[1];
    await navigateur(env).appel("/confirmer-courriel", { method: "POST", champs: { jeton: lien } });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: usager.id } });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: intervenant.id } });
    await accorderLienDossier(env, intervenant.id, usager.id);
    t.mock.timers.tick(30_000);
    await navigateur(env).appel("/connexion/support", {
      method: "POST",
      champs: { ...champsBillet(), altcha: await solutionCaptcha(env) },
    });

    const session = navigateur(env);
    const sel = (await creerStockage(env).parIdentifiant("samir@exemple.ca")).sel;
    await session.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    await session.appel("/connexion/code", { method: "POST", champs: { code: await codePour(amorce.cle) } });
    const liste = await session.appel("/api/billets-support");
    assert.equal(liste.statut, 200);
    const corps = JSON.parse(liste.texte);
    assert.equal(corps.billets.length, 1);
    assert.equal(corps.billets[0].nom, "Louise Martin");
    assert.equal(corps.billets[0].naissance, undefined, "la date de naissance n’est pas renvoyée à l’intervenant");
  });
}
