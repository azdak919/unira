#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Écran Accès par module, côté usager et côté intervenant, dans un vrai navigateur :
   cartes d’intervenants nommés, modules, case d’équipe, retrait par module, journal des accès.
   Nécessite playwright (ou playwright-core). N’est pas lancé par `node --test`.
   Usage : node e2e/acces.mjs            (vérifications seulement)
           CAPTURES=/chemin node e2e/acces.mjs   (enregistre aussi les captures) */

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const CAPTURES = process.env.CAPTURES || "";
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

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

async function ouvrir(largeur, hauteur, theme, hash) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur === "dark" ? "sombre" : "clair"), theme);
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main h2, #admin-main h3, #admin-main .journal-liste");
  await page.waitForTimeout(400);
  return { contexte, page };
}

const debordement = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const capture = async (page, nom) => { if (CAPTURES) await page.waitForTimeout(600); if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: true }); };

for (const [largeur, hauteur] of [[412, 4600], [320, 5600]]) {
  for (const theme of ["dark", "light"]) {
    const etiquette = `${largeur}-${theme === "dark" ? "sombre" : "clair"}`;
    // ---- usager : Accès
    {
      const { contexte, page } = await ouvrir(largeur, hauteur, theme, "membre/actions");
      const texte = await page.locator("#admin-main").innerText();
      verifier(!/Ce qui attend votre accord|Oui ou non|Vous pouvez changer d’avis|Vous pouvez tout arrêter/.test(texte), `${etiquette} usager : aucun texte explicatif`);
      const cartes = page.locator("#a-decider .acces-carte-modules");
      verifier(await cartes.count() >= 2, `${etiquette} usager : cartes de demande`);
      verifier(/Élise Gagnon/.test(await cartes.first().innerText()) || /Patrick Dubé/.test(await cartes.first().innerText()), `${etiquette} usager : demande nommée par l’intervenant`);
      verifier(await page.locator("#a-decider .modules-liste li").count() >= 4, `${etiquette} usager : modules listés`);
      verifier(await page.locator("#a-decider [data-equipe-acces]:checked").count() >= 2, `${etiquette} usager : équipe cochée par défaut`);
      verifier(!(await debordement(page)), `${etiquette} usager : pas de débordement`);
      await capture(page, `usager-acces-${etiquette}`);
      await contexte.close();
    }
    // ---- usager : Journal
    {
      const { contexte, page } = await ouvrir(largeur, hauteur, theme, "membre/acces/journal");
      verifier(await page.locator(".journal-ligne").count() > 20, `${etiquette} journal : entrées`);
      verifier(await page.locator(".journal-ligne[data-inhabituel]").count() >= 3, `${etiquette} journal : accès inhabituels marqués`);
      const premiere = await page.locator(".journal-ligne").first().innerText();
      verifier(/\d/.test(premiere), `${etiquette} journal : la plus récente en haut`);
      verifier(!(await debordement(page)), `${etiquette} journal : pas de débordement`);
      await capture(page, `usager-journal-${etiquette}`);
      await contexte.close();
    }
    // ---- intervenant
    {
      const { contexte, page } = await ouvrir(largeur, hauteur, theme, "intervenant/personnes/mathieu/acces");
      const texte = await page.locator("#admin-main").innerText();
      verifier(!/Sans consentement déjà noté|Ces choix se règlent/.test(texte), `${etiquette} intervenant : aucun texte explicatif`);
      verifier(!(await debordement(page)), `${etiquette} intervenant : pas de débordement`);
      await capture(page, `intervenant-acces-${etiquette}`);
      await contexte.close();
    }
  }
}

// ---- parcours : accepter, retirer un module, équipe, journal filtré
{
  const { contexte, page } = await ouvrir(412, 4600, "dark", "membre/actions");
  await page.locator("#acces-acces-quai [data-equipe-acces]").uncheck();
  await page.locator("#acces-acces-quai [data-acces-action=autoriser]").click();
  await page.evaluate(() => { location.hash = "#/membre/acces"; });
  await page.waitForSelector("#qui-voit-quoi-resume #acces-acces-quai");
  const carte = page.locator("#qui-voit-quoi-resume #acces-acces-quai");
  verifier(await carte.locator("[data-equipe-acces]").isChecked() === false, "accepter garde l’équipe décochée");
  await carte.locator('[data-retirer-module="courrier"]').click();
  await page.waitForTimeout(200);
  verifier(await page.locator('#qui-voit-quoi-resume #acces-acces-quai [data-module="courrier"]').count() === 0, "retrait d’un module");
  await page.locator("#acces-acces-quai .lien-journal-acces").click();
  await page.waitForSelector(".journal-liste");
  const lignes = await page.locator(".journal-ligne .journal-qui").allInnerTexts();
  verifier(lignes.length >= 3 && lignes.every((t) => /Élise Gagnon/.test(t)), "lien Journal filtré sur l’intervenant");
  await capture(page, "usager-journal-filtre-412-sombre");
  await contexte.close();
}

// ---- intervenant : demande avec modules et équipe cochée par défaut
{
  const { contexte, page } = await ouvrir(412, 4600, "dark", "intervenant/personnes/alexis");
  const form = page.locator("#form-consentement");
  verifier(await form.locator("[data-acces-equipe]").isChecked(), "intervenant : équipe cochée par défaut");
  verifier(/Équipe de la Maison des Berges/.test(await form.innerText()), "intervenant : libellé de l’équipe");
  verifier(await form.locator("input[data-acces-standard]").count() === 7, "intervenant : sept modules");
  await capture(page, "intervenant-demande-412-sombre");
  await contexte.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est conforme.");
process.exit(echecs ? 1 : 0);
