import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { formaterDateCourte, formaterDateLongue, retirerPrefixe } from "../js/texte.js";
import { getDocument, GlobalWorkerOptions } from "../vendor/pdfjs/pdf.min.js";
import scenario from "../data/scenario.json" with { type: "json" };
import { ajouterCourriel, ajouterRendezVous, personnesInitiales, trouverPersonne } from "../js/store.js";
import {
  ajouterNote,
  ajouterPieceIdentite,
  consommerJeton,
  courrielNonLu,
  creerJetonIdentite,
  demanderAccesElement,
  envoyerMessageTexte,
  preparerConversation,
  estPartageEquipe,
  filCourriel,
  filtrerCourriels,
  jetonValide,
  notesPourRole,
  notesPrivees,
  notificationsEquipe,
  reglerPartageElement,
  repondreDemandeElement,
  svgQr,
  urlVisio,
} from "../js/boite.js";
import { htmlCourriel, htmlMessagerie } from "../js/ecrans.js";

const moment = { date: "2026-11-30", heure: "11:00" };

GlobalWorkerOptions.workerSrc = new URL("../vendor/pdfjs/pdf.worker.min.js", import.meta.url).href;

test("le courriel se filtre, se répond et joint un PDF", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const nonLus = filtrerCourriels(mathieu.courriels, "nonlus", "");
  assert.equal(nonLus.some((courriel) => courriel.id === "courriel-vocal"), true);
  assert.equal(nonLus.some((courriel) => courriel.id === "courriel-rdv"), false);
  const trouves = filtrerCourriels(mathieu.courriels, "reception", "logement");
  assert.equal(trouves.length, 1);
  assert.equal(trouves[0].pieces[0].fichier, "documents/lettre-logement.pdf");
  const source = mathieu.courriels.find((courriel) => courriel.id === "courriel-logement");
  const reponse = ajouterCourriel(personnes, "mathieu", {
    destinataire: source.expediteur,
    objet: `Re : ${source.objet}`,
    texte: "Bien reçu.",
    fil: source.fil,
    enReponseA: source.id,
  }, moment);
  assert.equal(reponse.ok, true);
  const fil = filCourriel(mathieu.courriels, source);
  assert.equal(fil.length, 2);
  assert.equal(fil.at(-1).dossier, "envoyes");
  assert.equal(courrielNonLu(fil.at(-1)), false);
});

test("la messagerie texte enregistre un envoi dans la conversation", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = envoyerMessageTexte(personnes, "mathieu", "conv-suivi", "Je confirme.", moment);
  assert.equal(resultat.ok, true);
  assert.equal(resultat.message.de, "sortant");
  assert.equal(resultat.conversation.messages.at(-1).texte, "Je confirme.");
  const logement = trouverPersonne(personnes, "mathieu").conversations.find((conversation) => conversation.id === "conv-logement");
  assert.equal(logement.messages[0].piece.fichier.endsWith(".pdf"), true);
  assert.equal(trouverPersonne(personnes, "mathieu").conversations[0].messages.some((message) => message.lien?.href === "#/membre/agenda"), true);
});

test("un nouveau message texte réutilise un contact ou ouvre une conversation", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(mathieu.conversations.some((conversation) => conversation.id === "conv-louise"), true);
  assert.match(mathieu.conversations.find((conversation) => conversation.id === "conv-louise").messages.at(-1).texte, /fin de semaine/);
  const samira = preparerConversation(personnes, "mathieu", { contactId: "ct-samira", libelle: "Samira Nguyen" });
  assert.equal(samira.ok, true);
  assert.equal(samira.creee, false);
  assert.equal(samira.conversation.id, "conv-suivi");
  const avant = mathieu.conversations.length;
  const neuf = preparerConversation(personnes, "mathieu", { libelle: "418 555-0166" });
  assert.equal(neuf.ok, true);
  assert.equal(neuf.creee, true);
  assert.equal(mathieu.conversations.length, avant + 1);
  const envoi = envoyerMessageTexte(personnes, "mathieu", neuf.conversation.id, "Bonjour.", moment);
  assert.equal(envoi.ok, true);
  assert.equal(preparerConversation(personnes, "mathieu", {}).erreur, "destinataire");
});

test("le courriel et la messagerie texte montrent une lecture et une rédaction claires", () => {
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  const lecture = htmlCourriel(mathieu, {
    dossier: "reception",
    recherche: "",
    id: "courriel-rdv",
    composition: null,
    quota: 0,
    plafond: 15,
  });
  assert.match(lecture, /Nouveau courriel/);
  assert.match(lecture, /Boîte de réception/);
  assert.match(lecture, /De/);
  assert.match(lecture, /Objet/);
  assert.match(lecture, /novembre/);
  assert.match(lecture, /Répondre/);
  const redaction = htmlCourriel(mathieu, {
    dossier: "reception",
    recherche: "",
    id: null,
    composition: { mode: "nouveau" },
    quota: 0,
    plafond: 15,
  });
  assert.match(redaction, /Nouveau courriel/);
  assert.match(redaction, /id="destinataire"/);
  assert.match(redaction, /id="texte-courriel"/);
  const fil = htmlMessagerie(mathieu, { id: "conv-suivi", contacts: mathieu.contacts });
  assert.match(fil, /Nouveau message/);
  assert.match(fil, /Samira Nguyen/);
  assert.match(fil, /Sophie Tremblay/);
  assert.match(fil, /etiquette-confiance/);
  assert.doesNotMatch(fil, /<h2[^>]*>Personne de confiance/);
  assert.match(fil, /Atelier du Quai/);
  const nouveau = htmlMessagerie(mathieu, { nouveau: { contactId: "ct-louise" }, contacts: mathieu.contacts });
  assert.match(nouveau, /id="dest-texte"/);
  assert.match(nouveau, /value="Sophie Tremblay"/);
  assert.match(nouveau, /id="texte-nouveau"/);
  assert.match(nouveau, /aria-pressed="true"/);
});

test("une rencontre vidéo reçoit un lien auto-hébergé", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = ajouterRendezVous(personnes, "mathieu", {
    objet: "Rencontre de suivi",
    participant: "Organisme partenaire",
    date: "2026-12-04",
    heure: "15:00",
    duree: 30,
    visio: true,
  });
  assert.equal(resultat.ok, true);
  assert.match(resultat.rdv.visio, /^https:\/\/visio\.unira\.ca\/rencontre-/);
  assert.equal(resultat.rdv.duree, 30);
  assert.equal(resultat.rdv.partageEquipe, false);
  assert.equal(urlVisio("rdv-samira"), "https://visio.unira.ca/rencontre-rdv-samira");
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(mathieu.rendezvous.find((rdv) => rdv.id === "rdv-samira").visio, urlVisio("rdv-samira"));
});

test("PDF.js ouvre les spécimens du coffre-fort", async () => {
  const fichiers = [
    ["documents/attestation-suivi.pdf", "Attestation de suivi"],
    ["documents/lettre-logement.pdf", "Lettre de logement"],
    ["documents/formulaire-type.pdf", "Formulaire type"],
  ];
  for (const [chemin, attendu] of fichiers) {
    const data = new Uint8Array(readFileSync(new URL(`../${chemin}`, import.meta.url)));
    const doc = await getDocument({ data, disableWorker: true, isEvalSupported: false, verbosity: 0 }).promise;
    assert.equal(doc.numPages >= 1, true);
    const page = await doc.getPage(1);
    const texte = (await page.getTextContent()).items.map((item) => item.str).join(" ");
    assert.match(texte, new RegExp(attendu));
    await doc.destroy();
  }
  const formulaire = await getDocument({
    data: new Uint8Array(readFileSync(new URL("../documents/formulaire-type.pdf", import.meta.url))),
    disableWorker: true,
    isEvalSupported: false,
    verbosity: 0,
  }).promise;
  assert.equal(formulaire.numPages, 2);
  await formulaire.destroy();
});

test("le jeton d’identité est à usage unique et la pièce entre au coffre-fort", () => {
  const maintenant = 1_700_000_000_000;
  const jeton = creerJetonIdentite(maintenant);
  assert.equal(jetonValide(jeton, maintenant + 1000), true);
  assert.equal(jetonValide(jeton, maintenant + 5 * 60 * 1000), false);
  const frais = creerJetonIdentite(maintenant);
  assert.equal(consommerJeton(frais, maintenant + 1000).ok, true);
  assert.equal(frais.jeton, "");
  assert.equal(consommerJeton(frais, maintenant + 1000).erreur, "utilise");
  assert.match(svgQr("unira:identite:demo"), /<svg/);
  const personnes = personnesInitiales(scenario);
  const ajoute = ajouterPieceIdentite(personnes, "mathieu", {
    recto: "data:image/jpeg;base64,aaaa",
    verso: "data:image/jpeg;base64,bbbb",
  }, moment);
  assert.equal(ajoute.ok, true);
  assert.equal(ajoute.document.nom, "Pièce d’identité");
  assert.equal(ajoute.document.origine, "capture-qr");
  assert.equal(ajoute.document.partage, false);
  assert.equal(estPartageEquipe(trouverPersonne(personnes, "mathieu"), ajoute.document), false);
  assert.equal(ajoute.document.image.startsWith("data:image/"), true);
  assert.equal(ajoute.document.verso.startsWith("data:image/"), true);
});

test("les notes restent privées tant que la personne ne les partage pas", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(notesPourRole(mathieu, "membre").some((note) => note.id === "note-suivi"), false);
  assert.equal(notesPourRole(mathieu, "intervenant").some((note) => note.id === "note-rappel"), false);
  assert.equal(notesPrivees(mathieu).some((note) => note.id === "note-rappel"), true);
  assert.equal(notesPourRole(mathieu, "intervenant").some((note) => note.id === "note-logement"), true);
  assert.equal(notesPourRole(mathieu, "intervenant").some((note) => note.auteur === "intervenant"), true);
  const creee = ajouterNote(personnes, "mathieu", { titre: "Téléphone", texte: "418 555-0199", auteur: "membre" }, moment);
  assert.equal(creee.note.partageEquipe, false);
  assert.equal(notesPourRole(mathieu, "intervenant").some((note) => note.id === creee.note.id), false);
  const partage = reglerPartageElement(personnes, "mathieu", {
    type: "note",
    id: creee.note.id,
    cible: "equipe",
    actif: true,
  }, moment);
  assert.equal(partage.notifie, true);
  assert.equal(notesPourRole(mathieu, "intervenant").some((note) => note.id === creee.note.id), true);
  assert.equal(notificationsEquipe(personnes).some((notification) => notification.elementId === creee.note.id), true);
  const tiers = reglerPartageElement(personnes, "mathieu", {
    type: "note",
    id: "note-rappel",
    cible: "tiers",
    actif: true,
    tiersType: "aide-juridique",
  }, moment);
  assert.equal(tiers.element.partageTiers, true);
  assert.equal(estPartageEquipe(mathieu, tiers.element), false);
});

test("une demande d’accès s’accepte ou se refuse, des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(mathieu.demandesAcces.filter((demande) => demande.statut === "en-attente").length, 2);
  const demande = demanderAccesElement(personnes, "mathieu", {
    type: "document",
    id: "doc-constat",
    demandeur: "equipe",
  }, moment);
  assert.equal(demande.ok, true);
  const doublon = demanderAccesElement(personnes, "mathieu", {
    type: "document",
    id: "doc-constat",
    demandeur: "equipe",
  }, moment);
  assert.equal(doublon.erreur, "attente");
  const accepte = repondreDemandeElement(personnes, demande.demande.id, "accepter", moment);
  assert.equal(accepte.ok, true);
  assert.equal(estPartageEquipe(mathieu, mathieu.documents.find((document) => document.id === "doc-constat")), true);
  const refus = repondreDemandeElement(personnes, "demande-note", "refuser", moment);
  assert.equal(refus.ok, true);
  assert.equal(mathieu.notes.find((note) => note.id === "note-rappel").partageEquipe, false);
  const deja = repondreDemandeElement(personnes, "demande-note", "accepter", moment);
  assert.equal(deja.erreur, "deja");
});

test("l’interface nomme les nouveaux écrans sans anglicisme ni terme clinique", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const telephone = readFileSync(new URL("../js/telephone.js", import.meta.url), "utf8");
  const tout = `${app}\n${ecrans}\n${page}\n${telephone}`;
  for (const attendu of [
    "Boîte de réception",
    "Envoyés",
    "Non lus",
    "Nouveau message",
    "Répondre",
    "Messagerie texte",
    "Envoyer",
    "Planifier une rencontre",
    "Ajouter une rencontre vidéo",
    "Rejoindre la rencontre",
    "Ajouter une pièce d’identité (code QR)",
    "Simuler la capture sur téléphone",
    "Partager avec mon équipe d’accompagnement",
    "Tiers autorisé",
    "Accepter",
    "Refuser",
    "Demander l’accès",
    "Nouvelle note",
    "Coffre-fort",
    "Tester l’audio",
    "Mon numéro",
  ]) {
    assert.match(tout, new RegExp(attendu.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(page, /id="pdf-canvas"/);
  assert.match(page, /id="visio"/);
  assert.match(app, /pdfjs/);
  assert.doesNotMatch(tout, /équipe de soins/);
  assert.doesNotMatch(tout, /week-end/i);
  assert.doesNotMatch(tout, /tison\.pro/i);
  assert.doesNotMatch(tout, /Montrer à/);
  assert.match(readFileSync(new URL("../functions/_middleware.js", import.meta.url), "utf8"), /DEMO_USER/);
  assert.match(readFileSync(new URL("../functions/_middleware.js", import.meta.url), "utf8"), /Autres types de connexion/);
  assert.match(readFileSync(new URL("../functions/_middleware.js", import.meta.url), "utf8"), /Normes, sécurité et licences libres/);
});

test("la liste de courriel raccourcit la date et l’agenda n’alourdit pas les rappels", () => {
  assert.equal(formaterDateCourte("2026-11-28"), "28 nov.");
  assert.equal(formaterDateCourte("2026-12-03"), "3 déc.");
  assert.equal(formaterDateLongue("2026-11-28", "16:40"), "28 novembre 2026 à 16\u00a0h\u00a040");
  assert.equal(retirerPrefixe("Texto", "Texto J-2 envoyé"), "J-2 envoyé");
  assert.equal(retirerPrefixe("Boîte vocale", "Boîte vocale J-1 envoyée"), "J-1 envoyée");
  assert.equal(retirerPrefixe("Boîte vocale", "Boîte vocale J-1 prévue"), "J-1 prévue");
  const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(ecrans, /formaterDateCourte\(courriel\.date\)/);
  assert.match(ecrans, /formaterMoment\(courriel\.date, courriel\.heure\)/);
  assert.match(app, /retirerPrefixe\("Texto"/);
  assert.match(app, /retirerPrefixe\("Boîte vocale"/);
  assert.match(css, /\.courriel-quand \{ white-space: nowrap; flex-shrink: 0; \}/);
  assert.match(css, /\.courriel-lecture \.courriel-retour > a \{ display: none; \}/);
});
