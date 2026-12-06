/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   L’adaptateur de transcription ne sort pas l’audio de la démo, et refuse
   un transcripteur de production non branché. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  SOURCE_DEMO,
  SOURCE_QUEBEC,
  creerTranscripteur,
  transcripteurDemo,
  transcripteurProduction,
} from "../js/transcription.js";

test("la démo renvoie le texte fourni, sans moteur ni réseau", async () => {
  const resultat = await transcripteurDemo().transcrire({
    texte: "Bonjour, ici [[Nadia]].",
    dureeSecondes: 34,
  });
  assert.equal(resultat.source, SOURCE_DEMO);
  assert.equal(resultat.texte, "Bonjour, ici [[Nadia]].");
  assert.equal(resultat.incertains, 1);
  assert.equal(resultat.langue, "fr");
  assert.equal(resultat.dureeSecondes, 34);
});

test("sans fonction d’envoi, le transcripteur de production refuse l’appel", async () => {
  await assert.rejects(
    () => transcripteurProduction().transcrire({ texte: "secret" }),
    /non branché/,
  );
  const branche = transcripteurProduction(async (entree) => ({
    texte: entree.texte,
    incertains: 0,
    langue: "fr",
    dureeSecondes: 1,
    source: SOURCE_QUEBEC,
  }));
  const resultat = await branche.transcrire({ texte: "Au Québec." });
  assert.equal(resultat.source, SOURCE_QUEBEC);
  assert.equal(resultat.texte, "Au Québec.");
});

test("creerTranscripteur exige transcrire(), et le dépôt documente l’hébergement au Québec", () => {
  assert.throws(() => creerTranscripteur({}), /transcrire/);
  const doc = readFileSync(new URL("../docs/transcription.md", import.meta.url), "utf8");
  assert.match(doc, /serveur au Québec/);
  assert.match(doc, /whisper\.cpp/);
  assert.match(doc, /Workers AI/);
  const adaptateur = readFileSync(new URL("../js/transcription.js", import.meta.url), "utf8");
  assert.doesNotMatch(adaptateur, /api\.openai|workers\.ai|openai\.com/);
});
