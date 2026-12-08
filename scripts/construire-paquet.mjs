#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Construit le paquet classique (sans type="module") de l’application et l’écrit, avec le scénario
   et le script de secours, dans functions/lib/paquet-integre.js. Le middleware
   (functions/_middleware.js) les intègre dans le HTML servi de la page de l’application, entre les
   repères <!-- unira:…:debut/fin --> de index.html : aucun fichier JavaScript séparé n’est
   nécessaire au démarrage. Produit aussi les versions classiques des bibliothèques tierces
   chargées au besoin (PDF.js, Material Web, ALTCHA, MapLibre).

   Usage : node scripts/construire-paquet.mjs            (écrit les fichiers)
           node scripts/construire-paquet.mjs --verifier (échoue si un fichier généré n’est plus à jour)
   esbuild 0.28.2 est requis (même version que vendor/material-web). Chemin donné par la variable
   ESBUILD, sinon « esbuild » du PATH. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { TIERCES, empreinteSources as calculerEmpreinte } from "./paquet/empreinte.mjs";

const RACINE = fileURLToPath(new URL("..", import.meta.url));

const VERSION_ESBUILD = "0.28.2";
const verifier = process.argv.includes("--verifier");

function trouverEsbuild() {
  const candidats = [process.env.ESBUILD, "esbuild"].filter(Boolean);
  for (const c of candidats) {
    const r = spawnSync(c, ["--version"], { encoding: "utf8" });
    if (r.status === 0) return { chemin: c, version: r.stdout.trim() };
  }
  throw new Error(`esbuild introuvable. Définissez ESBUILD=/chemin/vers/esbuild (version ${VERSION_ESBUILD}).`);
}

const esbuild = trouverEsbuild();
if (esbuild.version !== VERSION_ESBUILD) {
  console.warn(`Attention : esbuild ${esbuild.version} au lieu de ${VERSION_ESBUILD} ; le résultat peut différer.`);
}

const temporaire = mkdtempSync(join(tmpdir(), "unira-paquet-"));

function construire(args) {
  const r = spawnSync(esbuild.chemin, [...args, "--bundle", "--target=es2017", "--charset=utf8", "--log-level=warning"], {
    cwd: RACINE,
    encoding: "utf8",
  });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "");
    throw new Error(`esbuild a échoué : ${args.join(" ")}`);
  }
}

function lire(chemin) {
  return readFileSync(join(RACINE, chemin), "utf8");
}

// Adresse de base « dossier js/ » calculée dans le navigateur, pour remplacer import.meta.url.
const BASE_JS = 'new URL("/js/",location.href).href';
const BASE_MAPLIBRE = 'new URL("/vendor/maplibre-gl/maplibre-gl.mjs",location.href).href';

function remplacerBase(texte, nom, remplacement) {
  return texte.split(nom).join(remplacement);
}

// --- Paquet principal ---
construire([
  "scripts/paquet/entree.js",
  "--format=iife",
  "--minify",
  "--define:import.meta.url=__UNIRA_BASE_JS__",
  `--outfile=${join(temporaire, "paquet.js")}`,
]);
let paquet = remplacerBase(readFileSync(join(temporaire, "paquet.js"), "utf8"), "__UNIRA_BASE_JS__", BASE_JS).trim();

// --- Bibliothèques tierces, versions classiques ---
const tierces = TIERCES;
const generes = new Map();
for (const t of tierces) {
  const sortie = join(temporaire, t.sortie.replaceAll("/", "_"));
  const args = [t.entree, "--format=iife", "--minify", `--outfile=${sortie}`];
  if (t.global) args.push(`--global-name=${t.global}`);
  if (t.base) args.push(`--define:import.meta.url=${t.base[0]}`);
  construire(args);
  let contenu = readFileSync(sortie, "utf8");
  if (t.base) contenu = remplacerBase(contenu, t.base[0], t.base[1]);
  generes.set(t.sortie, contenu);
}

const empreinteSources = calculerEmpreinte();

// --- Contenus intégrés par le middleware (functions/_middleware.js) ---
function sansFermetureScript(texte) {
  if (/<\/script/i.test(texte)) throw new Error("Le contenu intégré contient « </script ».");
  return texte;
}
const secours = sansFermetureScript(lire("js/demarrage-secours.js").trim());
const scenario = sansFermetureScript(JSON.stringify(JSON.parse(lire("data/scenario.json"))).replaceAll("<", "\\u003c"));
const entete = `/* Paquet classique Unira, généré par scripts/construire-paquet.mjs (esbuild ${VERSION_ESBUILD}). Ne pas modifier à la main. empreinte-sources:${empreinteSources} */`;
paquet = sansFermetureScript(`${entete}\n${paquet}\n//# sourceURL=/js/paquet-unira.js`);

const modele = `/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fichier généré par scripts/construire-paquet.mjs. Ne pas modifier à la main.
   Contenus intégrés dans la page de l’application par functions/_middleware.js :
   - SECOURS : js/demarrage-secours.js (écran de repli et diagnostic) ;
   - SCENARIO : data/scenario.json ;
   - PAQUET : js/app.js, js/compte-lien.js et tous leurs imports, en un script classique (cible ES2017). */
export const EMPREINTE_SOURCES = ${JSON.stringify(empreinteSources)};
export const SECOURS = ${JSON.stringify(secours)};
export const SCENARIO = ${JSON.stringify(scenario)};
export const PAQUET = ${JSON.stringify(paquet)};
`;
generes.set("functions/lib/paquet-integre.js", modele);

let ecarts = 0;
for (const [chemin, contenu] of generes) {
  const actuel = existsSync(join(RACINE, chemin)) ? lire(chemin) : null;
  if (actuel === contenu) continue;
  ecarts += 1;
  if (verifier) console.error(`Pas à jour : ${chemin}`);
  else writeFileSync(join(RACINE, chemin), contenu);
}
if (verifier) {
  if (ecarts) {
    console.error("Relancez : node scripts/construire-paquet.mjs");
    process.exit(1);
  }
  console.log("Paquet classique à jour.");
} else {
  console.log(ecarts ? `${ecarts} fichier(s) généré(s) mis à jour.` : "Rien à mettre à jour.");
}
