#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Importe le répertoire du 211 Québec et régions pour le module Ressources,
   avec l’autorisation du Centre d’information et de référence (CIR).

   Lent exprès : une requête toutes les 5 secondes (Crawl-delay du site), une seule à la fois.
   Les données ne vont pas dans le dépôt : le fichier JSON et le SQL restent hors de Git
   (sortie-211/), puis le SQL est envoyé dans D1 par le flux GitHub « Répertoire du 211 ».

     node scripts/ressources-211/importer.mjs
     node scripts/ressources-211/importer.mjs --categories BD-5000,BH-1800 --rayon 10 --max 20 --sortie /tmp/211

   Options :
     --categories  codes de la taxonomie du 211 (défaut : tous ceux de CATEGORIES_211 dans analyse.js)
     --rayon       rayon en km autour du centre-ville de Québec (défaut : 12)
     --max         nombre maximal de fiches détaillées lues (défaut : aucun)
     --delai       secondes entre deux requêtes, 5 au minimum (défaut : 5)
     --minimum     sous ce nombre de fiches, l’import échoue au lieu de vider D1 (défaut : 20)
     --sortie      dossier de sortie (défaut : sortie-211)
*/

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import {
  ATTRIBUTION_211,
  CATEGORIES_211,
  ORIGINE_211,
  estPresDeQuebec,
  ficheUtile,
  lireFiche,
  lireListe,
  sqlImport,
} from "./analyse.js";

const AGENT = "Unira-repertoire/1.0 (OBNL, import autorise par le CIR)";

const { values } = parseArgs({
  options: {
    categories: { type: "string", default: Object.keys(CATEGORIES_211).join(",") },
    rayon: { type: "string", default: "12" },
    max: { type: "string", default: "" },
    delai: { type: "string", default: "5" },
    minimum: { type: "string", default: "20" },
    sortie: { type: "string", default: "sortie-211" },
  },
});

const categories = values.categories.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
for (const code of categories) {
  if (!CATEGORIES_211[code]) throw new Error(`Catégorie inconnue : ${code}. Connues : ${Object.keys(CATEGORIES_211).join(", ")}`);
}
const rayon = Number(values.rayon);
const max = values.max ? Number(values.max) : Infinity;
const delaiMs = Math.max(5, Number(values.delai) || 5) * 1000;
const minimum = Number(values.minimum);

let derniere = 0;
async function lire(chemin) {
  const attente = derniere + delaiMs - Date.now();
  if (attente > 0) await new Promise((r) => setTimeout(r, attente));
  for (let essai = 1; essai <= 3; essai += 1) {
    derniere = Date.now();
    try {
      const reponse = await fetch(`${ORIGINE_211}${chemin}`, {
        headers: { "User-Agent": AGENT, "Accept-Language": "fr-CA,fr;q=0.9" },
        signal: AbortSignal.timeout(60_000),
      });
      if (reponse.ok) return await reponse.text();
      if (reponse.status === 404) return "";
      console.warn(`  ${chemin} : HTTP ${reponse.status} (essai ${essai})`);
    } catch (erreur) {
      console.warn(`  ${chemin} : ${erreur.message} (essai ${essai})`);
    }
    await new Promise((r) => setTimeout(r, delaiMs * essai * 2));
  }
  throw new Error(`Le 211 ne répond pas pour ${chemin}`);
}

const aLire = new Map();
for (const code of categories) {
  console.log(`Liste ${code} (${CATEGORIES_211[code]})…`);
  const liste = lireListe(await lire(`/tresults.asp?TC=${code}`));
  const proches = liste.filter((dossier) => estPresDeQuebec(dossier, rayon));
  console.log(`  ${liste.length} dossiers, ${proches.length} à ${rayon} km ou moins`);
  for (const dossier of proches) {
    const deja = aLire.get(dossier.num);
    if (!deja) aLire.set(dossier.num, { categories: [CATEGORIES_211[code]], nom: dossier.nom, lat: dossier.lat, lon: dossier.lon });
    else if (!deja.categories.includes(CATEGORIES_211[code])) deja.categories.push(CATEGORIES_211[code]);
  }
}

const ressources = [];
let lues = 0;
for (const [num, { categories: lesCategories, nom, lat, lon }] of aLire) {
  if (lues >= max) break;
  lues += 1;
  const fiche = lireFiche(await lire(`/record/${num}`), num, lesCategories[0], nom, lesCategories);
  // La fiche n’a pas toujours sa carte : on garde alors les coordonnées de la liste.
  if ((fiche.lat == null || fiche.lon == null) && lat != null && lon != null) Object.assign(fiche, { lat, lon });
  if (ficheUtile(fiche)) ressources.push(fiche);
  if (lues % 25 === 0) console.log(`  ${lues} / ${Math.min(aLire.size, max)} fiches`);
}
ressources.sort((a, b) => a.categorie.localeCompare(b.categorie, "fr") || a.nom.localeCompare(b.nom, "fr"));

if (ressources.length < minimum) {
  console.error(`Seulement ${ressources.length} fiches utiles (minimum ${minimum}) : rien n’est écrit, D1 garde l’ancien répertoire.`);
  process.exit(1);
}

const repertoire = {
  source: ORIGINE_211,
  attribution: ATTRIBUTION_211,
  genere_le: new Date().toISOString(),
  rayon_km: rayon,
  categories: [...new Set(categories.map((code) => CATEGORIES_211[code]))],
  ressources,
};

const dossier = path.resolve(values.sortie);
await mkdir(dossier, { recursive: true });
await writeFile(path.join(dossier, "ressources-211.json"), `${JSON.stringify(repertoire, null, 2)}\n`);
await writeFile(path.join(dossier, "ressources-211.sql"), sqlImport(repertoire));
console.log(`${ressources.length} fiches écrites dans ${dossier}`);
