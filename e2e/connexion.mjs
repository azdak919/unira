#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours de connexion dans un vrai navigateur : envoi pendant la
   vérification antirobot, sans alerte native, jusqu’à l’accueil usager.
   Nécessite un navigateur et playwright (ou playwright-core).
   N’est pas lancé par `node --test`.
   Usage : node e2e/connexion.mjs */

import http from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import { onRequest } from "../functions/_middleware.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
};
const env = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-parcours",
  ALTCHA_SECRET: "secret-altcha-pour-les-parcours",
  PASSWORD_PEPPER: "poivre-de-parcours",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try {
    moteur = (await import(paquet)).chromium;
    if (moteur) break;
  } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const PORT = 18000 + Math.floor(Math.random() * 1000);
const ORIGINE = `http://127.0.0.1:${PORT}`;

const serveur = http.createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url, ORIGINE);
    const morceaux = [];
    for await (const m of requete) morceaux.push(m);
    const corps = Buffer.concat(morceaux);
    const headers = new Headers();
    for (const [cle, valeur] of Object.entries(requete.headers)) {
      if (valeur != null) headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
    }
    if (!headers.has("origin")) headers.set("origin", ORIGINE);
    const request = new Request(url, {
      method: requete.method,
      headers,
      body: corps.length && !["GET", "HEAD"].includes(requete.method) ? corps : undefined,
    });
    const next = async () => {
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const cible = normalize(join(RACINE, rel));
      if (!cible.startsWith(normalize(RACINE))) return new Response("interdit", { status: 403 });
      const contenu = await readFile(cible).catch(() => null);
      if (!contenu) return new Response("introuvable", { status: 404 });
      return new Response(contenu, { headers: { "content-type": TYPES[extname(cible)] || "application/octet-stream" } });
    };
    const resultat = await onRequest({ request, env, next });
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

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch(chrome ? { executablePath: chrome, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : { args: ["--no-sandbox", "--disable-dev-shm-usage"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) {
    echecs += 1;
    console.log("ÉCHEC", message);
  } else console.log("ok", message);
};

async function parcours(nom, options) {
  const contexte = await navigateur.newContext({
    viewport: options.viewport,
    isMobile: Boolean(options.isMobile),
    hasTouch: Boolean(options.hasTouch),
    locale: "fr-CA",
    colorScheme: "light",
  });
  const page = await contexte.newPage();
  const dialogs = [];
  page.on("dialog", async (dialogue) => {
    dialogs.push({ type: dialogue.type(), message: dialogue.message() });
    await dialogue.dismiss();
  });
  // Retarde le défi pour forcer un envoi pendant la vérification, comme avec la saisie automatique.
  await page.route("**/captcha", async (route) => {
    if (route.request().method() === "GET") await new Promise((ok) => setTimeout(ok, 2500));
    await route.continue();
  });
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  const onglet = (await page.locator("#onglet-connexion").innerText()).trim();
  verifier(onglet === "Connexion", `${nom} : l’onglet du sélecteur s’appelle Connexion (pas « Se connecter »)`);
  const nbSeConnecter = await page.locator("main button, main a").evaluateAll((els) => els.filter((e) => e.textContent.trim() === "Se connecter").length);
  verifier(nbSeConnecter === 1, `${nom} : un seul bouton « Se connecter » (${nbSeConnecter})`);
  verifier(await page.locator(".bouton-nip").count() === 0, `${nom} : sans NIP, pas de bouton de déverrouillage`);
  await page.check('input[name=espace][value=membre]');
  await page.fill("#identifiant-connexion", env.DEMO_USER);
  await page.fill("#mot-connexion", env.DEMO_PASS);
  const etatAvant = await page.evaluate(() => {
    const widget = document.querySelector("#altcha-connexion");
    return typeof widget?.getState === "function" ? widget.getState() : "";
  });
  verifier(etatAvant === "verifying" || etatAvant === "unverified" || etatAvant === "verified", `${nom} : le widget antirobot est présent (${etatAvant || "sans état"})`);
  await page.click('#formulaire-connexion button[type=submit]');
  const indication = await page.waitForFunction(() => {
    const texte = document.querySelector("#formulaire-connexion [data-retour]")?.textContent || "";
    return /Vérification antirobot|Vérification du compte|Préparation du mot de passe/.test(texte) || location.hash.includes("/membre/accueil");
  }, null, { timeout: 10000 }).then(() => true).catch(() => false);
  verifier(indication, `${nom} : une indication s’affiche dans la page, ou la connexion aboutit`);
  await page.waitForFunction(() => location.pathname === "/" && location.hash.includes("/membre/accueil"), null, { timeout: 20000 });
  verifier(dialogs.length === 0, `${nom} : aucune boîte de dialogue native (${dialogs.map((d) => d.message).join(" | ") || "aucune"})`);
  verifier(page.url().includes("/membre/accueil"), `${nom} : arrivée à l’accueil usager`);
  const accueil = await page.locator("body").innerText().catch(() => "");
  verifier(/accueil|Unira|Quitter/i.test(accueil), `${nom} : la page d’accueil est affichée`);
  await contexte.close();
}

async function parcoursNip() {
  const contexte = await navigateur.newContext({
    viewport: { width: 412, height: 915 },
    isMobile: true,
    hasTouch: true,
    locale: "fr-CA",
    colorScheme: "light",
  });
  const page = await contexte.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  await page.check("input[name=espace][value=membre]");
  await page.fill("#identifiant-connexion", env.DEMO_USER);
  await page.fill("#mot-connexion", env.DEMO_PASS);
  await page.click("#formulaire-connexion button[type=submit]");
  await page.waitForFunction(() => location.pathname === "/" && location.hash.includes("/membre/accueil"), null, { timeout: 20000 });
  const choix = await page.evaluate(async () => {
    const reponse = await fetch("/appareil/nip", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nip: "482915", confirmation: "482915" }),
    });
    return reponse.status;
  });
  verifier(choix === 200, `nip : le NIP est enregistré (${choix})`);
  await page.evaluate(async () => {
    const form = document.createElement("form");
    form.method = "post";
    form.action = "/deconnexion";
    document.body.append(form);
    form.submit();
  });
  await page.waitForURL("**/connexion**", { timeout: 10000 });
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  const bouton = page.locator("a.bouton-nip");
  verifier(await bouton.count() === 1, "nip : le bouton Déverrouiller avec mon NIP est affiché");
  verifier(await bouton.innerText().then((tx) => /Déverrouiller avec mon NIP/.test(tx)), "nip : le libellé du bouton principal est visible");
  const href = await bouton.getAttribute("href");
  verifier(href === "/app/", `nip : le bouton mène au NIP (${href})`);
  const repli = page.locator("details.repli-identifiants");
  verifier(await repli.count() === 1, "nip : le mot de passe est dans un repli");
  verifier(await repli.evaluate((el) => !el.open), "nip : le repli du mot de passe est fermé");
  const avant = await bouton.boundingBox();
  await repli.locator(":scope > summary").click();
  verifier(await repli.evaluate((el) => el.open), "nip : le repli s’ouvre");
  await page.waitForSelector("#formulaire-connexion");
  const apres = await page.locator("#formulaire-connexion button[type=submit]").boundingBox();
  verifier(avant && apres && avant.y < apres.y, "nip : le bouton NIP est au-dessus du formulaire");
  const nbSeConnecter = await page.locator("main button, main a").evaluateAll((els) => els.filter((e) => e.textContent.trim() === "Se connecter").length);
  verifier(nbSeConnecter === 1, `nip : un seul bouton « Se connecter » (${nbSeConnecter})`);
  await contexte.close();
}

try {
  await parcours("mobile-412", { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  await parcours("bureau", { viewport: { width: 1280, height: 800 } });
  await parcoursNip();
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.error(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("connexion ok");
