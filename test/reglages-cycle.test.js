/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Délais d’inactivité et décompte des comptes facturés : lecture et écriture
   réservées à l’administration Unira, jamais à un admin d’organisme. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { avecCaptcha, champsNom, solutionCaptcha } from "./aide-captcha.js";
import { codePour } from "../functions/lib/totp.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { ENONCES_ADMIN, appliquerEnonces } from "../functions/lib/migration-admin.js";
import { decompteFacturationDemo, ORGANISME_DEMO } from "../functions/lib/reglages-cycle.js";
import scenario from "../data/scenario.json" with { type: "json" };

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
  const next = async () => new Response("demo ouverte", { status: 200 });
  return { request, env, next };
}

async function appel(chemin, brutes = {}) {
  const options = await avecCaptcha(chemin, brutes, brutes.env || milieu());
  const reponse = await onRequest(contexte(chemin, options));
  return { reponse, texte: await reponse.text(), env: options.env || milieu() };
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


function navigateur(env) {
  const pot = new Map();
  const cookie = () => [...pot].map(([k, v]) => `${k}=${v}`).join("; ");
  async function aller(chemin, { method = "GET", champs, headers = {}, sansCookie = false } = {}) {
    const options = await avecCaptcha(chemin, { method, champs, headers, env }, env);
    const entetes = new Headers(options.headers || headers);
    if (!sansCookie && pot.size) entetes.set("Cookie", cookie());
    if (!entetes.has("Origin")) entetes.set("Origin", ORIGINE);
    let body;
    if (options.champs) {
      body = new URLSearchParams(options.champs);
      entetes.set("Content-Type", "application/x-www-form-urlencoded");
    }
    const request = new Request(`${ORIGINE}${chemin}`, { method: options.method || method, headers: entetes, body });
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
  return { aller, pot, cookie };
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

async function ouvrirAdmin(env) {
  const entree = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  assert.equal(entree.reponse.status, 303);
  const cookie = cookieEmis(entree.reponse, "unira_admin");
  return { cookie, jeton: decoderCookie(cookie).csrf };
}

async function creerEtConnecter(env, { identifiant, role, admin = false, nom = "Personne Test" }) {
  const nav = navigateur(env);
  const sel = selAleatoire();
  const empreinte = await deriver(MOT, sel);
  // Le formulaire public n’offre pas le rôle « organisme » : on l’attribue après.
  const champs = {
    ...champsNom(nom),
    identifiant,
    role: role === "membre" || role === "visiteur" ? "membre" : "intervenant",
    motif: "",
    sel,
    empreinte,
    iterations: "100000",
    altcha: await solutionCaptcha(env),
  };
  let codes = [];
  if (champs.role !== "membre") {
    const amorce = JSON.parse((await nav.aller("/connexion/2fa/amorce", { method: "POST" })).texte);
    codes = amorce.codes || [];
    Object.assign(champs, { jeton_2fa: amorce.jeton, code_2fa: await codePour(amorce.cle), conserve: "oui" });
  }
  const demande = await nav.aller("/connexion/demande", { method: "POST", champs });
  assert.equal(demande.statut, 200, demande.texte.slice(0, 300));
  const stockage = creerStockage(env);
  const compte = await stockage.parIdentifiant(identifiant);
  await stockage.decider(compte.id, "approuve", Date.now());
  if (role === "organisme" || role === "visiteur") await stockage.changerRole(compte.id, role, Date.now());
  if (admin) await stockage.fixerAdmin(compte.id, true);
  const selLu = JSON.parse((await nav.aller(`/connexion/sel?identifiant=${encodeURIComponent(identifiant)}`)).texte).sel;
  const premier = await nav.aller("/connexion", {
    method: "POST",
    champs: {
      identifiant,
      empreinte: await deriver(MOT, selLu),
      derivation: "pbkdf2",
      espace: role === "membre" || role === "visiteur" ? "membre" : "intervenant",
      altcha: await solutionCaptcha(env),
    },
  });
  let session = premier;
  if (premier.lieu === "/connexion/code") {
    session = await nav.aller("/connexion/code", {
      method: "POST",
      champs: { code: codes[0] },
    });
  }
  const cookie = nav.cookie();
  assert.ok(cookie.includes("unira_session="), `session absente (${session.statut} ${session.lieu}) ${cookie}`);
  return { cookie, compte };
}

test("le jeu de démonstration facture 4 comptes sur 5 après application du cycle", () => {
  const decompte = decompteFacturationDemo(ORGANISME_DEMO);
  assert.deepEqual(decompte, { facturables: 4, total: 5 });
  assert.deepEqual(decompte, decompteFacturationDemo(ORGANISME_DEMO, {}, scenario.aujourdhui, scenario));
});

test("un admin d’organisme reçoit 403 à la lecture et à l’écriture des délais d’inactivité", async () => {
  const env = milieu();
  const org = await creerEtConnecter(env, {
    identifiant: "coordination@exemple.ca",
    role: "organisme",
    nom: "Julie Tremblay",
  });
  const lecture = await appel("/admin/cycle", { env, cookie: org.cookie });
  assert.equal(lecture.reponse.status, 403);
  assert.equal(JSON.parse(lecture.texte).erreur, "interdit");
  assert.doesNotMatch(lecture.texte, /Inactivité|facturés|desactivationJours|180/);

  const ecriture = await appel("/admin/cycle", {
    env,
    method: "POST",
    cookie: org.cookie,
    champs: {
      organisme: ORGANISME_DEMO,
      rappelJours: "7",
      desactivationJours: "60",
      archivageMois: "3",
      jeton: "quelconque",
    },
  });
  assert.equal(ecriture.reponse.status, 403);
  assert.equal(JSON.parse(ecriture.texte).erreur, "interdit");
});

test("un intervenant sans rôle d’administrateur Unira reçoit 403", async () => {
  const env = milieu();
  const interv = await creerEtConnecter(env, {
    identifiant: "samira@exemple.ca",
    role: "intervenant",
    nom: "Samira Nguyen",
  });
  const lecture = await appel("/admin/cycle", { env, cookie: interv.cookie });
  assert.equal(lecture.reponse.status, 403);
});

test("sans session, la lecture et l’écriture des délais d’inactivité reçoivent 403", async () => {
  const env = milieu();
  assert.equal((await appel("/admin/cycle", { env })).reponse.status, 403);
  assert.equal((await appel("/admin/cycle", {
    env, method: "POST", champs: { organisme: ORGANISME_DEMO, rappelJours: "7", desactivationJours: "60", archivageMois: "3" },
  })).reponse.status, 403);
});

test("l’admin Unira lit et enregistre les délais d’inactivité, et le volet Réglages les affiche", async () => {
  const env = milieu();
  const { cookie, jeton } = await ouvrirAdmin(env);
  const lecture = await appel("/admin/cycle", { env, cookie });
  assert.equal(lecture.reponse.status, 200);
  const json = JSON.parse(lecture.texte);
  const maison = json.organismes.find((item) => item.organisme === ORGANISME_DEMO);
  assert.ok(maison);
  assert.equal(maison.rappelJours, 30);
  assert.equal(maison.desactivationJours, 180);
  assert.equal(maison.archivageMois, 12);
  assert.equal(maison.facturables, 4);
  assert.equal(maison.total, 5);

  const page = await appel("/admin?onglet=reglages", { env, cookie });
  assert.equal(page.reponse.status, 200);
  assert.match(page.texte, /Inactivité des comptes · Maison des Berges/);
  assert.doesNotMatch(page.texte, /Comptes facturés/);
  assert.match(page.texte, /name="action" value="enregistrer_reglages"/);
  assert.match(page.texte, /class="champ-saisie"/);
  assert.match(page.texte, /<span class="suffixe">jours<\/span>/);
  assert.match(page.texte, /<span class="suffixe">mois<\/span>/);
  assert.doesNotMatch(page.texte, /charles@tison\.pro/);

  const ecriture = await appel("/admin/cycle", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      organisme: ORGANISME_DEMO,
      rappelJours: "14",
      desactivationJours: "90",
      archivageMois: "6",
    },
  });
  assert.equal(ecriture.reponse.status, 200);
  const enregistre = JSON.parse(ecriture.texte);
  assert.equal(enregistre.ok, true);
  assert.equal(enregistre.desactivationJours, 90);
  assert.equal(enregistre.rappelJours, 14);
  assert.equal(enregistre.archivageMois, 6);

  const relue = JSON.parse((await appel("/admin/cycle", { env, cookie })).texte);
  const apres = relue.organismes.find((item) => item.organisme === ORGANISME_DEMO);
  assert.equal(apres.desactivationJours, 90);
  assert.equal(apres.rappelJours, 14);
  assert.equal(apres.archivageMois, 6);

  const formulaire = await appel("/admin", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      action: "enregistrer_cycle",
      onglet: "reglages",
      organisme: ORGANISME_DEMO,
      rappelJours: "21",
      desactivationJours: "120",
      archivageMois: "8",
    },
  });
  assert.equal(formulaire.reponse.status, 303);
  assert.equal(formulaire.reponse.headers.get("location"), "/admin?onglet=reglages&organisme=Maison%20des%20Berges");
  const vu = await appel("/admin?onglet=reglages", { env, cookie });
  const champ = vu.texte.match(/<input id="cycle-desactivationJours-[^"]+"[^>]*>/);
  assert.ok(champ, "champ de désactivation absent du volet Réglages");
  assert.match(champ[0], /value="120"/);
  const api = JSON.parse((await appel("/admin/cycle", { env, cookie })).texte);
  assert.equal(api.organismes.find((item) => item.organisme === ORGANISME_DEMO).desactivationJours, 120);
  const journal = await appel("/admin?onglet=journal&categorie=reglages", { env, cookie });
  assert.match(journal.texte, /Délais d’inactivité modifiés/);
  assert.match(journal.texte, /Maison des Berges/);
});

test("D1 conserve les délais d’inactivité par organisme", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = milieu({ UNIRA_DB: emballerSqlite(db) });
  await appliquerEnonces(env.UNIRA_DB);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'reglages_cycle'").get());
  const { cookie, jeton } = await ouvrirAdmin(env);
  const ecriture = await appel("/admin/cycle", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      organisme: ORGANISME_DEMO,
      rappelJours: "10",
      desactivationJours: "100",
      archivageMois: "9",
    },
  });
  assert.equal(ecriture.reponse.status, 200);
  const ligne = db.prepare("SELECT * FROM reglages_cycle WHERE organisme = ?").get(ORGANISME_DEMO);
  assert.equal(ligne.rappel_jours, 10);
  assert.equal(ligne.desactivation_jours, 100);
  assert.equal(ligne.archivage_mois, 9);
  const lecture = JSON.parse((await appel("/admin/cycle", { env, cookie })).texte);
  const maison = lecture.organismes.find((item) => item.organisme === ORGANISME_DEMO);
  assert.equal(maison.desactivationJours, 100);
  const page = await appel("/admin?onglet=reglages", { env, cookie });
  assert.match(page.texte, /Connexion D1 active/);
  assert.match(page.texte, /Comptes facturés : <strong>4<\/strong> sur 5/);
});

test("le schéma d’administration documente la table des délais d’inactivité", () => {
  const fichier = readFileSync(new URL("../schema/002_admin.sql", import.meta.url), "utf8");
  const increment = readFileSync(new URL("../schema/008_reglages_cycle.sql", import.meta.url), "utf8");
  assert.match(fichier, /CREATE TABLE IF NOT EXISTS reglages_cycle/);
  assert.match(increment, /CREATE TABLE IF NOT EXISTS reglages_cycle/);
  const compact = (sql) => sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
  const enonce = ENONCES_ADMIN.find((ligne) => ligne.includes("reglages_cycle"));
  assert.ok(enonce);
  assert.ok(compact(fichier).includes(compact(enonce)));
});

test("l’espace organisme de la démo ne rend plus le bloc d’inactivité", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /htmlReglagesCycle/);
  assert.doesNotMatch(app, /reglages-cycle/);
});

test("le volet Réglages n’a qu’un Enregistrer, des champs à suffixe, et retire les textes d’aide", async () => {
  const env = milieu();
  const { cookie } = await ouvrirAdmin(env);
  const page = await appel("/admin?onglet=reglages", { env, cookie });
  assert.equal(page.reponse.status, 200);
  const enregistrer = [...page.texte.matchAll(/>(Enregistrer)</g)];
  assert.equal(enregistrer.length, 1, "un seul bouton Enregistrer sur le volet");
  assert.match(page.texte, /Rétablir les valeurs par défaut/);
  assert.doesNotMatch(page.texte, /Les mots de passe et les jetons ne sont pas affichés/);
  assert.doesNotMatch(page.texte, /Aucune base D1 n’est reliée/);
  assert.doesNotMatch(page.texte, /Les données restent dans cette instance/);
  assert.doesNotMatch(page.texte, /Si la case est vide/);
  assert.doesNotMatch(page.texte, /Texte court, en plus du rappel/);
  assert.doesNotMatch(page.texte, /jours sans activité/);
  assert.match(page.texte, /input\[type="number"\]/);
  assert.match(page.texte, /data-onglets-cadre/);
  assert.match(page.texte, /<span class="onglet-court">Liens<\/span>/);
  assert.doesNotMatch(page.texte, /name="action" value="enregistrer_cycle"/);
});

test("enregistrer les réglages enregistre aussi les délais d’inactivité", async () => {
  const env = milieu();
  const { cookie, jeton } = await ouvrirAdmin(env);
  const formulaire = await appel("/admin", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      action: "enregistrer_reglages",
      onglet: "reglages",
      organisme: ORGANISME_DEMO,
      rappelJours: "11",
      desactivationJours: "95",
      archivageMois: "4",
      inscriptions_ouvertes: "1",
    },
  });
  assert.equal(formulaire.reponse.status, 303);
  assert.equal(formulaire.reponse.headers.get("location"), "/admin?onglet=reglages&organisme=Maison%20des%20Berges");
  const api = JSON.parse((await appel("/admin/cycle", { env, cookie })).texte);
  const maison = api.organismes.find((item) => item.organisme === ORGANISME_DEMO);
  assert.equal(maison.desactivationJours, 95);
  assert.equal(maison.rappelJours, 11);
  assert.equal(maison.archivageMois, 4);
});

test("plusieurs organismes : un sélecteur choisit lequel afficher", async () => {
  const env = milieu();
  const { cookie, jeton } = await ouvrirAdmin(env);
  const autre = "Centre du Havre";
  const ecriture = await appel("/admin/cycle", {
    env,
    method: "POST",
    cookie,
    champs: {
      jeton,
      organisme: autre,
      rappelJours: "7",
      desactivationJours: "60",
      archivageMois: "3",
    },
  });
  assert.equal(ecriture.reponse.status, 200);
  const page = await appel("/admin?onglet=reglages", { env, cookie });
  assert.match(page.texte, /<legend>Inactivité des comptes<\/legend>/);
  assert.match(page.texte, /<select id="cycle-organisme" name="organisme" data-cycle-organisme/);
  assert.match(page.texte, new RegExp(`<option value="${autre}"`));
  const choisie = await appel(`/admin?onglet=reglages&organisme=${encodeURIComponent(autre)}`, { env, cookie });
  assert.match(choisie.texte, new RegExp(`<option value="${autre}" selected>`));
  const champ = choisie.texte.match(/<input id="cycle-desactivationJours-[^"]+"[^>]*>/);
  assert.ok(champ);
  assert.match(champ[0], /value="60"/);
});
