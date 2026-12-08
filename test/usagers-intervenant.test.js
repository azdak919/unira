import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  ajouterUsager,
  changerAcces,
  classerAcces,
  enregistrerDemandeAcces,
  personnesInitiales,
  traceConsentement,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("créer un usager l’ajoute et le rend sélectionnable", () => {
  const personnes = personnesInitiales(scenario);
  const avant = personnes.length;
  const incomplet = ajouterUsager(personnes, { prenom: "", nom: "Roy" });
  assert.equal(incomplet.ok, false);
  assert.equal(personnes.length, avant);

  const cree = ajouterUsager(personnes, {
    prenom: "Lina",
    nom: "Gagnon",
    contact: "418 555-0199",
    note: "Passe le matin.",
  });
  assert.equal(cree.ok, true);
  assert.equal(personnes.length, avant + 1);
  assert.equal(trouverPersonne(personnes, cree.personne.id), cree.personne);
  assert.equal(cree.personne.prenom, "Lina");
  assert.equal(cree.personne.nom, "Gagnon");
  assert.equal(cree.personne.telephone, "");
  // Chaque usager reçoit son adresse Unira (prenom.nom.1@unira.ca, .2 pour un homonyme).
  assert.equal(cree.personne.courriel, "lina.gagnon.1@unira.ca");
  assert.equal(cree.personne.noteAccueil, "");
  assert.equal(cree.personne.ajoutDemo, true);
  assert.deepEqual(cree.personne.courriels, []);
  assert.equal(classerAcces(cree.personne).actifs.length, 0);

  const courriel = ajouterUsager(personnes, {
    prenom: "Noam",
    nom: "Roy",
    contact: "noam@exemple.qc",
  });
  assert.equal(courriel.ok, true);
  // L’adresse personnelle donnée en contact n’est pas gardée : seule l’adresse Unira l’est.
  assert.equal(courriel.personne.courriel, "noam.roy.1@unira.ca");
  assert.equal(courriel.personne.telephone, "");
  assert.notEqual(courriel.personne.id, cree.personne.id);

  const homonyme = ajouterUsager(personnes, { prenom: "Lina", nom: "Gagnon" });
  assert.equal(homonyme.ok, true);
  assert.notEqual(homonyme.personne.id, cree.personne.id);
  assert.equal(trouverPersonne(personnes, homonyme.personne.id).prenom, "Lina");
});

test("une demande d’accès simple reste en attente", () => {
  const personnes = personnesInitiales(scenario);
  const vide = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: [],
    duree: "30",
    motif: "Préparer le rendez-vous",
  }, moment);
  assert.equal(vide.erreur, "elements");

  const resultat = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["courrier", "agenda"],
    duree: "30",
    motif: "Préparer le rendez-vous de jeudi",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "en-attente");
  assert.equal(resultat.acces.equipeSoins, false);
  assert.equal(traceConsentement(resultat.acces), null);
  assert.match(resultat.acces.portee, /Courrier/);
  assert.match(resultat.acces.portee, /Agenda/);
  assert.doesNotMatch(resultat.acces.portee, /Accès complet/);
  assert.equal(resultat.acces.duree, "30 jours");
  assert.equal(resultat.acces.motifDemande, "Préparer le rendez-vous de jeudi");
  assert.equal(classerAcces(resultat.personne).attente.some((acces) => acces.id === resultat.acces.id), true);
  assert.equal(resultat.personne.courriels.some((courriel) => /Préparer le rendez-vous/.test(courriel.texte || "")), false);
});

test("un consentement déjà donné exige le lieu, la date et l’heure, puis se retire", () => {
  const personnes = personnesInitiales(scenario);
  const sansLieu = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["papiers"],
    duree: "7",
    motif: "Consulter les documents du dossier",
    consentementDejaDonne: true,
    lieu: "",
    date: "2026-12-04",
    heure: "09:30",
  }, moment);
  assert.equal(sansLieu.erreur, "consentement");

  const sansDate = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["papiers"],
    duree: "7",
    motif: "Consulter les documents du dossier",
    consentementDejaDonne: true,
    lieu: "Maison des Berges — accueil",
    date: "2026-13-40",
    heure: "09:30",
  }, moment);
  assert.equal(sansDate.erreur, "consentement");

  const sansHeure = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["papiers"],
    duree: "7",
    motif: "Consulter les documents du dossier",
    consentementDejaDonne: true,
    lieu: "Maison des Berges — accueil",
    date: "2026-12-04",
    heure: "25:00",
  }, moment);
  assert.equal(sansHeure.erreur, "consentement");
  assert.equal(classerAcces(trouverPersonne(personnes, "mathieu")).actifs.some((acces) => acces.consentement), false);

  const resultat = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["courrier", "agenda"],
    duree: "365",
    motif: "Accompagner le dépôt du courrier",
    consentementDejaDonne: true,
    lieu: "Maison des Berges — accueil",
    date: "2026-12-04",
    heure: "09:30",
    note: "Donné au comptoir, en présence de la personne.",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "actif");
  assert.equal(resultat.acces.duree, "1 an");
  assert.equal(resultat.acces.dateFin, "2027-12-04");
  const trace = traceConsentement(resultat.acces);
  assert.equal(trace.lieu, "Maison des Berges — accueil");
  assert.equal(trace.date, "2026-12-04");
  assert.equal(trace.heure, "09:30");
  assert.match(trace.note, /comptoir/);
  assert.equal(classerAcces(resultat.personne).actifs.some((acces) => acces.id === resultat.acces.id), true);

  const retire = changerAcces(personnes, "mathieu", resultat.acces.id, "retirer", moment, "Retiré par la personne");
  assert.equal(retire.ok, true);
  assert.equal(retire.acces.statut, "inactif");
  assert.equal(retire.acces.motif, "retire");
  assert.equal(traceConsentement(retire.acces).lieu, "Maison des Berges — accueil");
  assert.equal(traceConsentement(retire.acces).heure, "09:30");
  assert.equal(classerAcces(retire.personne).actifs.some((acces) => acces.id === resultat.acces.id), false);
  assert.equal(classerAcces(retire.personne).inactifs.some((acces) => acces.id === resultat.acces.id), true);
  assert.equal(retire.personne.courriels.length, trouverPersonne(personnesInitiales(scenario), "mathieu").courriels.length);
});

test("l’espace intervenant nomme le choix d’usager et le consentement déjà donné", () => {
  assert.match(app, /Ajouter un usager/);
  assert.doesNotMatch(app, /usager-contact|Téléphone ou courriel/);
  assert.doesNotMatch(app, /ligneContactAjout/);
  assert.doesNotMatch(app, /usager-note|Note d’accueil/);

  assert.match(app, /Changer d’usager/);
  const ui = readFileSync(new URL("../js/consentement-ui.js", import.meta.url), "utf8");
  assert.match(ui, /Déjà donné de vive voix/);
  assert.match(app, /htmlRecueilConsentement/);
  assert.match(ui, /id="consentement-lieu"/);
  assert.match(ui, /id="consentement-date"/);
  assert.match(ui, /id="consentement-heure"/);
  assert.doesNotMatch(app, /équipe de soins/);
  assert.doesNotMatch(app, /tison\.pro/i);
});

test("le nom de l’usager reste dans le bandeau de l’en-tête, une seule fois, avec le moyen d’en changer", () => {
  const debut = app.indexOf("function htmlEnteteUsager");
  const fin = app.indexOf("function zoneDocuments");
  assert.ok(debut >= 0 && fin > debut);
  const bloc = app.slice(debut, fin);
  assert.match(bloc, /class="kicker"/);
  assert.match(bloc, /scenario\.organisme\.nom/);
  // Ni le titre de l’écran ni l’en-tête du dossier ne répètent le nom : seul le bandeau le porte.
  assert.doesNotMatch(bloc, /<h2>\$\{echapper\(nomComplet\(personne\)\)\}<\/h2>/);
  assert.match(bloc, /function htmlBandeauUsager/);
  assert.match(bloc, /class="btn bandeau-changer" href="#\/intervenant\/tableau">Changer d’usager/);
  assert.match(bloc, /class="bandeau-nom"/);
  assert.doesNotMatch(app, /return personne \? nomComplet\(personne\) : "Personne introuvable"/);
});
