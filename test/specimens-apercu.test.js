/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Aucun aperçu de document ne peut être vide : chaque pièce a un spécimen rempli, marqué SPÉCIMEN. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { renduAttestation, renduAttestationResidence, renduSpecimen } from "../js/specimens.js";
import { personnesInitiales } from "../js/store.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const texte = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

test("chaque document de chaque personne a un spécimen rempli et marqué SPÉCIMEN", () => {
  let vus = 0;
  for (const personne of personnesInitiales(scenario)) {
    for (const document of personne.documents || []) {
      const html = renduSpecimen(document, personne);
      assert.ok(html.trim().length > 200, `${personne.id}/${document.id} : aperçu vide`);
      assert.match(html, /SPÉCIMEN/, `${personne.id}/${document.id} : le marquage SPÉCIMEN manque`);
      assert.ok(texte(html).length > 40, `${personne.id}/${document.id} : aucun texte dans l’aperçu`);
      vus += 1;
    }
  }
  assert.ok(vus >= 5, "des documents sont testés");
});

test("les deux attestations sont remplies avec les données de la démo et marquées spécimen", () => {
  const mathieu = personnesInitiales(scenario).find((p) => p.id === scenario.membreDemo);
  for (const html of [renduAttestation(mathieu, scenario.aujourdhui), renduAttestationResidence(mathieu, scenario.aujourdhui)]) {
    assert.match(html, /SPÉCIMEN/);
    assert.match(html, /Mathieu/);
    assert.match(html, /120, rue des Berges/);
    assert.match(html, /G1R\u00a04S7/);
    assert.ok(texte(html).length > 300);
  }
});

test("aucune règle ne masque la feuille d’un spécimen (les fenêtres du bas ne visent que les dialog)", () => {
  assert.doesNotMatch(css, /^\.feuille[^-\w][^{]*\{\s*display: none/m);
  assert.match(css, /dialog\.feuille, \.nip-dialogue \{ display: none; \}/);
});

test("la fenêtre d’aperçu : une action principale, Fermer en icône, le reste en secondaire", () => {
  const boite = index.slice(index.indexOf('<dialog id="apercu"'), index.indexOf("</dialog>", index.indexOf('<dialog id="apercu"')));
  assert.equal((boite.match(/class="btn primary"/g) || []).length, 1);
  assert.match(boite, /id="imprimer-attestation"[^>]*>Imprimer</);
  assert.match(boite, /btn-fermer-feuille[^>]*data-fermer-apercu[^>]*aria-label="Fermer"|data-fermer-apercu[^>]*aria-label="Fermer"/);
  assert.match(boite, /btn btn-discret" id="telecharger-attestation"/);
  assert.match(boite, /data-zoom/);
});

test("chaque document numérisé de Mathieu a son spécimen dédié, pas une fiche générique", () => {
  const mathieu = personnesInitiales(scenario).find((personne) => personne.id === "mathieu");
  const sans = mathieu.documents.filter((document) => document.origine === "numerisation" && !document.specimen).map((document) => document.nom);
  assert.deepEqual(sans, []);
  for (const document of mathieu.documents) {
    const html = renduSpecimen(document, mathieu);
    assert.match(html, /SPÉCIMEN — DONNÉES FICTIVES/, document.nom);
    assert.doesNotMatch(html, /Fichier déposé dans ce navigateur/, `${document.nom} : pas la fiche par défaut`);
  }
  const nas = renduSpecimen(mathieu.documents.find((document) => document.specimen === "nas"), mathieu);
  assert.match(nas, /\*\*\* \*\*\* 000/, "le NAS n’est jamais affiché en entier");
});
