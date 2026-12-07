import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  ACCES_STANDARDS,
  CHOIX,
  ID_ACCES_COMPLET,
  appliquerAccesComplet,
  etatAccesComplet,
  htmlAccesCouverts,
  lireAccesCouverts,
} from "../js/choix.js";
import { htmlEcranSignature, htmlRecueilConsentement } from "../js/consentement-ui.js";
import { texteConsentement } from "../js/pdf-consentement.js";
import {
  DUREES_ACCES,
  accesCompletActif,
  changerAcces,
  contenuDocumentVisible,
  domaineCouvert,
  deposerConsentementSigne,
  enregistrerConsentementDeja,
  enregistrerDemandeAcces,
  envoyerFormulaireConsentement,
  envoyerRappelTexto,
  personnesInitiales,
  signerConsentement,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const standards = ACCES_STANDARDS.map(([id]) => id);
const pdfMinimal = "data:application/pdf;base64,JVBERi0xLjQK";
const trait = [
  { x: 0.12, y: 0.62 },
  { x: 0.4, y: 0.3 },
  { x: 0.7, y: 0.68 },
];

function etatVide() {
  return { complet: false, standards: Object.fromEntries(standards.map((id) => [id, false])) };
}

function groupe(initial = {}) {
  const complet = {
    checked: Boolean(initial.complet),
    value: ID_ACCES_COMPLET,
    hasAttribute(nom) { return nom === "data-acces-complet"; },
  };
  const cases = standards.map((value) => ({
    value,
    checked: Boolean(initial[value]),
    hasAttribute(nom) { return nom === "data-acces-standard"; },
  }));
  const autre = { checked: Boolean(initial.autre), value: "autre" };
  const noeud = {
    querySelector(sel) { return sel === "[data-acces-complet]" ? complet : null; },
    querySelectorAll(sel) { return sel === "[data-acces-standard]" ? cases : []; },
  };
  complet.closest = () => noeud;
  for (const item of cases) item.closest = () => noeud;
  return { complet, cases, autre, noeud };
}

function ordre(html) {
  const marques = [
    "data-acces-complet",
    'value="courriel"',
    'value="textos"',
    'value="telephone"',
    'value="coffre"',
    'value="courrier"',
    'value="agenda"',
    'value="demarches"',
    'value="notes"',
  ];
  let dernier = -1;
  for (const marque of marques) {
    const index = html.indexOf(marque);
    assert.ok(index > dernier, marque);
    dernier = index;
  }
}

test("cocher Accès complet aligne les accès standards et laisse Autre de côté", () => {
  let etat = etatVide();
  etat = etatAccesComplet(etat, ID_ACCES_COMPLET, true);
  assert.equal(etat.complet, true);
  assert.deepEqual(Object.values(etat.standards), standards.map(() => true));

  etat = etatAccesComplet(etat, "agenda", false);
  assert.equal(etat.complet, false);
  assert.equal(etat.standards.agenda, false);
  assert.equal(etat.standards.courrier, true);

  for (const id of standards) etat.standards[id] = true;
  etat = etatAccesComplet(etat, "textos", true);
  assert.equal(etat.complet, true);

  etat = etatAccesComplet(etat, ID_ACCES_COMPLET, false);
  assert.equal(etat.complet, false);
  assert.deepEqual(Object.values(etat.standards), standards.map(() => false));

  const inchange = etatAccesComplet(etat, "autre", true);
  assert.equal(inchange.complet, false);
  assert.deepEqual(inchange.standards, etat.standards);

  const ui = groupe({ autre: true });
  ui.complet.checked = true;
  appliquerAccesComplet(ui.complet);
  assert.equal(ui.cases.every((item) => item.checked), true);
  assert.equal(ui.autre.checked, true);

  ui.cases[1].checked = false;
  appliquerAccesComplet(ui.cases[1]);
  assert.equal(ui.complet.checked, false);
  assert.equal(ui.cases[0].checked, true);
  assert.equal(ui.autre.checked, true);

  for (const item of ui.cases) item.checked = true;
  appliquerAccesComplet(ui.cases[4]);
  assert.equal(ui.complet.checked, true);

  ui.complet.checked = false;
  appliquerAccesComplet(ui.complet);
  assert.equal(ui.cases.every((item) => item.checked), false);
  assert.equal(ui.autre.checked, true);
});

test("chaque formulaire d’accès couvert place Accès complet en tête", () => {
  for (const legende of ["Modules", "Accès couverts"]) {
    const html = htmlAccesCouverts({ nom: "essai", legende });
    assert.match(html, new RegExp(`<legend>${legende}</legend>`));
    ordre(html);
    assert.match(html, /Accès complet/);
    for (const libelle of ["Courriel", "Messagerie texte", "Téléphone et boîte vocale", "Coffre-fort", "Courrier", "Agenda", "Démarches", "Notes"]) {
      assert.match(html, new RegExp(`<span>${libelle}</span>`));
    }
    assert.doesNotMatch(html, /Autre|Précision|y compris/);
  }
  const page = htmlRecueilConsentement({
    personneId: "mathieu",
    date: "2026-12-04",
    durees: DUREES_ACCES,
    motifs: CHOIX["motifs-acces"],
    organisme: "Maison des Berges",
  });
  assert.equal(page.match(/data-acces-complet/g).length, 1);
  assert.match(page, /data-acces-equipe[^>]*>/);
  assert.match(page, /<input type="checkbox" name="equipe" value="1" checked data-acces-equipe>/);
  assert.match(page, /Équipe de Maison des Berges/);
  assert.equal(page.match(/<form/g).length, 1);
  assert.match(page, /En personne, maintenant/);
  assert.match(page, /En ligne, dans son espace/);
  assert.match(page, /Document déjà signé/);
  assert.match(page, /Déjà donné de vive voix/);
  ordre(page);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../js/consentement-ui.js", import.meta.url), "utf8");
  assert.match(ui, /htmlAccesCouverts\(\{ nom: "acces", legende: "Modules", icone, reglages \}\)/);
  assert.match(app, /appliquerAccesComplet/);
  assert.match(app, /rendezVousVisible/);
  assert.doesNotMatch(`${page}\n${app}`, /tison\.pro/i);
});

test("lire un formulaire reconnaît Accès complet, la saisie manuelle et Autre", () => {
  const complet = lireAccesCouverts({
    getAll: () => ["complet", "courrier", "papiers", "agenda", "demarches", "textos", "autre"],
    get: (nom) => (nom.endsWith("-precision") ? "Boîte vocale" : ""),
  }, "element");
  assert.equal(complet.ok, true);
  assert.equal(complet.complet, true);
  assert.deepEqual(complet.elements, standards);
  assert.equal(complet.texte, "Accès complet — Boîte vocale");

  const manuel = lireAccesCouverts({
    getAll: () => standards,
    get: () => "",
  }, "element");
  assert.equal(manuel.complet, true);
  assert.equal(manuel.texte, "Accès complet");

  const partiel = lireAccesCouverts({
    getAll: () => ["courrier", "agenda", "autre"],
    get: () => "Boîte vocale",
  }, "element");
  assert.equal(partiel.complet, false);
  assert.equal(partiel.texte, "Courrier, Agenda, Boîte vocale");

  const sansPrecision = lireAccesCouverts({
    getAll: () => ["autre"],
    get: () => "",
  }, "element");
  assert.equal(sansPrecision.ok, false);
  assert.equal(sansPrecision.erreur, "precision");
});

test("un consentement déjà donné en accès complet s’active, se voit et se retire", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const piece = mathieu.documents.find((document) => document.id === "doc-piece");
  mathieu.consentements.textos = false;
  mathieu.voirDemarches = false;
  assert.equal(contenuDocumentVisible(mathieu, piece, "intervenant"), false);

  const attente = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["complet"],
    duree: "retrait",
    motif: "Accompagner l’ensemble du suivi",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(attente.ok, true);
  assert.equal(attente.acces.statut, "en-attente");
  assert.equal(attente.acces.complet, true);
  assert.equal(attente.acces.portee, "Accès complet");
  assert.deepEqual(attente.acces.elements, standards);
  assert.equal(accesCompletActif(mathieu), false);
  assert.equal(contenuDocumentVisible(mathieu, piece, "intervenant"), false);

  const resultat = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["complet", "autre"],
    precision: "Boîte vocale",
    duree: "30",
    motif: "Consentement déjà donné au comptoir",
    consentementDejaDonne: true,
    lieu: "Maison des Berges — accueil",
    date: "2026-12-04",
    heure: "10:15",
    note: "Donné en présence de la personne.",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "actif");
  assert.equal(resultat.acces.portee, "Accès complet — Boîte vocale");
  assert.equal(resultat.acces.precision, "Boîte vocale");
  assert.equal(accesCompletActif(resultat.personne), true);
  for (const id of standards) assert.equal(domaineCouvert(resultat.personne, id), true);
  assert.equal(contenuDocumentVisible(resultat.personne, piece, "intervenant"), true);
  assert.equal(resultat.personne.consentements.textos, false);
  assert.equal(resultat.personne.voirDemarches, false);
  const rappel = envoyerRappelTexto(personnes, "rdv-samira", moment);
  assert.equal(rappel.ok, true);

  const trace = enregistrerConsentementDeja(personnes, "mathieu", {
    acces: ["complet"],
    complet: true,
    libelle: "Accès complet",
    lieu: "Comptoir",
    date: "2026-12-04",
    heure: "10:15",
    note: "Déjà signé.",
  });
  assert.equal(trace.ok, true);
  assert.equal(trace.trace.complet, true);
  assert.deepEqual(trace.trace.acces, standards);
  assert.match(mathieu.accesEquipe.journal[0].action, /Consentement déjà donné : Accès complet/);

  const retire = changerAcces(personnes, "mathieu", resultat.acces.id, "retirer", moment, "Retiré par la personne");
  assert.equal(retire.ok, true);
  assert.equal(retire.acces.statut, "inactif");
  assert.equal(retire.acces.complet, true);
  assert.equal(retire.acces.portee, "Accès complet — Boîte vocale");
  assert.equal(accesCompletActif(retire.personne), false);
  assert.equal(contenuDocumentVisible(retire.personne, piece, "intervenant"), false);
  assert.equal(envoyerRappelTexto(personnes, "rdv-clsc", moment).erreur, "textos");
});

test("le dépôt d’un document signé en accès complet ouvre les accès, puis le retrait les referme", () => {
  const personnes = personnesInitiales(scenario);
  const avant = trouverPersonne(personnes, "mathieu");
  const piece = avant.documents.find((document) => document.id === "doc-piece");
  const partage = avant.consentements.partage;
  avant.consentements.textos = false;

  const resultat = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Consentement général",
    fichier: "consentement.pdf",
    contenu: pdfMinimal,
    elements: standards,
    duree: "retrait",
    lieu: "Comptoir",
    date: "2026-12-04",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.complet, true);
  assert.equal(resultat.acces.portee, "Accès complet");
  assert.equal(resultat.acces.statut, "actif");
  assert.equal(contenuDocumentVisible(resultat.personne, piece, "intervenant"), true);
  assert.equal(resultat.personne.consentements.partage, partage);
  assert.equal(envoyerRappelTexto(personnes, "rdv-samira", moment).ok, true);

  const equipe = changerAcces(personnes, "mathieu", resultat.acces.id, "retirer-equipe", moment, "Retiré par l’équipe d’accompagnement");
  assert.equal(equipe.ok, true);
  assert.equal(equipe.acces.statut, "inactif");
  assert.equal(equipe.personne.documents.some((document) => document.id === resultat.document.id), true);
  assert.equal(accesCompletActif(equipe.personne), false);
  assert.equal(contenuDocumentVisible(equipe.personne, piece, "intervenant"), false);
});

test("le formulaire à signer et le PDF nomment l’accès complet sans répéter la liste", async () => {
  const personnes = personnesInitiales(scenario);
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["complet", "autre"],
    precision: "Boîte vocale",
    duree: "retrait",
    motif: "Suivi administratif",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(envoi.ok, true);
  assert.equal(envoi.acces.statut, "a-signer");
  assert.equal(envoi.acces.portee, "Accès complet — Boîte vocale");
  assert.equal(accesCompletActif(envoi.personne), false);

  const ecran = htmlEcranSignature({
    personneNom: "Mathieu Bérubé",
    acces: envoi.acces,
  });
  assert.match(ecran, /Lire et signer/);
  assert.match(ecran, /Accès complet\.<br>Courriel, messagerie texte, téléphone et boîte vocale, coffre-fort, courrier, agenda, démarches et notes\./);
  assert.match(ecran, /Aussi : Boîte vocale/);
  assert.equal(ecran.match(/Accès complet/g).length, 1);
  assert.doesNotMatch(ecran, /Courrier, Papiers, Agenda, Démarches/);

  const signe = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite",
    traits: [trait],
  }, moment);
  assert.equal(signe.ok, true);
  assert.equal(signe.acces.statut, "actif");
  assert.equal(accesCompletActif(signe.personne), true);
  assert.match(signe.acces.charge, /complet=oui/);
  const pdf = Buffer.from(signe.document.contenuLocal.split(",")[1], "base64").toString("latin1");
  assert.match(pdf, /Acc\\350s complet\./);
  assert.match(pdf, /Courriel, messagerie texte, t\\351l\\351phone et bo\\356te vocale, coffre-fort, courrier,/);
  assert.match(pdf, /Aussi : Bo\\356te vocale\./);
  assert.doesNotMatch(pdf, /Courrier, Papiers, Agenda, D/);
  assert.match(texteConsentement({
    personne: "Mathieu Bérubé",
    organisme: "Maison des Berges",
    acces: "Accès complet",
    complet: true,
    duree: "Jusqu’au retrait",
  }), /n’est pas une procuration/);

  const retire = changerAcces(personnes, "mathieu", signe.acces.id, "retirer", moment, "Retiré par la personne");
  assert.equal(retire.acces.statut, "inactif");
  assert.equal(retire.acces.empreinte, signe.empreinte);
  assert.equal(accesCompletActif(retire.personne), false);
  assert.equal(retire.personne.documents.some((document) => document.id === signe.document.id), true);
});
