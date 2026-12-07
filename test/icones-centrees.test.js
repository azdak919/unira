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

test("le padding asymétrique des boutons avec libellé n’atteint pas les boutons à icône seule", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /\.btn:has\(svg\):not\(\.btn-theme\):not\(\.btn-icone\):not\(\.btn-fermer-feuille\)/);
  assert.match(css, /\.btn\.btn-fermer-feuille,[\s\S]*?padding: 0;/);
  assert.doesNotMatch(css, /\.btn:has\(svg\):not\(\.btn-theme\) \{/);
});

test("l’appli Accès utilise Lucide key-round, verticale, tête en haut, sans rogner la tige", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const morceau = app.match(/acces: '([^']+)'/);
  assert.ok(morceau, "pictogramme Accès introuvable");
  const svg = morceau[1];
  assert.match(svg, /rotate\(-45\)/);
  assert.match(svg, /scale\(0\.84\)/);
  const wrapper = app.match(/function icone\(nom\) \{[\s\S]*?return `([^`]+)`/);
  assert.ok(wrapper, "fonction icone introuvable");
  assert.match(wrapper[1], /overflow="visible"/);
  assert.doesNotMatch(svg, /scale\(0\.92\)/);
  assert.match(svg, /M2\.586 17\.414/);
  assert.match(svg, /<circle cx="16\.5" cy="7\.5" r="\.5"/);
  assert.doesNotMatch(svg, /M11\.75 10\.5v9\.2/);
  assert.doesNotMatch(svg, /11\.4 12\.2 20 4\.5/);
  assert.match(css, /\.admin-nav a svg \{[^}]*overflow: visible;/);
});
