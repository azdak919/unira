/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sons du téléphone : DTMF, tonalité de retour d’appel, fin d’appel ; rien ne casse sans audio. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  DTMF,
  RETOUR_APPEL,
  arreterSonnerie,
  demarrerSonnerie,
  jouerFinAppel,
  jouerTouche,
  reglerVolumeSonnerie,
  sonnerieEnCours,
  utiliserFabriqueAudio,
} from "../js/sons-appel.js";

function fauxAudio(journal) {
  return function FauxAudio() {
    this.currentTime = 0;
    this.state = "running";
    this.destination = {};
    const parametre = () => ({ value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
    this.createGain = () => ({ gain: parametre(), connect() {}, disconnect() {} });
    this.createOscillator = () => {
      const osc = { connect() {}, start() {}, stop() { journal.arrets += 1; }, frequency: {} };
      Object.defineProperty(osc.frequency, "value", { set(valeur) { journal.frequences.push(valeur); } });
      return osc;
    };
  };
}

test("chaque touche a ses deux fréquences DTMF", () => {
  const journal = { frequences: [], arrets: 0 };
  utiliserFabriqueAudio(fauxAudio(journal));
  assert.equal(Object.keys(DTMF).length, 12);
  assert.equal(jouerTouche("5"), true);
  assert.deepEqual(journal.frequences, [770, 1336]);
  assert.equal(jouerTouche("#"), true);
  assert.deepEqual(journal.frequences.slice(2), [941, 1477]);
  assert.equal(jouerTouche("x"), false);
});

test("la sonnerie (440 + 480 Hz) part, change de volume au haut-parleur et s’arrête", () => {
  const journal = { frequences: [], arrets: 0 };
  utiliserFabriqueAudio(fauxAudio(journal));
  assert.deepEqual(RETOUR_APPEL.frequences, [440, 480]);
  assert.equal(demarrerSonnerie({ cycles: 2 }), true);
  assert.equal(sonnerieEnCours(), true);
  assert.deepEqual(journal.frequences, [440, 480, 440, 480]);
  assert.doesNotThrow(() => reglerVolumeSonnerie(true));
  arreterSonnerie();
  assert.equal(sonnerieEnCours(), false);
  assert.equal(jouerFinAppel(), true);
});

test("sans audio (bloqué ou absent), rien ne casse", () => {
  utiliserFabriqueAudio(() => { throw new Error("audio bloqué"); });
  assert.equal(jouerTouche("1"), false);
  assert.equal(demarrerSonnerie(), false);
  assert.equal(jouerFinAppel(), false);
  assert.doesNotThrow(() => arreterSonnerie());
});

test("les sons sont branchés sur l’appel", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /demarrerSonnerie\(\{ hautParleur: false \}\);\s*peindreAppel\(depart\);/);
  assert.match(app, /arreterSonnerie\(\);\s*jouerTonaliteEchec\(\);/);
  assert.match(app, /jouerTouche\(touche\.dataset\.touche\);/);
  assert.match(app, /jouerTouche\(toucheAppel\.dataset\.toucheAppel/);
  assert.match(app, /reglerVolumeSonnerie\(appelUi\.hautParleur\);/);
  assert.match(app, /if \(!echoue\) jouerFinAppel/);
});

test("le son test joue en boucle jusqu’à l’arrêt", async () => {
  const { demarrerSonTest, arreterSonTest, sonTestEnCours } = await import("../js/sons-appel.js");
  const journal = { frequences: [], arrets: 0 };
  utiliserFabriqueAudio(fauxAudio(journal));
  assert.equal(demarrerSonTest(), true);
  assert.equal(sonTestEnCours(), true);
  assert.deepEqual(journal.frequences.slice(0, 3), [523, 659, 784]);
  arreterSonTest();
  assert.equal(sonTestEnCours(), false);
});
