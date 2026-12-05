/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Coffre-fort : ce qui est à faire d’abord, puis les documents rangés par sorte, une ligne chacun,
   avec un seul état (pas « Échéance » + « Expire bientôt » + la date). */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");

test("le coffre montre À faire, puis Mes documents groupés par sorte", () => {
  const vue = app.slice(app.indexOf("function vueDocumentsMembre"), app.indexOf("function clavierTelephone"));
  assert.ok(vue.indexOf("À faire") < vue.indexOf("Mes documents"));
  assert.match(vue, /Object\.entries\(CATEGORIES\)/);
  assert.match(vue, /document\.validite === "bientot" \|\| document\.validite === "expire"/);
  assert.doesNotMatch(vue, /Le coffre se referme dès que vous quittez cette page\./);
  assert.doesNotMatch(vue, /Ces documents restent privés/);
  assert.doesNotMatch(vue, /barreFiltresDocuments/);
});

test("une ligne de document : un seul état, un bouton Voir, le partage replié", () => {
  const ligne = app.slice(app.indexOf("function etatDocument"), app.indexOf("function ligneARenouveler"));
  assert.match(ligne, /Expiré \$\{quand\}/);
  assert.match(ligne, /Expire \$\{quand\}/);
  assert.match(ligne, /data-voir="\$\{echapper\(document\.id\)\}">Voir</);
  assert.match(ligne, /<summary>Partage et historique<\/summary>/);
  assert.doesNotMatch(app, /<span class="pill pill-recue">Échéance<\/span>/);
});

test("une demande de partage se lit en une phrase", () => {
  assert.match(ecrans, /<strong>\$\{echapper\(qui\)\}<\/strong> demande à voir : <strong>\$\{echapper\(pour\)\}<\/strong>/);
});
