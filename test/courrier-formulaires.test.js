/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Courrier et documents : le comptoir d’abord, des sections nommées par question ;
   formulaires nommés simplement et regroupés par besoin. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { FORMULAIRES_QC, THEMES_FORMULAIRES } from "../js/formulaires.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("la section s’appelle Courrier et documents", () => {
  assert.match(app, /\["papiers", "Courrier et documents", "papiers"\]/);
  assert.doesNotMatch(app, /Courrier et papiers/);
});

test("le courrier répond dans l’ordre : comptoir, enveloppes, adresse, preuves, règles", () => {
  const vue = app.slice(app.indexOf("function vueCourrierMembre"), app.indexOf("function vueTextos"));
  const ordre = ["Au comptoir d’Unira", "Mes enveloppes", "Mon adresse postale", "Prouver mon adresse", "Qui touche à mon courrier"]
    .map((titre) => vue.indexOf(titre));
  assert.ok(ordre.every((i, n) => i > 0 && (n === 0 || i > ordre[n - 1])), String(ordre));
  assert.match(vue, /data-copier-adresse/);
  assert.match(vue, /data-attestation>Voir/);
  assert.match(vue, /data-attestation-residence>Voir/);
  assert.match(vue, /href="#\/membre\/acces\/consentements">Changer ce choix/);
  assert.match(app, /const ORDRE_PLI = \{ "a-retirer": 0,/);
});

test("chaque démarche a un nom simple et un thème, et chaque thème a au moins une démarche", () => {
  const themes = new Set(THEMES_FORMULAIRES.map(([id]) => id));
  for (const fiche of FORMULAIRES_QC) {
    assert.ok(fiche.court && fiche.court !== fiche.titre, fiche.id);
    assert.ok(themes.has(fiche.theme), fiche.id);
  }
  for (const theme of themes) assert.ok(FORMULAIRES_QC.some((fiche) => fiche.theme === theme), theme);
  const vue = app.slice(app.indexOf("function ficheFormulaire"), app.indexOf("function ongletsSupport"));
  assert.match(vue, /<details class="panel fiche-formulaire"/);
  assert.match(vue, /Ouvrir le site officiel/);
  assert.match(vue, /Nom officiel : /);
});
