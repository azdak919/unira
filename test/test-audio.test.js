/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Tester l’audio : appareils, niveau, préférences, effacement. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CLE_AUDIO, ecrirePreferencesAudio, lirePreferencesAudio, niveauSignal, optionsAppareils } from "../js/test-audio.js";
import { effacerEtatLocal } from "../js/sortie-rapide.js";

function memoire() {
  const d = new Map();
  return { getItem: (k) => (d.has(k) ? d.get(k) : null), setItem: (k, v) => d.set(k, String(v)), removeItem: (k) => d.delete(k) };
}

test("liste des micros et sorties : défaut en premier, sans doublon, noms lisibles", () => {
  const appareils = [
    { kind: "audioinput", deviceId: "default", label: "Default - Casque USB" },
    { kind: "audioinput", deviceId: "abc", label: "Casque USB" },
    { kind: "audioinput", deviceId: "def", label: "" },
    { kind: "audiooutput", deviceId: "xyz", label: "Haut-parleurs" },
    { kind: "videoinput", deviceId: "cam", label: "Caméra" },
  ];
  assert.deepEqual(optionsAppareils(appareils, "audioinput"), [
    { id: "", libelle: "Micro par défaut (Casque USB)" },
    { id: "abc", libelle: "Casque USB" },
    { id: "def", libelle: "Micro 3" },
  ]);
  assert.deepEqual(optionsAppareils(appareils, "audiooutput"), [
    { id: "", libelle: "Sortie par défaut" },
    { id: "xyz", libelle: "Haut-parleurs" },
  ]);
});

test("niveau du micro : silence à 0, signal fort plafonné à 1", () => {
  assert.equal(niveauSignal(new Uint8Array(64).fill(128)), 0);
  assert.equal(niveauSignal(Uint8Array.from({ length: 64 }, (_, i) => (i % 2 ? 255 : 0))), 1);
  assert.equal(niveauSignal([]), 0);
});

test("les choix restent sur l’appareil ; Quitter rapidement les efface", () => {
  const local = memoire();
  ecrirePreferencesAudio(local, { micro: "abc", sortie: "xyz" });
  assert.deepEqual(lirePreferencesAudio(local), { micro: "abc", sortie: "xyz" });
  effacerEtatLocal(memoire(), local);
  assert.equal(local.getItem(CLE_AUDIO), null);
  local.setItem(CLE_AUDIO, "pas du json");
  assert.deepEqual(lirePreferencesAudio(local), { micro: "", sortie: "" });
});

test("la boîte : bouton dans Mon numéro, micro ouvert dès le clic, coupé à la fermeture", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const module = readFileSync(new URL("../js/test-audio.js", import.meta.url), "utf8");
  assert.match(html, /<dialog id="audio-dialogue"[^>]*aria-labelledby="audio-titre"/);
  assert.match(html, /Rien n’est enregistré, et le micro se coupe quand vous fermez\./);
  // Pas d’étape « Autoriser » : le micro s’ouvre au clic sur Tester l’audio ; Réessayer seulement après un refus.
  assert.match(html, /id="audio-autoriser" hidden>Réessayer</);
  // Le micro et l’AudioContext partent au clic, dans le même geste, avant tout await.
  assert.match(module, /const pret = debloquerAudio\(\);/);
  assert.match(module, /const micro = ouvrirMicro\(\);\s*if \(!dialogue\.open\) dialogue\.showModal\(\);/);
  assert.match(module, /contexteAudio\(\)/);
  assert.match(module, /analyse\?\.source\.disconnect/);
  // Le bouton vit dans « Mon numéro », une fois, avec les explications du micro.
  const telephone = readFileSync(new URL("../js/telephone.js", import.meta.url), "utf8");
  assert.match(telephone, /<button type="button" class="btn" data-tester-audio>Tester l’audio<\/button>/);
  assert.equal((telephone.match(/data-tester-audio/g) || []).length, 1);
  assert.match(module, /autoriser\.addEventListener\("click", ouvrirMicro\)/);
  assert.match(module, /dialogue\.addEventListener\("close", \(\) => \{\s*couperMicro\(\);/);
  assert.match(module, /piste\.stop\(\)/);
  // Le son test joue en boucle jusqu’à « Arrêter le son », et s’arrête à la fermeture.
  assert.match(module, /sonTest\.textContent = "Arrêter le son";/);
  assert.match(module, /couperMicro\(\);\s*basculerSon\(false\);/);
});
