/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Appareils enregistrés et NIP : le NIP d’un appareil enregistré remplace le code pour un intervenant,
   jamais pour un administrateur ; révocation, essais côté serveur, journal en ajout seulement. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { etatAppareil, listerAppareils, lireJournalAppareils, revoquerAppareil } from "../functions/lib/appareils.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { codePour } from "../functions/lib/totp.js";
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
  async function appel(chemin, { method = "GET", champs, json, headers = {}, sansCookie = false } = {}) {
    const entetes = new Headers(headers);
    if (!sansCookie && pot.size) entetes.set("Cookie", cookie());
    entetes.set("Origin", ORIGINE);
    let body;
    if (champs) {
      body = new URLSearchParams(champs);
      entetes.set("Content-Type", "application/x-www-form-urlencoded");
    }
    if (json) {
      body = JSON.stringify(json);
      entetes.set("Content-Type", "application/json");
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
const NIP = "482916";

// Ouvre une session « mot de passe + code » sur un navigateur neuf.
async function ouvrirSession(t, env, compte) {
  avancer(t);
  const connecte = await seConnecter(env, compte, { code: await codePour(compte.cle, Date.now()) });
  return connecte;
}

async function installerNip(nav, nip = NIP, userAgent = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36") {
  const r = await nav.appel("/appareil/nip", { method: "POST", json: { nip, confirmation: nip }, headers: { "User-Agent": userAgent } });
  return { ...r, cookie: nav.pot.get("unira_appareil") };
}

function telephoneAvec(env, cookie) {
  const nav = navigateur(env);
  nav.pot.set("unira_appareil", cookie);
  return nav;
}

const deverrouiller = (nav, nip) => nav.appel("/appareil/deverrouiller", { method: "POST", champs: { nip } });

for (const mode of ["memoire", "d1"]) {
  const fabrique = () => (mode === "d1" ? milieu({ UNIRA_DB: emballerSqlite(new DatabaseSync(":memory:")) }) : milieu());

  test(`[${mode}] intervenant : appareil enregistré + NIP, pas de code ; le journal garde la trace`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "interv-nip@exemple.ca", role: "intervenant" });
    const { nav, final } = await ouvrirSession(t, env, interv);
    assert.equal(final.lieu, "/#/intervenant/tableau");
    const pose = await installerNip(nav);
    assert.equal(pose.statut, 200, pose.texte);
    assert.match(pose.cookie, /^v2\.[A-Za-z0-9_-]{16,40}\.[A-Za-z0-9_-]{40,60}$/);
    const telephone = telephoneAvec(env, pose.cookie);
    const ouvert = await deverrouiller(telephone, NIP);
    assert.equal(ouvert.lieu, "/#/intervenant/tableau", "pas de code demandé");
    assert.ok(telephone.pot.get("unira_session"));
    const evenements = (await lireJournalAppareils(env)).map((e) => e.evenement);
    assert.ok(evenements.includes("appareil_enregistre"));
    assert.ok(evenements.includes("connexion_nip"));
    assert.ok(!evenements.includes("double_facteur_demande"));
  });

  test(`[${mode}] administrateur : le code est toujours demandé, même avec l’appareil et le NIP`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const admin = await creerCompte(env, { identifiant: "admin-nip@exemple.ca", role: "intervenant", admin: true });
    const { nav } = await ouvrirSession(t, env, admin);
    const pose = await installerNip(nav);
    assert.equal(pose.statut, 200, pose.texte);
    const telephone = telephoneAvec(env, pose.cookie);
    const ouvert = await deverrouiller(telephone, NIP);
    assert.equal(ouvert.lieu, "/connexion/code");
    assert.ok(!telephone.pot.get("unira_session"));
    avancer(t);
    const fin = await telephone.appel("/connexion/code", { method: "POST", champs: { code: await codePour(admin.cle, Date.now()) } });
    assert.equal(fin.lieu, "/#/intervenant/tableau");
    const evenements = (await lireJournalAppareils(env)).map((e) => e.evenement);
    assert.ok(evenements.includes("double_facteur_demande"));
  });

  test(`[${mode}] nouvel appareil : le code est demandé une fois, puis le NIP suffit ; une session NIP ne peut pas en enregistrer un autre`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "deux-appareils@exemple.ca", role: "intervenant" });
    const premier = await ouvrirSession(t, env, interv);
    const a = await installerNip(premier.nav);
    // Un second appareil se connecte avec mot de passe + code (une fois), puis enregistre son NIP.
    const second = await ouvrirSession(t, env, interv);
    assert.equal(second.premier.lieu, "/connexion/code");
    const b = await installerNip(second.nav, "739150");
    assert.notEqual(a.cookie, b.cookie);
    const ouvert = await deverrouiller(telephoneAvec(env, b.cookie), "739150");
    assert.equal(ouvert.lieu, "/#/intervenant/tableau");
    // Le NIP d’un appareil n’ouvre pas l’autre : secrets distincts.
    const croise = await deverrouiller(telephoneAvec(env, a.cookie), "739150");
    assert.equal(croise.statut, 401);
    // Une session ouverte par NIP sur un appareil sans NIP ne peut pas en enregistrer un nouveau.
    const sessionNip = telephoneAvec(env, b.cookie);
    await deverrouiller(sessionNip, "739150");
    const sansCookie = navigateur(env);
    sansCookie.pot.set("unira_session", sessionNip.pot.get("unira_session"));
    const refus = await installerNip(sansCookie, "951038");
    assert.equal(refus.statut, 403);
    const liste = await listerAppareils(env, { compte: interv.id });
    assert.equal(liste.length, 2);
  });

  test(`[${mode}] jeton révoqué : le NIP n’ouvre plus rien et le code est de nouveau demandé`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "revoque@exemple.ca", role: "intervenant" });
    const { nav } = await ouvrirSession(t, env, interv);
    const pose = await installerNip(nav);
    const [appareil] = await listerAppareils(env, { compte: interv.id });
    assert.equal(etatAppareil(appareil), "actif");
    assert.equal(await revoquerAppareil(env, appareil.id, interv.id, { motif: "perdu" }), true);
    const telephone = telephoneAvec(env, pose.cookie);
    const refuse = await deverrouiller(telephone, NIP);
    assert.equal(refuse.lieu, "/connexion?app=1&nip=efface");
    assert.ok(!telephone.pot.get("unira_session"));
    assert.ok(!telephone.pot.get("unira_appareil"), "le cookie est effacé");
    // Retour au mot de passe : le code est exigé.
    const retour = await ouvrirSession(t, env, interv);
    assert.equal(retour.premier.lieu, "/connexion/code");
    const evenements = await lireJournalAppareils(env);
    const rev = evenements.find((e) => e.evenement === "appareil_revoque");
    assert.equal(rev.acteur, interv.id);
    assert.equal(rev.appareil_id, appareil.id);
  });

  test(`[${mode}] 5 NIP refusés révoquent l’appareil côté serveur ; rejouer l’ancien cookie ne remet pas le compteur à zéro`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "essais@exemple.ca", role: "intervenant" });
    const { nav } = await ouvrirSession(t, env, interv);
    const pose = await installerNip(nav);
    for (let i = 0; i < 4; i += 1) {
      // On rejoue chaque fois le MÊME cookie d’origine : le compte des essais est côté serveur.
      const essai = await deverrouiller(telephoneAvec(env, pose.cookie), "000111");
      assert.equal(essai.statut, 401);
    }
    const dernier = await deverrouiller(telephoneAvec(env, pose.cookie), "000111");
    assert.equal(dernier.lieu, "/connexion?app=1&nip=bloque");
    const bon = await deverrouiller(telephoneAvec(env, pose.cookie), NIP);
    assert.equal(bon.lieu, "/connexion?app=1&nip=efface");
    const [appareil] = await listerAppareils(env, { compte: interv.id });
    assert.equal(etatAppareil(appareil), "revoque");
    assert.equal(appareil.revoque_par, "système");
    const evenements = (await lireJournalAppareils(env)).map((e) => e.evenement);
    assert.equal(evenements.filter((e) => e === "nip_refuse").length, 4);
    assert.ok(evenements.includes("nip_bloque"));
  });

  test(`[${mode}] changer le mot de passe du compte invalide les appareils enregistrés`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "version@exemple.ca", role: "intervenant" });
    const { nav } = await ouvrirSession(t, env, interv);
    const pose = await installerNip(nav);
    const stockage = creerStockage(env);
    const sel = selAleatoire();
    await stockage.changerMotDePasse(interv.id, { sel, iterations: 100000, passe_hmac: await deriver(NOUVEAU, sel) });
    const refuse = await deverrouiller(telephoneAvec(env, pose.cookie), NIP);
    assert.equal(refuse.lieu, "/connexion?app=1&nip=efface");
    const [appareil] = await listerAppareils(env, { compte: interv.id });
    assert.equal(etatAppareil(appareil), "revoque");
  });

  test(`[${mode}] le serveur ne garde ni le NIP ni le jeton, et le journal ne contient aucun renseignement d’usager`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "secret@exemple.ca", role: "intervenant" });
    const { nav } = await ouvrirSession(t, env, interv);
    const pose = await installerNip(nav);
    const jeton = pose.cookie.split(".")[2];
    const [appareil] = await listerAppareils(env, { compte: interv.id });
    const tout = JSON.stringify(appareil) + JSON.stringify(await lireJournalAppareils(env));
    assert.ok(!tout.includes(jeton), "jeton en clair");
    assert.ok(!tout.includes(NIP), "NIP en clair");
    assert.ok(!tout.includes("secret@exemple.ca"), "courriel dans le journal");
    assert.match(appareil.nom, /Téléphone Android, Chrome/);
  });
}
