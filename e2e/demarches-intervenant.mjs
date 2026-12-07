#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Démarches d’un usager, vue intervenant : cocher, ajouter, renommer, déplacer et retirer une étape, changer
   l’échéance et l’état, ajouter et retirer une démarche ; puis la vue de l’usager, qui coche et décoche seulement
   ses étapes (journal « Étape cochée » / « Étape décochée », trace « Modifié par »). Grille en maçonnerie,
   sans trou. Accès fermé : aucun contrôle de modification. Date d’échéance affichée en français.
   Nécessite playwright (ou playwright-core). N’est pas lancé par `node --test`.
   Usage : node e2e/demarches-intervenant.mjs
           CAPTURES=/chemin node e2e/demarches-intervenant.mjs   (enregistre aussi les captures)
           ORIGINE=https://unira.le-radar.ca node e2e/demarches-intervenant.mjs   (contre un site déployé) */

import { createServer } from "node:http";
import { servirScenarioEquipe } from "./scenario-equipe.mjs";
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

const capture = async (page, nom, plein = false) => {
  if (!CAPTURES) return;
  await page.waitForFunction(() => !document.getElementById("toast")?.textContent?.trim() || !document.getElementById("toast")?.getClientRects().length, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: plein });
};
const debordement = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const texte = (page) => page.locator("#admin-main").innerText();
const attendre = (page) => page.waitForTimeout(450);

async function ouvrir(largeur, theme, hash) {
  const contexte = await navigateur.newContext({ locale: "fr-CA", timezoneId: "America/Toronto", viewport: { width: largeur, height: largeur < 600 ? 900 : 800 }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  await servirScenarioEquipe(contexte);
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur === "dark" ? "sombre" : "clair"), theme);
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(600);
  return { contexte, page };
}

const aller = async (page, hash) => {
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(450);
};

const sansTrou = async (page) => page.locator(".demarches-grille").evaluate((grille) => {
  const cartes = [...grille.querySelectorAll(".demarche-carte")].map((carte) => carte.getBoundingClientRect());
  if (cartes.length < 3) return { ok: true, raison: "peu de cartes" };
  const premier = Math.min(...cartes.map((c) => c.y));
  const rangee = cartes.filter((c) => Math.abs(c.y - premier) < 8);
  const autres = cartes.filter((c) => !rangee.includes(c));
  if (rangee.length < 2 || !autres.length) return { ok: true, raison: "une colonne ou une rangée" };
  const maxBas = Math.max(...rangee.map((c) => c.bottom));
  const minHaut = Math.min(...autres.map((c) => c.y));
  return { ok: minHaut < maxBas - 24, minHaut, maxBas };
});

const ordreLecture = async (page) => page.locator(".demarches-grille .demarche-carte").evaluateAll((liste) => {
  const premieres = liste.map((carte) => {
    const r = carte.getBoundingClientRect();
    return { id: carte.getAttribute("data-demarche-carte"), x: r.x, y: r.y };
  });
  const haut = Math.min(...premieres.map((c) => c.y));
  const rangee = premieres.filter((c) => Math.abs(c.y - haut) < 8).sort((a, b) => a.x - b.x);
  const idsDom = premieres.map((c) => c.id);
  return { ok: rangee.every((c, i) => c.id === idsDom[i]), rangee: rangee.map((c) => c.id), dom: idsDom };
});

if (CAPTURES) {
  for (const [largeur, theme] of [[1280, "light"], [1440, "light"], [412, "light"], [1280, "dark"], [412, "dark"]]) {
    const etiquette = `${largeur}-${theme === "dark" ? "sombre" : "clair"}`;
    const { contexte, page } = await ouvrir(largeur, theme, "membre/demarches");
    await capture(page, `usager-demarches-maconnerie-${etiquette}`, true);
    await contexte.close();
  }
}

for (const [largeur, theme] of [[1280, "light"], [1280, "dark"], [412, "light"], [412, "dark"]]) {
  const etiquette = `${largeur}-${theme === "dark" ? "sombre" : "clair"}`;
  const desktop = largeur >= 1000;
  const { contexte, page } = await ouvrir(largeur, theme, "intervenant/personnes/mathieu/demarches");
  const ramq = page.locator('[data-demarche-carte="dem-ramq"]');

  // ---- lecture : grille pleine largeur, privé intact, aucune édition ouverte
  const cartes = await page.locator(".demarche-carte").evaluateAll((liste) => liste.map((carte) => { const r = carte.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width) }; }));
  verifier(cartes.length === 4, `${etiquette} lecture : quatre démarches`);
  const colonnes = new Set(cartes.map((carte) => carte.x)).size;
  verifier(desktop ? colonnes >= 2 : colonnes === 1, `${etiquette} lecture : ${colonnes} colonne(s) de cartes`);
  const zone = await page.locator(".demarches-grille").evaluate((grille) => { const r = grille.getBoundingClientRect(); const barre = grille.parentElement.querySelector(".demarches-barre").getBoundingClientRect(); return r.width / barre.width; });
  verifier(zone > 0.97, `${etiquette} lecture : la grille occupe toute la largeur (${zone.toFixed(2)})`);
  verifier(!(await debordement(page)), `${etiquette} lecture : pas de débordement`);
  verifier(/reste privée chez Mathieu/.test(await ramq.innerText()), `${etiquette} lecture : la mention de confidentialité est un texte`);
  verifier(await ramq.locator("textarea, input[type=date], select").count() === 0, `${etiquette} lecture : aucun champ ouvert`);
  await capture(page, `intervenant-lecture-${etiquette}`);

  // ---- cocher et décocher
  await page.locator("#case-et-ramq-2").click();
  await attendre(page);
  verifier(await page.locator("#case-et-ramq-2").evaluate((c) => c.checked), `${etiquette} cocher : l’étape est cochée`);
  verifier(/2 étapes sur 4/.test(await ramq.innerText()), `${etiquette} cocher : l’avancement suit`);
  verifier(/Modifié par Samira Nguyen, à la Maison des Berges,/.test(await ramq.innerText()), `${etiquette} cocher : trace « Modifié par »`);
  await page.locator("#case-et-ramq-2").click();
  await attendre(page);
  verifier(!(await page.locator("#case-et-ramq-2").evaluate((c) => c.checked)), `${etiquette} décocher : l’étape est décochée`);

  // ---- mode modification
  await page.locator("#modifier-dem-ramq").click();
  await attendre(page);
  verifier(await ramq.getAttribute("data-edition") === "oui", `${etiquette} modification : la carte passe en édition`);
  verifier(await ramq.locator("textarea[data-etape-renommer]").count() === 4, `${etiquette} modification : un champ par étape`);
  verifier(/reste privée chez Mathieu/.test(await ramq.innerText()) && await ramq.locator("textarea:has-text('reste privée'), input[value*='reste privée']").count() === 0, `${etiquette} modification : la mention privée reste un texte non modifiable`);
  verifier(!(await debordement(page)), `${etiquette} modification : pas de débordement`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, `intervenant-modification-${etiquette}`);

  await page.selectOption("#demarche-statut-dem-ramq", "en-attente");
  await attendre(page);
  verifier(await page.locator("#demarche-statut-dem-ramq").inputValue() === "en-attente", `${etiquette} état : « En attente d’un organisme »`);
  await page.fill("#demarche-echeance-dem-ramq", "2027-02-01");
  await page.locator("#demarche-echeance-dem-ramq").blur();
  await attendre(page);
  verifier(await page.locator("#demarche-echeance-dem-ramq").inputValue() === "2027-02-01", `${etiquette} échéance : 2027-02-01`);
  verifier(await page.locator("#demarche-echeance-dem-ramq").getAttribute("lang") === "fr-CA", `${etiquette} échéance : lang fr-CA`);
  verifier(/1er février 2027/.test(await page.locator("#demarche-echeance-dem-ramq-lisible").innerText()), `${etiquette} échéance : date lisible en français`);

  const nom = page.locator("#etape-nom-et-ramq-3");
  await nom.fill("Ranger la carte au coffre-fort de Mathieu");
  await nom.press("Enter");
  await attendre(page);
  verifier(await page.locator("#etape-nom-et-ramq-3").inputValue() === "Ranger la carte au coffre-fort de Mathieu", `${etiquette} renommer : l’étape est renommée`);

  await page.locator("#monter-et-ramq-3").click();
  await attendre(page);
  const ordre = await ramq.locator("textarea[data-etape-renommer]").evaluateAll((l) => l.map((x) => x.dataset.etapeRenommer));
  verifier(ordre.join() === "et-ramq-1,et-ramq-3,et-ramq-2,et-ramq-4", `${etiquette} réordonner : ${ordre}`);
  verifier(await page.locator("#monter-et-ramq-1").evaluate((b) => b.hasAttribute("disabled") || b.disabled === true), `${etiquette} réordonner : la première étape ne monte pas`);

  await page.fill("#etape-nouvelle-dem-ramq", "Appeler le point de service");
  await page.locator('[data-demarche="dem-ramq"][data-action="etape-ajout"] button[type=submit]').click();
  await attendre(page);
  verifier(await ramq.locator("textarea[data-etape-renommer]").count() === 5, `${etiquette} ajouter : cinq étapes`);
  verifier(await page.locator("#etape-nouvelle-dem-ramq").inputValue() === "", `${etiquette} ajouter : le champ est vidé`);

  const dernier = (await ramq.locator("textarea[data-etape-renommer]").evaluateAll((l) => l.map((x) => x.dataset.etapeRenommer))).at(-1);
  await page.locator(`#supprimer-${dernier}`).click();
  await attendre(page);
  verifier(await ramq.locator("textarea[data-etape-renommer]").count() === 4, `${etiquette} retirer l’étape : quatre étapes`);

  // ---- ajouter une démarche
  await page.locator('[data-demarche-terminer="dem-ramq"]').click();
  await attendre(page);
  await page.locator("#ouvrir-ajout-demarche").click();
  await page.fill("#demarche-titre", "Permis de conduire");
  await page.fill("#demarche-organisme", "SAAQ");
  await page.fill("#demarche-echeance", "2027-03-01");
  await page.locator("#ajout-demarche button[type=submit]").click();
  await attendre(page);
  verifier(await page.locator(".demarche-carte").count() === 5, `${etiquette} ajouter une démarche : cinq cartes`);
  verifier((await texte(page)).includes("Permis de conduire"), `${etiquette} ajouter une démarche : la carte apparaît`);

  // ---- retirer une démarche : confirmation d’abord
  const permis = page.locator(".demarche-carte", { hasText: "Permis de conduire" });
  const idPermis = await permis.getAttribute("data-demarche-carte");
  await page.locator(`#modifier-${idPermis}`).click();
  await attendre(page);
  await page.locator(`[data-demarche-retirer="${idPermis}"]`).click();
  await attendre(page);
  verifier(await page.locator(".demarche-carte").count() === 5, `${etiquette} retirer la démarche : rien n’est retiré avant la confirmation`);
  await page.locator(`[data-demarche-retirer-annuler="${idPermis}"]`).click();
  await attendre(page);
  await page.locator(`[data-demarche-retirer="${idPermis}"]`).click();
  await attendre(page);
  await page.locator(`[data-demarche-retirer-confirmer="${idPermis}"]`).click();
  await attendre(page);
  verifier(await page.locator(".demarche-carte").count() === 4, `${etiquette} retirer la démarche : quatre cartes`);

  // ---- vue de l’usager : il coche ses étapes, le reste reste en lecture
  await aller(page, "membre/demarches");
  const usager = page.locator('[data-demarche-carte="dem-ramq"]');
  const vue = await usager.innerText();
  verifier(/Modifié par Samira Nguyen, à la Maison des Berges,/.test(vue), `${etiquette} usager : « Modifié par Samira Nguyen, à la Maison des Berges »`);
  verifier(/En attente d’un organisme/.test(vue) && /Échéance le lun\. 1(er)? févr\. 2027/.test(vue), `${etiquette} usager : état et échéance modifiés`);
  verifier(/Ranger la carte au coffre-fort de Mathieu/.test(vue), `${etiquette} usager : l’étape renommée`);
  verifier(await usager.locator("md-checkbox").count() > 0, `${etiquette} usager : les étapes sont cochables`);
  verifier(await usager.locator("textarea, select, button, md-icon-button, input[type=date]").count() === 0, `${etiquette} usager : pas d’ajout, de renommage, d’état ni d’échéance`);
  verifier(!/reste privée/.test(vue), `${etiquette} usager : rien de l’intervenant en plus`);
  verifier(!(await debordement(page)), `${etiquette} usager : pas de débordement`);
  const menu = await page.locator("#navigation a, nav a").allInnerTexts();
  verifier(desktop ? menu.some((t) => /Démarches/.test(t)) : true, `${etiquette} usager : Démarches au menu`);
  const packing = await sansTrou(page);
  verifier(packing.ok, `${etiquette} usager : les cartes s’emboîtent sans trou (${JSON.stringify(packing)})`);
  const lecture = await ordreLecture(page);
  verifier(lecture.ok, `${etiquette} usager : l’ordre de lecture va de gauche à droite (${lecture.rangee} / ${lecture.dom})`);

  await page.locator("#case-et-ramq-4").click();
  await attendre(page);
  verifier(await page.locator("#case-et-ramq-4").evaluate((c) => c.checked), `${etiquette} usager : l’étape est cochée`);
  verifier(/Modifié par Mathieu Bérubé,/.test(await usager.innerText()), `${etiquette} usager : trace « Modifié par Mathieu Bérubé »`);
  verifier(!/Modifié par Mathieu Bérubé, à /.test(await usager.innerText()), `${etiquette} usager : pas d’organisme inventé sur la trace`);
  await capture(page, `usager-demarches-${etiquette}`);

  // ---- journal de l’usager
  await usager.locator('a[data-journal-module="demarches"]').click();
  await page.waitForSelector(".journal-liste");
  await attendre(page);
  const journal = await page.locator(".journal-liste").innerText();
  verifier(/Samira Nguyen/.test(journal) && /Modification/.test(journal), `${etiquette} journal : Samira Nguyen, Modification`);
  verifier(/Étape cochée : Se présenter au point de service/.test(journal), `${etiquette} journal : étape cochée par l’équipe`);
  verifier(/Mathieu Bérubé/.test(journal) && /Étape cochée : Déposer la nouvelle carte au casier/.test(journal), `${etiquette} journal : étape cochée par Mathieu`);
  verifier(/Étape renommée/.test(journal) && /Échéance changée/.test(journal) && /État changé/.test(journal), `${etiquette} journal : renommée, échéance, état`);
  verifier(/Démarche ajoutée/.test(journal) && /Démarche retirée/.test(journal), `${etiquette} journal : démarche ajoutée et retirée`);
  verifier(!(await page.locator(".alerte-journal").count()), `${etiquette} journal : chaîne intacte`);
  verifier(!(await debordement(page)), `${etiquette} journal : pas de débordement`);
  await capture(page, `usager-journal-demarches-${etiquette}`);

  await aller(page, "intervenant/personnes/mathieu/demarches");
  const carteEquipe = page.locator('[data-demarche-carte="dem-ramq"]');
  verifier(/Modifié par Mathieu Bérubé,/.test(await carteEquipe.innerText()), `${etiquette} intervenant : voit la trace de Mathieu`);
  verifier(await page.locator("#case-et-ramq-4").evaluate((c) => c.checked), `${etiquette} intervenant : l’étape cochée par l’usager l’est encore`);

  // ---- accès fermé : un usager qui n’a rien partagé n’offre aucune commande
  await aller(page, "intervenant/personnes/alexis/demarches");
  verifier(await page.locator("[data-demarche-modifier], #ouvrir-ajout-demarche, [data-etape]").count() === 0, `${etiquette} accès fermé : aucune commande de modification`);
  await capture(page, `intervenant-acces-ferme-${etiquette}`);
  await contexte.close();
}

await navigateur.close();
serveur?.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est conforme.");
process.exit(echecs ? 1 : 0);
