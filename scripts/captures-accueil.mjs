#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures de l’accueil membre. Nécessite Chrome et playwright-core.
   N’est pas lancé par `node --test`. */

import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const PORT = 8767;
const ORIGINE = `http://127.0.0.1:${PORT}`;
const DOSSIER = new URL("../artifacts/", import.meta.url);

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

const vues = [
  ["clair", 1280, 800],
  ["sombre", 1280, 800],
  ["clair", 375, 812],
  ["sombre", 375, 812],
  ["clair", 1440, 900],
  ["sombre", 1440, 900],
];

const debordements = [];

for (const [theme, largeur, hauteur] of vues) {
  const page = await navigateur.newPage({ viewport: { width: largeur, height: hauteur }, colorScheme: theme === "sombre" ? "dark" : "light" });
  await page.addInitScript((valeur) => {
    localStorage.setItem("unira-theme", valeur);
  }, theme);
  await page.goto(`${ORIGINE}/#/membre/accueil`, { waitUntil: "networkidle" });
  await page.waitForSelector("#calendrier-apercu");
  await page.evaluate(() => document.fonts.ready);
  const mesure = await page.evaluate(() => ({
    html: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    corps: document.body.scrollWidth - document.documentElement.clientWidth,
    calendrier: document.getElementById("calendrier-apercu").scrollWidth - document.getElementById("calendrier-apercu").clientWidth,
    ruban: document.querySelector(".calendrier-ruban").scrollWidth - document.querySelector(".calendrier-ruban").clientWidth,
  }));
  if (mesure.html > 1 || mesure.corps > 1 || mesure.calendrier > 1 || mesure.ruban > 1) {
    debordements.push({ theme, largeur, mesure });
  }
  const fichier = new URL(`accueil-calendrier-${theme}-${largeur}.png`, DOSSIER);
  await page.screenshot({ path: fichier.pathname, fullPage: true });
  await page.close();
}

await navigateur.close();
serveur.kill();
if (debordements.length) {
  console.error(JSON.stringify(debordements, null, 2));
  process.exit(1);
}
console.log("captures ok");
