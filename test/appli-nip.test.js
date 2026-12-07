/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Application installée : NIP à 6 chiffres, vérifié par le serveur. */

import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { nipTropSimple, raisonNipRefuse } from "../functions/lib/appareil.js";
import { avecCaptcha } from "./aide-captcha.js";
import { nipTropSimpleClient } from "../js/appli.js";
import { estRacine, parentDe, repartirOnglets } from "../js/barre-mobile.js";

const ORIGINE = "https://unira.exemple";
let ip = 0;
const env = () => ({ DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" });
const ENV = env();

async function appel(chemin, brutes = {}) {
  const { method = "GET", cookies = {}, champs, json, headers = {} } = await avecCaptcha(chemin, brutes, ENV);
  const entetes = new Headers({ Origin: ORIGINE, "CF-Connecting-IP": `10.0.0.${ip}`, ...headers });
  const brut = Object.entries(cookies).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("; ");
  if (brut) entetes.set("Cookie", brut);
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
  const reponse = await onRequest({ request, env: ENV, next: async () => new Response("ok") });
  return { reponse, texte: await reponse.text() };
}

function cookiesDe(reponse) {
  const sortie = {};
  for (const ligne of reponse.headers.getSetCookie()) {
    const [paire] = ligne.split(";");
    const [nom, ...reste] = paire.split("=");
    sortie[nom] = reste.join("=");
  }
  return sortie;
}

async function connecterEtChoisir(nip = "482915") {
  ip += 1;
  const entree = await appel("/connexion", { method: "POST", champs: { identifiant: ENV.DEMO_USER, mot_de_passe: ENV.DEMO_PASS, espace: "membre" } });
  const session = cookiesDe(entree.reponse).unira_session;
  const choix = await appel("/appareil/nip", { method: "POST", cookies: { unira_session: session }, json: { nip, confirmation: nip } });
  return { session, choix, appareil: cookiesDe(choix.reponse).unira_appareil };
}

test("règles du NIP : 6 chiffres, pas de suite, de répétition ni de NIP courant ; client et serveur d’accord", () => {
  for (const faible of ["123456", "654321", "111111", "000000", "121212", "123123", "456789", "987654", "12345", "abcdef", "1234567"]) {
    assert.equal(nipTropSimple(faible), true, faible);
    assert.equal(nipTropSimpleClient(faible), true, faible);
  }
  for (const bon of ["482915", "730264", "159260"]) {
    assert.equal(nipTropSimple(bon), false, bon);
    assert.equal(nipTropSimpleClient(bon), false, bon);
  }
  assert.match(raisonNipRefuse("1234"), /exactement 6 chiffres/);
});

test("choisir un NIP demande une session, la même origine, et deux NIP pareils", async () => {
  const sans = await appel("/appareil/nip", { method: "POST", json: { nip: "482915", confirmation: "482915" } });
  assert.equal(sans.reponse.status, 401);
  ip += 1;
  const entree = await appel("/connexion", { method: "POST", champs: { identifiant: ENV.DEMO_USER, mot_de_passe: ENV.DEMO_PASS, espace: "membre" } });
  const session = cookiesDe(entree.reponse).unira_session;
  const etranger = await appel("/appareil/nip", { method: "POST", cookies: { unira_session: session }, json: { nip: "482915", confirmation: "482915" }, headers: { Origin: "https://ailleurs.exemple" } });
  assert.equal(etranger.reponse.status, 403);
  const faible = await appel("/appareil/nip", { method: "POST", cookies: { unira_session: session }, json: { nip: "123456", confirmation: "123456" } });
  assert.equal(faible.reponse.status, 400);
  const differents = await appel("/appareil/nip", { method: "POST", cookies: { unira_session: session }, json: { nip: "482915", confirmation: "482916" } });
  assert.equal(differents.reponse.status, 400);
  const avant = await appel("/appareil", { cookies: { unira_session: session } });
  assert.equal(JSON.parse(avant.texte).nip, false);
});

test("le cookie de l’appareil est HttpOnly, Strict, 30 jours, et ne contient pas le NIP", async () => {
  const { choix, appareil, session } = await connecterEtChoisir("482915");
  assert.equal(choix.reponse.status, 200);
  const ligne = choix.reponse.headers.getSetCookie().find((l) => l.startsWith("unira_appareil="));
  assert.match(ligne, /HttpOnly; Secure; SameSite=Strict; Path=\/; Max-Age=259\d{4}/);
  const charge = JSON.parse(Buffer.from(appareil.split(".")[0], "base64url").toString());
  assert.ok(!JSON.stringify(charge).includes("482915"));
  assert.equal(charge.essais, 0);
  const etat = await appel("/appareil", { cookies: { unira_session: session, unira_appareil: appareil } });
  assert.equal(JSON.parse(etat.texte).nip, true);
});

test("/app : session ouverte → espace ; NIP → écran du NIP ; rien → connexion", async () => {
  const { session, appareil } = await connecterEtChoisir();
  const ouvert = await appel("/app/", { cookies: { unira_session: session } });
  assert.equal(ouvert.reponse.headers.get("Location"), "/#/membre/accueil");
  const verrou = await appel("/app/?raison=verrou", { cookies: { unira_appareil: appareil } });
  assert.equal(verrou.reponse.status, 200);
  assert.match(verrou.texte, /Entrez votre NIP/);
  assert.match(verrou.texte, /verrouillée pendant votre absence/);
  assert.match(verrou.texte, /action="\/appareil\/deverrouiller"/);
  const rien = await appel("/app/");
  assert.equal(rien.reponse.headers.get("Location"), "/connexion?app=1");
});

test("le bon NIP rouvre une session ; un mauvais compte les essais ; 5 erreurs effacent le NIP", async () => {
  const { appareil } = await connecterEtChoisir("730264");
  ip += 1;
  const bon = await appel("/appareil/deverrouiller", { method: "POST", cookies: { unira_appareil: appareil }, champs: { nip: "730264" } });
  assert.equal(bon.reponse.status, 303);
  assert.equal(bon.reponse.headers.get("Location"), "/#/membre/accueil");
  assert.ok(cookiesDe(bon.reponse).unira_session);

  let courant = appareil;
  for (let essai = 1; essai <= 4; essai += 1) {
    const mauvais = await appel("/appareil/deverrouiller", { method: "POST", cookies: { unira_appareil: courant }, champs: { nip: "000001" } });
    assert.equal(mauvais.reponse.status, 401);
    assert.match(mauvais.texte, new RegExp(essai === 4 ? "Dernier essai" : `Encore ${5 - essai} essais`));
    assert.equal(cookiesDe(mauvais.reponse).unira_session, undefined);
    courant = cookiesDe(mauvais.reponse).unira_appareil;
  }
  const cinquieme = await appel("/appareil/deverrouiller", { method: "POST", cookies: { unira_appareil: courant }, champs: { nip: "000001" } });
  assert.equal(cinquieme.reponse.headers.get("Location"), "/connexion?app=1&nip=bloque");
  assert.equal(cookiesDe(cinquieme.reponse).unira_appareil, "");
  const page = await appel("/connexion?app=1&nip=bloque");
  assert.match(page.texte, /Trop d’essais : par sécurité, le NIP de ce téléphone est effacé/);
});

test("un cookie d’appareil modifié est refusé ; Oublier et Quitter rapidement l’effacent", async () => {
  const { appareil } = await connecterEtChoisir();
  const [charge, signature] = appareil.split(".");
  const donnees = JSON.parse(Buffer.from(charge, "base64url").toString());
  const triche = `${Buffer.from(JSON.stringify({ ...donnees, espace: "intervenant" })).toString("base64url")}.${signature}`;
  const refuse = await appel("/app/", { cookies: { unira_appareil: triche } });
  assert.equal(refuse.reponse.headers.get("Location"), "/connexion?app=1");
  const oublie = await appel("/appareil/oublier", { method: "POST", cookies: { unira_appareil: appareil } });
  assert.equal(cookiesDe(oublie.reponse).unira_appareil, "");
  const sortie = await appel("/deconnexion?tout=1", { method: "POST" });
  assert.deepEqual(Object.keys(cookiesDe(sortie.reponse)).sort(), ["unira_appareil", "unira_session"]);
  const simple = await appel("/deconnexion", { method: "POST" });
  assert.deepEqual(Object.keys(cookiesDe(simple.reponse)), ["unira_session"]);
});

function dimensionsPng(tampon) {
  assert.equal(tampon[0], 0x89);
  assert.equal(tampon.toString("ascii", 1, 4), "PNG");
  return { largeur: tampon.readUInt32BE(16), hauteur: tampon.readUInt32BE(20) };
}

function taillesIco(tampon) {
  assert.equal(tampon.readUInt16LE(0), 0);
  assert.equal(tampon.readUInt16LE(2), 1);
  const n = tampon.readUInt16LE(4);
  const tailles = [];
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    const cote = tampon[o] === 0 ? 256 : tampon[o];
    tailles.push(cote);
  }
  return tailles.sort((a, b) => a - b);
}

test("manifeste, icônes et service worker sont publics ; le service worker ne met rien en cache", async () => {
  const publics = [
    "/manifest.webmanifest",
    "/sw.js",
    "/js/nip.js",
    "/favicon.svg",
    "/favicon.ico",
    "/icones/icone-192.png",
    "/icones/icone-512.png",
    "/icones/icone-maskable-512.png",
    "/icones/apple-touch-icon.png",
  ];
  for (const chemin of publics) {
    const { reponse } = await appel(chemin);
    assert.equal(reponse.status, 200, chemin);
  }
  const manifeste = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  assert.equal(manifeste.start_url, "/app/");
  assert.equal(manifeste.display, "standalone");
  assert.ok(manifeste.icons.some((i) => i.purpose === "maskable"));
  assert.ok(!manifeste.icons.some((i) => String(i.purpose).includes("monochrome")));
  for (const icone of manifeste.icons) {
    const relatif = new URL(`..${icone.src}`, import.meta.url);
    assert.ok(existsSync(relatif), icone.src);
    const { largeur, hauteur } = dimensionsPng(readFileSync(relatif));
    const [attendu] = icone.sizes.split("x").map(Number);
    assert.equal(largeur, attendu, icone.src);
    assert.equal(hauteur, attendu, icone.src);
  }
  const pomme = readFileSync(new URL("../icones/apple-touch-icon.png", import.meta.url));
  assert.deepEqual(dimensionsPng(pomme), { largeur: 180, hauteur: 180 });
  assert.deepEqual(taillesIco(readFileSync(new URL("../favicon.ico", import.meta.url))), [16, 32, 48]);
  const favicon = readFileSync(new URL("../favicon.svg", import.meta.url), "utf8");
  assert.match(favicon, /#6c2163/);
  assert.match(favicon, /aria-label="Unira"/);
  assert.doesNotMatch(favicon, /M9\.2 8\.2h3\.15/);
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(index, /<link rel="icon" href="favicon\.ico" sizes="48x48">/);
  assert.match(index, /<link rel="icon" href="favicon\.svg" type="image\/svg\+xml">/);
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.doesNotMatch(sw, /cache\.put|cache\.add|caches\.open/);
  assert.match(sw, /caches\.delete/);
});

test("téléphone : 4 onglets + Plus, Retour seulement hors d’une racine", () => {
  const el = (vue, chemin = vue) => ({ role: "membre", vue, chemin, libelle: vue });
  const elements = [el("accueil"), el("courriel", "messages/courriel"), el("textos", "messages/textos"), el("telephone", "messages/telephone"), el("papiers"), el("agenda"), el("acces")];
  const { principaux, reste } = repartirOnglets("membre", elements);
  assert.deepEqual(principaux.map((e) => e.vue), ["accueil", "courriel", "textos", "telephone"]);
  assert.deepEqual(reste.map((e) => e.vue), ["papiers", "agenda", "acces"]);
  assert.equal(estRacine("#/membre/papiers", elements), true);
  assert.equal(estRacine("#/membre/papiers/courrier", elements), false);
  assert.equal(parentDe("#/membre/papiers/courrier", elements), "#/membre/papiers");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<nav class="barre-onglets" id="barre-onglets" aria-label="Outils principaux">/);
  assert.match(html, /<dialog id="feuille-plus"/);
  assert.match(html, /<link rel="manifest" href="\/manifest.webmanifest">/);
});

test("hors ligne : « Pas de connexion » sans phrase rassurante, version du service worker relevée", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /<p>Unira a besoin d’Internet\.<\/p>/);
  assert.doesNotMatch(sw, /Par sécurité|rien n’est gardé/);
  assert.match(sw, /const VERSION = "unira-sw-2";/);
});
