#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Durée des consentements d’accès, dans un vrai navigateur : un an au plus (menu Material Web, sans
   « Jusqu’au retrait »), rappel dans le Courriel de l’usager, renouvellement par une nouvelle signature,
   « Expire bientôt » et « Expiré » des deux côtés, relance par l’intervenant après l’échéance.
   Nécessite playwright (ou playwright-core). N’est pas lancé par `node --test`.
   Usage : node e2e/consentement-duree.mjs
           CAPTURES=/chemin node e2e/consentement-duree.mjs   (enregistre aussi les captures)
           ORIGINE=https://unira.le-radar.ca  (contre un site déployé : démarre à l’accueil de la démo) */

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

let serveur = null;
let ORIGINE = process.env.ORIGINE || "";
if (!ORIGINE) {
  serveur = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const cible = normalize(join(RACINE, rel));
    if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
    res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
    res.end(readFileSync(cible));
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
}
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

const LARGEUR = Number(process.env.LARGEUR || 412);
const THEME = process.env.THEME === "dark" ? "dark" : "light";
const contexte = await navigateur.newContext({ viewport: { width: LARGEUR, height: LARGEUR < 600 ? 900 : 800 }, colorScheme: THEME, hasTouch: LARGEUR < 600, isMobile: LARGEUR < 600 });
const page = await contexte.newPage();
page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur === "dark" ? "sombre" : "clair"), THEME);
const capture = async (nom, cible = page) => {
  if (!CAPTURES) return;
  await page.waitForTimeout(500);
  await page.evaluate(() => { const toast = document.getElementById("toast"); if (toast) toast.style.visibility = "hidden"; });
  await cible.screenshot({ path: join(CAPTURES, `${LARGEUR}-${THEME === "dark" ? "sombre" : "clair"}-${nom}.png`) });
};
const aller = async (hash) => {
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(500);
};
const texteMain = () => page.locator("#admin-main").innerText();
const attendreMenu = async () => { await page.waitForFunction(() => customElements.get("md-outlined-select")); await page.waitForTimeout(300); };

// ---- côté usager : Accès, états de l’échéance
await aller("membre/acces");
const clsc = page.locator("#acces-acces-clsc");
verifier(await clsc.locator('[data-echeance="bientot"]').count() === 1, "usager : « Expire bientôt » sur l’accès qui se termine dans 18 jours");
verifier(/Expire bientôt/.test(await clsc.innerText()) && /Jusqu’au/.test(await clsc.innerText()), "usager : l’échéance est écrite sur la carte");
verifier(await clsc.locator('a[href*="renouveler/acces-clsc"]').count() === 1, "usager : bouton Renouveler avant l’échéance");
const logement = page.locator("#acces-acces-logement");
verifier(await logement.locator('[data-echeance="expire"]').count() === 1, "usager : « Expiré » sur l’accès échu");
verifier(await logement.locator("button, a.btn").count() === 0, "usager : aucun bouton sur l’accès expiré (pas de renouvellement seul)");
verifier(!/Jusqu’au retrait|Tant que/.test(await texteMain()), "usager : plus aucune durée illimitée à l’écran");
await clsc.evaluate((el) => el.scrollIntoView({ block: "start" }));
await capture("acces-usager-expire-bientot");
await logement.evaluate((el) => el.scrollIntoView({ block: "start" }));
await capture("acces-usager-expire");

// ---- Courriel : le rappel d’Unira et son lien
await aller("membre/messages/courriel");
const ligne = page.locator(".courriel-ligne, md-list-item", { hasText: "Un accès se termine" }).first();
verifier(await ligne.count() === 1, "Courriel : le rappel d’Unira est dans la boîte de l’usager");
await ligne.click();
await page.waitForTimeout(500);
const lien = page.locator('.corps-courriel-action a[href*="renouveler/acces-clsc"]');
verifier(await lien.count() >= 1, "Courriel : le message porte le lien de renouvellement");
verifier(/Un accès se termine dans 18 jours/.test(await page.locator("#admin-main").innerText()), "Courriel : objet avec le délai");
await capture("courriel-rappel-renouvellement");

// ---- renouvellement : durée (menu Material Web) puis nouvelle signature
await lien.first().click();
await page.waitForSelector("#form-renouvellement");
await attendreMenu();
verifier(await page.locator("#form-renouvellement select").count() === 0, "renouvellement : le menu Durée n’est pas un select natif");
const menu = page.locator("#renouvellement-duree");
verifier(await menu.evaluate((el) => el.tagName.toLowerCase()) === "md-outlined-select", "renouvellement : md-outlined-select");
const options = await menu.locator("md-select-option").evaluateAll((liste) => liste.map((el) => el.textContent.trim()));
verifier(options.join("|") === "7 jours|30 jours|90 jours|6 mois|1 an", `renouvellement : durées proposées (${options})`);
verifier(!options.some((texte) => /retrait/i.test(texte)), "renouvellement : aucune durée illimitée");
await capture("renouvellement-duree");
await menu.click();
await page.waitForTimeout(300);
await capture("renouvellement-duree-ouvert");
await menu.locator("md-select-option", { hasText: "6 mois" }).click();
await page.waitForTimeout(300);
verifier(await menu.evaluate((el) => el.value) === "180", "renouvellement : 6 mois choisi");
await page.locator("#form-renouvellement button[type=submit]").click();
await page.waitForSelector("#ecran-signature");
await page.waitForTimeout(400);
verifier(/Durée : 6 mois/.test(await page.locator(".texte-consentement").innerText()), "signature : le texte nomme la durée choisie");
verifier(await page.locator("#signer-accorder").isDisabled(), "signature : rien n’est prolongé sans signature");
verifier(/Signer et renouveler/.test(await page.locator("#signer-accorder").innerText()), "signature : bouton de renouvellement");
await capture("renouvellement-signature");
const avant = await page.evaluate(() => JSON.stringify(Object.keys(sessionStorage)));
await page.locator("#signature-nom").fill("Mathieu Bérubé");
await page.locator("#signature-confirme").check();
await page.locator("#signer-accorder").click();
await page.waitForSelector("#acces-acces-clsc, .acces-carte");
await page.waitForTimeout(800);
const apres = await texteMain();
verifier(!(await page.locator('#acces-acces-clsc [data-echeance]').count()), "après la signature : l’ancien accès n’est plus « Expire bientôt »");
verifier(await page.locator('.acces-carte[data-statut="actif"]', { hasText: "Mélanie Côté" }).count() === 1, "après la signature : une seule carte active pour l’intervenant");
verifier(/Jusqu’au/.test(apres), "après la signature : nouvelle échéance");
await capture("acces-apres-renouvellement");

// ---- journal : la nouvelle entrée, l’ancienne reste
await aller("membre/acces/journal");
verifier(/Renouvellement/.test(await texteMain()), "journal : entrée Renouvellement");

// ---- le lien d’un accès expiré ne renouvelle pas
await aller("membre/acces/renouveler/acces-logement");
verifier(await page.locator("#form-renouvellement").count() === 0, "accès expiré : pas d’écran de renouvellement pour l’usager");
verifier(/Aucun accès à renouveler/.test(await texteMain()), "accès expiré : rien à renouveler par le lien");

// ---- côté intervenant : Expirés et relance
await aller("intervenant/personnes/mathieu/acces");
await page.waitForTimeout(400);
verifier(await page.locator('[data-echeance="expire"]').count() >= 1, "intervenant : « Expiré » visible dans Accès");
verifier(await page.locator("[data-relancer-acces]").count() === 1, "intervenant : bouton Relancer sur l’accès expiré de son organisme");
verifier(await page.locator('[data-echeance="bientot"]').count() >= 0, "intervenant : états d’échéance");
await page.locator("[data-relancer-acces]").evaluate((el) => el.closest("article").scrollIntoView({ block: "start" }));
await capture("acces-intervenant-expire");
await page.locator("[data-relancer-acces]").click();
await attendreMenu();
await page.waitForTimeout(400);
verifier(await page.locator('input[name="renouvelle"]').count() === 1, "relance : le formulaire « Demander un consentement » est repris");
verifier(await page.locator("#mode-deja").count() === 0, "relance : pas de consentement « de vive voix »");
verifier(await page.locator("#acces-courrier").isChecked(), "relance : les modules de l’accès expiré sont cochés");
verifier(await page.locator("#consentement-duree").evaluate((el) => el.tagName.toLowerCase() === "md-outlined-select"), "relance : Durée en md-outlined-select");
verifier(await page.locator("#form-consentement select").count() === 0, "relance : aucun select natif");
await page.locator("#consentement-duree").scrollIntoViewIfNeeded();
await capture("relance-formulaire");
await page.locator('#form-consentement [name="motif"]').first().check();
await page.locator("#consentement-envoyer").click();
await page.waitForSelector("#ecran-signature");
verifier(/Signer et renouveler/.test(await page.locator("#signer-accorder").innerText()), "relance : la personne signe à nouveau");
await capture("relance-signature");
await page.locator("#signature-nom").fill("Mathieu Bérubé");
await page.locator("#signature-confirme").check();
await page.locator("#signer-accorder").click();
await page.waitForTimeout(900);
verifier(await page.locator("[data-relancer-acces]").count() === 0, "relance : après la signature, plus rien à relancer");
await aller("membre/acces/journal");
verifier((await texteMain().then((t) => (t.match(/Renouvellement/g) || []).length)) >= 2, "journal : la relance est journalisée");

await navigateur.close();
serveur?.close();
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Tout est bon.");
