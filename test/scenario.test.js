import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { formaterAdresse } from "../js/texte.js";
import { htmlAttestation, renduAttestation, renduSpecimen } from "../js/specimens.js";
import scenario from "./fixtures/scenario-equipe.js";
import {
  ajouterContact,
  ajouterCourriel,
  ajouterLettre,
  ajouterDemarche,
  ajouterDocument,
  ajouterRendezVous,
  apercuIntervenant,
  basculerEtapeDemarche,
  billetsPersonne,
  changerAcces,
  changerStatutBillet,
  classerAcces,
  confirmerRendezVous,
  contactsPourRole,
  dateRappelDomiciliation,
  contenuDocumentVisible,
  demanderAccesEquipe,
  enregistrerFiche,
  envoyerMiniListe,
  envoyerRappelTexto,
  enveloppesARetirer,
  etatAccesEquipe,
  evenementsAgenda,
  accesEquipeActif,
  billetVisiblePour,
  passeFiltreBillet,
  passeFiltreDocument,
  preparerRenouvellement,
  fichePourRole,
  lierOrganisme,
  preparerRecuperation,
  quitterOrganisme,
  reglerProcuration,
  marquerRemise,
  mentionNonPartage,
  noterConsultation,
  personnesInitiales,
  peutConfirmerRendezVous,
  reglerConsentement,
  reglerPartageDocument,
  reporterRendezVous,
  ouvrirBillet,
  repondreAccesEquipe,
  repondreBillet,
  resumeCourriel,
  signalerPerte,
  intervenantsDemo,
  trouverPersonne,
} from "../js/store.js";

// Fiches fictives au format du 211 : la démo n’a plus de ressources écrites à la main.
const CATALOGUE_211 = [
  { id: "211-T0001", nom: "Cuisine fictive du Centre", categorie: "Aide alimentaire", telephone: "418-555-0100", lieu: "1, rue Fictive, Québec" },
  { id: "211-T0002", nom: "Clinique fictive de proximité", categorie: "Logement", telephone: "(418) 555-0101", lieu: "2, rue Fictive, Québec" },
  { id: "211-T0003", nom: "Garde-manger fictif", categorie: "Aide alimentaire", telephone: "418 555-0102", lieu: "3, rue Fictive, Québec" },
  { id: "211-T0004", nom: "Café fictif", categorie: "Aide alimentaire", telephone: "418-555-0103", lieu: "4, rue Fictive, Québec" },
  { id: "211-T0005", nom: "SOS violence conjugale fictif", categorie: "Logement", telephone: "1 800 555-0104", lieu: "Ligne téléphonique" },
  { id: "211-T0006", nom: "Logement social fictif", categorie: "Logement", telephone: "Par courriel seulement", lieu: "5, rue Fictive, Québec" },
];

const moment = { date: "2026-11-29", heure: "09:15" };

test("le courriel de Mathieu reste illisible pour l’intervenante, le document partagé non", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const convocation = mathieu.documents.find((document) => document.id === "doc-convocation");
  assert.equal(contenuDocumentVisible(mathieu, convocation, "membre"), true);
  assert.equal(contenuDocumentVisible(mathieu, convocation, "intervenant"), true);
  assert.match(apercuIntervenant(mathieu, convocation), /14 h 30/);
  assert.equal(mathieu.courriels.some((courriel) => courriel.objet.includes("3 décembre")), true);
  assert.equal(mathieu.courriels.some((courriel) => /\d{4}-\d{2}-\d{2}/.test(courriel.objet)), false, "pas de date AAAA-MM-JJ dans un objet");
  assert.doesNotMatch(apercuIntervenant(mathieu, convocation), /\bvous\b/i);
  assert.equal(resumeCourriel(mathieu).recus, 11, "6 dans la réception, 5 rangés dans les dossiers de démonstration");
  assert.equal(resumeCourriel(mathieu).envoyes, 2);
});

test("un courriel envoyé augmente le compteur commun, sans exposer le texte", () => {
  const personnes = personnesInitiales(scenario);
  const avant = resumeCourriel(trouverPersonne(personnes, "mathieu")).envoyes;
  const resultat = ajouterCourriel(personnes, "mathieu", {
    destinataire: "accueil@maison-des-berges.exemple",
    objet: "Je serai là",
    texte: "Je serai à la rencontre.",
  }, moment);
  assert.equal(resultat.ok, true);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(resumeCourriel(mathieu).envoyes, avant + 1);
  assert.equal(mathieu.courriels[0].texte.includes("rencontre"), true);
});

test("retirer le partage masque le document des deux côtés de la règle", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = reglerConsentement(personnes, "mathieu", "partage", false);
  assert.equal(resultat.ok, true);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const convocation = mathieu.documents.find((document) => document.id === "doc-convocation");
  assert.equal(convocation.partage, false);
  assert.equal(contenuDocumentVisible(mathieu, convocation, "intervenant"), false);
  assert.equal(contenuDocumentVisible(mathieu, convocation, "membre"), true);
  assert.match(apercuIntervenant(mathieu, convocation), /pas partagé/);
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
  reglerConsentement(personnes, "mathieu", "partage", false);
  const refuse = ajouterDocument(personnes, "mathieu", { type: "ramq", fichier: "carte.pdf", partage: true }, moment);
  assert.equal(refuse.ok, false);
  const garde = ajouterDocument(personnes, "mathieu", { type: "ramq", fichier: "carte.pdf", partage: false }, moment);
  assert.equal(garde.ok, true);
  assert.equal(trouverPersonne(personnes, "mathieu").documents[0].nom, "Carte d’assurance maladie (RAMQ)");
  // Le nom suit le type et la date (plus le nom d’origine) ; l’extension reste.
  assert.match(trouverPersonne(personnes, "mathieu").documents[0].fichier, /^carte-d-assurance-maladie-ramq-\d{4}-\d{2}-\d{2}\.pdf$/);
});

test("le dépôt accepte un type québécois, exige une précision pour Autre, et se voit des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const vide = ajouterDocument(personnes, "mathieu", {}, moment);
  assert.equal(vide.ok, false);
  const sansPrecision = ajouterDocument(personnes, "mathieu", { type: "autre", fichier: "scan.pdf" }, moment);
  assert.equal(sansPrecision.erreur, "precision");
  const autre = ajouterDocument(personnes, "mathieu", { type: "autre", precision: "Carte d’autobus", fichier: "photo.jpg" }, moment);
  assert.equal(autre.ok, true);
  assert.equal(autre.document.nom, "Carte d’autobus");
  assert.equal(autre.document.categorie, "autre");
  assert.match(autre.document.fichier, /^carte-d-autobus-\d{4}-\d{2}-\d{2}\.jpg$/);
  assert.equal(autre.document.deposePar, "membre");
  const parEquipe = ajouterDocument(personnes, "mathieu", { type: "logement", fichier: "bail.pdf", deposePar: "intervenant" }, moment);
  assert.equal(parEquipe.ok, true);
  assert.equal(parEquipe.document.partage, true);
  assert.equal(parEquipe.document.deposePar, "intervenant");
  assert.equal(parEquipe.document.categorie, "logement");
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(mathieu.documents[0].nom, "Bail ou lettre de logement");
  reglerConsentement(personnes, "aicha", "partage", false);
  const prive = ajouterDocument(personnes, "aicha", { type: "medical", fichier: "ordonnance.pdf", deposePar: "intervenant" }, moment);
  assert.equal(prive.ok, true);
  assert.equal(prive.document.partage, false);
});

test("la perte verrouille le dépôt puis la remise le rouvre, des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const signale = signalerPerte(personnes, "mathieu", moment);
  assert.equal(signale.ok, true);
  assert.equal(signale.personne.perte.etape, 2);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const convocation = mathieu.documents.find((document) => document.id === "doc-convocation");
  assert.equal(contenuDocumentVisible(mathieu, convocation, "membre"), false);
  assert.equal(marquerRemise(personnes, "mathieu", { date: "2026-11-29", heure: "16:00" }).ok, true);
  assert.equal(contenuDocumentVisible(mathieu, convocation, "membre"), true);
  assert.equal(mathieu.numero, "418 555-0142");
});

test("une consultation partagée est journalisée une fois par jour, pas une pièce", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const convocation = mathieu.documents.find((document) => document.id === "doc-convocation");
  assert.equal(convocation.consultations.length, 1);
  assert.equal(convocation.consultations[0].qui, "Samira Nguyen");
  const premiere = noterConsultation(personnes, "mathieu", "doc-convocation", moment, "Samira Nguyen");
  assert.equal(premiere.ajoute, true);
  const deuxieme = noterConsultation(personnes, "mathieu", "doc-convocation", moment, "Samira Nguyen");
  assert.equal(deuxieme.ajoute, false);
  assert.equal(convocation.consultations.length, 2);
  const piece = noterConsultation(personnes, "mathieu", "doc-piece", moment, "Samira Nguyen");
  assert.equal(piece.ok, false);
  reglerPartageDocument(personnes, "doc-convocation", false);
  assert.equal(convocation.consultations.length, 2);
  assert.equal(noterConsultation(personnes, "mathieu", "doc-convocation", moment, "Samira Nguyen").ok, false);
});

function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const canal = (valeur) => {
    const c = valeur / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(avant, arriere) {
  const haut = Math.max(luminance(avant), luminance(arriere));
  const bas = Math.min(luminance(avant), luminance(arriere));
  return (haut + 0.05) / (bas + 0.05);
}

test("les couleurs de l’interface passent le contraste AA du texte", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const racine = css.slice(css.indexOf(":root"), css.indexOf("html.dark"));
  const sombre = css.slice(css.indexOf("html.dark"), css.indexOf("*,"));
  const couleur = (bloc, nom) => bloc.match(new RegExp(`${nom}:\\s*(#[0-9a-fA-F]{6})`))[1];
  assert.ok(contraste(couleur(racine, "--foreground"), couleur(racine, "--background")) >= 4.5);
  assert.ok(contraste(couleur(racine, "--muted-foreground"), couleur(racine, "--background")) >= 4.5);
  assert.ok(contraste(couleur(racine, "--prune"), couleur(racine, "--background")) >= 4.5);
  assert.ok(contraste(couleur(sombre, "--foreground"), couleur(sombre, "--background")) >= 4.5);
  assert.ok(contraste(couleur(sombre, "--muted-foreground"), couleur(sombre, "--background")) >= 4.5);
  assert.ok(contraste(couleur(sombre, "--md-sys-color-primary"), couleur(sombre, "--background")) >= 4.5);
  assert.ok(contraste(couleur(sombre, "--md-sys-color-primary"), couleur(sombre, "--card")) >= 4.5);
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /lang="fr-CA"/);
  assert.match(page, /id="quitter"/);
  assert.match(css, /#titre:focus-visible[\s\S]*outline:\s*none/);
});

test("une démarche se coche et un rappel texto rejoint la personne", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(mathieu.documents.some((document) => document.specimen === "ramq"), true);
  assert.equal(contenuDocumentVisible(mathieu, mathieu.documents.find((document) => document.id === "doc-piece"), "intervenant"), false);
  const samira = intervenantsDemo().find((membre) => membre.nom === "Samira Nguyen" && membre.organisme === "Maison des Berges");
  const contexte = { intervenant: { id: samira.id, nom: samira.nom, organisme: samira.organisme, role: samira.role }, moment, personneId: "mathieu" };
  const etape = basculerEtapeDemarche(personnes, "dem-sante", "et-sante-2", contexte);
  assert.equal(etape.ok, true);
  assert.equal(etape.demarche.etapes.find((item) => item.id === "et-sante-2").fait, true);
  const avant = mathieu.alertes.length;
  const rappel = envoyerRappelTexto(personnes, "rdv-clinique", moment);
  assert.equal(rappel.ok, true);
  assert.equal(mathieu.alertes.length, avant + 1);
  assert.match(mathieu.alertes[0].texte, /Convocation clinique/);
  assert.equal(confirmerRendezVous(personnes, "rdv-clinique").rdv.statut, "confirme");
  const ajoutee = ajouterDemarche(personnes, "mathieu", { titre: "Renouvellement du permis", organisme: "SAAQ", echeance: "2026-12-20" }, contexte);
  assert.equal(ajoutee.ok, true);
  assert.equal(ajoutee.demarche.etapes.length, 3);
});

test("les trois correctifs et le flux d’accès à l’équipe d’accompagnement", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const federal = mathieu.documents.find((document) => document.id === "doc-federal");
  const permis = mathieu.documents.find((document) => document.id === "doc-saaq");
  const carte = mathieu.documents.find((document) => document.id === "doc-piece");
  assert.equal(federal.categorie, "impots");
  assert.equal(mentionNonPartage(permis), "non partagé");
  assert.equal(mentionNonPartage(carte), "non partagée");
  const confirme = mathieu.rendezvous.find((rdv) => rdv.statut === "confirme");
  const aConfirmer = mathieu.rendezvous.find((rdv) => rdv.statut === "a-confirmer");
  assert.equal(peutConfirmerRendezVous(confirme), false);
  assert.equal(peutConfirmerRendezVous(aConfirmer), true);

  const alexisId = "alexis";
  assert.equal(etatAccesEquipe(trouverPersonne(personnes, alexisId)), "desactive");
  assert.equal(demanderAccesEquipe(personnes, alexisId, moment).ok, true);
  assert.equal(etatAccesEquipe(trouverPersonne(personnes, alexisId)), "en-attente");
  assert.equal(repondreAccesEquipe(personnes, alexisId, "donner", moment).ok, true);
  const alexis = trouverPersonne(personnes, alexisId);
  assert.equal(etatAccesEquipe(alexis), "active");
  assert.equal(alexis.consentements.partage, true);
  assert.equal(repondreAccesEquipe(personnes, alexisId, "retirer", moment).ok, true);
  assert.equal(etatAccesEquipe(alexis), "desactive");
  assert.equal(alexis.consentements.partage, false);
  assert.equal(alexis.accesEquipe.journal[0].action, "Accès retiré par la personne");
  assert.equal(contenuDocumentVisible(mathieu, mathieu.documents.find((document) => document.id === "doc-convocation"), "intervenant"), true);
  assert.equal(repondreAccesEquipe(personnes, "mathieu", "retirer", moment).ok, true);
  assert.equal(contenuDocumentVisible(trouverPersonne(personnes, "mathieu"), trouverPersonne(personnes, "mathieu").documents.find((document) => document.id === "doc-convocation"), "intervenant"), false);
});

test("les accès actifs, en attente et inactifs se déplacent des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const depart = classerAcces(mathieu);
  assert.equal(depart.actifs.some((acces) => acces.organisme === "Maison des Berges" && acces.contact === "Samira Nguyen"), true);
  assert.equal(depart.attente.some((acces) => acces.organisme === "Clinique du Quai"), true);
  const impot = depart.inactifs.find((acces) => acces.id === "acces-impot");
  const logement = depart.expires.find((acces) => acces.id === "acces-logement");
  assert.equal(impot.dateActivation, "2026-04-02");
  assert.equal(impot.dateFin, "2026-05-01");
  assert.equal(impot.motifDetail, "Retiré par Mathieu");
  assert.equal(logement.dateActivation, "2026-07-10");
  assert.equal(logement.dateFin, "2026-09-15");
  assert.equal(logement.motif, "expire");

  assert.equal(changerAcces(personnes, "mathieu", "acces-berges", "retirer", moment, "Retiré par Mathieu").ok, true);
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.id === "acces-berges"), false);
  assert.equal(classerAcces(mathieu).inactifs.find((acces) => acces.id === "acces-berges").dateFin, moment.date);
  assert.equal(mathieu.consentements.partage, false);

  assert.equal(changerAcces(personnes, "mathieu", "acces-quai", "autoriser", moment).ok, true);
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.id === "acces-quai"), true);

  // Un accès expiré ne se rouvre pas d’un clic : ni demande, ni réactivation. Il faut une nouvelle signature.
  assert.equal(changerAcces(personnes, "mathieu", "acces-logement", "demander", moment).erreur, "expire");
  assert.equal(changerAcces(personnes, "mathieu", "acces-logement", "reactiver", moment).erreur, "expire");
  assert.equal(classerAcces(mathieu).attente.some((acces) => acces.id === "acces-logement"), false);
  assert.equal(classerAcces(mathieu).expires.find((acces) => acces.id === "acces-logement").motif, "expire");

  assert.equal(changerAcces(personnes, "mathieu", "acces-impot", "reactiver", moment).ok, true);
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.id === "acces-impot"), true);

  const alexis = trouverPersonne(personnes, "alexis");
  assert.equal(classerAcces(alexis).inactifs.some((acces) => acces.equipeSoins), true);
  assert.equal(demanderAccesEquipe(personnes, "alexis", moment).ok, true);
  assert.equal(classerAcces(alexis).attente.length, 1);
  assert.equal(etatAccesEquipe(alexis), "en-attente");
  assert.equal(repondreAccesEquipe(personnes, "alexis", "refuser", moment).ok, true);
  assert.equal(classerAcces(alexis).inactifs.find((acces) => acces.equipeSoins).motif, "refuse");
});

test("l’agenda réunit les rendez-vous et les échéances, et suit un report", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const evenements = evenementsAgenda(mathieu);
  assert.equal(evenements.some((evenement) => evenement.id === "rdv-clinique" && evenement.date === "2026-12-02"), true);
  assert.equal(evenements.some((evenement) => evenement.id === "rdv-impot"), true);
  assert.equal(evenements.some((evenement) => evenement.id === "rdv-passe" && evenement.organisme.includes("habitation")), true);
  assert.equal(evenements.some((evenement) => evenement.id === "exp-doc-piece" && evenement.date === "2027-01-15"), true);
  assert.equal(evenements.some((evenement) => evenement.id === "pli-pli-rigide" && evenement.date === "2026-12-25"), true);
  assert.equal(confirmerRendezVous(personnes, "rdv-clinique").rdv.statut, "confirme");
  assert.equal(evenementsAgenda(mathieu).find((evenement) => evenement.id === "rdv-clinique").statut, "confirme");
  assert.equal(reporterRendezVous(personnes, "rdv-clinique").rdv.date, "2026-12-09");
  assert.equal(reporterRendezVous(personnes, "rdv-passe", scenario.aujourdhui).erreur, "passe");
  assert.equal(evenementsAgenda(mathieu).find((evenement) => evenement.id === "rdv-clinique").date, "2026-12-09");
  const ajoute = ajouterRendezVous(personnes, "mathieu", {
    objet: "Suivi au téléphone",
    organisme: "Maison des Berges",
    date: "2026-12-16",
    heure: "11:00",
    lieu: "Au téléphone",
  });
  assert.equal(ajoute.ok, true);
  assert.equal(evenementsAgenda(mathieu).some((evenement) => evenement.id === ajoute.rdv.id), true);
});

test("une adresse de courriel se coupe après @ ou un point", () => {
  const html = formaterAdresse("jean-marc.pelletier@unira.ca");
  assert.match(html, /@<wbr>/);
  assert.match(html, /\.<wbr>/);
  assert.equal(html.includes("-"), false);
  assert.match(html, /\u2011/);
  assert.match(html, /class="adr"/);
});

test("les cinq ajouts restent portables, privés et synchronisés", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const alexis = trouverPersonne(personnes, "alexis");
  assert.equal("ressources" in scenario, false, "les ressources viennent du 211, pas du scénario");
  assert.equal(JSON.stringify(scenario).includes("tison.pro"), false);

  const lie = lierOrganisme(personnes, "mathieu", { organisme: "Clinique communautaire du Littoral", equipe: "Santé communautaire" }, moment);
  assert.equal(lie.ok, true);
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.organisme === "Clinique communautaire du Littoral"), true);
  const avant = { courriel: mathieu.courriel, numero: mathieu.numero, adresse: mathieu.adresse, documents: mathieu.documents.map((document) => document.id) };
  const quitte = quitterOrganisme(personnes, "mathieu", "Maison des Berges", moment, "Retiré par Mathieu");
  assert.equal(quitte.ok, true);
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.organisme === "Maison des Berges"), false);
  assert.deepEqual(mathieu.documents.map((document) => document.id), avant.documents);
  assert.equal(mathieu.courriel, avant.courriel);
  assert.equal(mathieu.numero, avant.numero);
  assert.equal(mathieu.adresse, avant.adresse);

  assert.equal(fichePourRole(mathieu, "intervenant").langue, "francais");
  assert.equal(fichePourRole(alexis, "intervenant"), null);
  assert.match(alexis.ficheVolontaire.accessibiliteAutre, /privée/);
  enregistrerFiche(personnes, "mathieu", { partagee: false, langue: "francais" });
  assert.equal(fichePourRole(mathieu, "intervenant"), null);
  assert.equal(fichePourRole(mathieu, "membre").langue, "francais");

  assert.equal(contactsPourRole(mathieu, "intervenant").length, 0);
  assert.equal(contactsPourRole(mathieu, "membre").length, 4);
  assert.equal(ajouterContact(personnes, "mathieu", { nom: "Nadia Pelletier", lien: "Proche", numero: "418 555-0101" }).ok, true);
  assert.equal(contactsPourRole(mathieu, "membre").some((contact) => contact.nom === "Nadia Pelletier"), true);
  assert.equal(contactsPourRole(mathieu, "intervenant").length, 0);

  assert.equal(enveloppesARetirer(mathieu).length, 2);
  const avantAlertes = mathieu.alertes.length;
  const lettre = ajouterLettre(personnes, "mathieu", moment);
  assert.equal(lettre.texto, true);
  assert.equal(enveloppesARetirer(mathieu).length, 3);
  assert.equal(mathieu.alertes.length, avantAlertes + 1);
  assert.match(mathieu.alertes[0].texte, /enveloppe vous attend/);
  assert.equal(dateRappelDomiciliation(mathieu.domiciliation.echeance), "2027-03-01");
  assert.equal(reglerProcuration(personnes, "mathieu", { active: false, nom: "Personne de confiance", jusqua: "2026-12-20" }).ok, true);
  assert.equal(mathieu.domiciliation.procuration.active, false);
  assert.equal(evenementsAgenda(mathieu).some((evenement) => evenement.id === "domiciliation"), true);

  assert.equal(preparerRecuperation(personnes, "mathieu", "confiance", moment).personne.recuperation.voie, "confiance");

  const liste = envoyerMiniListe(personnes, "mathieu", ["211-T0001", "211-T0002"], CATALOGUE_211, moment);
  assert.equal(liste.ok, true);
  assert.match(mathieu.alertes[0].texte, /Cuisine fictive du Centre/);
  assert.match(mathieu.alertes[0].texte, /Clinique fictive de proximité/);
  assert.equal(envoyerMiniListe(personnes, "mathieu", ["211-T0001", "211-T0002", "211-T0003", "211-T0004"], CATALOGUE_211, moment).ok, false);

  const attestation = renduAttestation(mathieu, scenario.aujourdhui);
  assert.match(attestation, /SPÉCIMEN — DONNÉES FICTIVES/);
  assert.match(attestation, /ne révèle pas le lieu de vie de la personne/);
  assert.match(attestation, /UNIRA-2026-8419/);
  assert.match(attestation, /31 mars 2027/);
  assert.match(attestation, /Unira atteste que/);
  assert.doesNotMatch(attestation, /M\. Bérubé/);
  const pageAttestation = htmlAttestation(mathieu, scenario.aujourdhui);
  assert.match(pageAttestation, /<style/);
  assert.match(pageAttestation, /@media print/);
  assert.match(attestation, /120, rue des Berges/);
  const ramq = renduSpecimen(mathieu.documents.find((document) => document.specimen === "ramq"), mathieu);
  const permis = renduSpecimen(mathieu.documents.find((document) => document.specimen === "saaq"), mathieu);
  const naissance = renduSpecimen(mathieu.documents.find((document) => document.specimen === "naissance"), mathieu);
  assert.match(ramq, /BERM 0000 0000/);
  assert.match(ramq, /SPÉCIMEN — DONNÉES FICTIVES/);
  assert.match(permis, /classe 5/i);
  assert.match(naissance, /REGISTRE FICTIF — SPÉCIMEN/);
  assert.match(naissance, />M</);
  assert.equal(ramq.includes("fleur-de-lis"), false);
  assert.equal(permis.includes("armoiries"), false);
});

test("un billet ouvert des deux côtés change de statut et reçoit une réponse", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const statuts = billetsPersonne(mathieu).map((billet) => billet.statut);
  assert.equal(statuts.includes("ouvert"), true);
  assert.equal(statuts.includes("en-cours"), true);
  assert.equal(statuts.includes("regle"), true);
  const cree = ouvrirBillet(personnes, "mathieu", { sujet: "perte", texte: "Mon téléphone a disparu ce matin." }, moment);
  assert.equal(cree.ok, true);
  assert.equal(cree.billet.urgent, true);
  assert.equal(cree.billet.statut, "ouvert");
  assert.equal(mathieu.recuperation.voie, "intervenant");
  assert.equal(changerStatutBillet(personnes, cree.billet.id, "en-cours").billet.statut, "en-cours");
  const reponse = repondreBillet(personnes, cree.billet.id, "On prépare la récupération à Lauberivière.", moment, "intervenant");
  assert.equal(reponse.ok, true);
  assert.equal(reponse.billet.messages.at(-1).de, "intervenant");
  assert.equal(changerStatutBillet(personnes, cree.billet.id, "regle").billet.statut, "regle");
  assert.equal(changerStatutBillet(personnes, cree.billet.id, "ouvert").billet.statut, "ouvert");
  const compte = ouvrirBillet(personnes, "alexis", { sujet: "courrier", texte: "Alexis passe au comptoir sans téléphone.", de: "intervenant" }, moment);
  assert.equal(compte.billet.messages[0].de, "intervenant");
});

test("le scénario ne contient pas de solde ni de carte de paiement", () => {
  const brut = JSON.stringify(scenario);
  assert.equal(brut.includes("solde"), false);
  assert.equal(brut.includes("épargne"), false);
  assert.equal(brut.includes("KOHO"), false);
  assert.equal(brut.includes("Cap-aux-Bouleaux"), false);
  assert.equal(brut.includes("équipe de soins"), false);
  assert.equal(brut.includes("Répi et"), false);
  assert.equal(scenario.aujourdhui, "2026-12-03");
  const impot = scenario.personnes.find((personne) => personne.id === "mathieu").rendezvous.find((rdv) => rdv.id === "rdv-impot");
  assert.equal(impot.organisme, "Clinique d’impôt communautaire");
  const noemie = scenario.personnes.find((personne) => personne.id === "noemie");
  assert.equal(noemie.rendezvous.some((rdv) => rdv.date === "2026-12-09"), true);
  const samira = scenario.personnes.find((personne) => personne.id === "mathieu").rendezvous.find((rdv) => rdv.id === "rdv-samira");
  assert.equal(samira.date, "2026-12-03");
  assert.equal(samira.heure, "10:30");
});

test("un billet d’une autre personne reste invisible en vue membre", () => {
  const personnes = personnesInitiales(scenario);
  const autre = ouvrirBillet(personnes, "alexis", { sujet: "aide", texte: "Message privé d’Alexis." }, moment);
  assert.equal(billetVisiblePour(personnes, autre.billet.id, "membre", "mathieu"), null);
  assert.equal(billetVisiblePour(personnes, autre.billet.id, "intervenant", "mathieu").billet.id, autre.billet.id);
  assert.equal(billetVisiblePour(personnes, "UN-110", "membre", "mathieu").personne.id, "mathieu");
});

test("l’accès fermé masque le détail et les filtres classent billets et documents", () => {
  const personnes = personnesInitiales(scenario);
  const alexis = trouverPersonne(personnes, "alexis");
  const aicha = trouverPersonne(personnes, "aicha");
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(accesEquipeActif(alexis), false);
  assert.equal(accesEquipeActif(aicha), false);
  assert.equal(accesEquipeActif(mathieu), true);
  const ouvert = mathieu.billets.find((billet) => billet.statut === "ouvert");
  const regle = mathieu.billets.find((billet) => billet.statut === "regle");
  assert.equal(passeFiltreBillet(ouvert, "ouverts"), true);
  assert.equal(passeFiltreBillet(ouvert, "regles"), false);
  assert.equal(passeFiltreBillet(regle, "regles"), true);
  assert.equal(passeFiltreBillet(regle, "actifs"), false);
  assert.equal(passeFiltreBillet(ouvert, "actifs"), true);
  const ramq = mathieu.documents.find((document) => document.specimen === "ramq");
  assert.equal(passeFiltreDocument(ramq, "identite"), true);
  assert.equal(passeFiltreDocument(ramq, "bientot"), true);
  assert.equal(passeFiltreDocument(ramq, "impots"), false);
  assert.equal(passeFiltreDocument(ramq, "tous"), true);
});

test("le report décale les textos et le renouvellement ne se prépare qu’une fois", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const avant = mathieu.rappels.find((rappel) => rappel.id === "rappel-rencontre");
  assert.equal(avant.dateRdv, "2026-12-03");
  const reporte = reporterRendezVous(personnes, "rdv-samira", scenario.aujourdhui);
  assert.equal(reporte.ok, true);
  assert.equal(reporte.rdv.date, "2026-12-10");
  assert.equal(avant.dateRdv, "2026-12-10");
  assert.match(avant.textos[0].texte, /10 décembre/);
  assert.doesNotMatch(avant.textos[0].texte, /3 décembre/);
  const ramq = mathieu.documents.find((document) => document.specimen === "ramq");
  const premier = preparerRenouvellement(personnes, "mathieu", ramq.id, moment);
  assert.equal(premier.ok, true);
  assert.match(premier.demarche.titre, /Renouvellement/);
  assert.equal(premier.rdv.documentId, ramq.id);
  assert.equal(mathieu.alertes[0].objet, "Rappel de renouvellement");
  assert.equal(preparerRenouvellement(personnes, "mathieu", ramq.id, moment).erreur, "deja");
  const depose = ajouterDocument(personnes, "mathieu", {
    type: "logement",
    fichier: "bail.pdf",
    expiration: "2027-06-01",
  }, moment);
  // Six mois plus tard : valide (vert) ; dans moins de 90 jours : bientôt ; passée : expirée.
  assert.equal(depose.document.validite, "valide");
  assert.equal(depose.document.expiration, "2027-06-01");
  assert.equal(ajouterDocument(personnes, "mathieu", { type: "logement", fichier: "b.pdf", expiration: "2027-01-15" }, moment).document.validite, "bientot");
  assert.equal(ajouterDocument(personnes, "mathieu", { type: "logement", fichier: "c.pdf", expiration: "2026-10-01" }, moment).document.validite, "expire");
  assert.equal(ajouterDocument(personnes, "mathieu", { type: "ramq", fichier: "r.jpg", expiration: "2032-04" }, moment).document.validite, "valide");
  assert.equal(evenementsAgenda(mathieu).some((evenement) => evenement.date === "2027-06-01"), true);
  const neutre = renduSpecimen(depose.document, mathieu);
  assert.match(neutre, /Déposé par la personne/);
  assert.match(neutre, /bail-ou-lettre-de-logement-\d{4}-\d{2}-\d{2}\.pdf/);
  assert.doesNotMatch(neutre, /sceau|Le secrétariat fictif/);
});

test("la mini-liste reste discrète et donne le téléphone, et l’écran se cache sans perdre la vue", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const liste = envoyerMiniListe(personnes, "mathieu", ["211-T0005", "211-T0006"], CATALOGUE_211, moment);
  assert.equal(liste.ok, true);
  assert.match(mathieu.alertes[0].texte, /Ligne d’écoute confidentielle/);
  assert.match(mathieu.alertes[0].texte, /1 800 555-0104/);
  assert.match(mathieu.alertes[0].texte, /Le 211 confirme les horaires/);
  assert.doesNotMatch(mathieu.alertes[0].texte, /violence conjugale|Ligne téléphonique/i);
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const texte = readFileSync(new URL("../js/texte.js", import.meta.url), "utf8");
  assert.match(page, /id="quitter"/);
  assert.match(page, /Cacher l’écran/);
  assert.match(page, /Imprimer/);
  assert.match(app, /event\.key !== "Escape"/);
  assert.match(app, /dialog\[open\]/);
  assert.match(app, /Ton équipe peut voir ce document/);
  assert.doesNotMatch(app, /Si la personne a ouvert le partage/);
  assert.doesNotMatch(app, /Déposez une pièce dans la banque de documents/);
  assert.doesNotMatch(app, /carte prépayée/);
  assert.doesNotMatch(app, /Montrer à/);
  assert.doesNotMatch(app, /#\/ferme/);
  assert.doesNotMatch(texte, /formaterArgent/);
  assert.doesNotMatch(app, /listeRendezVousMembre/);
  assert.doesNotMatch(app, /équipe de soins/);
});

test("adresse Unira, comme à l’Université Laval : prenom.nom.1@unira.ca, puis .2 pour l’homonyme", async () => {
  const { adresseUnira, ajouterUsager } = await import("../js/store.js");
  const { attribuerAdressesUnira, renommerDansCourriels } = await import("../js/adresse-unira.js");
  assert.equal(adresseUnira("Éloïse", "St-Pierre", []), "eloise.st-pierre.1@unira.ca");
  assert.equal(adresseUnira("Marc André", "D’Amours", []), "marc-andre.d-amours.1@unira.ca");
  const personnes = [];
  assert.equal(ajouterUsager(personnes, { prenom: "Lina", nom: "Bérubé", organisme: "X" }).personne.courriel, "lina.berube.1@unira.ca");
  assert.equal(ajouterUsager(personnes, { prenom: "Lina", nom: "Berube", organisme: "X" }).personne.courriel, "lina.berube.2@unira.ca");
  // La démo : chaque usager a son adresse numérotée ; un homonyme de Mathieu prend .2.
  const demo = personnesInitiales(scenario);
  for (const p of demo.filter((x) => x.prenom && x.nom)) assert.match(p.courriel, /^[a-z0-9-]+\.[a-z0-9.-]+\.\d+@unira\.ca$/, p.id);
  assert.equal(demo.find((p) => p.id === "mathieu").courriel, "mathieu.berube.1@unira.ca");
  assert.equal(adresseUnira("Mathieu", "Bérubé", demo), "mathieu.berube.2@unira.ca");
  // Données gardées dans l’ancien format : reprises, et les courriels suivent.
  const vieux = [
    { id: "a", prenom: "Mathieu", nom: "Bérubé", courriel: "mathieu.berube@unira.ca", courriels: [{ destinataire: "mathieu.berube@unira.ca" }] },
    { id: "b", prenom: "Mathieu", nom: "Bérubé", courriel: "" },
    { id: "c", prenom: "Noémie", nom: "Côté", courriel: "noemie.cote.1@unira.ca" },
  ];
  attribuerAdressesUnira(vieux, { renommer: renommerDansCourriels });
  assert.deepEqual(vieux.map((p) => p.courriel), ["mathieu.berube.1@unira.ca", "mathieu.berube.2@unira.ca", "noemie.cote.1@unira.ca"]);
  assert.equal(vieux[0].courriels[0].destinataire, "mathieu.berube.1@unira.ca");
  assert.deepEqual(attribuerAdressesUnira(vieux), [], "idempotent");
});

test("confirmer un rendez-vous : par courriel si l’organisme est dans les contacts, sinon soi-même ; option automatique", async () => {
  const { confirmerParCourriel, confirmerSoiMeme, confirmerAutomatiquement, contactPourConfirmer } = await import("../js/store.js");
  const moment = { date: "2026-12-01", heure: "08:00" };
  const personnes = personnesInitiales(scenario);
  const mathieu = personnes.find((p) => p.id === "mathieu");
  const clsc = mathieu.rendezvous.find((r) => r.id === "rdv-clsc");
  const ramq = mathieu.rendezvous.find((r) => r.id === "rdv-identite");
  assert.equal(contactPourConfirmer(mathieu, clsc)?.courriel, "accueil@clsc-haute-ville.exemple");
  assert.equal(contactPourConfirmer(mathieu, ramq), null);
  assert.equal(confirmerParCourriel(personnes, "mathieu", "rdv-identite", moment).erreur, "contact");
  const envoi = confirmerParCourriel(personnes, "mathieu", "rdv-clsc", moment);
  assert.equal(envoi.ok, true);
  assert.equal(clsc.statut, "confirme");
  assert.equal(envoi.courriel.dossier, "envoyes");
  assert.equal(envoi.courriel.expediteur, "mathieu.berube.1@unira.ca");
  assert.match(envoi.courriel.texte, /Je confirme ma présence au rendez-vous « Rendez-vous en clinique de proximité »/);
  assert.equal(confirmerSoiMeme(personnes, "mathieu", "rdv-identite", moment).ok, true);
  assert.equal(ramq.confirmation.moyen, "usager");
  // Automatique : seulement si l’option est choisie, et seulement quand un contact a un courriel.
  const autres = personnesInitiales(scenario);
  assert.equal(confirmerAutomatiquement(autres, "mathieu", moment).length, 0);
  autres.find((p) => p.id === "mathieu").confirmationAuto = true;
  const faits = confirmerAutomatiquement(autres, "mathieu", moment);
  assert.ok(faits.length >= 1 && faits.every((f) => f.rdv.confirmation.auto === true));
  assert.ok(faits.every((f) => f.courriel?.envoiAutomatique === true), "le courriel envoyé seul porte sa trace");
  assert.equal(autres.find((p) => p.id === "mathieu").rendezvous.find((r) => r.id === "rdv-identite").statut, "a-confirmer");
});

test("expiration selon la pièce : RAMQ au mois (jusqu’au dernier jour), certificat de naissance sans", () => {
  const moment = { date: "2026-12-12", heure: "10:00" };
  const personnes = personnesInitiales(scenario);
  const carte = ajouterDocument(personnes, "mathieu", { type: "ramq", fichier: "carte.jpg", expiration: "2027-01" }, moment);
  assert.equal(carte.document.expiration, "2027-01-31");
  assert.equal(carte.document.expirationPrecision, "mois");
  const permis = ajouterDocument(personnes, "mathieu", { type: "permis", fichier: "permis.jpg", expiration: "2029-04-27" }, moment);
  assert.equal(permis.document.expiration, "2029-04-27");
  assert.equal(permis.document.expirationPrecision, undefined);
  const naissance = ajouterDocument(personnes, "mathieu", { type: "naissance", fichier: "acte.jpg", expiration: "2030-01-01" }, moment);
  assert.equal(naissance.document.expiration, undefined);
});

test("une photo numérisée avec le téléphone s’affiche seule, sans lettre fictive ni bandeau « données fictives »", () => {
  const personnes = personnesInitiales(scenario);
  const personne = personnes.find((p) => p.id === "mathieu");
  const rendu = renduSpecimen({ nom: "Carte d’assurance maladie (RAMQ)", categorie: "identite", origine: "telephone", fichier: "numerisation.jpg", image: "data:image/jpeg;base64,aaaa", verso: "data:image/jpeg;base64,bbbb", deposePar: "membre" }, personne);
  assert.match(rendu, /fiche-neutre/);
  assert.match(rendu, /alt="Recto"/);
  assert.match(rendu, /alt="Verso"/);
  assert.doesNotMatch(rendu, /DONNÉES FICTIVES|secrétariat fictif/i);
});

test("une vraie pièce (fichier ou numérisation) ne porte jamais le filigrane « données fictives » ni « spécimen »", () => {
  const personnes = personnesInitiales(scenario);
  const personne = personnes.find((p) => p.id === "mathieu");
  for (const origine of ["telephone", "televerse"]) {
    for (const categorie of ["identite", "impots", "sante", "logement", "aide", "justice", "autre"]) {
      const rendu = renduSpecimen({ nom: "Pièce réelle", categorie, origine, fichier: "piece.jpg", image: "data:image/jpeg;base64,aaaa", deposePar: "membre" }, personne);
      assert.doesNotMatch(rendu, /fictif|fictive|spécimen/i, `${origine} / ${categorie}`);
    }
  }
});

test("le filigrane « données fictives » du CSS ne s’applique pas aux vraies pièces (.fiche-neutre)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const regles = [...css.matchAll(/([^{}]+)\{[^}]*content:\s*"[^"]*FICTIV[^"]*"/gi)].map((m) => m[1].trim());
  assert.ok(regles.length >= 1);
  for (const selecteur of regles) assert.match(selecteur, /:not\(\.fiche-neutre\)/, selecteur);
});

test("une numérisation porte un nom de fichier clair : le type et la date", async () => {
  const { nomNumerisation, ajouterDocument } = await import("../js/store.js");
  assert.equal(nomNumerisation("Carte d’assurance maladie (RAMQ)", "2026-12-13"), "carte-d-assurance-maladie-ramq-2026-12-13.jpg");
  assert.equal(nomNumerisation("", ""), "document.jpg");
  const personnes = personnesInitiales(scenario);
  const r = ajouterDocument(personnes, scenario.membreDemo, { type: "ramq", numerise: true, image: "data:image/jpeg;base64,aaaa" }, { date: "2026-12-13", heure: "10 h 00" });
  assert.equal(r.ok, true);
  assert.equal(r.document.fichier, "carte-d-assurance-maladie-ramq-2026-12-13.jpg");
});

test("un fichier choisi prend aussi le nom du type, avec son extension", async () => {
  const { nomDocumentDepose, ajouterDocument } = await import("../js/store.js");
  assert.equal(nomDocumentDepose("Certificat de naissance", "2026-12-13", "IMG_4032.HEIC"), "certificat-de-naissance-2026-12-13.heic");
  assert.equal(nomDocumentDepose("Bail ou lettre de logement", "2026-12-13", "scan sans extension"), "bail-ou-lettre-de-logement-2026-12-13");
  assert.equal(nomDocumentDepose("Avis", "2026-12-13", ""), "avis-2026-12-13.jpg");
  const personnes = personnesInitiales(scenario);
  const r = ajouterDocument(personnes, scenario.membreDemo, { type: "autre", precision: "Carte d’autobus", fichier: "photo.PDF" }, { date: "2026-12-13", heure: "10 h 00" });
  assert.equal(r.ok, true);
  assert.equal(r.document.fichier, "carte-d-autobus-2026-12-13.pdf");
});
