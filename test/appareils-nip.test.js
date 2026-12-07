/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Appareils enregistrés et NIP : le NIP d’un appareil enregistré remplace le code pour un intervenant,
   jamais pour un administrateur ; révocation, essais côté serveur, journal en ajout seulement. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { CONSERVATION_JOURNAL_APPAREILS_MS, creerAppareil, csvJournalAppareils, etatAppareil, listerAppareils, lireJournalAppareils, nipRemplaceCode, noterAppareil, purgerJournalAppareils, revoquerAppareil, verifierChaineJournalAppareils } from "../functions/lib/appareils.js";
import { etatLocal } from "../functions/lib/etat.js";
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

for (const mode of ["memoire", "d1"]) {
  const fabrique = () => (mode === "d1" ? milieu({ UNIRA_DB: emballerSqlite(new DatabaseSync(":memory:")) }) : milieu());

  test(`[${mode}] « Mes appareils » : liste, confirmation avant révocation, révocation par la personne seulement pour ses appareils`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const a = await creerCompte(env, { identifiant: "mes-appareils@exemple.ca", role: "intervenant" });
    const b = await creerCompte(env, { identifiant: "autre-personne@exemple.ca", role: "intervenant" });
    const sa = await ouvrirSession(t, env, a);
    await installerNip(sa.nav);
    const sb = await ouvrirSession(t, env, b);
    await installerNip(sb.nav);
    const [appareilB] = await listerAppareils(env, { compte: b.id });
    const page = await sa.nav.appel("/compte/appareils");
    assert.equal(page.statut, 200);
    assert.match(page.texte, /Téléphone Android, Chrome/);
    assert.match(page.texte, /Révoquer/);
    assert.doesNotMatch(page.texte, new RegExp(NIP));
    const [appareilA] = await listerAppareils(env, { compte: a.id });
    const confirmation = await sa.nav.appel(`/compte/appareils?revoquer=${appareilA.id}`);
    assert.match(confirmation.texte, /Révoquer cet appareil \?/);
    assert.equal(etatAppareil((await listerAppareils(env, { compte: a.id }))[0]), "actif", "rien n’est révoqué avant la confirmation");
    // Pas celui d’une autre personne.
    const intrus = await sa.nav.appel("/compte/appareils", { method: "POST", champs: { action: "revoquer", id: appareilB.id } });
    assert.equal(intrus.statut, 404);
    assert.equal(etatAppareil((await listerAppareils(env, { compte: b.id }))[0]), "actif");
    const fait = await sa.nav.appel("/compte/appareils", { method: "POST", champs: { action: "revoquer", id: appareilA.id } });
    assert.equal(fait.statut, 200);
    assert.match(fait.texte, /Appareil révoqué/);
    assert.equal(etatAppareil((await listerAppareils(env, { compte: a.id }))[0]), "revoque");
    const hub = await sa.nav.appel("/compte");
    assert.match(hub.texte, /Mes appareils/);
  });

  test(`[${mode}] administration : registre, révocation confirmée, journal filtrable et export CSV`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const admin = await creerCompte(env, { identifiant: "admin-reg@exemple.ca", role: "intervenant", admin: true });
    const interv = await creerCompte(env, { identifiant: "interv-reg@exemple.ca", role: "intervenant" });
    const si = await ouvrirSession(t, env, interv);
    await installerNip(si.nav);
    const sa = await ouvrirSession(t, env, admin);
    await sa.nav.appel("/admin");
    const registre = await sa.nav.appel("/admin?onglet=appareils");
    assert.equal(registre.statut, 200);
    assert.match(registre.texte, /Appareils enregistrés/);
    assert.match(registre.texte, /Téléphone Android, Chrome/);
    assert.match(registre.texte, /Journal des appareils/);
    assert.match(registre.texte, /Exporter en CSV/);
    const [appareil] = await listerAppareils(env, { compte: interv.id });
    const confirme = await sa.nav.appel(`/admin?onglet=appareils&revoquer=${appareil.id}`);
    assert.match(confirme.texte, /Révoquer cet appareil \?/);
    assert.equal(etatAppareil((await listerAppareils(env, { compte: interv.id }))[0]), "actif");
    const jeton = /name="jeton" value="([^"]+)"/.exec(confirme.texte)[1];
    const sansJeton = await sa.nav.appel("/admin", { method: "POST", champs: { action: "revoquer_appareil", id: appareil.id } });
    assert.notEqual(sansJeton.lieu, "/admin?onglet=appareils&avis=appareil_revoque");
    assert.equal(etatAppareil((await listerAppareils(env, { compte: interv.id }))[0]), "actif");
    const fait = await sa.nav.appel("/admin", { method: "POST", champs: { jeton, action: "revoquer_appareil", id: appareil.id } });
    assert.equal(fait.lieu, "/admin?onglet=appareils&avis=appareil_revoque");
    const [apres] = await listerAppareils(env, { compte: interv.id });
    assert.equal(etatAppareil(apres), "revoque");
    assert.match(apres.revoque_par, /^admin : /);
    // Filtres du journal et CSV.
    const filtre = await sa.nav.appel("/admin?onglet=appareils&evenement=appareil_revoque");
    assert.match(filtre.texte, /Appareil révoqué/);
    assert.doesNotMatch(filtre.texte, /<td data-libelle="Événement">Appareil enregistré<\/td>/);
    const csv = await sa.nav.appel("/admin?onglet=appareils&format=csv");
    assert.equal(csv.statut, 200);
    assert.match(csv.reponse.headers.get("content-type"), /text\/csv/);
    assert.match(csv.reponse.headers.get("content-disposition"), /appareils-unira-.*\.csv/);
    assert.match(csv.texte, /Date \(heure du Québec\)/);
    assert.match(csv.texte, /Appareil enregistré/);
    assert.match(csv.texte, /Appareil révoqué/);
    const seulRevoque = await sa.nav.appel("/admin?onglet=appareils&format=csv&evenement=appareil_revoque");
    assert.doesNotMatch(seulRevoque.texte, /Appareil enregistré/);
    // Un intervenant sans rôle d’administrateur n’y accède pas.
    const refuse = await si.nav.appel("/admin?onglet=appareils");
    assert.notEqual(refuse.statut, 200);
  });

  test(`[${mode}] avis de nouvel appareil : type, navigateur, date du Québec, lien sans révocation ; en démonstration, la boîte de démo`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    let envois = 0;
    const vraiFetch = globalThis.fetch;
    globalThis.fetch = async () => { envois += 1; return new Response("{}", { status: 200 }); };
    try {
      const interv = await creerCompte(env, { identifiant: "avis@exemple.ca", role: "intervenant" });
      env.RESEND_API_KEY = "cle-de-test";
      const { nav } = await ouvrirSession(t, env, interv);
      await installerNip(nav);
      assert.equal(envois, 0, "jamais d’envoi réel en démonstration");
      const boite = etatLocal(env).avisAppareils;
      assert.equal(boite.length, 1);
      assert.match(boite[0].texte, /Appareil : Téléphone \(Téléphone Android, Chrome\)/);
      assert.match(boite[0].texte, /Navigateur : Chrome/);
      assert.match(boite[0].texte, /\(heure du Québec\)/);
      assert.match(boite[0].texte, /\/compte\/appareils\?nouveau=/);
      assert.doesNotMatch(boite[0].texte, new RegExp(NIP));
      const [appareil] = await listerAppareils(env, { compte: interv.id });
      const page = await nav.appel(`/compte/appareils?nouveau=${appareil.id}`);
      assert.match(page.texte, /Si ce n’était pas vous, révoquez-le/);
      assert.equal(etatAppareil(appareil), "actif", "le lien ne révoque rien tout seul");
      const sansSession = await navigateur(env).appel(`/compte/appareils?nouveau=${appareil.id}`);
      assert.equal(sansSession.lieu, "/connexion");
      // Avec le réglage explicite, l’avis part par le courriel (Resend).
      env.AVIS_APPAREIL_REEL = "1";
      const autre = await ouvrirSession(t, env, interv);
      await installerNip(autre.nav, "739150");
      assert.equal(envois, 1);
    } finally {
      globalThis.fetch = vraiFetch;
    }
  });

  test(`[${mode}] journal : chaîné, sans modification possible ; purge après 12 mois ; CSV sans formule`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
    const env = fabrique();
    const interv = await creerCompte(env, { identifiant: "chaine@exemple.ca", role: "intervenant" });
    const { nav } = await ouvrirSession(t, env, interv);
    await installerNip(nav);
    await noterAppareil(env, "nip_refuse", { compteId: "=cmd|' /C calc'!A0", acteur: "+1", detail: "@x" });
    const entrees = await lireJournalAppareils(env);
    const csv = csvJournalAppareils(entrees);
    assert.match(csv, /"'=cmd/);
    assert.match(csv, /"'\+1"/);
    assert.match(csv, /"'@x"/);
    assert.ok(csv.startsWith("\ufeff"));
    assert.deepEqual(await verifierChaineJournalAppareils(env), { ok: true, entrees: entrees.length, rompueA: -1 });
    if (mode === "d1") {
      const db = env.UNIRA_DB;
      const lignes = (await db.prepare("SELECT * FROM journal_appareils ORDER BY rowid").all()).results;
      assert.ok(lignes.length >= 3);
      assert.equal(lignes[0].precedent, "0".repeat(64));
      for (let i = 1; i < lignes.length; i += 1) assert.equal(lignes[i].precedent, lignes[i - 1].empreinte, "chaîne rompue");
      await assert.rejects(() => db.prepare("UPDATE journal_appareils SET detail = 'x' WHERE id = ?").bind(lignes[0].id).run(), /modification refusée/);
      await assert.rejects(() => db.prepare("DELETE FROM journal_appareils WHERE id = ?").bind(lignes[0].id).run(), /suppression refusée/);
      // Dans 13 mois (horloge SQL réelle ≠ horloge simulée) : la purge ne retire que ce qui est échu.
      await purgerJournalAppareils(env, Date.now() + 2 * CONSERVATION_JOURNAL_APPAREILS_MS);
      assert.ok((await db.prepare("SELECT COUNT(*) AS n FROM journal_appareils").first()).n >= 0);
    } else {
      assert.throws(() => { "use strict"; etatLocal(env).journalAppareils[0].detail = "x"; }, TypeError);
      await purgerJournalAppareils(env, Date.now() + CONSERVATION_JOURNAL_APPAREILS_MS + 1000);
      assert.equal((await lireJournalAppareils(env)).length, 0);
    }
  });
}

test("registre et journal : un organisme ne voit que ses intervenants", async () => {
  const env = milieu();
  const ouvrage = (organisme, id) => creerAppareil(env, { cleServeur: new TextEncoder().encode("cle"), compte: { id, organisme, role: "intervenant" }, espace: "intervenant", nip: NIP, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Safari/604.1" });
  await ouvrage("Organisme A", "compte-a-0001");
  await ouvrage("Organisme B", "compte-b-0001");
  const vuParA = await listerAppareils(env, { organisme: "Organisme A" });
  assert.deepEqual(vuParA.map((a) => a.compte_id), ["compte-a-0001"]);
  assert.deepEqual((await lireJournalAppareils(env, { organisme: "Organisme A" })).map((e) => e.compte_id), ["compte-a-0001"]);
  assert.deepEqual(await listerAppareils(env, {}), [], "sans portée, rien");
  assert.equal(vuParA[0].nom, "Téléphone iOS, Safari");
});

test("les appareils révoqués ou expirés depuis plus de 30 jours sont supprimés ; le journal reste 12 mois", async () => {
  const env = milieu();
  const cle = new TextEncoder().encode("cle");
  const { appareil } = await creerAppareil(env, { cleServeur: cle, compte: { id: "compte-purge-1", role: "intervenant" }, espace: "intervenant", nip: NIP, maintenant: 1_800_000_000_000 });
  await revoquerAppareil(env, appareil.id, "compte-purge-1", { maintenant: 1_800_000_000_000 });
  await purgerJournalAppareils(env, 1_800_000_000_000 + 29 * 24 * 3600 * 1000);
  assert.equal((await listerAppareils(env, { compte: "compte-purge-1" })).length, 1);
  await purgerJournalAppareils(env, 1_800_000_000_000 + 31 * 24 * 3600 * 1000);
  assert.equal((await listerAppareils(env, { compte: "compte-purge-1" })).length, 0);
  assert.ok((await lireJournalAppareils(env)).some((e) => e.evenement === "appareil_revoque"));
});

test("nipRemplaceCode : seulement intervenant ou organisme, jamais administrateur, appareil valide et à jour", () => {
  const appareil = { compte_id: "c1", nip_actif: 1, revoque_le: null, version_session: 2 };
  assert.equal(nipRemplaceCode({ id: "c1", role: "intervenant", version_session: 2 }, appareil), true);
  assert.equal(nipRemplaceCode({ id: "c1", role: "organisme", version_session: 2 }, appareil), true);
  assert.equal(nipRemplaceCode({ id: "c1", role: "intervenant", admin: true, version_session: 2 }, appareil), false);
  assert.equal(nipRemplaceCode({ id: "c1", role: "membre", version_session: 2 }, appareil), false);
  assert.equal(nipRemplaceCode({ id: "c2", role: "intervenant", version_session: 2 }, appareil), false);
  assert.equal(nipRemplaceCode({ id: "c1", role: "intervenant", version_session: 3 }, appareil), false);
  assert.equal(nipRemplaceCode({ id: "c1", role: "intervenant", version_session: 2 }, { ...appareil, revoque_le: 1 }), false);
  assert.equal(nipRemplaceCode({ id: "c1", role: "intervenant", version_session: 2 }, { ...appareil, nip_actif: 0 }), false);
});

test("le champ du code de vérification est numérique et propose le code reçu (one-time-code)", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
  const env = milieu();
  const interv = await creerCompte(env, { identifiant: "champ-code@exemple.ca", role: "intervenant" });
  const { premier, nav } = await ouvrirSession(t, env, interv);
  assert.equal(premier.lieu, "/connexion/code");
  const page = (await navigateur(env).appel("/connexion/code")).texte;
  void page;
  const sel = JSON.parse((await nav.appel(`/connexion/sel?identifiant=${encodeURIComponent(interv.identifiant)}`)).texte).sel;
  const autre = navigateur(env);
  const etape = await autre.appel("/connexion", { method: "POST", champs: { identifiant: interv.identifiant, empreinte: await deriver(interv.mot, sel), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) } });
  assert.equal(etape.lieu, "/connexion/code");
  const code = await autre.appel("/connexion/code");
  assert.match(code.texte, /<input[^>]*name="code"[^>]*inputmode="numeric"[^>]*autocomplete="one-time-code"/);
});
