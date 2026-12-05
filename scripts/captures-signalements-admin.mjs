#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures de l’onglet Signalements (retrait, confirmation, rangée d’onglets).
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
      app: { version: "demo-2026.12", commit: "e82c8222ff70" },
      contexte: {
        heure: "2026-12-05T07:56:10.000Z",
        ecran: "Accueil",
        route: "/membre/accueil",
        navigateur: "Chrome 156",
        systeme: "Linux",
        taille_ecran: "1280×800",
        taille_fenetre: "1280×800",
        ratio_pixels: 1,
        theme: "clair",
        langue: "fr-CA",
        en_ligne: true,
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
  { theme: "clair", largeur: 1280, hauteur: 900, confirmation: false },
  { theme: "clair", largeur: 1280, hauteur: 900, confirmation: true },
  { theme: "sombre", largeur: 1280, hauteur: 900, confirmation: false },
  { theme: "sombre", largeur: 1280, hauteur: 900, confirmation: true },
  { theme: "clair", largeur: 390, hauteur: 844, confirmation: false },
  { theme: "clair", largeur: 390, hauteur: 844, confirmation: true },
  { theme: "sombre", largeur: 390, hauteur: 844, confirmation: false },
  { theme: "sombre", largeur: 390, hauteur: 844, confirmation: true },
];

function boite(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  return {
    x: Math.round(r.x),
    y: Math.round(r.y),
    w: Math.round(r.width),
    h: Math.round(r.height),
    visible: typeof el.checkVisibility === "function"
      ? el.checkVisibility({ checkOpacity: true })
      : r.width > 0 && r.height > 0 && style.display !== "none" && style.visibility !== "hidden" && !el.closest("details:not([open])"),
    fond: style.backgroundColor,
  };
}

const mesuresVues = [];
const erreurs = [];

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
    await page.locator(".confirmer-actions button.danger").first().waitFor();
  }
  const mesures = await page.evaluate((boiteSrc) => {
    // eslint-disable-next-line no-new-func
    const boite = eval(`(${boiteSrc})`);
    const onglets = [...document.querySelectorAll(".onglets-admin a")].map((a) => ({
      texte: a.textContent.trim(),
      actuel: a.getAttribute("aria-current") === "page",
      ...boite(a),
    }));
    const stats = [...document.querySelectorAll(".etat li")].map((li) => {
      const label = li.querySelector("span");
      const valeur = li.querySelector("strong");
      const ligneLabel = label?.getClientRects()[0];
      const ligneValeur = valeur?.getClientRects()[0];
      return {
        texte: (label?.textContent || "").trim(),
        valeur: (valeur?.textContent || "").trim(),
        lignesLabel: label?.getClientRects().length ?? 0,
        lignesValeur: valeur?.getClientRects().length ?? 0,
        baseLabel: ligneLabel ? Math.round(ligneLabel.bottom) : null,
        baseValeur: ligneValeur ? Math.round(ligneValeur.bottom) : null,
        ...boite(li),
      };
    });
    const nav = document.querySelector(".onglets-admin");
    const fiche = document.querySelector(".fiche");
    const titre = document.querySelector(".fiche-texte strong");
    const resume = document.querySelector(".confirmer summary");
    const confirmer = document.querySelector(".confirmer-actions button.danger");
    const annuler = document.querySelector(".confirmer [data-annuler]");
    const journalTitre = document.querySelector(".fiche-journal h3");
    const journalPre = document.querySelector(".fiche-journal pre");
    const description = document.querySelector(".fiche-texte p")?.textContent.trim() || "";
    const navBox = boite(nav);
    const actif = onglets.find((o) => o.actuel);
    const actifVisible = Boolean(actif && navBox && actif.x < navBox.x + navBox.w && actif.x + actif.w > navBox.x);
    return {
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      onglets,
      stats,
      fiche: boite(fiche),
      titre: boite(titre),
      resume: boite(resume),
      confirmer: boite(confirmer),
      annuler: boite(annuler),
      journalTitre: journalTitre?.textContent.trim() || "",
      journalTexte: journalPre?.textContent || "",
      journalPre: boite(journalPre),
      description,
      actifVisible,
      fondConfirmer: confirmer ? getComputedStyle(confirmer).backgroundColor : "",
      fondResume: resume ? getComputedStyle(resume).backgroundColor : "",
    };
  }, boite.toString());
  mesuresVues.push({ ...vue, mesures });

  const etiquette = `${vue.theme} ${vue.largeur}${vue.confirmation ? " confirmation" : ""}`;
  const m = mesures;
  if (m.scroll > m.client + 1) erreurs.push(`${etiquette} : débordement horizontal (${m.scroll} > ${m.client})`);

  const hauteursOnglets = [...new Set(m.onglets.map((o) => o.h))];
  const lignesOnglets = [...new Set(m.onglets.map((o) => o.y))];
  if (hauteursOnglets.length !== 1) erreurs.push(`${etiquette} : hauteurs d’onglets inégales ${hauteursOnglets}`);
  if (m.onglets.some((o) => o.h < 44)) erreurs.push(`${etiquette} : onglet plus bas que 44 px`);
  if (lignesOnglets.length !== 1) erreurs.push(`${etiquette} : onglets sur ${lignesOnglets.length} rangées`);
  if (vue.largeur === 390 && m.onglets.some((o) => o.h > 50)) {
    erreurs.push(`${etiquette} : un onglet semble passer sur deux lignes (${m.onglets.map((o) => o.h)})`);
  }
  if (vue.largeur === 390 && !m.actifVisible) erreurs.push(`${etiquette} : l’onglet actif n’est pas visible`);

  const lignesStats = [...new Set(m.stats.map((s) => s.y))];
  const hauteursStats = [...new Set(m.stats.map((s) => s.h))];
  if (vue.largeur === 390) {
    if (m.stats.length !== 3 || lignesStats.length !== 3) {
      erreurs.push(`${etiquette} : les statistiques doivent être empilées (${lignesStats.length} rangée(s))`);
    }
    if (hauteursStats.length !== 1) erreurs.push(`${etiquette} : hauteurs de stats inégales ${hauteursStats}`);
    if (m.stats.some((s) => s.w < m.client - 48)) {
      erreurs.push(`${etiquette} : une rangée de stats n’est pas pleine largeur (${m.stats.map((s) => s.w).join(", ")})`);
    }
    if (m.stats.some((s) => s.lignesLabel !== 1 || s.lignesValeur !== 1)) {
      erreurs.push(`${etiquette} : un libellé ou une valeur passe sur plusieurs lignes`);
    }
    if (m.stats.some((s) => s.baseLabel != null && s.baseValeur != null && Math.abs(s.baseLabel - s.baseValeur) > 1)) {
      erreurs.push(`${etiquette} : libellé et valeur ne partagent pas la même ligne de base`);
    }
  } else if (lignesStats.length !== 1) {
    erreurs.push(`${etiquette} : stats pas sur une rangée à ${vue.largeur}`);
  }

  if (vue.confirmation) {
    if (m.resume?.visible) erreurs.push(`${etiquette} : « Retirer » reste visible pendant la confirmation`);
    if (!m.confirmer?.visible) erreurs.push(`${etiquette} : « Confirmer le retrait » invisible`);
    if (!m.annuler?.visible) erreurs.push(`${etiquette} : « Annuler » invisible`);
    if (m.confirmer && (m.confirmer.h < 44 || m.confirmer.w < 44)) erreurs.push(`${etiquette} : confirmer trop petit`);
    if (m.annuler && (m.annuler.h < 44 || m.annuler.w < 44)) erreurs.push(`${etiquette} : Annuler trop petit`);
    const fond = m.fondConfirmer || "";
    const transparent = !fond || fond === "rgba(0, 0, 0, 0)" || fond === "transparent";
    if (transparent) erreurs.push(`${etiquette} : « Confirmer le retrait » n’est pas une action pleine (${fond})`);
  } else {
    if (!m.resume?.visible) erreurs.push(`${etiquette} : « Retirer » invisible au repos`);
    if (m.confirmer?.visible) erreurs.push(`${etiquette} : confirmation visible sans avoir cliqué`);
    if (m.resume && (m.resume.h < 44 || m.resume.w < 44)) erreurs.push(`${etiquette} : Retirer trop petit`);
    if (vue.largeur === 1280 && m.fiche && m.resume && m.titre) {
      const milieu = m.fiche.x + m.fiche.w / 2;
      if (m.resume.x + m.resume.w / 2 < milieu) {
        erreurs.push(`${etiquette} : l’action n’est pas à droite (x=${m.resume.x}, milieu=${Math.round(milieu)})`);
      }
      if (Math.abs(m.resume.y - m.titre.y) > 8) {
        erreurs.push(`${etiquette} : l’action n’est pas en haut du billet (titre y=${m.titre.y}, action y=${m.resume.y})`);
      }
      const droitFiche = m.fiche.x + m.fiche.w;
      const droitAction = m.resume.x + m.resume.w;
      if (droitFiche - droitAction > 24) {
        erreurs.push(`${etiquette} : l’action n’est pas alignée au bord droit (écart ${droitFiche - droitAction})`);
      }
    }
  }
  if (m.journalTitre !== "Journal technique") {
    erreurs.push(`${etiquette} : titre de journal attendu « Journal technique », reçu « ${m.journalTitre} »`);
  }
  if (!m.journalPre?.visible) erreurs.push(`${etiquette} : le bloc de journal n’est pas visible`);
  if (!m.journalTexte.includes("Entrées : aucune")) erreurs.push(`${etiquette} : « Entrées : aucune » manquant dans le bloc`);
  if (!m.journalTexte.includes("Application :")) erreurs.push(`${etiquette} : le contexte est absent du bloc`);
  if (/Aucune entrée/.test(m.journalTexte) || /Aucun journal joint/.test(m.journalTexte)) {
    erreurs.push(`${etiquette} : formulation contradictoire dans le journal`);
  }
  if (m.description !== "Exemple traité, à retirer après vérification.") {
    erreurs.push(`${etiquette} : le signalement de test n’est pas le même (« ${m.description} »)`);
  }

  const suffixe = vue.confirmation ? "-confirmation" : "";
  const nom = `signalements-${vue.theme}-${vue.largeur}${suffixe}.png`;
  await page.screenshot({ path: new URL(nom, DOSSIER).pathname, fullPage: true });
  await contexte.close();
}

await navigateur.close();
serveur.close();

const aGarder = new Set(vues.map((vue) => `signalements-${vue.theme}-${vue.largeur}${vue.confirmation ? "-confirmation" : ""}.png`));
// Les anciennes captures partielles portent déjà un de ces noms.

const journaux = [...new Set(mesuresVues.map((v) => v.mesures.journalTexte))];
const descriptions = [...new Set(mesuresVues.map((v) => v.mesures.description))];
if (journaux.length !== 1) erreurs.push(`Le journal n’est pas identique sur les ${mesuresVues.length} captures (${journaux.length} variantes).`);
if (descriptions.length !== 1) erreurs.push("Le texte du signalement n’est pas identique sur toutes les captures.");

if (erreurs.length) {
  console.error(JSON.stringify({ erreurs, apercu: mesuresVues.map((v) => ({
    theme: v.theme, largeur: v.largeur, confirmation: v.confirmation,
    onglets: v.mesures.onglets, stats: v.mesures.stats,
    resume: v.mesures.resume, confirmer: v.mesures.confirmer, annuler: v.mesures.annuler,
    journalTitre: v.mesures.journalTitre,
  })) }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify(mesuresVues.map((v) => ({
  theme: v.theme,
  largeur: v.largeur,
  confirmation: v.confirmation,
  onglets: v.mesures.onglets,
  stats: v.mesures.stats,
  resume: v.mesures.resume,
  confirmer: v.mesures.confirmer,
  annuler: v.mesures.annuler,
  fiche: v.mesures.fiche,
  titre: v.mesures.titre,
  journalTitre: v.mesures.journalTitre,
  journalTexte: v.mesures.journalTexte,
  description: v.mesures.description,
  statsBase: v.mesures.stats.map((s) => ({ texte: s.texte, h: s.h, w: s.w, y: s.y, base: [s.baseLabel, s.baseValeur], lignes: [s.lignesLabel, s.lignesValeur] })),
})), null, 2));
console.log("captures ok", [...aGarder].sort().join(" "));
