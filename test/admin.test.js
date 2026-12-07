import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest, genererJetonAcces, verifierJetonAcces } from "../functions/_middleware.js";
import { avecCaptcha, champsNom } from "./aide-captcha.js";
import { codePour } from "../functions/lib/totp.js";
import { etatLocal } from "../functions/lib/etat.js";
import { ENONCES_ADMIN, appliquerEnonces } from "../functions/lib/migration-admin.js";
import { lireJournal, noterJournal } from "../functions/lib/journal.js";
import { enregistrerSignalement, lireCapture, lireSignalements } from "../functions/lib/signalements.js";
import { stockLiens } from "../functions/lib/liens.js";
import {
  navigationVisible,
  normaliserReglagesPublics,
  ongletsPapiersVisibles,
} from "../js/reglages-demo.js";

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

function contexte(chemin, {
  method = "GET",
  env = milieu(),
  cookie = "",
  champs,
  headers = {},
  origine = true,
} = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  if (origine && !entetes.has("Origin")) entetes.set("Origin", ORIGINE);
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  let suivi = false;
  const next = async () => {
    suivi = true;
    return new Response("demo ouverte", { status: 200 });
  };
  return { contexte: { request, env, next }, aSuivi: () => suivi };
}

async function appel(chemin, brutes = {}) {
  const options = await avecCaptcha(chemin, brutes, brutes.env || milieu());
  const prepare = contexte(chemin, options);
  const reponse = await onRequest(prepare.contexte);
  return { reponse, texte: await reponse.text(), aSuivi: prepare.aSuivi(), env: options.env || milieu() };
}

/* Lien d’invitation : le GET montre le bouton sans ouvrir de session ; le POST ouvre la session. */
async function entrer(jeton, options = {}) {
  const vue = await appel(`/connexion?jeton=${encodeURIComponent(jeton)}`, options);
  assert.equal(vue.reponse.status, 200);
  assert.equal(vue.reponse.headers.get("set-cookie"), null);
  return appel("/connexion/invitation", {
    ...options,
    method: "POST",
    headers: { Origin: "https://unira.exemple", ...(options.headers || {}) },
    champs: { jeton },
  });
}

function cookieEmis(reponse, nom = "") {
  const tous = reponse.headers.getSetCookie?.() ?? [reponse.headers.get("set-cookie") || ""];
  const brut = nom ? tous.find((ligne) => ligne.startsWith(`${nom}=`)) : tous[0];
  return (brut || "").split(";")[0];
}

function decoderCookie(cookie) {
  const valeur = cookie.includes("=") ? cookie.split("=").slice(1).join("=") : cookie;
  const charge = valeur.slice(0, valeur.lastIndexOf("."));
  const remplissage = charge.length % 4 === 0 ? "" : "=".repeat(4 - (charge.length % 4));
  const json = Buffer.from(charge.replaceAll("-", "+").replaceAll("_", "/") + remplissage, "base64").toString();
  return JSON.parse(json);
}

function sha256(texte) {
  return createHash("sha256").update(String(texte)).digest("hex");
}

function resoudre(defi) {
  for (let nombre = 0; nombre <= defi.maxnumber; nombre += 1) {
    if (sha256(defi.salt + String(nombre)) === defi.challenge) return nombre;
  }
  throw new Error("Défi sans solution.");
}

function payload(defi, nombre) {
  return Buffer.from(JSON.stringify({
    algorithm: defi.algorithm,
    challenge: defi.challenge,
    number: nombre,
    salt: defi.salt,
    signature: defi.signature,
  })).toString("base64");
}

async function defiHttp(env) {
  const recu = await appel("/captcha", { env });
  const defi = JSON.parse(recu.texte);
  return payload(defi, resoudre(defi));
}

async function deriver(motDePasse, selBase64, iterations = 100_000) {
  const sel = Buffer.from(selBase64, "base64");
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: sel,
    iterations,
  }, cle, 256);
  return Buffer.from(bits).toString("hex");
}

function selAleatoire() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
}

async function demander(env, champs) {
  const sel = selAleatoire();
  const empreinte = await deriver(champs.mot || MOT, sel);
  let double = {};
  if (champs.role !== "membre") {
    // Hors usager, la double authentification fait partie de la demande.
    const amorce = JSON.parse((await appel("/connexion/2fa/amorce", { env, method: "POST" })).texte);
    double = { jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "oui" };
  }
  return appel("/connexion/demande", {
    env,
    method: "POST",
    champs: {
      ...champsNom(champs.nom),
      identifiant: champs.identifiant,
      role: champs.role,
      motif: champs.motif ?? "",
      sel,
      empreinte,
      iterations: "100000",
      altcha: await defiHttp(env),
      ...double,
    },
  });
}

async function ouvrirAdmin(env) {
  const entree = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/admin");
  const cookie = cookieEmis(entree.reponse, "unira_admin");
  assert.match(entree.reponse.headers.get("set-cookie"), /Path=\/admin/);
  return { cookie, jeton: decoderCookie(cookie).csrf };
}

function decoderCompte(html, identifiant) {
  const indice = html.indexOf(identifiant);
  assert.ok(indice > 0, identifiant);
  const voisin = html.slice(indice, indice + 4000);
  const trouve = voisin.match(/name="id" value="([^"]+)"/);
  assert.ok(trouve, voisin);
  return trouve[1];
}

function compacter(sql) {
  return sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
}

function emballerSqlite(db) {
  return {
    prepare(sql) {
      const fabriquer = (params) => ({
        bind(...nouveaux) {
          return fabriquer(nouveaux);
        },
        async run() {
          const info = db.prepare(sql).run(...params);
          return { success: true, meta: { changes: info.changes } };
        },
        async first() {
          return db.prepare(sql).get(...params) ?? null;
        },
        async all() {
          return { results: db.prepare(sql).all(...params) };
        },
      });
      return fabriquer([]);
    },
  };
}

test("la migration d’administration est idempotente, avec ou sans la colonne", async () => {
  const fichier = readFileSync(new URL("../schema/002_admin.sql", import.meta.url), "utf8");
  const comptes = readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8");
  assert.match(comptes, /derniere_connexion_le INTEGER/);
  const compact = compacter(fichier);
  for (const enonce of ENONCES_ADMIN) {
    assert.ok(compact.includes(compacter(enonce)), enonce.slice(0, 40));
  }
  assert.match(fichier, /CREATE TABLE IF NOT EXISTS liens_temporaires/);
  assert.match(fichier, /CREATE TABLE IF NOT EXISTS journal_activite/);
  assert.match(fichier, /CREATE TABLE IF NOT EXISTS reglages_demo/);

  const ancien = new DatabaseSync(":memory:");
  ancien.exec(`CREATE TABLE comptes (
    id TEXT PRIMARY KEY,
    nom TEXT NOT NULL,
    identifiant TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    motif TEXT,
    sel TEXT NOT NULL,
    iterations INTEGER NOT NULL,
    passe_hmac TEXT NOT NULL,
    statut TEXT NOT NULL,
    cree_le INTEGER NOT NULL,
    decide_le INTEGER
  )`);
  const baseAncienne = emballerSqlite(ancien);
  await appliquerEnonces(baseAncienne);
  await appliquerEnonces(baseAncienne);
  const colonnes = ancien.prepare("PRAGMA table_info(comptes)").all().map((ligne) => ligne.name);
  assert.equal(colonnes.filter((nom) => nom === "derniere_connexion_le").length, 1);
  assert.ok(ancien.prepare("SELECT name FROM sqlite_master WHERE name = 'liens_temporaires'").get());
  assert.ok(ancien.prepare("SELECT name FROM sqlite_master WHERE name = 'journal_activite'").get());
  assert.ok(ancien.prepare("SELECT name FROM sqlite_master WHERE name = 'reglages_demo'").get());
  assert.equal(ancien.prepare("PRAGMA table_info(journal_activite)").all().filter((ligne) => ligne.name === "auteur").length, 1);

  const frais = new DatabaseSync(":memory:");
  frais.exec(comptes);
  const baseFraiche = emballerSqlite(frais);
  await appliquerEnonces(baseFraiche);
  await appliquerEnonces(baseFraiche);
  const apres = frais.prepare("PRAGMA table_info(comptes)").all().map((ligne) => ligne.name);
  assert.equal(apres.filter((nom) => nom === "derniere_connexion_le").length, 1);
});

test("les rôles, la dernière connexion et le filtre tiennent sans D1", async () => {
  const env = milieu();
  const cree = await demander(env, {
    nom: "Louise Martin",
    identifiant: "louise.martin",
    role: "membre",
    motif: "Comité logement",
  });
  assert.equal(cree.reponse.status, 200);
  const { cookie, jeton } = await ouvrirAdmin(env);
  const avant = await appel("/admin?onglet=comptes", { env, cookie });
  assert.match(avant.texte, /Espace d’administration/);
  assert.match(avant.texte, /Repli mémoire/);
  assert.match(avant.texte, /Aucune connexion enregistrée/);
  const id = decoderCompte(avant.texte, "louise.martin");

  assert.equal((await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, id, action: "approuver", onglet: "comptes" },
  })).reponse.status, 303);

  const connexion = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "louise.martin", empreinte: "ab".repeat(32), derivation: "pbkdf2", espace: "membre" },
  });
  assert.equal(connexion.reponse.status, 401);

  const sel = JSON.parse((await appel("/connexion/sel?identifiant=louise.martin", { env })).texte).sel;
  const empreinte = await deriver(MOT, sel);
  const ouverte = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "louise.martin", empreinte, derivation: "pbkdf2", espace: "membre" },
  });
  assert.equal(ouverte.reponse.status, 303);
  assert.equal(ouverte.reponse.headers.get("location"), "/#/membre/accueil");
  const session = cookieEmis(ouverte.reponse, "unira_session");

  const apres = await appel("/admin", { env, cookie });
  assert.match(apres.texte, /Dernière connexion/);
  assert.match(apres.texte, /value="visiteur"/);
  assert.match(apres.texte, /value="organisme"/);
  assert.doesNotMatch(apres.texte, /Aucune connexion enregistrée/);
  assert.doesNotMatch(apres.texte, new RegExp(MOT));
  assert.doesNotMatch(apres.texte, /phrase-administration/);

  const organisme = await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, id, action: "role", role: "organisme", onglet: "comptes" },
  });
  assert.equal(organisme.reponse.status, 303);
  const coupe = await appel("/", { env, cookie: session, headers: { Accept: "text/html" } });
  assert.equal(coupe.reponse.status, 302);

  const retour = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "louise.martin", empreinte, derivation: "pbkdf2", espace: "membre" },
  });
  // Organisme sans double authentification : elle se configure avant d’aller plus loin.
  assert.equal(retour.reponse.headers.get("location"), "/connexion/2fa");
  assert.equal(cookieEmis(retour.reponse, "unira_session"), "");

  await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, id, action: "role", role: "visiteur", onglet: "comptes" },
  });
  const visiteur = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "louise.martin", empreinte, derivation: "pbkdf2", espace: "intervenant" },
  });
  assert.equal(visiteur.reponse.headers.get("location"), "/#/membre/accueil");

  const autre = await demander(env, { nom: "Samir Benali", identifiant: "samir.benali@exemple.ca", role: "intervenant" });
  assert.equal(autre.reponse.status, 200);
  const filtre = await appel("/admin?onglet=comptes&q=samir", { env, cookie });
  assert.match(filtre.texte, /samir\.benali/);
  assert.doesNotMatch(filtre.texte, /louise\.martin/);
  const statut = await appel("/admin?onglet=comptes&statut=en_attente", { env, cookie });
  assert.match(statut.texte, /samir\.benali/);
  assert.doesNotMatch(statut.texte.slice(statut.texte.indexOf("Demandes en attente")), /louise\.martin/);
});

test("un lien temporaire se crée, se révoque, et les anciens jetons restent valides", async () => {
  const env = milieu();
  const { cookie, jeton } = await ouvrirAdmin(env);
  const cree = await appel("/admin", {
    env,
    method: "POST",
    cookie,
    champs: { jeton, action: "creer_lien", duree: "2", libelle: "Organisme X", espace: "membre", onglet: "liens" },
  });
  assert.equal(cree.reponse.status, 200);
  assert.match(cree.texte, /Copier le lien/);
  assert.match(cree.texte, /Organisme X/);
  assert.match(cree.texte, /<h2>Liens<\/h2>/);
  assert.match(cree.texte, /<td data-libelle="État"><span class="pastille-statut" data-statut="approuve">Actif<\/span>/);
  const url = cree.texte.match(/id="lien-cree">([^<]+)</)[1];
  const jetonLien = new URL(url).searchParams.get("jeton");
  assert.ok(jetonLien);
  const charge = decoderCookie(jetonLien);
  assert.equal(typeof charge.jti, "string");
  assert.doesNotMatch(JSON.stringify(etatLocal(env).liens), new RegExp(jetonLien.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const ouvre = await entrer(jetonLien, { env });
  assert.equal(ouvre.reponse.status, 303);
  assert.equal(ouvre.reponse.headers.get("location"), "/#/membre/accueil");

  const journal = await appel("/admin?onglet=journal&categorie=lien", { env, cookie });
  assert.match(journal.texte, /Lien temporaire créé/);
  assert.doesNotMatch(journal.texte, new RegExp(jetonLien.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(journal.texte, /phrase-administration|phrase-secrete/);
  assert.doesNotMatch(journal.texte, /Demande de compte/);

  const encore = await appel("/admin?onglet=liens", { env, cookie });
  assert.doesNotMatch(encore.texte, new RegExp(jetonLien.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(encore.texte, /<td data-libelle="Utilisations"><span>1<br><span class="meta">Dernière :/);
  const idLien = /name="ids" value="([^"]+)" form="groupe-liens" aria-label="Sélectionner Organisme X"/.exec(encore.texte)[1];
  const revoque = await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, id: idLien, action: "revoquer_lien", onglet: "liens" },
  });
  assert.equal(revoque.reponse.status, 303);
  const ferme = await entrer(jetonLien, { env });
  assert.equal(ferme.reponse.status, 200);
  assert.match(ferme.texte, /Lien expiré ou invalide/);

  const ancien = await genererJetonAcces(env, { heures: 2, espace: "membre" });
  assert.equal(JSON.parse(Buffer.from(ancien.jeton.slice(0, ancien.jeton.indexOf(".")), "base64url").toString()).jti, undefined);
  const toujours = await entrer(ancien.jeton, { env });
  assert.equal(toujours.reponse.status, 303);
  assert.equal(toujours.reponse.headers.get("location"), "/#/membre/accueil");
  assert.equal((await verifierJetonAcces(ancien.jeton, env, Date.now())).jti, null);

  const acces = await stockLiens(env);
  const passe = crypto.randomUUID();
  await acces.stock.inserer({
    id: passe,
    libelle: "Déjà fini",
    cree_le: Date.now() - 10_000,
    expire_le: Date.now() - 1000,
  });
  const classes = await appel("/admin?onglet=liens", { env, cookie });
  assert.match(classes.texte, /Déjà fini<\/strong><\/td>\s*<td data-libelle="État"><span class="pastille-statut" data-statut="refuse">Expiré/);
  assert.match(classes.texte, /Organisme X<\/strong><\/td>\s*<td data-libelle="État"><span class="pastille-statut" data-statut="revoque">Révoqué/);
  assert.match((await appel("/admin?onglet=liens&etat=expire", { env, cookie })).texte, /1 à 1 sur 1/);
});

test("le journal masque les secrets et reste borné", async () => {
  const env = milieu();
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_echouee",
    sujet: env.ADMIN_PASS,
    detail: `jeton=${"a".repeat(40)}`,
  });
  const lignes = await lireJournal(env, "connexion");
  assert.equal(lignes[0].sujet, "(masqué)");
  assert.match(lignes[0].detail, /jeton=\(omis\)/);
  assert.doesNotMatch(JSON.stringify(lignes), new RegExp(env.ADMIN_PASS));

  for (let i = 0; i < 310; i += 1) {
    await noterJournal(env, {
      categorie: "compte",
      evenement: "approbation",
      sujet: `personne-${i}`,
      detail: "lot",
      cree_le: 1_000 + i,
    });
  }
  assert.ok(etatLocal(env).journal.length <= 300);
  const vue = await lireJournal(env, "");
  assert.ok(vue.length <= 80);
});

test("les réglages ferment les inscriptions et pilotent la démo", async () => {
  const env = milieu();
  const { cookie, jeton } = await ouvrirAdmin(env);
  const ferme = await appel("/admin", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      action: "enregistrer_reglages",
      onglet: "reglages",
      bandeau_actif: "1",
      bandeau_texte: "Bienvenue à l’organisme",
      module_documents: "1",
      module_formulaires: "1",
      module_courrier: "1",
    },
  });
  assert.equal(ferme.reponse.status, 303);
  const page = await appel("/connexion?vue=demande", { env });
  assert.match(page.texte, /Demander un compte/);
  assert.match(page.texte, /Les demandes de compte sont temporairement fermées/);
  assert.doesNotMatch(page.texte, /id="formulaire-demande"/);

  const refusee = await demander(env, { nom: "Camille Roy", identifiant: "camille.roy", role: "membre" });
  assert.equal(refusee.reponse.status, 403);
  assert.match(refusee.texte, /temporairement fermées/);
  assert.doesNotMatch(refusee.texte, /Demande enregistrée/);

  const demo = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  const session = cookieEmis(demo.reponse, "unira_session");
  const publics = await appel("/demo/reglages", { env, cookie: session });
  const json = JSON.parse(publics.texte);
  assert.equal(json.bandeauActif, true);
  assert.equal(json.bandeauTexte, "Bienvenue à l’organisme");
  assert.equal(json.modules.messagerie, false);
  assert.equal(json.modules.demandes, false);
  assert.equal(json.modules.documents, true);
  assert.equal(json.modules.courrier, true);
  assert.equal(json.modules.telephone, false);
  assert.equal(json.modules.agenda, false);
  assert.equal(json.modules.acces, false);
  const sansSession = await appel("/demo/reglages", { env });
  assert.equal(sansSession.reponse.status, 401);

  const navigation = navigationVisible([
    ["accueil", "Accueil"],
    ["messages", "Messages"],
    ["acces", "Accès"],
    ["papiers", "Papiers"],
  ], normaliserReglagesPublics(json));
  assert.deepEqual(navigation.map(([vue]) => vue), ["accueil", "papiers"]);
  const onglets = ongletsPapiersVisibles([
    { id: "documents" },
    { id: "courrier" },
    { id: "formulaires" },
  ], { ...normaliserReglagesPublics(json), formulaires: false });
  assert.deepEqual(onglets.map((onglet) => onglet.id), ["documents", "courrier"]);

  const journal = await appel("/admin?onglet=journal&categorie=reglages", { env, cookie });
  assert.match(journal.texte, /Inscriptions fermées/);
  assert.match(journal.texte, /Masqué : Téléphone/);
  assert.match(journal.texte, /Masqué : Courriel/);
  assert.doesNotMatch(journal.texte, /Bienvenue à l’organisme/);

  const reset = await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, action: "reinitialiser_reglages", onglet: "reglages" },
  });
  assert.equal(reset.reponse.status, 303);
  const rouverte = await appel("/connexion", { env });
  assert.match(rouverte.texte, /id="formulaire-demande"/);
  assert.doesNotMatch(rouverte.texte, /temporairement fermées/);
});

test("D1 conserve les métadonnées sans le jeton, et un repli reste lisible", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = milieu({ UNIRA_DB: emballerSqlite(db) });
  const { cookie, jeton } = await ouvrirAdmin(env);
  assert.match((await appel("/admin", { env, cookie })).texte, /Connexion D1 active/);
  const cree = await appel("/admin", {
    env,
    method: "POST",
    cookie,
    champs: { jeton, action: "creer_lien", duree: "4", libelle: "Halte", espace: "intervenant" },
  });
  const url = cree.texte.match(/id="lien-cree">([^<]+)</)[1];
  const jetonLien = new URL(url).searchParams.get("jeton");
  const ligne = db.prepare("SELECT * FROM liens_temporaires").get();
  assert.equal(ligne.libelle, "Halte");
  assert.equal(ligne.utilisations, 0);
  assert.equal(ligne.revoque_le, null);
  assert.doesNotMatch(JSON.stringify(ligne), new RegExp(jetonLien.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const journal = db.prepare("SELECT sujet, detail FROM journal_activite").all();
  assert.equal(journal.some((entree) => entree.sujet === "Halte"), true);
  assert.doesNotMatch(JSON.stringify(journal), /jeton|phrase-administration/);

  // Un filtre de courriel qui ouvre le lien (GET ou HEAD) ne compte rien et n’ouvre aucune session.
  for (let i = 0; i < 3; i += 1) {
    const filtre = await appel(`/connexion?jeton=${encodeURIComponent(jetonLien)}`, { env });
    assert.equal(filtre.reponse.status, 200);
    assert.match(filtre.texte, /Entrer dans la démo/);
    assert.equal(filtre.reponse.headers.get("set-cookie"), null);
  }
  await appel(`/connexion?jeton=${encodeURIComponent(jetonLien)}`, { env, method: "HEAD" });
  assert.equal(db.prepare("SELECT utilisations FROM liens_temporaires").get().utilisations, 0);
  await entrer(jetonLien, { env });
  assert.equal(db.prepare("SELECT utilisations FROM liens_temporaires").get().utilisations, 1);
  // Le lien reste réutilisable jusqu’à son expiration.
  const deuxieme = await entrer(jetonLien, { env });
  assert.equal(deuxieme.reponse.status, 303);
  assert.match(deuxieme.reponse.headers.get("set-cookie"), /unira_session=/);
  assert.equal(db.prepare("SELECT utilisations FROM liens_temporaires").get().utilisations, 2);

  const compte = await demander(env, { nom: "Noémie Gagnon", identifiant: "noemie.gagnon", role: "membre" });
  assert.equal(compte.reponse.status, 200);
  const liste = await appel("/admin", { env, cookie });
  const id = decoderCompte(liste.texte, "noemie.gagnon");
  await appel("/admin", {
    env, method: "POST", cookie, champs: { jeton, id, action: "approuver" },
  });
  const sel = JSON.parse((await appel("/connexion/sel?identifiant=noemie.gagnon", { env })).texte).sel;
  const empreinte = await deriver(MOT, sel);
  await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "noemie.gagnon", empreinte, derivation: "pbkdf2", espace: "membre" },
  });
  const stocke = db.prepare("SELECT derniere_connexion_le, passe_hmac FROM comptes WHERE identifiant = ?").get("noemie.gagnon");
  assert.ok(stocke.derniere_connexion_le > 0);
  assert.notEqual(stocke.passe_hmac, MOT);
  assert.doesNotMatch(stocke.passe_hmac, new RegExp(MOT));

  const casse = milieu({
    UNIRA_DB: {
      prepare() {
        throw new Error("migration absente");
      },
    },
  });
  const secours = await ouvrirAdmin(casse);
  const page = await appel("/admin", { env: casse, cookie: secours.cookie });
  assert.equal(page.reponse.status, 200);
  assert.match(page.texte, /Repli mémoire/);
  assert.doesNotMatch(page.texte, /n’est pas encore appliquée/);
  assert.doesNotMatch(page.texte, /Aucune base D1 n’est reliée/);
  const lienMemoire = await appel("/admin", {
    env: casse,
    method: "POST",
    cookie: secours.cookie,
    champs: { jeton: secours.jeton, action: "creer_lien", duree: "24", libelle: "Secours", espace: "membre" },
  });
  assert.equal(lienMemoire.reponse.status, 200);
  assert.match(lienMemoire.texte, /Copier le lien/);
});

test("un signalement traité se retire après confirmation, et l’événement va au journal", async () => {
  const env = milieu();
  const garde = await enregistrerSignalement(env, {
    genre: "bogue",
    types: "Navigation",
    ecran: "Messages",
    description: "À conserver.",
  }, 1_000);
  const cible = await enregistrerSignalement(env, {
    genre: "bogue",
    types: "Affichage",
    ecran: "Accueil",
    description: "Bouton trop petit.",
  }, 2_000, { capture: { type: "image/jpeg", base64: "aabb" }, journal: { app: { version: "demo-2026.12" }, contexte: { ecran: "Accueil" }, entrees: [] } });
  assert.equal(garde.ok, true);
  assert.equal(cible.ok, true);
  const { cookie, jeton } = await ouvrirAdmin(env);
  const page = await appel("/admin?onglet=signalements", { env, cookie });
  assert.match(page.texte, /<details class="confirmer">/);
  assert.match(page.texte, />Retirer</);
  assert.match(page.texte, /name="action" value="supprimer_signalement"/);
  assert.match(page.texte, /Confirmer le retrait/);
  assert.match(page.texte, /Cette action est définitive/);
  assert.match(page.texte, /data-annuler>Annuler</);
  assert.match(page.texte, /<h3>Journal technique<\/h3>/);
  assert.match(page.texte, /Entrées : aucune/);
  assert.doesNotMatch(page.texte, /Aucune entrée/);

  const refuse = await appel("/admin", {
    env, method: "POST", cookie,
    champs: { jeton: "mauvais", id: cible.entree.id, action: "supprimer_signalement", onglet: "signalements" },
  });
  assert.equal(refuse.reponse.status, 403);
  assert.equal((await lireSignalements(env)).length, 2);

  const retrait = await appel("/admin", {
    env, method: "POST", cookie,
    champs: { jeton, id: cible.entree.id, action: "supprimer_signalement", onglet: "signalements" },
  });
  assert.equal(retrait.reponse.status, 303);
  assert.equal(retrait.reponse.headers.get("location"), "/admin?onglet=signalements");
  const reste = await lireSignalements(env);
  assert.equal(reste.length, 1);
  assert.equal(reste[0].id, garde.entree.id);
  assert.equal(await lireCapture(env, cible.entree.id), null);

  const journal = await appel("/admin?onglet=journal&categorie=signalement", { env, cookie });
  assert.match(journal.texte, /Signalement retiré/);
  assert.match(journal.texte, /Affichage/);
  assert.match(journal.texte, /Accueil/);
  assert.match(journal.texte, /Bouton trop petit/);
  assert.doesNotMatch(journal.texte, /À conserver/);
  assert.doesNotMatch(journal.texte, /Navigation/);
});
