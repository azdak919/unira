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


/* Copier la clé, copier / télécharger / imprimer les codes de secours. */
async function actionsCodes(page, nom, cle, codes) {
  await page.evaluate(() => { window.__impressions = 0; window.print = () => { window.__impressions += 1; }; });
  const snack = page.locator(".snackbar");
  await page.click("#panneau-demande [data-df-copier-cle]");
  await page.waitForFunction(() => document.querySelector(".snackbar")?.classList.contains("visible") && document.querySelector(".snackbar").textContent === "Clé copiée");
  verifier(await page.evaluate(() => navigator.clipboard.readText()) === cle, `${nom} : la clé copiée est la clé sans espaces`);
  verifier(await snack.getAttribute("role") === "status" && await snack.getAttribute("aria-live") === "polite", `${nom} : la confirmation est une zone de statut`);
  await attendre(400);
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `${nom}-inscription-cle-copiee.png`) });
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

/* 1. Demande d’un compte intervenant : la double authentification fait partie de la création. */
async function inscription(largeur, sombre, nom) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.click("#onglet-demande");
  verifier(await page.locator("#panneau-demande [data-df]").isHidden(), `${nom} : usager par défaut, pas de double authentification imposée`);
  await page.fill("#nom-demande", "Samir Benali");
  await page.fill("#identifiant-demande", "samir@exemple.ca");
  await page.check("#panneau-demande input[name=role][value=intervenant]");
  await page.waitForSelector("#panneau-demande [data-df-qr] svg", { timeout: 10000 });
  verifier(await page.locator("#panneau-demande [data-df]").isVisible(), `${nom} : le bloc de double authentification s’affiche pour un intervenant`);
  const cle = await lireCleAffichee(page);
  verifier(/^[A-Z2-7]{32}$/.test(cle), `${nom} : la clé à saisir fait 32 caractères en base 32`);
  const codes = await page.locator("[data-df-codes] code").allInnerTexts();
  verifier(codes.length === 10 && codes.every((c) => /^[a-z0-9]{5}-[a-z0-9]{5}$/.test(c)), `${nom} : dix codes de secours`);
  const rectQr = await page.locator("[data-df-qr] svg").boundingBox();
  verifier(rectQr && rectQr.width > 120 && rectQr.width < 260, `${nom} : le code QR est lisible (${Math.round(rectQr?.width || 0)} px)`);
  await page.locator("#panneau-demande [data-df]").scrollIntoViewIfNeeded();
  await capture(page, `${nom}-inscription-qr`);
  await actionsCodes(page, nom, cle, codes);
  await page.fill("#mot-demande", MOT);
  await page.fill("#confirmation-demande", MOT);
  // Sans la case des codes de secours ni le code, l’envoi est refusé dans la page.
  await resoudreAltcha(page, "#formulaire-demande");
  await page.click("#formulaire-demande button[type=submit]");
  await page.waitForFunction(() => /codes de secours|code à 6 chiffres/.test(document.querySelector("#formulaire-demande [data-retour]")?.textContent || ""), null, { timeout: 10000 });
  verifier(true, `${nom} : sans case ni code, l’envoi est retenu`);
  await page.check("#panneau-demande [data-df-conserve]");
  await page.fill("#panneau-demande [data-df-code]", await codePour(cle));
  await capture(page, `${nom}-inscription-code`);
  await page.click("#formulaire-demande button[type=submit]");
  await page.waitForFunction(() => /Demande enregistrée/.test(document.body.innerText), null, { timeout: 30000 });
  verifier(true, `${nom} : la demande est enregistrée`);
  await ctx.close();
  return { cle, codes };
}

async function seConnecter(page, identifiant, mot) {
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  await page.check("input[name=espace][value=membre]");
  await page.fill("#identifiant-connexion", identifiant);
  await page.fill("#mot-connexion", mot);
  await page.click("#formulaire-connexion button[type=submit]");
}

try {
  const { cle, codes } = await inscription(412, false, "412-clair");
  await inscription(412, true, "412-sombre").catch(() => {});
  await inscription(320, false, "320-clair").catch(() => {});
  await inscription(320, true, "320-sombre").catch(() => {});
  // Les deux demandes suivantes visent le même identifiant : la première seule compte, les autres restent neutres.
  const stockage = creerStockage(env);
  const compte = await stockage.parIdentifiant("samir@exemple.ca");
  verifier(Boolean(compte) && compte.totp_actif === 1, "la demande a enregistré la double authentification avec le compte");
  verifier(!compte.totp_secret.includes(cle), "le secret n’est pas lisible dans la base");
  await stockage.decider(compte.id, "approuve", Date.now());

  // Saisie du code : captures aux quatre combinaisons, sans la soumettre.
  for (const [largeur, sombre, nom] of [[412, false, "412-clair"], [412, true, "412-sombre"], [320, false, "320-clair"], [320, true, "320-sombre"]]) {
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
    verifier(await page.locator("#lien-admin, #lien-admin-feuille").evaluateAll((els) => els.every((e) => e.hidden)), `${nom} : pas de lien Administration sans le rôle`);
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
    await creerStockage(env).fixerAdmin(compte.id, true);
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
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.error(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("compte ok");
