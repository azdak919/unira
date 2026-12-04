/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Session de 10 minutes ; « +5 min » seulement s’il en reste 5 ou moins. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { DUREE_INTERVENANT_SECONDES, DUREE_SECONDES, dureeSession, expirationSession, onRequest, prolongerSession } from "../functions/_middleware.js";
import {
  annoncePalier,
  dureeEspace,
  espaceDepuisAdresse,
  etatMinuteur,
  formaterRestant,
  libelleRestant,
  motFourni,
  prolongerLocal,
} from "../js/minuteur-session.js";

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

test("côté intervenant, mêmes protections : +5 min seulement à 5 minutes ou moins", () => {
  const t = 1_800_000_000_000;
  assert.deepEqual(prolongerSession({ exp: t + 20 * MIN, espace: "intervenant" }, t), { ok: false, erreur: "trop-tot" });
  assert.deepEqual(prolongerSession({ exp: t + 4 * MIN, espace: "intervenant" }, t), { ok: true, exp: t + 9 * MIN });
});

test("prolonger : seulement à 5 minutes ou moins, de 5 minutes, jamais après le lien", () => {
  const t = 1_800_000_000_000;
  assert.deepEqual(prolongerSession({ exp: t + 6 * MIN }, t), { ok: false, erreur: "trop-tot" });
  assert.deepEqual(prolongerSession({ exp: t + 5 * MIN }, t), { ok: true, exp: t + 10 * MIN });
  assert.deepEqual(prolongerSession({ exp: t + 30_000 }, t), { ok: true, exp: t + 30_000 + 5 * MIN });
  assert.deepEqual(prolongerSession({ exp: t }, t), { ok: false, erreur: "expiree" });
  assert.deepEqual(prolongerSession({ exp: t + 2 * MIN, lim: t + 4 * MIN }, t), { ok: true, exp: t + 4 * MIN });
  assert.deepEqual(prolongerSession({ exp: t + 2 * MIN, lim: t + 2 * MIN }, t), { ok: false, erreur: "plafond" });
});

test("/session donne l’échéance, et /session/prolonger refuse trop tôt puis accepte à 5 minutes", async (t) => {
  const debut = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: debut });
  const jeton = await connecter();

  const etat = await appel("/session", { cookie: jeton, headers: { Accept: "application/json" } });
  assert.equal(etat.reponse.status, 200);
  const donnees = JSON.parse(etat.texte);
  assert.equal(donnees.exp, debut + 10 * MIN);
  assert.equal(donnees.prolongation, 300);
  assert.equal(donnees.seuil, 300);

  const tot = await appel("/session/prolonger", { method: "POST", cookie: jeton, headers: { Origin: ORIGINE } });
  assert.equal(tot.reponse.status, 409);
  assert.equal(JSON.parse(tot.texte).erreur, "trop-tot");

  const etranger = await appel("/session/prolonger", { method: "POST", cookie: jeton, headers: { Origin: "https://ailleurs.exemple" } });
  assert.equal(etranger.reponse.status, 403);

  t.mock.timers.setTime(debut + 6 * MIN);
  const bon = await appel("/session/prolonger", { method: "POST", cookie: jeton, headers: { Origin: ORIGINE } });
  assert.equal(bon.reponse.status, 200);
  assert.equal(JSON.parse(bon.texte).exp, debut + 15 * MIN);
  assert.match(bon.reponse.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=540/);

  t.mock.timers.setTime(debut + 16 * MIN);
  const apres = await appel("/session", { cookie: cookie(bon.reponse), headers: { Accept: "application/json" } });
  assert.equal(apres.reponse.status, 401);
  const page = await appel("/", { cookie: cookie(bon.reponse), headers: { Accept: "text/html" } });
  assert.equal(page.reponse.status, 302);
});

test("sans session, /session répond 401 en JSON ; la page de connexion explique l’expiration", async () => {
  const sans = await appel("/session/prolonger", { method: "POST", headers: { Origin: ORIGINE } });
  assert.equal(sans.reponse.status, 401);
  assert.match(sans.reponse.headers.get("content-type"), /application\/json/);
  const page = await appel("/connexion?session=expiree");
  assert.match(page.texte, /Votre session a expiré, par sécurité \(10 minutes côté usager, 30 minutes côté intervenant\)/);
});

test("le minuteur affiche m:ss et ne propose +5 min qu’à 5 minutes ou moins", () => {
  assert.equal(formaterRestant(10 * MIN), "10:00");
  assert.equal(formaterRestant(4 * MIN + 5_000), "4:05");
  assert.equal(formaterRestant(-3), "0:00");
  assert.equal(libelleRestant(9 * MIN + 32_000), "9 min 32 s");
  assert.equal(libelleRestant(40_000), "40 s");
  const t = 1_000_000;
  assert.equal(etatMinuteur(t + 6 * MIN, t).peutProlonger, false);
  assert.equal(etatMinuteur(t + 5 * MIN, t).peutProlonger, true);
  assert.equal(etatMinuteur(t + 30_000, t).urgent, true);
  assert.equal(etatMinuteur(t, t).expire, true);
  assert.equal(prolongerLocal(t + 6 * MIN, t).ok, false);
  assert.equal(prolongerLocal(t + 2 * MIN, t).exp, t + 7 * MIN);
  assert.match(annoncePalier(5 * MIN + 1000, 5 * MIN), /Il reste 5 minutes/);
  assert.match(annoncePalier(61_000, 60_000), /Il reste 1 minute/);
  assert.equal(annoncePalier(4 * MIN, 4 * MIN - 1000), "");
});

test("le minuteur est dans l’en-tête et démarre avec l’application", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(html, /id="minuteur-session"[^>]*hidden/);
  assert.match(html, /id="prolonger-session" aria-label="Prolonger la session de 5 minutes" hidden>\+5 min</);
  assert.match(html, /id="minuteur-annonce" aria-live="polite"/);
  assert.match(app, /demarrerMinuteur\(\{ toast, avantDeconnexion: enregistrerBrouillonCourant \}\)/);
});

test("+5 min ouvre un écran assombri qui demande le mot de passe, fictif et déjà inscrit", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const module = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");
  assert.match(html, /<dialog id="prolonger-dialogue"[^>]*aria-labelledby="prolonger-titre"/);
  assert.match(html, /<input id="prolonger-mot" name="mot" type="password" value="[^"]+" autocomplete="off"/);
  assert.match(html, /Démo : un mot de passe fictif est déjà inscrit\./);
  assert.match(css, /\.prolonger-dialogue::backdrop \{[^}]*backdrop-filter: blur/);
  assert.match(module, /dialogue\.showModal\(\)/);
  assert.equal(motFourni("demo-unira-2026"), true);
  assert.equal(motFourni("   "), false);
});

test("les 15 dernières secondes ouvrent la boîte d’elles-mêmes, avec un décompte et Se déconnecter", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const module = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");
  const t = 1_000_000;
  assert.equal(etatMinuteur(t + 16_000, t).dernieres, false);
  assert.equal(etatMinuteur(t + 15_000, t).dernieres, true);
  assert.equal(etatMinuteur(t, t).dernieres, false);
  assert.match(html, /id="prolonger-decompte"/);
  assert.match(html, /id="prolonger-deconnecter">Se déconnecter</);
  assert.doesNotMatch(html, /btn-deconnexion" id="prolonger-deconnecter"/);
  assert.match(module, /etat\.dernieres && !ouvertAuto/);
  assert.match(css, /\.prolonger-dialogue\.dernieres \.prolonger-decompte-bloc/);
});

test("le minuteur est dans l’en-tête, entre le titre et le sélecteur, neutre puis rouge à 5 minutes", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const entete = html.slice(html.indexOf('<header class="admin-header">'), html.indexOf("</header>"));
  const titre = entete.indexOf('<h1 id="titre"');
  const minuteur = entete.indexOf('id="minuteur-session"');
  const selecteur = entete.indexOf('class="vue-switch"');
  assert.ok(titre < minuteur && minuteur < selecteur);
  assert.doesNotMatch(html, /barre-session/);
  assert.match(css, /grid-template-areas: "title session actions";/);
  assert.match(css, /\.minuteur-session \{[^}]*grid-area: session;[^}]*justify-self: center;[^}]*border: 1px solid var\(--border\);[^}]*background: var\(--card\)/);
  assert.match(css, /\.minuteur-session\.bientot \{[^}]*background: #dc2626;[^}]*animation: minuteur-pulse/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.minuteur-session, \.minuteur-session\.bientot \{ animation: none/);
});
