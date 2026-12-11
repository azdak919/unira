#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Gérer votre compte dans un vrai navigateur : demande d’un compte intervenant avec la double
   authentification (code QR, clé, codes de secours, code TOTP calculé ici), connexion en deux
   étapes, réglages du compte, changement de mot de passe, rôle d’administrateur.
   Nécessite playwright. N’est pas lancé par `node --test`.
   Usage : node e2e/compte.mjs [dossier-de-captures] */

import http from "node:http";
import { existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { readFile, readFile as lire, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import { onRequest } from "../functions/_middleware.js";
import { codePour } from "../functions/lib/totp.js";
import { creerStockage } from "../functions/lib/stockage.js";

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

/* Un code TOTP frais : le compteur doit dépasser le dernier accepté, donc on prend la période suivante (tolérance ± 1). */
let decalage = 30_000;
const codeFrais = async (cle) => {
  const code = await codePour(cle, Date.now() + decalage);
  return code;
};

async function lireCleAffichee(page) {
  const texte = await page.locator("[data-df-cle]").innerText();
  return texte.replace(/\s+/g, "");
}

async function resoudreAltcha(page, portee) {
  await page.evaluate((selecteur) => document.querySelector(selecteur)?.verify?.(), `${portee} altcha-widget`);
  await page.waitForFunction((selecteur) => (document.querySelector(selecteur)?.value ?? document.querySelector(`${selecteur} input[name=altcha]`)?.value ?? "") !== "" || Boolean(document.querySelector(`${portee} input[name=altcha]`)?.value), portee, { timeout: 30000 }).catch(() => {});
}


/* Copier la clé (étape du code QR). */
async function copierCle(page, nom, cle) {
  const snack = page.locator(".snackbar");
  await page.click("#panneau-demande [data-df-copier-cle]");
  await page.waitForFunction(() => document.querySelector(".snackbar")?.classList.contains("visible") && document.querySelector(".snackbar").textContent === "Clé copiée");
  verifier(await page.evaluate(() => navigator.clipboard.readText()) === cle, `${nom} : la clé copiée est la clé sans espaces`);
  verifier(await snack.getAttribute("role") === "status" && await snack.getAttribute("aria-live") === "polite", `${nom} : la confirmation est une zone de statut`);
  await attendre(400);
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `${nom}-inscription-cle-copiee.png`) });
}

/* Copier / télécharger / imprimer les codes de secours (étape des codes). */
async function actionsCodes(page, nom, cle, codes) {
  await page.evaluate(() => { window.__impressions = 0; window.print = () => { window.__impressions += 1; }; });
  await page.click("#panneau-demande [data-df-copier]");
  await page.waitForFunction(() => document.querySelector(".snackbar").textContent === "Codes copiés");
  verifier((await page.evaluate(() => navigator.clipboard.readText())).split("\n").join(",") === codes.join(","), `${nom} : les dix codes sont copiés`);
  const [telechargement] = await Promise.all([page.waitForEvent("download"), page.click("#panneau-demande [data-df-telecharger]")]);
  const chemin = await telechargement.path();
  const fichier = await lire(chemin, "utf8");
  verifier(/^unira-codes-de-secours-\d{4}-\d{2}-\d{2}\.txt$/.test(telechargement.suggestedFilename()), `${nom} : fichier ${telechargement.suggestedFilename()}`);
  verifier(codes.every((c) => fichier.includes(c)) && fichier.includes("Nom d’utilisateur : samir@exemple.ca") && /Date : \d{4}-\d{2}-\d{2}/.test(fichier), `${nom} : le .txt contient les codes, le nom d’utilisateur et la date`);
  verifier(!fichier.includes(cle), `${nom} : le .txt ne contient pas la clé`);
  await page.click("#panneau-demande [data-df-imprimer]");
  verifier(await page.evaluate(() => window.__impressions) === 1, `${nom} : window.print est appelé une fois`);
  const feuille = await page.evaluate(() => document.querySelector(".feuille-impression")?.innerText ?? "");
  verifier(codes.every((c) => feuille.includes(c)) && feuille.includes("samir@exemple.ca") && /\d{4}-\d{2}-\d{2}/.test(feuille), `${nom} : la feuille porte les codes, le nom d’utilisateur et la date`);
  await page.emulateMedia({ media: "print" });
  const visibles = await page.evaluate(() => [...document.body.children].filter((e) => getComputedStyle(e).display !== "none" && !e.matches("script")).map((e) => e.className || e.tagName));
  verifier(visibles.length === 1 && visibles[0] === "feuille-impression", `${nom} : à l’impression, seule la feuille est visible (${visibles.join(",")})`);
  const couleurs = await page.evaluate(() => { const f = document.querySelector(".feuille-impression"); return [getComputedStyle(f).color, getComputedStyle(document.body).backgroundColor]; });
  verifier(couleurs[0] === "rgb(0, 0, 0)" && couleurs[1] === "rgb(255, 255, 255)", `${nom} : noir sur blanc à l’impression, même en thème sombre`);
  const pdf = await page.pdf({ width: "412px", height: "915px", printBackground: false });
  if (CAPTURES) {
    const fichierPdf = join(CAPTURES, `${nom}-impression.pdf`);
    await writeFile(fichierPdf, pdf);
    const sortie = spawnSync("pdftoppm", ["-png", "-r", "110", "-f", "1", "-l", "1", "-singlefile", fichierPdf, join(CAPTURES, `${nom}-impression`)]);
    if (sortie.status !== 0) console.log("aperçu PNG de l’impression non produit (pdftoppm absent)");
  }
  const texte = spawnSync("pdftotext", ["-layout", "-", "-"], { input: pdf, encoding: "utf8" });
  if (texte.status === 0) {
    verifier(codes.every((c) => texte.stdout.includes(c)) && !/Double authentification|Demander un compte|Connexion/.test(texte.stdout), `${nom} : le PDF d’impression ne contient que la feuille`);
  }
  await page.emulateMedia({ media: "screen" });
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

/* Sans chevauchement : la barre d’actions et la carte restent dans la largeur, rien ne déborde. */
async function verifierMiseEnPage(page, nom, etape, largeur) {
  const mesures = await page.evaluate(() => {
    const nav = document.querySelector("#formulaire-demande .nav-etapes").getBoundingClientRect();
    const carte = document.querySelector("main.carte").getBoundingClientRect();
    const boutons = [...document.querySelectorAll("#formulaire-demande .nav-etapes button")].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect());
    const chevauche = boutons.some((a, i) => boutons.some((b, k) => k > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    return { largeur: document.documentElement.scrollWidth, droite: nav.right, carte: carte.right, chevauche, hauteurs: boutons.map((b) => Math.round(b.height)) };
  });
  verifier(mesures.largeur <= largeur && mesures.droite <= mesures.carte + 0.5 && !mesures.chevauche, `${nom} : ${etape} sans débordement ni chevauchement`);
  verifier(mesures.hauteurs.every((h) => h >= 44), `${nom} : ${etape} cibles d’au moins 44 px (${mesures.hauteurs.join(",")})`);
}

/* 1. Demande d’un compte intervenant, par étapes : la double authentification vient en dernier. */
async function inscription(largeur, sombre, nom) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.click("#onglet-demande");
  let etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "nom" && etat.texte === "Étape 1 sur 5" && !etat.precedent && etat.suivant && !etat.envoyer, `${nom} : première étape seule, sans Retour (${etat.visibles} · ${etat.texte})`);
  await verifierMiseEnPage(page, nom, "nom", largeur);
  await capture(page, `${nom}-etape-1-nom`);
  await suivant(page);
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "nom" && /Entrez votre prénom/.test(etat.retour), `${nom} : étape validée avant de passer (prénom vide)`);
  await capture(page, `${nom}-etape-1-nom-erreur`);
  await page.fill("#prenom-demande", "Samir");
  await page.fill("#nom-famille-demande", "Benali");
  await page.press("#nom-famille-demande", "Enter");
  await attendre(120);
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "type" && etat.precedent, `${nom} : Entrée passe à l’étape suivante`);
  await page.check("#panneau-demande input[name=role][value=intervenant]");
  await attendre(80);
  etat = await etatAssistant(page);
  verifier(etat.texte === "Étape 2 sur 9", `${nom} : intervenant, 9 étapes dont 3 de double authentification (${etat.texte})`);
  await verifierMiseEnPage(page, nom, "type", largeur);
  await capture(page, `${nom}-etape-2-type`);
  await suivant(page);
  // Âge : l’intervenant confirme avoir 14 ans ou plus, sinon il reste à cette étape.
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "age" && etat.texte === "Étape 3 sur 9", `${nom} : intervenant, la confirmation d’âge suit le type (${etat.visibles} · ${etat.texte})`);
  await verifierMiseEnPage(page, nom, "age", largeur);
  await suivant(page);
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "age" && /14 ans/.test(etat.retour), `${nom} : sans la case d’âge, on reste à l’étape (${etat.retour})`);
  await capture(page, `${nom}-etape-3-age-erreur`);
  await page.check("#age14-demande");
  await capture(page, `${nom}-etape-3-age`);
  await suivant(page);
  verifier(await page.locator("[data-titre-identifiant]").innerText() === "Votre courriel", `${nom} : un courriel est demandé à l’intervenant`);
  await page.fill("#identifiant-demande", "samir");
  await suivant(page);
  verifier(/courriel valide/.test((await etatAssistant(page)).retour), `${nom} : courriel invalide refusé`);
  await page.fill("#identifiant-demande", "samir@exemple.ca");
  await page.locator("#identifiant-demande").blur();
  await capture(page, `${nom}-etape-3-courriel`);
  await suivant(page);
  await page.fill("#mot-demande", MOT);
  await page.fill("#confirmation-demande", "autre-chose-encore");
  await suivant(page);
  verifier(/ne correspondent pas/.test((await etatAssistant(page)).retour), `${nom} : mots de passe différents refusés`);
  await page.fill("#confirmation-demande", MOT);
  await capture(page, `${nom}-etape-4-mot-de-passe`);
  // Retour en arrière : les saisies restent.
  await page.click("#formulaire-demande [data-precedent]");
  await attendre(80);
  verifier(await page.inputValue("#identifiant-demande") === "samir@exemple.ca", `${nom} : Retour garde le courriel saisi`);
  await page.click("#formulaire-demande [data-precedent]");
  await page.click("#formulaire-demande [data-precedent]");
  await page.click("#formulaire-demande [data-precedent]");
  verifier(await page.inputValue("#prenom-demande") === "Samir" && await page.inputValue("#nom-famille-demande") === "Benali", `${nom} : Retour garde le prénom et le nom`);
  for (let i = 0; i < 4; i += 1) await suivant(page);
  verifier(await page.inputValue("#mot-demande") === MOT, `${nom} : le mot de passe reste après un aller-retour`);
  await suivant(page);
  await capture(page, `${nom}-etape-5-motif`);
  await suivant(page);
  await page.waitForSelector("#panneau-demande [data-df-qr] svg", { timeout: 10000 });
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "qr" && etat.texte === "Étape 7 sur 9", `${nom} : code QR à l’avant-dernière série d’étapes (${etat.texte})`);
  const cle = await lireCleAffichee(page);
  verifier(/^[A-Z2-7]{32}$/.test(cle), `${nom} : la clé à saisir fait 32 caractères en base 32`);
  const rectQr = await page.locator("[data-df-qr] svg").boundingBox();
  verifier(rectQr && rectQr.width > 120 && rectQr.width < 280, `${nom} : le code QR est lisible (${Math.round(rectQr?.width || 0)} px)`);
  await verifierMiseEnPage(page, nom, "qr", largeur);
  await capture(page, `${nom}-etape-7-qr`);
  // Pas d’application ? Ente Auth (libre) d’abord, puis Google et Microsoft, liens officiels.
  await page.click("#panneau-demande .applis-df summary");
  const applis = await page.evaluate(() => [...document.querySelectorAll("#panneau-demande .applis-df li")].map((li) => ({ nom: li.querySelector("strong").textContent, libre: Boolean(li.querySelector(".pastille-libre")), liens: [...li.querySelectorAll("a")].map((a) => [a.textContent, a.href, a.target, a.rel]) })));
  verifier(applis.map((a) => a.nom).join() === "Ente Auth,Google Authenticator,Microsoft Authenticator" && applis[0].libre && !applis[1].libre, `${nom} : Ente Auth (libre) en premier`);
  verifier(applis.every((a) => a.liens.every(([, href, cible, rel]) => /^https:\/\/(play\.google\.com|apps\.apple\.com|ente\.io)\//.test(href) && cible === "_blank" && /noopener/.test(rel))), `${nom} : liens officiels, nouvel onglet, noopener`);
  await capture(page, `${nom}-etape-7-qr-applis`);
  await page.click("#panneau-demande .applis-df summary");
  await copierCle(page, nom, cle);
  await suivant(page);
  // Le code à 6 chiffres est vérifié avant que les codes de secours apparaissent.
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "code" && etat.texte === "Étape 8 sur 9" && etat.suivant, `${nom} : le code à 6 chiffres vient avant les codes de secours (${etat.texte})`);
  await suivant(page);
  verifier(/code à 6 chiffres/.test((await etatAssistant(page)).retour), `${nom} : sans code, on reste à l’étape du code`);
  await page.fill("#panneau-demande [data-df-code]", "000000" === await codePour(cle) ? "111111" : "000000");
  await suivant(page);
  await attendre(300);
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "code" && /pas le bon/.test(etat.retour), `${nom} : un mauvais code est refusé`);
  await page.fill("#panneau-demande [data-df-code]", await codePour(cle));
  await verifierMiseEnPage(page, nom, "code", largeur);
  await capture(page, `${nom}-etape-8-code`);
  await suivant(page);
  await page.waitForSelector("#panneau-demande [data-df-codes] code", { timeout: 10000 });
  const codes = await page.locator("[data-df-codes] code").allInnerTexts();
  verifier(codes.length === 10 && codes.every((c) => /^[a-z0-9]{5}-[a-z0-9]{5}$/.test(c)), `${nom} : dix codes de secours`);
  etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "codes" && etat.envoyer && !etat.suivant && etat.texte === "Étape 9 sur 9", `${nom} : dernière étape, codes de secours et Envoyer la demande`);
  await verifierMiseEnPage(page, nom, "codes", largeur);
  await capture(page, `${nom}-etape-9-codes`);
  await page.click("#formulaire-demande [data-envoyer]");
  await attendre(150);
  verifier(/codes de secours/.test((await etatAssistant(page)).retour), `${nom} : sans la case, l’envoi est retenu`);
  await actionsCodes(page, nom, cle, codes);
  await page.check("#panneau-demande [data-df-conserve]");
  await page.click("#formulaire-demande [data-envoyer]");
  await page.waitForFunction(() => /Demande enregistrée/.test(document.body.innerText), null, { timeout: 30000 });
  verifier(/Confirmez votre courriel avec le lien reçu/.test(await page.locator("body").innerText()), `${nom} : la demande est enregistrée, le lien est annoncé`);
  verifier(!/confirmer-courriel#/.test(await page.content()), `${nom} : le lien n’est jamais montré à la personne`);
  await capture(page, `${nom}-demande-enregistree`);
  await ctx.close();
  return { cle, codes };
}

/* Usager : six étapes (date de naissance comprise), pas de double authentification, la dernière est le motif. */
async function inscriptionUsager(largeur, sombre, nom, envoyer = true) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.click("#onglet-demande");
  await page.fill("#prenom-demande", "Louise");
  await page.fill("#nom-famille-demande", "Martin");
  await suivant(page);
  await page.check("#panneau-demande input[name=role][value=membre]");
  await capture(page, `${nom}-usager-etape-2-type`);
  await suivant(page);
  // Date de naissance : 14 ans et plus.
  verifier((await etatAssistant(page)).visibles.join() === "naissance", `${nom} : usager, la date de naissance est demandée`);
  const annee = String(new Date().getFullYear() - 10);
  await page.fill("#naissance-jour", "15");
  await page.selectOption("#naissance-mois", "6");
  await page.fill("#naissance-annee", annee);
  await suivant(page);
  verifier(/14 ans/.test((await etatAssistant(page)).retour), `${nom} : usager, moins de 14 ans refusé`);
  await page.fill("#naissance-annee", "1990");
  await capture(page, `${nom}-usager-etape-3-naissance`);
  await suivant(page);
  verifier(await page.locator("[data-titre-identifiant]").innerText() === "Votre identifiant", `${nom} : usager, identifiant ou courriel`);
  await page.fill("#identifiant-demande", "louise.m");
  await capture(page, `${nom}-usager-etape-3-identifiant`);
  await suivant(page);
  await page.fill("#mot-demande", MOT);
  await page.fill("#confirmation-demande", MOT);
  await suivant(page);
  const etat = await etatAssistant(page);
  verifier(etat.visibles.join() === "motif" && etat.envoyer && etat.texte === "Étape 6 sur 6", `${nom} : usager, le motif est la dernière étape (${etat.texte})`);
  await capture(page, `${nom}-usager-etape-5-motif`);
  // Cinq demandes par heure et par adresse : la seconde variante s’arrête avant l’envoi.
  if (!envoyer) { await ctx.close(); return; }
  await page.click("#formulaire-demande [data-envoyer]");
  await page.waitForFunction(() => /Demande enregistrée/.test(document.body.innerText), null, { timeout: 30000 });
  verifier(/dès qu’elle aura été approuvée/.test(await page.locator("body").innerText()), `${nom} : usager, demande enregistrée sans lien`);
  await ctx.close();
}

async function ouvrirAdmin(page) {
  await page.goto(`${ORIGINE}/connexion?acces=admin`, { waitUntil: "domcontentloaded" });
  await page.fill("#identifiant-connexion", env.ADMIN_USER);
  await page.fill("#mot-connexion", env.ADMIN_PASS);
  await page.click("#formulaire-connexion button[type=submit]");
  await page.waitForURL("**/admin**", { timeout: 20000 });
}

async function seConnecter(page, identifiant, mot) {
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  verifier(await page.locator("input[type=radio][name=espace]").count() === 0, "connexion : pas de choix du type d’accès");
  await page.fill("#identifiant-connexion", identifiant);
  await page.fill("#mot-connexion", mot);
  await page.click("#formulaire-connexion button[type=submit]");
}

const VARIANTES = [[412, false, "412-clair"], [412, true, "412-sombre"], [320, false, "320-clair"], [320, true, "320-sombre"]];

try {
  const { cle, codes } = await inscription(412, false, "412-clair");
  // Les demandes suivantes visent le même identifiant : la première seule compte, les autres restent neutres.
  for (const [largeur, sombre, nom] of VARIANTES.slice(1)) await inscription(largeur, sombre, nom);
  await inscriptionUsager(412, false, "412-clair");
  await inscriptionUsager(320, true, "320-sombre", false);
  const stockage = creerStockage(env);
  const compte = await stockage.parIdentifiant("samir@exemple.ca");
  verifier(Boolean(compte) && compte.totp_actif === 1, "la demande a enregistré la double authentification avec le compte");
  verifier(!compte.totp_secret.includes(cle), "le secret n’est pas lisible dans la base");

  // Demande en attente, courriel non confirmé : après le bon mot de passe, Renvoyer le lien.
  for (const [largeur, sombre, nom] of VARIANTES) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    await seConnecter(page, "samir@exemple.ca", MOT);
    await page.waitForSelector("form.renvoi-lien", { timeout: 20000 });
    verifier(/Non confirmé/.test(await page.locator("form.renvoi-lien").innerText()), `${nom} : connexion en attente, courriel non confirmé et Renvoyer le lien`);
    await capture(page, `${nom}-connexion-renvoi-lien`);
    await ctx.close();
  }

  // Liste admin : état du courriel, Approuver désactivé ; en mode démo, le lien est là seulement.
  let lienDemo = "";
  for (const [largeur, sombre, nom] of VARIANTES) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    await ouvrirAdmin(page);
    const fiche = page.locator("article.fiche", { hasText: "samir@exemple.ca" }).first();
    verifier(/Non confirmé/.test(await fiche.innerText()), `${nom} : admin, courriel non confirmé visible`);
    verifier(await fiche.locator("button[value=approuver]").isDisabled(), `${nom} : admin, Approuver désactivé`);
    lienDemo = await fiche.locator("[data-lien-demo]").getAttribute("href");
    const largeurPage = await page.evaluate(() => document.documentElement.scrollWidth);
    verifier(largeurPage <= largeur, `${nom} : admin sans défilement horizontal`);
    await fiche.scrollIntoViewIfNeeded();
    await capture(page, `${nom}-admin-non-confirme`);
    await ctx.close();
  }
  verifier(/\/confirmer-courriel#[A-Za-z0-9_-]{43}$/.test(lienDemo || ""), "mode démo : lien de confirmation dans la liste admin");

  // Page du lien : Confirmer, puis Courriel confirmé.
  for (const [largeur, sombre, nom] of VARIANTES) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    if (nom === "412-clair") {
      await page.goto(lienDemo.replace(/^https?:\/\/[^/]+/, ORIGINE), { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => location.hash === "" && document.querySelector("[data-jeton]")?.value.length === 43);
      verifier(true, `${nom} : le fragment est effacé de l’adresse, le jeton est prêt`);
      await capture(page, `${nom}-confirmer-courriel`);
      await page.click("#formulaire-confirmation button[type=submit]");
      await page.waitForFunction(() => /Courriel confirmé/.test(document.body?.innerText || ""), null, { timeout: 20000 });
      verifier(true, `${nom} : courriel confirmé par le lien`);
      await capture(page, `${nom}-courriel-confirme`);
    } else {
      await page.goto(`${ORIGINE}/confirmer-courriel#${"a".repeat(43)}`, { waitUntil: "domcontentloaded" });
      await capture(page, `${nom}-confirmer-courriel`);
      await page.click("#formulaire-confirmation button[type=submit]");
      await page.waitForFunction(() => /Lien expiré ou déjà utilisé/.test(document.body?.innerText || ""), null, { timeout: 20000 });
      verifier(true, `${nom} : un jeton inconnu est refusé`);
      await capture(page, `${nom}-lien-invalide`);
    }
    await ctx.close();
  }

  // Admin : Confirmé, puis Approuver.
  for (const [largeur, sombre, nom] of VARIANTES) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    await ouvrirAdmin(page);
    const fiche = page.locator("article.fiche", { hasText: "samir@exemple.ca" }).first();
    await fiche.scrollIntoViewIfNeeded();
    if (nom === "412-clair" || !(await fiche.locator("button[value=approuver]").count())) {
      verifier(/Confirmé/.test(await fiche.innerText()), `${nom} : admin, courriel confirmé`);
    }
    await capture(page, `${nom}-admin-confirme`);
    if (nom === "320-sombre") {
      await fiche.locator("button[value=approuver]").click();
      await page.waitForURL("**/admin?onglet=comptes", { timeout: 20000 });
      verifier((await stockage.parId(compte.id)).statut === "approuve", `${nom} : approuvé depuis la liste admin`);
    }
    await ctx.close();
  }

  // Saisie du code : captures aux quatre combinaisons, sans la soumettre.
  for (const [largeur, sombre, nom] of VARIANTES) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    await seConnecter(page, "samir@exemple.ca", MOT);
    await page.waitForURL("**/connexion/code", { timeout: 20000 });
    verifier(await page.locator("input[name=code]").getAttribute("autocomplete") === "one-time-code", `${nom} : le champ du code porte autocomplete=one-time-code`);
    verifier(await page.locator("input[name=code]").getAttribute("inputmode") === "numeric", `${nom} : clavier numérique`);
    await capture(page, `${nom}-connexion-code`);
    await ctx.close();
  }

  // Parcours complet : code, réglages, mot de passe, activité, administrateur.
  {
    const nom = "412-clair";
    const ctx = await contexte(412, false);
    const page = await ctx.newPage();
    await seConnecter(page, "samir@exemple.ca", MOT);
    await page.waitForURL("**/connexion/code", { timeout: 20000 });
    await page.fill("input[name=code]", await codePour(cle, Date.now() + 30_000));
    await page.click("main button[type=submit]");
    await page.waitForFunction(() => location.hash.includes("/intervenant"), null, { timeout: 20000 });
    verifier(true, `${nom} : connexion en deux étapes jusqu’à l’espace intervenant`);
    await page.waitForFunction(() => document.querySelector("#lien-compte") && !document.querySelector("#lien-compte").hidden, null, { timeout: 10000 }).catch(() => {});
    verifier(await page.locator("#lien-compte").evaluate((e) => !e.hidden), `${nom} : le lien Gérer votre compte est montré`);
    verifier(await page.locator('[data-basculer="admin"]').evaluateAll((els) => els.length === 2 && els.every((e) => e.hidden)), `${nom} : pas de choix Administration sans le rôle`);
    await page.goto(`${ORIGINE}/compte`, { waitUntil: "domcontentloaded" });
    verifier(/Gérer votre compte/.test(await page.locator("h1").innerText()), `${nom} : page Gérer votre compte`);
    verifier(await page.locator("body").innerText().then((t) => /Renseignements personnels/.test(t) && /Sécurité/.test(t) && /Activée/.test(t)), `${nom} : sections Renseignements personnels et Sécurité`);
    await capture(page, `${nom}-reglages-compte`);
    await page.goto(`${ORIGINE}/compte/mot-de-passe`, { waitUntil: "domcontentloaded" });
    await capture(page, `${nom}-mot-de-passe`);
    await page.fill("[data-mdp-actuel]", MOT);
    await page.fill("[data-mdp-nouveau]", NOUVEAU);
    await page.fill("[data-mdp-confirmation]", NOUVEAU);
    // Le code de cette période a déjà servi à la connexion : un code de secours le remplace.
    await page.click("[data-bascule-secours]");
    await page.fill("[data-champ-code]", codes[1]);
    await page.click("main form button[type=submit]");
    await page.waitForFunction(() => /Mot de passe modifié/.test(document.body.innerText), null, { timeout: 20000 });
    verifier(true, `${nom} : le mot de passe est changé (code de secours accepté)`);
    await capture(page, `${nom}-mot-de-passe-modifie`);
    await page.goto(`${ORIGINE}/compte/activite`, { waitUntil: "domcontentloaded" });
    const activite = await page.locator("body").innerText();
    verifier(/Mot de passe modifié/.test(activite) && /Code de secours utilisé/.test(activite) && /Connexion/.test(activite), `${nom} : l’activité du compte montre les changements`);
    await capture(page, `${nom}-activite`);
    // Changement de courriel : la nouvelle adresse attend son lien, l’ancienne reste active.
    await page.goto(`${ORIGINE}/compte/courriel`, { waitUntil: "domcontentloaded" });
    verifier(await page.locator("[data-etat-courriel=confirme]").count() === 1, `${nom} : courriel confirmé dans le profil`);
    await capture(page, `${nom}-courriel`);
    await page.fill("input[name=identifiant]", "samir.benali@exemple.ca");
    await page.fill("[data-mdp-actuel]", NOUVEAU);
    await page.click("[data-bascule-secours]");
    await page.fill("[data-champ-code]", codes[9]);
    await page.click("main form[data-derivation] button[type=submit]");
    await page.waitForFunction(() => /Lien envoyé à la nouvelle adresse/.test(document.body.innerText), null, { timeout: 20000 });
    const texteAttente = await page.locator("main").innerText();
    verifier(/samir\.benali@exemple\.ca/.test(texteAttente) && /En attente de confirmation/.test(texteAttente) && /Renvoyer le lien/.test(texteAttente), `${nom} : nouvelle adresse en attente, Renvoyer le lien`);
    verifier(!/confirmer-courriel#/.test(await page.content()), `${nom} : aucun lien dans le profil`);
    verifier((await creerStockage(env).parId(compte.id)).identifiant === "samir@exemple.ca", `${nom} : l’ancienne adresse reste active`);
    await capture(page, `${nom}-courriel-attente`);
    await page.goto(`${ORIGINE}/compte`, { waitUntil: "domcontentloaded" });
    verifier(/En attente de confirmation/.test(await page.locator("main").innerText()), `${nom} : Gérer votre compte montre le changement en attente`);
    await capture(page, `${nom}-reglages-compte-attente`);
    await page.goto(`${ORIGINE}/compte/activite`, { waitUntil: "domcontentloaded" });
    verifier(/Changement de courriel demandé/.test(await page.locator("body").innerText()), `${nom} : le changement est consigné`);
    await creerStockage(env).fixerAdmin(compte.id, true);
    // Compte administrateur : le sélecteur d’espace gagne « Administration » (panneau « Toutes les applis » sur téléphone).
    await page.goto(`${ORIGINE}/#/intervenant/tableau`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => [...document.querySelectorAll('[data-basculer="admin"]')].every((e) => !e.hidden), null, { timeout: 10000 });
    verifier(true, `${nom} : le sélecteur montre Usager, Intervenant et Administration`);
    await page.goto(`${ORIGINE}/admin`, { waitUntil: "domcontentloaded" });
    verifier(await page.locator("nav.vues a").allInnerTexts().then((t) => t.join() === "Usager,Intervenant,Administration"), `${nom} : l’espace d’administration garde son sélecteur Usager, Intervenant, Administration`);
    verifier(await page.evaluate(() => document.documentElement.scrollWidth) <= 412, `${nom} : administration sans défilement horizontal`);
    await capture(page, `${nom}-admin-selecteur`);
    await page.click("nav.vues a[href='/#/membre/accueil']");
    await page.waitForFunction(() => location.pathname === "/" && location.hash.includes("/membre/"), null, { timeout: 10000 });
    verifier(true, `${nom} : Usager ramène à l’espace usager`);
    await page.goto(`${ORIGINE}/compte`, { waitUntil: "domcontentloaded" });
    await page.click('a[href="/admin"]');
    await page.waitForURL("**/admin**", { timeout: 10000 });
    verifier(/Espace d’administration/.test(await page.locator("body").innerText()), `${nom} : /admin s’ouvre sans seconde connexion pour le compte administrateur`);
    await ctx.close();
  }

  // Réglages aux autres tailles et thèmes (connexion par un code de secours).
  {
    let rang = 2;
    for (const [largeur, sombre, nom] of [[412, true, "412-sombre"], [320, false, "320-clair"], [320, true, "320-sombre"]]) {
      const ctx = await contexte(largeur, sombre);
      const page = await ctx.newPage();
      await seConnecter(page, "samir@exemple.ca", NOUVEAU);
      await page.waitForURL("**/connexion/code", { timeout: 20000 });
      await page.click("[data-bascule-secours]");
      await page.fill("input[name=code]", codes[rang]);
      rang += 1;
      await page.click("main button[type=submit]");
      await page.waitForFunction(() => location.hash.includes("/intervenant"), null, { timeout: 20000 });
      for (const [chemin, suffixe] of [["/compte", "reglages-compte"], ["/compte/mot-de-passe", "mot-de-passe"], ["/compte/courriel", "courriel"], ["/compte/double-facteur", "double-facteur"]]) {
        await page.goto(`${ORIGINE}${chemin}`, { waitUntil: "domcontentloaded" });
        const largeurPage = await page.evaluate(() => document.documentElement.scrollWidth);
        verifier(largeurPage <= largeur, `${nom} : ${chemin} sans défilement horizontal`);
        await capture(page, `${nom}-${suffixe}`);
      }
      await ctx.close();
    }
  }

  // Usager : active la double authentification depuis Gérer votre compte.
  {
    const ctx = await contexte(412, false);
    const page = await ctx.newPage();
    const stock = creerStockage(env);
    const sel = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
    const cleDerivee = async (mot) => {
      const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(mot), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(sel, "base64"), iterations: 100_000 }, k, 256);
      return Buffer.from(bits).toString("hex");
    };
    const { scellerEmpreinte } = await import("../functions/lib/mots-de-passe.js");
    await stock.inserer({
      id: crypto.randomUUID(), nom: "Louise Martin", identifiant: "louise@exemple.ca", role: "membre", sel, iterations: 100_000,
      passe_hmac: await scellerEmpreinte(env, await cleDerivee(MOT)), statut: "approuve", cree_le: Date.now(),
    });
    await seConnecter(page, "louise@exemple.ca", MOT);
    await page.waitForFunction(() => location.hash.includes("/membre"), null, { timeout: 20000 });
    await page.goto(`${ORIGINE}/compte/double-facteur`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-df-qr] svg", { timeout: 10000 });
    const cleUsager = await lireCleAffichee(page);
    await capture(page, "412-clair-usager-double-facteur");
    await page.check("[data-df-conserve]");
    await page.fill("[data-df-code]", await codePour(cleUsager));
    await page.click("main form button[type=submit]");
    await page.waitForFunction(() => /Double authentification activée/.test(document.body.innerText), null, { timeout: 20000 });
    verifier(true, "usager : active la double authentification");
    verifier(await page.locator("input[value=desactiver]").count() === 1, "usager : peut la désactiver");
    await capture(page, "412-clair-usager-double-facteur-active");
    await ctx.close();
  }

  // Réinitialisation de l’accès : le lien choisit un nouveau mot de passe, dérivé dans le navigateur.
  {
    const { emettreLien, liensDemoParCompte } = await import("../functions/lib/confirmation-courriel.js");
    const stock = creerStockage(env);
    const louise = await stock.parIdentifiant("louise@exemple.ca");
    await stock.desactiverTotp(louise.id);
    await emettreLien(env, { compte: louise, genre: "reinitialisation", origine: ORIGINE, limiter: false });
    const { lien } = (await liensDemoParCompte(env)).get(louise.id);
    for (const [largeur, sombre, nom] of [[412, false, "412-clair"], [1280, true, "1280-sombre"]]) {
      const ctx = await contexte(largeur, sombre);
      const page = await ctx.newPage();
      await page.goto(nom === "412-clair" ? lien : `${ORIGINE}/reinitialiser-acces`, { waitUntil: "domcontentloaded" });
      if (nom === "412-clair") {
        await page.waitForFunction(() => location.hash === "", null, { timeout: 5000 });
        verifier(true, `${nom} : le jeton quitte la barre d’adresse`);
        await capture(page, `${nom}-reinitialisation`);
        await page.fill("[data-mdp-nouveau]", NOUVEAU);
        await page.fill("[data-mdp-confirmation]", "pas-pareil-du-tout");
        await page.click("main button[type=submit]");
        verifier(/ne correspondent pas/.test(await page.locator("[data-retour]").innerText()), `${nom} : confirmation différente refusée`);
        await page.fill("[data-mdp-confirmation]", NOUVEAU);
        await page.click("main button[type=submit]");
        await page.waitForFunction(() => /Mot de passe enregistré/.test(document.body.innerText), null, { timeout: 20000 });
        verifier(true, `${nom} : nouveau mot de passe enregistré par le lien`);
        verifier(await page.evaluate(() => document.documentElement.scrollWidth) <= largeur, `${nom} : sans défilement horizontal`);
      } else {
        verifier(await page.locator("[data-sans-jeton]").isVisible(), `${nom} : sans jeton, la page le dit`);
        await capture(page, `${nom}-reinitialisation-sans-jeton`);
      }
      await ctx.close();
    }
    const ctx = await contexte(412, false);
    const page = await ctx.newPage();
    await seConnecter(page, "louise@exemple.ca", NOUVEAU);
    await page.waitForFunction(() => location.hash.includes("/membre"), null, { timeout: 20000 });
    verifier(true, "réinitialisation : connexion avec le nouveau mot de passe");
    await ctx.close();
  }
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.error(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("compte ok");
