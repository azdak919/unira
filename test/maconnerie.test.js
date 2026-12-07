// Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
// Grille de cartes en maçonnerie : colonnes selon la largeur, sans trou, ordre de lecture conservé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { MAX_COLONNES_MACONNERIE, nombreColonnesMaconnerie, positionsMaconnerie } from "../js/maconnerie.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const parcours = readFileSync(new URL("../js/parcours-ui.js", import.meta.url), "utf8");

test("le nombre de colonnes passe de 1 à 2 puis 3 selon la largeur, jamais au-delà", () => {
  const min = 352;
  const gouttiere = 16;
  assert.equal(nombreColonnesMaconnerie(320, { min, gouttiere }), 1);
  assert.equal(nombreColonnesMaconnerie(412, { min, gouttiere }), 1);
  assert.equal(nombreColonnesMaconnerie(min * 2 + gouttiere, { min, gouttiere }), 2);
  assert.equal(nombreColonnesMaconnerie(900, { min, gouttiere }), 2);
  assert.equal(nombreColonnesMaconnerie(min * 3 + gouttiere * 2, { min, gouttiere }), 3);
  assert.equal(nombreColonnesMaconnerie(2000, { min, gouttiere }), MAX_COLONNES_MACONNERIE);
  assert.equal(nombreColonnesMaconnerie(0, { min, gouttiere }), 1);
});

test("les cartes vont dans la colonne la plus courte, dans l’ordre de lecture, sans trou sous une carte courte", () => {
  const { positions, hauteur } = positionsMaconnerie(
    [{ hauteur: 200 }, { hauteur: 80 }, { hauteur: 100 }, { hauteur: 90 }],
    { colonnes: 2, gouttiere: 16, largeurColonne: 300 },
  );
  assert.equal(positions.length, 4);
  assert.deepEqual(positions[0], { top: 0, left: 0, width: 300 });
  assert.deepEqual(positions[1], { top: 0, left: 316, width: 300 });
  // La 3e carte s’emboîte sous la 2e (80), pas sous la 1re (200).
  assert.deepEqual(positions[2], { top: 96, left: 316, width: 300 });
  assert.deepEqual(positions[3], { top: 212, left: 316, width: 300 });
  assert.ok(positions[2].top < positions[0].top + 200, "pas de trou sous la carte courte");
  assert.equal(hauteur, 302);
});

test("une carte pleine largeur décale les deux colonnes sous elle", () => {
  const { positions, hauteur } = positionsMaconnerie(
    [{ hauteur: 80 }, { hauteur: 80 }, { hauteur: 120, pleine: true }, { hauteur: 50 }],
    { colonnes: 2, gouttiere: 16, largeurColonne: 300 },
  );
  assert.equal(positions[2].left, 0);
  assert.equal(positions[2].width, 616);
  assert.equal(positions[2].top, 96);
  assert.equal(positions[3].top, 232);
  assert.equal(positions[3].left, 0);
  assert.equal(hauteur, 282);
});

test("les grilles de cartes semblables partagent la classe, sans réordonner le DOM", () => {
  assert.match(app, /class="demarches-grille cartes-maconnerie"/);
  assert.match(app, /class="pile acces-liste cartes-maconnerie"/);
  assert.match(app, /class="grille-usagers cartes-maconnerie"/);
  assert.match(parcours, /class="parcours-grille cartes-maconnerie"/);
  assert.match(app, /placerMaconnerie\(/);
  assert.match(app, /surveillerMaconnerie\(/);
  assert.doesNotMatch(app, /cartes-maconnerie[\s\S]{0,200}prepend\(|insertBefore\(/);
  const bloc = css.slice(css.indexOf("/* Maçonnerie partagée"));
  assert.match(bloc, /\.cartes-maconnerie\s*\{[^}]*--maconnerie-min:\s*22rem/);
  assert.match(css, /\.parcours-grille\s*\{[^}]*--maconnerie-min:\s*17rem/);
});
