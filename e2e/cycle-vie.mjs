#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Cycle de vie d’un compte avec une horloge simulée, dans un vrai navigateur :
   inscription avec l’étape « Personne de confiance », rappel, désactivation, restauration,
   pause qui gèle le décompte, archivage (facturation arrêtée), restauration depuis l’archive
   avec l’organisme, et avis envoyés à l’équipe active seulement.
   Nécessite playwright-core (ou playwright) et un navigateur. N’est pas lancé par `node --test`.
   Usage : node e2e/cycle-vie.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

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

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

const JOUR = 86400000;
const T0 = new Date("2026-12-07T10:00:00");

const contexte = await navigateur.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const page = await contexte.newPage();
page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
await page.clock.install({ time: T0 });
await page.goto(`${ORIGINE}/index.html#/intervenant/tableau`);
await page.waitForSelector("#liste-usagers");
await page.clock.pauseAt(new Date(T0.getTime() + 60000));

// Horloge simulée : l’heure du système avance d’un coup, sans déclencher les minuteries,
// puis la fenêtre reprend le focus, ce qui relance l’évaluation du cycle. (Le minuteur de
// session, lui, fermerait la session après des jours : ce parcours le laisse dormir.)
async function avancerA(jours) {
  await page.clock.setSystemTime(new Date(T0.getTime() + jours * JOUR + 60000));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}
const etat = () => page.getAttribute("#zone-compte", "data-etat-cycle");
const nbAvis = () => page.evaluate(() => {
  const resume = [...document.querySelectorAll("#zone-compte summary")].find((s) => s.textContent.startsWith("Avis envoyés"));
  return resume ? Number(resume.textContent.match(/\((\d+)\)/)[1]) : 0;
});

// Données de départ : une pastille par état
const pastilles = await page.$$eval(".carte-usager", (cartes) => Object.fromEntries(cartes.map((c) => [c.querySelector(".carte-usager-nom").textContent, c.querySelector(".pastille-cycle")?.textContent || "Actif"])));
verifier(pastilles["Noémie Côté"] === "Désactivé" && pastilles["Jean-Marc Pelletier"] === "Archivé" && pastilles["Aïcha Diallo"] === "En pause" && pastilles["Mathieu Bérubé"] === "Actif", `pastilles de la liste : ${JSON.stringify(pastilles)}`);
const zoneEntree = await page.textContent(".entree-usagers");
verifier(!await page.$("#reglages-cycle") && !/Inactivité des comptes|Comptes facturés/.test(zoneEntree), "les délais d’inactivité et la facturation restent hors de l’espace de l’organisme");

// Inscription : étape « Personne de confiance », qu’on peut passer
await page.click("#ouvrir-ajout-usager");
await page.fill("#usager-prenom", "Line");
await page.fill("#usager-nom", "Gagné");
await page.click("#ajout-usager button[type=submit]");
await page.waitForSelector("#etape-confiance");
verifier(await page.textContent("#confiance-titre") === "Personne de confiance", "l’inscription passe par l’étape « Personne de confiance »");
await page.click("[data-confiance-plus-tard]");
await page.waitForSelector("#zone-compte");
verifier(await etat() === "actif", "après « Plus tard », le compte est actif");
verifier(/Aucune/.test(await page.textContent(".compte-faits")), "sans personne de confiance : « Aucune »");
await page.click("[data-compte-ouvrir=confiance]");
await page.fill("#zone-compte [name=prenom]", "Josée");
await page.fill("#zone-compte [name=nomFamille]", "Gagné");
await page.fill("#zone-compte [name=telephone]", "418 555-0110");
await page.click("#zone-compte button[type=submit]");
await page.waitForFunction(() => /Josée Gagné/.test(document.querySelector(".compte-faits")?.textContent));
verifier(true, "la personne de confiance s’ajoute ensuite depuis le dossier");
const url = page.url();

// Jour 151 : rappel à l’équipe, toujours actif
await avancerA(151);
await page.waitForFunction(() => /Désactivation prévue/.test(document.querySelector("#zone-compte")?.textContent));
verifier(await etat() === "actif" && await nbAvis() === 1, "jour 151 : rappel envoyé, compte encore actif");

// Jour 181 : désactivé, Restaurer
await avancerA(181);
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "desactive");
verifier(await page.isVisible("[data-restaurer-compte]"), "jour 181 : désactivé, bouton Restaurer");
verifier(await page.locator(".zone-acces").count() === 0, "désactivé : les zones de travail se retirent");
const avisUrl = await page.evaluate(() => [...document.querySelectorAll(".liste-avis a")][0].getAttribute("href"));
await page.goto(`${ORIGINE}/index.html${avisUrl}`);
await page.waitForSelector(".avis-courriel");
const entete = await page.textContent(".avis-entete");
verifier(/Samira Nguyen/.test(entete) && !/Étienne Roy/.test(entete), `avis à l’équipe active seulement : ${entete.replace(/\s+/g, " ").trim()}`);
verifier(/désactivé/.test(await page.textContent("#avis-objet")), "l’avis de désactivation porte l’objet attendu");
await page.goto(url);
await page.waitForSelector("[data-restaurer-compte]");
await page.click("[data-restaurer-compte]");
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "actif");
verifier(true, "Restaurer, en un geste, remet le compte actif");

// Pause : le décompte gèle
await page.click("[data-compte-ouvrir=pause]");
await page.selectOption("[name=motif]", "therapie");
await page.click("#zone-compte button[type=submit]");
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "pause");
await avancerA(181 + 400);
await page.waitForTimeout(50);
verifier(await etat() === "pause", "400 jours plus tard, la pause tient : le décompte est gelé");
await page.click("[data-reprendre-compte]");
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "actif");
verifier(true, "Reprendre lève la pause");

// Archivage : 180 jours puis 12 mois
await avancerA(181 + 400 + 181 + 366);
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "archive");
verifier(/Facturation arrêtée/.test(await page.textContent("#zone-compte")), "archivé : facturation arrêtée");
await page.fill("[name=code]", "000000");
await page.click("#zone-compte button[type=submit]");
await page.waitForSelector(".field-error:not([hidden])");
verifier(await etat() === "archive", "un mauvais code ne restaure pas l’archive");
await page.fill("[name=code]", "482913");
await page.click("#zone-compte button[type=submit]");
await page.waitForFunction(() => document.querySelector("#zone-compte")?.dataset.etatCycle === "actif");
verifier(true, "depuis l’archive, la coordination de l’organisme restaure");

// Côté usager : un compte désactivé ou archivé ne mène qu’à « Retrouver mon accès »
await page.goto(`${ORIGINE}/index.html#/membre/accueil`);
await page.waitForSelector("#compte-suspendu");
const choix = await page.$$eval("#compte-suspendu [data-recuperation]", (boutons) => boutons.map((b) => b.textContent));
verifier(choix.join(" | ") === "Avec un·e intervenant·e | Avec ma personne de confiance", `usager bloqué : seulement les deux choix de récupération (${choix.join(" | ")})`);
const pageRecup = await page.textContent("#compte-suspendu");
verifier(!/Sophie|Josée|Tremblay|Gagné/.test(pageRecup), "l’écran de récupération n’affiche jamais le nom de la personne de confiance");

await navigateur.close();
serveur.close();
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Tout est bon.");
