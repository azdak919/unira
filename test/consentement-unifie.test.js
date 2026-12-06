import assert from "node:assert/strict";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { ACCES_STANDARDS, CHOIX } from "../js/choix.js";
import { BOUTONS_CONSENTEMENT, MODES_CONSENTEMENT, htmlEcranSignature, htmlRecueilConsentement } from "../js/consentement-ui.js";
import {
  DUREES_ACCES,
  changerAcces,
  deposerConsentementSigne,
  domaineCouvert,
  enregistrerDemandeAcces,
  envoyerFormulaireConsentement,
  personnesInitiales,
  signerConsentement,
} from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const trait = [{ x: 0.1, y: 0.5 }, { x: 0.5, y: 0.2 }, { x: 0.8, y: 0.6 }];

test("un seul formulaire offre les quatre façons de consentir, en personne d’abord", () => {
  const page = htmlRecueilConsentement({ personneId: "mathieu", date: "2026-12-04", heure: "10:15", durees: DUREES_ACCES, motifs: CHOIX["motifs-acces"] });
  assert.equal(page.match(/<form/g).length, 1);
  assert.deepEqual(MODES_CONSENTEMENT.map(([id]) => id), ["personne", "en-ligne", "document", "deja"]);
  assert.match(page, /id="mode-personne" value="personne" checked/);
  assert.match(page, new RegExp(BOUTONS_CONSENTEMENT.personne));
  assert.match(page, /data-mode-panneau="document" hidden/);
  assert.match(page, /data-mode-panneau="document deja" hidden/);
});

test("chaque module du site a sa case, dans l’ordre de la navigation", () => {
  const ids = ACCES_STANDARDS.map(([id]) => id);
  assert.deepEqual(ids, ["courriel", "textos", "telephone", "coffre", "courrier", "agenda", "demarches", "notes"]);
  const page = htmlRecueilConsentement({ personneId: "mathieu", date: "2026-12-04", durees: DUREES_ACCES, motifs: CHOIX["motifs-acces"], organisme: "Maison des Berges" });
  assert.match(page, /<strong>Accès complet<\/strong><\/span>/);
  assert.doesNotMatch(page, /Tout ce qui suit|y compris/);
});

test("Accès complet et chaque module ouvrent seulement ce qu’ils nomment", () => {
  const personnes = personnesInitiales(scenario);
  const seul = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["courriel", "textos"], duree: "retrait", motif: "Suivi", consentementDejaDonne: true,
    lieu: "Comptoir", date: "2026-12-04", heure: "10:15",
  }, moment);
  assert.equal(seul.ok, true);
  assert.equal(domaineCouvert(seul.personne, "courriel"), true);
  assert.equal(domaineCouvert(seul.personne, "textos"), true);
  assert.equal(domaineCouvert(seul.personne, "telephone"), false);

  const autres = personnesInitiales(scenario);
  const complet = enregistrerDemandeAcces(autres, "mathieu", {
    elements: ["complet"], duree: "retrait", motif: "Suivi", consentementDejaDonne: true,
    lieu: "Comptoir", date: "2026-12-04", heure: "10:15",
  }, moment);
  assert.equal(complet.acces.elements.includes("courriel"), true);
  assert.equal(domaineCouvert(complet.personne, "telephone"), true);
  assert.equal(domaineCouvert(complet.personne, "notes"), true);
});

test("la signature en personne se fait sur l’écran de l’intervenant et garde le lieu", async () => {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["courrier"], duree: "retrait", motif: "Courrier", organisme: "Maison des Berges", contact: "Samira Nguyen",
  }, moment);
  const ecran = htmlEcranSignature({ acces: envoi.acces, personneNom: "Mathieu Bérubé", personneId: "mathieu", surPlace: true });
  assert.match(ecran, /Signature en personne/);
  assert.match(ecran, /name="sur-place" value="1"/);
  assert.match(ecran, /data-annuler-sur-place=/);
  assert.doesNotMatch(ecran, /#\/membre\/acces/);
  const signe = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite", traits: [trait], lieu: "En personne, avec Samira Nguyen", surPlace: true,
  }, moment);
  assert.equal(signe.ok, true);
  assert.equal(signe.acces.statut, "actif");
  assert.equal(signe.acces.consentement.lieu, "En personne, avec Samira Nguyen");
  assert.equal(signe.acces.consentement.mode, "signature-sur-place");
});

test("la personne peut refuser un formulaire à signer", () => {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", { elements: ["agenda"], duree: "retrait", motif: "Rendez-vous" }, moment);
  const refus = changerAcces(personnes, "mathieu", envoi.acces.id, "refuser", moment, "Refusé");
  assert.equal(refus.ok, true);
  assert.equal(envoi.acces.statut, "inactif");
  assert.equal(envoi.acces.motif, "refuse");
});

test("le document déposé garde le motif coché", () => {
  const personnes = personnesInitiales(scenario);
  const depot = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Formulaire papier", fichier: "f.pdf", contenu: "data:application/pdf;base64,JVBERi0xLjQK",
    elements: ["papiers"], duree: "retrait", motif: "Papiers choisis", lieu: "Comptoir", date: "2026-12-04", heure: "10:15",
  }, moment);
  assert.equal(depot.ok, true);
  assert.equal(depot.acces.motifDemande, "Papiers choisis");
});
