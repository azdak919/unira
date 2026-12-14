#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Agenda : liste d’abord, semaine et mois, fiche et planification par-dessus la page.
   Usage : node e2e/agenda.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

// Un autre jour qu’aujourd’hui (aujourd’hui s’affiche en cartes) : demain, selon l’horloge du navigateur.
const demain = (page) => page.evaluate(() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
});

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

async function ouvrir(largeur, hauteur, theme, route) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    colorScheme: theme,
    hasTouch: largeur < 600,
    isMobile: largeur < 600,
  });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme === "dark" ? "sombre" : "clair");
  await page.goto(`${ORIGINE}/index.html${route}`);
  await page.waitForSelector(".agenda-vue");
  await page.waitForTimeout(200);
  return { contexte, page };
}

console.log("Navigateur : chromium");

for (const [largeur, hauteur] of [[1280, 900], [412, 915]]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, "light", "#/membre/agenda");
  const titre = `${largeur} px :`;
  verifier(await page.locator(".agenda-vue").getAttribute("data-mode") === "liste", `${titre} la liste est la vue par défaut`);
  const premierGroupe = page.locator(".agenda-groupe").first();
  verifier((await premierGroupe.locator(".agenda-jour-titre").innerText()).startsWith("Aujourd’hui"), `${titre} aujourd’hui vient en premier`);
  verifier(await premierGroupe.locator("[data-rejoindre]").count() >= 1, `${titre} « Rejoindre la rencontre » est dans la carte d’aujourd’hui`);
  verifier(await page.locator("#planifier-replie").count() === 0, `${titre} plus de formulaire déplié dans la colonne`);
  verifier(await page.locator(".agenda-rangee .agenda-genre").first().innerText() !== "", `${titre} le genre se lit en mots`);
  const largeurListe = await page.locator(".agenda-liste").evaluate((el) => el.getBoundingClientRect().width);
  verifier(largeurListe <= 46 * 16 + 1, `${titre} la liste ne s’étire pas (${Math.round(largeurListe)} px)`);

  // Fiche par-dessus la page, Échap la ferme et le focus revient à la ligne.
  const ligne = page.locator(".agenda-rangee").first();
  const idLigne = await ligne.getAttribute("id");
  await ligne.click();
  await page.waitForSelector("#agenda-fenetre[open]");
  verifier((await page.locator("#agenda-fenetre-titre").innerText()).length > 0, `${titre} la fiche porte le titre de l’élément`);
  if (largeur < 600) {
    await page.waitForTimeout(350);
    const boite = await page.locator("#agenda-fenetre").boundingBox();
    verifier(Math.abs(boite.y + boite.height - hauteur) <= 1, `${titre} la fiche est une feuille du bas`);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector("#agenda-fenetre:not([open])", { state: "attached" });
  verifier(await page.evaluate(() => document.activeElement?.id) === idLigne, `${titre} le focus revient sur la ligne`);

  // Planifier : la fenêtre s’ouvre, le formulaire ajoute la rencontre.
  await page.locator("[data-agenda-planifier]").click();
  await page.waitForSelector("#agenda-fenetre[open] #planifier-rencontre");
  verifier(await page.locator("#agenda-fenetre #planifier-rencontre h2").count() === 0, `${titre} un seul titre dans la fenêtre`);
  await page.fill("#rdv-objet", "Rencontre de test agenda");
  await page.fill("#rdv-date", await demain(page));
  await page.selectOption("#rdv-heure", "14:00");
  await page.locator("#planifier-rencontre button[type=submit]").click();
  await page.waitForSelector("#agenda-fenetre:not([open])", { state: "attached" });
  const nouvelle = page.locator(".agenda-rangee", { hasText: "Rencontre de test agenda" });
  verifier(await nouvelle.count() === 1, `${titre} la rencontre planifiée apparaît dans la liste`);
  verifier(await page.evaluate(() => document.activeElement?.classList.contains("agenda-rangee")), `${titre} le focus va sur la nouvelle ligne`);

  // Semaine : du lundi au dimanche.
  await page.locator("[data-agenda-mode=semaine]").click();
  const jours = await page.locator(".agenda-semaine-jour").count();
  verifier(jours === 7, `${titre} la semaine a sept jours`);
  verifier((await page.locator(".agenda-semaine-titre").first().innerText()).startsWith("lun."), `${titre} la semaine commence le lundi`);
  verifier(await page.locator(".agenda-semaine-titre", { hasText: "sam." }).count() === 1, `${titre} la fin de semaine est affichée`);

  // Mois : rond pour un rendez-vous, carré pour une échéance.
  await page.locator("[data-agenda-mode=mois]").click();
  verifier(await page.locator(".agenda-grille .agenda-marque-rdv").count() > 0, `${titre} le mois marque les rendez-vous`);
  const formes = await page.locator(".agenda-legende .agenda-marque").evaluateAll((els) => els.map((el) => getComputedStyle(el).borderRadius));
  verifier(formes.length === 2 && formes[0] !== formes[1], `${titre} rendez-vous et échéance ont deux formes`);
  verifier(await page.locator(".agenda-jour[aria-current=date]").count() === 1, `${titre} aujourd’hui est annoncé au lecteur d’écran`);
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(1280, 900, "dark", "#/intervenant/personnes/mathieu/agenda");
  verifier(await page.locator(".agenda-vue").getAttribute("data-mode") === "liste", "intervenant : la liste est la vue par défaut");
  await page.locator(".agenda-rangee").first().click();
  await page.waitForSelector("#agenda-fenetre[open]");
  verifier(await page.locator("#agenda-fenetre [data-reporter-rdv]").count() === 1, "intervenant : la fiche garde « Reporter d’une semaine »");
  const avant = await page.locator("#agenda-fenetre .agenda-faits").innerText();
  await page.locator("#agenda-fenetre [data-reporter-rdv]").click();
  await page.waitForTimeout(150);
  verifier(await page.locator("#agenda-fenetre[open]").count() === 1, "intervenant : la fiche reste ouverte après l’action");
  verifier(await page.locator("#agenda-fenetre .agenda-faits").innerText() !== avant, "intervenant : la fiche montre la nouvelle date");
  await page.locator("#agenda-fenetre [data-fermer-agenda]").click();
  await page.locator("[data-agenda-planifier]").click();
  await page.waitForSelector("#agenda-fenetre[open] #planifier-rencontre");
  verifier(await page.locator("#agenda-fenetre input[name=personne]").inputValue() === "mathieu", "intervenant : la rencontre vise l’usager du dossier");
  await contexte.close();
}

// Accueil : toute la semaine dans la carte Calendrier ; « Voir plus » si la page défilerait.
async function ouvrirAccueil(largeur, hauteur) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  // La carte montre le reste de la semaine (jusqu’à dimanche) : un samedi, il n’y reste que deux jours.
  // On se place au lundi de la semaine courante, 8 h 00, pour voir toute la semaine du scénario.
  const lundi = new Date();
  lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
  lundi.setHours(8, 0, 0, 0);
  await page.clock.setFixedTime(lundi);
  await page.goto(`${ORIGINE}/index.html#/membre/accueil`);
  await page.waitForSelector("#calendrier-apercu .calendrier-groupes");
  await page.waitForTimeout(300);
  return { contexte, page };
}
{
  // 1280 × 640 : sans les cartes d’action, la semaine tient à 800 px de haut ; on teste un écran bas.
  const { contexte, page } = await ouvrirAccueil(1280, 640);
  const total = await page.locator("#calendrier-apercu .calendrier-liste > li").count();
  const visibles = () => page.locator("#calendrier-apercu .calendrier-liste > li:visible").count();
  verifier(total >= 4, `accueil : toute la semaine est dans la carte (${total})`);
  verifier(await visibles() < total, "accueil 1280 × 640 : seules les premières lignes tiennent sans défilement");
  const bouton = page.locator("#cal-plus");
  verifier(await bouton.isVisible(), "accueil : « Voir plus » apparaît");
  verifier(/^Voir plus \(\d+\)$/.test(await bouton.innerText()), "accueil : « Voir plus » dit combien il en reste");
  const basContenu = await page.evaluate(() => Math.max(...[...document.querySelector(".accueil-grille").children].map((el) => el.getBoundingClientRect().bottom)));
  verifier(basContenu <= 640, `accueil : la page ne défile pas (${Math.round(basContenu)} px)`);
  await bouton.click();
  await page.waitForTimeout(150);
  verifier(await visibles() === total, "accueil : « Voir plus » déplie toute la semaine sur place");
  verifier(await page.locator("#cal-plus").getAttribute("aria-expanded") === "true" && (await page.locator("#cal-plus").innerText()) === "Voir moins", "accueil : le bouton devient « Voir moins »");
  verifier(await page.evaluate(() => document.activeElement?.id) === "cal-plus", "accueil : le focus reste sur le bouton");
  const heures = await page.locator("#calendrier-apercu .calendrier-heure").evaluateAll((els) => els.filter((el) => el.textContent.trim()).map((el) => Math.round(el.getBoundingClientRect().right)));
  verifier(new Set(heures).size === 1, "accueil : les heures sont alignées à droite");
  const marques = await page.locator("#calendrier-apercu .calendrier-ruban .calendrier-marque").count();
  verifier(marques >= 3, "accueil : les jours occupés portent une marque dans la bande");
  await contexte.close();
}
{
  const { contexte, page } = await ouvrirAccueil(412, 915);
  const total = await page.locator("#calendrier-apercu .calendrier-liste > li").count();
  verifier(await page.locator("#calendrier-apercu .calendrier-liste > li:visible").count() === total, "accueil 412 : toute la semaine est visible");
  verifier(await page.locator("#cal-plus").isHidden(), "accueil 412 : pas de « Voir plus »");
  await contexte.close();
}

// Le « où » partout : liste de l’agenda, carte de l’accueil, et « Prochains rendez-vous » du dossier.
{
  const { contexte, page } = await ouvrir(1280, 900, "light", "#/membre/agenda");
  const sansLieu = await page.locator(".agenda-liste .agenda-rangee:not(.agenda-rangee-echeance)").evaluateAll((els) => els.filter((el) => !el.querySelector(".agenda-ou")?.textContent.trim()).length);
  verifier(sansLieu === 0, "agenda : chaque rendez-vous dit où");
  await contexte.close();
}
{
  const contexte = await navigateur.newContext({ viewport: { width: 1280, height: 700 } });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.goto(`${ORIGINE}/index.html#/intervenant/personnes/mathieu`);
  await page.waitForSelector("#prochains-rdv");
  await page.waitForTimeout(300);
  verifier(await page.locator(".zone-rendez-vous .liste-claire").count() === 0, "dossier : plus de liste à puces pour les rendez-vous");
  verifier(await page.locator("#prochains-rdv [data-apercu-groupe] h3").count() >= 2, "dossier : un groupe par jour");
  const lignes = page.locator("#prochains-rdv .agenda-rangee");
  const total = await lignes.count();
  const ou = await lignes.evaluateAll((els) => els.map((el) => [el.querySelector(".agenda-heure")?.textContent.trim(), el.querySelector(".agenda-ou")?.textContent.trim()]));
  verifier(total >= 4 && ou.every(([heure, lieu]) => heure && lieu), `dossier : chaque ligne a l’heure et le lieu (${ou.map((x) => x.join(" · ")).join(" | ")})`);
  const visibles = await page.locator("#prochains-rdv .agenda-rangee:visible").count();
  const plus = page.locator("#prochains-rdv-plus");
  verifier(visibles < total && await plus.isVisible(), `dossier 1280 × 700 : ${visibles} sur ${total}, puis « Voir plus »`);
  await plus.click();
  await page.waitForTimeout(150);
  verifier(await page.locator("#prochains-rdv .agenda-rangee:visible").count() === total, "dossier : « Voir plus » déplie la liste sur place");
  verifier(await page.locator("#prochains-rdv-plus").innerText() === "Voir moins" && await page.evaluate(() => document.activeElement?.id) === "prochains-rdv-plus", "dossier : « Voir moins », le focus reste sur le bouton");
  await page.locator("#prochains-rdv .agenda-rangee").nth(1).click();
  await page.waitForSelector("#agenda-fenetre[open]");
  verifier(/agenda$/.test(page.url()) && await page.locator("#agenda-fenetre .agenda-faits").count() === 1, "dossier : une ligne ouvre la fiche dans l’agenda");
  verifier(/Où/.test(await page.locator("#agenda-fenetre .agenda-faits").innerText()), "fiche : la ligne « Où » est là");
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (echecs) {
  console.log(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("Agenda : tout est conforme.");
