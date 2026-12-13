#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Spécimens : chaque « Voir » ouvre un aperçu rempli et visible (jamais vide), marqué SPÉCIMEN, avec une seule
   action principale (Imprimer), Fermer en icône, Agrandir qui élargit la fenêtre. Côté usager et intervenant.
   Nécessite playwright. Usage : node e2e/specimens.mjs   (CAPTURES=/chemin pour garder les captures) */

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const CAPTURES = process.env.CAPTURES || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const serveur = createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, theme, hash) {
  const contexte = await navigateur.newContext({ locale: "fr-CA", viewport: { width: largeur, height: largeur < 600 ? 900 : 800 }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur === "dark" ? "sombre" : "clair"), theme);
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(500);
  return { contexte, page };
}

async function ouvrirCoffre(page) {
  await page.waitForTimeout(300);
  if (await page.locator("#coffre-form").count()) {
    await page.locator("#coffre-form button[type=submit]").click();
    await page.waitForTimeout(500);
  }
}

async function verifierApercu(page, etiquette, nom, { mot } = {}) {
  await page.waitForSelector("#apercu[open]");
  const mesure = await page.evaluate(() => {
    const boite = document.getElementById("apercu").getBoundingClientRect();
    const corps = document.getElementById("apercu-corps");
    const contenu = corps.firstElementChild;
    const r = contenu?.getBoundingClientRect();
    return {
      hauteur: Math.round(r?.height || 0), largeur: Math.round(r?.width || 0),
      texte: corps.innerText.replace(/\s+/g, " ").trim(),
      boite: { x: boite.x, w: boite.width, h: boite.height },
      fenetre: { w: window.innerWidth, h: window.innerHeight },
      primaires: document.querySelectorAll("#apercu .btn.primary:not([hidden])").length,
      visibles: [...document.querySelectorAll("#apercu button:not([hidden])")].map((b) => b.getAttribute("aria-label") || b.textContent.trim()),
    };
  });
  verifier(mesure.hauteur > 120 && mesure.largeur > 200, `${etiquette} ${nom} : l’aperçu n’est pas vide (${mesure.largeur}×${mesure.hauteur})`);
  verifier(/SPÉCIMEN|MAQUETTE FICTIVE/i.test(mesure.texte), `${etiquette} ${nom} : marqué SPÉCIMEN`);
  if (mot) verifier(mot.test(mesure.texte), `${etiquette} ${nom} : rempli avec les données de la démo`);
  verifier(mesure.primaires === 1, `${etiquette} ${nom} : une seule action principale`);
  verifier(mesure.visibles.includes("Imprimer") && mesure.visibles.includes("Fermer"), `${etiquette} ${nom} : Imprimer et Fermer (${mesure.visibles})`);
  verifier(mesure.boite.x >= 0 && mesure.boite.x + mesure.boite.w <= mesure.fenetre.w && mesure.boite.h <= mesure.fenetre.h, `${etiquette} ${nom} : la fenêtre tient dans l’écran`);
}

for (const [largeur, theme] of [[1280, "light"], [1280, "dark"], [412, "light"]]) {
  const etiquette = `${largeur}-${theme === "dark" ? "sombre" : "clair"}`;
  // Courrier : les deux attestations
  {
    const { contexte, page } = await ouvrir(largeur, theme, "membre/courrier");
    await page.locator("[data-attestation]").click();
    await verifierApercu(page, etiquette, "attestation de domiciliation", { mot: /G1R 4S7/ });
    if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `domiciliation-${etiquette}.png`) });
    await page.locator("#apercu [data-zoom]").click();
    verifier(await page.evaluate(() => document.getElementById("apercu").classList.contains("agrandi")) && /Réduire/.test(await page.locator("#apercu [data-zoom]").innerText()), `${etiquette} Agrandir : la fenêtre s’élargit, le bouton devient Réduire`);
    if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `domiciliation-agrandi-${etiquette}.png`) });
    await page.locator("#apercu [data-fermer-apercu]").click();
    verifier(!(await page.evaluate(() => document.getElementById("apercu").open)), `${etiquette} Fermer ferme l’aperçu`);
    await page.locator("[data-attestation-residence]").click();
    await verifierApercu(page, etiquette, "attestation de résidence", { mot: /G1R 4S7/ });
    if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `residence-${etiquette}.png`) });
    await contexte.close();
  }
  // Documents de l’usager : chaque « Voir »
  {
    const { contexte, page } = await ouvrir(largeur, theme, "membre/papiers/documents");
    await ouvrirCoffre(page);
    const ids = [...new Set(await page.locator("#admin-main [data-voir]").evaluateAll((l) => l.map((b) => b.dataset.voir)))];
    verifier(ids.length >= 3, `${etiquette} documents : ${ids.length} aperçus à ouvrir`);
    for (const [i, id] of ids.entries()) {
      await page.locator(`#admin-main [data-voir="${id}"]`).first().evaluate((b) => b.click());
      await verifierApercu(page, etiquette, `document ${i + 1} (${id})`);
      if (CAPTURES && largeur === 1280 && theme === "light") await page.screenshot({ path: join(CAPTURES, `document-${i + 1}-${etiquette}.png`) });
      await page.locator("#apercu [data-fermer-apercu]").click();
      await page.waitForTimeout(150);
    }
    // La vignette ouvre comme « Voir » (on clique naturellement sur l’image).
    const ligne = page.locator("#admin-main .doc-ligne").filter({ has: page.locator("[data-voir]") }).first();
    await ligne.locator(".doc-vignette").click();
    await page.waitForSelector("#apercu[open]", { timeout: 5000 }).catch(() => {});
    verifier(await page.locator("#apercu[open]").count() === 1, `${etiquette} un clic sur la vignette ouvre le document, comme « Voir »`);
    await page.locator("#apercu [data-fermer-apercu]").click();
    await contexte.close();
  }
}
// Côté intervenant : les documents partagés de Mathieu
{
  const { contexte, page } = await ouvrir(1280, "light", "intervenant/personnes/mathieu/papiers/documents");
  await ouvrirCoffre(page);
  const ids = [...new Set(await page.locator("#admin-main [data-voir]").evaluateAll((l) => l.map((b) => b.dataset.voir)))];
  verifier(ids.length >= 1, `intervenant documents : ${ids.length} aperçu(s) à ouvrir`);
  for (const [i, id] of ids.entries()) {
    await page.locator(`#admin-main [data-voir="${id}"]`).first().evaluate((b) => b.click());
    await verifierApercu(page, "intervenant", `document ${i + 1} (${id})`);
    if (CAPTURES && i === 0) await page.screenshot({ path: join(CAPTURES, "intervenant-document-1.png") });
    await page.locator("#apercu [data-fermer-apercu]").click();
    await page.waitForTimeout(150);
  }
  await contexte.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est conforme.");
process.exit(echecs ? 1 : 0);
