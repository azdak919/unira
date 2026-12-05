/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Session fermée après 10 minutes sans activité (30 côté intervenant), renouvelée par l’activité,
   en pause pendant un appel ou une rédaction, avec un plafond absolu. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  DUREE_INTERVENANT_SECONDES,
  DUREE_SECONDES,
  PLAFOND_INTERVENANT_SECONDES,
  PLAFOND_SECONDES,
  dureeSession,
  expirationSession,
  onRequest,
  renouvelerSession,
} from "../functions/_middleware.js";
import {
  SEUIL_AVERTIR_MS,
  annoncePalier,
  doitSignalerActivite,
  dureeEspace,
  echeanceInactivite,
  espaceDepuisAdresse,
  etatMinuteur,
  formaterRestant,
  libellePause,
  libelleRestant,
  pauseActive,
  plafondEspace,
} from "../js/minuteur-session.js";
import { motFourni } from "../js/coffre.js";

const ORIGINE = "https://unira.exemple";
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };
const MIN = 60 * 1000;

async function appel(chemin, { method = "GET", cookie = "", champs, headers = {} } = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  const next = async () => new Response("ok", { status: 200 });
  const reponse = await onRequest({ request, env, next });
  return { reponse, texte: await reponse.text() };
}

function cookie(reponse) {
  return (reponse.headers.get("set-cookie") || "").split(";")[0];
}

async function connecter() {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  return cookie(entree.reponse);
}

test("la session dure 10 minutes côté usager et 30 minutes côté intervenant", async () => {
  assert.equal(DUREE_SECONDES, 600);
  assert.equal(DUREE_INTERVENANT_SECONDES, 1800);
  assert.equal(dureeSession("membre"), 600);
  assert.equal(dureeSession("intervenant"), 1800);
  const t = 1_800_000_000_000;
  assert.equal(expirationSession(t + 3_600_000, t, "intervenant").exp, t + 30 * MIN);
  assert.equal(expirationSession(t + 3_600_000, t).exp, t + 10 * MIN);
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "intervenant" },
  });
  assert.match(entree.reponse.headers.get("set-cookie"), /Max-Age=1800/);
  const etat = await appel("/session", { cookie: cookie(entree.reponse), headers: { Accept: "application/json" } });
  assert.equal(JSON.parse(etat.texte).duree, 1800);
  assert.equal(dureeEspace("intervenant"), 30 * MIN);
  assert.equal(dureeEspace("membre"), 10 * MIN);
  assert.equal(espaceDepuisAdresse("#/intervenant/tableau"), "intervenant");
  assert.equal(espaceDepuisAdresse("#/membre/accueil"), "membre");
});

test("l’activité renouvelle la session depuis maintenant, sans reculer ni dépasser le plafond", () => {
  const t = 1_800_000_000_000;
  assert.equal(PLAFOND_SECONDES, 4 * 3600);
  assert.equal(PLAFOND_INTERVENANT_SECONDES, 10 * 3600);
  assert.deepEqual(renouvelerSession({ exp: t + 3 * MIN, espace: "membre" }, t), { ok: true, exp: t + 10 * MIN });
  assert.deepEqual(renouvelerSession({ exp: t + 3 * MIN, espace: "intervenant" }, t), { ok: true, exp: t + 30 * MIN });
  assert.deepEqual(renouvelerSession({ exp: t + 3 * MIN, espace: "membre", lim: t + 5 * MIN }, t), { ok: true, exp: t + 5 * MIN });
  assert.deepEqual(renouvelerSession({ exp: t + 3 * MIN, espace: "membre", lim: t + MIN }, t), { ok: true, exp: t + 3 * MIN });
  assert.deepEqual(renouvelerSession({ exp: t + 3 * MIN, espace: "membre", lim: t }, t), { ok: false, erreur: "plafond" });
  assert.deepEqual(renouvelerSession({ exp: t, espace: "membre" }, t), { ok: false, erreur: "expiree" });
  // Le plafond d’un lien d’accès reste le plus court des deux.
  assert.equal(expirationSession(t + 20 * 3600 * 1000, t).lim, t + 4 * 3600 * 1000);
  assert.equal(expirationSession(t + 2 * 3600 * 1000, t, "intervenant").lim, t + 2 * 3600 * 1000);
});

test("/session donne l’échéance et le plafond ; /session/activite la renouvelle", async (t) => {
  const debut = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: debut });
  const jeton = await connecter();

  const etat = await appel("/session", { cookie: jeton, headers: { Accept: "application/json" } });
  assert.equal(etat.reponse.status, 200);
  const donnees = JSON.parse(etat.texte);
  assert.equal(donnees.exp, debut + 10 * MIN);
  assert.equal(donnees.lim, debut + 4 * 60 * MIN);

  const etranger = await appel("/session/activite", { method: "POST", cookie: jeton, headers: { Origin: "https://ailleurs.exemple" } });
  assert.equal(etranger.reponse.status, 403);

  t.mock.timers.setTime(debut + 8 * MIN);
  const bon = await appel("/session/activite", { method: "POST", cookie: jeton, headers: { Origin: ORIGINE } });
  assert.equal(bon.reponse.status, 200);
  assert.equal(JSON.parse(bon.texte).exp, debut + 18 * MIN);
  assert.match(bon.reponse.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=600/);

  // Un ancien onglet qui appelle encore /session/prolonger obtient le même renouvellement.
  t.mock.timers.setTime(debut + 9 * MIN);
  const ancien = await appel("/session/prolonger", { method: "POST", cookie: cookie(bon.reponse), headers: { Origin: ORIGINE } });
  assert.equal(JSON.parse(ancien.texte).exp, debut + 19 * MIN);

  // Sans activité, la session se ferme.
  t.mock.timers.setTime(debut + 30 * MIN);
  const apres = await appel("/session", { cookie: cookie(ancien.reponse), headers: { Accept: "application/json" } });
  assert.equal(apres.reponse.status, 401);
  const page = await appel("/", { cookie: cookie(ancien.reponse), headers: { Accept: "text/html" } });
  assert.equal(page.reponse.status, 302);
});

test("le plafond absolu ferme la session même avec de l’activité", async (t) => {
  const debut = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: debut });
  let jeton = await connecter();
  for (let minute = 9; minute < 4 * 60; minute += 9) {
    t.mock.timers.setTime(debut + minute * MIN);
    const suite = await appel("/session/activite", { method: "POST", cookie: jeton, headers: { Origin: ORIGINE } });
    assert.equal(suite.reponse.status, 200, `minute ${minute}`);
    assert.ok(JSON.parse(suite.texte).exp <= debut + 4 * 60 * MIN);
    jeton = cookie(suite.reponse) || jeton;
  }
  t.mock.timers.setTime(debut + 4 * 60 * MIN);
  const fin = await appel("/session", { cookie: jeton, headers: { Accept: "application/json" } });
  assert.equal(fin.reponse.status, 401);
});

test("sans session, /session répond 401 en JSON ; la page de connexion explique l’expiration", async () => {
  const sans = await appel("/session/activite", { method: "POST", headers: { Origin: ORIGINE } });
  assert.equal(sans.reponse.status, 401);
  assert.match(sans.reponse.headers.get("content-type"), /application\/json/);
  const page = await appel("/connexion?session=expiree");
  assert.match(page.texte, /Vous avez été déconnecté pour protéger vos informations\. Vos brouillons sont gardés\. Reconnectez-vous pour continuer\./);
  assert.doesNotMatch(page.texte, /10 minutes côté usager/);
});

test("le décompte part de la dernière activité ; le serveur n’est prévenu qu’au plus une fois par minute", () => {
  assert.equal(formaterRestant(10 * MIN), "10:00");
  assert.equal(libelleRestant(MIN + 45_000), "1 min 45 s");
  assert.equal(libelleRestant(40_000), "40 s");
  const t = 1_000_000;
  assert.equal(echeanceInactivite(t, 10 * MIN), t + 10 * MIN);
  assert.equal(echeanceInactivite(t, 10 * MIN, t + 2 * MIN), t + 2 * MIN);
  assert.equal(doitSignalerActivite(t + 10 * MIN, t, 10 * MIN), false);
  assert.equal(doitSignalerActivite(t + 9 * MIN + 1, t, 10 * MIN), false);
  assert.equal(doitSignalerActivite(t + 8 * MIN, t, 10 * MIN), true);
  assert.equal(etatMinuteur(t, t).expire, true);
  assert.equal(plafondEspace("membre"), 4 * 60 * MIN);
});

test("pause : tout l’appel ; la rédaction tant qu’on a tapé dans les 30 dernières minutes", () => {
  const t = 10_000_000;
  assert.equal(pauseActive("appel", t - 3 * 60 * MIN, t), true);
  assert.equal(pauseActive("redaction", t - 29 * MIN, t), true);
  assert.equal(pauseActive("redaction", t - 30 * MIN, t), false);
  assert.equal(pauseActive("", t, t), false);
  assert.equal(libellePause("appel"), "En pause : appel en cours");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /function raisonPauseSession\(\) \{\s*if \(appelUi && appelUi\.phase === "encours"\) return "appel";/);
  assert.match(app, /demarrerMinuteur\(\{ toast, avantDeconnexion: enregistrerBrouillonCourant, raisonPause: raisonPauseSession \}\)/);
});

test("pas de compte à rebours visible : l’en-tête n’a plus de minuteur", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.doesNotMatch(html, /id="minuteur-session"|id="minuteur-temps"|\+5 min/);
  assert.match(html, /<span class="sr-only" id="minuteur-annonce" aria-live="polite"><\/span>/);
  assert.doesNotMatch(css, /minuteur-pulse|\.minuteur-session/);
  assert.match(css, /grid-template-areas: "title actions";/);
});

test("avertissement calme 1 minute avant (WCAG 2.2.1 : au moins 20 s), écran masqué, une seule action", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const module = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");
  assert.equal(SEUIL_AVERTIR_MS, MIN);
  assert.ok(SEUIL_AVERTIR_MS >= 20_000);
  const t = 1_000_000;
  assert.equal(etatMinuteur(t + MIN + 1000, t).avertir, false);
  assert.equal(etatMinuteur(t + MIN, t).avertir, true);
  // L’écran est masqué derrière la boîte : fond opaque, pas de flou transparent.
  assert.match(css, /\.prolonger-dialogue::backdrop \{ background: var\(--background\); \}/);
  const boite = html.slice(html.indexOf('<dialog id="prolonger-dialogue"'), html.indexOf("</dialog>", html.indexOf('<dialog id="prolonger-dialogue"')));
  assert.match(boite, /role="alertdialog"/);
  assert.match(boite, /<h2 id="prolonger-titre">Toujours là&nbsp;\?<\/h2>/);
  assert.match(boite, /Pour protéger vos informations, l’écran est masqué\. La session se fermera dans/);
  assert.match(boite, /Ce que vous écriviez est gardé dans vos brouillons\./);
  assert.match(boite, /id="prolonger-confirmer">Rester connecté</);
  assert.match(boite, /id="prolonger-deconnecter">Se déconnecter</);
  assert.doesNotMatch(boite, /type="password"|décompte|secondes avant/);
  // Calme : ni rouge ni clignotement dans la boîte.
  assert.doesNotMatch(css, /\.prolonger-dialogue[^{]*\{[^}]*(#dc2626|animation)/);
  // Échap garde la session ouverte ; l’avertissement enregistre les brouillons à l’ouverture.
  assert.match(module, /addEventListener\("cancel", \(evenement\) => \{\s*evenement\.preventDefault\(\);\s*rester\(\);/);
  assert.match(module, /garder\(\);\s*dialogue\.showModal\(\);/);
  assert.match(annoncePalier(MIN + 1000, MIN), /Toujours là \?.*1 minute/);
  assert.match(annoncePalier(21_000, 20_000), /20 secondes/);
  assert.equal(annoncePalier(45_000, 44_000), "");
});

test("le coffre-fort garde son mot de passe (contrôle volontaire, pas un délai)", () => {
  assert.equal(motFourni("demo-unira-2026"), true);
  assert.equal(motFourni("   "), false);
});

test("licences : page publique, liée depuis la connexion et le bas de la barre", async () => {
  const { readFileSync: lire } = await import("node:fs");
  const page = lire(new URL("../licences/index.html", import.meta.url), "utf8");
  for (const nom of ["AGPL-3.0", "Inter", "Fraunces", "PDF.js", "Apache-2.0", "qrcode-generator", "ALTCHA", "MIT", "BSD-3-Clause", "domaine public"]) {
    assert.ok(page.includes(nom), nom);
  }
  assert.doesNotMatch(page, /<script|https:\/\/fonts\./);
  const index = lire(new URL("../index.html", import.meta.url), "utf8");
  assert.match(index, /<p class="pied-licence">Logiciel libre · <a href="\/licences\/">AGPL-3\.0<\/a>/);
  const pages = lire(new URL("../functions/lib/pages.js", import.meta.url), "utf8");
  assert.match(pages, /<a href="\/licences\/">Voir toutes les licences<\/a>/);
  const tiers = lire(new URL("../THIRD_PARTY.md", import.meta.url), "utf8");
  assert.doesNotMatch(tiers, /inter-latin-700/);
});

test("/licences/ se lit sans session ; le reste reste fermé", async () => {
  for (const chemin of ["/licences/", "/licences/index.html"]) {
    const { reponse } = await appel(chemin, { headers: { Accept: "text/html" } });
    assert.equal(reponse.status, 200, chemin);
  }
  const { reponse } = await appel("/licences/../index.html", { headers: { Accept: "text/html" } });
  assert.notEqual(reponse.status, 200);
  const accueil = await appel("/", { headers: { Accept: "text/html" } });
  assert.equal(accueil.reponse.status, 302);
});
