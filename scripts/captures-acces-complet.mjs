#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures d’« Accès complet ». Nécessite Chrome et playwright-core.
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

const PORT = 8773;
const ORIGINE = `http://127.0.0.1:${PORT}`;
const DOSSIER = "/opt/cursor/artifacts";
const AUJOURDHUI = dateIsoLocale();
const MOMENT = { date: AUJOURDHUI, heure: "14:30" };
const TRAIT = [
  { x: 0.12, y: 0.62 },
  { x: 0.34, y: 0.28 },
  { x: 0.58, y: 0.7 },
  { x: 0.86, y: 0.36 },
];

function etat(personnes) {
  return JSON.stringify({ version: 11, ancre: AUJOURDHUI, personnes });
}

function formulaireComplet() {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["complet"],
    duree: "retrait",
    motif: "Suivi administratif",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, MOMENT);
  if (!envoi.ok) throw new Error("Le formulaire de démonstration n’a pas été créé.");
  return { brut: etat(personnes), id: envoi.acces.id };
}

async function accesSigne() {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["complet"],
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
  return { brut: etat(personnes), id: signe.acces.id };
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
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const debordements = [];

async function degager(page) {
  await page.addStyleTag({
    content: ".quitter-rapidement { visibility: hidden !important; }",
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
    localStorage.setItem("unira-theme", valeur.theme);
    if (valeur.brut) localStorage.setItem(valeur.cle, valeur.brut);
  }, { cle: CLE_STOCKAGE, brut: brut || "", theme });
}

async function cocherComplet(page) {
  const cases = page.locator("[data-acces-complet]");
  const nombre = await cases.count();
  for (let indice = 0; indice < nombre; indice += 1) {
    const caseComplet = cases.nth(indice);
    if (!(await caseComplet.isChecked())) await caseComplet.check();
  }
  const etatCases = await page.evaluate(() => [...document.querySelectorAll("[data-acces-couverts]")].map((groupe) => ({
    complet: groupe.querySelector("[data-acces-complet]")?.checked === true,
    standards: [...groupe.querySelectorAll("[data-acces-standard]")].every((item) => item.checked),
    autre: groupe.querySelector("[data-choix-autre]")?.checked === true,
  })));
  if (!etatCases.length || etatCases.some((item) => !item.complet || !item.standards || item.autre)) {
    throw new Error(`Accès complet n’aligne pas les cases (${JSON.stringify(etatCases)}).`);
  }
}

async function verifierBascule(page) {
  const papiers = page.locator("#depot-acces-papiers");
  await papiers.uncheck();
  const apresRetrait = await page.evaluate(() => ({
    complet: document.querySelector("#depot-acces-complet")?.checked === true,
    papiers: document.querySelector("#depot-acces-papiers")?.checked === true,
    courrier: document.querySelector("#depot-acces-courrier")?.checked === true,
    autre: document.querySelector("#depot-acces-autre")?.checked === true,
  }));
  if (apresRetrait.complet || apresRetrait.papiers || !apresRetrait.courrier) {
    throw new Error(`Décocher un accès standard n’a pas retiré Accès complet (${JSON.stringify(apresRetrait)}).`);
  }
  await papiers.check();
  const apresRetour = await page.evaluate(() => document.querySelector("#depot-acces-complet")?.checked === true);
  if (!apresRetour) throw new Error("Recocher tous les accès standards n’a pas recoche Accès complet.");
  const complet = page.locator("#depot-acces-complet");
  await complet.uncheck();
  const vide = await page.evaluate(() => [...document.querySelectorAll("#form-depot-consentement [data-acces-standard]")].every((item) => !item.checked));
  if (!vide) throw new Error("Décocher Accès complet n’a pas retiré les accès standards.");
  await complet.check();
}

async function capture(page, selecteur, fichier) {
  const cible = page.locator(selecteur);
  await cible.waitFor();
  await cible.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await degager(page);
  await mesurer(page, fichier);
  await cible.screenshot({ path: `${DOSSIER}/${fichier}` });
}

const aSigner = formulaireComplet();
const signe = await accesSigne();

for (const theme of ["clair", "sombre"]) {
  for (const [largeur, hauteur, suffixe] of [[1280, 1100, "1280"], [375, 1400, "375"]]) {
    const contexte = await navigateur.newContext({
      viewport: { width: largeur, height: hauteur },
      colorScheme: theme === "sombre" ? "dark" : "light",
    });
    await preparer(contexte, { theme });
    const page = await contexte.newPage();
    await page.goto(`${ORIGINE}/#/intervenant/personnes/mathieu`, { waitUntil: "networkidle" });
    await page.waitForSelector("#form-depot-consentement");
    await page.waitForSelector("#form-demande-acces");
    await cocherComplet(page);
    if (theme === "clair" && largeur === 1280) await verifierBascule(page);
    await page.locator("#consentement-deja").check();
    if (largeur === 1280) {
      await capture(page, "#recueil-consentement", `acces-complet-formulaires-${suffixe}-${theme}.png`);
    } else {
      await capture(page, "#form-depot-consentement", `acces-complet-depot-${suffixe}-${theme}.png`);
    }
    await capture(page, "#form-demande-acces", `acces-complet-demande-${suffixe}-${theme}.png`);
    await contexte.close();
  }

  const contexteSignature = await navigateur.newContext({
    viewport: { width: 1280, height: 1100 },
    colorScheme: theme === "sombre" ? "dark" : "light",
  });
  await preparer(contexteSignature, { theme, brut: aSigner.brut });
  const pageSignature = await contexteSignature.newPage();
  await pageSignature.goto(`${ORIGINE}/#/membre/acces/signer/${aSigner.id}`, { waitUntil: "networkidle" });
  await pageSignature.waitForSelector("#ecran-signature");
  const texte = await pageSignature.locator(".texte-consentement").innerText();
  if (!texte.includes("Accès complet") || !texte.includes("rappels par messagerie texte")) {
    throw new Error(`Le formulaire à signer ne nomme pas l’accès complet (${texte}).`);
  }
  await capture(pageSignature, "#ecran-signature", `acces-complet-signer-1280-${theme}.png`);
  await contexteSignature.close();

  for (const [largeur, hauteur, suffixe] of [[1280, 1100, "1280"], [375, 1400, "375"]]) {
    const contexteCarte = await navigateur.newContext({
      viewport: { width: largeur, height: hauteur },
      colorScheme: theme === "sombre" ? "dark" : "light",
    });
    await preparer(contexteCarte, { theme, brut: signe.brut });
    const pageCarte = await contexteCarte.newPage();
    await pageCarte.goto(`${ORIGINE}/#/membre/acces`, { waitUntil: "networkidle" });
    const carte = pageCarte.locator(`#acces-${signe.id}`);
    await carte.waitFor();
    const lu = await carte.innerText();
    if (!lu.includes("Accès complet") || lu.includes("Courrier, Papiers, Agenda")) {
      throw new Error(`La carte membre ne montre pas l’accès complet clairement (${lu}).`);
    }
    await capture(pageCarte, `#acces-${signe.id}`, `acces-complet-membre-${suffixe}-${theme}.png`);
    if (largeur === 1280) {
      await pageCarte.goto(`${ORIGINE}/#/intervenant/personnes/mathieu`, { waitUntil: "networkidle" });
      const carteEquipe = pageCarte.locator(`#acces-${signe.id}`);
      await carteEquipe.waitFor();
      const luEquipe = await carteEquipe.innerText();
      if (!luEquipe.includes("Accès complet")) {
        throw new Error("La carte intervenant ne montre pas l’accès complet.");
      }
      await capture(pageCarte, `#acces-${signe.id}`, `acces-complet-intervenant-${suffixe}-${theme}.png`);
    }
    await contexteCarte.close();
  }
}

await navigateur.close();
serveur.kill();

if (debordements.length) {
  console.error(JSON.stringify(debordements, null, 2));
  process.exit(1);
}
console.log("captures acces complet ok");
