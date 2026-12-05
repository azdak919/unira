#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures du signalement de bogue : formulaire avec aperçu flouté, puis billet dans
   l’espace d’administration. Nécessite Chrome et playwright-core.
   Usage : node scripts/captures-signalement.mjs [dossier-de-sortie]
   N’est pas lancé par `node --test`. */

import http from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

import { onRequest } from "../functions/_middleware.js";
import { avecCaptcha } from "../test/aide-captcha.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const SORTIE = process.argv[2] || join(RACINE, "artifacts", "signalement");
const PORT = 18000 + Math.floor(Math.random() * 1000);
const ORIGINE = `http://127.0.0.1:${PORT}`;
const env = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-captures",
  ALTCHA_SECRET: "secret-altcha-pour-les-captures",
  PASSWORD_PEPPER: "poivre-de-captures",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const PASSE_AU_MIDDLEWARE = /^\/(api|admin|connexion|captcha)(\/|$)/;

const serveur = http.createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url, ORIGINE);
    if (!PASSE_AU_MIDDLEWARE.test(url.pathname)) {
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const cible = normalize(join(RACINE, rel));
      if (!cible.startsWith(RACINE)) throw new Error("interdit");
      const contenu = await readFile(cible).catch(() => null);
      if (!contenu) { reponse.writeHead(404); return reponse.end("introuvable"); }
      reponse.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
      return reponse.end(contenu);
    }
    const morceaux = [];
    for await (const m of requete) morceaux.push(m);
    const corps = Buffer.concat(morceaux);
    const headers = new Headers();
    for (const [cle, valeur] of Object.entries(requete.headers)) if (valeur != null) headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
    if (!headers.has("origin")) headers.set("origin", ORIGINE);
    const request = new Request(url, { method: requete.method, headers, body: corps.length && !["GET", "HEAD"].includes(requete.method) ? corps : undefined });
    const resultat = await onRequest({ request, env, next: async () => new Response("ok") });
    const sortants = {};
    resultat.headers.forEach((v, k) => { if (k !== "set-cookie") sortants[k] = v; });
    const cookies = resultat.headers.getSetCookie?.() ?? [];
    if (cookies.length) sortants["set-cookie"] = cookies;
    reponse.writeHead(resultat.status, sortants);
    reponse.end(Buffer.from(await resultat.arrayBuffer()));
  } catch (erreur) {
    reponse.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    reponse.end(String(erreur?.stack || erreur));
  }
});
await new Promise((ok) => serveur.listen(PORT, "127.0.0.1", ok));

async function ouvrirSession(champs) {
  const options = await avecCaptcha("/connexion", { method: "POST", champs }, env);
  const r = await fetch(`${ORIGINE}/connexion`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGINE },
    body: new URLSearchParams(options.champs),
    redirect: "manual",
  });
  const cookies = r.headers.getSetCookie?.() ?? [];
  const lu = Object.fromEntries(cookies.map((c) => c.split(";")[0].split(/=(.*)/s).slice(0, 2)));
  return lu;
}

const sessionMembre = (await ouvrirSession({ identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" })).unira_session;
const sessionAdmin = (await ouvrirSession({ identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" })).unira_admin;
if (!sessionMembre || !sessionAdmin) throw new Error("Sessions non ouvertes");

await mkdir(SORTIE, { recursive: true });
const navigateur = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const vues = [["clair", 1280, 800], ["sombre", 1280, 800], ["clair", 390, 844], ["sombre", 390, 844]];
const ROUTE = "membre/messages/courriel/courriel-rdv";
const resume = [];

for (const [theme, largeur, hauteur] of vues) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme === "sombre" ? "dark" : "light", deviceScaleFactor: largeur < 500 ? 2 : 1 });
  await contexte.addCookies([
    { name: "unira_session", value: sessionMembre, url: ORIGINE, httpOnly: true, sameSite: "Strict" },
    { name: "unira_admin", value: sessionAdmin, url: `${ORIGINE}/admin`, httpOnly: true, sameSite: "Lax" },
  ]);
  await contexte.addInitScript((v) => localStorage.setItem("unira-theme", v), theme);
  const page = await contexte.newPage();
  await page.goto(`${ORIGINE}/#/${ROUTE}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // Du bruit pour le journal : une erreur avec des données personnelles, une requête échouée.
  await page.evaluate(async () => {
    console.error("Échec d’envoi pour marie.tremblay@exemple.ca, téléphone 418-555-1234");
    console.warn("Chargement lent", { nom: "Louise Martin" });
    await fetch("/inexistant/UN-110?jeton=abcdef123456").catch(() => {});
  });
  await page.locator("#signaler-bogue:visible, .signaler-bogue:visible").first().click();
  await page.waitForSelector("#signalement[open]");
  await page.locator('#signalement input[name="types"][value="affichage"]').check();
  await page.fill("#signalement-description", "Le message du courriel déborde de sa carte.");
  const journalOuvert = await page.locator(".signalement-journal").evaluate((el) => el.open);
  if (journalOuvert) throw new Error("Le journal technique doit être replié par défaut");
  // La capture d’écran a déjà été prise à la taille réelle. On agrandit ensuite
  // seulement pour photographier le formulaire en entier, sans le couper.
  await page.setViewportSize({ width: largeur, height: Math.max(hauteur, 1800) });
  await page.waitForTimeout(200);
  const nom = `${theme}-${largeur}`;
  await page.locator("#signalement").screenshot({ path: join(SORTIE, `formulaire-${nom}.png`) });
  await page.setViewportSize({ width: largeur, height: hauteur });
  const apercu = await page.locator("#signalement-capture-img").evaluate((img) => img.src);
  await writeFile(join(SORTIE, `capture-jointe-${nom}.jpg`), Buffer.from(apercu.split(",")[1], "base64"));
  resume.push({ nom, octets: Math.round(apercu.length * 0.75), journal: (await page.locator("#signalement-journal-texte").innerText()).split("\n").length });
  await page.locator('#signalement button[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById("toast")?.textContent?.includes("envoyé"), null, { timeout: 8000 });

  const admin = await contexte.newPage();
  const reponse = await admin.goto(`${ORIGINE}/admin?onglet=signalements`, { waitUntil: "networkidle" });
  if (!reponse || reponse.status() !== 200) throw new Error(`Administration : statut ${reponse?.status()}`);
  await admin.evaluate(() => document.querySelector(".fiche-journal")?.setAttribute("open", ""));
  const image = await admin.locator(".fiche-capture img").first().evaluate((i) => i.complete && i.naturalWidth > 0);
  if (!image) throw new Error("La capture n’est pas affichée dans l’administration");
  await admin.screenshot({ path: join(SORTIE, `administration-${nom}.png`), fullPage: true });
  const debordement = await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (debordement > 1) throw new Error(`Débordement horizontal (${debordement}px) dans l’administration ${nom}`);
  await contexte.close();
}

await navigateur.close();
serveur.close();
console.log(JSON.stringify(resume, null, 1));
console.log("captures ok");
