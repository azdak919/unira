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

test("suggestions d’agenda : repérées, jamais ajoutées sans « Ajouter » ; ignorer les retire", async () => {
  const { suggererRendezVous, suggestionsAgendaEnAttente, traiterSuggestionAgenda } = await import("../js/store.js");
  const personnes = [{ id: "u1", prenom: "Léa", rendezvous: [] }];
  const r = suggererRendezVous(personnes, "u1", { source: "courriel", objet: "Convocation CLSC", date: "2026-12-15", heure: "14:30", lieu: "CLSC", origine: { type: "courriel", objet: "Convocation" } }, moment);
  assert.equal(r.ok, true);
  assert.equal(personnes[0].rendezvous.length, 0, "rien n’entre seul à l’agenda");
  assert.equal(suggererRendezVous(personnes, "u1", { source: "courriel", objet: "Convocation CLSC", date: "2026-12-15" }, moment).deja, true);
  assert.equal(suggererRendezVous(personnes, "u1", { source: "usager", objet: "X", date: "2026-12-15" }, moment).ok, false);
  const ajout = traiterSuggestionAgenda(personnes, "u1", r.suggestion.id, "ajouter");
  assert.equal(ajout.ok, true);
  assert.equal(personnes[0].rendezvous.length, 1);
  assert.equal(suggestionsAgendaEnAttente(personnes[0]).length, 0);
  const autre = suggererRendezVous(personnes, "u1", { source: "ia-locale", objet: "Rappel impôt", date: "2027-03-01" }, moment);
  assert.equal(traiterSuggestionAgenda(personnes, "u1", autre.suggestion.id, "ecarter").ok, true);
  assert.equal(personnes[0].rendezvous.length, 1);
});

test("suggestions d’agenda : montrées à l’accueil, et pas plus larges que l’agenda en dessous", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const accueil = app.slice(app.indexOf("function vueAccueil("), app.indexOf("function vueCourrielMembre("));
  assert.match(accueil, /htmlSuggestionsApercu\(personne\)/);
  assert.match(app, /<a class="suggestions-apercu" href="#\/membre\/agenda">/);
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /\.suggestions-agenda \{[^}]*max-width: var\(--largeur-lecture\)/);
  assert.match(css, /\.suggestions-agenda \{ max-width: calc\(var\(--largeur-lecture\) \+ 2rem \+ 30rem\); \}/);
});
