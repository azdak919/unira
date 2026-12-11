#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Côté usager, tout se dit « tu » : on parcourt chaque page de l’espace usager (menu, en-tête, fenêtres ouvertes
   par les boutons, textes générés à l’exécution : toasts, dates, états) et on échoue à la première trace de
   vouvoiement. Exclus : l’Agenda (autre chantier), les messages écrits par d’autres personnes (courriels et
   textos du scénario) et l’espace intervenant, qui dit « vous ».
   Nécessite playwright. Usage : node e2e/tutoiement.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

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

const ROUTES = [
  "accueil", "papiers/courrier", "papiers/documents", "papiers/formulaires", "demarches", "actions", "parcours", "parcours/echelle",
  "acces", "acces/signer/acces-clsc", "acces/journal", "support/nouvelle", "pres", "support", "support/perte", "messages/courriel", "messages/textos", "messages/telephone", "messages/telephone/numero", "compte",
];
// Messages écrits par d’autres : ils gardent leur propre ton. Les spécimens du coffre-fort (lettres, cartes,
// attestations) reproduisent des pièces d’organismes, qui vouvoient.
const EXCLUS = ".specimen, .courriel-message, .courriel-lecture, .liste-courriels, .courriel-liste, .fil, .fil-zone, .messagerie-fil, .bulle, .conversation, .liste-fils, .agenda-page, .agenda-liste, [data-exclu-tutoiement]";
const VOUVOIEMENT = /(?<![\p{L}-])(vous|votre|vos)(?![\p{L}-])/giu;
const VERBES_EZ = /(?<![\p{L}-])(?!(?:chez|assez|nez|rez|dez|lez|ez)(?![\p{L}]))\p{L}{2,}(?:ez|ssez)(?![\p{L}])(?!-vous)/giu;

// Courriels, messages vocaux et lettres écrits par des tiers (clinique, office d’habitation, employeur) :
// ils gardent leur ton, la démo ne parle pas à leur place.
const TIERS = [
  /Vous êtes attendu[^.]*\./g, /Apportez cette convocation[^.]*\./g, /La lettre est aussi dans votre coffre-fort\. Votre intervenante[^.]*\./g,
  /Je vous appelle[^.]*\.[^.]*\.[^.]*\./g, /Rappelez-nous[^.]*\./gi, /rappelez-nous[^.]*\./gi, /On a besoin de vous[^.]*\./g,
  /Votre demande est reçue[^.]*\./g, /elle est aussi dans votre coffre-fort\./g, /Lettre concernant votre demande[^\n]*/g,
  /au sujet de votre demande[^.]*\./g, /Merci de nous rappeler\./g, /Si vous ne pouvez pas venir[^.]*\./g,
];
let echecs = 0;
const trouves = new Map();
async function lire(page) {
  return page.evaluate((exclus) => {
    const parts = [];
    for (const sel of ["#admin-main", ".admin-header", "#admin-nav", ".barre-onglets", "#toast", "dialog[open]", "md-dialog[open]", "#bandeau-demo"]) {
      for (const el of document.querySelectorAll(sel)) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll(exclus).forEach((x) => x.remove());
        parts.push(clone.innerText || clone.textContent || "");
        for (const a of clone.querySelectorAll("[aria-label], [title], [placeholder]")) {
          parts.push(a.getAttribute("aria-label") || "", a.getAttribute("title") || "", a.getAttribute("placeholder") || "");
        }
      }
    }
    return parts.join("\n");
  }, EXCLUS);
}
function chercher(route, brut) {
  let texte = brut;
  for (const t of TIERS) texte = texte.replace(t, " ");
  for (const regle of [VOUVOIEMENT, VERBES_EZ]) {
    for (const m of texte.matchAll(regle)) {
      const debut = Math.max(0, m.index - 30);
      const contexte = texte.slice(debut, m.index + m[0].length + 30).replace(/\s+/g, " ");
      const cle = `${route} : …${contexte}…`;
      if (!trouves.has(cle)) { trouves.set(cle, true); echecs += 1; console.log("ÉCHEC vouvoiement", cle); }
    }
  }
}

for (const [largeur, theme] of [[1280, "light"], [412, "light"]]) {
  const contexte = await navigateur.newContext({ locale: "fr-CA", viewport: { width: largeur, height: largeur < 600 ? 900 : 800 }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.setDefaultTimeout(2500);
  page.on("pageerror", (e) => { echecs += 1; console.log("ERREUR DE PAGE", e.message); });
  await page.addInitScript(() => localStorage.setItem("unira-theme", "clair"));
  for (const route of ROUTES) {
    await page.goto(`${ORIGINE}/index.html#/membre/${route}`);
    await page.waitForSelector("#admin-main > *").catch(() => {});
    // Un changement d’ancre seul laisse #admin-main vide un instant : on attend son texte, sinon la page n’est pas lue.
    await page.waitForFunction(() => (document.querySelector("#admin-main")?.innerText || "").trim().length > 0).catch(() => {});
    await page.waitForTimeout(400);
    if (await page.locator("#coffre-form").count()) { chercher(`${route} (coffre verrouillé)`, await lire(page)); await page.locator("#coffre-form button[type=submit]").click(); await page.waitForTimeout(500); }
    const lu = await lire(page);
    if (!lu.trim()) { echecs += 1; console.log("ÉCHEC page vide", largeur, route); }
    chercher(`${largeur} ${route}`, lu);
    // les panneaux repliés et les fenêtres que les boutons de la page ouvrent
    for (const resume of await page.locator("#admin-main details:not([open]) > summary").all()) { await resume.click().catch(() => {}); }
    chercher(`${largeur} ${route} (dépliée)`, await lire(page));
    for (const bouton of await page.locator("#admin-main [data-feuille-ouvrir], #admin-main [data-attestation], #admin-main [data-attestation-residence], #admin-main [data-voir]").all()) {
      if (!(await bouton.isVisible().catch(() => false))) continue;
      await bouton.click().catch(() => {});
      await page.waitForTimeout(300);
      chercher(`${largeur} ${route} (fenêtre)`, await lire(page));
      // Pas d’Échap : deux Échap rapprochés déclenchent « Quitter rapidement » et la suite tomberait sur « Session fermée ».
      await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close())).catch(() => {});
    }
  }
  await contexte.close();
}
await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} trace(s) de vouvoiement` : "Aucun vouvoiement côté usager.");
process.exit(echecs ? 1 : 0);
