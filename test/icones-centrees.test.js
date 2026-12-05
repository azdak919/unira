import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const EXTENSIONS = new Set([".html", ".js"]);
const IGNORER = new Set(["test", "vendor", "artifacts", "docs", "node_modules", "licences", "sortie"]);

function fichiers(dossier) {
  const out = [];
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    if (entree.name.startsWith(".")) continue;
    if (IGNORER.has(entree.name)) continue;
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) out.push(...fichiers(chemin));
    else if (EXTENSIONS.has(extname(entree.name))) out.push(chemin);
  }
  return out;
}

function sansSvg(texte) {
  return texte.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "");
}

test("aucun bouton n’utilise un ✕ ou × typographique : la ligne de base de la police le décale", () => {
  const trouves = [];
  for (const chemin of fichiers(RACINE)) {
    const relatif = chemin.slice(RACINE.length + 1);
    const texte = sansSvg(readFileSync(chemin, "utf8"));
    for (const morceau of texte.matchAll(/<(button|a)\b[^>]*>[\s\S]*?<\/\1>/gi)) {
      if (/[✕×]/.test(morceau[0])) trouves.push(`${relatif}: ${morceau[0].slice(0, 120)}`);
    }
    if (/pilule-icone[^>]*>\s*[✕×]/.test(texte)) {
      trouves.push(`${relatif}: pilule-icone typographique`);
    }
  }
  assert.deepEqual(trouves, []);
});

test("les boutons à icône centrent l’icône dans une grille, sans ligne de base", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(css, /\.btn-fermer-feuille,[\s\S]*?display: inline-grid;[\s\S]*?place-items: center;[\s\S]*?line-height: 0;/);
  assert.match(css, /\.pilule-icone \{[\s\S]*?display: inline-grid;[\s\S]*?place-items: center;[\s\S]*?line-height: 0;/);
  assert.match(css, /\.signaler-bogue \{[\s\S]*?display: inline-grid;[\s\S]*?place-items: center;[\s\S]*?line-height: 0;/);
  assert.match(index, /class="btn btn-icone btn-fermer-feuille"/);
  assert.match(index, /class="pilule-icone" aria-hidden="true"><svg class="icone-fermer"/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.doesNotMatch(css, /html\.leger/);
});
