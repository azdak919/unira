#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures de l’onglet Signalements (retrait et rangée d’onglets).
   Nécessite Chrome et playwright-core. N’est pas lancé par `node --test`. */

import http from "node:http";
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

import { htmlEspaceAdmin } from "../functions/lib/admin-page.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const DOSSIER = new URL("../artifacts/admin/", import.meta.url);
const PORT = 8767;
const ORIGINE = `http://127.0.0.1:${PORT}`;
const TYPES = {
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

const creeLe = Date.UTC(2026, 11, 5, 7, 56, 10);
const signalements = [
  {
    id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    cree_le: creeLe,
    genre: "bogue",
    ecran: "Accueil",
    famille: "",
    types: "Affichage",
    precision: "",
    description: "Exemple traité, à retirer après vérification.",
    a_capture: false,
    journal: {
      contexte: {
        application: "demo-2026.12",
        heure: "5 décembre 2026 à 2 h 56 min 10 s (heure de Montréal)",
        ecran: "Accueil",
        route: "/membre/accueil",
      },
      entrees: [],
    },
    fournisseur: "",
    reference: "",
  },
];

const pageHtml = htmlEspaceAdmin({
  session: { csrf: "jeton-de-capture" },
  onglet: "signalements",
  signalements,
  mode: "memoire",
  comptes: [],
  liens: [],
  journal: [],
});

const serveur = http.createServer((requete, reponse) => {
  const url = new URL(requete.url, ORIGINE);
  if (url.pathname === "/" || url.pathname === "/admin" || url.pathname.startsWith("/admin")) {
    reponse.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    reponse.end(pageHtml);
    return;
  }
  const relatif = url.pathname.replace(/^\/+/, "");
  if (relatif.includes("..")) {
    reponse.writeHead(404);
    reponse.end();
    return;
  }
  try {
    const fichier = readFileSync(join(RACINE, relatif));
    reponse.writeHead(200, { "content-type": TYPES[extname(relatif)] || "application/octet-stream" });
    reponse.end(fichier);
  } catch {
    reponse.writeHead(404);
    reponse.end();
  }
});

await new Promise((resoudre) => serveur.listen(PORT, "127.0.0.1", resoudre));
await mkdir(DOSSIER, { recursive: true });

const navigateur = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const vues = [
  { theme: "clair", largeur: 1280, hauteur: 900, confirmation: true },
  { theme: "sombre", largeur: 390, hauteur: 844, confirmation: true },
];

const mesuresVues = [];
for (const vue of vues) {
  const contexte = await navigateur.newContext({
    viewport: { width: vue.largeur, height: vue.hauteur },
    colorScheme: vue.theme === "sombre" ? "dark" : "light",
    deviceScaleFactor: 2,
    locale: "fr-CA",
  });
  await contexte.addInitScript((choix) => {
    localStorage.setItem("unira-theme", choix);
    document.documentElement.classList.toggle("dark", choix === "sombre");
    document.documentElement.classList.toggle("clair", choix === "clair");
  }, vue.theme);
  const page = await contexte.newPage();
  await page.goto(`${ORIGINE}/admin?onglet=signalements`, { waitUntil: "networkidle" });
  if (vue.confirmation) {
    await page.locator(".confirmer summary").first().click();
    await page.locator(".confirmer button.danger").first().waitFor();
  }
  const mesures = await page.evaluate(() => {
    const onglets = [...document.querySelectorAll(".onglets-admin a")].map((a) => {
      const r = a.getBoundingClientRect();
      return { texte: a.textContent.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const resume = document.querySelector(".confirmer summary");
    const bouton = document.querySelector(".confirmer button.danger");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      lignesOnglets: [...new Set(onglets.map((o) => o.y))],
      onglets,
      summary: box(resume),
      bouton: box(bouton),
    };
  });
  mesuresVues.push({ ...vue, mesures });
  const nom = `signalements-${vue.theme}-${vue.largeur}.png`;
  await page.screenshot({ path: new URL(nom, DOSSIER).pathname, fullPage: true });
  await contexte.close();
}

await navigateur.close();
serveur.close();
console.log(JSON.stringify(mesuresVues, null, 2));
const large = mesuresVues.find((v) => v.largeur === 1280);
const etroit = mesuresVues.find((v) => v.largeur === 390);
if (large.mesures.lignesOnglets.length !== 1) {
  console.error("À 1280, les onglets ne tiennent pas sur une seule rangée.");
  process.exit(1);
}
if (etroit.mesures.lignesOnglets.length !== 2) {
  console.error("À 390, on attendait deux rangées d’onglets (3 + 2).");
  process.exit(1);
}
const parLigne = etroit.mesures.lignesOnglets.map((y) => etroit.mesures.onglets.filter((o) => o.y === y).length);
if (parLigne[0] !== 3 || parLigne[1] !== 2) {
  console.error("Répartition inattendue à 390 :", parLigne);
  process.exit(1);
}
for (const vue of mesuresVues) {
  if (vue.mesures.summary.h < 44 || vue.mesures.summary.w < 44 || vue.mesures.bouton.h < 44 || vue.mesures.bouton.w < 44) {
    console.error("Cible tactile trop petite", vue.largeur, vue.mesures);
    process.exit(1);
  }
  if (vue.mesures.scroll > vue.mesures.client + 1) {
    console.error("Débordement horizontal", vue.largeur, vue.mesures);
    process.exit(1);
  }
}
console.log("captures ok");
