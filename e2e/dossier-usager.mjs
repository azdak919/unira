#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Espace intervenant, tiers et organisme : tout part d’un usager choisi, dans un vrai navigateur.
   Sans usager : seulement la liste et l’organisme. Avec un usager : son nom dans l’en-tête, un menu limité
   à ce qu’il a partagé, aucune trace d’un autre usager, lien profond, Précédent, refus d’une action
   visant un autre usager. Nécessite playwright (ou playwright-core). N’est pas lancé par `node --test`.
   Usage : node e2e/dossier-usager.mjs
           CAPTURES=/chemin node e2e/dossier-usager.mjs   (enregistre aussi les captures)
           ORIGINE=https://unira.le-radar.ca node e2e/dossier-usager.mjs   (contre un site déployé) */

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const CAPTURES = process.env.CAPTURES || "";
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

let serveur = null;
let ORIGINE = process.env.ORIGINE || "";
if (!ORIGINE) {
  serveur = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const cible = normalize(join(RACINE, rel));
    if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
    res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
    res.end(readFileSync(cible));
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
}
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

const NOMS = ["Mathieu Bérubé", "Alexis Fortin", "Aïcha Diallo", "Noémie Côté", "Jean-Marc Pelletier"];

async function ouvrir(largeur, theme, hash) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: largeur < 600 ? 900 : 800 }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur === "dark" ? "sombre" : "clair"), theme);
  await page.goto(`${ORIGINE}/index.html#/${hash}`);
  await page.waitForSelector("#admin-main > *");
  await page.waitForTimeout(500);
  return { contexte, page };
}
const capture = async (page, nom) => { if (CAPTURES) { await page.waitForTimeout(500); await page.screenshot({ path: join(CAPTURES, `${nom}.png`) }); } };
const debordement = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const menuDossier = (page) => page.locator(".nav-groupe-dossier a").evaluateAll((liens) => liens.map((lien) => lien.getAttribute("title")));
const menuOuvert = (page) => page.locator(".nav-groupe-dossier a:not(.nav-bloque)").evaluateAll((liens) => liens.map((lien) => lien.getAttribute("title")));
const menuBloque = (page) => page.locator(".nav-groupe-dossier a.nav-bloque").evaluateAll((liens) => liens.map((lien) => lien.getAttribute("title")));
const menuOrganisme = (page) => page.locator(".nav-groupe:not(.nav-groupe-dossier) a").evaluateAll((liens) => liens.map((lien) => lien.getAttribute("title")));
const hash = (page) => page.evaluate(() => location.hash);

for (const [largeur, theme] of [[1280, "light"], [1280, "dark"], [412, "light"], [412, "dark"]]) {
  const etiquette = `${largeur}-${theme === "dark" ? "sombre" : "clair"}`;
  const desktop = largeur >= 1000;

  // ---- sans usager : seulement la liste et l’organisme
  {
    const { contexte, page } = await ouvrir(largeur, theme, "intervenant/tableau");
    verifier((await menuDossier(page)).length === 0, `${etiquette} sans usager : aucun menu de dossier`);
    verifier(await page.locator("#bandeau-usager").isHidden(), `${etiquette} sans usager : pas de bandeau`);
    verifier((await menuOrganisme(page)).join() === "Usagers,Formulaires,Ressources,Support", `${etiquette} sans usager : menu de l’organisme seulement (${await menuOrganisme(page)})`);
    verifier(await page.locator(".carte-usager").count() === 5, `${etiquette} sans usager : la liste des usagers`);
    verifier(!(await debordement(page)), `${etiquette} sans usager : pas de débordement`);
    await capture(page, `intervenant-sans-usager-${etiquette}`);
    await contexte.close();
  }

  // ---- anciennes adresses transversales : retour au choix de l’usager
  if (desktop && theme === "light") {
    for (const ancien of ["agenda", "acces", "papiers", "papiers/courrier", "personnes", "personnes/demarches", "demarches", "support/perte"]) {
      const { contexte, page } = await ouvrir(largeur, theme, `intervenant/${ancien}`);
      const attendu = ancien === "support/perte" ? "#/intervenant/support/perte" : "#/intervenant/tableau";
      verifier(await hash(page) === attendu, `ancienne adresse ${ancien} : ${await hash(page)}`);
      await contexte.close();
    }
  }

  // ---- avec un usager : nom en en-tête, menu limité, rien d’un autre usager
  {
    const { contexte, page } = await ouvrir(largeur, theme, "intervenant/personnes/mathieu");
    verifier(/Mathieu Bérubé/.test(await page.locator("#bandeau-usager").innerText()), `${etiquette} avec usager : le nom est dans l’en-tête`);
    verifier(await page.locator("#bandeau-usager").isVisible(), `${etiquette} avec usager : bandeau visible`);
    const menu = await menuDossier(page);
    verifier(["Dossier", "Agenda", "Courrier et documents", "Démarches", "Accès"].every((x) => menu.includes(x)), `${etiquette} avec usager : modules partagés (${menu})`);
    verifier((await menuOrganisme(page)).join() === "Usagers,Formulaires,Ressources,Support", `${etiquette} avec usager : l’organisme reste à part`);
    if (desktop) verifier(/Mathieu Bérubé/.test(await page.locator(".nav-groupe-dossier .nav-groupe-titre").innerText()), `${etiquette} avec usager : le groupe du dossier porte son nom`);
    verifier(!(await debordement(page)), `${etiquette} avec usager : pas de débordement`);
    await capture(page, `intervenant-avec-usager-${etiquette}`);

    // chaque partie du dossier : jamais un autre usager
    for (const partie of ["", "/agenda", "/papiers/courrier", "/papiers/documents", "/demarches", "/acces", "/ressources", "/perte", "/parcours"]) {
      await page.goto(`${ORIGINE}/index.html#/intervenant/personnes/mathieu${partie}`);
      await page.waitForTimeout(350);
      if (partie === "/papiers/documents") {
        const verrou = page.locator("#admin-main input[type=password]");
        if (await verrou.count()) { await verrou.fill("demo"); await page.locator("#admin-main form button[type=submit], #admin-main form .btn.primary").first().click().catch(() => {}); await page.waitForTimeout(300); }
      }
      const texte = await page.locator("#admin-main").innerText();
      const autres = NOMS.filter((nom) => nom !== "Mathieu Bérubé" && texte.includes(nom));
      verifier(autres.length === 0, `${etiquette} dossier${partie || " (aperçu)"} : aucun autre usager (${autres})`);
      verifier(await page.locator("#admin-main select[name=personne], #admin-main #filtre-personne, #admin-main #filtre-agenda").count() === 0, `${etiquette} dossier${partie || " (aperçu)"} : aucun choix de personne`);
    }
    await contexte.close();
  }

  // ---- changer d’usager : retour au choix, autre dossier, autre menu, Précédent
  {
    const { contexte, page } = await ouvrir(largeur, theme, "intervenant/personnes/mathieu/agenda");
    await page.locator("#bandeau-usager .bandeau-changer").click();
    await page.waitForSelector(".carte-usager");
    verifier(await hash(page) === "#/intervenant/tableau", `${etiquette} changer : retour à la liste`);
    verifier((await menuDossier(page)).length === 0, `${etiquette} changer : plus de menu de dossier`);
    await capture(page, `intervenant-changer-liste-${etiquette}`);
    await page.locator(".carte-usager", { hasText: "Alexis Fortin" }).click();
    await page.waitForSelector("#bandeau-usager:not([hidden])");
    verifier(await hash(page) === "#/intervenant/personnes/alexis", `${etiquette} changer : lien profond de l’autre usager`);
    verifier(/Alexis Fortin/.test(await page.locator("#bandeau-usager").innerText()), `${etiquette} changer : le nom change dans l’en-tête`);
    const menu = await menuOuvert(page);
    verifier(!menu.includes("Agenda") && !menu.includes("Courrier et documents") && menu.includes("Accès"), `${etiquette} changer : le menu suit l’autre usager (${menu})`);
    verifier((await menuBloque(page)).includes("Agenda"), `${etiquette} changer : un module non partagé reste dans le menu, bloqué`);
    const texte = await page.locator("#admin-main").innerText();
    verifier(!texte.includes("Mathieu Bérubé"), `${etiquette} changer : rien de l’usager précédent`);
    await capture(page, `intervenant-apres-changement-${etiquette}`);
    await page.goBack();
    await page.waitForSelector(".carte-usager");
    verifier(await hash(page) === "#/intervenant/tableau", `${etiquette} Précédent : la liste`);
    await page.goBack();
    await page.waitForSelector("#bandeau-usager:not([hidden])");
    verifier(await hash(page) === "#/intervenant/personnes/mathieu/agenda" && /Mathieu Bérubé/.test(await page.locator("#bandeau-usager").innerText()), `${etiquette} Précédent : le dossier précédent (${await hash(page)})`);
    await contexte.close();
  }

  // ---- une partie fermée par l’usager : refus, même par lien profond
  {
    const { contexte, page } = await ouvrir(largeur, theme, "intervenant/personnes/alexis/agenda");
    const refus = await page.locator("#admin-main").innerText();
    verifier(/Accès non accordé/.test(refus) && !/Rendez-vous/.test(refus), `${etiquette} partie fermée : refus par lien profond`);
    verifier(await page.locator('#admin-main a:has-text("Demander l’accès")').count() === 1, `${etiquette} partie fermée : l’action Demander l’accès est offerte`);
    verifier((await menuBloque(page)).includes("Agenda") && !(await menuOuvert(page)).includes("Agenda"), `${etiquette} partie fermée : marquée bloquée dans le menu`);
    await capture(page, `intervenant-acces-ferme-${etiquette}`);
    await contexte.close();
  }
}

// ---- une action ne vise jamais un autre usager que celui du dossier
{
  const { contexte, page } = await ouvrir(1280, "light", "intervenant/personnes/mathieu/agenda");
  const enregistre = (objet) => page.evaluate((texte) => [sessionStorage, localStorage].some((magasin) => Object.keys(magasin).some((cle) => (magasin.getItem(cle) || "").includes(texte))), objet);
  const planifier = async (objet, jour, detourner) => {
    // Planifier s’ouvre dans une fenêtre, depuis le bouton de l’agenda.
    await page.locator("#admin-main [data-agenda-planifier]").first().click();
    await page.waitForSelector("#planifier-rencontre", { state: "visible" });
    if (detourner) await page.locator("#planifier-rencontre input[name=personne]").evaluate((champ) => { champ.value = "alexis"; });
    await page.fill("#rdv-objet", objet);
    await page.fill("#rdv-date", jour);
    await page.locator("#planifier-rencontre button[type=submit]").click();
    await page.waitForTimeout(400);
  };
  // Témoin : le même geste, sans détournement, s’enregistre chez l’usager du dossier.
  await planifier("Rendez-vous légitime", "2026-12-21", false);
  verifier(await enregistre("Rendez-vous légitime"), "témoin : le rendez-vous du dossier s’enregistre");
  // Champ falsifié vers un autre usager : refusé, rien n’est écrit.
  await planifier("Rendez-vous détourné", "2026-12-22", true);
  verifier(!(await enregistre("Rendez-vous détourné")), "action détournée vers un autre usager : refusée, rien d’enregistré");
  await contexte.close();
}

await navigateur.close();
serveur?.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est conforme.");
process.exit(echecs ? 1 : 0);
