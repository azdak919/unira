/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Prototype de transcription : sortie whisper.cpp (-ojf) vers le format de la boîte vocale. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { SEUIL_DEFAUT, motsDepuisWhisper, versUnira } from "../scripts/transcription/vers-unira.mjs";
import { segmentsTranscription } from "../js/boite-vocale.js";

const jeton = (text, p) => ({ text, p });
// Extrait réel de l’essai (modèle small) : « Adya » au lieu de « Nadia », un « 1 » perdu dans le numéro.
const sortie = {
  result: { language: "fr" },
  transcription: [{
    offsets: { from: 0, to: 13_800 },
    tokens: [
      jeton("[_BEG_]", 0.9), jeton(" Bonjour", 0.81), jeton(",", 0.2), jeton(" ici", 0.93),
      jeton(" Ad", 0.07), jeton("ya", 0.6), jeton(" de", 0.97), jeton(" la", 0.95),
      jeton(" journée", 0.95), jeton(".", 0.4),
      jeton(" au", 0.95), jeton(" 4", 0.54), jeton("-", 0.27), jeton("8", 0.98), jeton("-", 0.98), jeton("5", 0.99), jeton(".", 0.3),
      jeton("[_TT_656]", 0.04),
    ],
  }],
};

test("les jetons deviennent des mots ; la ponctuation de fin ne compte pas, celle du milieu oui", () => {
  const mots = motsDepuisWhisper(sortie);
  assert.deepEqual(mots.map((mot) => mot.texte), ["Bonjour,", "ici", "Adya", "de", "la", "journée.", "au", "4-8-5."]);
  assert.equal(mots[0].p, 0.81);
  assert.equal(mots[5].p, 0.95);
  assert.equal(mots[7].p, 0.27);
});

test("sous le seuil : [[mot]], sans la ponctuation ; lisible par la page de la boîte vocale", () => {
  assert.equal(SEUIL_DEFAUT, 0.35);
  const resultat = versUnira(sortie);
  assert.equal(resultat.texte, "Bonjour, ici [[Adya]] de la journée. au [[4-8-5]].");
  assert.equal(resultat.incertains, 2);
  assert.equal(resultat.langue, "fr");
  assert.equal(resultat.dureeSecondes, 14);
  assert.deepEqual(segmentsTranscription(resultat.texte).filter((s) => s.genre === "incertain").map((s) => s.texte), ["Adya", "4-8-5"]);
  // Deux mots incertains de suite : un seul passage.
  const suite = versUnira({ transcription: [{ tokens: [jeton(" même", 0.1), jeton(" oubelle", 0.2), jeton(" verge", 0.9)] }] });
  assert.equal(suite.texte, "[[même oubelle]] verge");
});

test("le script reste local : fichiers temporaires effacés, aucun appel réseau", () => {
  const script = readFileSync(new URL("../scripts/transcription/transcrire.sh", import.meta.url), "utf8");
  assert.match(script, /trap 'rm -rf "\$temp"' EXIT/);
  assert.match(script, /-l fr/);
  assert.doesNotMatch(script, /curl|wget|https?:\/\//);
});
