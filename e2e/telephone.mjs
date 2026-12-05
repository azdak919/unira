#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours de la page Téléphone dans Chrome : bouton Clavier, saisie au format nord-américain,
   appel et raccrochage, Rappeler depuis les Récents, lecture d’un message vocal, onglets au clavier,
   cibles tactiles d’au moins 44 px et absence de débordement, de 320 px au bureau.
   Nécessite Chrome et playwright-core (ou playwright). N’est pas lancé par `node --test`.
   Usage : node e2e/telephone.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let chromium;
for (const paquet of ["playwright", "playwright-core"]) {
  try { chromium = (await import(paquet)).chromium; if (chromium) break; } catch { /* essai suivant */ }
}
if (!chromium) throw new Error("Playwright est requis pour ce parcours.");

const serveur = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, route) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: largeur < 600, isMobile: largeur < 600, colorScheme: theme });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone${route}`);
  await page.waitForSelector(".telephone-app");
  return { contexte, page };
}

for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(390, 844, theme, "");
  await page.click(".tel-fab");
  await page.waitForSelector("#numero-compose", { state: "visible" });
  verifier(page.url().endsWith("/telephone/clavier"), `${theme} : le bouton Clavier ouvre le clavier`);
  for (const touche of "4185550143") await page.click(`[data-touche="${touche}"]`);
  verifier(await page.inputValue("#numero-compose") === "418 555-0143", `${theme} : numéro au format 418 555-0143`);
  await page.click("[data-effacer-touche]");
  verifier(await page.inputValue("#numero-compose") === "418 555-014", `${theme} : effacer`);
  await page.click('[data-touche="3"]');
  await page.click("[data-appeler-numero]");
  await page.waitForSelector("#appel-plein[open]");
  verifier(true, `${theme} : l’écran d’appel s’ouvre`);
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(390, 844, "light", "");
  const avant = await page.locator(".tel-recent").count();
  await page.click(".tel-recent .tel-rond");
  await page.waitForSelector("#appel-plein[open]");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  verifier(await page.locator(".tel-recent").count() === avant + 1, "Rappeler ajoute un appel aux Récents");
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone/boite-vocale`);
  await page.waitForSelector(".tel-lecture");
  await page.click(".tel-lecture");
  await page.waitForTimeout(1200);
  verifier(await page.getAttribute(".tel-lecture", "aria-pressed") === "true", "la lecture démarre");
  verifier(Number(await page.getAttribute(".tel-progression", "value")) > 0.5, "la barre avance");
  await page.click(".tel-lecture");
  verifier(await page.getAttribute(".tel-lecture", "aria-pressed") === "false", "la pause remet la barre au début");
  await page.focus('[role="tab"][aria-selected="true"]');
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  verifier(page.url().endsWith("/telephone/contacts"), "flèche gauche : onglet Contacts");
  await contexte.close();
}

for (const [largeur, hauteur] of [[320, 700], [390, 844], [768, 900], [1280, 800]]) {
  for (const route of ["", "/contacts", "/boite-vocale", "/clavier", "/numero"]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const mesure = await page.evaluate(() => {
      const petits = [];
      for (const el of document.querySelectorAll(".telephone-app button, .telephone-app a, .telephone-app summary")) {
        const boite = el.getBoundingClientRect();
        if (boite.width === 0 || getComputedStyle(el).visibility === "hidden") continue;
        if (boite.width < 43.5 || boite.height < 43.5) petits.push(`${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30)} ${Math.round(boite.width)}x${Math.round(boite.height)}`);
      }
      return { petits, debordement: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    verifier(mesure.petits.length === 0 && mesure.debordement <= 0, `${largeur} px ${route || "/"} : cibles de 44 px, sans débordement ${mesure.petits.join(", ")}`);
    await contexte.close();
  }
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est bon.");
process.exit(echecs ? 1 : 0);
