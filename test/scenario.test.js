import assert from "node:assert/strict";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  ajouterCourriel,
  ajouterDocument,
  apercuIntervenant,
  contenuDocumentVisible,
  marquerRemise,
  personnesInitiales,
  reglerConsentement,
  resumeCourriel,
  signalerPerte,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-11-29", heure: "09:15" };

test("le courriel de Camille reste illisible pour l’intervenante, le document partagé non", () => {
  const personnes = personnesInitiales(scenario);
  const camille = trouverPersonne(personnes, "camille");
  const convocation = camille.documents.find((document) => document.id === "doc-convocation");
  assert.equal(contenuDocumentVisible(camille, convocation, "membre"), true);
  assert.equal(contenuDocumentVisible(camille, convocation, "intervenant"), true);
  assert.match(apercuIntervenant(camille, convocation), /14 h 30/);
  assert.equal(camille.courriels.some((courriel) => courriel.objet.includes("2026-12-02")), true);
  assert.equal(resumeCourriel(camille).recus, 2);
});

test("un courriel envoyé augmente le compteur commun, sans exposer le texte", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = ajouterCourriel(personnes, "camille", {
    destinataire: "accueil@maison-des-berges.exemple",
    objet: "Je serai là",
    texte: "Je serai à la rencontre.",
  }, moment);
  assert.equal(resultat.ok, true);
  const camille = trouverPersonne(personnes, "camille");
  assert.equal(resumeCourriel(camille).envoyes, 1);
  assert.equal(camille.courriels[0].texte.includes("rencontre"), true);
});

test("retirer le partage masque le document des deux côtés de la règle", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = reglerConsentement(personnes, "camille", "partage", false);
  assert.equal(resultat.ok, true);
  const camille = trouverPersonne(personnes, "camille");
  const convocation = camille.documents.find((document) => document.id === "doc-convocation");
  assert.equal(convocation.partage, false);
  assert.equal(contenuDocumentVisible(camille, convocation, "intervenant"), false);
  assert.equal(contenuDocumentVisible(camille, convocation, "membre"), true);
  assert.match(apercuIntervenant(camille, convocation), /pas partagé/);
});

test("Aïcha garde son courrier fermé et sans texte", () => {
  const aicha = trouverPersonne(personnesInitiales(scenario), "aicha");
  assert.equal(aicha.consentements.ouvrirCourrier, false);
  assert.equal(aicha.plis[0].etat, "non-ouvert");
  assert.equal(aicha.documents.length, 0);
  assert.equal(aicha.courriels.length, 0);
});

test("un document déposé peut être partagé seulement si le consentement le permet", () => {
  const personnes = personnesInitiales(scenario);
  reglerConsentement(personnes, "camille", "partage", false);
  const refuse = ajouterDocument(personnes, "camille", { nom: "note.pdf", classe: "autre", partage: true }, moment);
  assert.equal(refuse.ok, false);
  const garde = ajouterDocument(personnes, "camille", { nom: "note.pdf", classe: "autre", partage: false }, moment);
  assert.equal(garde.ok, true);
  assert.equal(trouverPersonne(personnes, "camille").documents[0].nom, "note.pdf");
});

test("la perte verrouille le dépôt puis la remise le rouvre, des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const signale = signalerPerte(personnes, "camille", moment);
  assert.equal(signale.ok, true);
  assert.equal(signale.personne.perte.etape, 2);
  const camille = trouverPersonne(personnes, "camille");
  const convocation = camille.documents.find((document) => document.id === "doc-convocation");
  assert.equal(contenuDocumentVisible(camille, convocation, "membre"), false);
  assert.equal(marquerRemise(personnes, "camille", { date: "2026-11-29", heure: "16:00" }).ok, true);
  assert.equal(contenuDocumentVisible(camille, convocation, "membre"), true);
  assert.equal(camille.numero, "418 555-0142");
});

test("le scénario ne contient pas de solde ni de carte de paiement", () => {
  const brut = JSON.stringify(scenario);
  assert.equal(brut.includes("solde"), false);
  assert.equal(brut.includes("épargne"), false);
  assert.equal(brut.includes("KOHO"), false);
});
