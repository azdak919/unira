import { test } from "node:test";
import assert from "node:assert/strict";
import { proposerSurDemarche, propositionsEnAttente, traiterPropositionDemarche, SOURCES_PROPOSITION } from "../js/store.js";

const base = () => [{ id: "u1", prenom: "Léa", demarches: [{ id: "d1", titre: "Logement", etapes: [{ id: "e1", libelle: "Déposer", fait: false }] }] }];
const moment = { date: "2026-12-08", heure: "10:00" };

test("l’usager demande de revoir les étapes : une proposition en attente, les étapes ne bougent pas", () => {
  const personnes = base();
  const r = proposerSurDemarche(personnes, "u1", "d1", { source: "usager", type: "revoir-etapes", note: "L’étape 1 est faite." }, moment);
  assert.equal(r.ok, true);
  const d = personnes[0].demarches[0];
  assert.equal(propositionsEnAttente(d).length, 1);
  assert.equal(d.etapes.length, 1);
  assert.equal(d.etapes[0].fait, false);
  // Une deuxième demande met la note à jour au lieu d’empiler.
  const r2 = proposerSurDemarche(personnes, "u1", "d1", { source: "usager", type: "revoir-etapes", note: "Précision" }, moment);
  assert.equal(r2.deja, true);
  assert.equal(propositionsEnAttente(d).length, 1);
  assert.equal(propositionsEnAttente(d)[0].note, "Précision");
  assert.equal(traiterPropositionDemarche(personnes, "u1", "d1", r.proposition.id, "faite", moment).ok, true);
  assert.equal(propositionsEnAttente(d).length, 0);
  // L’usager est avisé, avec un lien vers ses démarches.
  const avis = personnes[0].courriels[0];
  assert.equal(avis.expediteur, "avis@unira.ca");
  assert.match(avis.texte, /L’équipe a revu les étapes de « Logement »/);
  assert.equal(avis.lien.href, "#/membre/demarches");
});

test("prévu pour l’assistant local : mêmes propositions, source déclarée, rien d’appliqué sans l’équipe", () => {
  const personnes = base();
  assert.match(SOURCES_PROPOSITION["ia-locale"], /à vérifier/);
  const r = proposerSurDemarche(personnes, "u1", "d1", { source: "ia-locale", type: "etape", contenu: { libelle: "Apporter le bail" } }, moment);
  assert.equal(r.ok, true);
  assert.equal(personnes[0].demarches[0].etapes.length, 1);
  assert.equal(proposerSurDemarche(personnes, "u1", "d1", { source: "inconnue" }, moment).ok, false);
  assert.equal(proposerSurDemarche(personnes, "u1", "d1", { type: "effacer-tout" }, moment).ok, false);
});
