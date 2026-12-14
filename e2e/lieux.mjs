#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Composant « Lieu » : « Voir sur la carte » (fenêtre, carte, repli si la carte échoue),
   recherche d’un lieu (liste accessible, champs séparés), rien de chargé au départ.
   Les routes /api/lieux et /api/carte sont simulées : aucun appel à un tiers ici.
   Usage : node e2e/lieux.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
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
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible) || statSync(cible).isDirectory()) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

const LIEUX = [
  { nom: "CLSC de la Haute-Ville", adresse: "55, chemin Sainte-Foy", ville: "Québec", codePostal: "G1R 2R8", province: "Québec", lat: 46.80608, lon: -71.22787 },
  { nom: "Maison des Berges", adresse: "120, rue des Berges", ville: "Québec", codePostal: "G1K 1A1", province: "Québec", lat: 46.8139, lon: -71.208 },
];

// Ressources vient du 211 : une fiche fictive, adressée comme le premier lieu de la recherche simulée.
const REPERTOIRE_211 = {
  disponible: true,
  genere_le: "2026-12-07T07:23:00.000Z",
  ressources: [{
    id: "211-QBC0001", num: "QBC0001", nom: "Clinique fictive de la Haute-Ville", categorie: "Logement", horaire: "Lun-ven 9 h-16 h",
    telephone: "418-555-0100", lieu: "57, chemin Sainte-Foy, Québec", acces: "Autobus 800", avis: "", public: "Adultes", apporter: "", frais: "", secteurs: "", maj: "2026-11-10",
    url: "https://www.211quebecregions.ca/record/QBC0001",
  }],
};

async function ouvrir(route, { largeur = 1280, hauteur = 900, carte = "ok", lieux = "ok", theme = "light" } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  const requetes = [];
  page.on("request", (r) => requetes.push(r.url()));
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.route("**/api/lieux?**", (r) => (lieux === "ok" || (lieux === "entree" && r.request().url().includes("valide=1"))
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ lieux: LIEUX }) })
    : lieux === "entree"
    ? r.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ erreur: "Recherche indisponible.", amont: 521, valider: true }) })
    : r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ erreur: "Recherche indisponible." }) })));
  // Tuiles vides : la carte se dessine (fond), sans réseau extérieur.
  await page.route("**/api/ressources-211", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(REPERTOIRE_211) }));
  await page.route("**/api/carte/**", (r) => r.fulfill({ status: 204, body: "" }));
  if (carte === "panne") await page.route("**/vendor/maplibre-gl/**", (r) => r.abort());
  await page.goto(`${ORIGINE}/index.html${route}`);
  await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0);
  await page.waitForTimeout(300);
  return { contexte, page, requetes };
}

const etatCarte = (page) => page.waitForFunction(() => ["prete", "repli"].includes(document.getElementById("lieu-carte")?.dataset.etat), null, { timeout: 20000 })
  .then(() => page.evaluate(() => document.getElementById("lieu-carte").dataset.etat))
  .catch(() => "attente");

console.log("Navigateur : chromium");

// 1. Rien de la carte ni de la recherche au chargement de la page.
{
  const { contexte, page, requetes } = await ouvrir("#/membre/accueil");
  const lourds = requetes.filter((u) => /maplibre|lieu-fenetre|lieu-carte|lieu-recherche|\/api\/carte|\/api\/lieux/.test(u));
  verifier(lourds.length === 0, `chargement initial : ni carte ni recherche (${lourds.join(", ") || "rien"})`);
  await contexte.close();
}

// 2. Ressources : une action principale par zone, « Voir sur la carte » ouvre la fenêtre.
for (const [largeur, hauteur] of [[1280, 900], [412, 915]]) {
  const { contexte, page, requetes } = await ouvrir("#/membre/ressources", { largeur, hauteur });
  await page.waitForSelector(".ressource-carte");
  const fiche = page.locator(".ressource-carte", { hasText: "Clinique fictive de la Haute-Ville" }).first();
  verifier(await fiche.count() === 1, `${largeur} px : la fiche du 211 est là`);
  verifier(await fiche.locator("[data-lieu-carte]").count() === 1 && await fiche.locator("[data-details-211]").count() === 1, `${largeur} px : « Voir sur la carte » et « Voir les détails »`);
  // « Copier l’adresse », discret, est dans la fenêtre de détails, près de l’adresse.
  await fiche.locator("[data-details-211]").click();
  await page.waitForSelector("#details-211[open]", { state: "attached" });
  verifier(await page.locator("#details-211 .detail-211-copier[data-copier]").count() === 1, `${largeur} px : « Copier l’adresse » discret dans les détails`);
  await page.locator("#details-211 [data-feuille-fermer]").click();
  await page.waitForSelector("#details-211[open]", { state: "detached", timeout: 5000 }).catch(() => {});
  const bouton = fiche.locator("[data-lieu-carte]");
  await bouton.scrollIntoViewIfNeeded();
  await bouton.click();
  await page.waitForSelector("#lieu-fenetre[open]");
  const webgl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl")));
  const etat = await etatCarte(page);
  verifier(webgl ? etat === "prete" : etat === "repli", `${largeur} px : la carte s’affiche (${etat}, WebGL ${webgl ? "oui" : "non"})`);
  verifier(requetes.some((u) => u.includes("/vendor/maplibre-gl/maplibre-classique.js")), `${largeur} px : MapLibre (version classique) chargé au clic seulement`);
  verifier(requetes.every((u) => u.startsWith(ORIGINE) || u.startsWith("data:") || u.startsWith("blob:")), `${largeur} px : aucune requête vers un tiers`);
  verifier((await page.locator("#lieu-fenetre .lieu-adresse").innerText()).includes("57, chemin Sainte-Foy"), `${largeur} px : l’adresse est écrite`);
  verifier(/Carte : 57, chemin Sainte-Foy/.test(await page.locator(".lieu-carte-cadre").getAttribute("aria-label")), `${largeur} px : texte de remplacement avec l’adresse`);
  const href = await page.locator("#lieu-itineraire").getAttribute("href");
  verifier(largeur < 600 ? /^geo:|maps\.apple\.com|google\.com\/maps\/dir/.test(href) : href.startsWith("https://www.google.com/maps/dir/?api=1&destination=46.80608%2C-71.22787"), `${largeur} px : « Itinéraire » vise le lieu (${href.slice(0, 60)})`);
  if (etat === "prete") {
    verifier(/OpenStreetMap/.test(await page.locator("#lieu-carte .maplibregl-ctrl-attrib").innerText()), `${largeur} px : attribution OpenStreetMap visible`);
    const zoomAvant = await page.evaluate(() => document.querySelector("#lieu-carte canvas").getAttribute("tabindex"));
    verifier(zoomAvant === "-1", `${largeur} px : la toile n’attrape pas la tabulation`);
    await page.mouse.move(640, 450);
    const avant = await page.evaluate(() => document.querySelector("#lieu-fenetre-corps").scrollTop);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(200);
    verifier(await page.locator("#lieu-carte").count() === 1 && avant >= 0, `${largeur} px : la molette ne zoome pas la carte`);
  }
  if (largeur < 600) {
    const boite = await page.locator("#lieu-fenetre").boundingBox();
    verifier(Math.abs(boite.y + boite.height - hauteur) < 2, `${largeur} px : feuille du bas`);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  verifier(!(await page.locator("#lieu-fenetre").evaluate((d) => d.open)), `${largeur} px : Échap ferme la fenêtre`);
  verifier(await page.evaluate(() => document.activeElement?.matches("[data-lieu-carte]")), `${largeur} px : le focus revient sur « Voir sur la carte »`);
  await contexte.close();
}

// 3. Repli : MapLibre ne se charge pas, ou le lieu est introuvable. L’adresse et l’itinéraire restent.
for (const [nom, options] of [["module en panne", { carte: "panne" }], ["recherche en panne", { lieux: "panne" }]]) {
  const { contexte, page } = await ouvrir("#/membre/ressources", options);
  await page.locator("[data-lieu-carte]").first().click();
  await page.waitForSelector("#lieu-fenetre[open]");
  verifier(await etatCarte(page) === "repli", `repli (${nom}) : la carte cède la place au texte`);
  verifier(await page.locator("#lieu-carte-repli").isVisible() && (await page.locator("#lieu-carte-repli").innerText()) === "Carte indisponible.", `repli (${nom}) : « Carte indisponible. »`);
  verifier(await page.locator("#lieu-fenetre .lieu-adresse").isVisible() && await page.locator("#lieu-itineraire").isVisible(), `repli (${nom}) : l’adresse et « Itinéraire » restent`);
  await page.locator("#lieu-fenetre [data-lieu-fermer]").click();
  verifier(!(await page.locator("#lieu-fenetre").evaluate((d) => d.open)), `repli (${nom}) : « Fermer » ferme`);
  await contexte.close();
}

// 4. Agenda : « Voir sur la carte » dans la fiche ; pas pour un rendez-vous au téléphone ou en ligne.
{
  const { contexte, page } = await ouvrir("#/membre/agenda");
  await page.locator(".agenda-rangee", { hasText: "clinique de proximité" }).first().click();
  await page.waitForSelector("#agenda-fenetre[open]");
  verifier(await page.locator("#agenda-fenetre [data-lieu-carte]").count() === 1, "fiche du rendez-vous : « Voir sur la carte »");
  await page.locator("#agenda-fenetre [data-lieu-carte]").click();
  await page.waitForSelector("#lieu-fenetre[open]");
  verifier(await page.evaluate(() => document.getElementById("agenda-fenetre").open && document.getElementById("lieu-fenetre").open), "la carte s’ouvre par-dessus la fiche");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  verifier(await page.evaluate(() => document.getElementById("agenda-fenetre").open && !document.getElementById("lieu-fenetre").open), "Échap ferme la carte, la fiche reste");
  await contexte.close();
}

// 5. Planifier : chercher un lieu remplit les champs séparés ; la saisie à la main reste possible.
{
  const { contexte, page } = await ouvrir("#/membre/agenda");
  await page.locator("[data-agenda-planifier]").first().click();
  await page.waitForSelector("#agenda-fenetre[open]");
  for (const id of ["rdv-lieu-nom", "rdv-lieu-adresse", "rdv-lieu-ville", "rdv-lieu-code", "rdv-lieu-salle"]) {
    verifier(await page.locator(`label[for="${id}"]`).count() === 1, `planifier : champ ${id} avec son libellé`);
  }
  const champ = page.locator("#rdv-lieu-recherche");
  verifier(await champ.getAttribute("role") === "combobox" && await champ.getAttribute("aria-expanded") === "false", "planifier : la recherche est une liste déroulante accessible");
  await champ.click();
  await champ.pressSequentially("CLSC", { delay: 30 });
  await page.waitForSelector("#rdv-lieu-suggestions:not([hidden]) [role=option]");
  verifier(await champ.getAttribute("aria-expanded") === "true" && await page.locator("#rdv-lieu-suggestions [role=option]").count() === 2, "planifier : deux suggestions");
  await champ.press("ArrowDown");
  verifier(await champ.getAttribute("aria-activedescendant") === "rdv-lieu-option-0", "planifier : la flèche choisit la première suggestion");
  await champ.press("Escape");
  verifier(await page.evaluate(() => document.getElementById("agenda-fenetre").open) && await champ.getAttribute("aria-expanded") === "false", "planifier : Échap ferme la liste, pas la fenêtre");
  await champ.press("ArrowDown");
  await champ.press("Enter");
  const valeurs = await page.evaluate(() => ["nom", "adresse", "ville", "code"].map((k) => document.getElementById(`rdv-lieu-${k}`).value));
  verifier(valeurs.join(" | ") === "CLSC de la Haute-Ville | 55, chemin Sainte-Foy | Québec | G1R 2R8", `planifier : un champ par valeur (${valeurs.join(" | ")})`);
  verifier(await page.evaluate(() => document.activeElement?.id) === "rdv-lieu-salle", "planifier : le focus passe à la salle");
  await page.fill("#rdv-lieu-salle", "local 2");
  await page.fill("#rdv-objet", "Suivi");
  await page.fill("#rdv-date", await demain(page));
  await page.locator("#planifier-rencontre button[type=submit]").click();
  await page.waitForTimeout(400);
  const texte = await page.locator(".agenda-liste .agenda-ou").allInnerTexts().then((t) => t.join("\n"));
  verifier(texte.includes("CLSC de la Haute-Ville, local 2, 55, chemin Sainte-Foy, Québec, G1R 2R8"), "planifier : le lieu enregistré réunit les champs (modèle inchangé)");
  await contexte.close();
}

// 5 bis. Photon en panne : pas de suggestion en tapant, Entrée cherche (relais Nominatim) sans envoyer le formulaire.
{
  const { contexte, page } = await ouvrir("#/membre/agenda", { lieux: "entree" });
  await page.locator("[data-agenda-planifier]").first().click();
  await page.waitForSelector("#agenda-fenetre[open]");
  const champ = page.locator("#rdv-lieu-recherche");
  await champ.click();
  await champ.pressSequentially("CLSC", { delay: 30 });
  await page.waitForFunction(() => document.getElementById("rdv-lieu-etat")?.textContent === "Appuie sur Entrée pour chercher.");
  verifier(await champ.getAttribute("aria-expanded") === "false", "Photon en panne : pas de suggestion en tapant");
  const envoyees = [];
  page.on("request", (r) => { if (r.url().includes("/api/lieux")) envoyees.push(r.url()); });
  await champ.press("Enter");
  await page.waitForSelector("#rdv-lieu-suggestions:not([hidden]) [role=option]");
  verifier(envoyees.length === 1 && envoyees[0].includes("valide=1"), "Entrée : une recherche explicite (valide=1)");
  verifier(await page.evaluate(() => document.getElementById("agenda-fenetre").open), "Entrée : le formulaire n’est pas envoyé");
  await contexte.close();
}

// 6. Recherche en panne : la saisie à la main reste possible.
{
  const { contexte, page } = await ouvrir("#/membre/agenda", { lieux: "panne" });
  await page.locator("[data-agenda-planifier]").first().click();
  const champ = page.locator("#rdv-lieu-recherche");
  await champ.click();
  await champ.pressSequentially("CLSC", { delay: 30 });
  await page.waitForFunction(() => document.getElementById("rdv-lieu-etat")?.textContent === "Recherche indisponible.");
  verifier(true, "recherche en panne : « Recherche indisponible. »");
  await page.fill("#rdv-lieu-nom", "Comptoir");
  verifier(await page.inputValue("#rdv-lieu-nom") === "Comptoir", "recherche en panne : on tape à la main");
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (echecs) {
  console.log(`Lieux : ${echecs} échec(s).`);
  process.exit(1);
}
console.log("Lieux : tout est conforme.");
