#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours : le répertoire du 211 dans Ressources (recherche, catégorie, Afficher plus,
   aucun débordement sur un téléphone), puis sa disparition quand le serveur n’en a pas.
   Les fiches sont fictives : /api/ressources-211 est simulée. Le 211 n’est jamais contacté.
   Usage : node e2e/repertoire-211.mjs [dossier-captures] */

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const CAPTURES = process.argv[2] || "";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const CATEGORIES = ["Aide alimentaire", "Logement", "Biens matériels"];
const REPERTOIRE = {
  disponible: true,
  genere_le: "2026-12-07T07:23:00.000Z",
  attribution: "Centre d’information et de référence (CIR) Québec et régions — 211",
  ressources: Array.from({ length: 26 }, (_, i) => ({
    id: `211-QBC${String(i).padStart(4, "0")}`,
    num: `QBC${String(i).padStart(4, "0")}`,
    nom: i === 0 ? "Dépannage fictif de Saint-Roch, point de service avec un nom vraiment très long pour tester le retour à la ligne" : `Ressource fictive ${i}`,
    categorie: CATEGORIES[i % 3],
    horaire: "Lun-ven 9 h-16 h",
    telephone: i % 4 === 0 ? "Aide alimentaire - famille 418-555-0100 poste 227" : "418-555-0100",
    lieu: `${i + 1}, rue Fictive, Québec, QC G1K 0A1`,
    acces: i === 0 ? "Autobus 800 ; arrêt Saint-Joseph" : "",
    avis: i === 1 ? "Fermé du 24 décembre au 2 janvier" : "",
    public: i === 2 ? "Femmes de 18 ans et plus, à Limoilou" : "Adultes à faible revenu",
    apporter: "Preuve de résidence",
    frais: "Gratuit",
    secteurs: "Québec (Ville)",
    maj: "2026-11-10",
    url: `https://www.211quebecregions.ca/record/QBC${String(i).padStart(4, "0")}`,
  })),
};

const serveur = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, { api = true, route = "#/membre/ressources" } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  const tiers = [];
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  page.on("request", (requete) => { if (!requete.url().startsWith(ORIGINE)) tiers.push(requete.url()); });
  await page.route("**/api/ressources-211", (r) => (api
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(REPERTOIRE) })
    : r.fulfill({ status: 404, body: "introuvable" })));
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme === "dark" ? "sombre" : "clair");
  await page.goto(`${ORIGINE}/index.html${route}`);
  return { page, contexte, tiers };
}

const OUTPUT = (page) => page.locator("[data-liste-211] .ressource-carte");

for (const [largeur, hauteur, theme] of [[1280, 900, "light"], [412, 915, "dark"], [320, 640, "light"]]) {
  const { page, contexte, tiers } = await ouvrir(largeur, hauteur, theme);
  const etiquette = `${largeur}px ${theme}`;
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  await page.waitForSelector("md-filter-chip");
  verifier(await OUTPUT(page).count() === 12, `${etiquette} : 12 fiches d’abord`);
  verifier(/^26 ressources$/.test((await page.locator("[data-compte-211]").textContent()).trim()), `${etiquette} : le compte annonce 26, sans « affichées »`);
  verifier(await page.locator("[data-compte-211]").getAttribute("aria-live") === "polite", `${etiquette} : le compte est annoncé`);
  const credit = await page.locator(".ressources-credit").textContent();
  verifier(/Centre d’information et de référence \(CIR\)/.test(credit) && /7 décembre 2026/.test(credit), `${etiquette} : le crédit CIR, une fois, avec la date en toutes lettres`);
  verifier(await page.locator(".repertoire-211").evaluate((el) => (el.textContent.match(/Centre d’information et de référence/g) || []).length) === 1, `${etiquette} : le crédit n’apparaît qu’une fois`);
  verifier(await page.locator(".repertoire-211 select, #categorie-211").count() === 0, `${etiquette} : plus de liste déroulante`);
  verifier(await page.locator(".ressource-carte", { hasText: "Soupe populaire" }).count() === 0, `${etiquette} : plus de fiche écrite à la main`);
  verifier(await page.locator(".bandeaux-ressources, .notice", { hasText: "Autres ressources" }).count() === 0, `${etiquette} : plus de bandeau 211`);
  verifier(await page.locator("button.ressources-211[data-composer-numero='211']").count() === 1, `${etiquette} : bouton « Appeler le 211 »`);
  verifier(/appelle avant d’y aller/.test(await page.locator(".repertoire-211").textContent()), `${etiquette} : texte usager tutoyé`);

  // Plus de rangée « Tout / catégories » : les filtres sont des questions, et rien de coché veut dire tout.
  verifier(await page.locator("md-filter-chip[data-categorie]").count() === 0, `${etiquette} : plus de rangée de catégories`);
  const questions = await page.locator(".affiner-titre").evaluateAll((l) => l.map((p) => p.textContent.trim()));
  verifier(questions[0] === "Quoi ?" && questions.includes("Pour qui ?") && questions.includes("Quand ?"), `${etiquette} : filtres en questions (${questions.join(" / ")})`);
  const quoi = await page.locator(".affiner-groupe").first().locator("md-filter-chip").evaluateAll((l) => l.map((p) => p.getAttribute("label").replace(/ \(\d+\)$/, "")));
  verifier(CATEGORIES.every((c) => quoi.includes(c)), `${etiquette} : les catégories sont des choix de « Quoi ? » (${quoi.join(" / ")})`);
  verifier(await page.locator("md-filter-chip[data-precis][selected]").count() === 0 && await OUTPUT(page).count() === 12, `${etiquette} : rien de coché, tout s’affiche`);
  verifier(await page.locator("[data-precis-effacer]").isVisible() && await page.locator("[data-precis-effacer]").isDisabled(), `${etiquette} : « Réinitialiser les filtres » visible, inactif tant que rien n’est choisi`);
  if (largeur < 480) {
    const hauteurs = await page.locator(".affiner-groupe md-chip-set").evaluateAll((l) => l.map((c) => Math.round(c.getBoundingClientRect().height)));
    verifier(hauteurs.every((h) => h <= 48), `${etiquette} : téléphone, une ligne par question qui défile de côté (${hauteurs.join(", ")} px)`);
  }
  verifier(await page.locator(".ressources-affiner md-filter-chip[data-precis]").filter({ visible: true }).count() >= 1 && await page.locator(".ressources-affiner summary").count() === 0, `${etiquette} : les filtres lus dans les fiches sont visibles d’emblée, sans « Affiner » à ouvrir`);

  await page.click("[data-plus-211]");
  verifier(await OUTPUT(page).count() === 24, `${etiquette} : Voir plus ajoute des fiches`);
  await page.click("[data-plus-211]");
  verifier(await OUTPUT(page).count() === 26 && await page.locator("[data-plus-211]").isHidden(), `${etiquette} : tout est là, le bouton disparaît`);

  await page.fill("#recherche-211", "limoilou FEMMES");
  verifier(await OUTPUT(page).count() === 1, `${etiquette} : la recherche ignore accents et majuscules`);
  verifier(await page.locator("#recherche-211").evaluate((el) => el === document.activeElement), `${etiquette} : le focus reste dans la recherche`);
  await page.press("#recherche-211", "Enter");
  verifier(await OUTPUT(page).count() === 1, `${etiquette} : Entrée dans la recherche ne change rien`);
  await page.fill("#recherche-211", "");
  await page.locator("md-filter-chip[data-precis='cat:Logement']").click();
  await page.waitForTimeout(150);
  verifier(await OUTPUT(page).count() === 9, `${etiquette} : le choix Logement`);
  verifier(/^9 ressources : Logement$/.test((await page.locator("[data-compte-211]").textContent()).trim()), `${etiquette} : le compte suit le filtre`);
  await page.fill("#recherche-211", "zzz");
  verifier(await page.locator("[data-liste-211] .empty-state", { hasText: "Essaie un autre mot" }).count() === 1, `${etiquette} : message tutoyé quand rien ne correspond`);
  await page.fill("#recherche-211", "");
  await page.locator("md-filter-chip[data-precis='cat:Logement']").click();
  await page.waitForTimeout(150);
  verifier(await OUTPUT(page).count() === 12, `${etiquette} : décocher revient à tout`);
  await page.locator("md-filter-chip[data-precis='cat:Logement']").click();
  await page.fill("#recherche-211", "fictive");
  await page.waitForTimeout(150);
  verifier(await page.locator("[data-precis-effacer]").isEnabled(), `${etiquette} : un choix fait, le bouton s’active`);
  await page.locator("[data-precis-effacer]").click();
  await page.waitForTimeout(150);
  verifier(await page.locator("md-filter-chip[data-precis][selected]").count() === 0 && await page.inputValue("#recherche-211") === "" && await OUTPUT(page).count() === 12 && await page.locator("[data-precis-effacer]").isDisabled(), `${etiquette} : « Réinitialiser » efface choix et recherche`);

  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; if (e.scrollLeft > 0) e.scrollLeft = 0; }); });

  // Fiche compacte.
  const carte = OUTPUT(page).first();
  // « Appeler » ouvre le Téléphone d’Unira (data-composer-numero), jamais un lien tel:.
  const appel = carte.locator("button.btn-appeler[data-composer-numero]");
  verifier(await appel.count() === 1, `${etiquette} : le numéro appelle dans le Téléphone d’Unira`);
  verifier(await appel.evaluate((el) => el.classList.contains("primary")), `${etiquette} : Appeler est l’action principale`);
  verifier(await carte.locator("[data-lieu-carte]").count() === 1, `${etiquette} : Voir sur la carte`);
  verifier(await carte.locator(".btn-copier").count() === 0, `${etiquette} : pas de « Copier » sur la fiche compacte`);
  verifier(await page.locator('a[href^="tel:"]').count() === 0, `${etiquette} : aucun lien tel:`);
  const hauteurCarte = (await carte.boundingBox()).height;
  if (largeur < 600) verifier(hauteurCarte < hauteur * 0.8, `${etiquette} : la fiche ne prend pas tout l’écran (${Math.round(hauteurCarte)} px sur ${hauteur})`);
  // « Voir les détails » ouvre la fenêtre partagée.
  await carte.locator("[data-details-211]").click();
  await page.waitForSelector("#details-211[open]", { state: "attached" });
  verifier(await page.locator("#details-211 .detail-211-section").count() >= 1, `${etiquette} : la fenêtre de détails s’ouvre`);
  await page.locator("#details-211 [data-feuille-fermer]").click();
  await page.waitForTimeout(400);
  const petits = await page.evaluate(() => [...document.querySelectorAll(".ressource-carte .btn, md-filter-chip")].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 31 && r.width > 0; }).length);
  verifier(petits === 0, `${etiquette} : aucune cible trop petite`);
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  verifier(!deborde, `${etiquette} : aucun débordement horizontal`);
  verifier(tiers.length === 0, `${etiquette} : aucune requête hors du domaine (${tiers.join(", ")})`);
  verifier(!/Près d’ici/.test(await page.locator("#titre").textContent()) && /Ressources/.test(await page.locator("#titre").textContent()), `${etiquette} : le titre est Ressources`);
  if (CAPTURES) {
    await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; if (e.scrollLeft > 0) e.scrollLeft = 0; }); });
    await page.screenshot({ path: join(CAPTURES, `ressources-${largeur}-${theme}.png`) });
    if (largeur < 600) {
      await carte.locator("[data-details-211]").click();
      await page.waitForTimeout(300);
      await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; if (e.scrollLeft > 0) e.scrollLeft = 0; }); });
      await page.screenshot({ path: join(CAPTURES, `ressources-${largeur}-${theme}-detail.png`) });
    }
  }
  await contexte.close();
}

{
  const { page, contexte } = await ouvrir(1280, 800, "light", { route: "#/intervenant/personnes/mathieu/ressources" });
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  verifier(await page.locator("form[data-action='mini-liste'] [data-repertoire-211], form[data-action='mini-liste'] input[type=search]").count() === 0, "intervenant : la recherche est hors du formulaire de la mini-liste");
  verifier(/appelez avant d’y envoyer la personne/.test(await page.locator(".repertoire-211").textContent()), "intervenant : texte vouvoyé");
  verifier(await page.locator("input[name='ressource'][form='mini-liste']").count() === 12, "intervenant : une case de mini-liste par fiche");
  await page.locator("input[name='ressource']").nth(0).check();
  await page.locator("input[name='ressource']").nth(2).check();
  await page.click("form#mini-liste button[type=submit]");
  await page.waitForTimeout(400);
  verifier(await page.locator(".toast, [role=status]", { hasText: "Mini-liste envoyée" }).count() >= 1, "intervenant : la mini-liste part avec des fiches du 211");
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, "intervenant-mini-liste-1280.png") });
  await contexte.close();
}

for (const [largeur, hauteur] of [[1280, 800], [390, 844]]) {
  const { page, contexte } = await ouvrir(largeur, hauteur, "light", { route: "#/intervenant/ressources" });
  const etiquette = `intervenant ${largeur}px`;
  await page.waitForSelector("[data-liste-211] .ressource-carte");
  verifier(page.url().endsWith("#/intervenant/ressources"), `${etiquette} : Ressources s’ouvre sans choisir d’usager`);
  verifier(await page.locator("#titre").textContent().then((t) => /Ressources/.test(t)), `${etiquette} : le titre est Ressources`);
  verifier(await page.locator("input[name='ressource']").count() === 0, `${etiquette} : pas de cases de mini-liste sans usager`);
  verifier(await page.locator("a[href='#/intervenant/tableau']", { hasText: "dossier d’un usager" }).count() === 1, `${etiquette} : renvoi vers le dossier pour la mini-liste`);
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  verifier(!deborde, `${etiquette} : aucun débordement horizontal`);
  if (largeur > 600) {
    verifier(await page.locator("nav a[href='#/intervenant/ressources']").count() > 0, `${etiquette} : Ressources est dans le menu de l’intervenant`);
  }
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, `intervenant-ressources-${largeur}.png`) });
  await contexte.close();
}

{
  const { page, contexte } = await ouvrir(412, 915, "light", { api: false });
  await page.waitForFunction(() => document.querySelector("[data-repertoire-211] .notice"));
  verifier(await page.locator("button.ressources-211[data-composer-numero='211']").count() === 1 && /Appelle le 211/.test(await page.locator(".repertoire-211").textContent()), "sans répertoire côté serveur : un message honnête et le bouton « Appeler le 211 »");
  if (CAPTURES) await page.screenshot({ path: join(CAPTURES, "ressources-412-sans-repertoire.png") });
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (echecs) {
  console.log(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("Répertoire du 211 : tout est conforme.");
