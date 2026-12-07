#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Confirmation d’âge et pages publiques de confidentialité et de conditions dans un vrai navigateur :
   clair et sombre, 412 et 1280 px, cibles d’au moins 44 px, sans doublon ni débordement.
   Vérifie aussi l’absence du bloc d’avis et de tout courriel tison.pro sur le formulaire.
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

/* Rythme du formulaire : 0,75 rem (12 px si la racine est à 16 px), sans collage ni double espace. */
async function verifierEcart(page, nom, ou, haut, bas, { min = 11, max = 16 } = {}) {
  const ecart = await page.evaluate(([h, b]) => {
    const a = document.querySelector(h)?.getBoundingClientRect();
    const c = document.querySelector(b)?.getBoundingClientRect();
    if (!a || !c) return null;
    return Math.round(c.top - a.bottom);
  }, [haut, bas]);
  verifier(ecart != null && ecart >= min && ecart <= max, `${nom} : ${ou} écart de 0,75 rem (${ecart} px)`);
}

async function parcoursDemande(largeur, sombre, nom) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.click("#onglet-demande");
  // Pas de bloc « Vos renseignements », pas de courriel tison.pro ; le lien Confidentialité reste au pied.
  verifier(await page.locator("details.avis-collecte, .avis-collecte").count() === 0, `${nom} : aucun bloc d’avis à la collecte`);
  verifier(!/tison\.pro/i.test(await page.content()), `${nom} : aucun courriel tison.pro`);
  verifier(await page.locator(".pied-licence a[href='/confidentialite/']").count() >= 1, `${nom} : le lien Confidentialité est au pied`);
  await sansDebordement(page, largeur, nom, "étape 1");
  await capture(page, `${nom}-etape-1`);
  // Usager : la date de naissance (pas de case d’âge en double).
  await page.fill("#prenom-demande", "Louise");
  await page.fill("#nom-famille-demande", "Martin");
  await suivant(page);
  await page.check("#panneau-demande input[name=role][value=membre]");
  await suivant(page);
  verifier((await etatAssistant(page)).visibles.join() === "naissance", `${nom} : usager, la date de naissance seule`);
  verifier(/Sous 14 ans, la loi exige l’accord d’un parent/.test(await page.locator("#panneau-demande [data-etape=naissance] .notice").innerText()), `${nom} : notice d’une ligne à la date de naissance`);
  verifier(!/Unira est offerte/.test(await page.locator("#panneau-demande [data-etape=naissance] .notice").innerText()), `${nom} : la notice ne reprend pas l’ancienne phrase`);
  verifier(await page.locator("#age14-demande").evaluate((e) => !e.getClientRects().length), `${nom} : usager, pas de case d’âge en plus`);
  await verifierEcart(page, nom, "notice et champs de naissance", "#panneau-demande [data-etape=naissance] .notice", "#panneau-demande [data-etape=naissance] .date-naissance");
  await capture(page, `${nom}-naissance`);
  await page.fill("#naissance-jour", "15");
  await page.selectOption("#naissance-mois", "6");
  await page.fill("#naissance-annee", String(new Date().getFullYear() - 10));
  await suivant(page);
  const refusAge = (await etatAssistant(page)).retour;
  verifier(/Cette date correspond à moins de 14 ans/.test(refusAge), `${nom} : usager de moins de 14 ans, erreur de champ`);
  verifier(!/Sous 14 ans/.test(refusAge) && !/Unira est offerte/.test(refusAge), `${nom} : l’erreur ne reprend pas la notice`);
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
  verifier(/Sous 14 ans, la loi exige l’accord d’un parent/.test(await p2.locator("#panneau-demande [data-etape=age] .notice").innerText()), `${nom} : notice d’une ligne sous la case`);
  const iconeAge = await p2.locator("#panneau-demande [data-etape=age] .notice").evaluate((e) => getComputedStyle(e, "::before").maskImage || getComputedStyle(e, "::before").webkitMaskImage);
  verifier(/url\(/.test(iconeAge), `${nom} : l’icône info de la notice est visible`);
  const etiquette = await p2.locator("#panneau-demande [data-etape=age] label").boundingBox();
  verifier(etiquette && etiquette.height >= 44, `${nom} : la case d’âge a une cible d’au moins 44 px (${Math.round(etiquette?.height || 0)})`);
  await verifierEcart(p2, nom, "case et notice d’âge", "#panneau-demande [data-etape=age] label.choix", "#panneau-demande [data-etape=age] .notice");
  await verifierEcart(p2, nom, "notice d’âge et navigation", "#panneau-demande [data-etape=age] .notice", "#formulaire-demande .nav-etapes");
  await sansDebordement(p2, largeur, nom, "étape d’âge");
  await capture(p2, `${nom}-age`);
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

async function pageOubli(largeur, sombre, nom) {
  const ctx = await contexte(largeur, sombre);
  const page = await ctx.newPage();
  const reponse = await page.goto(`${ORIGINE}/connexion/oubli`, { waitUntil: "load" });
  verifier(reponse.status() === 200, `${nom} : /connexion/oubli se lit sans session`);
  verifier(await page.locator(".notice").count() === 1, `${nom} : une notice sur mot de passe oublié`);
  verifier(/code de réinitialisation/.test(await page.locator("main .notice").innerText()), `${nom} : la notice parle du code de réinitialisation`);
  verifier(await page.locator("form[action='/connexion/code-reinitialisation']").count() === 1, `${nom} : le formulaire du code est l’action principale`);
  verifier(await page.locator("a[href='/connexion/oubli/courriel']").count() === 1, `${nom} : lien discret vers le courriel`);
  verifier(await page.locator("a[href='/connexion/support']").count() === 1, `${nom} : lien discret vers le billet de support`);
  await verifierEcart(page, nom, "notice et champ identifiant", "main .notice", "form label.champ");
  await sansDebordement(page, largeur, nom, "/connexion/oubli");
  await capture(page, `${nom}-oubli`);
  await ctx.close();
}

async function pagesNotices(largeur, sombre, nom) {
  for (const [chemin, court, selecteur] of [
    ["/connexion/aide", "aide", "main .notice"],
    ["/connexion/code-reinitialisation", "code-reinitialisation", "main .notice"],
    ["/connexion/support", "support", "main .notice"],
    ["/connexion?acces=admin", "acces-admin", ".notice.acces-secours"],
  ]) {
    const ctx = await contexte(largeur, sombre);
    const page = await ctx.newPage();
    const reponse = await page.goto(`${ORIGINE}${chemin}`, { waitUntil: "load" });
    verifier(reponse.ok(), `${nom} : ${chemin} se lit`);
    verifier(await page.locator(selecteur).count() >= 1, `${nom} : notice sur ${court}`);
    const suivant = court === "acces-admin" ? "#formulaire-connexion label.champ" : "main form";
    await verifierEcart(page, nom, `notice et suite sur ${court}`, selecteur, suivant);
    if (court === "support") {
      await verifierEcart(page, nom, "groupe date et champ suivant", "form .date-naissance", "form .date-naissance + label.champ");
    }
    await sansDebordement(page, largeur, nom, chemin);
    await capture(page, `${nom}-${court}`);
    await ctx.close();
  }
}


async function ficheCodeReinitialisation() {
  const ctx = await contexte(1280, false);
  const page = await ctx.newPage();
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  await page.fill("#identifiant-connexion", env.DEMO_USER);
  await page.fill("#mot-connexion", env.DEMO_PASS);
  await page.click("#formulaire-connexion button[type=submit]");
  await page.waitForFunction(() => location.pathname === "/" && /#\/(membre|intervenant)\//.test(location.hash), null, { timeout: 20000 });
  await page.goto(`${ORIGINE}/#/intervenant/personnes/mathieu`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#admin-main, #code-reinitialisation, .zone-conformite", { timeout: 15000 });
  await page.locator("#code-reinitialisation").waitFor({ state: "visible", timeout: 15000 });
  await page.evaluate(() => {
    document.querySelectorAll(".zone-conformite details.replie[open]").forEach((d) => {
      if (d.id !== "code-reinitialisation") d.open = false;
    });
  });
  await page.locator("#code-reinitialisation > summary").click();
  await page.evaluate(() => document.querySelector("#code-reinitialisation")?.scrollIntoView({ block: "center", inline: "nearest" }));
  await attendre(200);
  verifier(await page.locator("[data-generer-code-reinit]").count() === 1, "1280 clair : action Générer un code de réinitialisation sur la fiche");
  verifier(/Générer un code de réinitialisation/.test(await page.locator("#code-reinitialisation").innerText()), "1280 clair : libellé de l’action");
  const cible = await page.locator("[data-generer-code-reinit]").boundingBox();
  verifier(cible && cible.height >= 44, `1280 clair : bouton d’au moins 44 px (${Math.round(cible?.height || 0)})`);
  await capture(page, "1280-clair-fiche-code-reinitialisation");
  await ctx.close();
}

try {
  for (const [largeur, sombre, nom] of VARIANTES) {
    await parcoursDemande(largeur, sombre, nom);
    await pagesPubliques(largeur, sombre, nom);
    await pageOubli(largeur, sombre, nom);
    await pagesNotices(largeur, sombre, nom);
  }
  await ficheCodeReinitialisation();
} finally {
  await navigateur.close();
  serveur.close();
}
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Avis, âge et pages publiques ok.");
