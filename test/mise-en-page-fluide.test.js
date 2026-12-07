/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Demi-écran et fenêtres étroites : la plateforme s’ajuste à la place qu’elle a. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("de 48 à 75 rem, la barre latérale devient un rail d’icônes à libellés courts", () => {
  const rail = css.slice(css.indexOf("@media (min-width: 48rem) and (max-width: 74.99rem) {\n  .admin-app {"));
  assert.match(rail, /grid-template-columns: 5\.5rem minmax\(0, 1fr\);/);
  assert.match(rail, /\.admin-nav \.nav-libelle \{ display: none; \}/);
  assert.match(rail, /\.admin-nav \.nav-court \{ display: block;/);
  assert.match(app, /<span class="nav-libelle">\$\{echapper\(libelle\)\}<\/span><span class="nav-court">\$\{echapper\(court\)\}<\/span>/);
  assert.match(app, /title="\$\{echapper\(libelle\)\}"/);
  assert.match(index, /<span class="nav-court">Démo<\/span>/);
  assert.match(index, /<p class="pied-licence"><span class="nav-libelle">Logiciel libre · <\/span><a href="\/licences\/">AGPL-3\.0<\/a>/);
});

test("l’en-tête passe à la ligne au lieu d’écraser le titre", () => {
  assert.match(css, /\.admin-header \{\s*display: flex;\s*flex-wrap: wrap;/);
  assert.match(css, /#titre \{\s*flex: 1 1 14rem;\s*min-width: min\(14rem, 100%\);/);
});

test("l’accueil et le calendrier se règlent sur la largeur du contenu (requêtes de conteneur)", () => {
  assert.match(css, /#admin-main \{ container: contenu \/ inline-size; \}/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.accueil-grille/);
  assert.match(css, /@container \(min-width: 31rem\) \{\s*\.accueil-actions \.cartes-action/);
  assert.match(css, /@container \(max-width: 28rem\) \{\s*\.calendrier-apercu \.calendrier-entete \{ flex-wrap: wrap; \}/);
});

test("Près d’ici : deux colonnes de ressources quand le contenu est assez large", () => {
  assert.match(app, /class="pile pres-liste"/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.pres-liste \{/);
  assert.match(css, /\.pres-liste \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("Usagers : deux colonnes de fiches quand le contenu est assez large", () => {
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.grille-usagers \{/);
  assert.match(css, /\.grille-usagers \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("la fiche usager place le consentement à côté du compte quand le contenu est assez large", () => {
  assert.match(css, /@media \(min-width: 48rem\) \{\s*\.zones-usager \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.15fr\); \}/);
  assert.match(css, /@container contenu \(max-width: 45\.999rem\) \{\s*\.zone-acces \{ grid-column: 1 \/ -1; \}/);
  assert.doesNotMatch(css, /@media \(min-width: 48rem\) \{\s*\.zones-usager \{[^}]+\}\s*\.zone-acces \{ grid-column: 1 \/ -1; \}/);
});

test("Accès : deux colonnes de cartes quand le contenu est assez large", () => {
  assert.match(app, /class="pile acces-liste"/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.acces-liste \{/);
  assert.match(css, /\.acces-liste \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("la fiche aligne les faits du compte et ne les étire pas à la carte voisine", () => {
  assert.match(css, /\.compte-faits \{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
  assert.match(css, /\.compte-faits > div \{ display: contents; \}/);
  assert.match(css, /\.compte-faits dd \{[^}]*font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.zones-usager \{[^}]*align-items:\s*start/);
});
