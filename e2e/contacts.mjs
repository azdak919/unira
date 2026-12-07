#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours : créer, modifier et supprimer un contact depuis l’onglet Contacts.
   Usage : node e2e/contacts.mjs */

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

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, route) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    colorScheme: theme,
    hasTouch: largeur < 600,
    isMobile: largeur < 600,
  });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme === "dark" ? "sombre" : "clair");
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone${route}`);
  await page.waitForSelector(".telephone-app");
  if (largeur < 768 && route === "/contacts") await page.waitForSelector("md-primary-tab", { state: "attached" });
  await page.waitForTimeout(300);
  return { contexte, page };
}

console.log("Navigateur : chromium");

{
  const { contexte, page } = await ouvrir(412, 915, "light", "/contacts");
  verifier(await page.locator(".tel-creer").count() === 1, "la ligne Créer un contact est en tête de liste");
  verifier(await page.locator("text=Ajouter ou retirer un contact").count() === 0, "l’accordéon a disparu");
  await page.locator(".tel-creer").click();
  await page.waitForSelector(".tel-contact-form");
  verifier(page.url().endsWith("/contacts/nouveau"), "le bouton ouvre le formulaire de création");
  verifier(await page.locator("#retour-ecran").isHidden(), "pas de flèche Retour en plus d’Annuler");
  verifier(await page.locator("h1#titre").innerText() === "Créer un contact", "le titre est dans l’en-tête");
  verifier(await page.locator(".titre-deja-en-tete").evaluate((el) => getComputedStyle(el).display === "none"), "pas de titre en double dans la page");
  verifier(await page.locator(".tel-bouton-clavier").count() === 0, "le bouton Clavier n’apparaît pas sur le formulaire");
  await page.fill("#contact-prenom", "Camille");
  await page.fill("#contact-nom", "Bouchard");
  await page.locator("[data-assistant-suivant]").click();
  await page.fill("#contact-numero", "4185550188");
  await page.locator("[data-assistant-suivant]").click();
  await page.locator("label.choix-puce:has(input[value=ami])").click();
  await page.locator("[data-assistant-suivant]").click();
  await page.locator("label.choix-puce:has(input[value=non])").click();
  await page.locator("[data-assistant-fin]").click();
  await page.waitForSelector(".tel-fiche");
  verifier(/\/contacts\/contact-/.test(page.url()), "l’enregistrement ouvre la fiche du nouveau contact");
  verifier(await page.locator("h1#titre").innerText() === "Camille Bouchard", "la fiche porte le nom dans l’en-tête");
  verifier((await page.locator(".tel-fiche-faits").innerText()).includes("418 555-0188"), "le numéro est sur la fiche");

  await page.locator("#contact-menu-bouton").click();
  await page.waitForSelector("md-menu-item[href*='modifier']");
  await page.locator("md-menu-item[href*='modifier']").click();
  await page.waitForSelector(".tel-contact-form");
  verifier(await page.inputValue("#contact-prenom") === "Camille", "le formulaire de modification reprend le prénom");
  await page.locator("[data-assistant-suivant]").click();
  await page.locator("[data-assistant-suivant]").click();
  await page.locator("label.choix-puce:has(input[value=famille])").click();
  await page.locator("[data-assistant-suivant]").click();
  await page.locator("[data-assistant-fin]").click();
  await page.waitForSelector(".tel-fiche");
  verifier((await page.locator(".tel-fiche-identite").innerText()).includes("Famille"), "la fiche montre l’étiquette modifiée");

  await page.locator("#contact-menu-bouton").click();
  await page.locator("md-menu-item[data-demander-supprimer-contact]").click();
  await page.waitForSelector(".tel-confirm");
  verifier((await page.locator("#supprimer-contact-titre").innerText()).includes("Camille Bouchard"), "la confirmation nomme le contact");
  await page.locator("[data-retirer-contact]").click();
  await page.waitForSelector(".tel-creer");
  verifier(page.url().endsWith("/contacts"), "la suppression ramène à la liste");
  verifier(await page.locator("text=Camille Bouchard").count() === 0, "le contact n’est plus dans la liste");
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(320, 640, "dark", "/contacts");
  verifier(await page.locator(".tel-creer .tel-nom").innerText() === "Créer un contact", "320 px sombre : la ligne Créer un contact reste lisible");
  await page.locator(".tel-item.tel-contact").first().click();
  await page.waitForSelector(".tel-fiche");
  verifier(await page.locator(".tel-fiche-menu").count() === 1, "320 px : la fiche s’ouvre au toucher d’un contact");
  await contexte.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est bon.");
process.exit(echecs ? 1 : 0);
