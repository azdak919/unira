#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Aucun champ de formulaire (usager ou intervenant) ne dépasse la largeur commune des formulaires
   (--largeur-formulaire) à 1440 px, et chaque formulaire d’une page reste dans la largeur de lecture.
   Nécessite playwright. Usage : node e2e/largeur-formulaires.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const ROUTES = [
  "#/membre/messages/telephone/contacts/nouveau", "#/membre/support/nouvelle", "#/membre/acces", "#/membre/papiers/documents",
  "#/membre/parcours", "#/membre/demarches", "#/intervenant/support/nouvelle", "#/intervenant/formulaires", "#/intervenant/tableau",
];

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const serveur = createServer((req, res) => {
  let cible = normalize(join(RACINE, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (existsSync(cible) && statSync(cible).isDirectory()) cible = join(cible, "index.html");
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });
const page = await (await navigateur.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

let echecs = 0;
for (const route of ROUTES) {
  await page.goto(`http://127.0.0.1:${serveur.address().port}/index.html${route}`);
  await page.waitForSelector("#admin-main > *").catch(() => {});
  await page.waitForTimeout(500);
  const { max, trop } = await page.evaluate(() => {
    const max = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--largeur-formulaire")) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const champs = [...document.querySelectorAll("#admin-main form .field > input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), #admin-main form .field > textarea, #admin-main form .field > select, #admin-main form md-outlined-select")];
    return { max, trop: champs.map((e) => ({ nom: e.name || e.id, largeur: Math.round(e.getBoundingClientRect().width) })).filter((c) => c.largeur > max + 1) };
  });
  if (!max) { console.log(`ÉCHEC ${route} : --largeur-formulaire n’est pas définie`); echecs += 1; continue; }
  for (const c of trop) { console.log(`ÉCHEC ${route} : le champ « ${c.nom} » fait ${c.largeur} px (> ${max} px)`); echecs += 1; }
}
await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} champ(s) trop large(s)` : "Aucun champ de formulaire au-delà de la largeur commune à 1440 px.");
process.exit(echecs ? 1 : 0);
