/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sons du téléphone : DTMF, tonalité de retour d’appel, fin d’appel ; rien ne casse sans audio. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  DTMF,
  RETOUR_APPEL,
  arreterSonnerie,
  debloquerAudio,
  demarrerSonnerie,
  estSortieHautParleur,
  jouerFinAppel,
  jouerTouche,
  reglerHautParleur,
  reglerVolumeSonnerie,
  sonnerieEnCours,
  utiliserFabriqueAudio,
} from "../js/sons-appel.js";

function fauxAudio(journal) {
  return function FauxAudio() {
    this.currentTime = 0;
    this.state = "suspended";
    this.destination = {};
    this.resume = async () => {
      journal.reprises += 1;
      this.state = "running";
    };
    const parametre = (depart = 1) => {
      const gain = { value: depart, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} };
      return gain;
    };
    this.createGain = () => {
      const noeud = { gain: parametre(), connect() { journal.branches += 1; }, disconnect() {} };
      journal.gains.push(noeud.gain);
      return noeud;
    };
    this.createOscillator = () => {
      const osc = { connect() {}, start() { journal.demarrages += 1; }, stop() { journal.arrets += 1; }, frequency: {} };
      Object.defineProperty(osc.frequency, "value", { set(valeur) { journal.frequences.push(valeur); } });
      return osc;
    };
    this.createMediaStreamDestination = () => ({ stream: { id: "flux-test" }, connect() {} });
  };
}

function fauxElement(journal) {
  return () => ({
    srcObject: null,
    volume: 1,
    playsInline: false,
    preload: "",
    play: async () => { journal.lectures += 1; },
    setAttribute() {},
    setSinkId: async (id) => { journal.sorties.push(id); },
  });
}

function journalVide() {
  return { frequences: [], arrets: 0, demarrages: 0, reprises: 0, lectures: 0, branches: 0, gains: [], sorties: [] };
}

test("chaque touche a ses deux fréquences DTMF", () => {
  const journal = journalVide();
  utiliserFabriqueAudio(fauxAudio(journal), fauxElement(journal));
  assert.equal(Object.keys(DTMF).length, 12);
  assert.equal(jouerTouche("5"), true);
  assert.deepEqual(journal.frequences, [770, 1336]);
  assert.equal(jouerTouche("#"), true);
  assert.deepEqual(journal.frequences.slice(2), [941, 1477]);
  assert.equal(jouerTouche("x"), false);
});

test("la sonnerie (440 + 480 Hz) part, change de volume au haut-parleur et s’arrête", () => {
  const journal = journalVide();
  utiliserFabriqueAudio(fauxAudio(journal), fauxElement(journal));
  assert.deepEqual(RETOUR_APPEL.frequences, [440, 480]);
  assert.equal(RETOUR_APPEL.son, 2);
  assert.equal(RETOUR_APPEL.silence, 4);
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

test("le contexte se débloque avant de sonner, et le haut-parleur change le volume de l’élément", async () => {
  const journal = journalVide();
  utiliserFabriqueAudio(fauxAudio(journal), fauxElement(journal));
  assert.equal(await debloquerAudio(), true);
  assert.equal(journal.reprises, 1);
  assert.equal(journal.lectures, 1);
  assert.equal(demarrerSonnerie({ hautParleur: false, cycles: 1 }), true);
  const ok = await reglerHautParleur(true);
  assert.equal(ok, true);
  assert.ok(journal.gains.some((gain) => gain.value > 1));
});

test("une sortie haut-parleur se reconnaît sans confondre un casque", () => {
  assert.equal(estSortieHautParleur({ label: "Speaker" }), true);
  assert.equal(estSortieHautParleur({ label: "Haut-parleur" }), true);
  assert.equal(estSortieHautParleur({ label: "Headphones" }), false);
  assert.equal(estSortieHautParleur({ label: "Casque USB" }), false);
  assert.equal(estSortieHautParleur({ label: "" }), false);
});

test("les sons sont branchés sur l’appel", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /const pret = debloquerAudio\(\);/);
  assert.match(app, /demarrerSonnerie\(\{ hautParleur: appelUi\.hautParleur \}\)/);
  assert.match(app, /arreterSonnerie\(\);\s*jouerTonaliteEchec\(\);/);
  assert.match(app, /jouerTouche\(touche\.dataset\.touche\);/);
  assert.match(app, /jouerTouche\(toucheAppel\.dataset\.toucheAppel/);
  assert.match(app, /reglerHautParleur\(appelUi\.hautParleur\)/);
  assert.match(app, /if \(!echoue\) jouerFinAppel/);
  const appel = readFileSync(new URL("../js/appel.js", import.meta.url), "utf8");
  assert.match(appel, /export const DELAI_SANS_REPONSE_MS = 6000;/);
});

test("le son test joue en boucle jusqu’à l’arrêt", async () => {
  const { demarrerSonTest, arreterSonTest, sonTestEnCours } = await import("../js/sons-appel.js");
  const journal = journalVide();
  utiliserFabriqueAudio(fauxAudio(journal), fauxElement(journal));
  assert.equal(demarrerSonTest(), true);
  assert.equal(sonTestEnCours(), true);
  assert.deepEqual(journal.frequences.slice(0, 3), [523, 659, 784]);
  arreterSonTest();
  assert.equal(sonTestEnCours(), false);
});
