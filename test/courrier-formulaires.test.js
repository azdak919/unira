/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courrier et documents : le comptoir d’abord, des sections nommées par question ;
   formulaires nommés simplement et regroupés par besoin. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { FORMULAIRES_QC, THEMES_FORMULAIRES } from "../js/formulaires.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const registre = readFileSync(new URL("../js/modules-app.js", import.meta.url), "utf8");

test("la section s’appelle Courrier et documents", () => {
  assert.match(registre, /id: "papiers"/);
  assert.match(registre, /libelle: "Courrier et documents"/);
  assert.doesNotMatch(app, /Courrier et papiers/);
  assert.doesNotMatch(registre, /Courrier et papiers/);
});

test("le courrier répond dans l’ordre : organisme, enveloppes, adresse, preuves ; les règles sont dans Accès", () => {
  const vue = app.slice(app.indexOf("function vueCourrierMembre"), app.indexOf("function vueTextos"));
  assert.match(vue, /class="etiquette">\$\{echapper\(aLOrganismeCourrier\(\{ capitale: true \}\)\)\}/);
  const ordre = ['aLOrganismeCourrier({ capitale: true })', "Mes enveloppes", "Mon adresse postale", "Prouver mon adresse"]
    .map((titre) => vue.indexOf(titre));
  assert.ok(ordre.every((i, n) => i >= 0 && (n === 0 || i > ordre[n - 1])), String(ordre));
  assert.match(vue, /data-copier-adresse/);
  assert.match(vue, /data-attestation>Voir/);
  assert.match(vue, /data-attestation-residence>Voir/);
  assert.doesNotMatch(vue, /Qui touche à mon courrier|data-ouvrir-courrier/);
  const acces = app.slice(app.indexOf("function vueAccesMembre("), app.indexOf("function", app.indexOf("function vueAccesMembre(") + 10));
  assert.match(acces, /\$\{htmlPartage\(personne\)\}\n    \$\{blocReglesCourrier\(personne\)\}/, "Qui touche à mon courrier : dans Accès");
  const regles = app.slice(app.indexOf("function blocReglesCourrier("), app.indexOf("function vueAccesMembre("));
  assert.match(regles, /Qui touche à mon courrier/);
  assert.match(regles, /data-ouvrir-courrier/);
  assert.doesNotMatch(vue, /Seule la personne responsable|ne dit à personne où vous vivez/);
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

test("l’adresse s’écrit comme une adresse civique : le code Unira est l’appartement", async () => {
  const { lignesAdresse } = await import("../js/texte.js");
  const scenario = (await import("../data/scenario.json", { with: { type: "json" } })).default;
  const mathieu = scenario.personnes.find((p) => p.id === scenario.membreDemo);
  assert.deepEqual(lignesAdresse(mathieu), ["120, rue des Berges, app. U-1042", "Québec (Québec)  G1R 4S7"]);
  const fichiers = ["js/app.js", "js/specimens.js", "data/scenario.json"].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8")).join("\n");
  assert.doesNotMatch(fichiers, /aux soins d’Unira/);
  assert.match(readFileSync(new URL("../js/store.js", import.meta.url), "utf8"), /VERSION_STOCKAGE = 16/);
});

test("les attestations portent des dates complètes et l’échéance réelle", async () => {
  const { formaterDateLongue } = await import("../js/texte.js");
  assert.equal(formaterDateLongue("2026-09-01"), "1er septembre 2026");
  assert.equal(formaterDateLongue("2027-03-31"), "31 mars 2027");
  const specimens = readFileSync(new URL("../js/specimens.js", import.meta.url), "utf8");
  assert.doesNotMatch(specimens, /Valide jusqu’au 31 mars 2027/);
  assert.doesNotMatch(specimens, /feuille-date">\$\{echapper\(formaterMoment/);
});
