import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { htmlNip, htmlConnexion } from "../functions/lib/pages.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const pages = readFileSync(new URL("../functions/lib/pages.js", import.meta.url), "utf8");

function retirerMediaHover(texte) {
  let out = "";
  let i = 0;
  while (i < texte.length) {
    const debut = texte.indexOf("@media (hover: hover)", i);
    if (debut < 0) {
      out += texte.slice(i);
      break;
    }
    out += texte.slice(i, debut);
    const ouverture = texte.indexOf("{", debut);
    let profondeur = 0;
    let j = ouverture;
    for (; j < texte.length; j++) {
      if (texte[j] === "{") profondeur++;
      else if (texte[j] === "}") {
        profondeur--;
        if (profondeur === 0) {
          j++;
          break;
        }
      }
    }
    i = j;
  }
  return out;
}

test("les tuiles d’applis ne s’appliquent pas à html.appli, marque de l’application installée", () => {
  assert.match(index, /classList\.add\("appli"\)/);
  assert.match(css, /html\.appli\s*\{[^}]*display:\s*block;[^}]*font-size:\s*100%/);
  assert.match(css, /a\.appli\s*\{/);
  assert.doesNotMatch(css, /(?:^|\n)\s*\.appli\s*\{/m);
  assert.doesNotMatch(css, /(?:^|\n)\s*\.appli:/m);
  assert.doesNotMatch(css, /(?:^|\n)\s*\.appli\[/m);
});

test("le contenu principal est fluide : largeur en min() ou 100 %, pas de conteneur en px", () => {
  assert.match(index, /viewport-fit=cover/);
  assert.match(css, /html,\s*body,\s*\.admin-cadre,\s*\.admin-app\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*100%/);
  assert.match(css, /#admin-main\s*\{[^}]*width:\s*min\(72rem,\s*100%\)/);
  assert.match(css, /#admin-main\s*\{[^}]*padding:[^;]*clamp\(/);
  assert.match(css, /\.admin-header\s*\{[^}]*padding:[^;]*clamp\(/);
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const interdits = [];
  for (const morceau of sansCommentaires.matchAll(/([.#][^{}/]+)\{([^}]*)\}/g)) {
    const sel = morceau[1];
    const corps = morceau[2];
    if (/sr-only|outline|border|box-shadow|gap|stroke|icone|svg|img|canvas|vignette|soleil|medaillon|sceau|signature|code-barres/.test(sel)) continue;
    if (/(?:^|;)(?:max-|min-)?width:\s*\d+px/.test(corps) && /admin-cadre|admin-app|admin-header|#admin-main|body|html |\.carte\b|\.telephone-app|\.accueil-/.test(sel)) {
      interdits.push(sel.trim() + " → " + corps.match(/(?:max-|min-)?width:\s*\d+px/)[0]);
    }
  }
  assert.deepEqual(interdits, []);
});

test("les cibles tactiles de l’accueil et de la barre restent d’au moins 2,75 rem", () => {
  assert.match(css, /\.calendrier-entete \.lien-texte\s*\{[^}]*min-height:\s*2\.75rem/);
  assert.match(css, /\.calendrier-jour\s*\{[^}]*min-height:\s*3\.1rem/);
  assert.match(css, /\.onglet\s*\{[^}]*min-width:\s*min\(2\.75rem, 100%\);[^}]*min-height:\s*2\.75rem/);
  assert.match(css, /\.signaler-bogue\s*\{[^}]*width:\s*2\.75rem;[^}]*height:\s*2\.75rem/);
  assert.match(css, /\.quitter-rapidement\s*\{[^}]*min-height:\s*2\.75rem/);
});

test("aucun effet de survol hors de @media (hover: hover) and (pointer: fine)", () => {
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  const reste = retirerMediaHover(css);
  const fautifs = [];
  for (const ligne of reste.split("\n")) {
    const propre = ligne.replace(/\/\*.*\*\//, "");
    if (propre.includes(":hover")) fautifs.push(propre.trim());
  }
  assert.deepEqual(fautifs, []);
  assert.match(css, /-webkit-tap-highlight-color:\s*transparent/);
  assert.match(css, /touch-action:\s*manipulation/);
  assert.match(css, /\.btn:active/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("les pages hors connexion placent le bouton thème dans la carte, à côté de la marque", () => {
  const nip = htmlNip();
  const connexion = htmlConnexion({});
  for (const page of [nip, connexion]) {
    assert.doesNotMatch(page, /<header class="entete-page">/);
    assert.match(page, /<div class="entete-carte">[\s\S]*<p class="marque">Unira<\/p>[\s\S]*id="theme-connexion"/);
    assert.match(page, /<main class="carte[^"]*">[\s\S]*id="theme-connexion"/);
    assert.match(page, /class="bouton-theme" id="theme-connexion"/);
    assert.match(page, /viewport-fit=cover/);
  }
  assert.match(pages, /\.entete-carte\s*\{[^}]*display:\s*flex/);
  assert.match(pages, /\.bouton-theme\s*\{[^}]*min-width:\s*2\.75rem;[^}]*min-height:\s*2\.75rem/);
  assert.doesNotMatch(pages, /\.bouton-theme\s*\{[^}]*position:\s*fixed/);
  assert.match(pages, /env\(safe-area-inset-top/);
  const reste = retirerMediaHover(pages);
  const fautifs = [];
  for (const ligne of reste.split("\n")) {
    const propre = ligne.replace(/\/\*.*\*\//, "");
    if (propre.includes(":hover")) fautifs.push(propre.trim());
  }
  assert.deepEqual(fautifs, []);
  assert.match(pages, /@media \(hover: hover\) and \(pointer: fine\)/);
});
