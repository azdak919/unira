/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Boîte vocale : accès par 1, transcriptions avec mots incertains. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { aDesDoutes, composeBoiteVocale, htmlBoiteVocale, htmlCarteBoiteVocale, htmlTranscription, segmentsTranscription, texteTranscription } from "../js/boite-vocale.js";

test("composer 1, ou son propre numéro, mène à la boîte vocale", () => {
  assert.equal(composeBoiteVocale("1", "418 555-0142"), true);
  assert.equal(composeBoiteVocale("4185550142", "418 555-0142"), true);
  assert.equal(composeBoiteVocale("11", "418 555-0142"), false);
  assert.equal(composeBoiteVocale("5818495026", "418 555-0142"), false);
  assert.equal(composeBoiteVocale("", "418 555-0142"), false);
});

test("transcription : mots incertains soulignés, passages inaudibles marqués, rien d’injecté", () => {
  const texte = "Ici [[Nadia]], dossier [[4 2 1 7]]. [[inaudible]] Merci <b>.";
  assert.deepEqual(segmentsTranscription(texte).map((s) => s.genre), ["sur", "incertain", "sur", "incertain", "sur", "inaudible", "sur"]);
  const html = htmlTranscription(texte);
  assert.match(html, /<mark class="mot-incertain" title="Mot incertain">Nadia<\/mark>/);
  assert.match(html, /<span class="passage-inaudible">\(inaudible\)<\/span>/);
  assert.match(html, /Merci &lt;b&gt;\./);
  assert.equal(texteTranscription("Ici [[Nadia]]. [[inaudible]]"), "Ici Nadia (incertain). (inaudible)");
  assert.equal(aDesDoutes("Tout est clair."), false);
});

test("page : nouveaux en premier par date, Rappeler, Supprimer, mention de confidentialité", () => {
  const vocaux = [
    { id: "a", de: "Atelier", numero: "418 555-0133", duree: "0 min 28", date: "2026-11-27", heure: "11:02", lu: true, texte: "Bonjour." },
    { id: "b", de: "Numéro inconnu", numero: "418 555-0164", duree: "0 min 22", date: "2026-12-02", heure: "16:05", lu: false, texte: "Pour [[monsieur]]." },
  ];
  const html = htmlBoiteVocale(vocaux);
  assert.ok(html.indexOf("Numéro inconnu") < html.indexOf("Atelier"));
  assert.match(html, /pastille-nouveau">Nouveau/);
  assert.match(html, /data-composer-numero="418 555-0164" data-appel-nom=""/);
  assert.match(html, /data-supprimer-vocal="a"/);
  assert.match(html, /Certains mots sont incertains/);
  assert.match(html, /l’équipe voit qu’un message existe, pas son contenu/);
  assert.match(htmlCarteBoiteVocale(vocaux), /1 nouveau message sur 2\./);
  assert.match(htmlBoiteVocale([]), /Aucun message vocal pour le moment\./);
});

test("branchements : route, touche 1, Appeler, exemples de la démo", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /aria-label="1, boîte vocale"/);
  assert.match(app, /if \(composeBoiteVocale\(numeroCompose, membreDemo\(\)\?\.numero\)\) \{/);
  assert.match(app, /if \(canal === "telephone" && id === "boite-vocale"\) \{/);
  const scenario = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));
  const vocaux = scenario.personnes[0].vocaux;
  assert.ok(vocaux.length >= 4);
  assert.ok(vocaux.some((vocal) => vocal.texte.includes("[[inaudible]]")));
});
