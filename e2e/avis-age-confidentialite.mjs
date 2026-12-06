#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Avis à la collecte (art. 8), confirmation d’âge et pages publiques de confidentialité et de conditions
   dans un vrai navigateur : clair et sombre, 412 et 1280 px, cibles d’au moins 44 px, sans doublon ni débordement.
   Nécessite playwright. N’est pas lancé par `node --test`.
   Usage : node e2e/avis-age-confidentialite.mjs [dossier-de-captures] */

import http from "node:http";
import { existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { readFile, readFile as lire, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import { onRequest } from "../functions/_middleware.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const CAPTURES = process.argv[2] || "";
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json",
};
const env = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-parcours",
  ALTCHA_SECRET: "secret-altcha-pour-les-parcours",
  PASSWORD_PEPPER: "poivre-de-parcours",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};
const MOT = "phrase-de-parcours-solide";
const NOUVEAU = "nouvelle-phrase-de-parcours-solide";

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const PORT = 19000 + Math.floor(Math.random() * 900);
const ORIGINE = `http://127.0.0.1:${PORT}`;

const serveur = http.createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url, ORIGINE);
    const morceaux = [];
    for await (const m of requete) morceaux.push(m);
    const corps = Buffer.concat(morceaux);
    const headers = new Headers();
    for (const [cle, valeur] of Object.entries(requete.headers)) if (valeur != null) headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
    if (!headers.has("origin")) headers.set("origin", ORIGINE);
    const request = new Request(url, { method: requete.method, headers, body: corps.length && !["GET", "HEAD"].includes(requete.method) ? corps : undefined });
    const next = async () => {
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const cible = normalize(join(RACINE, rel));
      if (!cible.startsWith(normalize(RACINE))) return new Response("interdit", { status: 403 });
      const contenu = await readFile(cible).catch(() => null);
      if (!contenu) return new Response("introuvable", { status: 404 });
      return new Response(contenu, { headers: { "content-type": TYPES[extname(cible)] || "application/octet-stream" } });
    };
    const resultat = await onRequest({ request, env, next });
    const sortants = {};
    resultat.headers.forEach((v, k) => { if (k !== "set-cookie") sortants[k] = v; });
    const cookies = resultat.headers.getSetCookie?.() ?? [];
    if (cookies.length) sortants["set-cookie"] = cookies;
    reponse.writeHead(resultat.status, sortants);
    reponse.end(Buffer.from(await resultat.arrayBuffer()));
  } catch (erreur) {
    reponse.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    reponse.end(String(erreur?.stack || erreur));
  }
});
await new Promise((ok) => serveur.listen(PORT, "127.0.0.1", ok));

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch(chrome ? { executablePath: chrome, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : { args: ["--no-sandbox", "--disable-dev-shm-usage"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function contexte(largeur, sombre = false) {
  return navigateur.newContext({
    viewport: { width: largeur, height: 915 },
    isMobile: largeur < 500,
    hasTouch: largeur < 500,
    locale: "fr-CA",
    colorScheme: sombre ? "dark" : "light",
    deviceScaleFactor: 2,
    permissions: ["clipboard-read", "clipboard-write"],
  });
}

async function capture(page, nom) {
  if (!CAPTURES) return;
  await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: true });
}

/* Assistant de demande : l’étape visible, la progression, les boutons. */
async function etatAssistant(page) {
  return page.evaluate(() => {
    const form = document.querySelector("#formulaire-demande");
    const visibles = [...form.querySelectorAll(".etape")].filter((e) => !e.hidden && e.offsetParent !== null).map((e) => e.dataset.etape);
    const barre = form.querySelector(".progression");
    const vu = (sel) => { const b = form.querySelector(sel); return Boolean(b && !b.hidden && b.offsetParent !== null); };
    return { visibles, texte: barre.getAttribute("aria-valuetext"), precedent: vu("[data-precedent]"), suivant: vu("[data-suivant]"), envoyer: vu("[data-envoyer]"), retour: form.querySelector("[data-retour]").textContent };
  });
}

async function suivant(page) {
  await page.click("#formulaire-demande [data-suivant]");
  await attendre(120);
}


const VARIANTES = [[412, false, "412-clair"], [412, true, "412-sombre"], [1280, false, "1280-clair"], [1280, true, "1280-sombre"]];

const cibles = (page, selecteur) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect();
  return { texte: (e.textContent || "").trim().slice(0, 40), h: Math.round(r.height) };
}), selecteur);

async function sansDebordement(page, largeur, nom, ou) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  verifier(w <= largeur, `${nom} : ${ou} sans défilement horizontal (${w} px)`);
}

async function parcoursDemande(largeur, sombre, nom) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.click("#onglet-demande");
  // Avis : un seul, replié, résumé d’au moins 44 px, fins/moyens/droits/contact/politique dedans.
  const avis = page.locator("#panneau-demande details.avis-collecte");
  verifier(await avis.count() === 1, `${nom} : un seul avis à la collecte`);
  verifier(await avis.evaluate((e) => !e.open), `${nom} : l’avis est replié`);
  const resume = await avis.locator("summary").boundingBox();
  verifier(resume && resume.height >= 44, `${nom} : le résumé de l’avis fait au moins 44 px (${Math.round(resume?.height || 0)})`);
  await sansDebordement(page, largeur, nom, "étape 1");
  await capture(page, `${nom}-avis-replie`);
  await avis.locator("summary").click();
  await attendre(150);
  const texte = await avis.innerText();
  for (const mot of ["Fins", "Moyens", "Hébergement", "Vos droits", "charles@tison.pro"]) verifier(texte.includes(mot), `${nom} : l’avis dit « ${mot} »`);
  const liens = await cibles(page, "#panneau-demande details.avis-collecte a");
  verifier(liens.length === 2 && liens.every((l) => l.h >= 44), `${nom} : liens de l’avis d’au moins 44 px (${liens.map((l) => `${l.texte}=${l.h}`).join(" ; ")})`);
  const dedoublonnes = await page.evaluate(() => { const t = [...document.querySelectorAll("#panneau-demande details.avis-collecte li")].map((e) => e.textContent.trim()); return t.length === new Set(t).size; });
  verifier(dedoublonnes, `${nom} : aucune ligne en double dans l’avis`);
  await sansDebordement(page, largeur, nom, "avis ouvert");
  await capture(page, `${nom}-avis-ouvert`);
  await avis.locator("summary").click();
  // Usager : la date de naissance (pas de case d’âge en double).
  await page.fill("#prenom-demande", "Louise");
  await page.fill("#nom-famille-demande", "Martin");
  await suivant(page);
  await page.check("#panneau-demande input[name=role][value=membre]");
  await suivant(page);
  verifier((await etatAssistant(page)).visibles.join() === "naissance", `${nom} : usager, la date de naissance seule`);
  verifier(await page.locator("#age14-demande").evaluate((e) => !e.getClientRects().length), `${nom} : usager, pas de case d’âge en plus`);
  await page.fill("#naissance-jour", "15");
  await page.selectOption("#naissance-mois", "6");
  await page.fill("#naissance-annee", String(new Date().getFullYear() - 10));
  await suivant(page);
  verifier(/14 ans/.test((await etatAssistant(page)).retour), `${nom} : usager de moins de 14 ans refusé`);
  await capture(page, `${nom}-usager-moins-de-14`);
  // Intervenant : la case d’âge, refus sans elle.
  await ctx.close();

  const ctx2 = await contexte(largeur, sombre);
  const p2 = await ctx2.newPage();
  await p2.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await p2.click("#onglet-demande");
  await p2.fill("#prenom-demande", "Samir");
  await p2.fill("#nom-famille-demande", "Benali");
  await suivant(p2);
  await p2.check("#panneau-demande input[name=role][value=intervenant]");
  await suivant(p2);
  verifier((await etatAssistant(p2)).visibles.join() === "age", `${nom} : intervenant, étape d’âge`);
  const titres = await p2.locator("#panneau-demande [data-etape=age] h2").count();
  verifier(titres === 1, `${nom} : un seul titre sur l’étape d’âge`);
  const etiquette = await p2.locator("#panneau-demande [data-etape=age] label").boundingBox();
  verifier(etiquette && etiquette.height >= 44, `${nom} : la case d’âge a une cible d’au moins 44 px (${Math.round(etiquette?.height || 0)})`);
  await suivant(p2);
  verifier(/14 ans/.test((await etatAssistant(p2)).retour), `${nom} : sans la case, l’étape d’âge reste`);
  await sansDebordement(p2, largeur, nom, "étape d’âge");
  await capture(p2, `${nom}-age-refus`);
  await p2.check("#age14-demande");
  await capture(p2, `${nom}-age-coche`);
  await suivant(p2);
  verifier((await etatAssistant(p2)).visibles.join() === "identifiant", `${nom} : la case cochée, on passe au courriel`);
  // Pied de page de la connexion.
  const pied = await cibles(p2, ".pied-licence a");
  verifier(pied.length >= 2 && pied.every((l) => l.h >= 44), `${nom} : liens du pied d’au moins 44 px (${pied.map((l) => `${l.texte}=${l.h}`).join(" ; ")})`);
  await ctx2.close();
}

async function pagesPubliques(largeur, sombre, nom) {
  for (const [chemin, court, titre] of [["/confidentialite/", "confidentialite", /Politique de confidentialité/], ["/conditions/", "conditions", /Conditions d’utilisation/]]) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    const reponse = await page.goto(`${ORIGINE}${chemin}`, { waitUntil: "load" });
    verifier(reponse.status() === 200 && new URL(page.url()).pathname === chemin, `${nom} : ${chemin} se lit sans session`);
    verifier(await page.locator("h1").count() === 1 && titre.test(await page.locator("h1").innerText()), `${nom} : ${chemin} un seul titre`);
    verifier(await page.locator("aside.brouillon").count() === 1, `${nom} : ${chemin} bandeau de brouillon`);
    await sansDebordement(page, largeur, nom, chemin);
    // Les liens dans les phrases (exception des liens en ligne, WCAG 2.5.8) ne comptent pas ; le lien de retour, oui.
    const retour = await cibles(page, "a.retour");
    verifier(retour.length === 1 && retour[0].h >= 44, `${nom} : ${chemin} lien de retour d’au moins 44 px (${retour[0]?.h})`);
    const tableaux = await page.evaluate(() => [...document.querySelectorAll("table")].every((t) => t.getBoundingClientRect().right <= innerWidth + 1 || t.parentElement.scrollWidth > t.parentElement.clientWidth));
    verifier(tableaux, `${nom} : ${chemin} tableaux contenus`);
    await capture(page, `${nom}-${court}`);
    await ctx.close();
  }
}

try {
  for (const [largeur, sombre, nom] of VARIANTES) {
    await parcoursDemande(largeur, sombre, nom);
    await pagesPubliques(largeur, sombre, nom);
  }
} finally {
  await navigateur.close();
  serveur.close();
}
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Avis, âge et pages publiques ok.");
