import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { htmlEcranSignature, htmlPieceSignee, htmlRecueilConsentement } from "../js/consentement-ui.js";
import { CHOIX } from "../js/choix.js";
import {
  empreinteSha256,
  genererPdfConsentement,
  texteConsentement,
} from "../js/pdf-consentement.js";
import {
  DUREES_ACCES,
  ELEMENTS_ACCES,
  changerAcces,
  classerAcces,
  contenuDocumentVisible,
  deposerConsentementSigne,
  envoyerFormulaireConsentement,
  personnesInitiales,
  signerConsentement,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-12-03", heure: "14:30" };
const pdfMinimal = "data:application/pdf;base64,JVBERi0xLjQK";
const imageMinimal = "data:image/png;base64,iVBORw0KGgo=";
const trait = [
  { x: 0.12, y: 0.62 },
  { x: 0.34, y: 0.28 },
  { x: 0.58, y: 0.7 },
  { x: 0.86, y: 0.36 },
];

function personneMathieu() {
  return personnesInitiales(scenario);
}

test("le dépôt d’un document de consentement signé active l’accès et le coffre-fort", () => {
  const personnes = personneMathieu();
  const avant = trouverPersonne(personnes, "mathieu");
  const partage = avant.consentements.partage;
  const courriels = avant.courriels.length;
  const piece = avant.documents.find((document) => document.id === "doc-piece");

  const incomplet = deposerConsentementSigne(personnes, "mathieu", {
    nom: "",
    fichier: "consentement.pdf",
    contenu: pdfMinimal,
    elements: ["courrier"],
    duree: "retrait",
    lieu: "Comptoir",
    date: "2026-12-03",
  }, moment);
  assert.equal(incomplet.erreur, "nom");

  const sansFichier = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Consentement du comptoir",
    fichier: "",
    contenu: "",
    elements: ["courrier"],
    duree: "retrait",
    lieu: "Comptoir",
    date: "2026-12-03",
  }, moment);
  assert.equal(sansFichier.erreur, "fichier");

  const sansPrecision = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Consentement du comptoir",
    fichier: "consentement.pdf",
    contenu: pdfMinimal,
    elements: ["autre"],
    precision: "",
    duree: "retrait",
    lieu: "Comptoir",
    date: "2026-12-03",
  }, moment);
  assert.equal(sansPrecision.erreur, "precision");

  const sansLieu = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Consentement du comptoir",
    fichier: "photo.jpg",
    contenu: imageMinimal,
    elements: ["courrier", "agenda"],
    duree: "30",
    lieu: "",
    date: "2026-12-03",
  }, moment);
  assert.equal(sansLieu.erreur, "consentement");

  const resultat = deposerConsentementSigne(personnes, "mathieu", {
    nom: "Consentement du comptoir",
    fichier: "consentement-comptoir.pdf",
    contenu: pdfMinimal,
    elements: ["courrier", "autre"],
    precision: "Rappels choisis",
    duree: "retrait",
    lieu: "Maison des Berges — accueil",
    date: "2026-12-03",
    heure: "14:30",
    note: "Remis en main propre.",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "actif");
  assert.equal(resultat.acces.duree, "Jusqu’au retrait");
  assert.equal(resultat.acces.documentId, resultat.document.id);
  assert.equal(resultat.document.consentementAcces, true);
  assert.equal(resultat.document.contenuLocal, pdfMinimal);
  assert.equal(resultat.document.deposePar, "intervenant");
  assert.match(resultat.acces.portee, /Courrier/);
  assert.doesNotMatch(resultat.acces.portee, /Accès complet/);
  assert.match(resultat.acces.portee, /Rappels choisis/);
  assert.equal(resultat.acces.consentement.lieu, "Maison des Berges — accueil");
  assert.equal(resultat.acces.consentement.mode, "document");
  assert.equal(classerAcces(resultat.personne).actifs.some((acces) => acces.id === resultat.acces.id), true);
  assert.equal(resultat.personne.documents[0].id, resultat.document.id);
  assert.equal(resultat.personne.consentements.partage, partage);
  assert.equal(resultat.personne.courriels.length, courriels);
  assert.equal(contenuDocumentVisible(resultat.personne, piece, "intervenant"), false);
  assert.equal(contenuDocumentVisible(resultat.personne, resultat.document, "membre"), true);
  assert.equal(contenuDocumentVisible(resultat.personne, resultat.document, "intervenant"), true);
});

test("l’envoi d’un formulaire de consentement reste à signer", () => {
  const personnes = personneMathieu();
  const sansMotif = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["papiers"],
    duree: "7",
    motif: "",
  }, moment);
  assert.equal(sansMotif.erreur, "motif");

  const sansDuree = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["papiers"],
    duree: "jamais",
    motif: "Suivi administratif",
  }, moment);
  assert.equal(sansDuree.erreur, "duree");

  const resultat = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["courrier", "agenda"],
    duree: "30",
    motif: "Suivi administratif, Courrier",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "a-signer");
  assert.equal(resultat.acces.formulaire, true);
  assert.equal(resultat.acces.consentement, null);
  assert.equal(resultat.acces.duree, "30 jours");
  assert.equal(classerAcces(resultat.personne).aSigner.some((acces) => acces.id === resultat.acces.id), true);
  assert.equal(classerAcces(resultat.personne).actifs.some((acces) => acces.id === resultat.acces.id), false);
  assert.equal(classerAcces(resultat.personne).attente.some((acces) => acces.id === resultat.acces.id), false);
  assert.equal(resultat.personne.documents.some((document) => document.consentementAcces), false);
});

test("la signature manuscrite produit un PDF horodaté et une empreinte SHA-256", async () => {
  const personnes = personneMathieu();
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["courrier", "papiers"],
    duree: "retrait",
    motif: "Suivi administratif",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  const refus = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite",
    traits: [],
  }, moment);
  assert.equal(refus.erreur, "signature");
  assert.equal(envoi.acces.statut, "a-signer");

  const resultat = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite",
    traits: [trait],
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "actif");
  assert.equal(resultat.acces.consentement.mode, "signature");
  assert.equal(resultat.acces.consentement.date, "2026-12-03");
  assert.equal(resultat.acces.consentement.heure, "14:30");
  assert.equal(resultat.acces.consentement.lieu, "Espace de la personne");
  assert.match(resultat.empreinte, /^[0-9a-f]{64}$/);
  assert.equal(resultat.acces.empreinte, await empreinteSha256(resultat.acces.charge));
  assert.equal(resultat.document.empreinte, resultat.empreinte);
  assert.equal(resultat.document.fichier, "consentement-signe.pdf");
  assert.equal(resultat.document.deposePar, "membre");
  assert.match(resultat.document.contenuLocal, /^data:application\/pdf;base64,/);
  assert.equal(resultat.personne.documents[0].id, resultat.document.id);
  assert.equal(classerAcces(resultat.personne).actifs.some((acces) => acces.id === resultat.acces.id), true);
  assert.equal(classerAcces(resultat.personne).aSigner.length, 0);

  const pdf = Buffer.from(resultat.document.contenuLocal.split(",")[1], "base64");
  const texte = pdf.toString("latin1");
  assert.match(texte, /^%PDF-1\.4/);
  assert.match(texte, /%%EOF/);
  assert.match(texte, new RegExp(resultat.empreinte));
  assert.match(texte, /2026-12-03/);
  assert.match(texte, /14 h 30/);
  assert.match(texte, /Empreinte SHA-256/);
  assert.match(texte, / m\n/);
  const debut = Number(texte.match(/startxref\n(\d+)/)[1]);
  assert.equal(texte.slice(debut, debut + 4), "xref");

  const autre = await genererPdfConsentement({
    personne: "Mathieu Bérubé",
    organisme: "Maison des Berges",
    intervenant: "Samira Nguyen",
    acces: "Courrier et papiers",
    duree: "Jusqu’au retrait",
    motif: "Suivi administratif",
    date: "2026-12-03",
    heure: "14:30",
    lieu: "Espace de la personne",
    mode: "manuscrite",
    traits: [[{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.8 }]],
  });
  assert.notEqual(autre.empreinte, resultat.empreinte);
  assert.match(texteConsentement({
    personne: "Mathieu Bérubé",
    organisme: "Maison des Berges",
    acces: "Courrier et papiers",
    duree: "Jusqu’au retrait",
  }), /n’est pas une procuration/);
  assert.match(texteConsentement({
    personne: "Mathieu Bérubé",
    organisme: "Maison des Berges",
    acces: "Courrier et papiers",
    duree: "Jusqu’au retrait",
  }), /en tout temps/);
});

test("la signature au clavier exige une confirmation explicite", async () => {
  const personnes = personneMathieu();
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["agenda"],
    duree: "7",
    motif: "Rendez-vous et rappels",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  const sansConfirmation = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "typographique",
    nom: "Mathieu Bérubé",
    confirme: false,
  }, moment);
  assert.equal(sansConfirmation.erreur, "signature");

  const resultat = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "typographique",
    nom: "Mathieu Bérubé",
    confirme: true,
  }, moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.acces.statut, "actif");
  assert.match(resultat.acces.charge, /mode=typographique/);
  assert.match(resultat.acces.charge, /signature=Mathieu Bérubé/);
  const pdf = Buffer.from(resultat.document.contenuLocal.split(",")[1], "base64").toString("latin1");
  assert.match(pdf, /Mathieu B/);
  assert.match(pdf, new RegExp(resultat.empreinte));
});

test("le retrait d’un accès signé garde le PDF et l’empreinte", async () => {
  const personnes = personneMathieu();
  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", {
    elements: ["demarches"],
    duree: "90",
    motif: "Papiers choisis",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  const signe = await signerConsentement(personnes, "mathieu", envoi.acces.id, {
    mode: "manuscrite",
    traits: [trait],
  }, moment);
  const empreinte = signe.empreinte;
  const documentId = signe.document.id;

  const membre = changerAcces(personnes, "mathieu", signe.acces.id, "retirer", moment, "Retiré par la personne");
  assert.equal(membre.ok, true);
  assert.equal(membre.acces.statut, "inactif");
  assert.equal(membre.acces.motif, "retire");
  assert.equal(membre.acces.empreinte, empreinte);
  assert.equal(membre.personne.documents.some((document) => document.id === documentId), true);
  assert.equal(contenuDocumentVisible(membre.personne, membre.personne.documents.find((document) => document.id === documentId), "membre"), true);
  assert.equal(classerAcces(membre.personne).actifs.some((acces) => acces.id === signe.acces.id), false);
  assert.equal(classerAcces(membre.personne).inactifs.some((acces) => acces.id === signe.acces.id), true);

  const personnesEquipe = personneMathieu();
  const envoiEquipe = envoyerFormulaireConsentement(personnesEquipe, "mathieu", {
    elements: ["courrier"],
    duree: "retrait",
    motif: "Courrier",
    organisme: "Maison des Berges",
    contact: "Samira Nguyen",
  }, moment);
  const signeEquipe = await signerConsentement(personnesEquipe, "mathieu", envoiEquipe.acces.id, {
    mode: "typographique",
    nom: "Mathieu Bérubé",
    confirme: true,
  }, moment);
  const equipe = changerAcces(
    personnesEquipe,
    "mathieu",
    signeEquipe.acces.id,
    "retirer-equipe",
    moment,
    "Retiré par l’équipe d’accompagnement",
  );
  assert.equal(equipe.ok, true);
  assert.equal(equipe.acces.statut, "inactif");
  assert.equal(equipe.acces.empreinte, signeEquipe.empreinte);
  assert.equal(equipe.personne.documents.some((document) => document.id === signeEquipe.document.id), true);
  assert.equal(equipe.personne.courriels.length, trouverPersonne(personneMathieu(), "mathieu").courriels.length);
});

test("l’interface nomme le dépôt, l’envoi et la signature sans anglicisme", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../js/consentement-ui.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const page = htmlRecueilConsentement({
    personneId: "mathieu",
    date: "2026-12-03",
    elements: ELEMENTS_ACCES,
    durees: DUREES_ACCES,
    motifs: CHOIX["motifs-acces"],
  });
  assert.match(page, /Demander un consentement/);
  assert.match(page, /Comment la personne consent/);
  assert.match(page, /Passer à la signature/);
  assert.match(page, /id="apercu-depot"/);
  assert.match(page, /<legend>Modules<\/legend>/);
  assert.match(page, /value="autre"/);
  assert.match(page, /Nom du document/);
  const ecran = htmlEcranSignature({
    personneNom: "Mathieu Bérubé",
    acces: {
      id: "acces-test",
      organisme: "Maison des Berges",
      contact: "Samira Nguyen",
      portee: "Courrier et papiers",
      duree: "Jusqu’au retrait",
      motifDemande: "Suivi administratif",
    },
  });
  assert.match(ecran, /Lire et signer/);
  assert.match(ecran, /aria-label="Lire et signer"/);
  assert.doesNotMatch(ecran, /titre-deja-en-tete/, "sans titreDansEntete, le titre reste visible (signature sur place)");
  const membre = htmlEcranSignature({
    personneNom: "Mathieu Bérubé",
    acces: {
      id: "acces-test",
      organisme: "Maison des Berges",
      contact: "Samira Nguyen",
      portee: "Courrier et papiers",
      duree: "Jusqu’au retrait",
      motifDemande: "Suivi administratif",
    },
    titreDansEntete: true,
  });
  assert.match(membre, /class="titre-deja-en-tete"/);
  assert.match(ecran, /id="canevas-signature"/);
  assert.match(ecran, /Effacer/);
  assert.match(ecran, /Ou signer au clavier/);
  assert.match(ecran, /Je confirme que ce nom est ma signature/);
  assert.match(ecran, /Signer et accorder l’accès/);
  assert.match(ecran, /n’est pas une procuration/);
  assert.match(ecran, /en tout temps/);
  const piece = htmlPieceSignee({
    empreinte: "a".repeat(64),
    consentement: { date: "2026-12-03", heure: "14:30", mode: "signature" },
  }, {
    id: "document-test",
    nom: "Consentement signé — Maison des Berges",
    mime: "application/pdf",
    empreinte: "a".repeat(64),
  }, "mathieu");
  assert.match(piece, /Empreinte SHA-256/);
  assert.match(piece, /a{64}/);
  assert.match(piece, /Horodaté le/);
  assert.match(piece, /data-pdf-document="document-test"/);
  assert.match(app, /Lire et signer/);
  assert.match(app, /titreDansEntete: true/);
  assert.match(css, /\.titre-deja-en-tete \{ display: none; \}/);
  assert.match(app, /choix à faire/);
  assert.match(app, /#\/membre\/acces\/signer\//);
  assert.match(css, /\.canevas-signature/);
  assert.match(css, /word-break:\s*break-all/);
  const tout = `${app}\n${ui}\n${page}\n${ecran}`;
  assert.doesNotMatch(tout, /équipe de soins/);
  assert.doesNotMatch(tout, /tison\.pro/i);
  assert.doesNotMatch(`${page}\n${ecran}`, /\b(upload|e-mail|email|dashboard|preview|timestamp)\b/i);
});
