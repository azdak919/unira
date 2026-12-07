/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Libellés de lieu : l’organisme du dossier, pas le « comptoir d’Unira ». */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { aLOrganisme, articleOrganisme } from "../js/texte.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const store = readFileSync(new URL("../js/store.js", import.meta.url), "utf8");
const scenario = readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8");
const choix = readFileSync(new URL("../js/choix.js", import.meta.url), "utf8");
const cycle = readFileSync(new URL("../functions/lib/jeu-cycle-demo.js", import.meta.url), "utf8");

test("l’article s’accorde devant le nom de l’organisme", () => {
  assert.equal(articleOrganisme("Maison des Berges"), "la");
  assert.equal(articleOrganisme("Centre Jacques-Cartier"), "le");
  assert.equal(articleOrganisme("Office municipal d’habitation"), "le");
  assert.equal(articleOrganisme("l’Accueil temporaire"), "l");
  assert.equal(articleOrganisme("Les Halles du quartier"), "les");
  assert.equal(articleOrganisme("Refuge temporaire", "le"), "le");
  assert.equal(aLOrganisme("Maison des Berges"), "à la Maison des Berges");
  assert.equal(aLOrganisme("Maison des Berges", { capitale: true }), "À la Maison des Berges");
  assert.equal(aLOrganisme("Maison des Berges", { preposition: "vers" }), "vers la Maison des Berges");
  assert.equal(aLOrganisme("Centre Jacques-Cartier"), "au Centre Jacques-Cartier");
  assert.equal(aLOrganisme("Centre Jacques-Cartier", { preposition: "vers" }), "vers le Centre Jacques-Cartier");
  assert.equal(aLOrganisme("Office municipal d’habitation", { article: "l" }), "à l’Office municipal d’habitation");
  assert.equal(aLOrganisme(""), "à l’organisme");
});

test("le scénario donne le nom et l’article de l’organisme, et les vues ne les écrivent pas en dur", () => {
  assert.match(scenario, /"nom": "Maison des Berges"/);
  assert.match(scenario, /"article": "la"/);
  assert.doesNotMatch(app, /Maison des Berges/);
  assert.doesNotMatch(choix, /Maison des Berges/);
});

test("les libellés du courrier, des avis et des rappels viennent de l’organisme du dossier", () => {
  assert.match(app, /À retirer \$\{aLOrganismeCourrier\(\)\}/);
  assert.doesNotMatch(app, /Elle vous attend \$\{aLOrganismeCourrier\(\)\}, du lundi/);
  assert.match(app, /en chemin \$\{aLOrganismeCourrier\(\{ preposition: "vers" \}\)\}/);
  assert.match(app, /aLOrganismeCourrier\(\{ capitale: true \}\)/);
  assert.match(store, /Arrivée \$\{aLOrganisme\(lieuCourrierPersonne\(personne\)\)\}/);
  assert.match(store, /Une enveloppe vous attend \$\{aLOrganisme\(lieuCourrierPersonne\(personne\)\)\}/);
  assert.match(store, /function libelleCanalContact/);
  assert.match(choix, /export function choixRappels/);
  assert.match(app, /libelleCanalContact\(id, nomOrganismeCourrier\(\), articleOrganismeCourrier\(\)\)/);
  assert.match(app, /choixRappels\(nomOrganismeCourrier\(\), articleOrganismeCourrier\(\)\)/);
});

test("le courrier ne parle plus du comptoir d’Unira, sans toucher aux comptoirs officiels ni au code de comptoir", () => {
  for (const source of [app, store]) {
    assert.doesNotMatch(source, /Au comptoir d['’]Unira/);
    assert.doesNotMatch(source, /À retirer au comptoir/);
    assert.doesNotMatch(source, /attend au comptoir/);
    assert.doesNotMatch(source, /vers le comptoir/);
    assert.doesNotMatch(source, /Avis au comptoir/);
    assert.doesNotMatch(source, /Arrivée au comptoir/);
  }
  assert.doesNotMatch(app, /spécimen se montre au comptoir\./);
  assert.match(app, /au comptoir de Services Québec/);
  assert.match(scenario, /comptoir alimentaire/);
  const audit = readFileSync(new URL("../functions/lib/audit.js", import.meta.url), "utf8");
  assert.match(audit, /code de comptoir/);
});

test("le jeu de cycle reprend le lieu de l’organisme, pas un comptoir postal", () => {
  assert.doesNotMatch(cycle, /Récupération du courrier au comptoir/);
  assert.doesNotMatch(cycle, /Comptoir postal/);
  assert.match(cycle, /Récupération du courrier à la Maison des Berges/);
});
