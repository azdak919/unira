#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours : le répertoire du 211 dans Ressources (recherche, catégorie, Afficher plus,
   aucun débordement sur un téléphone), puis sa disparition quand le serveur n’en a pas.
   Les fiches sont fictives : /api/ressources-211 est simulée. Le 211 n’est jamais contacté.
   Usage : node e2e/repertoire-211.mjs [dossier-captures] */

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const CAPTURES = process.argv[2] || "";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const CATEGORIES = ["Aide alimentaire", "Logement", "Biens matériels"];
const REPERTOIRE = {
  disponible: true,
  genere_le: "2026-12-07T07:23:00.000Z",
  attribution: "Centre d’information et de référence (CIR) Québec et régions — 211",
  ressources: Array.from({ length: 26 }, (_, i) => ({
    id: `211-QBC${String(i).padStart(4, "0")}`,
    num: `QBC${String(i).padStart(4, "0")}`,
    nom: i === 0 ? "Dépannage fictif de Saint-Roch, point de service avec un nom vraiment très long pour tester le retour à la ligne" : `Ressource fictive ${i}`,
    categorie: CATEGORIES[i % 3],
    horaire: "Lun-ven 9 h-16 h",
    telephone: i % 4 === 0 ? "Aide alimentaire - famille 418-555-0100 poste 227" : "418-555-0100",
    lieu: `${i + 1}, rue Fictive, Québec, QC G1K 0A1`,
    acces: i === 0 ? "Autobus 800 ; arrêt Saint-Joseph" : "",
    avis: i === 1 ? "Fermé du 24 décembre au 2 janvier" : "",
    public: i === 2 ? "Femmes de 18 ans et plus, à Limoilou" : "Adultes à faible revenu",
    apporter: "Preuve de résidence",
    frais: "Gratuit",
    secteurs: "Québec (Ville)",
    maj: "2026-11-10",
    url: `https://www.211quebecregions.ca/record/QBC${String(i).padStart(4, "0")}`,
  })),
};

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
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, { api = true, route = "#/membre/ressources" } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  const tiers = [];
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  page.on("request", (requete) => { if (!requete.url().startsWith(ORIGINE)) tiers.push(requete.url()); });
  await page.route("**/api/ressources-211", (r) => (api
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(REPERTOIRE) })
    : r.fulfill({ status: 404, body: "introuvable" })));
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme === "dark" ? "sombre" : "clair");
  await page.goto(`${ORIGINE}/index.html${route}`);
  return { page, contexte, tiers };
}

for (const [largeur, hauteur, theme] of [[1440, 900, "light"], [390, 844, "dark"]]) {
  const { page, contexte, tiers } = await ouvrir(largeur, hauteur, theme);
  const etiquette = `${largeur}px ${theme}`;
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  verifier(await page.locator("[data-liste-211] .ressource-carte").count() === 20, `${etiquette} : 20 fiches d’abord`);
  verifier(/26 ressources, 20 affichées/.test(await page.locator("[data-compte-211]").textContent()), `${etiquette} : le compte annonce 26`);
  verifier(/Centre d’information et de référence \(CIR\)/.test(await page.locator(".repertoire-211").textContent()), `${etiquette} : la source est citée`);
  verifier(await page.locator(".ressource-carte", { hasText: "Soupe populaire" }).count() > 0, `${etiquette} : la sélection courte reste au-dessus`);

  await page.click("[data-plus-211]");
  verifier(await page.locator("[data-liste-211] .ressource-carte").count() === 26, `${etiquette} : Afficher plus montre le reste`);
  verifier(await page.locator("[data-plus-211]").isHidden(), `${etiquette} : le bouton disparaît quand tout est là`);

  await page.fill("#recherche-211", "limoilou FEMMES");
  verifier(await page.locator("[data-liste-211] .ressource-carte").count() === 1, `${etiquette} : la recherche ignore accents et majuscules`);
  verifier(await page.locator("#recherche-211").evaluate((el) => el === document.activeElement), `${etiquette} : le focus reste dans la recherche`);
  await page.fill("#recherche-211", "");
  await page.selectOption("#categorie-211", "Logement");
  verifier(await page.locator("[data-liste-211] .ressource-carte").count() === 9, `${etiquette} : le filtre Logement`);
  await page.fill("#recherche-211", "zzz");
  verifier(await page.locator("[data-liste-211] .empty-state").count() === 1, `${etiquette} : message quand rien ne correspond`);
  await page.fill("#recherche-211", "");
  await page.selectOption("#categorie-211", "");

  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  verifier(!deborde, `${etiquette} : aucun débordement horizontal`);
  const lien = page.locator("[data-liste-211] .ressource-carte a[href^='https://www.211quebecregions.ca/record/']").first();
  verifier(await lien.getAttribute("rel") === "noopener noreferrer", `${etiquette} : le lien vers la fiche ne transmet rien`);
  verifier(tiers.length === 0, `${etiquette} : aucune requête hors du domaine (${tiers.join(", ")})`);
  if (CAPTURES) {
    await page.locator(".repertoire-211").scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(CAPTURES, `repertoire-211-${largeur}-${theme}.png`) });
  }
  await contexte.close();
}

{
  const { page, contexte } = await ouvrir(1280, 800, "light", { route: "#/intervenant/personnes/mathieu/ressources" });
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  verifier(await page.locator("form[data-action='mini-liste'] [data-repertoire-211]").count() === 0, "intervenant : le répertoire est hors du formulaire de la mini-liste");
  await contexte.close();
}

for (const [largeur, hauteur] of [[1280, 800], [390, 844]]) {
  const { page, contexte } = await ouvrir(largeur, hauteur, "light", { route: "#/intervenant/ressources" });
  const etiquette = `intervenant ${largeur}px`;
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  verifier(page.url().endsWith("#/intervenant/ressources"), `${etiquette} : Ressources s’ouvre sans choisir d’usager`);
  verifier(await page.locator("#titre").textContent().then((t) => /Ressources/.test(t)), `${etiquette} : le titre est Ressources`);
  verifier(await page.locator("input[name='ressource']").count() === 0, `${etiquette} : pas de cases de mini-liste sans usager`);
  verifier(await page.locator("a[href='#/intervenant/tableau']", { hasText: "dossier d’un usager" }).count() === 1, `${etiquette} : renvoi vers le dossier pour la mini-liste`);
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  verifier(!deborde, `${etiquette} : aucun débordement horizontal`);
  if (largeur > 600) {
    verifier(await page.locator("nav a[href='#/intervenant/ressources']").count() > 0, `${etiquette} : Ressources est dans le menu de l’intervenant`);
  }
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `intervenant-ressources-${largeur}.png`) });
  await contexte.close();
}

{
  const { page, contexte } = await ouvrir(1280, 800, "light", { api: false });
  await page.waitForSelector(".ressource-carte");
  await page.waitForFunction(() => !document.querySelector("[data-repertoire-211]"));
  verifier(true, "sans répertoire côté serveur, la section disparaît et la sélection reste");
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (echecs) {
  console.log(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("Répertoire du 211 : tout est conforme.");
