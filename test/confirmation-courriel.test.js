/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Confirmation du courriel (tous sauf usager) : jeton à usage unique haché en D1, expiration de 24 h,
   renvois limités, approbation bloquée tant que le courriel n’est pas confirmé, changement de courriel
   appliqué seulement au clic sur le lien, avis à l’ancienne adresse, journal du compte.
   Chaque test tourne en mémoire et avec D1 (SQLite). */

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { DUREE_LIEN_MS, confirmationRequise, demanderChangement, emettreLien, etatCourriel, masquerCourriel, renvoiPermis } from "../functions/lib/confirmation-courriel.js";
import { lireCompte } from "../functions/lib/journal-compte.js";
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

// Courriels « envoyés » : un faux fetch remplace l’API du fournisseur.
function boite() {
  const envois = [];
  const effectuer = async (url, init) => {
    envois.push({ url, corps: JSON.parse(init.body) });
    return new Response("{}", { status: 200 });
  };
  return { envois, effectuer };
}

function navigateur(env, effectuer) {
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
    const reponse = await onRequest({ request, env, next: async () => new Response("demo ouverte"), fetch: effectuer, waitUntil: () => {} });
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

async function demander(env, nav, { identifiant, role = "intervenant", mot = MOT }) {
  const sel = selAleatoire();
  const champs = { ...champsNom("Samir Benali"), identifiant, role, motif: "", sel, empreinte: await deriver(mot, sel), iterations: "100000", altcha: await solutionCaptcha(env) };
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

function lienDans(texte) {
  return texte.match(/https:\/\/unira\.exemple\/confirmer-courriel#([A-Za-z0-9_-]{43})/)?.[1] ?? null;
}

for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), ...extra }), db };
  };

  test(`[${mode}] demande d’intervenant : lien unique, haché, approbation bloquée jusqu’à la confirmation`, async () => {
    const { env, db } = fabrique();
    const nav = navigateur(env);
    const { reponse, compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    assert.match(reponse.texte, /Confirmez votre courriel avec le lien reçu/);
    assert.equal(etatCourriel(compte), "non_confirme");
    assert.equal(confirmationRequise(compte), true);
    // Le lien n’est jamais montré à la personne.
    assert.equal(lienDans(reponse.texte), null);

    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const liste = await admin.appel("/admin?onglet=comptes");
    assert.match(liste.texte, /data-etat="non_confirme">Non confirmé/);
    assert.match(liste.texte, /value="approuver" disabled>Approuver/);
    const brut = lienDans(liste.texte);
    assert.ok(brut, "mode démo : le lien actif est dans la liste admin");
    if (db) {
      const lignes = db.prepare("SELECT empreinte, lien_demo FROM jetons_courriel").all();
      assert.equal(lignes.length, 1);
      assert.match(lignes[0].empreinte, /^[0-9a-f]{64}$/);
      assert.notEqual(lignes[0].empreinte, brut);
    }
    const refuse = await admin.appel("/admin", { method: "POST", champs: { jeton, id: compte.id, action: "approuver", onglet: "comptes" } });
    assert.equal(refuse.statut, 400);
    assert.match(refuse.texte, /pas encore confirmé/);
    assert.equal((await creerStockage(env).parId(compte.id)).statut, "en_attente");

    const page = await nav.appel("/confirmer-courriel");
    assert.match(page.texte, /Confirmer votre courriel/);
    assert.match(page.texte, /src="\/js\/confirmer-courriel\.js"/);
    assert.equal((await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: "x".repeat(43) } })).statut, 400);
    const ok = await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: brut } });
    assert.equal(ok.statut, 200);
    assert.match(ok.texte, /Courriel confirmé/);
    assert.match(ok.texte, /samir@exemple\.ca/);
    const encore = await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: brut } });
    assert.equal(encore.statut, 400);
    assert.match(encore.texte, /Lien expiré ou déjà utilisé/);

    const apres = await admin.appel("/admin?onglet=comptes");
    assert.match(apres.texte, /data-etat="confirme">Confirmé/);
    assert.equal(lienDans(apres.texte), null);
    assert.equal((await admin.appel("/admin", { method: "POST", champs: { jeton, id: compte.id, action: "approuver", onglet: "comptes" } })).statut, 303);
    const journal = await lireCompte(env, compte.id);
    assert.ok(journal.some((e) => e.evenement === "courriel_lien_envoye"));
    assert.ok(journal.some((e) => e.evenement === "courriel_confirme"));
  });

  test(`[${mode}] usager : aucun lien, approbation directe`, async () => {
    const { env } = fabrique();
    const nav = navigateur(env);
    const { reponse, compte } = await demander(env, nav, { identifiant: "louise", role: "membre" });
    assert.match(reponse.texte, /dès qu’elle aura été approuvée/);
    assert.equal(confirmationRequise(compte), false);
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const liste = await admin.appel("/admin?onglet=comptes");
    assert.doesNotMatch(liste.texte, /class="meta ligne-courriel"/);
    assert.equal((await admin.appel("/admin", { method: "POST", champs: { jeton, id: compte.id, action: "approuver", onglet: "comptes" } })).statut, 303);
  });

  test(`[${mode}] avec un fournisseur : le lien part par courriel, rien n’est gardé en clair ; expiration de 24 h`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env, db } = fabrique({ RESEND_API_KEY: "cle-de-test", COURRIEL_EXPEDITEUR: "Unira <avis@unira.exemple>" });
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const lien = envois.find((e) => e.corps.to.includes("samir@exemple.ca"));
    assert.ok(lien, "le lien part à l’adresse demandée");
    assert.equal(lien.url, "https://api.resend.com/emails");
    assert.match(lien.corps.subject, /confirmez votre courriel/);
    const brut = lienDans(lien.corps.text);
    assert.ok(brut);
    if (db) {
      const contenu = JSON.stringify(db.prepare("SELECT * FROM jetons_courriel").all());
      assert.ok(!contenu.includes(brut), "le jeton brut n’est pas en base");
      assert.match(contenu, /"lien_demo":null/);
    }
    const admin = navigateur(env, effectuer);
    await ouvrirAdmin(env, admin);
    assert.equal(lienDans((await admin.appel("/admin?onglet=comptes")).texte), null);
    t.mock.timers.tick(DUREE_LIEN_MS + 1000);
    const tard = await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: brut } });
    assert.equal(tard.statut, 400);
    assert.equal(etatCourriel(await creerStockage(env).parId(compte.id)), "non_confirme");
  });

  test(`[${mode}] envoi refusé par le service (domaine pas encore vérifié) : le lien reste à l’administration`, async () => {
    const refus = async () => new Response("{\"message\":\"domain not verified\"}", { status: 403 });
    const { env } = fabrique({ RESEND_API_KEY: "cle-de-test", COURRIEL_EXPEDITEUR: "Unira <avis@unira.exemple>" });
    const nav = navigateur(env, refus);
    const { reponse } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    assert.equal(reponse.statut, 200);
    const admin = navigateur(env, refus);
    await ouvrirAdmin(env, admin);
    const brut = lienDans((await admin.appel("/admin?onglet=comptes")).texte);
    assert.ok(brut, "le lien de confirmation est visible dans l’administration");
  });

  test(`[${mode}] compte en attente : renvoi depuis la connexion, limité`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env } = fabrique({ RESEND_API_KEY: "cle-de-test" });
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const sel = JSON.parse((await nav.appel("/connexion/sel?identifiant=samir@exemple.ca")).texte).sel;
    // Sans le bon mot de passe : pas de renvoi possible.
    const mauvais = await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: "ab".repeat(32), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    assert.doesNotMatch(mauvais.texte, /Renvoyer le lien/);
    assert.equal((await navigateur(env, effectuer).appel("/connexion/renvoyer-lien", { method: "POST" })).statut, 401);
    const bon = await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    assert.match(bon.texte, /en attente d’approbation/);
    assert.match(bon.texte, /Non confirmé/);
    assert.match(bon.texte, /action="\/connexion\/renvoyer-lien"/);
    // Trop tôt (moins de 60 s depuis le lien de la demande).
    assert.match((await nav.appel("/connexion/renvoyer-lien", { method: "POST" })).texte, /Trop de renvois/);
    t.mock.timers.tick(61_000);
    const renvoi = await nav.appel("/connexion/renvoyer-lien", { method: "POST" });
    assert.match(renvoi.texte, /Lien de confirmation renvoyé/);
    const liens = envois.filter((e) => e.corps.to.includes("samir@exemple.ca"));
    assert.equal(liens.length, 2);
    const [premier, second] = liens.map((e) => lienDans(e.corps.text));
    assert.notEqual(premier, second);
    // L’ancien lien devient caduc dès qu’un nouveau part.
    assert.equal((await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: premier } })).statut, 400);
    t.mock.timers.tick(61_000);
    assert.match((await nav.appel("/connexion/renvoyer-lien", { method: "POST" })).texte, /Lien de confirmation renvoyé/);
    t.mock.timers.tick(61_000);
    // Trois liens dans l’heure : le quatrième attend.
    assert.match((await nav.appel("/connexion/renvoyer-lien", { method: "POST" })).texte, /Trop de renvois/);
    assert.ok((await lireCompte(env, compte.id)).filter((e) => e.evenement === "courriel_lien_envoye").length === 3);
  });

  test(`[${mode}] changement de courriel : appliqué au clic seulement, avis à l’ancienne adresse, annulation`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env } = fabrique({ RESEND_API_KEY: "cle-de-test" });
    const nav = navigateur(env, effectuer);
    const { compte, cle } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const premier = lienDans(envois[envois.length - 1].corps.text);
    assert.equal((await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: premier } })).statut, 200);
    const stockage = creerStockage(env);
    await stockage.decider(compte.id, "approuve", Date.now());
    t.mock.timers.tick(30_000);
    const sel = (await stockage.parId(compte.id)).sel;
    await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    const entre = await nav.appel("/connexion/code", { method: "POST", champs: { code: await codePour(cle) } });
    assert.equal(entre.lieu, "/#/intervenant/tableau");

    const profil = await nav.appel("/compte");
    assert.match(profil.texte, /samir@exemple\.ca/);
    assert.match(profil.texte, /data-etat-courriel="confirme">Confirmé/);
    const pageCourriel = await nav.appel("/compte/courriel");
    assert.match(pageCourriel.texte, /Nouveau courriel/);
    assert.doesNotMatch(pageCourriel.texte, /Renvoyer le lien/);

    t.mock.timers.tick(61_000);
    const champs = async (identifiant) => ({ identifiant, empreinte_actuelle: await deriver(MOT, sel), code: await codePour(cle) });
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("pas-un-courriel") })).statut, 400);
    t.mock.timers.tick(30_000);
    const demande = await nav.appel("/compte/courriel", { method: "POST", champs: await champs("samir.nouveau@exemple.ca") });
    assert.equal(demande.statut, 200);
    assert.match(demande.texte, /Lien envoyé à la nouvelle adresse/);
    assert.match(demande.texte, /En attente de confirmation/);
    assert.match(demande.texte, /Renvoyer le lien/);
    assert.match(demande.texte, /Annuler la demande/);
    // L’ancienne adresse reste active, et la session aussi.
    let ligne = await stockage.parId(compte.id);
    assert.equal(ligne.identifiant, "samir@exemple.ca");
    assert.equal(ligne.courriel_attente, "samir.nouveau@exemple.ca");
    assert.equal((await nav.appel("/compte")).statut, 200);
    assert.match((await nav.appel("/compte")).texte, /data-etat-courriel="attente">En attente de confirmation/);
    const avis = envois.find((e) => e.corps.to.includes("samir@exemple.ca") && /changement de courriel demandé/.test(e.corps.subject));
    assert.ok(avis, "avis à l’ancienne adresse");
    assert.match(avis.corps.text, /s•••@exemple\.ca/);
    assert.doesNotMatch(avis.corps.text, /confirmer-courriel/);
    const versNouvelle = envois.filter((e) => e.corps.to.includes("samir.nouveau@exemple.ca"));
    assert.equal(versNouvelle.length, 1);

    // Annuler : la nouvelle adresse et son lien tombent.
    const lienAnnule = lienDans(versNouvelle[0].corps.text);
    const annule = await nav.appel("/compte/courriel", { method: "POST", champs: { action: "annuler" } });
    assert.match(annule.texte, /Demande annulée/);
    assert.equal((await stockage.parId(compte.id)).courriel_attente, "");
    assert.equal((await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienAnnule } })).statut, 400);

    t.mock.timers.tick(61_000);
    await nav.appel("/compte/courriel", { method: "POST", champs: await champs("samir.nouveau@exemple.ca") });
    const lienFinal = lienDans(envois.filter((e) => e.corps.to.includes("samir.nouveau@exemple.ca")).pop().corps.text);
    const fait = await navigateur(env, effectuer).appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienFinal } });
    assert.equal(fait.statut, 200);
    assert.match(fait.texte, /Courriel modifié/);
    ligne = await stockage.parId(compte.id);
    assert.equal(ligne.identifiant, "samir.nouveau@exemple.ca");
    assert.equal(ligne.courriel_attente, "");
    assert.equal(etatCourriel(ligne), "confirme");
    // Le courriel a changé : les sessions ouvertes tombent.
    assert.equal((await nav.appel("/compte")).statut, 302);
    const journal = (await lireCompte(env, compte.id)).map((e) => e.evenement);
    for (const evenement of ["courriel_changement_demande", "courriel_changement_annule", "courriel_modifie", "courriel_confirme"]) {
      assert.ok(journal.includes(evenement), evenement);
    }
  });

  test(`[${mode}] un compte approuvé non confirmé renvoie le lien depuis son profil`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { env } = fabrique();
    const nav = navigateur(env);
    const { compte, cle } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const stockage = creerStockage(env);
    await stockage.decider(compte.id, "approuve", Date.now());
    t.mock.timers.tick(30_000);
    const sel = (await stockage.parId(compte.id)).sel;
    await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    await nav.appel("/connexion/code", { method: "POST", champs: { code: await codePour(cle) } });
    const page = await nav.appel("/compte/courriel");
    assert.match(page.texte, /Non confirmé/);
    assert.match(page.texte, /Renvoyer le lien/);
    t.mock.timers.tick(61_000);
    const renvoi = await nav.appel("/compte/courriel", { method: "POST", champs: { action: "renvoyer" } });
    assert.equal(renvoi.statut, 200);
    assert.match(renvoi.texte, /Lien de confirmation envoyé/);
    // Mode démo : le lien n’est jamais affiché à la personne.
    assert.equal(lienDans(renvoi.texte), null);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: { action: "renvoyer" } })).statut, 429);
  });
}

test("renvois : un lien confirmé ne compte pas, le délai de 60 s vise la même adresse", async () => {
  const env = milieu();
  const stockage = creerStockage(env);
  const id = crypto.randomUUID();
  await stockage.inserer({ id, nom: "Camille Roy", identifiant: "camille@exemple.ca", role: "intervenant", sel: selAleatoire(), iterations: 100_000, passe_hmac: "x", statut: "approuve", cree_le: 1 });
  const t0 = 1_800_000_000_000;
  const compte = await stockage.parId(id);
  assert.equal((await emettreLien(env, { compte, origine: ORIGINE, maintenant: t0 })).ok, true);
  assert.equal(await renvoiPermis(env, id, t0 + 10_000, "camille@exemple.ca"), false);
  // Changement vers une autre adresse juste après : permis.
  const changement = await demanderChangement(env, { compte, nouvelle: "camille.roy@exemple.ca", origine: ORIGINE, maintenant: t0 + 10_000 });
  assert.equal(changement.ok, true);
  assert.equal(await renvoiPermis(env, id, t0 + 20_000, "camille.roy@exemple.ca"), false);
  assert.equal(await renvoiPermis(env, id, t0 + 80_000, "camille.roy@exemple.ca"), true);
  // Trois liens non utilisés dans l’heure : refus.
  assert.equal((await emettreLien(env, { compte, genre: "changement", adresse: "camille.roy@exemple.ca", origine: ORIGINE, maintenant: t0 + 80_000 })).ok, true);
  assert.equal(await renvoiPermis(env, id, t0 + 200_000, "camille.roy@exemple.ca"), false);
  assert.equal(await renvoiPermis(env, id, t0 + 61 * 60_000, "camille.roy@exemple.ca"), true);
});

test("l’adresse de l’avis est masquée", () => {
  assert.equal(masquerCourriel("samir.nouveau@exemple.ca"), "s•••@exemple.ca");
  assert.equal(masquerCourriel("pas-un-courriel"), "");
});

/* Accès perdus : mot de passe oublié, demande d’aide, avis de sécurité, approbation annoncée. */
for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), RESEND_API_KEY: "cle-de-test", COURRIEL_EXPEDITEUR: "Unira <avis@unira.exemple>", ADMIN_COURRIEL: "admin@unira.exemple", ...extra }), db };
  };
  const lienOubli = (texte) => texte.match(/https:\/\/unira\.exemple\/reinitialiser-acces#([A-Za-z0-9_-]{43})/)?.[1] ?? null;

  test(`[${mode}] approbation annoncée, mot de passe oublié sans dévoiler les comptes, double authentification gardée, avis de sécurité`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const nav = navigateur(env, effectuer);
    const { compte, cle } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const confirmation = envois.find((e) => /confirmez votre courriel/.test(e.corps.subject));
    await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienDans(confirmation.corps.text) } });
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
    const approuve = envois.find((e) => /votre compte est approuvé/.test(e.corps.subject));
    assert.ok(approuve, "la personne apprend que son compte est approuvé");
    assert.deepEqual(approuve.corps.to, ["samir@exemple.ca"]);
    assert.match(approuve.corps.text, /https:\/\/unira\.exemple\/connexion/);

    // Page et lien sur la connexion.
    assert.match((await nav.appel("/connexion")).texte, /href="\/connexion\/oubli">Mot de passe oublié \?<\/a>/);
    assert.match((await nav.appel("/connexion/oubli")).texte, /<h1>Mot de passe oublié<\/h1>/);
    // Sans antirobot : refusé, rien ne part.
    const avant = envois.length;
    assert.equal((await nav.appel("/connexion/oubli/courriel", { method: "POST", champs: { courriel: "samir@exemple.ca" } })).statut, 400);
    assert.equal(envois.length, avant);
    // Compte inconnu et compte réel : même réponse.
    const inconnu = await nav.appel("/connexion/oubli/courriel", { method: "POST", champs: { courriel: "personne@exemple.ca", altcha: await solutionCaptcha(env) } });
    const connu = await nav.appel("/connexion/oubli/courriel", { method: "POST", champs: { courriel: "Samir@Exemple.ca", altcha: await solutionCaptcha(env) } });
    assert.equal(inconnu.statut, 200);
    assert.equal(inconnu.texte, connu.texte);
    const oubli = envois.filter((e) => /choisir un nouveau mot de passe/.test(e.corps.subject));
    assert.equal(oubli.length, 1, "un seul lien, au compte réel");
    assert.deepEqual(oubli[0].corps.to, ["samir@exemple.ca"]);
    assert.match(oubli[0].corps.text, /double authentification ne change pas/);
    const brut = lienOubli(oubli[0].corps.text);
    assert.ok(brut);
    // L’ancien mot de passe marche encore tant que le lien n’est pas utilisé.
    assert.equal((await creerStockage(env).parId(compte.id)).totp_actif, 1);

    const NOUVEAU = "nouvelle-phrase-tres-solide";
    const sel = selAleatoire();
    const fait = await nav.appel("/reinitialiser-acces", { method: "POST", champs: { jeton: brut, sel_nouveau: sel, empreinte_nouvelle: await deriver(NOUVEAU, sel), iterations: "100000" } });
    assert.match(fait.texte, /Mot de passe enregistré/);
    const apres = await creerStockage(env).parId(compte.id);
    assert.equal(apres.totp_actif, 1, "la double authentification reste");
    assert.ok((await lireCompte(env, compte.id)).some((e) => /mot de passe oublié/.test(e.detail)));
    const avis = envois.find((e) => /avis de sécurité/.test(e.corps.subject));
    assert.ok(avis, "avis de sécurité après le changement");
    assert.match(avis.corps.text, /mot de passe de votre compte Unira a été changé/);
    assert.doesNotMatch(avis.corps.text, /https?:\/\//, "jamais de lien dans un avis de sécurité");
    // Connexion : nouveau mot de passe, puis le code demandé.
    const selCompte = JSON.parse((await nav.appel(`/connexion/sel?identifiant=samir%40exemple.ca`)).texte).sel;
    const entree = await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(NOUVEAU, selCompte), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) } });
    assert.equal(entree.lieu, "/connexion/code");
    void cle;
  });

  test(`[${mode}] demande d’aide pour se connecter : à l’administration, consignée, champs vérifiés`, async () => {
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const nav = navigateur(env, effectuer);
    assert.match((await nav.appel("/connexion/aide")).texte, /Je n’ai plus mon téléphone ni mes codes de secours/);
    const vide = await nav.appel("/connexion/aide", { method: "POST", champs: { prenom: "", nom_famille: "", joindre: "", situation: "courriel", altcha: await solutionCaptcha(env) } });
    assert.equal(vide.statut, 400);
    const ok = await nav.appel("/connexion/aide", { method: "POST", champs: { prenom: "Louise", nom_famille: "Martin", moyen: "telephone", joindre: "819 555-0101", situation: "telephone", precision: "Téléphone volé", altcha: await solutionCaptcha(env) } });
    assert.equal(ok.statut, 200);
    assert.match(ok.texte, /Demande envoyée/);
    const message = envois.find((e) => /demande d’aide pour se connecter/.test(e.corps.subject));
    assert.ok(message);
    assert.deepEqual(message.corps.to, ["admin@unira.exemple"]);
    assert.match(message.corps.text, /Prénom : Louise/);
    assert.match(message.corps.text, /Nom de famille : Martin/);
    assert.match(message.corps.text, /Téléphone · 819 555-0101/);
    assert.match(message.corps.text, /Vérifiez l’identité avant d’agir/);
    const admin = navigateur(env, effectuer);
    await ouvrirAdmin(env, admin);
    assert.match((await admin.appel("/admin?onglet=journal")).texte, /Demande d’aide pour se connecter/);
  });
}

test("favicon et icônes : cache d’un jour ; le reste du site reste en no-store", async () => {
  const env = milieu();
  for (const chemin of ["/favicon.ico", "/favicon.svg", "/icones/apple-touch-icon.png"]) {
    const reponse = await onRequest({ request: new Request(`${ORIGINE}${chemin}`), env, next: async () => new Response("x", { headers: { "Content-Type": "image/x-icon" } }) });
    assert.equal(reponse.headers.get("Cache-Control"), "public, max-age=86400", chemin);
  }
  const page = await onRequest({ request: new Request(`${ORIGINE}/connexion`), env, next: async () => new Response("x") });
  assert.equal(page.headers.get("Cache-Control"), "no-store");
});

/* Cycle de vie des comptes et code de réinitialisation. */
import { balayerComptes, CYCLE_COMPTES } from "../functions/lib/cycle-comptes.js";

for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), RESEND_API_KEY: "cle-de-test", COURRIEL_EXPEDITEUR: "Unira <avis@unira.exemple>", ...extra }), db };
  };
  const JOUR = 24 * 60 * 60 * 1000;

  test(`[${mode}] cycle de vie : rappel unique, désactivation à 180 jours, suppression à 12 mois avec purge du journal`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    const confirmation = envois.find((e) => /confirmez votre courriel/.test(e.corps.subject));
    await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienDans(confirmation.corps.text) } });
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
    // Une demande jamais traitée.
    const autre = navigateur(env, effectuer);
    const { compte: attente } = await demander(env, autre, { identifiant: "lea@exemple.ca" });
    const stockage = creerStockage(env);
    const origine = ORIGINE;

    // 89 jours : rien. 149 jours : la demande jamais traitée (90 jours et plus) est supprimée.
    t.mock.timers.tick(89 * JOUR);
    assert.deepEqual(await balayerComptes(env, { origine, effectuer }), { rappels: 0, desactives: 0, supprimes: 0 });
    t.mock.timers.tick(60 * JOUR);
    assert.deepEqual(await balayerComptes(env, { origine, effectuer }), { rappels: 0, desactives: 0, supprimes: 1 });
    assert.equal(await stockage.parId(attente.id), null);
    // 151 jours : un rappel, une seule fois.
    t.mock.timers.tick(2 * JOUR);
    assert.equal((await balayerComptes(env, { origine, effectuer })).rappels, 1);
    assert.equal((await balayerComptes(env, { origine, effectuer })).rappels, 0);
    const rappel = envois.filter((e) => /sera désactivé faute d’utilisation/.test(e.corps.subject));
    assert.equal(rappel.length, 1);
    assert.deepEqual(rappel[0].corps.to, ["samir@exemple.ca"]);
    assert.equal((await stockage.parId(compte.id)).statut, "approuve");
    // 181 jours : désactivé.
    t.mock.timers.tick(30 * JOUR);
    assert.deepEqual(await balayerComptes(env, { origine, effectuer }), { rappels: 0, desactives: 1, supprimes: 0 });
    assert.equal((await stockage.parId(compte.id)).statut, "revoque");
    assert.ok((await lireCompte(env, compte.id)).some((e) => e.evenement === "desactivation_inactivite"));
    // 12 mois plus tard : supprimé, et le journal ne contient plus son courriel ni son nom.
    t.mock.timers.tick(CYCLE_COMPTES.conservationJours * JOUR);
    assert.equal((await balayerComptes(env, { origine, effectuer })).supprimes, 1);
    assert.equal(await stockage.parId(compte.id), null);
    const relecture = navigateur(env, effectuer);
    await ouvrirAdmin(env, relecture);
    const journal = (await relecture.appel("/admin?onglet=journal")).texte;
    assert.match(journal, /Journal/);
    assert.doesNotMatch(journal, /samir@exemple\.ca|lea@exemple\.ca|Samir Benali/);
    assert.match(journal, /Cycle de vie automatique/);
    assert.match(journal, /compte supprimé/);
  });

  test(`[${mode}] cycle de vie : l’administration et les comptes actifs ne sont jamais touchés`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienDans(envois[0].corps.text) } });
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "donner_admin", id: compte.id } });
    t.mock.timers.tick(400 * JOUR);
    assert.deepEqual(await balayerComptes(env, { origine: ORIGINE, effectuer }), { rappels: 0, desactives: 0, supprimes: 0 });
    assert.equal((await creerStockage(env).parId(compte.id)).statut, "approuve");
  });

  test(`[${mode}] code de réinitialisation : compte sans courriel, code unique de 24 h, lié au compte`, async () => {
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "louise.m", role: "membre" });
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: compte.id } });
    const ficheCode = (await admin.appel(`/admin?onglet=comptes&compte=${compte.id}`)).texte;
    assert.match(ficheCode, /Obtenir le code de réinitialisation/);
    const page = await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "reinitialiser_acces", id: compte.id } });
    const code = page.texte.match(/class="code-remis"><strong>([A-Z0-9]{4}-[A-Z0-9]{4})<\/strong>/)?.[1];
    assert.ok(code, "le code est montré une fois à l’administration");
    assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
    assert.doesNotMatch((await admin.appel(`/admin?onglet=comptes&compte=${compte.id}`)).texte, new RegExp(code), "plus affiché ensuite");

    const oubli = await nav.appel("/connexion/oubli");
    assert.match(oubli.texte, /action="\/connexion\/code-reinitialisation"/);
    assert.match(oubli.texte, /Code de réinitialisation/);
    assert.match(oubli.texte, /href="\/connexion\/oubli\/courriel">Recevoir un lien par courriel/);
    assert.match(oubli.texte, /href="\/connexion\/support">Ouvrir un billet de support/);
    const ancienne = await nav.appel("/connexion/code-comptoir");
    assert.equal(ancienne.statut, 302);
    assert.equal(ancienne.lieu, "/connexion/code-reinitialisation");
    const NOUVEAU = "phrase-du-comptoir-solide";
    const essai = async (identifiant, c) => {
      const sel = selAleatoire();
      return nav.appel("/connexion/code-reinitialisation", { method: "POST", champs: { identifiant, code: c, sel_nouveau: sel, empreinte_nouvelle: await deriver(NOUVEAU, sel), iterations: "100000" } });
    };
    assert.equal((await essai("louise.m", "ABCD-EFGH")).statut, 400);
    // Le code ne marche que pour son compte.
    const { compte: autre } = await demander(env, navigateur(env, effectuer), { identifiant: "paul.r", role: "membre" });
    await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "comptes", action: "approuver", id: autre.id } });
    assert.equal((await essai("paul.r", code)).statut, 400);
    const ok = await essai("louise.m", code.toLowerCase().replace("-", " "));
    assert.match(ok.texte, /Mot de passe enregistré/);
    assert.ok((await lireCompte(env, compte.id)).some((e) => /code de réinitialisation/.test(e.detail)));
    assert.equal((await essai("louise.m", code)).statut, 400, "une seule fois");
    // Connexion avec le nouveau mot de passe.
    const sel = JSON.parse((await nav.appel("/connexion/sel?identifiant=louise.m")).texte).sel;
    const entree = await nav.appel("/connexion", { method: "POST", champs: { identifiant: "louise.m", empreinte: await deriver(NOUVEAU, sel), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) } });
    assert.ok(entree.lieu && !/connexion\?/.test(entree.lieu), `connexion acceptée (${entree.lieu} ${entree.statut})`);
  });
}

/* Administration : cadre (menu, fil d’Ariane, palette) et expiration de la session. */
test("administration : 15 minutes sans activité ferment la session de secours, l’activité la prolonge, 8 h au plus", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
  const env = milieu();
  const nav = navigateur(env);
  await ouvrirAdmin(env, nav);
  const MIN = 60 * 1000;
  t.mock.timers.tick(10 * MIN);
  assert.equal((await nav.appel("/admin")).statut, 200);
  t.mock.timers.tick(10 * MIN);
  assert.equal((await nav.appel("/admin")).statut, 200, "prolongée par l’activité");
  t.mock.timers.tick(16 * MIN);
  const expiree = await nav.appel("/admin");
  assert.equal(expiree.lieu, "/connexion?acces=admin&session=expiree");
  assert.ok(expiree.reponse.headers.getSetCookie().some((c) => /Max-Age=0/.test(c)), "cookie effacé");
  assert.match((await nav.appel("/connexion?acces=admin&session=expiree")).texte, /déconnecté pour protéger vos informations/);

  // Plafond de 8 heures, même avec de l’activité.
  await ouvrirAdmin(env, nav);
  let minutes = 0;
  let lieu = null;
  while (minutes < 9 * 60 && !lieu) {
    t.mock.timers.tick(14 * MIN);
    minutes += 14;
    lieu = (await nav.appel("/admin")).lieu;
  }
  assert.equal(lieu, "/connexion?acces=admin&session=expiree");
  assert.ok(minutes > 8 * 60 && minutes <= 8 * 60 + 14, `fermée à ${minutes} min`);
});

for (const mode of ["memoire", "d1"]) {
  test(`[${mode}] administration ouverte par un compte : elle se ferme avec la session du compte`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    const env = milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), RESEND_API_KEY: "cle-de-test" });
    const nav = navigateur(env, effectuer);
    const { compte, cle } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienDans(envois[envois.length - 1].corps.text) } });
    const stockage = creerStockage(env);
    await stockage.decider(compte.id, "approuve", Date.now());
    await stockage.fixerAdmin(compte.id, true);
    t.mock.timers.tick(30_000);
    const sel = (await stockage.parId(compte.id)).sel;
    await nav.appel("/connexion", { method: "POST", champs: { identifiant: "samir@exemple.ca", empreinte: await deriver(MOT, sel), derivation: "pbkdf2", espace: "intervenant", altcha: await solutionCaptcha(env) } });
    await nav.appel("/connexion/code", { method: "POST", champs: { code: await codePour(cle) } });
    assert.equal((await nav.appel("/admin")).lieu, "/admin", "cookie d’administration émis");
    const page = await nav.appel("/admin");
    assert.equal(page.statut, 200);
    assert.match(page.texte, /<nav class="ariane" aria-label="Fil d’Ariane"><ol><li><a href="\/admin">Administration<\/a><\/li><li aria-current="page">Comptes<\/li><\/ol><\/nav>/);
    assert.match(page.texte, /<dialog class="palette" id="palette"/);
    assert.match(page.texte, /data-replier/);
    // Chaque commande de la palette mène à un volet réel.
    for (const [, lien] of page.texte.matchAll(/<li role="option"[^>]*><a href="([^"]+)"/g)) {
      assert.match(lien.replaceAll("&amp;", "&"), /^\/admin\?onglet=(comptes|liens|journal|audit|signalements|reglages)(&|$)/);
    }
    // Déconnexion du compte : l’administration se ferme aussi.
    await nav.appel("/deconnexion", { method: "POST" });
    assert.equal((await nav.appel("/admin")).lieu, "/connexion?session=expiree");
  });
}

/* Journal d’audit de l’administration. */
import { lireAudit, noterAudit, CONSERVATION_AUDIT_MS } from "../functions/lib/audit.js";

for (const mode of ["memoire", "d1"]) {
  const fabrique = () => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), RESEND_API_KEY: "cle-de-test" }), db };
  };

  test(`[${mode}] audit : avant et après de chaque action, filtres, pages, CSV, effacement à la suppression`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { envois, effectuer } = boite();
    const { env, db } = fabrique();
    const nav = navigateur(env, effectuer);
    const { compte } = await demander(env, nav, { identifiant: "samir@exemple.ca" });
    await nav.appel("/confirmer-courriel", { method: "POST", champs: { jeton: lienDans(envois[envois.length - 1].corps.text) } });
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    const agir = async (champs) => { t.mock.timers.tick(1000); return admin.appel("/admin", { method: "POST", champs: { jeton, ...champs } }); };
    await agir({ onglet: "comptes", action: "approuver", id: compte.id });
    await agir({ onglet: "comptes", action: "role", id: compte.id, role: "organisme" });
    await agir({ onglet: "reglages", action: "enregistrer_reglages", inscriptions_ouvertes: "1", module_messagerie: "1", module_documents: "1", module_demandes: "1" });
    await agir({ onglet: "liens", action: "creer_lien", duree: "4", libelle: "=SOMME(1;2)", espace: "membre" });
    // Une action refusée ne laisse aucune trace.
    await agir({ onglet: "comptes", action: "refuser", id: compte.id });

    const page = await admin.appel("/admin?onglet=audit");
    assert.equal(page.statut, 200);
    const texte = page.texte;
    assert.match(texte, /4 modifications · conservées 12 mois/);
    assert.match(texte, /Compte approuvé/);
    assert.match(texte, /<dt>Statut<\/dt><dd><span class="avant">En attente<\/span> → <span class="apres">Approuvé<\/span><\/dd>/);
    assert.match(texte, /<dt>Rôle<\/dt><dd><span class="avant">[^<]+<\/span> → <span class="apres">[^<]+<\/span><\/dd>/);
    assert.match(texte, /<dt>Module Formulaires<\/dt><dd><span class="avant">oui<\/span> → <span class="apres">non<\/span><\/dd>/);
    assert.match(texte, /Lien temporaire créé/);
    assert.match(texte, /Accès de secours/);
    assert.doesNotMatch(texte, /passe_hmac|totp_secret|codes_secours|sel"/);

    // Filtre par action.
    const filtre = await admin.appel("/admin?onglet=audit&action=role");
    assert.match(filtre.texte, /1 modification pour ces filtres/);
    assert.match(filtre.texte, /Effacer les filtres/);
    assert.match((await admin.appel("/admin?onglet=audit&action=inconnue")).texte, /4 modifications/, "filtre inconnu ignoré");
    const vide = await admin.appel("/admin?onglet=audit&du=2099-01-01");
    assert.match(vide.texte, /Aucune modification ne correspond/);

    // Export CSV : en-têtes, BOM, aucune formule exécutable.
    const csv = await admin.appel("/admin?onglet=audit&format=csv");
    assert.equal(csv.statut, 200);
    assert.match(csv.reponse.headers.get("content-type"), /text\/csv/);
    assert.match(csv.reponse.headers.get("content-disposition"), /attachment; filename="audit-unira-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.match(csv.texte, /^\ufeff?Date,Auteur,Action/);
    assert.match(csv.texte, /'=SOMME\(1;2\)/);
    assert.doesNotMatch(csv.texte, /,=SOMME/);
    // Sans session : pas d’export.
    assert.match(String((await navigateur(env).appel("/admin?onglet=audit&format=csv")).lieu), /^\/connexion/);

    // Pagination : 30 liens de plus → 2 pages.
    for (let i = 0; i < 30; i += 1) await agir({ onglet: "liens", action: "creer_lien", duree: "4", libelle: `Lien ${i}`, espace: "membre" });
    const p1 = await admin.appel("/admin?onglet=audit");
    assert.match(p1.texte, /Page 1 sur 2/);
    assert.equal((p1.texte.match(/<tr>/g) || []).length, 26, "25 lignes et l’en-tête");
    const p2 = await admin.appel("/admin?onglet=audit&page=2");
    assert.match(p2.texte, /Page 2 sur 2/);
    assert.match((await admin.appel("/admin?onglet=audit&page=99")).texte, /Page 2 sur 2/, "page hors limite ramenée");

    // Suppression : le nom et le courriel disparaissent de l’audit.
    await agir({ onglet: "comptes", action: "revoquer", id: compte.id });
    await agir({ onglet: "comptes", action: "supprimer_compte", id: compte.id });
    const apres = (await admin.appel("/admin?onglet=audit&entite=compte")).texte + (await admin.appel("/admin?onglet=audit&format=csv&entite=compte")).texte;
    assert.doesNotMatch(apres, /samir@exemple\.ca|Samir Benali/);
    assert.match(apres, /Compte supprimé/);
    if (db && db.prepare("SELECT name FROM sqlite_master WHERE name = 'audit_admin'").get()) {
      assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM audit_admin").all()), /samir@exemple\.ca|Samir Benali/);
    }
  });

  test(`[${mode}] audit : conservation de 12 mois`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const { env, db } = fabrique();
    await creerStockage(env).lister();
    await noterAudit(env, { auteur: "A", action: "revoquer_lien", entite: "lien", entiteId: "x", avant: { etat: "Actif" }, apres: { etat: "Révoqué" } });
    t.mock.timers.tick(CONSERVATION_AUDIT_MS + 1000);
    await noterAudit(env, { auteur: "B", action: "revoquer_lien", entite: "lien", entiteId: "y", avant: { etat: "Actif" }, apres: { etat: "Révoqué" } });
    const resultat = await lireAudit(env, new URLSearchParams());
    assert.equal(resultat.total, 1);
    assert.equal(resultat.lignes[0].auteur, "B");
    if (db) assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_admin").get().n, 1, "vraie table D1");
    // Filtres et pages en SQL.
    for (let i = 0; i < 30; i += 1) await noterAudit(env, { auteur: i % 2 ? "C" : "D", action: "creer_lien", entite: "lien", entiteId: `l${i}`, apres: { etat: "Actif" } });
    const c = await lireAudit(env, new URLSearchParams({ auteur: "C", page: "1" }));
    assert.equal(c.total, 15);
    const p2 = await lireAudit(env, new URLSearchParams({ page: "2" }));
    assert.equal(p2.pages, 2);
    assert.equal(p2.lignes.length, 6);
    assert.deepEqual(p2.auteurs, ["B", "C", "D"]);
    // Rien ne change : rien n’est noté.
    assert.equal(await noterAudit(env, { auteur: "C", action: "role", entite: "compte", avant: { role: "X" }, apres: { role: "X" } }), false);
  });
}

/* Volet Comptes : tableau côté serveur, actions groupées, fiche modifiable. */
import { criteresComptes } from "../functions/lib/stockage.js";

for (const mode of ["memoire", "d1"]) {
  const fabrique = () => {
    const db = mode === "d1" ? new DatabaseSync(":memory:") : null;
    return { env: milieu({ ...(db ? { UNIRA_DB: emballerSqlite(db) } : {}), RESEND_API_KEY: "cle-de-test" }), db };
  };
  const semer = async (env, n, base = {}) => {
    const stockage = creerStockage(env);
    const ids = [];
    for (let i = 0; i < n; i += 1) {
      const id = crypto.randomUUID();
      const prenom = `Prénom${String(i).padStart(2, "0")}`;
      await stockage.inserer({
        id, nom: `${prenom} Test`, prenom, nom_famille: "Test", identifiant: `p${String(i).padStart(2, "0")}@exemple.ca`,
        role: "intervenant", motif: "", sel: "c2Vs", iterations: 100000, passe_hmac: "x", statut: "approuve",
        cree_le: 1_800_000_000_000 + i * 1000, decide_le: 1_800_000_000_000, date_naissance: "", ...(typeof base === "function" ? base(i) : base),
      });
      const confirme = (typeof base === "function" ? base(i) : base).courriel_confirme_le;
      if (confirme) {
        const ligne = await stockage.parId(id);
        await stockage.confirmerCourriel(id, ligne.identifiant, confirme);
      }
      ids.push(id);
    }
    return ids;
  };

  test(`[${mode}] comptes : recherche, filtres, tri et pages côté serveur`, async () => {
    const { env } = fabrique();
    await semer(env, 30, (i) => (i === 7 ? { identifiant: "cent%pour_cent@exemple.ca", nom: "Zoé Pourcent", prenom: "Zoé", nom_famille: "Pourcent" } : i % 10 === 0 ? { role: "organisme" } : {}));
    const stockage = creerStockage(env);
    const c = (q) => criteresComptes(new URLSearchParams(q));
    const p1 = await stockage.chercher(c("tri=ancien"));
    assert.equal(p1.total, 30);
    assert.equal(p1.comptes.length, 25);
    assert.equal(p1.comptes[0].identifiant, "p00@exemple.ca");
    assert.equal((await stockage.chercher(c("tri=ancien&page=2"))).comptes.length, 5);
    assert.equal((await stockage.chercher(c("tri=recent"))).comptes[0].identifiant, "p29@exemple.ca");
    assert.equal((await stockage.chercher(c("tri=nom"))).comptes.at(-1)?.nom === "Zoé Pourcent" || (await stockage.chercher(c("tri=nom&page=2"))).comptes.at(-1).nom === "Zoé Pourcent", true);
    assert.equal((await stockage.chercher(c("role=organisme"))).total, 3);
    // Les jokers de LIKE sont des caractères ordinaires.
    assert.equal((await stockage.chercher(c("q=%"))).total, 1);
    assert.equal((await stockage.chercher(c("q=_"))).total, 1);
    assert.equal((await stockage.chercher(c("q=pourcent"))).total, 1);
    // Tri inconnu : le tri par défaut, jamais une colonne choisie par la requête.
    assert.equal(c("tri=passe_hmac").tri, "recent");

    const admin = navigateur(env);
    await ouvrirAdmin(env, admin);
    const page = await admin.appel("/admin?onglet=comptes&tri=ancien");
    assert.match(page.texte, /1 à 25 sur 30/);
    assert.match(page.texte, /Page 1 sur 2/);
    assert.match(page.texte, /aria-sort="none"><a href="\/admin\?onglet=comptes&amp;tri=nom">Nom/);
    assert.match((await admin.appel("/admin?onglet=comptes&page=99")).texte, /Page 2 sur 2/, "page hors limite ramenée");
    assert.match((await admin.appel("/admin?onglet=comptes&q=aucun-resultat")).texte, /Aucun compte ne correspond/);
    assert.match((await admin.appel("/admin?onglet=comptes&compte=inexistant-0000")).texte, /Ce compte n’existe plus/);
  });

  test(`[${mode}] comptes : actions groupées avec bilan, administrateurs et statuts non applicables ignorés`, async () => {
    const { env } = fabrique();
    const ids = await semer(env, 4, (i) => ({ statut: i < 3 ? "en_attente" : "approuve", role: i === 0 ? "membre" : "intervenant", courriel_confirme_le: i === 1 ? 1_800_000_000_000 : null }));
    const stockage = creerStockage(env);
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const groupe = (operation, liste, retour = "/admin?onglet=comptes&statut=en_attente") => {
      const corps = new URLSearchParams({ jeton, action: "groupe", operation, retour });
      for (const id of liste) corps.append("ids", id);
      return admin.appel("/admin", { method: "POST", champs: corps });
    };
    // Usager (sans courriel requis) et intervenant confirmé : approuvés ; intervenant non confirmé : ignoré ; approuvé : ignoré.
    const r = await groupe("approuver", ids);
    assert.equal(r.statut, 303);
    assert.equal(r.lieu, "/admin?onglet=comptes&statut=en_attente&avis=groupe&op=approuver&faits=2&ignores=2&echecs=0");
    assert.equal((await stockage.parId(ids[0])).statut, "approuve");
    assert.equal((await stockage.parId(ids[1])).statut, "approuve");
    assert.equal((await stockage.parId(ids[2])).statut, "en_attente");
    assert.match((await admin.appel(r.lieu)).texte, /2 comptes approuvés · 2 ignorés/);
    // L’audit garde une ligne par compte.
    const audit = (await admin.appel("/admin?onglet=audit&action=approuver")).texte;
    assert.match(audit, /2 modifications pour ces filtres/);
    // Un administrateur n’est pas révoqué en lot.
    await stockage.fixerAdmin(ids[3], true);
    const rev = await groupe("revoquer", [ids[0], ids[3]], "/admin?onglet=comptes");
    assert.match(rev.lieu, /faits=1&ignores=1/);
    assert.equal((await stockage.parId(ids[3])).statut, "approuve");
    // Sans sélection, opération inconnue, retour étranger : refusés proprement.
    assert.equal((await groupe("approuver", [])).statut, 400);
    assert.equal((await groupe("detruire_tout", [ids[2]])).statut, 400);
    const ailleurs = await groupe("refuser", [ids[2]], "https://ailleurs.exemple/vol");
    assert.match(ailleurs.lieu, /^\/admin\?onglet=comptes&avis=groupe/);
  });

  test(`[${mode}] fiche : modifier le nom et l’identifiant, erreurs champ par champ, courriel à confirmer`, async () => {
    const { envois, effectuer } = boite();
    const { env } = fabrique();
    const [usager, intervenant, autre] = await semer(env, 3, (i) => ({ role: i === 0 ? "membre" : "intervenant", identifiant: ["louise.m", "samir@exemple.ca", "lea@exemple.ca"][i], courriel_confirme_le: i ? 1_800_000_000_000 : null }));
    const stockage = creerStockage(env);
    const admin = navigateur(env, effectuer);
    const jeton = await ouvrirAdmin(env, admin);
    const modifier = (id, champs) => admin.appel(`/admin?onglet=comptes&compte=${id}`, { method: "POST", champs: { jeton, action: "modifier_compte", id, retour: `/admin?onglet=comptes&compte=${id}`, ...champs } });

    const fiche = await admin.appel(`/admin?onglet=comptes&compte=${intervenant}`);
    assert.match(fiche.texte, /<nav class="ariane"[^>]*><ol><li><a href="\/admin">Administration<\/a><\/li><li><a href="\/admin\?onglet=comptes">Comptes<\/a><\/li><li aria-current="page">Prénom01 Test<\/li>/);
    assert.match(fiche.texte, /data-modifier data-courriel-requis="1"/);
    assert.match(fiche.texte, /<script type="module" src="\/js\/admin-compte\.js"><\/script>/);

    // Erreurs par champ, la saisie est gardée.
    const mauvais = await modifier(intervenant, { prenom: "S4mir", nom_famille: "", identifiant: "pas-un-courriel" });
    assert.equal(mauvais.statut, 400);
    assert.match(mauvais.texte, /name="prenom" type="text" value="S4mir"[^>]*aria-invalid="true" aria-describedby="erreur-prenom"/);
    assert.match(mauvais.texte, /id="erreur-nom_famille">Entrez un nom de famille/);
    assert.match(mauvais.texte, /id="erreur-identifiant">Ce compte doit avoir un courriel/);
    // Identifiant déjà pris.
    const pris = await modifier(intervenant, { prenom: "Samir", nom_famille: "Benali", identifiant: "lea@exemple.ca" });
    assert.match(pris.texte, /id="erreur-identifiant">Cet identifiant est déjà utilisé/);
    assert.equal((await stockage.parId(intervenant)).nom, "Prénom01 Test", "rien n’est enregistré en cas d’erreur");

    // Nom : appliqué tout de suite.
    const nom = await modifier(intervenant, { prenom: "Samir", nom_famille: "Benali", identifiant: "samir@exemple.ca" });
    assert.equal(nom.lieu, `/admin?onglet=comptes&compte=${intervenant}&avis=modifie`);
    assert.equal((await stockage.parId(intervenant)).nom, "Samir Benali");
    // Courriel : un lien part à la nouvelle adresse ; l’ancienne reste l’identifiant.
    const courriel = await modifier(intervenant, { prenom: "Samir", nom_famille: "Benali", identifiant: "S.Benali@Exemple.ca" });
    assert.match(courriel.lieu, /avis=courriel$/);
    assert.equal((await stockage.parId(intervenant)).identifiant, "samir@exemple.ca");
    assert.equal((await stockage.parId(intervenant)).courriel_attente, "s.benali@exemple.ca");
    assert.ok(envois.some((e) => e.corps.to.includes("s.benali@exemple.ca")));
    assert.match((await admin.appel(courriel.lieu)).texte, /Un lien de confirmation est parti à la nouvelle adresse/);
    // Usager : identifiant changé directement.
    assert.match((await modifier(usager, { prenom: "Louise", nom_famille: "Martin", identifiant: "louise.martin" })).lieu, /avis=modifie$/);
    assert.equal((await stockage.parId(usager)).identifiant, "louise.martin");
    // L’audit montre l’avant et l’après.
    const audit = (await admin.appel("/admin?onglet=audit&action=modifier_compte")).texte;
    assert.match(audit, /<dt>Nom<\/dt><dd><span class="avant">Prénom01 Test<\/span> → <span class="apres">Samir Benali<\/span><\/dd>/);
    assert.match(audit, /<dt>Nouveau courriel à confirmer<\/dt><dd><span class="avant">—<\/span> → <span class="apres">s\.benali@exemple\.ca<\/span><\/dd>/);
    void autre;
  });
}

/* Module 4 : liens et signalements en tableau serveur, actions groupées, purge, suivi ; audit des délais. */
import { DELAI_PURGE_LIENS, stockLiens } from "../functions/lib/liens.js";
import { enregistrerSignalement, lireSignalement } from "../functions/lib/signalements.js";
import { modeStockageAdmin } from "../functions/lib/migration-admin.js";

for (const mode of ["memoire", "d1"]) {
  const preparer = async () => {
    const env = milieu(mode === "d1" ? { UNIRA_DB: emballerSqlite(new DatabaseSync(":memory:")) } : {});
    await creerStockage(env).lister();
    assert.equal(await modeStockageAdmin(env), mode);
    const admin = navigateur(env);
    const jeton = await ouvrirAdmin(env, admin);
    const groupe = (cible, operation, ids, retour) => {
      const corps = new URLSearchParams({ jeton, action: "groupe", cible, operation, retour });
      for (const id of ids) corps.append("ids", id);
      return admin.appel("/admin", { method: "POST", champs: corps });
    };
    return { env, admin, jeton, groupe };
  };

  test(`[${mode}] liens : filtres, pages, révocation groupée, purge des anciens, audit`, async () => {
    const { env, admin, jeton, groupe } = await preparer();
    const { stock } = await stockLiens(env);
    const now = Date.now();
    const jour = 24 * 60 * 60 * 1000;
    const ids = [];
    for (let i = 0; i < 28; i += 1) {
      const id = crypto.randomUUID();
      ids.push(id);
      await stock.inserer({ id, libelle: i === 3 ? "Organisme 100%_vrai" : `Organisme ${i}`, cree_le: now - i * 1000, expire_le: now + jour });
    }
    const vieux = crypto.randomUUID();
    await stock.inserer({ id: vieux, libelle: "Très ancien", cree_le: now - 90 * jour, expire_le: now - DELAI_PURGE_LIENS - jour });
    const recent = crypto.randomUUID();
    await stock.inserer({ id: recent, libelle: "Expiré hier", cree_le: now - 3 * jour, expire_le: now - jour });

    const page1 = (await admin.appel("/admin?onglet=liens")).texte;
    assert.match(page1, /1 à 25 sur 30/);
    assert.match(page1, /Page 1 sur 2/);
    assert.match((await admin.appel("/admin?onglet=liens&etat=expire")).texte, /1 à 2 sur 2/);
    // Les jokers de LIKE sont des caractères ordinaires.
    assert.match((await admin.appel("/admin?onglet=liens&q=%25_")).texte, /1 à 1 sur 1/);
    assert.match((await admin.appel("/admin?onglet=liens&q=introuvable")).texte, /Aucun lien ne correspond/);
    // Un lien expiré ne peut pas être coché.
    assert.match((await admin.appel("/admin?onglet=liens&etat=expire")).texte, new RegExp(`value="${recent}" form="groupe-liens" aria-label="Sélectionner Expiré hier" disabled`));

    const r = await groupe("liens", "revoquer_lien", [ids[0], ids[1], recent], "/admin?onglet=liens&etat=actif");
    assert.equal(r.lieu, "/admin?onglet=liens&etat=actif&avis=groupe&op=revoquer_lien&faits=2&ignores=1&echecs=0");
    assert.ok((await stock.parId(ids[0])).revoque_le);
    assert.match((await admin.appel(r.lieu)).texte, /2 liens révoqués · 1 ignoré \(déjà expiré ou révoqué\)/);

    const purge = await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "liens", action: "purger_liens", retour: "/admin?onglet=liens" } });
    assert.equal(purge.lieu, "/admin?onglet=liens&avis=purge&faits=1");
    assert.equal(await stock.parId(vieux), null);
    assert.ok(await stock.parId(recent), "un lien expiré récemment reste");
    assert.ok(await stock.parId(ids[0]), "une révocation récente reste");
    assert.match((await admin.appel(purge.lieu)).texte, /1 lien ancien effacé\./);
    const rien = await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "liens", action: "purger_liens", retour: "/admin?onglet=liens" } });
    assert.match((await admin.appel(rien.lieu)).texte, /Aucun lien à purger/);

    const audit = (await admin.appel("/admin?onglet=audit&entite=lien")).texte;
    assert.match(audit, /3 modifications pour ces filtres/, "deux révocations et une purge ; la purge vide n’est pas notée");
    assert.match(audit, /Liens anciens purgés/);
  });

  test(`[${mode}] signalements : à traiter par défaut, suivi, filtres, lot, audit`, async () => {
    const { env, admin, jeton, groupe } = await preparer();
    const ids = [];
    for (let i = 0; i < 23; i += 1) {
      const r = await enregistrerSignalement(env, { genre: "bogue", types: i === 0 ? "Affichage 50%" : "Affichage", ecran: `Écran ${i}`, description: `Problème ${i}` }, Date.now() - i * 1000);
      ids.push(r.entree.id);
    }
    const autre = (await enregistrerSignalement(env, { genre: "autre", famille: "acces", precision: "Boîte vocale" })).entree.id;

    const page = (await admin.appel("/admin?onglet=signalements")).texte;
    assert.match(page, /À traiter \(24\)/);
    assert.match(page, /1 à 20 sur 24/);
    assert.match(page, /Page 1 sur 2/);
    assert.match((await admin.appel("/admin?onglet=signalements&genre=autre")).texte, /1 à 1 sur 1/);
    assert.match((await admin.appel("/admin?onglet=signalements&q=50%25")).texte, /1 à 1 sur 1/);

    const un = await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "signalements", action: "traiter_signalement", id: autre, retour: "/admin?onglet=signalements" } });
    assert.equal(un.statut, 303);
    assert.ok((await lireSignalement(env, autre)).traite_le);
    assert.match((await admin.appel("/admin?onglet=signalements")).texte, /À traiter \(23\)/);
    assert.match((await admin.appel("/admin?onglet=signalements&etat=traite")).texte, /Boîte vocale/);

    const lot = await groupe("signalements", "traiter_signalement", [ids[0], ids[1], autre], "/admin?onglet=signalements");
    assert.match(lot.lieu, /faits=2&ignores=1&echecs=0$/);
    assert.match((await admin.appel(lot.lieu)).texte, /2 signalements marqués traité · 1 ignoré \(déjà dans cet état\)/);
    const rouvre = await groupe("signalements", "rouvrir_signalement", [ids[0]], "/admin?onglet=signalements&etat=traite");
    assert.match(rouvre.lieu, /faits=1&ignores=0/);
    assert.equal((await lireSignalement(env, ids[0])).traite_le, null);
    const retire = await groupe("signalements", "supprimer_signalement", [ids[2], ids[3]], "/admin?onglet=signalements");
    assert.match(retire.lieu, /faits=2/);
    assert.equal(await lireSignalement(env, ids[2]), null);
    // Cible ou opération inconnue : refus net, rien n’est touché.
    assert.equal((await groupe("signalements", "supprimer_compte", [ids[4]], "/admin?onglet=signalements")).statut, 400);
    assert.ok(await lireSignalement(env, ids[4]));

    const audit = (await admin.appel("/admin?onglet=audit&entite=signalement")).texte;
    assert.match(audit, /6 modifications pour ces filtres/);
    assert.match(audit, /<dt>État<\/dt><dd><span class="avant">À traiter<\/span> → <span class="apres">Traité<\/span><\/dd>/);
  });

  test(`[${mode}] réglages : les délais d’inactivité entrent dans l’audit avec l’avant et l’après`, async () => {
    const { admin, jeton } = await preparer();
    const r = await admin.appel("/admin", { method: "POST", champs: { jeton, onglet: "reglages", action: "enregistrer_cycle", organisme: "Maison des Berges", rappelJours: "45", desactivationJours: "180", archivageMois: "12" } });
    assert.equal(r.statut, 303);
    const audit = (await admin.appel("/admin?onglet=audit&action=enregistrer_cycle")).texte;
    assert.match(audit, /Délais d’inactivité modifiés/);
    assert.match(audit, /<dt>Rappel \(jours\)<\/dt><dd><span class="avant">30<\/span> → <span class="apres">45<\/span><\/dd>/);
    assert.doesNotMatch(audit, /Désactivation \(jours\)/, "seuls les champs modifiés");
  });
}
