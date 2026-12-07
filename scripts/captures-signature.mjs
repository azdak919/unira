#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures du consentement signé. Nécessite Chrome et playwright-core.
   N’est pas lancé par `node --test`. */

import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";

import { chromium } from "playwright-core";
import scenario from "../data/scenario.json" with { type: "json" };
import {
  CLE_STOCKAGE,
  dateIsoLocale,
  envoyerFormulaireConsentement,
  personnesInitiales,
  signerConsentement,
} from "../js/store.js";

const PORT = 8771;
const ORIGINE = `http://127.0.0.1:${PORT}`;
const DOSSIER = "/opt/cursor/artifacts";
const AUJOURDHUI = dateIsoLocale();
const MOMENT = { date: AUJOURDHUI, heure: "14:30" };
const TRAIT = [
  { x: 0.1, y: 0.62 },
  { x: 0.28, y: 0.3 },
  { x: 0.46, y: 0.72 },
  { x: 0.64, y: 0.34 },
  { x: 0.84, y: 0.58 },
];

function etat(personnes) {
  return JSON.stringify({ version: 11, ancre: AUJOURDHUI, personnes });
}

function formulaireEnAttente() {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["courrier", "agenda"],
    duree: "30",
    motif: "Suivi administratif, Courrier",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, MOMENT);
  return { brut: etat(personnes), id: envoi.acces.id };
}

async function formulaireSigne() {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["courrier", "agenda"],
    duree: "retrait",
    motif: "Suivi administratif",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, MOMENT);
  const signe = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite",
    traits: [TRAIT],
  }, MOMENT);
  if (!signe.ok) throw new Error("La signature de démonstration a échoué.");
  return { brut: etat(personnes), id: signe.acces.id, empreinte: signe.empreinte };
}

const serveur = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], {
  cwd: new URL("..", import.meta.url).pathname,
  stdio: "ignore",
});

await new Promise((resoudre, rejeter) => {
  const debut = Date.now();
  const essai = async () => {
    try {
      const reponse = await fetch(`${ORIGINE}/`);
      if (reponse.ok) return resoudre();
    } catch { /* le serveur démarre */ }
    if (Date.now() - debut > 8000) return rejeter(new Error("Le serveur local ne répond pas."));
    setTimeout(essai, 150);
  };
  essai();
});

await mkdir(DOSSIER, { recursive: true });
const navigateur = await chromium.launch({
  executablePath: "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const debordements = [];

async function degager(page) {
  await page.addStyleTag({
    content: ".admin-header { position: static !important; } .quitter-rapidement { visibility: hidden !important; }",
  });
  await page.evaluate(() => document.activeElement?.blur());
}

async function mesurer(page, nom) {
  const mesure = await page.evaluate(() => ({
    html: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    corps: document.body.scrollWidth - document.documentElement.clientWidth,
  }));
  if (mesure.html > 1 || mesure.corps > 1) debordements.push({ nom, mesure });
  return mesure;
}

async function preparer(contexte, { theme, brut }) {
  await contexte.addInitScript((valeur) => {
    localStorage.setItem(valeur.cle, valeur.brut);
    localStorage.setItem("unira-theme", valeur.theme);
  }, { cle: CLE_STOCKAGE, brut, theme });
}

async function tracerSignature(page) {
  const canvas = page.locator("#canevas-signature");
  await canvas.scrollIntoViewIfNeeded();
  const cadre = await canvas.boundingBox();
  if (!cadre) throw new Error("Le canevas de signature est introuvable.");
  await page.mouse.move(cadre.x + cadre.width * 0.12, cadre.y + cadre.height * 0.62);
  await page.mouse.down();
  const points = [[0.3, 0.28], [0.48, 0.74], [0.66, 0.32], [0.86, 0.58]];
  for (const [x, y] of points) {
    await page.mouse.move(cadre.x + cadre.width * x, cadre.y + cadre.height * y, { steps: 8 });
  }
  await page.mouse.up();
  await page.waitForFunction(() => {
    const bouton = document.getElementById("signer-accorder");
    return bouton && !bouton.disabled;
  });
}

const attente = formulaireEnAttente();
const signe = await formulaireSigne();

const pageIntervenant = await navigateur.newPage({
  viewport: { width: 1280, height: 900 },
  colorScheme: "light",
});
await pageIntervenant.goto(`${ORIGINE}/#/intervenant/personnes/mathieu`, { waitUntil: "networkidle" });
await pageIntervenant.waitForSelector("#recueil-consentement");
await pageIntervenant.evaluate(() => document.fonts.ready);
await degager(pageIntervenant);
await mesurer(pageIntervenant, "intervenant-1280");
await pageIntervenant.locator("#recueil-consentement").screenshot({
  path: `${DOSSIER}/intervenant-consentement-options-1280-clair.png`,
});
await pageIntervenant.close();

for (const [theme, largeur, hauteur, fichier] of [
  ["clair", 1280, 900, "membre-signature-1280-clair.png"],
  ["clair", 375, 1800, "membre-signature-375-clair.png"],
  ["sombre", 1280, 900, "membre-signature-1280-sombre.png"],
]) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    colorScheme: theme === "sombre" ? "dark" : "light",
  });
  await preparer(contexte, { theme, brut: attente.brut });
  const page = await contexte.newPage();
  await page.goto(`${ORIGINE}/#/membre/acces/signer/${attente.id}`, { waitUntil: "networkidle" });
  await page.waitForSelector("#ecran-signature");
  await page.evaluate(() => document.fonts.ready);
  await tracerSignature(page);
  await degager(page);
  await mesurer(page, fichier);
  await page.locator("#ecran-signature").screenshot({ path: `${DOSSIER}/${fichier}` });
  await contexte.close();
}

const contexteSigne = await navigateur.newContext({
  viewport: { width: 1280, height: 900 },
  colorScheme: "light",
});
await preparer(contexteSigne, { theme: "clair", brut: signe.brut });
const pageSigne = await contexteSigne.newPage();
await pageSigne.goto(`${ORIGINE}/#/membre/acces`, { waitUntil: "networkidle" });
const carte = pageSigne.locator(`#acces-${signe.id}`);
await carte.waitFor();
await pageSigne.evaluate(() => document.fonts.ready);
await degager(pageSigne);
await mesurer(pageSigne, "consentement-signe");
const texteCarte = await carte.innerText();
if (!texteCarte.includes(signe.empreinte)) {
  throw new Error("L’empreinte n’apparaît pas sur l’accès signé.");
}
await carte.screenshot({ path: `${DOSSIER}/consentement-signe-acces-1280-clair.png` });

await carte.locator("[data-pdf-document]").click();
await pageSigne.waitForFunction(() => {
  const texte = document.getElementById("pdf-page")?.textContent || "";
  return /\d/.test(texte) || texte.includes("impossible");
});
const lecture = await pageSigne.locator("#pdf-page").innerText();
if (!/1\s*\/\s*1/.test(lecture)) {
  throw new Error(`Le PDF signé ne s’ouvre pas (${lecture}).`);
}

await navigateur.close();
serveur.kill();

if (debordements.length) {
  console.error(JSON.stringify(debordements, null, 2));
  process.exit(1);
}
console.log("captures ok");
