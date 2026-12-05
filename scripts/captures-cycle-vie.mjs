#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures du cycle de vie à 390 et 412 px, en mode clair et sombre : étape « Personne de
   confiance », liste des usagers, dossier en pause, dossier désactivé, archive, courriel d’avis.
   Usage : node scripts/captures-cycle-vie.mjs [dossier de sortie] */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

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
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });
import { mkdirSync } from "node:fs";

const SORTIE = process.argv[2] || join(RACINE, "captures-cycle-vie");
mkdirSync(SORTIE, { recursive: true });

async function ouvrir(largeur, theme, route) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 860 }, colorScheme: theme, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await contexte.newPage();
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  await page.goto(`${ORIGINE}/index.html#/intervenant/${route}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(400);
  return { contexte, page };
}

async function cadrer(page, selecteur) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const entete = document.querySelector(".admin-header")?.getBoundingClientRect().height || 0;
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - entete - 12);
  }, selecteur);
  await page.waitForTimeout(250);
}

for (const largeur of [390, 412]) {
  for (const theme of ["light", "dark"]) {
    const nom = (quoi) => join(SORTIE, `${quoi}-${largeur}-${theme === "light" ? "clair" : "sombre"}.png`);
    let { contexte, page } = await ouvrir(largeur, theme, "tableau");
    await page.click("#ouvrir-ajout-usager");
    await page.fill("#usager-prenom", "Line");
    await page.fill("#usager-nom", "Gagné");
    await page.click("#ajout-usager button[type=submit]");
    await page.waitForSelector("#etape-confiance");
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(2600);
    await page.screenshot({ path: nom("1-personne-de-confiance") });
    await page.click("[data-confiance-plus-tard]");
    await page.goto(`${ORIGINE}/index.html#/intervenant/tableau`);
    await page.waitForSelector("#liste-usagers");
    await page.waitForTimeout(3200);
    await cadrer(page, "#liste-usagers");
    await page.screenshot({ path: nom("2-liste-pastilles") });
    await contexte.close();

    for (const [quoi, id] of [["3-en-pause", "aicha"], ["4-desactive", "noemie"], ["5-archive", "jeanmarc"]]) {
      ({ contexte, page } = await ouvrir(largeur, theme, `personnes/${id}`));
      await page.waitForSelector("#zone-compte");
      await cadrer(page, "#zone-compte");
      await page.screenshot({ path: nom(quoi) });
      await contexte.close();
    }

    ({ contexte, page } = await ouvrir(largeur, theme, "personnes/noemie"));
    const lien = await page.evaluate(() => document.querySelector(".liste-avis a")?.getAttribute("href"));
    await page.goto(`${ORIGINE}/index.html${lien}`);
    await page.waitForSelector(".avis-courriel");
    await page.waitForTimeout(300);
    await page.screenshot({ path: nom("6-courriel-avis") });
    await contexte.close();
  }
}

await navigateur.close();
serveur.close();
console.log(`Captures dans ${SORTIE}`);
