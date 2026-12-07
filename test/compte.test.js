/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Gérer votre compte : double authentification (TOTP), codes de secours, rôle d’administrateur,
   changement de courriel et de mot de passe, sessions invalidées, journal visible par l’usager. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { chiffrer, dechiffrer, doubleFacteurExigee, empreinteCodeSecours } from "../functions/lib/double-facteur.js";
import { lireCompte } from "../functions/lib/journal-compte.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { codePour, compteurPour, depuisBase32, verifierCode, versBase32 } from "../functions/lib/totp.js";
import { champsNom, solutionCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const MOT = "phrase-de-compte-solide";
const NOUVEAU = "autre-phrase-tout-aussi-solide";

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

const ANCIEN_SCHEMA = `CREATE TABLE comptes (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, identifiant TEXT NOT NULL UNIQUE, role TEXT NOT NULL, motif TEXT,
  sel TEXT NOT NULL, iterations INTEGER NOT NULL, passe_hmac TEXT NOT NULL, statut TEXT NOT NULL,
  cree_le INTEGER NOT NULL, decide_le INTEGER
)`;

async function deriver(motDePasse, selBase64) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(selBase64, "base64"), iterations: 100_000 }, cle, 256);
  return Buffer.from(bits).toString("hex");
}

function selAleatoire() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
}

// Un navigateur minimal : garde les cookies, comme le ferait un onglet.
function navigateur(env) {
  const pot = new Map();
  const cookie = () => [...pot].map(([k, v]) => `${k}=${v}`).join("; ");
  async function appel(chemin, { method = "GET", champs, headers = {}, sansCookie = false } = {}) {
    const entetes = new Headers(headers);
    if (!sansCookie && pot.size) entetes.set("Cookie", cookie());
    entetes.set("Origin", ORIGINE);
    let body;
    if (champs) {
      body = new URLSearchParams(champs);
      entetes.set("Content-Type", "application/x-www-form-urlencoded");
    }
    const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
    const reponse = await onRequest({ request, env, next: async () => new Response("demo ouverte", { status: 200 }) });
    for (const ligne of reponse.headers.getSetCookie?.() ?? []) {
      const [paire] = ligne.split(";");
      const i = paire.indexOf("=");
      const nom = paire.slice(0, i);
      if (/Max-Age=0/i.test(ligne)) pot.delete(nom);
      else pot.set(nom, paire.slice(i + 1));
    }
    return { reponse, texte: await reponse.text(), statut: reponse.status, lieu: reponse.headers.get("location") };
  }
  return { appel, pot, cookie };
}

async function creerCompte(env, { identifiant, role = "membre", mot = MOT, admin = false, avecDouble = role !== "membre" && role !== "visiteur", nom = "Personne Test" }) {
  const nav = navigateur(env);
  const sel = selAleatoire();
  const empreinte = await deriver(mot, sel);
  const champs = {
    ...champsNom(nom), identifiant, role: role === "visiteur" ? "membre" : role, motif: "", sel, empreinte, iterations: "100000",
    altcha: await solutionCaptcha(env),
  };
  let cle = null;
  let codes = [];
  if (champs.role !== "membre") {
    const amorce = await nav.appel("/connexion/2fa/amorce", { method: "POST" });
    assert.equal(amorce.statut, 200);
    const donnees = JSON.parse(amorce.texte);
    cle = donnees.cle;
    codes = donnees.codes;
    Object.assign(champs, { jeton_2fa: donnees.jeton, code_2fa: await codePour(cle), conserve: "oui" });
  }
  const demande = await nav.appel("/connexion/demande", { method: "POST", champs });
  assert.equal(demande.statut, 200, demande.texte.slice(0, 300));
  const stockage = creerStockage(env);
  const compte = await stockage.parIdentifiant(identifiant);
  await stockage.decider(compte.id, "approuve", Date.now());
  if (role === "visiteur" || role === "organisme") await stockage.changerRole(compte.id, role, Date.now());
  if (admin) await stockage.fixerAdmin(compte.id, true);
  void avecDouble;
  return { id: compte.id, identifiant, mot, cle, codes };
}

async function seConnecter(env, compte, { code = null, nav = navigateur(env), mot = compte.mot } = {}) {
  const sel = JSON.parse((await nav.appel(`/connexion/sel?identifiant=${encodeURIComponent(compte.identifiant)}`)).texte).sel;
  const premier = await nav.appel("/connexion", {
    method: "POST",
    champs: { identifiant: compte.identifiant, empreinte: await deriver(mot, sel), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) },
  });
  if (premier.lieu === "/connexion/code" && code !== null) {
    return { nav, premier, final: await nav.appel("/connexion/code", { method: "POST", champs: { code } }) };
  }
  return { nav, premier, final: premier };
}

const avancer = (t, ms = 30_000) => t.mock.timers.tick(ms);

for (const mode of ["memoire", "d1"]) {
  const fabrique = () => (mode === "d1" ? milieu({ UNIRA_DB: emballerSqlite(new DatabaseSync(":memory:")) }) : milieu());

  test(`[${mode}] un intervenant ne peut pas demander un compte sans double authentification`, async () => {
    const env = fabrique();
    const nav = navigateur(env);
    const sel = selAleatoire();
    const base = { ...champsNom("Samir Benali"), identifiant: "samir@exemple.ca", role: "intervenant", motif: "", sel, empreinte: await deriver(MOT, sel), iterations: "100000" };
    const sans = await nav.appel("/connexion/demande", { method: "POST", champs: { ...base, altcha: await solutionCaptcha(env) } });
    assert.equal(sans.statut, 400);
    assert.match(sans.texte, /double authentification/i);
    const amorce = JSON.parse((await nav.appel("/connexion/2fa/amorce", { method: "POST" })).texte);
    const mauvais = await nav.appel("/connexion/demande", {
      method: "POST",
      champs: { ...base, altcha: await solutionCaptcha(env), jeton_2fa: amorce.jeton, code_2fa: "000000", conserve: "oui" },
    });
    assert.equal(mauvais.statut, 400);
    const sansCase = await nav.appel("/connexion/demande", {
      method: "POST",
      champs: { ...base, altcha: await solutionCaptcha(env), jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle) },
    });
    assert.equal(sansCase.statut, 400);
    assert.equal(await creerStockage(env).parIdentifiant("samir@exemple.ca"), null);
  });

  test(`[${mode}] intervenant : mot de passe puis code, rejeu refusé, code de secours à usage unique`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "samir@exemple.ca", role: "intervenant" });
    const ligne = await creerStockage(env).parId(compte.id);
    assert.equal(ligne.totp_actif, 1);
    // Le secret n’est jamais en clair dans la base ; les codes de secours non plus.
    assert.ok(!ligne.totp_secret.includes(compte.cle));
    assert.match(ligne.totp_secret, /^v1\./);
    for (const code of compte.codes) assert.ok(!ligne.codes_secours.includes(code.replace("-", "")));
    assert.equal(JSON.parse(ligne.codes_secours).length, 10);

    avancer(t);
    const sans = await seConnecter(env, compte);
    assert.equal(sans.premier.lieu, "/connexion/code");
    assert.ok(![...sans.nav.pot.keys()].includes("unira_session"));
    const page = await sans.nav.appel("/connexion/code");
    assert.match(page.texte, /autocomplete="one-time-code"/);
    assert.match(page.texte, /inputmode="numeric"/);
    assert.match(page.texte, /data-bwignore="true"/);
    const bon = await codePour(compte.cle);
    const ok = await sans.nav.appel("/connexion/code", { method: "POST", champs: { code: bon } });
    assert.equal(ok.lieu, "/#/intervenant/tableau");
    assert.ok(sans.nav.pot.has("unira_session"));

    // Le même code ne sert pas deux fois.
    const rejeu = await seConnecter(env, compte, { code: bon });
    assert.equal(rejeu.final.statut, 401);
    assert.match(rejeu.final.texte, /déjà servi/);

    // Tolérance d’une période : le code suivant passe.
    const suivant = await codePour(compte.cle, Date.now() + 30_000);
    const tolere = await seConnecter(env, compte, { code: suivant });
    assert.equal(tolere.final.lieu, "/#/intervenant/tableau");

    // Code de secours : une seule fois.
    const secours = compte.codes[0];
    const parSecours = await seConnecter(env, compte, { code: secours.toUpperCase() });
    assert.equal(parSecours.final.lieu, "/#/intervenant/tableau");
    const encore = await seConnecter(env, compte, { code: secours });
    assert.equal(encore.final.statut, 401);
    assert.equal(JSON.parse((await creerStockage(env).parId(compte.id)).codes_secours).length, 9);
    const journal = (await lireCompte(env, compte.id)).map((e) => e.evenement);
    assert.ok(journal.includes("code_secours_utilise"));
    assert.ok(journal.includes("code_refuse"));
    assert.ok(journal.includes("connexion"));
  });

  test(`[${mode}] les essais de code sont limités`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "limite@exemple.ca", role: "intervenant" });
    avancer(t);
    const { nav } = await seConnecter(env, compte);
    for (let i = 0; i < 6; i += 1) {
      const essai = await nav.appel("/connexion/code", { method: "POST", champs: { code: "123456" } });
      assert.equal(essai.statut, 401);
    }
    const bloque = await nav.appel("/connexion/code", { method: "POST", champs: { code: await codePour(compte.cle) } });
    assert.equal(bloque.statut, 429);
  });

  test(`[${mode}] un compte hors usager sans double authentification la configure à la connexion`, async () => {
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "vieux@exemple.ca", role: "membre" });
    const stockage = creerStockage(env);
    await stockage.changerRole(compte.id, "intervenant", Date.now());
    assert.equal(doubleFacteurExigee(await stockage.parId(compte.id)), true);
    const { nav, premier } = await seConnecter(env, compte);
    assert.equal(premier.lieu, "/connexion/2fa");
    assert.ok(![...nav.pot.keys()].includes("unira_session"));
    const page = await nav.appel("/connexion/2fa");
    assert.match(page.texte, /data-df/);
    assert.match(page.texte, /Double authentification/);
    const amorce = JSON.parse((await nav.appel("/connexion/2fa/amorce", { method: "POST" })).texte);
    const mauvais = await nav.appel("/connexion/2fa", { method: "POST", champs: { jeton_2fa: amorce.jeton, code_2fa: "111111", conserve: "oui" } });
    assert.equal(mauvais.statut, 400);
    const bon = await nav.appel("/connexion/2fa", { method: "POST", champs: { jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "oui" } });
    assert.equal(bon.lieu, "/#/intervenant/tableau");
    assert.ok(nav.pot.has("unira_session"));
    assert.equal((await stockage.parId(compte.id)).totp_actif, 1);
    assert.ok((await lireCompte(env, compte.id)).some((e) => e.evenement === "double_facteur_activee"));
  });

  test(`[${mode}] une session ouverte avant l’obligation est refermée`, async () => {
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "ancien@exemple.ca", role: "membre" });
    const { nav, final } = await seConnecter(env, compte);
    assert.equal(final.lieu, "/#/membre/accueil");
    assert.equal((await nav.appel("/compte")).statut, 200);
    const stockage = creerStockage(env);
    await stockage.changerRole(compte.id, "organisme", Date.now());
    // Le rôle intervenant change l’espace : la session ne suit plus.
    const apres = await nav.appel("/compte", { headers: { Accept: "text/html" } });
    assert.equal(apres.statut, 302);
  });

  test(`[${mode}] compte administrateur : /admin sans seconde connexion, et seulement avec le rôle`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const admin = await creerCompte(env, { identifiant: "charles@exemple.ca", role: "intervenant", admin: true });
    const simple = await creerCompte(env, { identifiant: "autre@exemple.ca", role: "intervenant" });
    avancer(t);
    const a = await seConnecter(env, admin, { code: await codePour(admin.cle, Date.now() + 30_000) });
    assert.equal(a.final.lieu, "/#/intervenant/tableau");
    const etat = JSON.parse((await a.nav.appel("/compte/etat")).texte);
    assert.deepEqual(etat, { compte: true, admin: true, doubleFacteur: true });
    const entree = await a.nav.appel("/admin");
    assert.equal(entree.statut, 303);
    assert.equal(entree.lieu, "/admin");
    assert.ok(a.nav.pot.has("unira_admin"));
    const espace = await a.nav.appel("/admin");
    assert.equal(espace.statut, 200);
    assert.match(espace.texte, /Espace d’administration/);
    // Sélecteur d’espace : voir l’interface de chaque type de compte depuis l’administration.
    assert.match(espace.texte, /<nav class="vues" aria-label="Choisir l’espace à afficher">/);
    assert.match(espace.texte, /href="\/#\/membre\/accueil">Usager<\/a>/);
    assert.match(espace.texte, /href="\/#\/intervenant\/tableau">Intervenant<\/a>/);
    assert.match(espace.texte, /href="\/admin" aria-current="page">Administration<\/a>/);
    const hub = await a.nav.appel("/compte");
    assert.match(hub.texte, /Administrateur/);
    assert.match(hub.texte, /href="\/admin"/);

    avancer(t);
    const b = await seConnecter(env, simple, { code: await codePour(simple.cle, Date.now() + 30_000) });
    assert.equal(b.final.lieu, "/#/intervenant/tableau");
    assert.deepEqual(JSON.parse((await b.nav.appel("/compte/etat")).texte), { compte: true, admin: false, doubleFacteur: true });
    const refuse = await b.nav.appel("/admin");
    assert.equal(refuse.statut, 303);
    assert.equal(refuse.lieu, "/connexion?acces=admin");
    assert.ok(![...b.nav.pot.keys()].includes("unira_admin"));
    assert.doesNotMatch((await b.nav.appel("/compte")).texte, /href="\/admin"/);
  });

  test(`[${mode}] administration : rôle admin, réinitialisation de l’accès, suppression, auteur au journal`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const stockage = creerStockage(env);
    const chef = await creerCompte(env, { identifiant: "chef@exemple.ca", role: "intervenant", admin: true, nom: "Chef Admin" });
    const samir = await creerCompte(env, { identifiant: "samir@exemple.ca", role: "intervenant", nom: "Samir Benali" });
    for (const compte of [chef, samir]) await stockage.confirmerCourriel(compte.id, compte.identifiant, Date.now());
    avancer(t);
    const a = await seConnecter(env, chef, { code: await codePour(chef.cle, Date.now() + 30_000) });
    assert.equal(a.final.lieu, "/#/intervenant/tableau");
    await a.nav.appel("/admin");
    const jetonDe = async (nav) => /name="jeton" value="([^"]+)"/.exec((await nav.appel("/admin")).texte)[1];
    const agir = async (nav, action, id, extra = {}) => nav.appel("/admin", { method: "POST", champs: { jeton: await jetonDe(nav), onglet: "comptes", action, id, ...extra } });

    // 1. Rôle d’administrateur : donné, puis le dernier ne peut pas être retiré.
    assert.match((await a.nav.appel(`/admin?onglet=comptes&compte=${samir.id}`)).texte, /value="donner_admin"/);
    assert.equal((await agir(a.nav, "donner_admin", samir.id)).statut, 303);
    assert.equal((await stockage.parId(samir.id)).admin, 1);
    assert.ok((await lireCompte(env, samir.id)).some((e) => e.evenement === "role_admin_accorde" && /Chef Admin/.test(e.detail)));
    assert.equal((await agir(a.nav, "retirer_admin", samir.id)).statut, 303);
    assert.equal((await stockage.parId(samir.id)).admin, 0);
    const dernier = await agir(a.nav, "retirer_admin", chef.id);
    assert.equal(dernier.statut, 400);
    assert.match(dernier.texte, /dernier compte administrateur/);
    assert.equal((await stockage.parId(chef.id)).admin, 1);

    // 3. Le journal dit qui a agi.
    const journal = (await a.nav.appel("/admin?onglet=journal")).texte;
    assert.match(journal, /Rôle d’administrateur accordé<\/strong>[\s\S]*?· par Chef Admin/);

    // 2. Réinitialiser l’accès : double authentification remise à zéro, sessions fermées, lien à usage unique.
    const s = await seConnecter(env, samir, { code: await codePour(samir.cle, Date.now() + 30_000) });
    assert.equal(s.final.lieu, "/#/intervenant/tableau");
    const reinit = await agir(a.nav, "reinitialiser_acces", samir.id);
    assert.equal(reinit.statut, 200);
    assert.match(reinit.texte, /le lien est dans la fiche du compte/);
    assert.match(reinit.texte, /Lien de réinitialisation/);
    const apres = await stockage.parId(samir.id);
    assert.equal(apres.totp_actif, 0);
    assert.ok(!apres.totp_secret);
    assert.equal((await s.nav.appel("/compte", { headers: { Accept: "text/html" } })).statut, 302);
    const refuse = await seConnecter(env, samir);
    assert.equal(refuse.premier.statut, 401);
    const lien = /href="([^"]*\/reinitialiser-acces#[^"]+)"/.exec(reinit.texte)[1].replaceAll("&amp;", "&");
    const jeton = decodeURIComponent(lien.split("#")[1]);
    const anonyme = navigateur(env);
    // Le jeton ne confirme pas un courriel.
    assert.match((await anonyme.appel("/confirmer-courriel", { method: "POST", champs: { jeton } })).texte, /Lien expiré ou déjà utilisé/);
    assert.match((await anonyme.appel("/reinitialiser-acces")).texte, /Nouveau mot de passe/);
    const sel = selAleatoire();
    const champs = { jeton, sel_nouveau: sel, empreinte_nouvelle: await deriver(NOUVEAU, sel), iterations: "100000" };
    const fait = await anonyme.appel("/reinitialiser-acces", { method: "POST", champs });
    assert.equal(fait.statut, 200);
    assert.match(fait.texte, /Mot de passe enregistré/);
    assert.equal((await anonyme.appel("/reinitialiser-acces", { method: "POST", champs })).statut, 400);
    const nouvelle = await seConnecter(env, { ...samir, mot: NOUVEAU });
    assert.equal(nouvelle.premier.lieu, "/connexion/2fa");
    assert.ok((await lireCompte(env, samir.id)).some((e) => e.evenement === "mot_de_passe_modifie" && /réinitialisation/.test(e.detail)));

    // Rôle retiré : la session d’administration ouverte par ce compte tombe.
    await stockage.fixerAdmin(samir.id, true);
    assert.equal((await agir(a.nav, "retirer_admin", chef.id)).statut, 303);
    const dehors = await a.nav.appel("/admin");
    assert.equal(dehors.statut, 303);
    assert.equal(dehors.lieu, "/connexion?acces=admin");

    // 4. Supprimer : seulement un compte refusé ou révoqué ; trace sans nom ni courriel, auteur « Accès de secours ».
    const secours = navigateur(env);
    await secours.appel("/connexion", { method: "POST", champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin", altcha: await solutionCaptcha(env) } });
    await stockage.fixerAdmin(samir.id, false);
    await agir(secours, "supprimer_compte", samir.id);
    assert.ok(await stockage.parId(samir.id), "un compte approuvé n’est pas supprimé");
    await agir(secours, "revoquer", samir.id);
    const supprime = await agir(secours, "supprimer_compte", samir.id);
    assert.equal(supprime.statut, 200);
    assert.match(supprime.texte, /Compte supprimé définitivement/);
    assert.equal(await stockage.parId(samir.id), null);
    assert.equal((await lireCompte(env, samir.id)).length, 0);
    const trace = (await secours.appel("/admin?onglet=journal")).texte;
    assert.match(trace, /Compte supprimé<\/strong>[\s\S]*?· par Accès de secours/);
    const ligneSupp = trace.split("<li>").find((ligne) => ligne.includes("Compte supprimé</strong>"));
    assert.doesNotMatch(ligneSupp, /samir|Samir/);
  });

  test(`[${mode}] la porte de secours ADMIN_USER / ADMIN_PASS reste ouverte`, async () => {
    const env = fabrique();
    const nav = navigateur(env);
    const entree = await nav.appel("/connexion", {
      method: "POST",
      champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin", altcha: await solutionCaptcha(env) },
    });
    assert.equal(entree.statut, 303);
    assert.equal(entree.lieu, "/admin");
    const page = await nav.appel("/admin");
    assert.equal(page.statut, 200);
    // Sans compte personnel, pas d’espace usager ni intervenant à montrer : pas de sélecteur.
    assert.doesNotMatch(page.texte, /class="vues"/);
  });

  test(`[${mode}] mot de passe : l’actuel est exigé, les autres sessions tombent, la courante reste`, async () => {
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "louise@exemple.ca", role: "membre" });
    const premier = (await seConnecter(env, compte)).nav;
    const second = (await seConnecter(env, compte)).nav;
    assert.equal((await second.appel("/compte")).statut, 200);
    const page = await premier.appel("/compte/mot-de-passe");
    assert.match(page.texte, /Mot de passe actuel/);
    assert.match(page.texte, /data-derivation/);
    const sel = (await creerStockage(env).parId(compte.id)).sel;
    const nouvelSel = selAleatoire();
    const champs = async (actuel, nouveau) => ({
      empreinte_actuelle: await deriver(actuel, sel),
      empreinte_nouvelle: await deriver(nouveau, nouvelSel),
      sel_nouveau: nouvelSel,
      iterations: "100000",
    });
    const refuse = await premier.appel("/compte/mot-de-passe", { method: "POST", champs: await champs("mauvais-mot-de-passe", NOUVEAU) });
    assert.equal(refuse.statut, 401);
    assert.match(refuse.texte, /Mot de passe actuel incorrect/);
    const mauvaisSel = await premier.appel("/compte/mot-de-passe", { method: "POST", champs: { ...(await champs(MOT, NOUVEAU)), sel_nouveau: "abc" } });
    assert.equal(mauvaisSel.statut, 400);

    const ok = await premier.appel("/compte/mot-de-passe", { method: "POST", champs: await champs(MOT, NOUVEAU) });
    assert.equal(ok.statut, 200);
    assert.match(ok.texte, /Mot de passe modifié/);
    // La session courante est gardée, l’autre est fermée.
    assert.equal((await premier.appel("/compte")).statut, 200);
    const coupe = await second.appel("/compte");
    assert.equal(coupe.statut, 302);
    // Ancien mot de passe refusé, nouveau accepté.
    const ancien = await seConnecter(env, compte);
    assert.equal(ancien.final.statut, 401);
    const apres = await seConnecter(env, { ...compte, mot: NOUVEAU });
    assert.equal(apres.final.lieu, "/#/membre/accueil");
    const ligne = await creerStockage(env).parId(compte.id);
    assert.ok(!JSON.stringify(ligne).includes(NOUVEAU));
    const journal = await lireCompte(env, compte.id);
    assert.ok(journal.some((e) => e.evenement === "mot_de_passe_modifie"));
    assert.ok(journal.some((e) => e.evenement === "connexion_refusee"));
    const activite = await premier.appel("/compte/activite");
    assert.match(activite.texte, /Mot de passe modifié/);
  });

  test(`[${mode}] courriel : unicité vérifiée, mot de passe actuel exigé, journal`, async () => {
    const env = fabrique();
    const a = await creerCompte(env, { identifiant: "a@exemple.ca", role: "membre" });
    await creerCompte(env, { identifiant: "b@exemple.ca", role: "membre" });
    const nav = (await seConnecter(env, a)).nav;
    const autre = (await seConnecter(env, a)).nav;
    const sel = (await creerStockage(env).parId(a.id)).sel;
    const champs = async (identifiant, mot = MOT) => ({ identifiant, empreinte_actuelle: await deriver(mot, sel) });
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("c@exemple.ca", "faux-mot-de-passe") })).statut, 401);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("b@exemple.ca") })).statut, 409);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("responsable") })).statut, 409);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("porte-demo") })).statut, 409);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: await champs("pas valide!") })).statut, 400);
    const ok = await nav.appel("/compte/courriel", { method: "POST", champs: await champs("  C@Exemple.CA ") });
    assert.equal(ok.statut, 200);
    assert.match(ok.texte, /Courriel modifié/);
    assert.equal((await creerStockage(env).parId(a.id)).identifiant, "c@exemple.ca");
    assert.equal((await nav.appel("/compte")).statut, 200);
    assert.equal((await autre.appel("/compte")).statut, 302);
    const connexion = await seConnecter(env, { ...a, identifiant: "c@exemple.ca" });
    assert.equal(connexion.final.lieu, "/#/membre/accueil");
    const entree = (await lireCompte(env, a.id)).find((e) => e.evenement === "courriel_modifie");
    assert.match(entree.detail, /a@exemple\.ca/);
    assert.match(entree.detail, /c@exemple\.ca/);
  });

  test(`[${mode}] avec la double authentification active, les changements exigent le code`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "sam@exemple.ca", role: "intervenant" });
    avancer(t);
    const { nav } = await seConnecter(env, compte, { code: await codePour(compte.cle) });
    const sel = (await creerStockage(env).parId(compte.id)).sel;
    const nouvelSel = selAleatoire();
    const base = async () => ({ empreinte_actuelle: await deriver(MOT, sel), empreinte_nouvelle: await deriver(NOUVEAU, nouvelSel), sel_nouveau: nouvelSel, iterations: "100000" });
    assert.match((await nav.appel("/compte/mot-de-passe")).texte, /autocomplete="one-time-code"/);
    const sans = await nav.appel("/compte/mot-de-passe", { method: "POST", champs: await base() });
    assert.equal(sans.statut, 401);
    assert.match(sans.texte, /Code incorrect/);
    avancer(t);
    const avec = await nav.appel("/compte/mot-de-passe", { method: "POST", champs: { ...(await base()), code: await codePour(compte.cle) } });
    assert.equal(avec.statut, 200);
    assert.match(avec.texte, /Mot de passe modifié/);
    // Le courriel aussi.
    const sel2 = (await creerStockage(env).parId(compte.id)).sel;
    const cour = { identifiant: "sam2@exemple.ca", empreinte_actuelle: await deriver(NOUVEAU, sel2) };
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: cour })).statut, 401);
    avancer(t);
    assert.equal((await nav.appel("/compte/courriel", { method: "POST", champs: { ...cour, code: await codePour(compte.cle) } })).statut, 200);
  });

  test(`[${mode}] usager : active et désactive la double authentification ; un intervenant ne peut pas`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const usager = await creerCompte(env, { identifiant: "usager@exemple.ca", role: "membre" });
    const { nav } = await seConnecter(env, usager);
    const page = await nav.appel("/compte/double-facteur");
    assert.match(page.texte, /data-df/);
    assert.match(page.texte, /Activer/);
    assert.doesNotMatch(page.texte, /Désactiver/);
    const amorce = JSON.parse((await nav.appel("/connexion/2fa/amorce", { method: "POST" })).texte);
    const sans = await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "activer", jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "" } });
    assert.equal(sans.statut, 400);
    const active = await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "activer", jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "oui" } });
    assert.equal(active.statut, 200);
    assert.match(active.texte, /Double authentification activée/);
    assert.equal((await creerStockage(env).parId(usager.id)).totp_actif, 1);

    // À la prochaine connexion, le code est demandé.
    avancer(t);
    const reco = await seConnecter(env, usager);
    assert.equal(reco.premier.lieu, "/connexion/code");

    // Nouveaux codes de secours : affichés une fois, les anciens ne valent plus.
    const mauvais = await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "renouveler", code: "000000" } });
    assert.equal(mauvais.statut, 401);
    avancer(t);
    const neufs = await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "renouveler", code: await codePour(amorce.cle) } });
    assert.equal(neufs.statut, 200);
    assert.match(neufs.texte, /Nouveaux codes de secours créés/);
    assert.equal((neufs.texte.match(/<code>[a-z0-9]{5}-[a-z0-9]{5}<\/code>/g) || []).length, 10);
    // Les nouveaux codes se copient, se téléchargent et s’impriment ; aucun texte explicatif.
    for (const attribut of ["data-df-copier", "data-df-telecharger", "data-df-imprimer"]) assert.equal(neufs.texte.split(`${attribut}>`).length - 1, 1, attribut);
    assert.match(neufs.texte, new RegExp(`data-df-codes-fixes data-utilisateur="${usager.identifiant}"`));
    assert.doesNotMatch(neufs.texte, /Affichés une seule fois/);
    const ancien = amorce.codes[0];
    const stockage = creerStockage(env);
    const hache = await empreinteCodeSecours(env, ancien);
    assert.ok(!(await stockage.parId(usager.id)).codes_secours.includes(hache));

    // Désactivation : le code est exigé.
    assert.equal((await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "desactiver", code: "000000" } })).statut, 401);
    avancer(t);
    const off = await nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "desactiver", code: await codePour(amorce.cle) } });
    assert.equal(off.statut, 200);
    assert.match(off.texte, /Double authentification désactivée/);
    const ligne = await stockage.parId(usager.id);
    assert.equal(ligne.totp_actif, 0);
    assert.equal(ligne.totp_secret, "");
    const evenements = (await lireCompte(env, usager.id)).map((e) => e.evenement);
    for (const attendu of ["double_facteur_activee", "double_facteur_desactivee", "codes_secours_renouveles"]) assert.ok(evenements.includes(attendu), attendu);

    // Intervenant : pas de désactivation.
    const interv = await creerCompte(env, { identifiant: "interv@exemple.ca", role: "intervenant" });
    avancer(t);
    const connecte = await seConnecter(env, interv, { code: await codePour(interv.cle, Date.now() + 30_000) });
    assert.equal(connecte.final.lieu, "/#/intervenant/tableau");
    avancer(t);
    const page2 = await connecte.nav.appel("/compte/double-facteur");
    assert.doesNotMatch(page2.texte, /action" value="desactiver"/);
    const refus = await connecte.nav.appel("/compte/double-facteur", { method: "POST", champs: { action: "desactiver", code: await codePour(interv.cle, Date.now() + 30_000) } });
    assert.equal(refus.statut, 403);
    assert.equal((await stockage.parId(interv.id)).totp_actif, 1);
  });

  test(`[${mode}] le journal du compte s’affiche pour l’usager et ne montre ni secret ni code`, async () => {
    const env = fabrique();
    const compte = await creerCompte(env, { identifiant: "journal@exemple.ca", role: "membre" });
    const { nav } = await seConnecter(env, compte);
    const page = await nav.appel("/compte/activite");
    assert.equal(page.statut, 200);
    assert.match(page.texte, /Connexion/);
    assert.doesNotMatch(page.texte, new RegExp(MOT));
    const hub = await nav.appel("/compte");
    assert.match(hub.texte, /Gérer votre compte/);
    assert.match(hub.texte, /Renseignements personnels/);
    assert.match(hub.texte, /Sécurité/);
    assert.match(hub.texte, /Désactivée/);
  });
}

test("sans compte réel (démonstration), /compte renvoie à l’accueil et /compte/etat le dit", async () => {
  const env = milieu();
  const nav = navigateur(env);
  const connexion = await nav.appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre", altcha: await solutionCaptcha(env) },
  });
  assert.equal(connexion.statut, 303);
  assert.deepEqual(JSON.parse((await nav.appel("/compte/etat")).texte), { compte: false });
  assert.equal((await nav.appel("/compte", { headers: { Accept: "text/html" } })).lieu, "/");
  const anonyme = navigateur(env);
  assert.equal((await anonyme.appel("/compte", { headers: { Accept: "text/html" } })).lieu, "/connexion");
  assert.equal((await anonyme.appel("/connexion/code")).lieu, "/connexion");
  assert.equal((await anonyme.appel("/connexion/2fa")).lieu, "/connexion");
});

test("TOTP : vecteur RFC 6238, tolérance d’une période, rien au-delà", async () => {
  const cle = versBase32(new TextEncoder().encode("12345678901234567890"));
  assert.equal(await codePour(cle, 59_000), "287082");
  assert.equal(await codePour(cle, 1_111_111_109_000), "081804");
  assert.equal(await codePour(cle, 1_234_567_890_000), "005924");
  assert.equal(await verifierCode(cle, "287082", 59_000), compteurPour(59_000));
  assert.equal(await verifierCode(cle, "287082", 59_000 + 30_000), compteurPour(59_000));
  assert.equal(await verifierCode(cle, "287082", 59_000 + 60_000), null);
  assert.equal(await verifierCode(cle, "28708", 59_000), null);
  assert.equal(await verifierCode(cle, "abcdef", 59_000), null);
  assert.deepEqual([...depuisBase32(cle)], [...new TextEncoder().encode("12345678901234567890")]);
});

test("le secret est scellé : autre contexte ou autre poivre, rien ne se lit", async () => {
  const env = milieu();
  const scelle = await chiffrer(env, "SECRETSECRET", "totp");
  assert.ok(!scelle.includes("SECRET"));
  assert.equal(await dechiffrer(env, scelle, "totp"), "SECRETSECRET");
  assert.equal(await dechiffrer(env, scelle, "amorce"), null);
  assert.equal(await dechiffrer(milieu({ PASSWORD_PEPPER: "autre" }), scelle, "totp"), null);
  assert.equal(await dechiffrer(env, `${scelle}x`, "totp"), null);
});

test("D1 : une ancienne table reçoit les colonnes du compte, deux fois sans erreur", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(ANCIEN_SCHEMA);
  const env = milieu({ UNIRA_DB: emballerSqlite(db) });
  const stockage = creerStockage(env);
  await stockage.inserer({ id: "id-ancien-1", nom: "Ancien", identifiant: "ancien", role: "membre", sel: "s", iterations: 1, passe_hmac: "h", statut: "approuve", cree_le: 1 });
  assert.equal((await stockage.parId("id-ancien-1")).admin, 0);
  const colonnes = () => db.prepare("PRAGMA table_info(comptes)").all().map((c) => c.name);
  for (const nom of ["admin", "totp_secret", "totp_actif", "totp_dernier", "codes_secours", "version_session", "derniere_connexion_le"]) {
    assert.equal(colonnes().filter((c) => c === nom).length, 1, nom);
  }
  // Nouvelle instance sur la même base : aucune erreur.
  const encore = creerStockage(milieu({ UNIRA_DB: emballerSqlite(db) }));
  assert.equal((await encore.parId("id-ancien-1")).nom, "Ancien");
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'journal_compte'").get());
  const fichier = readFileSync(new URL("../schema/003_compte.sql", import.meta.url), "utf8");
  for (const nom of ["admin", "totp_secret", "totp_actif", "totp_dernier", "codes_secours", "version_session"]) assert.match(fichier, new RegExp(`ADD COLUMN ${nom} `));
  assert.match(fichier, /CREATE TABLE IF NOT EXISTS journal_compte/);
  assert.match(fichier, /UPDATE comptes SET admin = 1 WHERE identifiant/);
  // Promotion par la commande documentée.
  db.prepare("UPDATE comptes SET admin = 1 WHERE identifiant = 'ancien' AND statut = 'approuve'").run();
  assert.equal((await encore.parId("id-ancien-1")).admin, 1);
  assert.equal(await encore.compterAdmins(), 1);
});

test("la double authentification : usager facultative, tout le reste obligatoire", () => {
  const cas = (role, admin = 0) => doubleFacteurExigee({ role, admin });
  assert.equal(cas("membre"), false);
  assert.equal(cas("visiteur"), false);
  assert.equal(cas("intervenant"), true);
  assert.equal(cas("organisme"), true);
  assert.equal(cas("membre", 1), true);
  assert.equal(createHash("sha256").update("x").digest("hex").length, 64);
});

/* Courriel d’avis au propriétaire à chaque demande de compte. */
async function demanderAvecContexte(env, { nom, identifiant, role = "membre" }, extras) {
  const nav = navigateur(env);
  const sel = selAleatoire();
  const champs = { ...champsNom(nom), identifiant, role, motif: "", sel, empreinte: await deriver(MOT, sel), iterations: "100000", altcha: await solutionCaptcha(env) };
  const corps = new URLSearchParams(champs);
  const request = new Request(`${ORIGINE}/connexion/demande`, {
    method: "POST",
    headers: { Origin: ORIGINE, "Content-Type": "application/x-www-form-urlencoded" },
    body: corps,
  });
  void nav;
  return onRequest({ request, env, next: async () => new Response("ok"), ...extras });
}

for (const mode of ["memoire", "d1"]) {
  const fabrique = (extra = {}) => (mode === "d1" ? milieu({ UNIRA_DB: emballerSqlite(new DatabaseSync(":memory:")), ...extra }) : milieu(extra));

  test(`[${mode}] une demande envoie un courriel sobre à l’adresse du compte administrateur`, async () => {
    const env = fabrique({ CF_EMAIL_API_TOKEN: "jeton-de-test", CF_ACCOUNT_ID: "abc123", COURRIEL_EXPEDITEUR: "avis@exemple.ca", ADMIN_COURRIEL: "repli@exemple.ca", ADMIN_WEBHOOK_URL: "https://crochet.exemple/unira" });
    await creerCompte(env, { identifiant: "proprio@exemple.ca", role: "intervenant", admin: true });
    const appels = [];
    const attentes = [];
    const reponse = await demanderAvecContexte(env, { nom: "Noémie Gagnon", identifiant: "noemie@exemple.ca" }, {
      fetch: async (url, init) => { appels.push({ url, init }); return new Response("{}", { status: 200 }); },
      waitUntil: (t) => attentes.push(t),
    });
    assert.equal(reponse.status, 200);
    await Promise.all(attentes);
    const courriel = appels.find((a) => a.url.includes("/email/sending/send"));
    assert.ok(courriel, "l’API Cloudflare est appelée");
    assert.equal(courriel.url, "https://api.cloudflare.com/client/v4/accounts/abc123/email/sending/send");
    assert.equal(courriel.init.headers.Authorization, "Bearer jeton-de-test");
    const corps = JSON.parse(courriel.init.body);
    assert.deepEqual(corps.to, ["proprio@exemple.ca"]);
    assert.equal(corps.from, "avis@exemple.ca");
    assert.match(corps.text, /Type de compte : Usager/);
    assert.match(corps.text, new RegExp(`${ORIGINE}/admin`));
    assert.doesNotMatch(corps.text + corps.html, /<b>/);
    assert.doesNotMatch(courriel.init.body, /noemie@exemple\.ca|empreinte|passe/i);
    assert.ok(appels.some((a) => a.url === "https://crochet.exemple/unira"), "le crochet reste appelé");
  });

  test(`[${mode}] sans compte administrateur, ADMIN_COURRIEL reçoit l’avis ; sans fournisseur, rien ne part`, async () => {
    const env = fabrique({ CF_EMAIL_API_TOKEN: "jeton-de-test", CF_ACCOUNT_ID: "abc123", COURRIEL_EXPEDITEUR: "avis@exemple.ca", ADMIN_COURRIEL: "repli@exemple.ca" });
    const appels = [];
    const attentes = [];
    await demanderAvecContexte(env, { nom: "Lou Tremblay", identifiant: "lou@exemple.ca" }, {
      fetch: async (url, init) => { appels.push({ url, init }); return new Response("{}", { status: 500 }); },
      waitUntil: (t) => attentes.push(t),
    });
    await Promise.all(attentes);
    assert.deepEqual(JSON.parse(appels[0].init.body).to, ["repli@exemple.ca"]);
    const sans = fabrique({ ADMIN_COURRIEL: "repli@exemple.ca" });
    const autres = [];
    const attendues = [];
    const rep = await demanderAvecContexte(sans, { nom: "Lou Tremblay", identifiant: "lou2@exemple.ca" }, {
      fetch: async (url) => { autres.push(url); return new Response("{}"); },
      waitUntil: (t) => attendues.push(t),
    });
    await Promise.all(attendues);
    assert.equal(rep.status, 200);
    assert.equal(autres.length, 0);
  });
}

test("courriel : Resend sert de repli gratuit et un destinataire invalide est écarté", async () => {
  const { destinatairesAdmin, envoyerCourriel, fournisseurCourriel, messageDemande } = await import("../functions/lib/courriel.js");
  assert.equal(fournisseurCourriel(milieu()), null);
  assert.equal(fournisseurCourriel(milieu({ CF_EMAIL_API_TOKEN: "x", CF_ACCOUNT_ID: "y", COURRIEL_EXPEDITEUR: "pas-un-courriel" })), null);
  assert.equal(fournisseurCourriel(milieu({ RESEND_API_KEY: "re_test" })).type, "resend");
  const env = milieu({ ADMIN_COURRIEL: "mauvais, ok@exemple.ca ; ok@exemple.ca" });
  assert.deepEqual(await destinatairesAdmin(env, creerStockage(env)), ["ok@exemple.ca"]);
  const appels = [];
  const ok = await envoyerCourriel(milieu({ RESEND_API_KEY: "re_test" }), async (url, init) => { appels.push({ url, init }); return new Response("{}"); }, ["ok@exemple.ca"], messageDemande({ nom: "A\nB", role: "organisme", lien: `${ORIGINE}/admin` }));
  assert.equal(ok, true);
  assert.equal(appels[0].url, "https://api.resend.com/emails");
  assert.equal(JSON.parse(appels[0].init.body).from, "Unira <onboarding@resend.dev>");
  assert.match(JSON.parse(appels[0].init.body).text, /Nom : A B/);
});

/* Codes de secours : copier, télécharger (.txt), imprimer ; clé à saisir copiable. */
test("l’étape du code QR : clé copiable, codes à copier, télécharger et imprimer, sans doublon", async () => {
  const env = milieu();
  const nav = navigateur(env);
  const page = (await nav.appel("/connexion")).texte;
  assert.equal(page.split("data-df-copier-cle>").length - 1, 1);
  for (const attribut of ["data-df-copier", "data-df-telecharger", "data-df-imprimer"]) assert.equal(page.split(`${attribut}>`).length - 1, 1, attribut);
  assert.match(page, />Copier la clé</);
  assert.match(page, />Télécharger</);
  assert.match(page, />Imprimer</);
  assert.doesNotMatch(page, /Copier les codes/);
  // Feuille d’impression : tout le reste de la page est masqué, la feuille seule s’affiche.
  assert.match(page, /@media print[\s\S]*body > \*:not\(\.feuille-impression\) \{ display: none !important; \}/);
  assert.match(page, /\.feuille-impression \{ display: none; \}/);
  assert.match(page, /\.snackbar \{/);
  assert.match(page, /role="group" aria-label="Codes de secours"/);
  // Le script passe la porte sans session (pas de redirection vers la connexion).
  const js = await nav.appel("/js/codes-secours.js");
  assert.equal(js.statut, 200);
  assert.equal(js.texte, "demo ouverte");
});

test("fichier .txt des codes de secours : titre, nom d’utilisateur, date, un code par ligne", async () => {
  const { dateDuJour, nomFichier, texteCodes } = await import("../js/codes-secours.js");
  const moment = new Date("2026-12-06T07:15:00Z");
  assert.equal(dateDuJour(moment), "2026-12-06");
  assert.equal(nomFichier(moment), "unira-codes-de-secours-2026-12-06.txt");
  const codes = ["abcde-12345", "fghij-67890"];
  const texte = texteCodes(codes, "samir@exemple.ca", moment);
  assert.deepEqual(texte.split("\r\n"), ["Unira · Codes de secours", "Nom d’utilisateur : samir@exemple.ca", "Date : 2026-12-06", "", ...codes, ""]);
  assert.doesNotMatch(texte, /mot de passe|clé/i);
});
