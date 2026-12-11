import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { aLOrganisme, formaterAvecArticle, formaterHeure, formaterMoment } from "../js/texte.js";

test("heures : toujours avec les minutes, « 9 h 00 » et « 9 h 30 »", () => {
  assert.equal(formaterHeure("09:00"), "9\u00a0h\u00a000");
  assert.equal(formaterHeure("14:00"), "14\u00a0h\u00a000");
  assert.equal(formaterHeure("14"), "14\u00a0h\u00a000");
  assert.equal(formaterHeure("09:30"), "9\u00a0h\u00a030");
  assert.equal(formaterHeure("10:05"), "10\u00a0h\u00a005");
  assert.match(formaterAvecArticle("2026-11-30", "09:00"), /à 9\u00a0h\u00a000$/);
});

test("une heure écrite en dur a ses minutes : « à 10 h 00 », pas « à 10 h »", () => {
  for (const fichier of ["js/app.js", "js/store.js", "js/parcours-ui.js", "js/telephone.js", "data/scenario.json"]) {
    const texte = readFileSync(new URL(`../${fichier}`, import.meta.url), "utf8");
    assert.doesNotMatch(texte, /\bà \d{1,2}(?: |\u00a0|\\u00a0)h(?![ \u00a0]?\d{2}|\\u00a0\d{2})/, fichier);
  }
});

test("le nom de l’organisme prend son article", () => {
  assert.equal(aLOrganisme("Maison des Berges"), "à la Maison des Berges");
  assert.equal(aLOrganisme("Maison des Berges", { capitale: true }), "À la Maison des Berges");
});

test("un seul format de date : l’année seulement si elle diffère de celle de référence", () => {
  const reference = "2026-12-06";
  assert.doesNotMatch(formaterMoment("2026-11-30", null, reference), /2026/);
  assert.match(formaterMoment("2027-11-30", null, reference), /2027/);
});
