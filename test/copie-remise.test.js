/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Copie remise par Unira » : textes du filigrane et du pied de page, nom du fichier, historique. */
import assert from "node:assert/strict";
import test from "node:test";

import { dateCourte, lignesCopieRemise, nettoyerSaisie, nomCopieRemise, texteFiligrane } from "../js/copie-remise.js";
import { noterCopieRemise, personnesInitiales } from "../js/store.js";
import scenario from "./fixtures/scenario-equipe.js";

test("filigrane : le destinataire et la date, en clair", () => {
  assert.equal(dateCourte("2026-12-13"), "13 décembre 2026");
  assert.equal(dateCourte("2027-01-01"), "1er janvier 2027");
  assert.equal(texteFiligrane({ destinataire: "Refuge du quartier", date: "2026-12-13" }), "Copie remise à Refuge du quartier le 13 décembre 2026 — Unira");
});

test("pied de page : à qui, pour quoi, quand, et jamais une certification", () => {
  const lignes = lignesCopieRemise({ destinataire: "Refuge", usage: "hébergement", date: "2026-12-13" });
  assert.deepEqual(lignes.slice(0, 3), ["Remise à : Refuge", "Pour : hébergement", "Le : 13 décembre 2026"]);
  assert.match(lignes.at(-1), /Ne remplace pas la pièce originale\. Unira ne vérifie pas la pièce elle-même\./);
  assert.doesNotMatch(lignes.join(" "), /certifi|authenti/i);
  const vu = lignesCopieRemise({ destinataire: "Refuge", date: "2026-12-13", originalVu: { par: "Le Pont", date: "2026-12-10" } });
  assert.ok(vu.includes("Original vu par Le Pont le 10 décembre 2026."));
  assert.ok(!vu.some((l) => l.startsWith("Pour :")), "sans usage, pas de ligne vide");
});

test("nom du fichier et saisie nettoyée", () => {
  assert.equal(nomCopieRemise("Carte d’assurance maladie (RAMQ)", "Refuge du quartier", "2026-12-13"), "copie-remise-carte-d-assurance-maladie-ramq-refuge-du-quartier-2026-12-13.jpg");
  assert.equal(nettoyerSaisie("  a\n\tb  ", 80), "a b");
  assert.equal(nettoyerSaisie("x".repeat(200), 80).length, 80);
});

test("chaque copie remise est notée dans l’historique ; le destinataire est obligatoire", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = personnes.find((p) => p.id === "mathieu");
  const piece = mathieu.documents[0];
  const moment = { date: "2026-12-13", heure: "10:00" };
  assert.equal(noterCopieRemise(personnes, "mathieu", piece.id, { destinataire: "   " }, moment).erreur, "destinataire");
  const r = noterCopieRemise(personnes, "mathieu", piece.id, { destinataire: " Refuge\ndu quartier ", usage: "hébergement", originalVuPar: "Le Pont", par: "Samira" }, moment);
  assert.equal(r.ok, true);
  assert.deepEqual(r.copie, { destinataire: "Refuge du quartier", usage: "hébergement", date: "2026-12-13", heure: "10:00", par: "Samira" });
  assert.deepEqual(piece.originalVu, { par: "Le Pont", date: "2026-12-13" });
  assert.equal(piece.copies.length, 1);
  assert.equal(noterCopieRemise(personnes, "mathieu", "inconnu", { destinataire: "x" }, moment).erreur, "introuvable");
});
