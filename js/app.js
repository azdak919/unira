/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Infrastructure commune : courriel, documents, numéro, courrier, textos.
   Unira ne touche pas à l’argent. L’équipe d’accompagnement ne lit pas les courriels. */

import "./journal-bogue-demarrage.js";
import { ameliorerSelects } from "./select-materiel.js";
import { brancherFeuilles, fermerFeuille, htmlFeuille } from "./feuille.js";
import { brancherAssistants, htmlQuestions } from "./assistant.js";
import { htmlModeRencontre, ouEvenement } from "./lieu-texte.js";
import { brancherChampsDate, htmlChampDate, moisAvecChiffre } from "./champ-date.js";
import { dessinerCopieRemise, LONGUEUR_MAX_DESTINATAIRE, LONGUEUR_MAX_USAGE, nomCopieRemise } from "./copie-remise.js";
import { brancherLieux, composerLieu, htmlBoutonCarte, htmlBoutonCopier, htmlZoneAdresse, lieuCartographiable } from "./lieu.js";
import { placerMaconnerie, surveillerMaconnerie } from "./maconnerie.js";
import {
  MODES_AGENDA,
  dateLongue,
  decalerJours,
  htmlListeAgenda,
  htmlModesAgenda,
  htmlNavAgenda,
  htmlProchainsAgenda,
  htmlSemaineAgenda,
  htmlGenre,
  idRangee,
  libelleSemaine,
  titreJour,
  trierEvenements,
} from "./agenda-vues.js";
import {
  ancrerAffichage,
  echapper,
  formaterAdresse,
  formaterAvecArticle,
  formaterDateCourte,
  formaterDateLongue,
  formaterHeure,
  formaterJusqua,
  formaterMoment,
  formaterTitreJour,
  retirerPrefixe, lignesAdresse, htmlLigneAdresse, aLOrganisme } from "./texte.js";
import {
  PLAFOND_ENVOIS,
  QUOTA_DESTINATAIRES,
  QUOTA_ENVOIS,
  creerDossierCourriel,
  deplacerCourriel,
  suivreCourriel,
  domainesAccompagnement,
  envoisDuJour,
  renommerDossierCourriel,
  supprimerDossierCourriel,
  ajouterAppelRecent,
  ajouterCourriel,
  ajouterDocument,
  nomNumerisation,
  nomDocumentDepose,
  noterCopieRemise,
  TYPES_DOCUMENT,
  apercuIntervenant,
  contenuDocumentVisible,
  depotVerrouille,
  effacerPersonnes,
  ecrirePersonnes,
  lirePersonnes,
  STATUTS_DEMARCHE,
  ajouterDemarche,
  ajouterEtapeDemarche,
  proposerSurDemarche,
  suggestionsAgendaEnAttente,
  traiterSuggestionAgenda,
  propositionsEnAttente,
  SOURCES_PROPOSITION,
  traiterPropositionDemarche,
  ajouterRendezVous,
  basculerEtapeDemarche,
  deplacerEtapeDemarche,
  modifierDemarche,
  renommerEtapeDemarche,
  retirerDemarche,
  supprimerEtapeDemarche,
  changerAcces,
  consulterModule,
  intervenantsDemo,
  moduleOuvert,
  reglerEquipeAcces,
  retirerModuleAcces,
  ancrerScenario,
  classerAcces,
  repartirExpires,
  cloreAppelRecent,
  confirmerRendezVous,
  confirmerAutomatiquement,
  confirmerParCourriel,
  confirmerSoiMeme,
  contactPourConfirmer,
  demanderAccesEquipe,
  enregistrerConsentementDeja,
  ajouterContact,
  modifierContact,
  ajouterLettre,
  COLLEGUES_DEMO,
  personnelActif,
  intervenantsActifs,
  contactsPourRole,
  dateIsoLocale,
  heureIsoLocale,
  DUREES_ACCES,
  DUREE_ACCES_DEFAUT,
  evaluerEcheancesAcces,
  preparerRenouvellementUsager,
  ajouterUsager,
  enregistrerDemandeAcces,
  deposerConsentementSigne,
  envoyerFormulaireConsentement,
  signerConsentement,
  listeAcces,
  traceConsentement,
  dateRappelDomiciliation,
  enregistrerFiche,
  envoyerMiniListe,
  envoyerRappelTexto,
  enveloppesARetirer,
  etatAccesEquipe,
  evenementsAgenda,
  fichePourRole,
  ficheNormalisee,
  OPTIONS_FICHE,
  libelleJourRelatif,
  lierOrganisme,
  preparerRecuperation,
  quitterOrganisme,
  reglerProtection,
  reglerProcuration,
  retirerContact,
  marquerRemise,
  mentionNonPartage,
  momentDemo,
  noterConsultation,
  peutConfirmerRendezVous,
  personnesInitiales,
  reglerConsentement,
  reglerOriginaux,
  reglerPartageDocument,
  CANAUX_CONTACT,
  reglerCanaux,
  reporterRendezVous,
  preparerRenouvellement,
  passeFiltreDocument,
  passeFiltreBillet,
  billetVisiblePour,
  accesCompletActif,
  domaineCouvert,
  accesEquipeActif,
  aideGeneraliseeActive,
  donnerAideGeneralisee,
  retirerTousLesAcces,
  repondreAccesEquipe,
  resumeCourriel,
  signalerPerte,
  SUJETS_BILLET,
  trouverBillet,
  trouverPersonne,
  billetsPersonne,
  billetPourOrganisme,
  destinataireParDefaut,
  destinatairesBillet,
  changerStatutBillet,
  ouvrirBillet,
  repondreBillet,
  equipeActiveAuDossier,
  evaluerCycleVie,
  mettreEnPause,
  peutAgirSurCompte,
  personnelActifDossier,
  reglagesCyclePour,
  reglerPersonneConfiance,
  retirerPersonneConfiance,
  reprendreCompte,
  restaurerCompte,
  retablirAcces,
} from "./store.js";
import {
  REGLAGES_CYCLE_DEFAUT,
  compteModifiable,
  etapeCycleVie,
  normaliserReglages,
  noterActionEquipe,
  noterConnexion,
} from "./cycle-vie.js";
import { catalogue211, preparerRepertoire211, sectionRepertoire211 } from "./repertoire-211.js";
import { htmlAvis, htmlCompteSuspendu, htmlEtapeConfiance, htmlZoneCompte, pastilleCycle } from "./cycle-vie-ui.js";
import { htmlAttestation, htmlAttestationResidence, renduAttestation, renduAttestationResidence, renduSpecimen } from "./specimens.js";
import { adresseDepuisJs, chargerAltchaClassique, chargerMaterialWebClassique, chargerPdfjsClassique, chargerTesseractClassique } from "./bibliotheques.js";
import {
  assurerConversations,
  dernierMessage,
  consommerJeton,
  courrielNonLu,
  compterCanauxNonLus,
  estDossierPerso,
  idDossierPerso,
  PREFIXE_DOSSIER_PERSO,
  marquerVocalLu,
  marquerVocauxLus,
  creerJetonIdentite,
  demanderAccesElement,
  demandeEnAttente,
  demandesEnAttente,
  envoyerMessageTexte,
  preparerConversation,
  estPartageEquipe,
  jetonValide,
  marquerConversationLue,
  marquerCourrielLu,
  marquerCourrielNonLu,
  placerCorbeille,
  marquerNotificationLue,
  notificationsEquipe,
  reglerPartageElement,
  repondreDemandeElement,
  texteDecompte,
} from "./boite.js";
import {
  htmlControlesPartage,
  htmlCourriel,
  messageErreurDossier,
  htmlDemandes,
  htmlIdentite,
  htmlMessagerie,
  htmlNotifications,
  htmlPlanifier,
  htmlBadgesPartage,
  corpsSansSignature,
  htmlVisio,
} from "./ecrans.js";
import {
  effacerDonneesPoste,
  effacerEtatLocal,
  interpreterEchap,
  verrouillerSession,
} from "./sortie-rapide.js";
import { blocSegments, prochainIndexOnglet } from "./segments.js";
import { FORMULAIRES_QC, THEMES_FORMULAIRES } from "./formulaires.js";
import { couleurNavigateur, libelleTheme, themeEnregistre, themeSombre } from "./theme.js";
import { NAV } from "./modules-app.js";
import {
  avisModule,
  chargerReglagesDemo,
  moduleActif,
  navigationVisible,
  ongletsPapiersVisibles,
  reglagesDemoParDefaut,
} from "./reglages-demo.js";
import {
  assurerPrefsSources,
  jourIso,
  mentionsSourcesVisibles,
  reglerChoixSources,
  reglerDelaiSources,
  simulerAncienneteSources,
} from "./sources-affichage.js";
import { htmlReglageSources, htmlSourcesDocument } from "./sources-mention.js";
import { analyserImage, avisQualite } from "./qualite-photo.js";
import { adresseNumerisation, dechiffrer, empreinteJeton, genererCle } from "./relais-chiffre.js";
import {
  ajusterApercu,
  ajusterDebordement,
  appliquerFiltreCalendrier,
  etatCalendrierInitial,
  heureActuelle,
  htmlCalendrierApercu,
} from "./calendrier-apercu.js";
import {
  ACCES_STANDARDS,
  CHOIX,
  choixRappels,
  appliquerAccesComplet,
  basculerPrecision,
  htmlAccesCouverts,
  htmlCases,
  idsAccesSoumis,
  lireAccesCouverts,
  lireChoix,
  lireEquipe,
} from "./choix.js";
import { htmlCarteAccesIntervenant, htmlCarteAccesMembre, htmlCartePassee, htmlHistoriqueAcces, htmlJournal } from "./acces-ui.js";
import { IDS_MODULES, etatEcheance, libelleModule, modulesDeAcces, phraseModules } from "./acces-modules.js";
import {
  PARTIES_DOSSIER,
  VUES_SANS_USAGER,
  actionDansLeDossier,
  entreesDossier,
  entreesDossierToutes,
  lectureDossier,
  ongletsPapiersAutorises,
  partieAutorisee,
  partieDeSousChemin,
} from "./dossier-usager.js";
import {
  DELAI_RETOUR_MS,
  DELAI_SANS_REPONSE_MS,
  creerAppel,
  htmlAppelPlein,
  jouerTonaliteEchec,
  libelleDuree,
} from "./appel.js";
import { memoriserRetour, transmettreRetour } from "./retours.js";
import { oublierSignalement, ouvrirSignalement, piecesJointes, titreEcranNeutre } from "./signalement-ui.js";
import { demarrerMinuteur } from "./minuteur-session.js";
import { demarrerBarreMobile, libelleCourt, rendreBarreMobile } from "./barre-mobile.js";
import { CADENCE_SYNCHRO_MS, DELAI_ENREGISTREMENT_MS, creerBrouillonsStore } from "./brouillons-store.js";
import { libelleExpiration, lireDateSurImage, MENTION_LECTURE, precisionALire } from "./lecture-carte.js";
import { demarrerAppli, destinationFermeture } from "./appli.js";
import { demarrerTestAudio, lireEtatAudio } from "./test-audio.js";
import { composeBoiteVocale } from "./boite-vocale.js";
import {
  ROUTE_TELEPHONE,
  etatTelephone,
  formaterMinuteur,
  formaterNumeroNA,
  htmlClavierTelephone,
  hrefContact,
  hrefTelephone,
  htmlContacts,
  htmlFicheContact,
  htmlFormulaireContact,
  htmlMessagerieVocale,
  htmlChoixRecuperation,
  htmlMonNumero,
  htmlPageTelephone,
  htmlRecents,
  memeNumero,
  nettoyerNumero,
  correspondT9,
  suggeresTelephone,
  segmentTelephoneValide,
} from "./telephone.js";
import { estAppliDocument, stockageDonnees } from "./stockage-poste.js";
import { arreterSonnerie, debloquerAudio, demarrerSonnerie, jouerFinAppel, jouerTouche, reglerHautParleur } from "./sons-appel.js";
import {
  CHAMPS_SAISIE,
  FORMULAIRES_COMPLETS,
  brouillonDe,
  champsDe,
  cleDeFormulaire,
  cleFormulaireComplet,
  effacerBrouillonSaisie,
  effacerTousBrouillonsSaisie,
  garderBrouillon,
  garderFormulaire,
  reprendreBrouillon,
  reprendreFormulaire,
} from "./brouillons-saisie.js";
import { coffreResteOuvert, htmlCoffreVerrouille, motFourni } from "./coffre.js";
import { brancherCanevas, remplacerApercuFichier } from "./canevas-signature.js";
import { basculerModeConsentement, htmlEcranSignature, htmlPieceSignee, htmlRecueilConsentement, htmlSelectDuree } from "./consentement-ui.js";
import {
  assurerParcours,
  declinerQuestion,
  domainesSuivis,
  envoyerQuestion,
  peutVoirParcours,
  placerStade,
  proposerStade,
  questionsEnAttente,
  questionsTraitees,
  reglerDomainesSuivis,
  reglerPartageParcours,
  repondreQuestion,
  retirerQuestion,
  stade as stadeParcours,
  stadeActuel,
} from "./parcours.js";
import {
  appliquerModele,
  basculerTypeComposer,
  montrerDetailComposer,
  htmlAttenteIntervenant,
  htmlCartes,
  htmlComposer,
  htmlDomainesSuivis,
  htmlEchelle,
  htmlFrise,
  htmlHistoriqueQuestions,
  htmlLegende,
  htmlPartage,
  htmlPrincipes,
  htmlQuestionMembre,
} from "./parcours-ui.js";
import { SANS_GESTIONNAIRE, appliquerAuxChamps, appliquerAuDocument } from "./gestionnaires.js";

const POLICE_PDF = adresseDepuisJs("../vendor/pdfjs/standard_fonts/");
let promessePdfjs = null;
// PDF.js (visionneuse) : chargé au premier document PDF seulement, en script classique.
function pdfjsPret() {
  promessePdfjs ??= chargerPdfjsClassique().then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = adresseDepuisJs("../vendor/pdfjs/pdf.worker.min.js");
    return pdfjs;
  });
  return promessePdfjs;
}

const VUES_MEMBRE = ["accueil", "messages", "papiers", "agenda", "parcours", "acces", "ressources", "support", "demarches", "actions"];
const VUES_INTERVENANT = ["tableau", "personnes", "formulaires", "support", "parcours", "ressources"];

// Données personnelles : localStorage dans l’application installée, sessionStorage dans un
// navigateur (ordinateur public possible). Voir stockage-poste.js.
const stockage = stockageDonnees();
// Vrai après la fin de session dans un navigateur : plus rien ne s’écrit (pagehide compris).
let posteOublie = false;

const ICONES = {
  plus: '<circle cx="6" cy="6" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="18" cy="6" r="1.6"/><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
  accueil: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
  courriel: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
  documents: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
  telephone: '<path d="M8 3h8v18H8z"/><path d="M11 18h2"/>',
  courrier: '<path d="M4 11.5 12 6l8 5.5"/><path d="M6 11v8h12v-8"/><path d="M6 15h12"/><path d="M18 8V4.5"/><path d="M18 4.5h3.5"/>',
  textos: '<path d="M5 6h14v9H8l-3 3z"/>',
  consentements: '<path d="m5 12 5 5L20 7"/>',
  tableau: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  personnes: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="9.5" cy="8" r="3"/>',
  actions: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="m9 14 2 2 4-4"/>',
  demarches: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="m4 6 .8.8L6.5 5M4 12l.8.8L6.5 11M4 18l.8.8L6.5 17"/>',
  agenda: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  rendezvous: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  echeance: '<path d="M6 21V4"/><path d="M6 4h11l-2 4 2 4H6"/>',
  acces: '<g transform="translate(12,12) rotate(-45) scale(0.84) translate(-12,-12)"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></g>',
  perte: '<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16h.01"/>',
  ressources: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>',
  messages: '<path d="M5 6h14v9H8l-3 3z"/>',
  papiers: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
  parcours: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5"/>',
  support: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.5 1-1.5 1.9V14"/><path d="M12 17h.01"/>',
  coffre: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  journal: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alerte: '<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16h.01"/>',
  organisme: '<path d="M5 21V4h9v17"/><path d="M14 9h5v12"/><path d="M3 21h18"/><path d="M8 8h3M8 12h3M8 16h3"/>',
  fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
  "visibilite-off": '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a12 12 0 0 1-2.6 3.4M6.4 7.6A12.6 12.6 0 0 0 2.5 12c1 2 4.5 6 9.5 6a9.6 9.6 0 0 0 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ajouter: '<path d="M12 6v12M6 12h12"/>',
  precedent: '<path d="M15 5l-7 7 7 7"/>',
  suivant: '<path d="M9 5l7 7-7 7"/>',
  monter: '<path d="M6 15l6-6 6 6"/>',
  descendre: '<path d="M6 9l6 6 6-6"/>',
  corbeille: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  "etape-faite": '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  "etape-afaire": '<circle cx="12" cy="12" r="9"/>',
};

/* NAV vient de js/modules-app.js, registre unique des menus et des cases d’administration. */

const CLASSES = { courrier: "Courrier", piece: "Pièce officielle", autre: "Autre" };
const CATEGORIES = {
  identite: "Identité",
  impots: "Impôts et revenus",
  sante: "Santé",
  logement: "Logement et aide",
  aide: "Aide financière",
  justice: "Justice",
};
const VALIDITES = { valide: "Valide", bientot: "Expire bientôt", expire: "Expiré" };
const STATUTS_RDV = { confirme: "Confirmé", "a-confirmer": "À confirmer", reporte: "Reporté" };
let filtreDemarche = { personne: "", statut: "" };
let demarcheEnEdition = "";
let demarcheARetirer = "";
let ajoutDemarcheOuvert = false;
let filtreJournalModule = "";
let rechercheUsager = "";
let ajoutUsagerOuvert = false;
// Inscription : l’usager qui vient d’être créé passe par l’étape « Personne de confiance ».
let inscriptionConfiance = "";
// Zone Compte du dossier : sous-formulaire ouvert (« confiance » ou « pause »).
let compteUi = { personne: "", ouvert: "" };
let recueilUi = { personne: "", ouvert: false };
// Délais d’inactivité, par organisme (démo : dans ce navigateur).
const CLE_REGLAGES_CYCLE = "unira-demo-cycle-vie";
let reglagesCycle = {};
let signatureSurPlace = null;
let perteAConfirmer = null;
let filtreBillet = "tous";
let filtreDocument = "tous";
let agenda = { mois: "", jour: "", evenement: "", personne: "", mode: "liste", fenetre: null };
let ficheAOuvrir = "";
let dossierPrecedent = "";
let apercuCal = etatCalendrierInitial();
let courrielUi = { dossier: "reception", recherche: "", composition: null, gestion: null };
let texteUi = { contactId: "" };
let contactAConfirmer = "";
let appelUi = null;
let appelMinuterie = 0;
let appelHorloge = 0;
let retraitEquipe = null;
let numeroCompose = "";
let plusParAppuiLong = false;
let minuterieZero = 0;
let minuterieEffacer = 0;
let intervalleEffacer = 0;
let ignorerClicApresEffacerLong = false;
let focusDiffere = "";
// Le coffre-fort redemande le mot de passe à chaque entrée, des deux côtés ; rien n’est gardé hors de la mémoire.
// coffreOuvert vaut "", "membre" ou "intervenant" : le côté qui l’a ouvert.
let coffreOuvert = "";
// Numérisation par téléphone : l’état de la capture, puis `pret` quand elle sert de fichier au dépôt.
// `pour` lie la numérisation à un seul dépôt : « membre », ou « intervenant:<usager> ». Une numérisation
// faite pour un usager n’apparaît jamais dans le dossier d’un autre.
const SCAN_VIDE = () => ({ ouvert: false, etape: 0, jeton: null, recto: "", verso: "", qualite: {}, pret: false, pour: "", vous: false, cle: "", adresse: "", relaisId: "", relaisPour: "", relais: [], relaisEtat: "", reprendre: "", expirationLue: "" });
let identiteUi = SCAN_VIDE();
let pdfEtat = { doc: null, page: 1, zoom: 1.15, url: "" };
let canevasSignature = null;
let apercuFichierUrl = "";
const MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS_FR = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
function nomOrganismeCourrier() {
  return scenario.organisme?.nom || "";
}

function articleOrganismeCourrier() {
  return scenario.organisme?.article;
}

function aLOrganismeCourrier(options = {}) {
  return aLOrganisme(nomOrganismeCourrier(), { article: articleOrganismeCourrier(), ...options });
}

function etatsPli() {
  return {
    numerise: "Numérisé et déposé",
    "non-ouvert": "Fermée, à remettre en main propre",
    "a-retirer": `À retirer ${aLOrganismeCourrier()}`,
    "scelle-casier": "Enveloppe rigide, au casier",
    "en-transit": "En transit",
    remis: "Remis en main propre",
  };
}
function suitePli() {
  return {
    numerise: "La copie est dans le coffre-fort.",
    "non-ouvert": "Personne ne l’ouvre. Elle se remet fermée, en main propre.",
    "scelle-casier": "Elle reste au casier, non ouverte, jusqu’à la date indiquée.",
    "en-transit": `Elle est en chemin ${aLOrganismeCourrier({ preposition: "vers" })}.`,
  };
}
const ETAPES_PERTE = [
  "Signalement reçu",
  "Ligne suspendue et dépôt verrouillé sur l’appareil perdu",
  "Appareil de remplacement préparé, avec le même numéro",
  "Remis en main propre",
];

let scenario = null;
let reglagesDemo = reglagesDemoParDefaut();

function aujourdHuiSources() {
  return jourIso();
}

function prefsSourcesActuelles() {
  return assurerPrefsSources(localStorage, aujourdHuiSources());
}

function mentionsSourcesActuelles() {
  return mentionsSourcesVisibles(prefsSourcesActuelles(), aujourdHuiSources());
}

function synchroniserReglageSources() {
  const prefs = prefsSourcesActuelles();
  const jour = aujourdHuiSources();
  // Ces réglages servent aux tests : ils n’apparaissent que dans l’adresse ?dev=1.
  const dev = new URLSearchParams(location.search).get("dev") === "1";
  const zone = document.getElementById("sources-reglage-demo");
  if (zone) zone.innerHTML = dev ? htmlReglageSources("sources-demo", prefs, jour) : "";
}
let personnes = [];
let garderFocusSelecteur = false;
let focusOngletClavier = false;
let attestationGenre = "domiciliation";
let specimenOuvert = null;
// Copie remise préparée pour le document ouvert : { url, nom } ; vidée à chaque ouverture.
let copieRemise = null;
let rafraichirApresApercu = false;
let dernierEchap = 0;
let sortieEnCours = false;
let toastTimer = 0;

function icone(nom) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" overflow="visible" aria-hidden="true">${ICONES[nom]}</svg>`;
}

function nomComplet(personne) {
  return `${personne.prenom} ${personne.nom}`;
}

function nomIntervenant() {
  return `${scenario.intervenant.prenom} ${scenario.intervenant.nom}`;
}

function intervenantCourant() {
  const nom = nomIntervenant();
  const membre = intervenantsDemo().find((item) => item.nom === nom && item.organisme === scenario.organisme.nom);
  return membre
    ? { id: membre.id, nom: membre.nom, organisme: membre.organisme, role: membre.role }
    : { id: scenario.intervenant.id, nom, organisme: scenario.organisme.nom, role: scenario.intervenant.role || "" };
}

// Moteur d’autorisation : l’intervenant courant ne lit que les modules que la personne lui a accordés.
function autorise(personne, module) {
  if (!moduleActif(module, reglagesDemo)) return false;
  return moduleOuvert(personne, module, intervenantCourant(), scenario?.aujourdhui || "");
}

function membreDemo() {
  return trouverPersonne(personnes, scenario.membreDemo);
}

function normaliserRoute(role, vue, reste) {
  if (vue === "notes") return { vue: role === "intervenant" ? "tableau" : "accueil", sous: null, id: null };
  if (vue === "rendezvous") return { vue: "agenda", sous: null, id: null };
  if (role === "membre") {
    if (vue === "courriel") return { vue: "messages", sous: "courriel", id: reste[0] || null };
    if (vue === "telephone") {
      const vocal = (reste[0] === "boite-vocale" || reste[0] === "messagerie") ? (reste[1] || null) : null;
      return { vue: "messages", sous: "telephone", id: segmentTelephoneValide(reste[0]), vocal, suite: reste.slice(1) };
    }
    if (vue === "textos") return { vue: "messages", sous: "textos", id: null };
    if (vue === "documents") return { vue: "papiers", sous: "documents", id: null };
    if (vue === "courrier") return { vue: "papiers", sous: "courrier", id: null };
    if (vue === "consentements") return { vue: "acces", sous: "consentements", id: null };
    if (vue === "messages") {
      const sous = ["courriel", "telephone", "textos"].includes(reste[0]) ? reste[0] : "courriel";
      const id = sous === "courriel" || sous === "textos" ? reste[1] || null
        : sous === "telephone" ? segmentTelephoneValide(reste[1]) : null;
      const vocal = sous === "telephone" && (reste[1] === "boite-vocale" || reste[1] === "messagerie")
        ? (reste[2] || null)
        : null;
      const suite = sous === "telephone" ? reste.slice(2) : [];
      return { vue, sous, id, vocal, suite };
    }
    if (vue === "papiers") {
      // Le courrier d’abord : c’est lui qui attend la personne au comptoir.
      const sous = ["documents", "courrier", "formulaires"].includes(reste[0]) ? reste[0] : "courrier";
      return { vue, sous, id: null };
    }
    if (vue === "acces" && reste[0] === "signer") return { vue, sous: "signer", id: reste[1] || null };
    if (vue === "acces" && reste[0] === "renouveler") return { vue, sous: "renouveler", id: reste[1] || null };
    if (vue === "acces" && reste[0] === "journal") return { vue, sous: "journal", id: reste[1] || null };
    if (vue === "parcours") return { vue, sous: reste[0] === "echelle" ? "echelle" : null, id: null };
    if (vue === "support") return { vue, sous: reste[0] || null, id: null };
    return { vue, sous: null, id: reste[0] || null };
  }
  // Intervenant, tiers, organisme : plus de vue qui mélange des usagers. Les anciennes adresses
  // d’un module (agenda, accès, courrier…) ramènent au choix de l’usager.
  if (VUES_SANS_USAGER.includes(vue) && vue !== "parcours") return { vue: "tableau", sous: null, id: null, redirige: true };
  if (vue === "personnes") {
    const id = reste[0] || null;
    if (id === "demarches") return { vue: "tableau", sous: null, id: null, redirige: true };
    if (!id) return { vue: "tableau", sous: null, id: null, redirige: true };
    if (reste[1] === "avis" && reste[2]) return { vue, sous: "avis", id, avis: reste[2] };
    const sous = PARTIES_DOSSIER.some((partie) => partie[3] && partie[3] === reste[1]) ? reste[1] : null;
    return { vue, sous, id, suite: sous === "papiers" ? (reste[2] || null) : null };
  }
  if (vue === "parcours") return { vue, sous: "echelle", id: null };
  if (vue === "support") return { vue, sous: reste[0] || null, id: null };
  return { vue, sous: null, id: reste[0] || null };
}

function lireRoute() {
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  // Ancienne adresse « pres » : on garde le lien et on le renvoie vers Ressources.
  const ancienne = morceaux.findIndex((morceau, i) => morceau === "pres" && (i === 1 || i === 3));
  if (ancienne > 0) {
    morceaux[ancienne] = "ressources";
    history.replaceState(null, "", `#/${morceaux.join("/")}`);
  }
  const role = morceaux[0] === "intervenant" ? "intervenant" : "membre";
  const vueBrute = morceaux[1] || (role === "membre" ? "accueil" : "tableau");
  return { role, ...normaliserRoute(role, vueBrute, morceaux.slice(2)) };
}

function routeValide(route) {
  if (route.role === "membre") return VUES_MEMBRE.includes(route.vue);
  return VUES_INTERVENANT.includes(route.vue);
}

function vueCorrespondante(roleCible, route) {
  if (route.vue === "parcours" && route.sous === "echelle") return "parcours/echelle";
  if (route.vue === "parcours" && roleCible === "intervenant") return "tableau";
  if (route.vue === "personnes" && roleCible === "membre") {
    if (route.sous === "parcours") return "parcours";
    if (["agenda", "acces", "ressources"].includes(route.sous)) return route.sous;
    if (route.sous === "papiers") return `papiers/${route.suite === "courrier" ? "courrier" : "documents"}`;
    return "accueil";
  }
  if (route.vue === "formulaires") return "papiers/formulaires";
  if (route.vue === "papiers" && route.sous === "formulaires" && roleCible === "intervenant") return "formulaires";
  if (roleCible === "intervenant" && !["support", "formulaires", "ressources"].includes(route.vue)) return "tableau";
  if (route.vue === "agenda" || route.vue === "acces" || route.vue === "ressources") return route.vue;
  if (route.vue === "support") {
    if (roleCible === "membre") {
      const visible = route.sous && billetVisiblePour(personnes, route.sous, "membre", scenario.membreDemo);
      return visible ? `support/${route.sous}` : "support";
    }
    if (route.sous && route.sous !== "perte") return `support/${route.sous}`;
    return "support";
  }
  if (route.vue === "papiers") return `papiers/${route.sous || "courrier"}`;
  if (route.vue === "messages") {
    if (route.sous === "courriel") return "courriel";
    return roleCible === "intervenant" ? "tableau" : "messages/courriel";
  }
  if (roleCible === "intervenant") return "tableau";
  return "accueil";
}

function ongletSegment(id, texte, href, symbole) {
  return { id, texte, href, icone: symbole ? icone(symbole) : "" };
}

function libelleClasse(classe) {
  return CLASSES[classe] || "Autre";
}

function journalDocument(document) {
  const lignes = Array.isArray(document.consultations) ? document.consultations : [];
  const copies = Array.isArray(document.copies) ? document.copies : [];
  const vus = lignes.length
    ? `<details class="journal-bloc"><summary class="journal-titre">Qui l’a vu (${lignes.length})</summary><ul class="journal">${lignes.map((entree) => `<li>${echapper(entree.qui)} l’a vu ${echapper(formaterAvecArticle(entree.date, entree.heure))}.</li>`).join("")}</ul></details>`
    : "";
  // Où circulent les copies : à qui, pour quoi, quand.
  const remises = copies.length
    ? `<details class="journal-bloc"><summary class="journal-titre">Copies remises (${copies.length})</summary><ul class="journal">${copies.map((copie) => `<li>Copie remise à ${echapper(copie.destinataire)}${copie.usage ? ` (${echapper(copie.usage)})` : ""} ${echapper(formaterAvecArticle(copie.date, copie.heure))}${copie.par ? `, par ${echapper(copie.par)}` : ""}.</li>`).join("")}</ul></details>`
    : "";
  const original = document.originalVu?.par ? `<p class="meta">Original vu par ${echapper(document.originalVu.par)} ${echapper(formaterAvecArticle(document.originalVu.date))}.</p>` : "";
  return `${original}${vus}${remises}`;
}

function phraseQui(acces) {
  if (acces.contact && acces.organisme) return `${acces.contact} · ${acces.organisme}`;
  return acces.contact || acces.organisme || "Une équipe";
}

function phrasePour(acces, personne) {
  if (aideGeneraliseeActive(personne) && acces.equipeSoins && acces.statut === "actif") {
    return "Courrier, papiers, agenda et démarches";
  }
  if (acces.complet) {
    const precision = String(acces.precision || "").trim();
    return precision ? `Accès complet — ${precision}` : "Accès complet";
  }
  return String(acces.portee || "Pour vous aider")
    .replace(/\.$/, "")
    .replace("Documents choisis un à un et suivi administratif", "Les documents que vous choisissez")
    .replace("Documents que la personne choisit, un à un, et le suivi administratif", "Les documents que vous choisissez");
}

function boutonsAcces(acces, personneId, role) {
  const base = `data-personne="${echapper(personneId)}" data-acces-id="${echapper(acces.id)}"`;
  if (acces.statut === "a-signer") {
    if (role === "membre") {
      return `<a class="btn primary acces-bouton" href="#/membre/acces/signer/${echapper(acces.id)}">Lire et signer</a><button type="button" class="btn acces-bouton" data-acces-action="refuser" ${base}>Refuser</button>`;
    }
    return `<button type="button" class="btn acces-bouton" data-acces-action="annuler" ${base}>Annuler le formulaire</button>`;
  }
  if (role === "membre") {
    if (acces.statut === "actif") {
      return `<button type="button" class="btn acces-bouton" data-acces-action="retirer" ${base}>Retirer cet accès</button>`;
    }
    if (acces.statut === "en-attente") {
      return `<button type="button" class="btn primary acces-bouton" data-acces-action="autoriser" ${base}>Accepter</button><button type="button" class="btn acces-bouton" data-acces-action="refuser" ${base}>Refuser</button>`;
    }
    if (etatEcheance(acces, scenario.aujourdhui) === "expire") return "";
    return `<button type="button" class="btn acces-bouton" data-acces-action="reactiver" ${base}>Redonner l’accès</button>`;
  }
  if (acces.statut === "actif" && (acces.equipeSoins || acces.elements || acces.consentement)) {
    return `<button type="button" class="btn acces-bouton" data-acces-action="retirer-equipe" ${base}>Me retirer cet accès</button>`;
  }
  if (acces.statut === "en-attente") {
    return `<button type="button" class="btn acces-bouton" data-acces-action="annuler" ${base}>Annuler la demande</button>`;
  }
  if (etatEcheance(acces, scenario.aujourdhui) === "expire") {
    return `<button type="button" class="btn btn-discret acces-bouton" data-relancer-acces="${echapper(acces.id)}" data-personne="${echapper(personneId)}">Demander l’accès</button>`;
  }
  if (acces.statut === "inactif") {
    return `<button type="button" class="btn btn-discret acces-bouton" data-acces-action="demander" ${base}>Demander l’accès</button>`;
  }
  return "";
}

function htmlTraceAcces(acces) {
  const trace = traceConsentement(acces);
  if (!trace) return "";
  const note = trace.note ? `<div><dt>Note</dt><dd>${echapper(trace.note)}</dd></div>` : "";
  const mode = acces.consentement?.mode;
  const titre = mode === "document"
    ? "Document de consentement déposé."
    : mode === "signature-sur-place"
      ? "Consentement signé en personne, sur l’écran de l’intervenant."
      : mode === "signature"
        ? "Consentement signé dans l’espace de la personne."
      : "Un consentement a déjà été donné.";
  return `<p class="meta">${titre}</p>
    <dl class="demande-faits trace-consentement">
      <div><dt>Lieu</dt><dd>${echapper(trace.lieu)}</dd></div>
      <div><dt>Date</dt><dd>${echapper(formaterMoment(trace.date))}</dd></div>
      <div><dt>Heure</dt><dd>${echapper(formaterHeure(trace.heure))}</dd></div>
      ${note}
    </dl>`;
}

function pieceAcces(acces, personne) {
  if (!acces?.documentId || depotVerrouille(personne)) return "";
  const document = (personne.documents || []).find((item) => item.id === acces.documentId);
  return htmlPieceSignee(acces, document, personne.id);
}

function carteAcces(acces, personne, role) {
  if (role === "membre") return htmlCarteAccesMembre(acces, personne, { icone, piece: pieceAcces(acces, personne), aujourdhui: scenario.aujourdhui });
  return htmlCarteAccesIntervenant(acces, { icone, actions: boutonsAcces(acces, personne.id, role), aujourdhui: scenario.aujourdhui });
}

function apercuDemandesQuebec(personne) {
  const demandes = classerAcces(personne).attente;
  if (!demandes.length) return "";
  const lignes = demandes.map((acces) => `<li><a class="nom-lien" href="#/membre/acces">${echapper(phraseQui(acces))}</a>${acces.duree ? ` <span class="pill pill-cours">${echapper(acces.duree)}</span>` : ""}<p>${echapper(phraseModules(modulesDeAcces(acces)))}</p></li>`).join("");
  return `<section class="section acces-apercu" aria-label="Demandes d’accès"><h2>Demandes d’accès</h2><ul>${lignes}</ul></section>`;
}

function blocAideGenerale(personne) {
  if (aideGeneraliseeActive(personne)) {
    return `<section class="panel aide-generale" id="aide-generale">
      <h2>Aide généralisée</h2>
      <p><span class="pill pill-repondue">Accès complet activé</span></p>
    </section>`;
  }
  return `<section class="panel aide-generale" id="aide-generale">
    <h2>Aide généralisée</h2>
    <div class="actions"><button type="button" class="btn primary" data-aide-generale>Donner un accès complet pour m’aider</button></div>
  </section>`;
}

function barreRetrait() {
  return `<div class="acces-outils"><button type="button" class="btn btn-retrait" data-ouvrir-retrait>Retirer les accès</button></div>`;
}

function sectionAcces(titre, cartes, vide, compact = false) {
  return `<section class="section acces-section${compact ? " acces-compact" : ""}"><h2>${titre}</h2><div class="pile acces-liste cartes-maconnerie">${cartes || `<p class="empty-state">${vide}</p>`}</div></section>`;
}

function resumeAccesMembre(personne) {
  const comptes = classerAcces(personne);
  const actifs = comptes.actifs.length;
  const attente = comptes.attente.length;
  const phraseActifs = `${actifs} accès actif${actifs > 1 ? "s" : ""}`;
  const phraseAttente = `${attente} demande${attente > 1 ? "s" : ""} en attente`;
  return `<section class="acces-resume"><p><strong>${phraseActifs}</strong> · ${phraseAttente}</p><a class="btn primary" href="#/membre/acces">Gérer mes accès</a></section>`;
}

const PARTENAIRES = [
  ["Aide à l’habitation du Fleuve", "Habitation"],
  ["Clinique communautaire du Littoral", "Santé communautaire"],
];

function formulaireLier(personne) {
  const actifs = new Set(classerAcces(personne).actifs.map((acces) => acces.organisme));
  const options = PARTENAIRES.filter(([nom]) => !actifs.has(nom)).map(([nom]) => `<option value="${echapper(nom)}">${echapper(nom)}</option>`).join("");
  return `<form class="panel" data-action="lier-organisme" novalidate ${SANS_GESTIONNAIRE}>
    <h2>Lier un organisme</h2>
    <p class="meta">Par exemple un organisme d’habitation ou de santé communautaire à Québec. L’accès s’active tout de suite et se retire quand vous voulez.</p>
    <div class="field"><label for="lier-organisme">Organisme partenaire</label><select id="lier-organisme" name="organisme" ${SANS_GESTIONNAIRE}><option value="">Choisir un organisme</option>${options}</select></div>
    <div class="field"><label for="lier-autre">Autre organisme</label><input id="lier-autre" name="autre" maxlength="120" ${SANS_GESTIONNAIRE}></div>
    <div class="actions"><button class="btn primary" type="submit">Lier cet organisme</button></div>
  </form>`;
}

function formulaireQuitter(personne) {
  const organismes = [...new Set(classerAcces(personne).actifs.map((acces) => acces.organisme))];
  if (!organismes.length) return "";
  const options = organismes.map((nom) => `<option value="${echapper(nom)}">${echapper(nom)}</option>`).join("");
  return `<form class="panel" data-action="quitter-organisme" novalidate ${SANS_GESTIONNAIRE}>
    <h2>Quitter un organisme</h2>
    <div class="field"><label for="quitter-organisme">Organisme</label><select id="quitter-organisme" name="organisme" ${SANS_GESTIONNAIRE}>${options}</select></div>
    <div class="actions"><button class="btn" type="submit">Quitter cet organisme</button></div>
  </form>`;
}

function optionsCanauxPreferences() {
  return OPTIONS_FICHE.canaux.map(([id, nom]) => (id === "comptoir" ? [id, `En personne ${aLOrganismeCourrier()}`] : [id, nom]));
}

const QUESTIONS_PREFERENCES = (fiche) => [
  { id: "langue", question: "Dans quelle langue préfères-tu qu’on te parle ?", mode: "unique", options: OPTIONS_FICHE.langue, valeur: fiche.langue,
    autre: { nom: "langueAutre", etiquette: "Quelle langue ?", valeur: fiche.langueAutre } },
  { id: "moments", question: "Quand est-ce le plus facile de te joindre ?", mode: "multiple", options: OPTIONS_FICHE.moments, valeur: fiche.moments },
  { id: "canaux", question: "Comment préfères-tu qu’on te joigne ?", mode: "multiple", options: optionsCanauxPreferences(), valeur: fiche.canaux },
  { id: "accessibilite", question: "Qu’est-ce qui peut être difficile pour toi ?", mode: "multiple", options: OPTIONS_FICHE.accessibilite, valeur: fiche.accessibilite,
    autre: { nom: "accessibiliteAutre", etiquette: "Quoi d’autre ?", valeur: fiche.accessibiliteAutre } },
  { id: "demarches", question: "Quelles démarches as-tu déjà commencées ?", mode: "multiple", options: OPTIONS_FICHE.demarches, valeur: fiche.demarches,
    autre: { nom: "demarchesAutre", etiquette: "Quelle démarche ?", valeur: fiche.demarchesAutre } },
  { id: "partagee", question: "Veux-tu partager ces réponses avec ton équipe ?", mode: "unique", valeur: fiche.partagee ? "oui" : "non",
    options: [["oui", "Oui, je les partage"], ["non", "Non, je les garde pour moi"]] },
];

function libellesFiche(options, choisis, autre) {
  const noms = choisis.map((id) => (id === "autre" && autre ? `Autre : ${autre}` : options.find(([cle]) => cle === id)?.[1] || id));
  return noms.length ? noms.join(", ") : "Pas précisé";
}

function panneauPreferences(personne) {
  const fiche = ficheNormalisee(personne.ficheVolontaire);
  const langue = fiche.langue === "autre" && fiche.langueAutre ? `Autre : ${fiche.langueAutre}` : OPTIONS_FICHE.langue.find(([id]) => id === fiche.langue)?.[1] || "Pas précisé";
  const lignes = [
    ["Langue", langue],
    ["Quand te joindre", libellesFiche(OPTIONS_FICHE.moments, fiche.moments)],
    ["Comment te joindre", libellesFiche(optionsCanauxPreferences(), fiche.canaux)],
    ["Ce qui peut être difficile", libellesFiche(OPTIONS_FICHE.accessibilite, fiche.accessibilite, fiche.accessibiliteAutre)],
    ["Démarches commencées", libellesFiche(OPTIONS_FICHE.demarches, fiche.demarches, fiche.demarchesAutre)],
    ["Partagé avec mon équipe", fiche.partagee ? "Oui" : "Non"],
  ].map(([nom, valeur]) => `<div><dt>${echapper(nom)}</dt><dd>${echapper(valeur)}</dd></div>`).join("");
  const feuille = htmlFeuille({
    id: "preferences", titre: "Mes préférences", ouvrir: "Modifier mes préférences", assistant: true, action: "fiche-volontaire",
    valider: "Enregistrer", classe: "btn primary btn-feuille",
    corps: htmlQuestions("preferences", QUESTIONS_PREFERENCES(fiche)),
  });
  return `<section class="panel panneau-preferences" id="comment-me-joindre"><h2>Mes préférences</h2><dl class="ressource-faits">${lignes}</dl><div class="actions">${feuille}</div></section>`;
}

function htmlTraceConsentement(personne) {
  const journal = Array.isArray(personne?.accesEquipe?.journal) ? personne.accesEquipe.journal : [];
  if (!journal.length) return "";
  const lignes = journal.map((entree) => `<li>${echapper(entree.action)} <span class="meta">${echapper(formaterMoment(entree.date, entree.heure))}</span></li>`).join("");
  return `<section class="section" id="trace-consentement"><h2>Trace des choix</h2><ul class="journal">${lignes}</ul></section>`;
}

function vueSignatureMembre(personne, accesId) {
  const acces = listeAcces(personne).find((item) => item.id === accesId && item.statut === "a-signer");
  if (!acces) {
    return `<p class="notice">Aucun formulaire à signer.</p><p class="fil"><a href="#/membre/acces">Retour aux accès</a></p>`;
  }
  return htmlEcranSignature({ acces, personneNom: nomComplet(personne), titreDansEntete: true, renouvellement: Boolean(acces.renouvelle) });
}

// Lien du rappel : l’usager choisit la durée (un an au plus), puis signe à nouveau. Seulement avant l’échéance.
function vueRenouvellementMembre(personne, accesId) {
  const acces = listeAcces(personne).find((item) => item.id === accesId);
  const retour = `<p class="fil"><a href="#/membre/acces">Retour aux accès</a></p>`;
  if (!acces || acces.statut !== "actif" || acces.renouvelePar) {
    return `<p class="notice">Aucun accès à renouveler.</p>${retour}`;
  }
  if (etatEcheance(acces, scenario.aujourdhui) === "expire") return `<div class="pile">${carteAcces(acces, personne, "membre")}</div>${retour}`;
  return `${retour}<form class="panel renouvellement-acces" id="form-renouvellement" data-action="renouveler-acces" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="acces" value="${echapper(acces.id)}">
    ${htmlCarteAccesIntervenant(acces, { icone, aujourdhui: scenario.aujourdhui })}
    <div class="field field-duree">${htmlSelectDuree({ id: "renouvellement-duree", durees: DUREES_ACCES, defaut: "365" })}</div>
    <div class="actions"><button class="btn primary" type="submit">Lire et signer</button></div>
  </form>`;
}

// Tout ce que l’équipe attend de la personne : accès à décider, questions et propositions de stade.
// Le compteur du menu et le rappel de l’accueil comptent la même chose.
function vueActionsMembre(personne) {
  assurerParcours(personne);
  const comptes = classerAcces(personne);
  const cartes = [
    ...(comptes.aSigner || []).map((acces) => carteAcces(acces, personne, "membre")),
    ...comptes.attente.map((acces) => carteAcces(acces, personne, "membre")),
  ].join("") + htmlDemandes(personne, "", icone) + questionsEnAttente(personne).map((question) => htmlQuestionMembre(question, personne)).join("");
  if (!cartes) return `<p class="empty-state">C’est tout pour aujourd’hui !</p>`;
  return `<section class="section actions-section" id="a-decider" aria-label="Actions à prendre"><div class="pile acces-liste cartes-maconnerie">${cartes}</div></section>`;
}

/** Qui touche à mon courrier : des réglages d’accès, donc dans Accès (pas dans Courrier et documents). */
function blocReglesCourrier(personne) {
  if (!moduleActif("courrier", reglagesDemo)) return "";
  const ouvre = personne.consentements.ouvrirCourrier;
  const protection = personne.domiciliation?.protection ? " checked" : "";
  return `<section class="section" aria-labelledby="courrier-regles-titre">
      <h2 id="courrier-regles-titre">Qui touche à mon courrier</h2>
      <div class="panel courrier-regles">
        <label class="ligne-choix choix-ouvrir"><input type="checkbox" data-ouvrir-courrier${ouvre ? " checked" : ""}> <span><strong>Ouvrir et numériser mes lettres</strong></span></label>
        <label class="ligne-choix choix-protection"><input type="checkbox" data-protection${protection}> <span><strong>Mode protection</strong></span></label>
        <details class="replie courrier-procuration"><summary>Quelqu’un d’autre peut récupérer mon courrier</summary><div class="replie-corps">${blocProcuration(personne)}</div></details>
      </div>
    </section>`;
}

function vueAccesMembre(personne) {
  const route = lireRoute();
  if (route.sous === "signer") return vueSignatureMembre(personne, route.id);
  if (route.sous === "renouveler") return vueRenouvellementMembre(personne, route.id);
  if (route.sous === "journal") return vueJournalMembre(personne, route.id ? decodeURIComponent(route.id) : "");
  const comptes = classerAcces(personne);
  const repartition = repartirExpires(personne);
  const actifs = [...comptes.actifs.map((acces) => carteAcces(acces, personne, "membre")), ...repartition.expires.map((e) => htmlCartePassee(e.acces, "", e.modules.length ? e.modules : null))].join("");
  // Le Journal se range sur la ligne du titre : pas de rangée vide au-dessus.
  const quiVoit = `<section class="section acces-section" id="qui-voit-quoi-resume"><div class="acces-titre"><h2>Qui voit quoi</h2><a class="btn lien-journal" href="#/membre/acces/journal">${icone("journal")}<span>Journal</span></a></div><div class="pile acces-liste cartes-maconnerie">${actifs || `<p class="empty-state">Aucun accès en cours.</p>`}</div>${actifs ? barreRetrait() : ""}</section>`;
  const passes = comptes.inactifs.map((acces) => carteAcces(acces, personne, "membre")).join("");
  const principal = quiVoit;
  // Qui voit le parcours : un réglage de visibilité, donc ici, dans Accès (pas dans Mon parcours).
  return pageDuo("acces-page", principal, `${blocAideGenerale(personne)}
    ${panneauPreferences(personne)}
    ${htmlPartage(personne)}
    ${blocReglesCourrier(personne)}
    <details class="panel replie plus-reglages"${route.sous === "consentements" ? " open" : ""}>
      <summary>Plus de réglages</summary>
      <div class="replie-corps">
        <section class="section"><h2>Tes choix</h2>${vueConsentements(personne)}</section>
        ${panneauAttestationResidence()}
        ${passes ? sectionAcces("Accès passés", passes, "") : ""}
        ${htmlHistoriqueAcces(repartition.historique)}
        ${formulaireQuitter(personne)}
        ${htmlTraceConsentement(personne)}
      </div>
    </details>`);
}

function vueJournalMembre(personne, intervenant) {
  return htmlJournal(personne, { icone, intervenant, module: filtreJournalModule });
}

function pastilleAccesEquipe(personne) {
  const etat = etatAccesEquipe(personne);
  if (etat === "active") return `<p><span class="pill pill-repondue">Accès équipe d’accompagnement activé</span></p>`;
  if (etat === "en-attente") return `<p><span class="pill pill-recue">Demande en attente</span></p>`;
  return `<p><span class="pill pill-cours">Accès équipe d’accompagnement fermé</span></p>`;
}

// Carte d’un accès expiré côté intervenant : seuls les modules qui ne sont plus couverts sont montrés ;
// « Demander l’accès » n’apparaît que s’il reste un module à demander (ni actif, ni déjà demandé).
function carteExpiree(acces, personne, repartition) {
  const entree = repartition.expires.find((e) => e.acces === acces);
  const modules = entree ? entree.modules : null;
  let actions = boutonsAcces(acces, personne.id, "intervenant");
  if (entree && !entree.aDemander.length) actions = "";
  else if (entree && entree.couverture === "partiel") actions = actions.replace(">Demander l’accès<", `>Demander l’accès : ${echapper(entree.aDemander.map((m) => libelleModule(m)).join(", "))}<`);
  return htmlCartePassee(acces, actions, modules && modules.length ? modules : null);
}

function vueAccesIntervenant(personne) {
  const moi = intervenantCourant();
  const comptes = classerAcces(personne);
  const visibles = (liste) => liste.filter((acces) => acces.organisme === moi.organisme && (acces.equipeSoins || acces.elements || acces.consentement || acces.formulaire));
  const cartes = (liste) => visibles(liste).map((acces) => carteAcces(acces, personne, "intervenant")).join("");
  const enAttente = `${cartes(comptes.aSigner || [])}${cartes(comptes.attente)}`;
  const actifs = cartes(comptes.actifs);
  const repartition = repartirExpires(personne);
  const expires = visibles(repartition.expires.map((e) => e.acces)).map((acces) => carteExpiree(acces, personne, repartition)).join("");
  const historique = visibles(repartition.historique.map((e) => e.acces)).map((acces) => ({ acces }));
  const passes = cartes(comptes.inactifs);
  if (!enAttente && !actifs && !expires && !passes && !historique.length) {
    return `<section class="panel acces-usager"><p class="empty-state">Aucun accès pour le moment.</p></section>`;
  }
  // Colonne principale : ce qui demande une action ou est en cours. À côté (ou dessous) : le passé.
  const principal = `<section class="panel acces-usager">
      ${enAttente ? sectionAcces("En attente", enAttente, "") : ""}
      ${actifs ? sectionAcces("En cours", actifs, "") : ""}
      ${expires ? sectionAcces("Expirés", expires, "", true) : ""}
      ${!enAttente && !actifs && !expires ? `<p class="empty-state">Aucun accès en cours.</p>` : ""}
    </section>`;
  const passe = `${passes ? `<details class="replie"><summary>Accès passés</summary><div class="replie-corps"><div class="pile acces-liste cartes-maconnerie">${passes}</div></div></details>` : ""}${htmlHistoriqueAcces(historique)}`;
  return pageDuo("acces-page", principal, passe ? `<section class="panel acces-passe">${passe}</section>` : "");
}

function sessionFermee() {
  try {
    return sessionStorage.getItem("unira-session-fermee") === "1";
  } catch {
    return false;
  }
}

function etapesPerte(perte) {
  const etape = perte?.etape ?? 0;
  const signale = etape >= 1;
  return `<ol class="etapes">${ETAPES_PERTE.map((libelle, index) => {
    const texte = `<span><strong>${index + 1}.</strong> ${echapper(libelle)}</span>`;
    if (!signale) return `<li>${texte}</li>`;
    const fait = etape >= index + 1;
    const pastille = fait
      ? `<span class="pill pill-repondue">Fait</span>`
      : `<span class="pill pill-recue">À faire</span>`;
    return `<li data-fait="${fait ? "oui" : "non"}">${texte}${pastille}</li>`;
  }).join("")}</ol>`;
}

function avisVerrou(personne) {
  if (!depotVerrouille(personne)) return "";
  return `<p class="notice">Le dépôt est verrouillé sur l’appareil perdu depuis ${echapper(formaterAvecArticle(personne.perte.date, personne.perte.heure))}. Le numéro reste le même.</p>`;
}

function carteAdresse(personne) {
  // Le code Unira est le numéro d’appartement ; tirets insécables pour ne pas couper « U-1042 ».
  return [nomComplet(personne), ...lignesAdresse(personne)].map((ligne) => htmlLigneAdresse(ligne)).join("<br>");
}

function prochainRendezVous(personne) {
  return (personne.rendezvous || [])
    .filter((rdv) => rdv.date >= scenario.aujourdhui)
    .sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`))[0];
}

function nombreADecider(personne) {
  const comptes = classerAcces(personne);
  return comptes.attente.length + (comptes.aSigner?.length || 0) + demandesEnAttente(personne, "").length + questionsEnAttente(personne).length;
}

/** Ce qui attend la personne dans « Courrier et documents » : enveloppes à retirer, pièces à renouveler. */
function aVoirPapiers(personne) {
  const enveloppes = moduleActif("courrier", reglagesDemo) ? enveloppesARetirer(personne).length : 0;
  const pieces = moduleActif("documents", reglagesDemo)
    ? (personne?.documents || []).filter((document) => document.validite === "bientot" || document.validite === "expire").length
    : 0;
  const parties = [];
  if (enveloppes) parties.push(phraseEnveloppes(enveloppes));
  if (pieces) parties.push(pieces === 1 ? "1 pièce à renouveler" : `${pieces} pièces à renouveler`);
  return { total: enveloppes + pieces, enveloppes, pieces, etiquette: parties.join(", ") };
}

function banniereADecider(personne) {
  const total = nombreADecider(personne);
  if (!total) return "";
  return `<section class="panel a-decider" aria-labelledby="a-decider-titre">
    <h2 id="a-decider-titre">${total === 1 ? "1 action à prendre" : `${total} actions à prendre`}</h2>
    <div class="actions"><a class="btn primary" href="#/membre/actions">Voir et décider</a></div>
  </section>`;
}

function vueAccueil(personne) {
  const banniere = banniereADecider(personne);
  // Colonne de droite : les actions à prendre, l’aide, puis le numéro et le courriel
  // (sous les cartes d’action sur un téléphone).
  const aide = moduleActif("support", reglagesDemo) ? `<section class="panel accueil-aide" aria-labelledby="accueil-aide-titre">
      <h2 id="accueil-aide-titre">Besoin d’aide&nbsp;?</h2>
      <a class="btn primary btn-aide" href="#/membre/support/nouvelle">${icone("support")}<span>Poser une question</span></a>
    </section>` : "";
  const faits = `<div class="faits accueil-largeur">
      <article class="panel fait"><p class="etiquette">Ton numéro Unira</p><p class="fait-valeur">${echapper(personne.numero)}</p></article>
      <article class="panel fait fait-courriel"><p class="etiquette">Ton courriel Unira</p><p class="fait-valeur">${formaterAdresse(personne.courriel)}</p></article>
    </div>`;
  // Suggestions à vérifier (rendez-vous repérés) : une carte qui mène à l’agenda (« Ajouter » et « Ignorer » y
  // sont). À droite, à côté du numéro et du courriel, sur grand écran ; au-dessus du calendrier, sinon.
  const agenda = moduleActif("agenda", reglagesDemo);
  const suggestions = agenda ? htmlSuggestionsApercu(personne, "colonne") : "";
  const suggestionsHaut = agenda ? htmlSuggestionsApercu(personne, "calendrier") : "";
  const secondaire = `<div class="accueil-col accueil-col-secondaire">${banniere}${aide}${faits}${suggestions}</div>`;
  const calendrier = moduleActif("agenda", reglagesDemo)
    ? htmlCalendrierApercu({
        evenements: evenementsAgenda(personne),
        aujourdhui: scenario.aujourdhui,
        etat: apercuCal,
        organisme: scenario.organisme,
      })
    : "";
  return `<div class="accueil-grille">
    <div class="accueil-calendrier">${suggestionsHaut}${calendrier}</div>
    ${secondaire}
    ${avisVerrou(personne)}
  </div>`;
}

function vueCourrielMembre(personne, id) {
  const nouveau = id === "nouveau";
  const identifiant = nouveau ? null : id;
  const quota = envoisDuJour(personne, scenario.aujourdhui, domainesAccompagnement(scenario));
  // Un dossier supprimé (ou d’une autre visite) ramène à la boîte de réception.
  if (estDossierPerso(courrielUi.dossier) && !(personne.dossiersCourriel || []).some((item) => item.id === idDossierPerso(courrielUi.dossier))) {
    courrielUi.dossier = "reception";
    courrielUi.gestion = null;
  }
  if (identifiant && !courrielUi.composition) {
    const trouve = personne.courriels.find((courriel) => courriel.id === identifiant);
    if (trouve && courrielNonLu(trouve)) {
      const marque = marquerCourrielLu(personnes, personne.id, identifiant);
      if (marque.change) sauvegarder();
    }
  }
  const composition = nouveau ? { mode: "nouveau" } : courrielUi.composition;
  return htmlCourriel(personne, {
    dossier: courrielUi.dossier,
    recherche: courrielUi.recherche,
    id: identifiant,
    composition,
    quota,
    plafond: QUOTA_ENVOIS,
    plafondFerme: PLAFOND_ENVOIS,
    gestion: courrielUi.gestion,
    mobile: telephoneMateriel(),
    aujourdhui: scenario.aujourdhui,
  });
}

function badgeValidite(document) {
  const cle = document.validite || "valide";
  const classe = cle === "expire" ? "pill pill-expire" : cle === "bientot" ? "pill pill-recue" : "pill pill-repondue";
  return `<span class="${classe}">${echapper(VALIDITES[cle] || "Valide")}</span>`;
}

function libelleVignette(document) {
  return {
    ramq: "Assurance maladie",
    saaq: "Permis de conduire",
    naissance: "État civil",
    federal: "Revenu Canada",
    revenu: "Revenu Québec",
    convocation: "Santé Québec",
    logement: "Logement",
  }[document.specimen] || document.nom;
}

// La vignette est une image : la carte n’a qu’une action pour ouvrir (« Voir » ou « Ouvrir »).
function vignetteDocument(personne, document) {
  const categorie = document.categorie || "identite";
  return `<span class="vignette vignette-${echapper(categorie)}" aria-hidden="true">
    <span class="vignette-cadre">${renduSpecimen(document, personne)}</span>
  </span>`;
}

function controlePartage(personne, document) {
  if (document.consentementAcces) return `<p class="meta">Joint à un accès. Le retrait se fait dans Accès, en tout temps.</p>`;
  if (lireRoute().role !== "membre") return htmlBadgesPartage(personne, document);
  return htmlControlesPartage(personne, document, "document");
}

function renouvellementPrepare(personne, document) {
  return (personne.demarches || []).some((demarche) => demarche.marque === `renouvellement:${document.id}`);
}

function boutonRenouvellement(personne, document) {
  if (document.validite !== "bientot" && document.validite !== "expire") return "";
  if (renouvellementPrepare(personne, document)) return `<p class="meta">Renouvellement déjà préparé.</p>`;
  return `<button type="button" class="btn" data-renouveler="${echapper(document.id)}">Préparer le renouvellement</button>`;
}

function boutonDocumentLocal(personne, document) {
  const image = String(document.mime || "").startsWith("image/");
  const attribut = image ? "data-image-document" : "data-pdf-document";
  return `<button type="button" class="btn" ${attribut}="${echapper(document.id)}" data-personne="${echapper(personne.id)}" data-pdf-titre="${echapper(document.nom)}">Ouvrir</button>`;
}

function boutonTelechargerDocument(personne, document) {
  if (!document.contenuLocal) return "";
  return `<p><button type="button" class="btn btn-discret" data-telecharger-document="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Télécharger</button></p>`;
}

// Une seule phrase d’état : on ne répète pas « Échéance », « Expire bientôt » et la date.
function etatDocument(document) {
  if (document.expirationPrecision === "mois" && document.expiration) {
    const mois = moisAvecChiffre(document.expiration.slice(0, 7));
    if (document.validite === "expire") return { classe: "pill pill-expire", texte: `${document.genre === "f" ? "Expirée" : "Expiré"} fin ${mois}` };
    if (document.validite === "bientot") return { classe: "pill pill-recue", texte: `Expire fin ${mois}` };
    return { classe: "pill pill-repondue", texte: `Valide jusqu’à la fin de ${mois}` };
  }
  const quand = document.expiration ? formaterAvecArticle(document.expiration) : "";
  if (document.validite === "expire") return { classe: "pill pill-expire", texte: quand ? `Expiré ${quand}` : "Expiré" };
  if (document.validite === "bientot") return { classe: "pill pill-recue", texte: quand ? `Expire ${quand}` : "Expire bientôt" };
  // Une date lointaine : en vert, comme une bonne nouvelle. Sans date, le texte seul.
  return quand
    ? { classe: "pill pill-repondue", texte: `Valide jusqu’${quand.startsWith("le ") ? "au " + quand.slice(3) : "à " + quand}` }
    : { classe: "", texte: "Valide" };
}

function boutonVoirDocument(personne, document) {
  if (document.contenuLocal) return boutonDocumentLocal(personne, document);
  if (document.pdf) return `<button type="button" class="btn" data-ouvrir-pdf="${echapper(document.pdf)}" data-pdf-titre="${echapper(document.nom)}">Ouvrir</button>`;
  return `<button type="button" class="btn" data-voir="${echapper(document.id)}">Voir</button>`;
}

function carteDocument(personne, document) {
  const verrouille = depotVerrouille(personne);
  const etat = etatDocument(document);
  const empreinte = document.empreinte
    ? `<p class="empreinte-ligne"><span class="meta">Empreinte SHA-256</span><span class="empreinte">${echapper(document.empreinte)}</span></p>`
    : "";
  const visuel = document.consentementAcces
    ? (document.image ? `<img class="apercu-consentement" alt="Aperçu du document déposé" src="${document.image}">` : "")
    : vignetteDocument(personne, document);
  const original = document.conservation || document.papier || "";
  const parEquipe = document.deposePar === "intervenant" ? ` · Déposé par ${echapper(scenario.organisme.nom)}` : "";
  return `<li class="doc-ligne" id="document-${echapper(document.id)}">
    ${verrouille ? "" : `<div class="doc-vignette" title="Voir le document">${visuel}</div>`}
    <div class="doc-texte">
      <h4>${echapper(document.nom)}</h4>
      <p class="meta">${echapper(document.organisme || "")}${parEquipe}</p>
      <p class="doc-etat">${etat.classe ? `<span class="${etat.classe}">${echapper(etat.texte)}</span>` : `<span>${echapper(etat.texte)}</span>`}${original ? `<span class="meta"> · ${echapper(original.replace(/\.$/, ""))}</span>` : ""}</p>
      ${controlePartage(personne, document)}
      <details class="doc-details"><summary>Historique</summary>${journalDocument(document)}${empreinte}${boutonTelechargerDocument(personne, document)}</details>
      ${htmlSourcesDocument(document, { visible: mentionsSourcesActuelles() })}
    </div>
    <div class="doc-actions">${verrouille ? `<p class="meta">Dépôt verrouillé</p>` : boutonVoirDocument(personne, document)}</div>
  </li>`;
}

function ligneARenouveler(personne, document) {
  const etat = etatDocument(document);
  const action = renouvellementPrepare(personne, document)
    ? `<p class="meta">Renouvellement préparé</p>`
    : `<button type="button" class="btn" data-renouveler="${echapper(document.id)}">Préparer le renouvellement</button>`;
  return `<li class="panel a-faire-ligne"><div><strong>${echapper(document.nom)}</strong><p class="meta">${echapper(etat.texte)}${document.delai ? ` · ${echapper(document.delai)}` : ""}</p></div>${action}</li>`;
}

// Les pièces d’identité d’abord (le plus fréquent), puis les lettres et avis, puis « Autre ».
const GROUPES_TYPES_DOCUMENT = [["piece", "Pièces d’identité"], ["courrier", "Lettres et avis"], ["autre", "Autre"]];
function optionsTypesDocument(choisi = "") {
  const option = (type) => `<option value="${echapper(type.id)}"${type.id === choisi ? " selected" : ""}>${echapper(type.libelle)}</option>`;
  return [`<option value="">Choisir dans la liste</option>`]
    .concat(GROUPES_TYPES_DOCUMENT.map(([classe, titre]) => `<optgroup label="${titre}">${TYPES_DOCUMENT.filter((type) => type.classe === classe).map(option).join("")}</optgroup>`))
    .join("");
}

/*
 * « Ajouter un document » : une étape à la fois, comme « Poser une question ».
 *   1. Quel document ?  2. Le fichier (choisir, ou scanner avec le téléphone)  3. Vérifier et déposer.
 * Le type vient d’abord : la page sait quoi demander (expiration au mois pour la RAMQ, aucune pour un
 * certificat de naissance) et le nom du fichier final suit le type. L’étape et le type survivent à un
 * nouveau rendu (la numérisation par le téléphone repeint la page pendant l’étape 2).
 */
const DEPOT_VIDE = () => ({ pour: "", adresse: "", etape: 1, type: "", precision: "" });
let depotUi = DEPOT_VIDE();
function depotCourant() {
  return depotUi.pour === cleScanCourante() && depotUi.adresse === location.hash ? depotUi : DEPOT_VIDE();
}
function scanPretPour(cle) {
  const recue = identiteUi.ouvert && identiteUi.etape === 3;
  return Boolean((identiteUi.pret || recue) && identiteUi.recto && identiteUi.pour === cle);
}
function titreDepot(typeId, precision) {
  const type = TYPES_DOCUMENT.find((item) => item.id === typeId);
  if (!type) return "";
  return type.id === "autre" ? String(precision || "").trim().slice(0, 120) : type.libelle;
}
/** Le récapitulatif de l’étape 3 : quel document, et le nom qu’aura le fichier. */
function remplirRecapDepot(form) {
  const recap = form.querySelector("[data-depot-recap]");
  if (!recap) return;
  const titre = titreDepot(form.querySelector("[name=type]")?.value, form.querySelector("[name=precision]")?.value);
  const fichier = form.querySelector("input[type=file]")?.files?.[0];
  const nom = nomDocumentDepose(titre, momentCycle().date, fichier ? fichier.name : "");
  recap.querySelector("[data-recap-titre]").textContent = titre;
  recap.querySelector("[data-recap-fichier]").textContent = nom;
  recap.querySelector("[data-recap-source]").textContent = fichier ? "Fichier choisi sur cet appareil" : identiteUi.verso ? "Numérisé avec le téléphone : recto et verso" : "Numérisé avec le téléphone";
}
/*
 * Étape 3 : la date d’expiration lue sur l’image, dans ce navigateur (js/lecture-carte.js : seule la
 * date, jamais les numéros ni le nom). Photo prise dans l’application, image choisie sur l’ordinateur,
 * ou photo du téléphone dont la date n’a pas été lue là-bas. Proposée dans le champ, jamais imposée :
 * une date déjà tapée n’est pas remplacée.
 */
let lectureDepot = 0;
function lancerLectureDepot(form) {
  const zone = form.querySelector("[data-lecture-depot]");
  const champ = form.querySelector("[data-expiration-document] input");
  const precision = precisionALire(TYPES_DOCUMENT.find((type) => type.id === form.querySelector("[name=type]")?.value));
  if (!zone || !champ || champ.value || precision === "aucune") return;
  const vous = form.dataset.action === "document-intervenant";
  const fichier = form.querySelector("input[type=file]")?.files?.[0];
  const cle = vous ? `intervenant:${String(new FormData(form).get("personne") || "")}` : "membre";
  if (fichier && !/^image\//.test(fichier.type)) return;
  if (!fichier && !scanPretPour(cle)) return;
  const tour = ++lectureDepot;
  zone.hidden = false;
  zone.textContent = "Lecture de la date d’expiration…";
  // Une URL data: : Tesseract la décode sans la télécharger (connect-src 'self' refuse blob: et data:).
  (fichier ? lireImage(fichier) : Promise.resolve(identiteUi.recto)).then((image) => lireDateSurImage(image, precision, chargerTesseractClassique)).then((date) => {
    if (tour !== lectureDepot || !zone.isConnected) return;
    if (date && !champ.value) {
      champ.value = date;
      champ.dispatchEvent(new Event("input", { bubbles: true }));
      zone.innerHTML = `Date lue sur l’image : <strong>${echapper(libelleExpiration(date))}</strong>. ${vous ? "Vérifiez-la avant de déposer." : "Vérifie-la avant de déposer."} <span class="mention-lecture">${echapper(MENTION_LECTURE)}</span>`;
    } else if (!date) {
      zone.textContent = vous ? "Date d’expiration non lue : écrivez-la si vous la connaissez." : "Date d’expiration non lue : écris-la si tu la connais.";
    } else zone.hidden = true;
  });
}

function montrerEtapeDepot(form, etape) {
  const n = Math.max(1, Math.min(3, etape));
  depotUi = { ...depotUi, pour: cleScanCourante(), adresse: location.hash, etape: n };
  for (const li of form.querySelectorAll("[data-etape-depot]")) li.hidden = Number(li.dataset.etapeDepot) !== n;
  form.querySelector("[data-depot-retour]").hidden = n === 1;
  form.querySelector("[data-depot-suivant]").hidden = n === 3;
  form.querySelector("button[type=submit]").hidden = n !== 3;
  form.querySelector("[data-etape-numero]").textContent = String(n);
  if (n === 2) {
    const titre = titreDepot(form.querySelector("[name=type]")?.value, form.querySelector("[name=precision]")?.value);
    const entete = form.querySelector('[data-etape-depot="2"] .etape-titre');
    if (entete) entete.textContent = titre ? `Ajouter : ${titre}` : "Ajouter le fichier";
  }
  if (n === 3) {
    remplirRecapDepot(form);
    lancerLectureDepot(form);
  }
  const erreur = form.querySelector(".field-error");
  if (erreur) erreur.hidden = true;
  form.querySelector(`[data-etape-depot="${n}"] .etape-titre`)?.focus();
}
function changerEtapeDepot(form, sens) {
  const vous = form.dataset.action === "document-intervenant";
  const courante = Number(form.querySelector("[data-etape-depot]:not([hidden])")?.dataset.etapeDepot || 1);
  if (sens > 0 && courante === 1) {
    const type = form.querySelector("[name=type]").value;
    const precision = form.querySelector("[name=precision]").value.trim();
    if (!type) {
      montrerErreur(form, vous ? "Choisissez le type de document." : "Choisis le type de document.", "[name=type]");
      return;
    }
    if (type === "autre" && !precision) {
      montrerErreur(form, vous ? "Précisez ce que c’est." : "Précise ce que c’est.", "[name=precision]");
      return;
    }
    depotUi = { ...depotUi, type, precision };
  }
  if (sens > 0 && courante === 2) {
    const fichier = form.querySelector("input[type=file]")?.files?.[0];
    const cle = vous ? `intervenant:${String(new FormData(form).get("personne") || "")}` : "membre";
    if (!fichier && !scanPretPour(cle)) {
      montrerErreur(form, vous ? "Choisissez un fichier, ou scannez le document avec votre téléphone." : "Choisis un fichier, ou scanne le document avec ton téléphone.", "input[type=file]");
      return;
    }
  }
  montrerEtapeDepot(form, courante + sens);
}

/** Écran tactile (téléphone, tablette) : on prend la photo sur place plutôt que par un code QR. */
function surTelephone() {
  return Boolean(window.matchMedia?.("(pointer: coarse)").matches);
}

/** À quel dépôt appartient une numérisation commencée ici. */
function cleScanCourante() {
  return lireRoute().role === "membre" ? "membre" : `intervenant:${usagerActif()?.id || ""}`;
}

function champFichier(id, { scan = false } = {}) {
  // Deux façons d’ajouter, en haut : un fichier de cet appareil, ou une numérisation par le téléphone.
  const mien = scan && identiteUi.pour === cleScanCourante();
  const pret = mien && identiteUi.pret && identiteUi.recto;
  const libelleScan = surTelephone() ? "Prendre une photo" : "Scanner avec mon téléphone";
  const boutonScan = scan && !(mien && identiteUi.ouvert)
    ? `<button type="button" class="btn" data-ouvrir-identite>${pret ? "Numériser de nouveau" : libelleScan}</button>`
    : "";
  const nom = pret
    ? `Numérisation reçue : ${identiteUi.verso ? "recto et verso" : "une page"}`
    : "Aucun fichier choisi";
  const apercu = pret
    ? `<div class="identite-apercus depot-scan-apercu"><img src="${identiteUi.recto}" alt="Numérisation, recto">${identiteUi.verso ? `<img src="${identiteUi.verso}" alt="Numérisation, verso">` : ""}</div>`
    : "";
  const capture = mien ? htmlIdentite(identiteUi, Date.now()) : "";
  return `<div class="field">
    <span id="etiquette-${id}">Fichier</span>
    <div class="choix-fichier">
      <label class="btn choix-fichier-bouton">Choisir un fichier<input id="${id}" name="fichier" type="file" class="choix-fichier-input" aria-labelledby="etiquette-${id}"></label>
      ${boutonScan}
      <span data-nom-fichier>${nom}</span>
    </div>
    ${apercu}${capture}
  </div>`;
}

function formulaireDepot(role) {
  const membre = role === "membre";
  const action = membre ? "document" : "document-intervenant";
  const typeId = membre ? "type-document" : "type-document-intervenant";
  const precisionId = membre ? "precision-document" : "precision-document-intervenant";
  const erreurId = membre ? "erreur-document" : "erreur-document-intervenant";
  const fichierId = membre ? "fichier-membre" : "fichier-intervenant";
  const choixPersonne = membre
    ? ""
    : `<input type="hidden" name="personne" value="${echapper(usagerActif()?.id || "")}">`;
  const d = depotCourant();
  const scanPret = scanPretPour(cleScanCourante());
  // Un fichier choisi ne survit pas à un nouveau rendu : sans numérisation reçue, l’étape 3 revient à 2.
  const e = d.etape === 3 && !scanPret ? 2 : d.etape;
  const titre = titreDepot(d.type, d.precision);
  const tu = (toi, vous) => (membre ? toi : vous);
  const etape = (n, titreEtape, corps) => `<li data-etape-depot="${n}"${e === n ? "" : " hidden"}><div class="etape-corps"><h3 class="etape-titre" tabindex="-1">${titreEtape}</h3>${corps}</div></li>`;
  return `<form class="panel depot-etapes" id="depot-document" data-action="${action}" data-depot-etapes novalidate ${SANS_GESTIONNAIRE}>
      <h2>${membre ? "Déposer un document" : "Déposer dans sa banque de documents"}</h2>
      <p class="meta assistant-progression" aria-live="polite">Étape <span data-etape-numero>${e}</span> sur 3</p>
      ${choixPersonne}
      <ol class="etapes-question">
        ${etape(1, "Quel document ?", `<div class="field"><label for="${typeId}">Type de document</label><select id="${typeId}" name="type" data-type-document ${SANS_GESTIONNAIRE}>${optionsTypesDocument(d.type)}</select></div>
        <div class="field" data-precision${d.type === "autre" ? "" : " hidden"}>
          <label for="${precisionId}">Quel est ce document ?</label>
          <input id="${precisionId}" name="precision" maxlength="120" value="${echapper(d.precision)}" placeholder="Carte d’autobus, lettre d’employeur, jugement…" ${SANS_GESTIONNAIRE}>
        </div>`)}
        ${etape(2, titre ? `Ajouter : ${echapper(titre)}` : "Ajouter le fichier", `<p class="meta">${tu("Choisis un fichier sur cet appareil, ou scanne le document avec ton téléphone.", "Choisissez un fichier sur cet appareil, ou scannez le document avec votre téléphone.")}</p>${champFichier(fichierId, { scan: true })}`)}
        ${etape(3, "Vérifier et déposer", `<dl class="depot-recap" data-depot-recap><dt>Document</dt><dd data-recap-titre>${echapper(titre)}</dd><dt>Ajouté</dt><dd data-recap-source>${scanPret ? (identiteUi.verso ? "Numérisé avec le téléphone : recto et verso" : "Numérisé avec le téléphone") : ""}</dd><dt>Nom du fichier</dt><dd data-recap-fichier>${scanPret ? echapper(nomNumerisation(titre, momentCycle().date)) : ""}</dd></dl>
        <div data-expiration-document data-id="expiration-${fichierId}">${champExpiration(`expiration-${fichierId}`, d.type, scanPret ? identiteUi.expirationLue : "")}</div>
        ${scanPret && identiteUi.expirationLue ? `<p class="meta lecture-carte">${tu("Date lue sur la photo par ton téléphone. Vérifie-la avant de déposer.", "Date lue sur la photo par votre téléphone. Vérifiez-la avant de déposer.")} <span class="mention-lecture">${MENTION_LECTURE}</span></p>` : ""}
        <p class="meta lecture-carte" data-lecture-depot aria-live="polite" hidden></p>`)}
      </ol>
      <span class="field-error" id="${erreurId}" hidden></span>
      <div class="actions"><button type="button" class="btn" data-depot-retour${e === 1 ? " hidden" : ""}>Retour</button><button type="button" class="btn primary" data-depot-suivant${e === 3 ? " hidden" : ""}>Continuer</button><button class="btn primary" type="submit"${e === 3 ? "" : " hidden"}>Déposer le document</button></div>
    </form>`;
}

/** Le champ d’expiration suit le type : mois et année (RAMQ), rien (certificat de naissance) ou date. */
function champExpiration(id, typeId, valeur = "") {
  const precision = TYPES_DOCUMENT.find((type) => type.id === typeId)?.expiration || "jour";
  if (precision === "aucune") return "";
  const valide = precision === "mois" ? /^\d{4}-\d{2}$/.test(valeur) : /^\d{4}-\d{2}-\d{2}$/.test(valeur);
  return htmlChampDate({
    id,
    nom: "expiration",
    valeur: valide ? valeur : "",
    libelle: precision === "mois" ? "Expiration (mois et année)" : "Date d’expiration",
    facultatif: true,
    aujourdhui: momentCycle().date,
    precision,
  });
}

function vueDocumentsMembre(personne) {
  const documents = personne.documents || [];
  const aRenouveler = documents.filter((document) => document.validite === "bientot" || document.validite === "expire");
  const demandes = htmlDemandes(personne, "document", icone);
  const aFaire = demandes || aRenouveler.length
    ? `<section class="section" aria-labelledby="coffre-afaire-titre"><h2 id="coffre-afaire-titre">À faire</h2>
        ${demandes}
        ${aRenouveler.length ? `<ul class="liste-a-faire">${aRenouveler.map((document) => ligneARenouveler(personne, document)).join("")}</ul>` : ""}
      </section>`
    : "";
  const groupes = Object.entries(CATEGORIES).map(([cle, titre]) => {
    const liste = documents.filter((document) => (document.categorie || "identite") === cle);
    if (!liste.length) return "";
    return `<section class="doc-groupe" aria-labelledby="doc-groupe-${cle}"><h3 id="doc-groupe-${cle}">${echapper(titre)} <span class="meta">${liste.length}</span></h3><ul class="liste-docs">${liste.map((document) => carteDocument(personne, document)).join("")}</ul></section>`;
  }).join("");
  // Colonne principale : ce qui est à faire, puis les documents. À côté (ou dessous) : les outils.
  const principal = `${avisVerrou(personne)}
    ${aFaire}
    <section class="section" aria-labelledby="coffre-docs-titre">
      <div class="coffre-entete"><h2 id="coffre-docs-titre">Mes documents <span class="meta">${documents.length}</span></h2></div>
      ${groupes || `<p class="empty-state">Pas encore de document.</p>`}
    </section>`;
  // Un seul point d’entrée : « Ajouter un document ». Le partage d’un dépôt se règle dans Accès, pas ici.
  const identiteOuverte = (identiteUi.pour === "membre" && (identiteUi.ouvert || identiteUi.pret)) || depotCourant().etape > 1;
  const secondaire = `<details class="panel replie" id="depot-replie"${identiteOuverte ? " open" : ""}><summary><span class="ajout-titre"><svg class="icone-ajout" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Ajouter un document ou une pièce d’identité</span></summary><div class="replie-corps">${formulaireDepot("membre")}</div></details>`;
  // Une colonne (téléphone) : « Ajouter un document » passe en haut, au lieu de finir sous toute la liste.
  return pageDuo("coffre-page duo-dessus", principal, secondaire);
}

function quandAppel(date) {
  return libelleJourRelatif(date, scenario.aujourdhui) || formaterDateCourte(date);
}

function contactDuNumero(numero) {
  return contactsPourRole(membreDemo(), "membre").find((contact) => memeNumero(contact.numero, numero)) || null;
}

// Petit écran : composants Material Web (onglets, liste à plat, bouton Clavier). Sans eux, la page garde sa mise en page de bureau.
// Vue téléphone : écran étroit, ou écran bas (téléphone en paysage).
const MEDIA_PETIT_ECRAN = "(max-width: 47.99rem), (max-height: 31.99rem)";
function telephoneMateriel() {
  return window.matchMedia(MEDIA_PETIT_ECRAN).matches && Boolean(customElements.get("md-primary-tab"));
}
let promesseMateriel = null;
function chargerMateriel(surDemande = false) {
  if (!surDemande && !window.matchMedia(MEDIA_PETIT_ECRAN).matches) return Promise.resolve(false);
  promesseMateriel ??= chargerMaterialWebClassique();
  return promesseMateriel;
}

function vueTelephone(personne, segment, vocalOuvert = "", suite = []) {
  const etatCourant = etatTelephone(segment, suite);
  if (!(etatCourant.contactMode === "fiche" && etatCourant.contactId === contactAConfirmer)) contactAConfirmer = "";
  const suspendu = depotVerrouille(personne);
  const mobile = telephoneMateriel();
  const contacts = contactsPourRole(personne, "membre");
  const nonLus = (personne.vocaux || []).filter((vocal) => vocal.lu === false).length;
  const etat = etatTelephone(segment, suite);
  const contact = etat.contactId ? contacts.find((item) => item.id === etat.contactId) || null : null;
  return htmlPageTelephone({
    segment,
    suite,
    numero: personne.numero,
    suspendu,
    nonLus,
    mobile,
    recents: etat.onglet === "recents" && !etat.contactMode ? htmlRecents(personne.appelsRecents, { libelleJour: quandAppel, mobile }) : "",
    contacts: etat.onglet === "contacts" && (!etat.contactMode || !mobile) ? htmlContacts(contacts, { mobile, actif: etat.contactId }) : "",
    messagerie: etat.onglet === "messagerie" ? htmlMessagerieVocale(personne.vocaux, { formaterMoment: (date, heure) => formaterMoment(date, heure), mobile, vocalOuvert }) : "",
    monNumero: etat.numero ? htmlMonNumero({ numero: personne.numero, suspendu, recuperation: panneauRecuperation(personne, "membre") }) : "",
    fiche: etat.contactMode === "fiche" ? htmlFicheContact(contact, { mobile, confirmerSuppression: Boolean(contact && contactAConfirmer === contact.id) }) : "",
    formulaire: etat.contactMode === "nouveau" || etat.contactMode === "modifier"
      ? htmlFormulaireContact(etat.contactMode === "modifier" ? contact : null, { mobile })
      : "",
    clavier: htmlClavierTelephone({
      numero: numeroCompose,
      suspendu,
      mobile,
      suggeres: mobile ? suggeresTelephone({
        contacts,
        recents: personne.appelsRecents || [],
        intervenants: intervenantsActifs(personne, scenario.aujourdhui),
      }) : [],
    }),
  });
}

function phraseEnveloppes(nombre) {
  if (nombre === 0) return "Aucune enveloppe à retirer";
  if (nombre === 1) return "1 enveloppe à retirer";
  return `${nombre} enveloppes à retirer`;
}

function ligneTextoPli(pli, role) {
  if (!pli.texto) return "";
  if (pli.texto.envoye) return `Texto d’arrivée envoyé ${formaterAvecArticle(pli.texto.date, pli.texto.heure)}.`;
  if (role === "intervenant") return "Texto d’arrivée en attente de l’accord de la personne.";
  return "Texto d’arrivée en attente de votre accord pour les textos.";
}

function phrasePliIntervenant(pli) {
  if (pli.etat === "non-ouvert") return "Fermée, à remettre en main propre. Personne ne l’ouvre.";
  if (/votre|vos/.test(pli.detail || "")) return "Ouverte avec l’accord de la personne, numérisée et déposée dans ses documents.";
  const texto = ligneTextoPli(pli, "intervenant");
  const etat = etatsPli()[pli.etat] || pli.etat;
  return texto ? `${etat}. ${texto}` : `${etat}. ${pli.detail}`;
}

function panneauRecuperation(personne, role, options = {}) {
  const relais = personne.relais || { confiance: "" };
  const rec = personne.recuperation;
  const aujourdhui = momentDemo(scenario).date;
  if (role === "membre") {
    const etat = rec?.etat === "confirmee"
      ? `C’est fait. Ton accès est rétabli ${formaterAvecArticle(rec.date, rec.heure)}.`
      : rec?.voie === "intervenant" || rec?.voie === "relais"
          ? "C’est prêt. Tu peux aller voir un·e intervenant·e."
          : rec?.voie === "confiance"
            ? "C’est prêt. Tu peux aller voir ta personne de confiance."
            : "";
    const actions = htmlChoixRecuperation({ confiance: relais.confiance });
    if (options.sansTitre) return `<div id="recuperation">${etat ? `<p>${echapper(etat)}</p>` : ""}${rec?.etat === "confirmee" ? "" : actions}</div>`;
    return `<section class="section" id="recuperation"><h2>Retrouver mon accès</h2>${etat ? `<p>${echapper(etat)}</p>` : ""}${rec?.etat === "confirmee" ? "" : actions}</section>`;
  }
  let corps;
  if (!rec) {
    corps = `<p>Aucune demande pour l’instant.</p>`;
  } else if (rec.etat === "confirmee") {
    const par = rec.par?.nom ? `, par ${rec.par.nom}` : "";
    corps = `<p><span class="pill pill-repondue">Rétabli</span> ${echapper(formaterAvecArticle(rec.date, rec.heure))}${echapper(par)}.</p>`;
  } else {
    corps = `<p>Demande ${echapper(formaterAvecArticle(rec.date, rec.heure))} · identité à vérifier en personne.</p>
      <div class="actions"><button type="button" class="btn primary" data-retablir-acces="${echapper(personne.id)}">Rétablir l’accès</button></div>`;
  }
  return options.sansTitre
    ? `<section class="recuperation-corps" id="recuperation" aria-label="Récupération d’accès">${corps}</section>`
    : `<section class="section" id="recuperation"><h2>Récupération d’accès</h2>${corps}</section>`;
}

function blocProcuration(personne) {
  const procuration = personne.domiciliation?.procuration;
  if (procuration?.active) {
    return `<article class="panel"><h3>Procuration temporaire</h3><p>${echapper(procuration.nom)}, ${echapper(procuration.lien)}, peut récupérer le courrier ${echapper(formaterJusqua(procuration.jusqua).replace(/\.$/, ""))}.</p><div class="actions"><button type="button" class="btn" data-revoquer-procuration>Révoquer la procuration</button></div></article>`;
  }
  return `<form class="panel" data-action="procuration" novalidate ${SANS_GESTIONNAIRE}>
    <h3>Procuration temporaire</h3>
    <p class="meta">Une personne proche, ou une personne de votre équipe, peut récupérer le courrier jusqu’à une date que vous choisissez.</p>
    <div class="field"><label for="procuration-prenom">Prénom</label><input id="procuration-prenom" name="prenom" maxlength="50" ${SANS_GESTIONNAIRE}></div>
    <div class="field"><label for="procuration-nom">Nom</label><input id="procuration-nom" name="nomFamille" maxlength="50" ${SANS_GESTIONNAIRE}></div>
    <div class="field"><label for="procuration-lien">Lien</label><input id="procuration-lien" name="lien" maxlength="80" value="Proche" ${SANS_GESTIONNAIRE}></div>
    ${htmlChampDate({ id: "procuration-date", nom: "jusqua", libelle: "Jusqu’au", min: momentCycle().date, aujourdhui: momentCycle().date })}
    <span class="field-error" id="erreur-procuration" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Activer la procuration</button></div>
  </form>`;
}

// Ordre d’affichage : ce qui demande un geste d’abord, puis ce qui est réglé.
const ORDRE_PLI = { "a-retirer": 0, "scelle-casier": 1, "non-ouvert": 2, "en-transit": 3, numerise: 4, remis: 5 };
const PLI_ACTION = new Set(["a-retirer", "scelle-casier", "non-ouvert"]);

function lignePli(pli) {
  const action = PLI_ACTION.has(pli.etat);
  const pastille = `<span class="pill ${action ? "pill-recue" : "pill-repondue"}">${echapper(etatsPli()[pli.etat] || pli.etat)}</span>`;
  let suite = echapper(suitePli()[pli.etat] || "");
  if (pli.etat === "numerise") suite = `La copie est dans ton <a href="#/membre/papiers/documents">coffre-fort</a>.`;
  if (pli.etat === "scelle-casier" && pli.casier) {
    const jusqua = pli.limite ? `, jusqu’au ${formaterMoment(pli.limite)}` : "";
    suite = echapper(`Elle reste fermée au casier ${pli.casier}${jusqua}`.replace(/\.?$/, "."));
  }
  const texto = ligneTextoPli(pli);
  return `<li class="pli-ligne${action ? " a-faire" : ""}">
    <div class="pli-tete"><strong>${echapper(pli.description)}</strong>${pastille}</div>
    ${suite ? `<p>${suite}</p>` : ""}
    <p class="meta">Arrivée ${echapper(formaterAvecArticle(pli.date))}${texto ? ` · ${echapper(texto.replace(/\.$/, ""))}` : ""}</p>
  </li>`;
}

/** Demi-écran d’abord : la colonne principale, puis une colonne d’accompagnement qui se place à droite s’il y a la place. */
function pageDuo(classe, principal, secondaire, { largeSeulement = false } = {}) {
  if (!secondaire) return `<div class="${classe}">${principal}</div>`;
  // largeSeulement : la colonne d’appoint n’a de sens qu’à côté (un aperçu) ; plus étroit, elle se retire.
  return `<div class="page-duo ${classe}"><div class="duo-principal">${principal}</div><div class="duo-secondaire${largeSeulement ? " duo-large-seulement" : ""}">${secondaire}</div></div>`;
}

function vueCourrierMembre(personne) {
  const nombre = enveloppesARetirer(personne).length;
  const rappel = dateRappelDomiciliation(personne.domiciliation?.echeance);
  const plis = [...personne.plis]
    .sort((x, y) => (ORDRE_PLI[x.etat] ?? 9) - (ORDRE_PLI[y.etat] ?? 9) || String(y.date).localeCompare(String(x.date)))
    .map(lignePli).join("");
  const principal = `<section class="panel courrier-comptoir" aria-labelledby="courrier-comptoir-titre">
      <div>
        <p class="etiquette">${echapper(aLOrganismeCourrier({ capitale: true }))}</p>
        <h2 id="courrier-comptoir-titre" class="fait-valeur">${phraseEnveloppes(nombre)}</h2>
        <p class="meta">Du lundi au vendredi, de 9 h 00 à 16 h 00. Apporte une pièce d’identité si tu en as une.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="courrier-plis-titre">
      <h2 id="courrier-plis-titre">Mes enveloppes</h2>
      ${plis ? `<ul class="liste-plis">${plis}</ul>` : `<p class="empty-state">Pas de courrier pour l’instant.</p>`}
    </section>`;
  const secondaire = `<section class="section" aria-labelledby="courrier-adresse-titre">
      <h2 id="courrier-adresse-titre">Mon adresse postale</h2>
      <div class="panel courrier-adresse">
        <p class="adresse-bloc">${carteAdresse(personne)}</p>
        ${rappel ? `<p class="meta">À renouveler ${echapper(formaterAvecArticle(personne.domiciliation.echeance))}.</p><p class="meta">On t’envoie un rappel ${echapper(formaterAvecArticle(rappel))}.</p>` : ""}
        <div class="actions"><button type="button" class="btn" data-copier-adresse>Copier l’adresse</button></div>
      </div>
    </section>

    <section class="section" aria-labelledby="courrier-preuve-titre">
      <h2 id="courrier-preuve-titre">Prouver mon adresse</h2>
      <ul class="liste-preuves">
        <li class="panel"><div><strong>Attestation de domiciliation</strong></div><button type="button" class="btn" data-attestation>Voir</button></li>
        <li class="panel"><div><strong>Attestation de résidence</strong><p class="meta">À montrer à Services Québec ou à l’Office municipal d’habitation.</p></div><button type="button" class="btn" data-attestation-residence>Voir</button></li>
      </ul>
    </section>`;
  return pageDuo("courrier-page", principal, secondaire);
}

function vueTextos(personne) {
  if (!personne.consentements.textos) {
    return `<p class="notice">La messagerie texte est fermée.</p>`;
  }
  assurerConversations(personne);
  const route = lireRoute();
  const redige = route.id === "nouveau";
  if (route.id && !redige) {
    const marque = marquerConversationLue(personnes, personne.id, route.id);
    if (marque.change) sauvegarder();
  }
  return htmlMessagerie(personne, {
    id: redige ? null : route.id,
    mobile: telephoneMateriel(),
    nouveau: redige ? { contactId: texteUi.contactId || "" } : null,
    contacts: contactsPourRole(personne, "membre"),
  });
}

function vueConsentements(personne) {
  const c = personne.consentements;
  const cases = [
    ["numerisation", "Numériser et classer mon courrier. Une personne peut vérifier si le classement est incertain."],
    ["textos", "Recevoir des textos de rappel, 48 h et 2 h avant un rendez-vous, et quand du courrier arrive."],
    ["sauvegarde", "Sauvegarder mes contacts pour remettre le téléphone en état si je le perds."],
    ["partage", "Permettre à mon équipe d’accompagnement de voir les documents que je choisis, un à un."],
    ["statistiques", "Compter des statistiques anonymes, sans mon nom, pour le bilan du projet."],
  ];
  const boutons = cases.map(([cle, libelle]) => `<label><input type="checkbox" data-consentement="${cle}"${c[cle] ? " checked" : ""}> ${echapper(libelle)}</label>`).join("");
  return `
    <form class="panel" id="qui-voit-quoi" data-action="consentements" ${SANS_GESTIONNAIRE}>
      <div class="choix">${boutons}</div>
      <fieldset>
        <legend>Courrier papier</legend>
        <label><input type="radio" name="ouvrir" value="oui" data-ouvrir="oui"${c.ouvrirCourrier ? " checked" : ""}> Unira peut ouvrir le courrier ordinaire pour le numériser.</label>
        <label><input type="radio" name="ouvrir" value="non" data-ouvrir="non"${c.ouvrirCourrier ? "" : " checked"}> Remettre mon courrier fermé, en main propre.</label>
      </fieldset>
      <fieldset>
        <legend>Originaux papier</legend>
        <label><input type="radio" name="originaux" value="destruction-30"${c.originaux === "destruction-30" ? " checked" : ""}> Garder 30 jours sous clé, puis détruire.</label>
        <label><input type="radio" name="originaux" value="casier"${c.originaux === "casier" ? " checked" : ""}> Garder les pièces officielles au casier jusqu’à ce que je les reprenne.</label>
      </fieldset>
      <p class="meta">Les enveloppes rigides ne sont pas ouvertes. Les pièces officielles ne sont pas détruites sans t’avertir. Aucun colis volumineux n’est accepté.</p>
    </form>`;
}

function normaliserSaisie(valeur) {
  return String(valeur ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function resumeCompteAcces(personne) {
  const comptes = classerAcces(personne);
  const actifs = comptes.actifs.length;
  const attente = comptes.attente.length;
  return `${actifs} accès actif${actifs > 1 ? "s" : ""} · ${attente} en attente`;
}

function pastilleStatutUsager(personne) {
  const comptes = classerAcces(personne);
  if (comptes.actifs.length) return `<span class="pill pill-repondue">Accès actif</span>`;
  if (comptes.attente.length) return `<span class="pill pill-recue">En attente</span>`;
  return `<span class="pill pill-cours">Aucun accès</span>`;
}

function usagersFiltres() {
  const recherche = normaliserSaisie(rechercheUsager);
  return [...personnes]
    .filter((personne) => !recherche || normaliserSaisie(nomComplet(personne)).includes(recherche))
    // « À traiter » d’abord : les personnes qui ont quelque chose à faire au dossier, puis l’ordre alphabétique.
    .map((personne) => ({ personne, aTraiter: elementsAFaire(personne).length > 0 }))
    .sort((a, b) => Number(b.aTraiter) - Number(a.aTraiter) || nomComplet(a.personne).localeCompare(nomComplet(b.personne), "fr"))
    .map(({ personne }) => personne);
}

function htmlListeUsagers() {
  const liste = usagersFiltres();
  if (!liste.length) return `<p class="empty-state" id="liste-usagers">Personne ne correspond à cette recherche.</p>`;
  const cartes = liste.map((personne) => `<li><a class="carte-usager" href="#/intervenant/personnes/${echapper(personne.id)}">
      <span class="carte-usager-nom">${echapper(nomComplet(personne))}</span>
      <span class="pastilles-usager">${pastilleStatutUsager(personne)}${(personne.cycleVie?.etat || "actif") !== "actif" ? pastilleCycle(personne.cycleVie.etat) : ""}</span>
      <span class="compte-acces meta">${echapper(resumeCompteAcces(personne))}</span>
    </a></li>`).join("");
  return `<ul class="grille-usagers cartes-maconnerie" id="liste-usagers">${cartes}</ul>`;
}

function formulaireAjoutUsager() {
  if (!ajoutUsagerOuvert) return "";
  return `<form class="panel" id="ajout-usager" data-action="ajout-usager" novalidate ${SANS_GESTIONNAIRE}>
    <h2>Ajouter un usager</h2>
    <div class="grille-identite">
      <div class="field"><label for="usager-prenom">Prénom</label><input id="usager-prenom" name="prenom" maxlength="80" ${SANS_GESTIONNAIRE}></div>
      <div class="field"><label for="usager-nom">Nom</label><input id="usager-nom" name="nom" maxlength="80" ${SANS_GESTIONNAIRE}></div>
    </div>
    <span class="field-error" id="erreur-usager" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Créer l’usager</button></div>
  </form>`;
}

function vueEntreeUsagers() {
  const ouvert = ajoutUsagerOuvert ? "true" : "false";
  const controles = ajoutUsagerOuvert ? ` aria-controls="ajout-usager"` : "";
  return `<div class="entree-usagers">
    <div class="entree-barre">
      <div class="field"><label for="recherche-usager">Recherche</label><input id="recherche-usager" type="search" value="${echapper(rechercheUsager)}" placeholder="Prénom ou nom" ${SANS_GESTIONNAIRE}></div>
      <button type="button" class="btn primary" id="ouvrir-ajout-usager" aria-expanded="${ouvert}"${controles}>Ajouter un usager</button>
    </div>
    ${formulaireAjoutUsager()}
    ${htmlListeUsagers()}
  </div>`;
}

function vueTableau() {
  return vueEntreeUsagers();
}

function htmlEnteteUsager(personne) {
  return `<header class="entete-usager">
    <div class="entete-identite">
      <p class="kicker">${echapper(scenario.organisme.nom)}</p>
    </div>
    <p class="compte-acces resume-acces">${echapper(resumeCompteAcces(personne))}</p>
  </header>`;
}

/* ---------- Intervenant, tiers, organisme : tout part d’un usager ---------- */

function optionsDossier(personne) {
  return {
    aujourdhui: scenario?.aujourdhui || "",
    personnel: intervenantsDemo(),
    parcoursVisible: peutVoirParcours(personne, "intervenant", scenario.organisme.nom),
    partieActive: (id) => (["agenda", "courriel", "textos", "telephone", "papiers", "demarches", "acces", "ressources"].includes(id)
      ? moduleActif(id, reglagesDemo)
      : true),
  };
}

// L’usager actif est celui de l’adresse : #/intervenant/personnes/<id>/…
function usagerActif() {
  const route = lireRoute();
  if (route.role !== "intervenant" || route.vue !== "personnes" || !route.id) return null;
  return trouverPersonne(personnes, route.id) || null;
}

// Les vues d’un dossier ne lisent que cet usager, jamais la liste complète.
function usagersPortee() {
  const personne = usagerActif();
  return personne ? [personne] : [];
}

// Le serveur vérifie la même règle à chaque appel : l’action doit viser l’usager du dossier ouvert.
function actionPermise(personneId) {
  const route = lireRoute();
  return route.role !== "intervenant" || route.vue !== "personnes" || actionDansLeDossier(route, personneId);
}

function lienDossier(personne, sous = "") {
  return `#/intervenant/personnes/${echapper(personne.id)}${sous ? `/${sous}` : ""}`;
}

function htmlBandeauUsager(personne) {
  return `<span class="bandeau-icone" aria-hidden="true">${icone("personnes")}</span>
    <p class="bandeau-nom"><span class="sr-only">Usager : </span>${echapper(nomComplet(personne))}</p>
    <a class="btn bandeau-changer" href="#/intervenant/tableau">Changer d’usager</a>`;
}

function peindreBandeauUsager(route) {
  const bandeau = document.getElementById("bandeau-usager");
  if (!bandeau) return;
  const personne = route.role === "intervenant" && route.vue === "personnes" && route.id
    ? trouverPersonne(personnes, route.id)
    : null;
  bandeau.hidden = !personne;
  bandeau.innerHTML = personne ? htmlBandeauUsager(personne) : "";
  document.body.dataset.usager = personne ? personne.id : "";
}

function vueDossier(route) {
  const personne = trouverPersonne(personnes, route.id);
  if (!personne) return `<p class="notice">Cet usager n’est pas dans la démo.</p><p class="fil"><a href="#/intervenant/tableau">Tous les usagers</a></p>`;
  const lecture = lectureDossier(personnes, route, intervenantCourant(), optionsDossier(personne));
  if (!lecture.ok) {
    const bloquee = lecture.erreur === "ferme" ? partieDeSousChemin(route.sous === "avis" ? "" : route.sous) : null;
    if (bloquee) return vueModuleBloque(personne, bloquee[1]);
    return `<p class="notice">Accès fermé.</p><p class="fil"><a href="${lienDossier(personne)}">Retour au dossier</a></p>`;
  }
  if (route.sous === "courriel" || route.sous === "textos" || route.sous === "telephone") return vueCanalIntervenant(personne, route.sous);
  if (route.sous === "parcours") return vueParcoursIntervenant(personne);
  if (route.sous === "avis") return vueAvis(personne, route.avis);
  if (route.sous === "agenda") return vueAgendaIntervenant(personne);
  if (route.sous === "papiers") return vuePapiers("intervenant", route.suite, personne);
  if (route.sous === "demarches") return vueDemarches(personne);
  if (route.sous === "acces") return vueAccesIntervenant(personne);
  if (route.sous === "ressources") return vuePres("intervenant", personne);
  if (route.sous === "perte") return vuePerte(personne);
  return vueFiche(personne);
}

function zoneDocuments(personne) {
  if (!autorise(personne, "coffre")) return "";
  const tous = personne.documents || [];
  const visibles = tous.filter((document) => contenuDocumentVisible(personne, document, "intervenant"));
  const noms = visibles.slice(0, 4).map((document) => `<li>${echapper(document.nom)}</li>`).join("");
  const reste = visibles.length - 4;
  const suite = reste > 0 ? `<li>${reste} autre${reste > 1 ? "s" : ""}</li>` : "";
  const caches = tous.length - visibles.length;
  const mention = caches > 0 ? `<p class="meta">${caches} document${caches > 1 ? "s" : ""} non partagé${caches > 1 ? "s" : ""}.</p>` : "";
  const corps = visibles.length
    ? `<ul class="liste-claire">${noms}${suite}</ul>${mention}`
    : `<p>Aucun document partagé pour l’instant.</p>${mention}`;
  return `<section class="zone-usager" aria-labelledby="zone-documents">
    <h2 id="zone-documents">Documents partagés</h2>
    ${corps}
    <div class="actions"><a class="btn primary" href="${lienDossier(personne, "papiers/documents")}">Voir les documents</a></div>
  </section>`;
}

function rendezVousVisible(personne, rdv) {
  if (!autorise(personne, "agenda")) return false;
  return estPartageEquipe(personne, rdv) || accesCompletActif(personne);
}

function auteurIntervenant() {
  return { nom: nomIntervenant(), organisme: scenario.organisme.nom, role: "intervenant" };
}

function zoneParcours(personne) {
  const lien = `#/intervenant/personnes/${echapper(personne.id)}/parcours`;
  if (!peutVoirParcours(personne, "intervenant", scenario.organisme.nom)) {
    return `<section class="zone-usager" aria-labelledby="zone-parcours">
      <h2 id="zone-parcours">Parcours</h2>
      <p>Le parcours n’est pas partagé avec ${echapper(scenario.organisme.nom)}.</p>
      <p class="meta">C’est ${echapper(personne.prenom)} qui choisit de le partager, dans son espace.</p>
    </section>`;
  }
  const attente = questionsEnAttente(personne).length;
  const recents = domainesSuivis(personne)
    .map((d) => ({ d, actuel: stadeActuel(personne, d.id) }))
    .filter((item) => item.actuel.stade)
    .sort((a, b) => String(b.actuel.depuis).localeCompare(String(a.actuel.depuis)))
    .slice(0, 3)
    .map((item) => `<li>${echapper(item.d.nom)} : <strong>${echapper(stadeParcours(item.actuel.stade).nom)}</strong></li>`).join("");
  return `<section class="zone-usager" aria-labelledby="zone-parcours">
    <h2 id="zone-parcours">Parcours</h2>
    ${recents ? `<ul class="liste-claire">${recents}</ul>` : `<p>Aucun repère noté pour le moment.</p>`}
    <p class="meta">${attente ? `${attente} question${attente > 1 ? "s" : ""} en attente de réponse` : "Aucune question en attente"} · ${questionsTraitees(personne).length} réponse${questionsTraitees(personne).length > 1 ? "s" : ""} au dossier</p>
    <div class="actions"><a class="btn primary" href="${lien}">Voir le parcours</a></div>
  </section>`;
}

function vueParcoursMembre(personne) {
  assurerParcours(personne);
  return `<div class="parcours-page">
    <section class="section parcours-section" aria-labelledby="parcours-domaines-titre">
      <h2 id="parcours-domaines-titre">Mes domaines</h2>
      ${htmlLegende()}
      ${htmlPrincipes("#/membre/parcours/echelle")}
      ${htmlCartes(personne, { role: "membre", personneId: personne.id, prenom: personne.prenom, mentionsSources: mentionsSourcesActuelles() })}
    </section>
    <section class="section parcours-section" aria-labelledby="parcours-frise-titre">
      <h2 id="parcours-frise-titre">Ce qui a changé</h2>
      <div class="panel">${htmlFrise(personne, { role: "membre" })}</div>
    </section>
    <section class="section parcours-section" aria-labelledby="parcours-qr-titre">
      <h2 id="parcours-qr-titre">Mes réponses</h2>
      <div class="panel">${htmlHistoriqueQuestions(personne, { role: "membre" })}</div>
    </section>
    <div class="parcours-reglages">
      ${htmlDomainesSuivis(personne)}
    </div>
  </div>`;
}

function vueParcoursIntervenant(personne) {
  const retour = `<p class="fil"><a href="#/intervenant/personnes/${echapper(personne.id)}">Retour à ${echapper(nomComplet(personne))}</a></p>`;
  if (!peutVoirParcours(personne, "intervenant", scenario.organisme.nom)) {
    return `<p class="notice">${echapper(personne.prenom)} n’a pas partagé son parcours avec ${echapper(scenario.organisme.nom)}. Il faut un accès actif et son accord, donné dans son espace.</p>${retour}`;
  }
  assurerParcours(personne);
  const attente = htmlAttenteIntervenant(personne);
  return `<div class="parcours-page">
    ${retour}
    <section class="section parcours-section" aria-labelledby="parcours-domaines-titre">
      <h2 id="parcours-domaines-titre">Domaines</h2>
      ${htmlLegende("intervenant")}
      ${htmlPrincipes("#/intervenant/parcours/echelle")}
      ${htmlCartes(personne, { role: "intervenant", personneId: personne.id, prenom: personne.prenom, mentionsSources: mentionsSourcesActuelles() })}
    </section>
    <div class="zone-equipe" role="region" aria-labelledby="zone-equipe-mention">
      <p class="zone-equipe-mention" id="zone-equipe-mention">${icone("visibilite-off")}<span>L’usager ne voit pas cette page</span></p>
      <div class="parcours-duo">
        <section class="section parcours-section" aria-labelledby="parcours-questions-titre">
          <h2 id="parcours-questions-titre">Poser une question à ${echapper(personne.prenom)}</h2>
          ${htmlComposer(personne)}
          ${attente ? `<div class="panel parcours-envoyees"><h3>En attente de réponse</h3>${attente}</div>` : ""}
        </section>
        <section class="section parcours-section" aria-labelledby="parcours-qr-titre">
          <h2 id="parcours-qr-titre">Questions et réponses</h2>
          <div class="panel">${htmlHistoriqueQuestions(personne, { role: "intervenant", organisme: scenario.organisme.nom })}</div>
        </section>
      </div>
    </div>
    <section class="section parcours-section" aria-labelledby="parcours-frise-titre">
      <h2 id="parcours-frise-titre">Ce qui a changé</h2>
      <div class="panel">${htmlFrise(personne, { role: "intervenant" })}</div>
    </section>
  </div>`;
}

function zoneBillets(personne) {
  const ouverts = billetsPersonne(personne).filter((billet) => billet.statut !== "regle" && billet.pour !== "moi");
  const premier = ouverts[0];
  const detail = premier ? `<p>${echapper(titreBillet(premier, "intervenant"))}</p>` : `<p>Tout est à jour.</p>`;
  return `<section class="zone-usager" aria-labelledby="zone-billets">
    <h2 id="zone-billets">Billets de support</h2>
    <p class="nombre">${ouverts.length} billet${ouverts.length > 1 ? "s" : ""} ouvert${ouverts.length > 1 ? "s" : ""}.</p>
    ${detail}
    ${premier ? `<div class="actions"><a class="btn primary" href="#/intervenant/support/${echapper(premier.id)}">Ouvrir le billet</a></div>` : ""}
  </section>`;
}

function elementsAFaire(personne) {
  const items = [];
  const enveloppes = enveloppesARetirer(personne).length;
  if (enveloppes) {
    items.push({ texte: phraseEnveloppes(enveloppes), href: lienDossier(personne, "papiers/courrier") });
  }
  if (autorise(personne, "coffre")) {
    for (const document of (personne.documents || []).filter((item) => item.validite === "bientot" || item.validite === "expire")) {
      const etat = document.validite === "expire" ? "expirée" : "expire bientôt";
      items.push({ texte: `${document.nom} : ${etat}`, href: lienDossier(personne, "papiers/documents") });
    }
  }
  for (const billet of billetsPersonne(personne).filter((item) => item.statut !== "regle" && item.pour !== "moi")) {
    items.push({ texte: titreBillet(billet, "intervenant"), href: `#/intervenant/support/${billet.id}` });
  }
  if (peutVoirParcours(personne, "intervenant", scenario.organisme.nom)) {
    const attente = questionsEnAttente(personne).length;
    if (attente) {
      items.push({
        texte: `${attente} question${attente > 1 ? "s" : ""} en attente de réponse`,
        href: `#/intervenant/personnes/${personne.id}/parcours`,
      });
    }
  }
  if (autorise(personne, "demarches") && (personne.voirDemarches !== false || accesCompletActif(personne))) {
    for (const demarche of (personne.demarches || []).filter((item) => item.statut !== "termine")) {
      items.push({ texte: demarche.titre, href: lienDossier(personne, "demarches") });
    }
  }
  const aSigner = (classerAcces(personne).aSigner || []).filter((acces) => acces.organisme === scenario.organisme.nom);
  for (const acces of aSigner) {
    items.push({ texte: "Un formulaire de consentement attend une signature.", recueil: true });
  }
  if (personne.recuperation && personne.recuperation.etat !== "confirmee") {
    items.push({ texte: "Récupération d’accès en cours", href: "#zone-conformite" });
  }
  const etat = etatCompte(personne);
  if (etat.rappel && etat.dateDesactivation) {
    items.push({ texte: `Désactivation prévue le ${formaterDateCourte(etat.dateDesactivation)}` });
  }
  return items;
}

function zoneAFaire(personne) {
  const items = elementsAFaire(personne);
  const liste = items.length
    ? `<ul class="liste-claire liste-a-faire-dossier">${items.map((item) => {
      const texte = echapper(item.texte);
      if (item.recueil) return `<li><button type="button" class="lien-texte" data-recueil-ouvrir="${echapper(personne.id)}">${texte}</button></li>`;
      return item.href
        ? `<li><a href="${echapper(item.href)}">${texte}</a></li>`
        : `<li>${texte}</li>`;
    }).join("")}</ul>`
    : "<p>Tout est à jour.</p>";
  return `<section class="zone-usager zone-a-faire" aria-labelledby="zone-a-faire">
    <h2 id="zone-a-faire">À faire</h2>
    ${liste}
  </section>`;
}

// « Prochains rendez-vous » du dossier : même liste que l’agenda (groupes par jour ; heure, titre, lieu).
const prochainsTout = new Set();

function zoneRendezVous(personne) {
  if (!autorise(personne, "agenda")) return "";
  const prochains = evenementsAgenda(personne).filter((evenement) => {
    if (evenement.type !== "rendez-vous" || evenement.date < scenario.aujourdhui) return false;
    return rendezVousVisible(personne, personne.rendezvous?.find((rdv) => rdv.id === evenement.id));
  });
  const liste = htmlProchainsAgenda({
    evenements: prochains,
    reference: scenario.aujourdhui,
    icone,
    id: "prochains-rdv",
    tout: prochainsTout.has(personne.id),
    href: () => lienDossier(personne, "agenda"),
    vide: "Aucun rendez-vous partagé à venir.",
  }).replace(/<a class="agenda-rangee([^"]*)" id="agenda-ev-([\w-]+)-apercu"/g, (tout, classes, id) => `${tout} data-agenda-suivre="${id}"`);
  return `<section class="zone-usager zone-rendez-vous" aria-labelledby="zone-rendez-vous">
    <h2 id="zone-rendez-vous">Prochains rendez-vous</h2>
    ${liste}
    <div class="actions"><a class="btn primary" href="${lienDossier(personne, "agenda")}">Voir l’agenda</a></div>
  </section>`;
}

function ajusterProchainsDossier() {
  const liste = document.getElementById("prochains-rdv");
  if (!liste) return;
  ajusterDebordement(document, {
    carte: liste.closest(".zone-rendez-vous"),
    lignes: [...liste.querySelectorAll(".agenda-rangees > li")],
    groupes: [...liste.querySelectorAll("[data-apercu-groupe]")],
    bouton: document.getElementById("prochains-rdv-plus"),
    tout: liste.dataset.tout === "1",
    minimum: 3,
  });
}

// Relance d’un accès expiré : le formulaire « Demander un consentement », prérempli, sans nouveau parcours.
let relanceAcces = null;

function relanceDe(personne) {
  if (relanceAcces?.personneId !== personne.id) return null;
  const ancien = listeAcces(personne).find((item) => item.id === relanceAcces.accesId);
  if (!ancien || ancien.renouvelePar || etatEcheance(ancien, scenario.aujourdhui) !== "expire") {
    relanceAcces = null;
    return null;
  }
  return { accesId: ancien.id, modules: modulesDeAcces(ancien) };
}

function zoneAcces(personne) {
  const deLOrganisme = (acces) => acces.organisme === scenario.organisme.nom;
  const comptes = classerAcces(personne);
  const cartes = (liste) => liste.filter(deLOrganisme).map((acces) => carteAcces(acces, personne, "intervenant")).join("");
  const actifs = cartes(comptes.actifs);
  const attente = cartes([...(comptes.aSigner || []), ...comptes.attente]);
  const enCours = signatureSurPlace?.personneId === personne.id
    ? listeAcces(personne).find((acces) => acces.id === signatureSurPlace.accesId && acces.statut === "a-signer")
    : null;
  if (!enCours) signatureSurPlace = null;
  const maintenant = new Date();
  const formulaire = enCours
    ? htmlEcranSignature({ acces: enCours, personneNom: nomComplet(personne), personneId: personne.id, surPlace: true, renouvellement: Boolean(enCours.renouvelle) })
    : htmlRecueilConsentement({
      personneId: personne.id,
      date: dateIsoLocale(maintenant),
      heure: heureIsoLocale(maintenant),
      durees: DUREES_ACCES,
      dureeDefaut: relanceDe(personne) ? "365" : DUREE_ACCES_DEFAUT,
      motifs: CHOIX["motifs-acces"],
      organisme: scenario.organisme.nom,
      icone,
      reglages: reglagesDemo,
      renouvelle: relanceDe(personne),
    });
  const ouvert = Boolean(enCours || relanceDe(personne) || (recueilUi.personne === personne.id && recueilUi.ouvert));
  const bouton = enCours
    ? ""
    : `<button type="button" class="btn" data-recueil-ouvrir="${echapper(personne.id)}" aria-expanded="${ouvert ? "true" : "false"}" aria-controls="recueil-consentement">Demander un consentement</button>`;
  const blocActifs = actifs || `<p class="meta">Aucun accès actif.</p>`;
  const blocAttente = attente || `<p class="meta">Aucun accès en attente.</p>`;
  return `<section class="zone-usager zone-acces" aria-labelledby="${enCours && ouvert ? "ecran-signature-titre" : "zone-acces-titre"}">
    <div class="acces-dossier-tete">
      <h2 id="zone-acces-titre">Accès</h2>
      ${bouton}
    </div>
    <div class="acces-dossier-colonnes">
      <div><h3>Actifs</h3><div class="pile demandes-enregistrees">${blocActifs}</div></div>
      <div><h3>En attente</h3><div class="pile demandes-enregistrees">${blocAttente}</div></div>
    </div>
    <div class="recueil-panneau"${ouvert ? "" : " hidden"}>${formulaire}</div>
  </section>`;
}


function lignesCourriels(personne, n) {
  return (personne.courriels || [])
    .filter((courriel) => courriel.dossier !== "envoyes")
    .slice(0, n)
    .map((courriel) => `<li>${echapper(courriel.objet || "Sans objet")} <span class="meta">${echapper(courriel.auteurNom || courriel.expediteur || "")}</span></li>`)
    .join("");
}

function lignesTextos(personne, n) {
  return assurerConversations(personne)
    .slice(0, n)
    .map((conversation) => {
      const dernier = dernierMessage(conversation);
      return `<li>${echapper(conversation.nom || conversation.numero || "Contact")}${dernier?.texte ? ` <span class="meta">${echapper(String(dernier.texte).length > 80 ? `${String(dernier.texte).slice(0, 80).trimEnd()}…` : String(dernier.texte))}</span>` : ""}</li>`;
    })
    .join("");
}

function lignesVocaux(personne, n) {
  return (personne.vocaux || [])
    .slice(0, n)
    .map((vocal) => `<li>${echapper(vocal.de || vocal.numero || "Appelant")} <span class="meta">${echapper(formaterAvecArticle(vocal.date, vocal.heure))}</span></li>`)
    .join("");
}

function zoneMessages(personne) {
  const courrielOuvert = autorise(personne, "courriel");
  const textosOuverts = autorise(personne, "textos");
  const telephoneOuvert = autorise(personne, "telephone");
  if (!courrielOuvert && !textosOuverts && !telephoneOuvert) return "";
  const courriels = courrielOuvert ? lignesCourriels(personne, 3) : "";
  const textos = textosOuverts ? lignesTextos(personne, 3) : "";
  const vocaux = telephoneOuvert ? lignesVocaux(personne, 3) : "";
  return `<section class="zone-usager" aria-labelledby="zone-messages">
    <h2 id="zone-messages">Messages</h2>
    ${courrielOuvert ? `<h3>Courriel</h3>${courriels ? `<ul class="liste-claire">${courriels}</ul>` : "<p>Aucun courriel reçu.</p>"}` : ""}
    ${textosOuverts ? `<h3>Messagerie texte</h3>${textos ? `<ul class="liste-claire">${textos}</ul>` : "<p>Aucune conversation.</p>"}` : ""}
    ${telephoneOuvert ? `<h3>Téléphone</h3>${vocaux ? `<ul class="liste-claire">${vocaux}</ul>` : "<p>Aucun message vocal.</p>"}` : ""}
  </section>`;
}

// Un module du dossier, vu par l’intervenant : même module que du côté de l’usager, limité à ce qui est partagé.
function vueCanalIntervenant(personne, canal) {
  const liste = (lignes, vide) => (lignes ? `<ul class="liste-claire">${lignes}</ul>` : `<p>${vide}</p>`);
  if (canal === "textos") return `<article class="panel">${liste(lignesTextos(personne, 12), "Aucune conversation.")}</article>`;
  if (canal === "telephone") return `<article class="panel">${liste(lignesVocaux(personne, 12), "Aucun message vocal.")}</article>`;
  return `${vueCourrielIntervenant(personne)}<article class="panel">${liste(lignesCourriels(personne, 12), "Aucun courriel reçu.")}</article>`;
}

// Module non partagé : il reste dans le menu, marqué, avec le moyen de demander l’accès.
function vueModuleBloque(personne, libelle) {
  return `<article class="panel module-bloque">
    <p class="fait-valeur">Accès non accordé</p>
    <p>${echapper(personne.prenom)} n’a pas partagé « ${echapper(libelle)} » avec ${echapper(scenario.organisme.nom)}.</p>
    <div class="actions"><a class="btn primary" href="${lienDossier(personne, "acces")}">Demander l’accès</a></div>
  </article>`;
}

function journalAccesUsager(personne) {
  const lignes = [];
  for (const entree of personne?.accesEquipe?.journal || []) lignes.push({ date: entree.date, heure: entree.heure, texte: entree.action });
  for (const document of personne?.documents || []) {
    for (const vu of document.consultations || []) lignes.push({ date: vu.date, heure: vu.heure, texte: `${vu.qui} a consulté « ${document.nom} »` });
  }
  return lignes.sort((a, b) => `${b.date}T${b.heure || ""}`.localeCompare(`${a.date}T${a.heure || ""}`));
}

function zoneConformite(personne) {
  const actifs = listeAcces(personne).filter((acces) => acces.statut === "actif" && acces.organisme === scenario.organisme.nom);
  const rangees = ACCES_STANDARDS.map(([id, libelle]) => {
    const couvrants = actifs.filter((acces) => modulesDeAcces(acces).includes(id));
    const valeur = couvrants.length
      ? couvrants.map((acces) => `${acces.contact ? `${acces.contact}, ` : ""}${acces.organisme}`).join(" ; ")
      : "Non";
    return `<tr><th scope="row">${echapper(libelle)}</th><td>${echapper(valeur)}</td></tr>`;
  }).join("");
  const journal = journalAccesUsager(personne);
  const lignesJournal = journal.slice(0, 25).map((ligne) => `<li>${echapper(ligne.texte)} <span class="meta">${echapper(formaterMoment(ligne.date, ligne.heure))}</span></li>`).join("");
  const recEnCours = personne.recuperation && personne.recuperation.etat !== "confirmee";
  return `<section class="zone-usager zone-conformite" aria-labelledby="zone-conformite">
    <h2 id="zone-conformite">Conformité</h2>
    <details class="replie"><summary>Accès par module</summary><div class="replie-corps">
      <table class="table-conformite"><caption class="sr-only">Qui a accès à chaque module</caption><thead><tr><th scope="col">Module</th><th scope="col">Accès</th></tr></thead><tbody>${rangees}</tbody></table>
    </div></details>
    <details class="replie"><summary>Journal des accès (${journal.length})</summary><div class="replie-corps">
      ${lignesJournal ? `<ul class="journal">${lignesJournal}</ul>` : `<p class="meta">Aucune entrée pour le moment.</p>`}
    </div></details>
    <details class="replie"${recEnCours ? " open" : ""}><summary>Récupération d’accès${recEnCours ? " · en cours" : ""}</summary><div class="replie-corps">${panneauRecuperation(personne, "intervenant", { sansTitre: true })}</div></details>
    ${panneauCodeReinitialisation(personne)}
  </section>`;
}

function panneauCodeReinitialisation(personne) {
  const membre = membreConnecte();
  if (!membre || !peutAgirSurCompte(personne, membre.id, momentCycle().date)) return "";
  const identifiant = echapper(personne.identifiant || personne.courriel || "");
  return `<details class="replie" id="code-reinitialisation">
    <summary>Générer un code de réinitialisation</summary>
    <div class="replie-corps">
      <p class="notice" role="note">Remettez ce code en personne. Valable 24 h, une seule fois. Le mot de passe actuel cessera de fonctionner.</p>
      <div class="actions">
        <button type="button" class="btn primary" data-generer-code-reinit data-personne="${echapper(personne.id)}" data-identifiant="${identifiant}" data-prenom="${echapper(personne.prenom || "")}" data-nom="${echapper(personne.nom || "")}" data-naissance="${echapper(personne.naissance || "")}">Générer un code</button>
      </div>
      <p class="code-remis" data-code-remis hidden></p>
      <p class="erreur" data-code-reinit-erreur hidden></p>
    </div>
  </details>`;
}


async function genererCodeReinitialisation(bouton) {
  const panneau = bouton.closest("#code-reinitialisation") || bouton.closest("details");
  const affiche = panneau?.querySelector("[data-code-remis]");
  const erreur = panneau?.querySelector("[data-code-reinit-erreur]");
  if (affiche) {
    affiche.hidden = true;
    affiche.textContent = "";
  }
  if (erreur) {
    erreur.hidden = true;
    erreur.textContent = "";
  }
  bouton.disabled = true;
  try {
    const reponse = await fetch("/api/code-reinitialisation", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        identifiant: bouton.dataset.identifiant || "",
        prenom: bouton.dataset.prenom || "",
        nom: bouton.dataset.nom || "",
        naissance: bouton.dataset.naissance || "",
      }),
    });
    const corps = await reponse.json().catch(() => ({}));
    if (reponse.ok && corps.code) {
      if (affiche) {
        affiche.hidden = false;
        affiche.innerHTML = `<strong>${echapper(corps.code)}</strong>`;
      }
      bouton.hidden = true;
      return;
    }
    if (erreur) {
      erreur.hidden = false;
      erreur.textContent = reponse.status === 429
        ? "Trop de demandes. Réessayez plus tard."
        : "Le code n’a pas pu être généré.";
    }
  } catch {
    if (erreur) {
      erreur.hidden = false;
      erreur.textContent = "Le code n’a pas pu être généré.";
    }
  } finally {
    bouton.disabled = false;
  }
}

function membreConnecte() {
  const nom = nomIntervenant();
  return COLLEGUES_DEMO.find((membre) => membre.nom === nom) || null;
}

function momentCycle(date = new Date()) {
  return { date: dateIsoLocale(date), heure: heureIsoLocale(date) };
}

function lireReglagesCycle() {
  try {
    const lu = JSON.parse(stockage.getItem(CLE_REGLAGES_CYCLE) || "null");
    return lu && typeof lu.organismes === "object" ? lu.organismes : {};
  } catch {
    return {};
  }
}

function ecrireReglagesCycle() {
  try {
    stockage.setItem(CLE_REGLAGES_CYCLE, JSON.stringify({ version: 1, organismes: reglagesCycle }));
  } catch { /* le navigateur refuse le stockage */ }
}

// Évaluation du cycle de vie : au chargement, au retour sur l’onglet et toutes les heures.
let dernierJourCycle = "";
function evaluerCycle(force = false) {
  if (!personnes.length) return false;
  const moment = momentCycle();
  if (!force && moment.date === dernierJourCycle) return false;
  dernierJourCycle = moment.date;
  const faites = evaluerCycleVie(personnes, moment, reglagesCycle);
  const echeances = evaluerEcheancesAcces(personnes, moment);
  if (faites.length || echeances.length) sauvegarder();
  return faites.length > 0 || echeances.length > 0;
}

// Une connexion de l’usager compte comme activité, une fois par jour ; elle lève une pause.
function noterConnexionMembre() {
  const personne = membreDemo();
  if (!personne?.cycleVie) return;
  const moment = momentCycle();
  if (personne.cycleVie.derniereConnexion === moment.date && personne.cycleVie.etat !== "pause") return;
  if (noterConnexion(personne, moment).ok) sauvegarder();
}

// Toute action d’un membre actif de l’équipe dans un dossier remet son compteur à zéro.
function noterActionDossier(personneId) {
  const personne = trouverPersonne(personnes, personneId);
  const membre = membreConnecte();
  if (!personne || !membre || !peutAgirSurCompte(personne, membre.id, momentCycle().date)) return;
  noterActionEquipe(personne, membre.id, momentCycle());
}

function etatCompte(personne) {
  const aujourdhui = momentCycle().date;
  const cycle = personne.cycleVie || {};
  const etape = etapeCycleVie(personne, aujourdhui, reglagesCyclePour(reglagesCycle, personne));
  return {
    ...cycle,
    etat: cycle.etat || "actif",
    aujourdhui,
    derniereActivite: etape.derniereActivite,
    dateDesactivation: etape.dateDesactivation,
    dateArchivage: etape.dateArchivage,
    rappel: etape.etape === "rappel",
  };
}

function zoneCompte(personne) {
  const membre = membreConnecte();
  const aujourdhui = momentCycle().date;
  const ouvert = compteUi.personne === personne.id ? compteUi.ouvert : "";
  const coordination = personnelActifDossier(personne).filter((item) => /coordon/i.test(item.role));
  return htmlZoneCompte({
    personne,
    etat: etatCompte(personne),
    ouvert,
    peutAgir: Boolean(membre) && peutAgirSurCompte(personne, membre.id, aujourdhui),
    coordination,
  });
}

function vueAvis(personne, avisId) {
  const avis = (personne.cycleVie?.avis || []).find((item) => item.id === avisId);
  if (!avis) return `<p class="notice">Cet avis n’est pas dans la démo.</p>`;
  // Sur un téléphone, la flèche de l’en-tête ramène au dossier : le lien ne sert qu’au bureau.
  return `<div class="vue-avis">${htmlAvis(avis)}<p class="fil fil-bureau"><a href="#/intervenant/personnes/${echapper(personne.id)}">Retour à ${echapper(nomComplet(personne))}</a></p></div>`;
}

function vueEspaceUsager(personne) {
  if (inscriptionConfiance === personne.id) {
    return `<div class="espace-usager">${htmlEtapeConfiance({ personneId: personne.id })}</div>`;
  }
  const etat = personne.cycleVie?.etat || "actif";
  if (etat === "desactive" || etat === "archive") {
    return `<div class="espace-usager">
    ${htmlEnteteUsager(personne)}
    <div class="zones-usager">
      ${zoneCompte(personne)}
      ${zoneConformite(personne)}
    </div>
  </div>`;
  }
  return `<div class="espace-usager">
    ${htmlEnteteUsager(personne)}
    <div class="zones-usager">
      ${zoneCompte(personne)}
      ${zoneAFaire(personne)}
      ${zoneRendezVous(personne)}
      ${zoneAcces(personne)}
      ${zoneMessages(personne)}
      ${zoneDocuments(personne)}
      ${zoneParcours(personne)}
      ${zoneBillets(personne)}
      ${zoneConformite(personne)}
    </div>
  </div>`;
}

function resumePersonne(personne) {
  const moi = intervenantCourant();
  const modules = IDS_MODULES.filter((module) => moduleOuvert(personne, module, moi, scenario.aujourdhui));
  return modules.length ? phraseModules(modules) : "Accès fermé";
}

function resumeCoupOeil(personne) {
  if (!accesEquipeActif(personne)) return `<p class="notice">Accès fermé.</p>`;
  const prochain = prochainRendezVous(personne);
  const piece = (personne.documents || []).find((document) => document.validite === "bientot" || document.validite === "expire");
  const rdv = prochain
    ? [`${prochain.objet}, ${formaterAvecArticle(prochain.date, prochain.heure)}`, ouEvenement(prochain)].filter(Boolean).join(" · ")
    : "Aucun rendez-vous à venir";
  return `<section class="panel coup-oeil" aria-label="Résumé"><h2>En un coup d’œil</h2><ul class="coup-oeil-liste"><li>Prochain rendez-vous : ${echapper(rdv)}</li><li>${phraseEnveloppes(enveloppesARetirer(personne).length)}</li><li>Pièce qui expire bientôt : ${piece ? echapper(piece.nom) : "Aucune"}</li><li>Accès actif</li></ul></section>`;
}

function vuePersonnes() {
  const lignes = [...personnes].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr")).map((personne) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(personne.code)} · ${echapper(resumePersonne(personne))}</small></a></li>`).join("");
  return `<ul class="entity-list">${lignes}</ul>`;
}

function vueFiche(personne) {
  return vueEspaceUsager(personne);
}

function vueCourrielIntervenant(personne) {
  if (!autorise(personne, "courriel")) return `<p class="notice">Accès fermé.</p>`;
  const resume = resumeCourriel(personne);
  return `<article class="panel"><p class="fait-valeur">${resume.recus} reçu${resume.recus > 1 ? "s" : ""}, ${resume.envoyes} envoyé${resume.envoyes > 1 ? "s" : ""}</p>${resume.dernier ? `<p class="meta">Dernier ${echapper(formaterAvecArticle(resume.dernier))}</p>` : ""}</article>`;
}

function vueDocumentsIntervenant(cible) {
  const cartes = [];
  for (const personne of [cible]) {
    if (!autorise(personne, "coffre")) {
      cartes.push(`<article class="panel">${pastilleAccesEquipe(personne)}<p>Accès fermé.</p></article>`);
      continue;
    }
    if (!personne.documents.length) continue;
    const corps = personne.documents.map((document) => {
      const ouvert = contenuDocumentVisible(personne, document, "intervenant");
      if (!ouvert) {
        const attente = demandeEnAttente(personne, document.id, "equipe");
        const bouton = attente
          ? `<span class="meta">Demande envoyée</span>`
          : `<button type="button" class="btn" data-demander-acces="document" data-element-id="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Demander l’accès</button>`;
        return `<div class="texte-libre"><strong>${echapper(document.nom)}</strong> <span class="pill pill-cours">Privé</span> ${bouton}</div>`;
      }
      const pdf = document.contenuLocal
        ? boutonDocumentLocal(personne, document)
        : document.pdf
          ? `<button type="button" class="btn" data-ouvrir-pdf="${echapper(document.pdf)}" data-pdf-titre="${echapper(document.nom)}">Ouvrir</button>`
          : `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Voir le spécimen</button>`;
      return `<div class="texte-libre"><strong>${echapper(document.nom)}</strong> — ${echapper(apercuIntervenant(personne, document))} ${htmlBadgesPartage(personne, document)} ${pdf}${htmlSourcesDocument(document, { visible: mentionsSourcesActuelles() })}</div>`;
    }).join("");
    cartes.push(`<article class="panel">${pastilleAccesEquipe(personne)}${corps}</article>`);
  }
  return `${htmlNotifications(notificationsEquipe([cible]), (id) => {
    const personne = trouverPersonne(personnes, id);
    return personne ? nomComplet(personne) : "";
  })}
    ${compteModifiable(cible) ? formulaireDepot("intervenant") : `<p class="notice">Compte archivé : lecture seule. Le dépôt reprend si le compte est restauré.</p>`}
    <div class="pile">${cartes.join("") || `<p class="empty-state">Aucun document.</p>`}</div>`;
}

function avancement(demarche) {
  const total = demarche.etapes?.length || 0;
  const faits = (demarche.etapes || []).filter((etape) => etape.fait).length;
  const largeur = total ? Math.round((faits / total) * 100) : 0;
  return { faits, total, largeur };
}

function piecesLiees(personne, demarche) {
  return (demarche.documents || []).map((id) => {
    const document = personne.documents.find((item) => item.id === id);
    if (!document) return "";
    if (contenuDocumentVisible(personne, document, "intervenant")) {
      return `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Voir ${echapper(document.nom)}</button>`;
    }
    const accord = document.genre === "m" ? "reste privé" : "reste privée";
    return `<p class="meta">${echapper(document.nom)} ${accord} chez ${echapper(personne.prenom)}.</p>`;
  }).join("");
}

function selectStatuts(id, valeur, { tous = false, attributs = "" } = {}) {
  const options = (tous ? [`<option value=""${valeur === "" ? " selected" : ""}>Tous les statuts</option>`] : [])
    .concat(Object.entries(STATUTS_DEMARCHE).map(([cle, libelle]) => `<option value="${cle}"${valeur === cle ? " selected" : ""}>${echapper(libelle)}</option>`)).join("");
  return `<select id="${id}" ${attributs} ${SANS_GESTIONNAIRE}>${options}</select>`;
}

function htmlJauge(cours) {
  if (!cours.total) return "";
  return `<div class="jauge" role="meter" aria-valuemin="0" aria-valuemax="${cours.total}" aria-valuenow="${cours.faits}" aria-label="Avancement"><span style="width:${cours.largeur}%"></span></div>`;
}

function htmlResumeDemarche(demarche, cours) {
  const echeance = demarche.echeance ? `Échéance ${echapper(formaterAvecArticle(demarche.echeance))}` : "Sans échéance";
  const classe = { "a-faire": "pill-recue", "en-cours": "pill-cours", "en-attente": "pill-cours", termine: "pill-repondue" }[demarche.statut] || "pill-cours";
  const pastille = `<span class="pill ${classe}" data-statut-demarche="${echapper(demarche.statut)}">${echapper(STATUTS_DEMARCHE[demarche.statut] || demarche.statut)}</span>`;
  return `<p class="meta">${echapper(demarche.organisme)}</p><p class="demarche-etat">${pastille}<span class="meta">${echeance} · ${cours.faits} étape${cours.faits > 1 ? "s" : ""} sur ${cours.total}</span></p>`;
}

// Trace de la dernière modification (équipe ou usager) : visible sur la carte et dans le journal.
function htmlTraceDemarche(demarche, role) {
  const trace = demarche.derniereModification;
  if (!trace) return "";
  const organisme = trace.organisme ? aLOrganisme(trace.organisme) : "";
  const qui = [trace.nom, organisme].filter(Boolean).join(", ");
  const quand = formaterAvecArticle(trace.date, trace.heure);
  const lien = role === "membre"
    ? ` · <a href="#/membre/acces/journal" data-journal-module="demarches">Journal</a>`
    : "";
  return `<p class="meta demarche-trace" data-trace-demarche="${echapper(demarche.id)}"><span>Modifié par ${echapper(qui)}, ${echapper(quand)}</span><span>${echapper(trace.resume)}${lien}</span></p>`;
}

function champEcheance(id, valeur, attributs = "") {
  return htmlChampDate({ id, valeur: valeur || "", libelle: "Échéance", facultatif: true, aujourdhui: momentCycle().date, attributs: `lang="fr-CA" ${attributs}` });
}

function htmlEtapeModifiable(demarche, etape, index, total) {
  const id = echapper(etape.id);
  const did = echapper(demarche.id);
  return `<li class="demarche-etape-edition" data-etape-ligne="${id}">
    <md-checkbox id="case-${id}" aria-label="Fait : ${echapper(etape.libelle)}" data-etape="${id}" data-demarche="${did}"${etape.fait ? " checked" : ""}></md-checkbox>
    <div class="field"><label class="sr-only" for="etape-nom-${id}">Nom de l’étape</label><textarea id="etape-nom-${id}" rows="${Math.min(4, Math.max(1, Math.ceil(etape.libelle.length / 30)))}" maxlength="160" data-etape-renommer="${id}" data-demarche="${did}" ${SANS_GESTIONNAIRE}>${echapper(etape.libelle)}</textarea></div>
    <span class="etape-outils">
      <md-icon-button id="monter-${id}" aria-label="Monter l’étape" data-etape-deplacer="-1" data-etape-id="${id}" data-demarche="${did}"${index === 0 ? " disabled" : ""}>${icone("monter")}</md-icon-button>
      <md-icon-button id="descendre-${id}" aria-label="Descendre l’étape" data-etape-deplacer="1" data-etape-id="${id}" data-demarche="${did}"${index === total - 1 ? " disabled" : ""}>${icone("descendre")}</md-icon-button>
      <md-icon-button id="supprimer-${id}" aria-label="Retirer l’étape" data-etape-supprimer="${id}" data-demarche="${did}">${icone("corbeille")}</md-icon-button>
    </span>
  </li>`;
}

function htmlEtapeCochable(demarche, etape) {
  return `<li><label><md-checkbox id="case-${echapper(etape.id)}" data-etape="${echapper(etape.id)}" data-demarche="${echapper(demarche.id)}"${etape.fait ? " checked" : ""}></md-checkbox><span>${echapper(etape.libelle)}</span></label></li>`;
}

function htmlEtapeLecture(etape) {
  return `<li class="demarche-etape-lecture" data-fait="${etape.fait ? "oui" : "non"}">${icone(etape.fait ? "etape-faite" : "etape-afaire")}<span>${echapper(etape.libelle)}</span><span class="sr-only">${etape.fait ? "Fait" : "À faire"}</span></li>`;
}

function carteDemarcheIntervenant(personne, demarche) {
  const cours = avancement(demarche);
  const did = echapper(demarche.id);
  const edition = demarcheEnEdition === demarche.id;
  const etapes = demarche.etapes || [];
  if (!edition) {
    return `<article class="panel demarche-carte" data-demarche-carte="${did}">
      <h2>${echapper(demarche.titre)}</h2>
      ${htmlResumeDemarche(demarche, cours)}
      ${htmlJauge(cours)}
      ${htmlPropositionsDemarche(personne, demarche)}
      <ul class="demarche-etapes">${etapes.map((etape) => htmlEtapeCochable(demarche, etape)).join("")}</ul>
      <div class="demarche-pieces">${piecesLiees(personne, demarche)}</div>
      ${htmlTraceDemarche(demarche, "intervenant")}
      <div class="actions demarche-actions"><button type="button" class="btn" id="modifier-${did}" data-demarche-modifier="${did}">Modifier</button></div>
    </article>`;
  }
  const retrait = demarcheARetirer === demarche.id;
  const actions = retrait
    ? `<button type="button" class="btn btn-danger" id="confirmer-retrait-${did}" data-demarche-retirer-confirmer="${did}">Retirer cette démarche</button><button type="button" class="btn" data-demarche-retirer-annuler="${did}">Annuler</button>`
    : `<button type="button" class="btn primary" id="terminer-${did}" data-demarche-terminer="${did}">Terminer</button><button type="button" class="btn" data-demarche-retirer="${did}">Retirer la démarche</button>`;
  return `<article class="panel demarche-carte demarche-carte-edition" data-demarche-carte="${did}" data-edition="oui">
    <h2>${echapper(demarche.titre)}</h2>
    <p class="meta">${echapper(demarche.organisme)}</p>
    <div class="demarche-champs">
      <div class="field"><label for="demarche-statut-${did}">État</label>${selectStatuts(`demarche-statut-${did}`, demarche.statut, { attributs: `data-demarche-statut="${did}"` })}</div>
      ${champEcheance(`demarche-echeance-${did}`, demarche.echeance, `data-demarche-echeance="${did}"`)}
    </div>
    ${htmlJauge(cours)}
    <ol class="demarche-etapes edition">${etapes.map((etape, index) => htmlEtapeModifiable(demarche, etape, index, etapes.length)).join("")}</ol>
    <form class="demarche-ajout-etape" data-action="etape-ajout" data-demarche="${did}" novalidate ${SANS_GESTIONNAIRE}>
      <div class="field"><label for="etape-nouvelle-${did}">Nouvelle étape</label><input id="etape-nouvelle-${did}" name="libelle" maxlength="160" ${SANS_GESTIONNAIRE}></div>
      <button class="btn" type="submit">Ajouter l’étape</button>
      <span class="field-error" id="erreur-etape-${did}" hidden></span>
    </form>
    <div class="demarche-pieces">${piecesLiees(personne, demarche)}</div>
    ${htmlTraceDemarche(demarche, "intervenant")}
    <div class="actions demarche-actions">${actions}</div>
  </article>`;
}

function filtreStatutHtml() {
  return `<div class="field filtre-statut"><label for="filtre-statut">Statut</label>${selectStatuts("filtre-statut", filtreDemarche.statut, { tous: true })}</div>`;
}

function formulaireAjoutDemarche(cible) {
  if (!ajoutDemarcheOuvert) return "";
  return `<form class="panel demarche-ajout" id="ajout-demarche" data-action="demarche" novalidate ${SANS_GESTIONNAIRE}>
    <h2>Ajouter une démarche</h2>
    <input type="hidden" name="personne" value="${echapper(cible.id)}">
    <div class="demarche-ajout-champs">
      <div class="field"><label for="demarche-titre">Titre</label><input id="demarche-titre" name="titre" maxlength="120" ${SANS_GESTIONNAIRE}></div>
      <div class="field"><label for="demarche-organisme">Organisme</label><input id="demarche-organisme" name="organisme" maxlength="120" ${SANS_GESTIONNAIRE}></div>
      ${champEcheance("demarche-echeance", "", `name="echeance"`)}
    </div>
    <span class="field-error" id="erreur-demarche" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Ajouter</button><button type="button" class="btn" id="annuler-ajout-demarche">Annuler</button></div>
  </form>`;
}

function vueDemarches(cible) {
  const cartes = [];
  for (const personne of [cible]) {
    if (!autorise(personne, "demarches")) continue;
    if (personne.voirDemarches === false && !accesCompletActif(personne)) continue;
    for (const demarche of personne.demarches || []) {
      if (filtreDemarche.statut && demarche.statut !== filtreDemarche.statut) continue;
      cartes.push(carteDemarcheIntervenant(personne, demarche));
    }
  }
  const ouvert = ajoutDemarcheOuvert ? "true" : "false";
  return `<div class="demarches-barre">
      ${filtreStatutHtml()}
      <button type="button" class="btn primary" id="ouvrir-ajout-demarche" aria-expanded="${ouvert}"${ajoutDemarcheOuvert ? ` aria-controls="ajout-demarche"` : ""}>Ajouter une démarche</button>
    </div>
    ${formulaireAjoutDemarche(cible)}
    <div class="demarches-grille cartes-maconnerie">${cartes.join("") || `<p class="empty-state">Aucune démarche dans ce filtre.</p>`}</div>`;
}

function vueDemarchesMembre(personne) {
  const cartes = (personne.demarches || [])
    .filter((demarche) => !filtreDemarche.statut || demarche.statut === filtreDemarche.statut)
    .map((demarche) => {
      const cours = avancement(demarche);
      return `<article class="panel demarche-carte" data-demarche-carte="${echapper(demarche.id)}">
        <h2>${echapper(demarche.titre)}</h2>
        ${htmlResumeDemarche(demarche, cours)}
        ${htmlJauge(cours)}
        <ul class="demarche-etapes">${(demarche.etapes || []).map((etape) => htmlEtapeCochable(demarche, etape)).join("")}</ul>
        ${htmlTraceDemarche(demarche, "membre")}
        ${htmlDemandeRevision(demarche)}
      </article>`;
    });
  return `<div class="demarches-barre">${filtreStatutHtml()}</div>
    <div class="demarches-grille cartes-maconnerie">${cartes.join("") || `<p class="empty-state">Pas encore de démarche.</p>`}</div>`;
}

// Côté intervenant : rappel texto, confirmation et report, dans la fiche du rendez-vous.
function actionsRendezVousIntervenant(personne, rdv) {
  if (!rdv) return "";
  const texto = rdv.rappelTexto?.envoye
    ? ""
    : `<button type="button" class="btn" data-texto-rdv="${echapper(rdv.id)}">Envoyer le rappel texto</button>`;
  const confirmation = peutConfirmerRendezVous(rdv)
    ? `<button type="button" class="btn" data-confirmer-rdv="${echapper(rdv.id)}">Marquer confirmé</button>`
    : "";
  const reporter = rdv.date >= scenario.aujourdhui
    ? `<button type="button" class="btn" data-reporter-rdv="${echapper(rdv.id)}">Reporter d’une semaine</button>`
    : "";
  return [texto, confirmation, reporter].join("");
}

// Côté usager : l’usager ne modifie pas les étapes ; il demande à l’équipe de les revoir (note facultative).
function htmlDemandeRevision(demarche) {
  const did = echapper(demarche.id);
  const attente = propositionsEnAttente(demarche).find((item) => item.source === "usager" && item.type === "revoir-etapes");
  const etat = attente ? `<span class="pill pill-recue">Demande envoyée à l’équipe</span>` : "";
  return `<div class="demarche-revision">${etat}<button type="button" class="btn" data-ouvrir-dialogue="revoir-${did}" aria-haspopup="dialog">${attente ? "Ajouter une précision" : "Demander de revoir les étapes"}</button>
    <dialog class="fenetre-modale" id="revoir-${did}" aria-labelledby="revoir-${did}-titre">
      <div class="fenetre-modale-entete"><button type="button" class="btn btn-icone" data-fermer-dialogue aria-label="Fermer">${icone("fermer")}</button></div>
      <form class="parcours-form" data-action="revoir-etapes" data-demarche="${did}" novalidate ${SANS_GESTIONNAIRE}>
        <h2 id="revoir-${did}-titre">Revoir les étapes</h2>
        <p class="meta">${echapper(demarche.titre)}. L’équipe reçoit ta demande et ajuste les étapes avec toi.</p>
        <div class="field"><label for="revoir-${did}-note"><span class="intitule">Qu’est-ce qui ne colle pas ? <span class="aide">Facultatif</span></span></label><textarea id="revoir-${did}-note" name="note" maxlength="500" rows="3" ${SANS_GESTIONNAIRE}>${echapper(attente?.note || "")}</textarea></div>
        <div class="actions"><button type="button" class="btn" data-fermer-dialogue>Annuler</button><button type="submit" class="btn primary">Envoyer la demande</button></div>
      </form>
    </dialog></div>`;
}

// Côté intervenant : les propositions en attente (demande de l’usager aujourd’hui ; plus tard, assistant local).
function htmlPropositionsDemarche(personne, demarche) {
  const liste = propositionsEnAttente(demarche);
  if (!liste.length) return "";
  const lignes = liste.map((item) => {
    const qui = item.source === "usager" ? `${echapper(personne.prenom)} demande de revoir les étapes` : echapper(SOURCES_PROPOSITION[item.source] || "Proposition");
    return `<li><p><strong>${qui}</strong> <span class="meta">${echapper(formaterMoment(item.date, item.heure))}</span></p>${item.note ? `<p class="texte-libre">${echapper(item.note)}</p>` : ""}
      <div class="actions"><button type="button" class="btn primary" data-demarche-modifier="${echapper(demarche.id)}">Modifier les étapes</button><button type="button" class="btn" data-proposition-faite="${echapper(item.id)}" data-demarche="${echapper(demarche.id)}" data-personne="${echapper(personne.id)}">C’est fait</button></div></li>`;
  }).join("");
  return `<ul class="demarche-propositions" aria-label="Demandes en attente">${lignes}</ul>`;
}

// Côté usager : confirmer un rendez-vous « À confirmer ». Par courriel si l’organisme est dans
// ses contacts avec une adresse ; sinon, retirer « À confirmer » soi-même. Option automatique.
function htmlConfirmationUsager(personne, rdv) {
  const contact = contactPourConfirmer(personne, rdv);
  const bouton = contact
    ? `<button type="button" class="btn primary" data-confirmer-courriel="${echapper(rdv.id)}">Confirmer par courriel</button>`
    : `<button type="button" class="btn" data-confirmer-soi="${echapper(rdv.id)}">Marquer comme confirmé</button>`;
  const explication = contact
    ? `Un courriel tout prêt part de ton adresse Unira à ${echapper(contact.nom)} (${echapper(contact.courriel)}). Tu le retrouves dans Envoyés.`
    : `${echapper(rdv.organisme || "Cet organisme")} n’a pas de courriel dans tes contacts. Tu peux quand même retirer « À confirmer ».`;
  const auto = `<label class="ligne-choix confirmation-auto"><input type="checkbox" data-confirmation-auto${personne.confirmationAuto ? " checked" : ""}> Confirmer automatiquement par courriel quand c’est possible</label>`;
  return `<section class="confirmation-usager" aria-label="Confirmer ce rendez-vous"><p class="meta">${explication}</p><div class="actions">${bouton}</div>${auto}</section>`;
}

function vueCourrierIntervenant(cible) {
  const cartes = [cible].filter((personne) => (personne.plis.length || personne.domiciliation) && autorise(personne, "courrier")).map((personne) => {
    const nombre = enveloppesARetirer(personne).length;
    const procuration = personne.domiciliation?.procuration;
    const ligneProcuration = procuration?.active
      ? `<p>${echapper(procuration.nom)} (${echapper(procuration.lien)}) peut récupérer le courrier ${echapper(formaterJusqua(procuration.jusqua).replace(/\.$/, ""))}.</p>`
      : `<p class="meta">Aucune procuration active.</p>`;
    const protection = personne.domiciliation?.protection
      ? `<p><span class="pill pill-recue">Mode protection</span></p><p class="meta">Garder le lieu de vie confidentiel. L’adresse affichée est l’adresse de correspondance.</p>`
      : "";
    const plis = personne.plis.map((pli) => `<p class="texte-libre"><strong>${echapper(pli.description)}</strong> — ${echapper(phrasePliIntervenant(pli))}</p>`).join("");
    // Les enveloppes d’abord ; la protection, la procuration et les gestes à côté quand il y a la place.
    return pageDuo("courrier-intervenant",
      `<article class="panel"><p class="fait-valeur">${phraseEnveloppes(nombre)}</p>${plis}</article>`,
      `<article class="panel">${protection}${ligneProcuration}<div class="actions"><button type="button" class="btn" data-attestation-residence data-personne="${echapper(personne.id)}">Voir l’attestation de résidence</button><button type="button" class="btn primary" data-lettre="${echapper(personne.id)}">Simuler l’arrivée d’une lettre</button></div><p class="meta">La voie papier existe toujours. Le spécimen se montre ${aLOrganismeCourrier()}.</p></article>`);
  }).join("");
  return cartes || `<p class="empty-state">Aucun courrier accessible.</p>`;
}

function vuePerte(cible) {
  const cartes = [cible].map((personne) => {
    const action = personne.perte?.etape === 4
      ? `<p class="meta">Remis ${echapper(formaterAvecArticle(personne.perte.date, personne.perte.heure))}.</p>`
      : depotVerrouille(personne)
        ? `<button type="button" class="btn primary" data-remise="${echapper(personne.id)}">Marquer l’appareil comme remis</button>`
        : perteAConfirmer === personne.id
          ? `<p class="notice">La ligne sera suspendue et le dépôt verrouillé sur l’appareil perdu. Le numéro ne change pas.</p><button type="button" class="btn primary" data-perte="${echapper(personne.id)}" data-perte-confirmee>Oui, signaler la perte pour ${echapper(personne.prenom)}</button><button type="button" class="btn" data-perte-annuler>Annuler</button>`
          : `<button type="button" class="btn primary" data-perte="${echapper(personne.id)}">Signaler une perte ou un vol</button>`;
    // Les étapes de la perte d’abord ; la récupération d’accès à côté quand il y a la place.
    const recuperation = panneauRecuperation(personne, "intervenant");
    return pageDuo("perte-page", `<article class="panel"><p class="meta">${echapper(personne.numero)}</p>${etapesPerte(personne.perte)}<div class="actions">${action}</div></article>`, recuperation ? `<article class="panel">${recuperation}</article>` : "");
  }).join("");
  return cartes;
}

function vuePres(role, cible = null) {
  // Une seule liste, tirée du répertoire du 211 (voir repertoire-211.js).
  if (role === "membre") return sectionRepertoire211({ role });
  // Outil de l’intervenant, sans usager choisi : consulter seulement. La mini-liste part du dossier.
  if (!cible) {
    const versDossier = `<p class="notice">Mini-liste par texto : depuis le <a href="#/intervenant/tableau">dossier d’un usager</a></p>`;
    return `${sectionRepertoire211({ role })}${versDossier}`;
  }
  // Les cases des fiches se rattachent au formulaire par son identifiant : la recherche reste hors du formulaire.
  return `<form id="mini-liste" data-action="mini-liste" class="panel mini-liste-barre" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(cible?.id || "")}">
    <span class="field-error" id="erreur-liste" hidden></span>
    <p class="meta">Cochez jusqu’à trois ressources, puis envoyez-les par texto.</p>
    <div class="actions"><button class="btn primary" type="submit">Envoyer la mini-liste par texto</button></div>
  </form>${sectionRepertoire211({ role, mini: true })}`;
}

function vueInconnue(role) {
  const href = role === "intervenant" ? "#/intervenant/tableau" : "#/membre/accueil";
  const libelle = role === "intervenant" ? "Retour aux usagers" : "Retour à l’accueil";
  return `<p class="notice">Cette page n’existe pas dans la démo.</p><p class="fil"><a href="${href}">${libelle}</a></p>`;
}

function assurerAgenda() {
  if (!scenario) return;
  if (!agenda.mois) agenda.mois = scenario.aujourdhui.slice(0, 7);
  if (!agenda.jour) agenda.jour = scenario.aujourdhui;
}

function decalerMois(mois, delta) {
  const [annee, indice] = mois.split("-").map(Number);
  const date = new Date(Date.UTC(annee, indice - 1 + delta, 1));
  const an = date.getUTCFullYear();
  const mo = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${an}-${mo}`;
}

function cellulesMois(mois) {
  const [annee, indice] = mois.split("-").map(Number);
  const premier = new Date(Date.UTC(annee, indice - 1, 1));
  const nombre = new Date(Date.UTC(annee, indice, 0)).getUTCDate();
  const decalage = (premier.getUTCDay() + 6) % 7;
  const cellules = [];
  for (let i = 0; i < decalage; i += 1) {
    const date = new Date(premier);
    date.setUTCDate(1 - (decalage - i));
    cellules.push({ iso: date.toISOString().slice(0, 10), hors: true });
  }
  for (let jour = 1; jour <= nombre; jour += 1) {
    cellules.push({
      iso: `${annee}-${String(indice).padStart(2, "0")}-${String(jour).padStart(2, "0")}`,
      hors: false,
    });
  }
  while (cellules.length % 7) {
    const dernier = new Date(`${cellules.at(-1).iso}T00:00:00Z`);
    dernier.setUTCDate(dernier.getUTCDate() + 1);
    cellules.push({ iso: dernier.toISOString().slice(0, 10), hors: true });
  }
  return cellules;
}

function personnesAgenda() {
  return usagersPortee();
}

function evenementsCourants(role) {
  const source = role === "membre" ? [membreDemo()] : personnesAgenda();
  return source.flatMap((personne) => evenementsAgenda(personne).map((evenement) => ({ ...evenement, personne })));
}

// « Avec » ne répète pas le nom du lieu s’il est déjà dans l’adresse (« Où »).
function avecSansRepetition(evenement) {
  const organisme = String(evenement.organisme || "").trim();
  const adresse = ouEvenement(evenement).toLocaleLowerCase("fr-CA");
  const morceaux = [];
  if (organisme && !adresse.includes(organisme.toLocaleLowerCase("fr-CA"))) morceaux.push(echapper(organisme));
  const service = String(evenement.service || "").trim();
  if (service && !adresse.includes(service.toLocaleLowerCase("fr-CA"))) morceaux.push(echapper(service));
  return morceaux.join(" · ");
}

function carteEvenement(evenement, role, { fenetre = false } = {}) {
  if (!evenement) return "";
  const personne = evenement.personne;
  const statut = evenement.type === "rendez-vous"
    ? `<span class="pill ${evenement.statut === "confirme" ? "pill-repondue" : "pill-recue"}">${echapper(STATUTS_RDV[evenement.statut] || evenement.statut)}</span>`
    : "";
  const quand = evenement.heure ? formaterMoment(evenement.date, evenement.heure) : formaterMoment(evenement.date);
  let voir = "";
  if (evenement.documentId && role === "membre" && !depotVerrouille(personne)) {
    voir = `<button type="button" class="btn" data-voir="${echapper(evenement.documentId)}">Voir le spécimen</button>`;
  } else if (evenement.documentId && role === "intervenant") {
    const document = personne.documents.find((item) => item.id === evenement.documentId);
    voir = document && contenuDocumentVisible(personne, document, "intervenant")
      ? `<button type="button" class="btn" data-voir="${echapper(evenement.documentId)}" data-personne="${echapper(personne.id)}">Voir le spécimen</button>`
      : `<p class="meta">Le spécimen reste privé.</p>`;
  }
  const source = evenement.type === "rendez-vous"
    ? (personne.rendezvous || []).find((rdv) => rdv.id === evenement.id) || evenement
    : null;
  // Le partage d’un rendez-vous se gère seulement dans Accès (retrait avec confirmation).
  const partage = source && role === "intervenant"
      ? htmlBadgesPartage(personne, source)
      : "";
  const actionsEquipe = role === "intervenant" && evenement.type === "rendez-vous"
    ? actionsRendezVousIntervenant(personne, (personne.rendezvous || []).find((rdv) => rdv.id === evenement.id))
    : "";
  const confirmationUsager = role === "membre" && source && source.statut === "a-confirmer" ? htmlConfirmationUsager(personne, source) : "";
  const confirmee = source?.confirmation
    ? source.confirmation.moyen === "courriel"
      ? `Confirmé par courriel à ${echapper(source.confirmation.nom || source.confirmation.a)}${source.confirmation.auto ? " (automatique)" : ""}`
      : "Confirmé par toi"
    : "";
  const rappels = [
    evenement.rappelTexto ? `Texto ${retirerPrefixe("Texto", evenement.rappelTexto)}` : "",
    evenement.rappelVocal ? `boîte vocale ${retirerPrefixe("Boîte vocale", evenement.rappelVocal)}` : "",
  ].filter(Boolean).join(" · ");
  const ligne = (terme, valeur) => (valeur ? `<div><dt>${terme}</dt><dd>${valeur}</dd></div>` : "");
  const ouvrirCourriel = evenement.courrielId && role === "membre"
    ? `<a class="btn" href="#/membre/messages/courriel/${echapper(evenement.courrielId)}">Ouvrir le courriel</a>`
    : "";
  const boutons = [voir, ouvrirCourriel, actionsEquipe].filter(Boolean).join("");
  const titre = fenetre ? "" : `<h3>${echapper(evenement.titre)}</h3>`;
  return `<article class="${fenetre ? "agenda-detail agenda-detail-fenetre" : "panel agenda-detail"}" data-agenda-fiche="${echapper(evenement.id)}">
    <p class="agenda-detail-entete">${htmlGenre(evenement.type, icone)}${evenement.type === "rendez-vous" ? htmlModeRencontre(evenement) : ""}${statut}</p>
    ${titre}
    <dl class="agenda-faits" data-prive>
      ${ligne("Quand", `${echapper(quand)}${evenement.duree ? ` · ${evenement.duree} min` : ""}`)}
      ${ligne("Avec", avecSansRepetition(evenement))}
      ${ligne("Où", ouEvenement(evenement) ? `<span class="zone-valeur">${echapper(ouEvenement(evenement))}</span>${lieuCartographiable(evenement.lieu) ? `<span class="zone-actions">${htmlBoutonCarte({ nom: evenement.organisme || evenement.titre, adresse: evenement.lieu })}</span>` : ""}` : "")}
      ${ligne("Rappels", echapper(rappels))}
      ${ligne("Confirmation", confirmee)}
    </dl>
    ${htmlVisio(evenement)}
    ${confirmationUsager}
    ${boutons ? `<div class="actions">${boutons}</div>` : ""}
    ${partage ? `<div class="agenda-partage">${partage}</div>` : ""}
  </article>`;
}

function grilleAgenda(evenements) {
  assurerAgenda();
  const [annee, indice] = agenda.mois.split("-").map(Number);
  const libelle = `${MOIS_FR[indice - 1]} ${annee}`;
  const parJour = new Map();
  for (const evenement of evenements) {
    if (!parJour.has(evenement.date)) parJour.set(evenement.date, []);
    parJour.get(evenement.date).push(evenement);
  }
  const entetes = JOURS_FR.map((jour) => `<span class="agenda-entete" aria-hidden="true">${jour}</span>`).join("");
  const cellules = cellulesMois(agenda.mois).map((cellule) => {
    const liste = parJour.get(cellule.iso) || [];
    const rdv = liste.filter((evenement) => evenement.type !== "echeance").length;
    const echeances = liste.length - rdv;
    // Rendez-vous : un rond plein. Échéance : un carré vide. La forme compte, pas seulement la couleur.
    const marques = `${rdv ? `<span class="agenda-marque agenda-marque-rdv"></span>` : ""}${echeances ? `<span class="agenda-marque agenda-marque-echeance"></span>` : ""}`;
    const morceaux = [
      rdv ? `${rdv} rendez-vous` : "",
      echeances ? `${echeances} échéance${echeances > 1 ? "s" : ""}` : "",
    ].filter(Boolean).join(", ");
    const classes = ["agenda-jour"];
    if (cellule.hors) classes.push("hors");
    if (cellule.iso === scenario.aujourdhui) classes.push("aujourdhui");
    if (cellule.iso === agenda.jour) classes.push("choisi");
    const libelleJour = dateLongue(cellule.iso, scenario.aujourdhui);
    const courant = cellule.iso === scenario.aujourdhui ? ` aria-current="date"` : "";
    return `<button type="button" class="${classes.join(" ")}" data-agenda-jour="${cellule.iso}" aria-pressed="${cellule.iso === agenda.jour ? "true" : "false"}"${courant} aria-label="${libelleJour}${morceaux ? `, ${morceaux}` : ""}"><span>${Number(cellule.iso.slice(-2))}</span><span class="agenda-marques">${marques}</span></button>`;
  }).join("");
  const precedent = `${decalerMois(agenda.mois, -1)}-01`;
  const suivant = `${decalerMois(agenda.mois, 1)}-01`;
  return `${htmlNavAgenda({ libelle: libelle.charAt(0).toLocaleUpperCase("fr-CA") + libelle.slice(1), precedent, suivant, unite: "Mois", icone })}
    <div class="agenda-grille" role="group" aria-label="${libelle}">${entetes}${cellules}</div>
    <p class="meta agenda-legende"><span class="agenda-legende-item"><span class="agenda-marque agenda-marque-rdv" aria-hidden="true"></span>Rendez-vous</span><span class="agenda-legende-item"><span class="agenda-marque agenda-marque-echeance" aria-hidden="true"></span>Échéance</span></p>`;
}

function evenementsVisibles(role) {
  const evenements = evenementsCourants(role);
  if (role !== "intervenant") return evenements;
  return evenements.filter((evenement) => {
    if (!autorise(evenement.personne, "agenda")) return false;
    // Les courriels à suivre restent privés à l’usager.
    if (evenement.courrielId) return false;
    if (evenement.type !== "rendez-vous") return true;
    const rdv = evenement.personne.rendezvous?.find((item) => item.id === evenement.id);
    return rendezVousVisible(evenement.personne, rdv);
  });
}

/** Une seule vue pour les deux côtés : seuls les mots changent (tu côté usager, vous côté intervenant). */
function vueAgenda(role, cible) {
  assurerAgenda();
  const reference = scenario.aujourdhui;
  const evenements = evenementsVisibles(role);
  const mode = MODES_AGENDA.some(([id]) => id === agenda.mode) ? agenda.mode : "liste";
  const outils = `<div class="agenda-outils">${htmlModesAgenda(mode)}<button type="button" class="btn btn-avec-icone agenda-planifier" data-agenda-planifier${cible ? ` data-personne="${echapper(cible.id)}"` : ""}>${icone("ajouter")}Planifier une rencontre</button></div>`;
  let corps = "";
  if (mode === "semaine") {
    corps = `${htmlNavAgenda({ libelle: libelleSemaine(agenda.jour, reference), precedent: decalerJours(agenda.jour, -7), suivant: decalerJours(agenda.jour, 7), unite: "Semaine", icone })}
      ${htmlSemaineAgenda({ evenements, jour: agenda.jour, reference, icone, choisi: agenda.evenement })}`;
  } else if (mode === "mois") {
    const duJour = trierEvenements(evenements.filter((evenement) => evenement.date === agenda.jour));
    const titre = titreJour(agenda.jour, reference);
    corps = `<div class="agenda-colonnes">
      <div class="agenda-col">${grilleAgenda(evenements)}</div>
      <div class="agenda-col agenda-col-detail">
        <section class="section" id="agenda-detail"><h2>${echapper(titre.principal)}${titre.date ? ` <span class="agenda-jour-date">${echapper(titre.date)}</span>` : ""}</h2><div class="pile">${duJour.map((evenement) => carteEvenement(evenement, role)).join("") || `<p class="empty-state">Rien ce jour-là.</p>`}</div></section>
      </div>
    </div>`;
  } else {
    const liste = htmlListeAgenda({
      evenements,
      reference,
      carte: (evenement) => carteEvenement(evenement, role),
      icone,
      choisi: agenda.evenement,
      vide: { aujourdhui: "Rien aujourd’hui.", avenir: "Rien à venir." },
      avecPasses: role === "intervenant",
    });
    // Grand écran : le mois à côté de la liste ; un jour touché ouvre la vue Mois sur ce jour.
    corps = pageDuo("agenda-liste-page", liste, `<section class="panel agenda-mois-apercu" aria-label="Le mois">${grilleAgenda(evenements)}</section>`, { largeSeulement: true });
  }
  return `<div class="agenda-vue" data-mode="${mode}">${outils}${corps}</div>`;
}

function vueAgendaMembre() {
  return `${htmlDemandes(membreDemo(), "rendez-vous", icone)}${htmlSuggestionsAgenda(membreDemo())}${vueAgenda("membre", null)}`;
}

/** Carte « suggestions à vérifier » de l’accueil. Deux places : dans la colonne de droite, à côté du numéro et du
 * courriel, quand elle a deux colonnes (grand écran) ; sinon en bandeau au-dessus du calendrier, qui se replie
 * (« Voir plus ») pour que l’accueil tienne sans défilement. Le CSS n’en montre qu’une. */
function htmlSuggestionsApercu(personne, place = "colonne") {
  const liste = suggestionsAgendaEnAttente(personne);
  if (!liste.length) return "";
  const premier = liste[0];
  const titre = liste.length === 1 ? "1 suggestion à vérifier" : `${liste.length} suggestions à vérifier`;
  const detail = liste.length === 1
    ? `${echapper(premier.objet)} · ${echapper(formaterMoment(premier.date, premier.heure || ""))}`
    : "Des rendez-vous repérés dans tes messages";
  const id = `a-verifier-${place}-titre`;
  return `<section class="panel a-verifier a-verifier-${place}" aria-labelledby="${id}">
    <div class="a-verifier-texte"><h2 id="${id}">${titre}</h2><p class="a-verifier-detail">${detail}</p></div>
    <a class="btn primary" href="#/membre/agenda">Vérifier</a>
  </section>`;
}

// Suggestions à vérifier : un rendez-vous repéré (courriel, texto, assistant local). La personne décide.
function htmlSuggestionsAgenda(personne) {
  const liste = suggestionsAgendaEnAttente(personne);
  if (!liste.length) return "";
  const lignes = liste.map((item) => `<li class="suggestion-agenda">
    <p><strong>${echapper(item.objet)}</strong> <span class="meta">${echapper(formaterMoment(item.date, item.heure || ""))}${item.lieu ? ` · ${echapper(item.lieu)}` : ""}</span></p>
    <p class="meta">${echapper(SOURCES_PROPOSITION[item.source] || "Suggestion")}${item.origine?.objet ? ` : « ${echapper(item.origine.objet)} »` : ""}</p>
    <div class="actions"><button type="button" class="btn primary" data-suggestion-agenda="${echapper(item.id)}" data-decision="ajouter">Ajouter à l’agenda</button><button type="button" class="btn" data-suggestion-agenda="${echapper(item.id)}" data-decision="ecarter">Ignorer</button></div>
  </li>`).join("");
  return `<section class="panel suggestions-agenda" aria-labelledby="suggestions-agenda-titre"><h2 id="suggestions-agenda-titre">Suggestions à vérifier</h2><ul class="liste-claire">${lignes}</ul></section>`;
}

function vueAgendaIntervenant(cible) {
  return `${htmlNotifications(notificationsEquipe([cible]), (id) => {
    const personne = trouverPersonne(personnes, id);
    return personne ? nomComplet(personne) : "";
  })}${vueAgenda("intervenant", cible)}`;
}

/* Fenêtre par-dessus la page : la fiche d’un élément ou « Planifier une rencontre ».
   Sur téléphone, elle s’ouvre en feuille du bas. */
/** Accueil : la carte Calendrier ne fait pas défiler la page sur ordinateur et tablette. */
function ajusterCalendrierAccueil() {
  ajusterApercu(document, { actif: !window.matchMedia(MEDIA_PETIT_ECRAN).matches });
  ajusterProchainsDossier();
}

function routeAgenda(route = lireRoute()) {
  // L’accueil ouvre aussi la fiche d’un rendez-vous de son calendrier.
  if (route.role === "membre" && (route.vue === "agenda" || route.vue === "accueil")) return "membre";
  if (route.role === "intervenant" && route.vue === "personnes" && route.sous === "agenda") return "intervenant";
  return "";
}

function ouvrirFenetreAgenda(fenetre) {
  agenda.fenetre = fenetre;
  peindreFenetreAgenda({ ouvrir: true });
}

function peindreFenetreAgenda({ ouvrir = false } = {}) {
  const boite = document.getElementById("agenda-fenetre");
  if (!boite) return;
  const role = routeAgenda();
  if (!agenda.fenetre || !role) {
    if (boite.open) boite.close();
    return;
  }
  if (!ouvrir && !boite.open) return;
  const titre = document.getElementById("agenda-fenetre-titre");
  const corps = document.getElementById("agenda-fenetre-corps");
  if (agenda.fenetre.type === "planifier") {
    // Déjà ouverte : on ne touche pas à ce qui est tapé.
    if (!ouvrir) return;
    boite.dataset.type = "planifier";
    titre.textContent = "Planifier une rencontre";
    const aujourdhui = momentCycle().date;
    corps.innerHTML = htmlPlanifier(role, agenda.fenetre.personne || "", { fenetre: true, jour: agenda.jour && agenda.jour >= aujourdhui ? agenda.jour : aujourdhui, aujourdhui });
    appliquerAuxChamps(corps);
    ameliorerSelects(corps);
  } else {
    const evenement = evenementsVisibles(role).find((item) => item.id === agenda.fenetre.id);
    if (!evenement) {
      if (boite.open) boite.close();
      return;
    }
    // Le contenu est redessiné : le contrôle qui avait le focus le retrouve.
    const actif = document.activeElement;
    const attributs = ["data-partage-cible", "data-tiers-type", "data-texto-rdv", "data-confirmer-rdv", "data-reporter-rdv", "data-rejoindre", "data-voir"];
    const attribut = actif && corps.contains(actif) ? attributs.find((nom) => actif.hasAttribute(nom)) : "";
    const selecteur = attribut ? `[${attribut}="${CSS.escape(actif.getAttribute(attribut) || "")}"]` : "";
    boite.dataset.type = "evenement";
    titre.textContent = evenement.titre;
    corps.innerHTML = figerDates(carteEvenement(evenement, role, { fenetre: true }));
    if (!ouvrir && attribut) (corps.querySelector(selecteur) || boite.querySelector("[data-fermer-agenda]"))?.focus({ preventScroll: true });
  }
  if (!boite.open) {
    boite.showModal();
    const premier = agenda.fenetre.type === "planifier" ? corps.querySelector("input:not([type=hidden]), select") : boite.querySelector("[data-fermer-agenda]");
    premier?.focus({ preventScroll: true });
  }
}

/** Après une action dans l’agenda, le focus revient sur la ligne de l’élément, sa fiche ou le jour choisi. */
function cibleFocusAgenda(id) {
  if (agenda.mode === "mois") return "agenda-detail";
  return id ? idRangee({ id }) : "agenda-detail";
}

const STATUTS_BILLET = { ouvert: "Ouvert", "en-cours": "En cours", regle: "Réglé" };
// Côté usager, ce sont des questions : les mots s’accordent au féminin.
const STATUTS_QUESTION = { ouvert: "Ouverte", "en-cours": "En cours", regle: "Réglée" };

// Même source que la liste « Mes questions » : le compteur ne compte que ce que la liste montre
// (côté usager, jamais le billet « Pour moi » d’un intervenant rangé sur sa fiche).
function nombreBilletsOuverts(role) {
  return sourceBillets(role).filter(({ billet }) => billet.statut !== "regle").length;
}

function pastilleBillet(billet, role = "intervenant") {
  const statuts = role === "membre" ? STATUTS_QUESTION : STATUTS_BILLET;
  const classe = billet.statut === "regle" ? "pill-repondue" : billet.urgent ? "pill-expire" : billet.statut === "en-cours" ? "pill-recue" : "pill-cours";
  return `<span class="pill ${classe}">${echapper(statuts[billet.statut] || billet.statut)}</span>${billet.urgent ? ` <span class="pill pill-expire">Urgent</span>` : ""}`;
}

function titreBillet(billet, role) {
  if (role !== "intervenant") return billet.titre;
  return {
    demarche: "Question sur une démarche",
    perte: "Appareil perdu ou volé",
    courrier: "Problème de courrier ou d’adresse",
    acces: "Question sur les accès ou les documents",
    aide: "Aide pour utiliser Unira",
    technique: "Problème technique",
    compte: "Mon compte ou ma connexion",
    autre: "Autre demande",
  }[billet.sujet] || billet.titre;
}

// Conversation d’un billet. Côté intervenant : en-tête (sujet, état, qui a écrit, usager concerné, responsable),
// fil de messages nommés, une seule action principale selon l’attribution. Côté usager : simple et tutoyé.
function auteurMessage(message, personne, role) {
  if (message.nom) return { nom: message.nom, role: message.role || (message.de === "intervenant" ? "intervenant" : "usager") };
  if (message.de === "intervenant") {
    const nom = billetEquipeNom();
    return { nom, role: "intervenant" };
  }
  // Le nom de l’usager, même dans son propre espace (pas « Toi ») : le fil se lit pareil des deux côtés.
  if (role === "membre") return { nom: personne ? nomComplet(personne) : "Usager", role: "" };
  return { nom: personne ? nomComplet(personne) : "Usager", role: "usager" };
}

function billetEquipeNom() {
  return `${scenario.intervenant.prenom} ${scenario.intervenant.nom}`;
}

function enteteConversation(billet, personne, role) {
  const statut = pastilleBillet(billet, role);
  if (role === "membre") {
    return `<p>${statut} <span class="meta">#${echapper(billet.id)} · ${echapper(formaterMoment(billet.date, billet.heure))}</span></p>
    <h2>${echapper(titreBillet(billet, role))}</h2>${ligneDestinataire(billet)}`;
  }
  const pourMoi = billet.pour === "moi";
  const premier = billet.messages[0];
  const auteur = premier ? auteurMessage(premier, personne, role) : null;
  const concerne = pourMoi
    ? "Pour moi"
    : personne ? `<a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a>` : "Usager";
  const nomResponsable = billet.attribueA || (billet.statut === "en-cours" && billet.pour !== "moi" ? billetEquipeNom() : "");
  const responsable = nomResponsable ? echapper(nomResponsable) : "Non attribué";
  return `<div class="billet-tete">
      <div class="billet-tete-titre"><h2>${echapper(titreBillet(billet, role))}</h2>${statut}</div>
      <dl class="billet-tete-faits">
        ${auteur ? `<div><dt>Écrit par</dt><dd>${echapper(auteur.nom)}${auteur.role ? ` · ${echapper(auteur.role)}` : ""}</dd></div>` : ""}
        <div><dt>Concerne</dt><dd>${concerne}</dd></div>
        <div><dt>Responsable</dt><dd>${responsable}</dd></div>
      </dl>
      <p class="meta">#${echapper(billet.id)} · ${echapper(formaterMoment(billet.date, billet.heure))}</p>
    </div>`;
}

function nomResponsableBillet(billet) {
  return billet.attribueA || (billet.statut === "en-cours" && billet.pour !== "moi" ? billetEquipeNom() : "");
}

function filBillet(billet, role, { integre = false } = {}) {
  const personne = trouverBillet(personnes, billet.id)?.personne;
  const messages = billet.messages.map((message) => {
    const auteur = auteurMessage(message, personne, role);
    // Comme dans une messagerie : ce que la personne qui lit a écrit, à droite ; l’autre côté, à gauche.
    const mien = role === "intervenant" ? message.de === "intervenant" : message.de === "membre";
    return `<article class="billet-message${mien ? " billet-message-mien" : ""}"><p class="billet-message-auteur"><span><strong>${echapper(auteur.nom)}</strong>${auteur.role ? ` <span class="billet-auteur-role">· ${echapper(auteur.role)}</span>` : ""}</span> <time class="meta">${echapper(formaterMoment(message.date, message.heure))}</time></p><p class="texte-libre">${echapper(message.texte)}</p></article>`;
  }).join("");
  const lienTous = `<a href="#/${role}/support">${role === "membre" ? "Toutes mes questions" : "Tous les billets"}</a>`;
  const retour = integre
    ? `<p class="fil billet-retour billet-retour-telephone">${lienTous}</p>`
    : `<p class="fil billet-retour">${lienTous}</p>`;
  let pied = "";
  // Réglé, c’est réglé : pas de réouverture (une nouvelle question au besoin), pour éviter les imbroglios.
  if (billet.statut === "regle") {
    pied = `<p class="meta billet-regle">Question réglée. ${role === "membre" ? `Besoin d’autre chose ? <a href="#/membre/support/nouvelle">Pose une nouvelle question</a>.` : "Pour une suite, ouvrir un nouveau billet."}</p>`;
  } else if (role === "membre") {
    const action = `<button type="button" class="btn" data-statut-billet="${echapper(billet.id)}" data-statut="regle">Marquer comme réglée</button>`;
    pied = `<form class="panel billet-reponse" data-action="reponse-billet" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="billet" value="${echapper(billet.id)}">
      <div class="field"><label for="reponse-billet">Ton message</label><textarea id="reponse-billet" name="texte" maxlength="2000" ${SANS_GESTIONNAIRE}></textarea><span class="field-error" id="erreur-reponse" hidden></span></div>
      <div class="actions"><button class="btn primary" type="submit">Ajouter un message</button>${action}</div>
    </form>`;
  } else if (!nomResponsableBillet(billet)) {
    pied = `<div class="actions billet-actions"><button type="button" class="btn primary" data-prendre-billet="${echapper(billet.id)}">Prendre en charge</button></div>`;
  } else {
    pied = `<form class="panel billet-reponse" data-action="reponse-billet" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="billet" value="${echapper(billet.id)}">
      <div class="field"><label for="reponse-billet">Votre réponse à ${echapper(pourQuiBillet(billet, personne) === "Pour moi" ? "l’équipe Unira" : pourQuiBillet(billet, personne))}</label><textarea id="reponse-billet" name="texte" maxlength="2000" ${SANS_GESTIONNAIRE}></textarea><span class="field-error" id="erreur-reponse" hidden></span></div>
      <div class="actions"><button class="btn primary" type="submit">Répondre</button><button type="button" class="btn btn-discret" data-statut-billet="${echapper(billet.id)}" data-statut="regle">Marquer comme réglé</button></div>
    </form>`;
  }
  return `<section class="billet-conversation" aria-label="Conversation du billet">${retour}
    ${enteteConversation(billet, personne, role)}
    <div class="billet-fil">${messages}</div>
    ${pied}
    ${billet.sujet === "perte" && personne ? panneauRecuperation(personne, role) : ""}</section>`;
}

function ligneDestinataire(billet) {
  const dest = billet.destinataire;
  if (!dest) return "";
  if (dest.type !== "organisme") return `<p class="meta destinataire-billet">Pour : ${echapper(dest.libelle)}</p>`;
  const equipe = `toute l’équipe de ${dest.organisme}`;
  return `<p class="meta destinataire-billet">Pour : ${dest.contact ? `${echapper(dest.contact)} et ${echapper(equipe)}` : echapper(equipe)}</p>`;
}

function choixDestinataire(personne) {
  const liste = destinatairesBillet(personne);
  const defaut = destinataireParDefaut(personne, "demarche").id;
  const options = liste.map((item) => `<label class="ligne-choix" for="destinataire-${echapper(item.id)}"><input type="radio" name="destinataire" id="destinataire-${echapper(item.id)}" value="${echapper(item.id)}"${item.id === defaut ? " checked" : ""}> ${echapper(item.libelle)}</label>`).join("");
  return `<fieldset class="choix-groupe destinataires-billet"><legend>Qui doit répondre ?</legend><div class="choix-cases">${options}</div></fieldset>`;
}

let etapeQuestionMembre = 0;
function changerEtapeQuestion(form, sens) {
  const etapes = [...form.querySelectorAll("[data-etape-question]")];
  const courante = etapes.findIndex((li) => !li.hidden);
  if (sens > 0 && courante === 0 && !form.querySelector("[name=sujet]:checked")) {
    montrerErreur(form, "Choisis un sujet.", "[name=sujet]");
    return;
  }
  if (sens > 0 && courante === 0 && form.querySelector("[name=sujet][value=autre]:checked") && !form.querySelector("[name=sujet-precision]")?.value.trim()) {
    montrerErreur(form, "Précise le sujet.", "[name=sujet-precision]");
    return;
  }
  const erreur = form.querySelector("#erreur-billet");
  if (erreur) erreur.hidden = true;
  const suivante = Math.max(0, Math.min(etapes.length - 1, courante + sens));
  etapeQuestionMembre = suivante;
  etapes.forEach((li, i) => { li.hidden = i !== suivante; });
  const derniere = suivante === etapes.length - 1;
  form.querySelector("[data-etape-retour]").hidden = suivante === 0;
  form.querySelector("[data-etape-suivante]").hidden = derniere;
  form.querySelector("button[type=submit]").hidden = !derniere;
  form.querySelector("[data-etape-numero]").textContent = String(suivante + 1);
  (etapes[suivante].querySelector("input:checked, textarea, input") || etapes[suivante]).focus();
}

function formulaireBillet(role) {
  if (role === "membre") {
    // L’étape en cours survit à un nouveau rendu (sortie d’un champ, brouillon gardé).
    const e = etapeQuestionMembre;
    return `<p class="fil"><a href="#/membre/support">Retour à mes questions</a></p>
  <form class="panel question-simple" id="ouvrir-billet" data-action="billet" data-une-etape novalidate ${SANS_GESTIONNAIRE}>
    <p class="meta assistant-progression" aria-live="polite">Étape <span data-etape-numero>${e + 1}</span> sur 3 · la personne choisie te répond ici, dans Support.</p>
    <ol class="etapes-question">
      <li data-etape-question="1"${e === 0 ? "" : " hidden"}>${htmlCases({ nom: "sujet", legende: "C’est à propos de quoi ?", options: CHOIX.billets, type: "radio" })}</li>
      <li data-etape-question="2"${e === 1 ? "" : " hidden"}>${choixDestinataire(membreDemo())}</li>
      <li data-etape-question="3"${e === 2 ? "" : " hidden"}><div class="field"><label for="billet-texte">Ta question</label><p class="meta" id="billet-aide">Quelques mots suffisent. Pas besoin de tout expliquer.</p><textarea id="billet-texte" name="texte" maxlength="2000" rows="5" aria-describedby="billet-aide" ${SANS_GESTIONNAIRE}></textarea></div></li>
    </ol>
    <span class="field-error" id="erreur-billet" hidden></span>
    <div class="actions"><button type="button" class="btn" data-etape-retour${e === 0 ? " hidden" : ""}>Retour</button><button type="button" class="btn primary" data-etape-suivante${e === 2 ? " hidden" : ""}>Continuer</button><button class="btn primary" type="submit"${e === 2 ? "" : " hidden"}>Envoyer ma question</button><a class="btn" href="#/membre/support">Annuler</a></div>
  </form>`;
  }
  return assistantBilletIntervenant();
}

// Support intervenant : « Nouveau billet » dans une fenêtre de 520 px, une étape à la fois.
// 1. « C’est pour qui ? »  2. sujet (un seul choix)  3. message, puis « Envoyer ».
let etapeBilletEquipe = 1;
let pourBilletEquipe = "";
let sujetBilletEquipe = "";
let personneBilletEquipe = "";
const SUJETS_BILLET_MOI = [["aide", "Aide pour utiliser Unira"], ["technique", "Problème technique"], ["compte", "Mon compte ou ma connexion"]];
const SUJETS_BILLET_PERSONNE = [["demarche", "Question sur une démarche"], ["courrier", "Problème de courrier ou d’adresse"], ["acces", "Question sur les accès ou les documents"], ["perte", "Appareil perdu ou volé"]];

function assistantBilletIntervenant() {
  return htmlFeuille({
    id: "nouveau-billet",
    titre: "Nouveau billet",
    ouvrir: "Nouveau billet",
    classe: "btn primary",
    corps: `<form class="assistant-billet" id="nouveau-billet-formulaire" data-action="billet-equipe" novalidate ${SANS_GESTIONNAIRE}><div id="nouveau-billet-etapes"></div></form>`,
    annuler: "Fermer",
  });
}

function htmlEtapesBilletEquipe() {
  const radios = (nom, options, choisi) => `<div class="choix-cases">${options.map(([id, libelle]) => `<label class="ligne-choix"><input type="radio" name="${nom}" value="${echapper(id)}"${choisi === id ? " checked" : ""} ${SANS_GESTIONNAIRE}> ${echapper(libelle)}</label>`).join("")}</div>`;
  const progression = `<p class="meta assistant-progression">Étape ${etapeBilletEquipe} sur 3</p>`;
  let corps = "";
  let actions = "";
  if (etapeBilletEquipe === 1) {
    corps = `<fieldset class="choix-groupe"><legend>C’est pour qui ?</legend>${radios("pour", [["moi", "Pour moi : aide avec Unira"], ["personne", "Pour une personne que j’accompagne"]], pourBilletEquipe)}</fieldset>`;
    actions = `<button type="button" class="btn primary" data-billet-equipe-suivant>Continuer</button>`;
  } else if (etapeBilletEquipe === 2) {
    const sujets = pourBilletEquipe === "moi" ? SUJETS_BILLET_MOI : SUJETS_BILLET_PERSONNE;
    const personne = pourBilletEquipe === "personne"
      ? `<div class="field"><label for="billet-personne">Personne</label><select id="billet-personne" name="personne" ${SANS_GESTIONNAIRE}>${personnes.map((item) => `<option value="${echapper(item.id)}">${echapper(nomComplet(item))}</option>`).join("")}</select></div>`
      : "";
    corps = `${personne}<fieldset class="choix-groupe"><legend>Sujet</legend>${radios("sujet", sujets, sujetBilletEquipe)}</fieldset>`;
    actions = `<button type="button" class="btn" data-billet-equipe-precedent>Retour</button><button type="button" class="btn primary" data-billet-equipe-suivant>Continuer</button>`;
  } else {
    corps = `<div class="field"><label for="billet-texte">Votre message</label><textarea id="billet-texte" name="texte" maxlength="2000" rows="5" ${SANS_GESTIONNAIRE}></textarea></div>`;
    actions = `<button type="button" class="btn" data-billet-equipe-precedent>Retour</button><button type="submit" class="btn primary">Envoyer</button>`;
  }
  return `${progression}${corps}<p class="field-error" id="erreur-billet" role="alert" hidden></p><div class="actions assistant-actions">${actions}</div>`;
}

function majEtapesBilletEquipe(focus = true) {
  const zone = document.getElementById("nouveau-billet-etapes");
  if (!zone) return;
  zone.innerHTML = htmlEtapesBilletEquipe();
  if (focus) zone.querySelector("input:checked, input, select, textarea")?.focus();
}

function listeBillets(role, source, outil = "") {
  const filtre = filtreBillet;
  const conserves = source.filter(({ billet }) => passeFiltreBillet(billet, filtre));
  const boutons = role === "intervenant"
    ? [["tous", "Tous"], ["ouverts", "Ouverts"], ["cours", "En cours"], ["regles", "Réglés"]]
    : [["tous", "Toutes"], ["actifs", "Ouvertes"], ["regles", "Réglées"]];
  const filtres = boutons.map(([id, libelle]) => `<button type="button" class="btn" data-filtre-billet="${id}" aria-pressed="${filtre === id ? "true" : "false"}">${libelle}</button>`).join("");
  const cartes = conserves.map(({ personne, billet }) => {
    const qui = role === "intervenant" ? `<p class="billet-pour">${echapper(pourQuiBillet(billet, personne))}</p>` : "";
    const choisi = billetSelectionne === billet.id ? ` aria-current="true"` : "";
    return `<article class="panel billet-carte"${choisi}><div class="billet-entete"><h3><a class="nom-lien" href="#/${role}/support/${echapper(billet.id)}">${echapper(titreBillet(billet, role))}</a></h3><p class="billet-pastilles">${pastilleBillet(billet, role)}</p></div>${qui}<p class="meta">${echapper(formaterMoment(billet.date, billet.heure))} · #${echapper(billet.id)}</p></article>`;
  }).join("");
  const vide = role === "membre" ? "Tu n’as posé aucune question." : "Aucun billet dans ce filtre.";
  return `<div class="actions billets-outils">${filtres}${outil ? `<div class="billets-nouveau">${outil}</div>` : ""}</div><div class="pile">${cartes || `<p class="empty-state">${vide}</p>`}</div>`;
}

function pourQuiBillet(billet, personne) {
  if (billet.pour === "moi") return "Pour moi";
  return personne ? nomComplet(personne) : "Usager";
}

function ligneCanaux(fiche) {
  const ordre = Array.isArray(fiche?.canaux) ? fiche.canaux : [];
  if (!ordre.length) return `<p class="meta">Aucun canal préféré. Le téléphone n’est pas exigé.</p>`;
  const noms = ordre.map((id) => libelleCanalContact(id, nomOrganismeCourrier(), articleOrganismeCourrier()));
  return `<p>Canaux préférés : ${echapper(noms.join(", "))}.</p>`;
}

function panneauCanaux(personne) {
  const ordre = canauxContact(personne);
  const lignes = ordre.map((id, index) => {
    const nom = libelleCanalContact(id, nomOrganismeCourrier(), articleOrganismeCourrier());
    return `<li class="canal-ligne"><strong>${index + 1}. ${echapper(nom)}</strong><span class="canal-boutons"><button type="button" class="btn" data-canal="${echapper(id)}" data-canal-action="monter">Monter</button><button type="button" class="btn" data-canal="${echapper(id)}" data-canal-action="descendre">Descendre</button><button type="button" class="btn" data-canal="${echapper(id)}" data-canal-action="retirer">Retirer</button></span></li>`;
  }).join("");
  const restants = CANAUX_CONTACT.filter(([id]) => !ordre.includes(id));
  const ajouter = restants.map(([id]) => `<button type="button" class="btn" data-canal="${echapper(id)}" data-canal-action="ajouter">Ajouter ${echapper(libelleCanalContact(id, nomOrganismeCourrier(), articleOrganismeCourrier()))}</button>`).join("");
  return `<section class="panel" id="comment-me-joindre"><h2>Comment me joindre</h2><ol class="canaux-liste">${lignes || `<li><p class="empty-state">Aucun canal choisi.</p></li>`}</ol>${ajouter ? `<div class="actions canaux-ajouter">${ajouter}</div>` : ""}</section>`;
}

function panneauAttestationResidence() {
  return `<article class="panel"><h2>Attestation de résidence</h2><p>Spécimen à imprimer ou à montrer au comptoir de Services Québec ou de l’Office municipal d’habitation.</p><div class="actions"><button type="button" class="btn primary" data-attestation-residence>Voir l’attestation de résidence</button></div></article>`;
}

function ficheFormulaire(fiche) {
  return `<details class="panel fiche-formulaire" id="demarche-${echapper(fiche.id)}">
    <summary><span class="fiche-resume"><strong>${echapper(fiche.court)}</strong><span class="meta">${echapper(fiche.sert)}</span></span></summary>
    <div class="fiche-corps">
      <dl class="fiche-champs">
        <div><dt>Sans adresse fixe</dt><dd>${echapper(fiche.sansAdresse)}</dd></div>
        <div><dt>Comment faire</dt><dd>${echapper(fiche.voie)}</dd></div>
        <div><dt>Coût et délai</dt><dd>${echapper(fiche.delai)}</dd></div>
        <div><dt>Qui s’en occupe</dt><dd>${echapper(fiche.organisme)}</dd></div>
      </dl>
      <p class="meta">Nom officiel : ${echapper(fiche.titre)}</p>
      <a class="btn lien-officiel" href="${echapper(fiche.href)}" target="_blank" rel="noopener noreferrer">Ouvrir le site officiel<span class="sr-only"> (nouvel onglet)</span></a>
    </div>
  </details>`;
}

function vueFormulaires() {
  const groupes = THEMES_FORMULAIRES.map(([theme, titre]) => {
    const fiches = FORMULAIRES_QC.filter((fiche) => fiche.theme === theme);
    if (!fiches.length) return "";
    return `<section class="section groupe-formulaires" aria-labelledby="theme-${theme}"><h2 id="theme-${theme}">${echapper(titre)}</h2><div class="pile">${fiches.map(ficheFormulaire).join("")}</div></section>`;
  }).join("");
  return `<div class="formulaires-page flux-duo">
    ${groupes}
  </div>`;
}

// Une colonne de lecture : la même largeur maximale pour toutes les pages d’une seule colonne.
function colonneLecture(html) {
  return `<div class="colonne-lecture">${html}</div>`;
}

let billetSelectionne = "";

function sourceBillets(role) {
  const source = [];
  const gens = role === "membre" ? [membreDemo()] : personnes;
  for (const personne of gens) {
    for (const billet of billetsPersonne(personne)) {
      // Un billet « Pour moi » d’un intervenant ne paraît jamais dans les questions de l’usager.
      if (role === "membre" && billet.pour === "moi") continue;
      if (role === "intervenant" && !billetPourOrganisme(billet, scenario.organisme.nom)) continue;
      source.push({ personne, billet });
    }
  }
  return source;
}

function vueSupport(role) {
  const route = lireRoute();
  if (role === "membre" && route.sous === "nouvelle") return colonneLecture(formulaireBillet("membre"));
  if (role === "membre") etapeQuestionMembre = 0;
  const source = sourceBillets(role);
  if (role === "membre") {
    // Demi-écran : la liste, ou la question ouverte. Avec la place : la liste à gauche, la question à droite.
    const trouve = route.sous ? billetVisiblePour(personnes, route.sous, role, scenario.membreDemo) : null;
    const valide = trouve && trouve.billet.pour !== "moi" ? trouve : null;
    if (route.sous && !valide) return colonneLecture(`<p class="notice">Cette question est introuvable.</p><p class="fil"><a href="#/membre/support">Retour à mes questions</a></p>`);
    // Rien de choisi, rien à droite (sur tout appareil) : pas de question ouverte d’office.
    const choisi = valide;
    billetSelectionne = choisi?.billet.id || "";
    const droite = choisi ? filBillet(choisi.billet, role, { integre: true }) : (source.length ? "" : `<p class="empty-state">Tu n’as posé aucune question.</p>`);
    return `<div class="support-equipe support-membre" data-billet-ouvert="${valide ? "true" : "false"}">
      <div class="support-equipe-tete"><section class="panel aide-question" aria-labelledby="aide-question-titre">
        <div>
          <h2 id="aide-question-titre">Une question ?</h2>
        </div>
        <a class="btn primary btn-question" href="#/membre/support/nouvelle">Poser une question</a>
      </section></div>
      <div class="support-equipe-colonnes">
        <div class="support-equipe-liste"><h2 class="titre-liste-billets">Mes questions</h2>${listeBillets(role, source)}</div>
        <div class="support-equipe-billet">${droite}</div>
      </div>
    </div>`;
  }
  // Intervenant : la liste d’abord ; à l’ordinateur, la liste à gauche et le billet choisi à droite.
  const trouve = route.sous ? source.find(({ billet }) => billet.id === route.sous) : null;
  const choisi = trouve;
  billetSelectionne = choisi?.billet.id || "";
  const droite = choisi
    ? filBillet(choisi.billet, role, { integre: true })
    : (route.sous ? `<p class="empty-state">Ce billet est introuvable.</p>` : "");
  return `<div class="support-equipe" data-billet-ouvert="${trouve ? "true" : "false"}">
    <div class="support-equipe-colonnes">
      <div class="support-equipe-liste">${listeBillets(role, source, assistantBilletIntervenant())}</div>
      <div class="support-equipe-billet">${droite}</div>
    </div>
  </div>`;
}

function vueMessages(personne, sous, id, vocal = "", suite = []) {
  const canal = sous || "courriel";
  // Les messages vocaux sont « écoutés » quand on ouvre la messagerie vocale, pas le téléphone.
  // Un lien profond ne marque comme lu que le message visé.
  if (canal === "telephone" && etatTelephone(id, suite).onglet === "messagerie" && !etatTelephone(id, suite).clavier && !etatTelephone(id, suite).numero) {
    const change = vocal ? marquerVocalLu(personne, vocal) : marquerVocauxLus(personne);
    if (change) sauvegarder();
    return vueTelephone(personne, id, vocal, suite);
  }
  if (canal === "textos" && id && id !== "nouveau") {
    const marque = marquerConversationLue(personnes, personne.id, id);
    if (marque.change) sauvegarder();
  }
  // Chaque canal a sa propre entrée dans le menu : plus d’onglets ici, la place va au contenu.
  if (canal === "telephone") return vueTelephone(personne, id, vocal, suite);
  if (canal === "textos") return vueTextos(personne);
  return vueCourrielMembre(personne, id);
}

function vuePapiers(role, sous, cible = null) {
  const base = role === "membre" ? "#/membre/papiers" : `#/intervenant/personnes/${cible?.id || ""}/papiers`;
  const bruts = role === "membre"
    ? [
      // Le total du menu se retrouve ici, réparti par onglet : enveloppes au Courrier, pièces au Coffre-fort.
      { ...ongletSegment("courrier", "Courrier", `${base}/courrier`, "courrier"), compteur: aVoirPapiers(membreDemo()).enveloppes, compteurLibelle: "à retirer" },
      { ...ongletSegment("documents", "Coffre-fort", `${base}/documents`, "documents"), compteur: aVoirPapiers(membreDemo()).pieces, compteurLibelle: "à renouveler" },
      ongletSegment("formulaires", "Formulaires", `${base}/formulaires`, "demarches"),
    ]
    : [
      ongletSegment("courrier", "Courrier", `${base}/courrier`, "courrier"),
      ongletSegment("documents", "Coffre-fort", `${base}/documents`, "documents"),
    ].filter((onglet) => ongletsPapiersAutorises(cible, intervenantCourant(), optionsDossier(cible)).includes(onglet.id));
  const onglets = ongletsPapiersVisibles(bruts, reglagesDemo);
  if (!onglets.length) return `<p class="notice">Ce module est masqué.</p>`;
  const courant = onglets.some((onglet) => onglet.id === sous) ? sous : onglets[0].id;
  let corps = "";
  if (courant === "formulaires") corps = vueFormulaires();
  else if (courant === "documents" && coffreOuvert !== role) corps = htmlCoffreVerrouille(role);
  else if (role === "membre") corps = courant === "courrier" ? vueCourrierMembre(membreDemo()) : vueDocumentsMembre(membreDemo());
  else if (courant === "documents") corps = vueDocumentsIntervenant(cible);
  else corps = vueCourrierIntervenant(cible);
  const avisCoffre = coffreOuvert === role
    ? `<p class="notice coffre-statut" role="status">Coffre-fort ouvert. Il se referme dès que ${role === "membre" ? "tu en sors" : "vous en sortez"}.</p>`
    : "";
  return blocSegments({ libelle: "Courrier et documents", onglets, actif: courant, panneauId: "panneau-papiers" }, `${avisCoffre}${corps}`);
}

// Petit écran : l’en-tête fait office de barre d’application. Nouveau message et conversation portent leur propre titre.
function titreMobileTextos(route) {
  if (route.role !== "membre" || route.vue !== "messages" || route.sous !== "textos" || !route.id || !telephoneMateriel()) return "";
  if (route.id === "nouveau") return "Nouveau message";
  return assurerConversations(membreDemo()).find((conversation) => conversation.id === route.id)?.nom || "";
}

// Petit écran : la rédaction porte son titre dans l’en-tête ; la liste et la lecture gardent « Courriel ».
function titreMobileCourriel(route) {
  if (route.role !== "membre" || route.vue !== "messages" || route.sous !== "courriel" || !telephoneMateriel()) return "";
  const mode = route.id === "nouveau" ? "nouveau" : courrielUi.composition?.mode;
  return { nouveau: "Nouveau courriel", reponse: "Répondre", transfert: "Transférer", brouillon: "Brouillon" }[mode] || "";
}

function titreTelephone(route) {
  const etat = etatTelephone(route.id, route.suite || []);
  if (etat.numero) return "Mon numéro";
  if (etat.contactMode === "nouveau") return "Créer un contact";
  if (etat.contactMode === "modifier") return "Modifier le contact";
  if (etat.contactMode === "fiche") {
    const contact = contactsPourRole(membreDemo(), "membre").find((item) => item.id === etat.contactId);
    return contact?.nom || "Contact";
  }
  return "Téléphone";
}

function titreDe(route) {
  if (!routeValide(route)) return "Page introuvable";
  if (route.role === "membre") {
    const personne = membreDemo();
    return {
      accueil: `Bonjour ${personne.prenom}`,
      messages: route.sous === "telephone" ? titreTelephone(route) : { textos: "Messagerie texte" }[route.sous] || "Courriel",
      papiers: "Courrier et documents",
      agenda: "Agenda",
      demarches: "Démarches",
      actions: "Actions à prendre",
      parcours: route.sous === "echelle" ? "Sur quoi repose cette échelle" : "Mon parcours",
      acces: route.sous === "signer" ? "Lire et signer" : route.sous === "renouveler" ? "Renouveler" : route.sous === "journal" ? "Journal" : "Accès",
      ressources: "Ressources",
      support: route.sous === "nouvelle" ? "Poser une question" : route.sous && billetVisiblePour(personnes, route.sous, "membre", membreDemo().id) ? `Demande ${route.sous}` : "Support",
    }[route.vue];
  }
  if (route.vue === "personnes" && route.id) {
    // Le nom de l’usager vit dans le bandeau de l’en-tête ; le titre nomme la partie du dossier.
    if (!trouverPersonne(personnes, route.id)) return "Usager introuvable";
    if (route.sous === "avis") return "Courriel d’avis";
    return (PARTIES_DOSSIER.find((partie) => partie[3] === (route.sous || "")) || PARTIES_DOSSIER[0])[1];
  }
  return {
    tableau: "Usagers",
    formulaires: "Formulaires",
    ressources: "Ressources",
    parcours: "Sur quoi repose cette échelle",
    support: route.sous && trouverBillet(personnes, route.sous) ? `Billet ${route.sous}` : "Support",
  }[route.vue];
}

function corpsDe(route) {
  if (!routeValide(route)) return vueInconnue(route.role);
  const masque = avisModule(route.vue, reglagesDemo, route.sous || "");
  if (masque) return `<p class="notice">${masque}</p>`;
  if (route.role === "membre") {
    const personne = membreDemo();
    const etatCompte = personne.cycleVie?.etat;
    if (etatCompte === "desactive" || etatCompte === "archive") {
      return htmlCompteSuspendu(etatCompte, panneauRecuperation(personne, "membre", { sansTitre: true }));
    }
    if (route.vue === "accueil") return vueAccueil(personne);
    if (route.vue === "messages") return vueMessages(personne, route.sous, route.id, route.vocal, route.suite || []);
    if (route.vue === "papiers") return vuePapiers("membre", route.sous);
    if (route.vue === "agenda") return vueAgendaMembre();
    if (route.vue === "demarches") return vueDemarchesMembre(personne);
    if (route.vue === "actions") return vueActionsMembre(personne);
    if (route.vue === "parcours") return route.sous === "echelle" ? htmlEchelle("#/membre/parcours") : vueParcoursMembre(personne);
    if (route.vue === "acces") return vueAccesMembre(personne);
    if (route.vue === "ressources") return vuePres("membre");
    if (route.vue === "support") return vueSupport("membre");
    return vueInconnue("membre");
  }
  if (route.vue === "tableau") return vueTableau();
  if (route.vue === "personnes") return vueDossier(route);
  if (route.vue === "formulaires") return vueFormulaires();
  if (route.vue === "ressources") return vuePres("intervenant");
  if (route.vue === "support") return vueSupport("intervenant");
  if (route.vue === "parcours") return htmlEchelle("#/intervenant/tableau", "intervenant");
  return vueInconnue("intervenant");
}

function ouvrirRetraitAcces() {
  const boite = document.getElementById("retirer-acces");
  const caseCompris = document.getElementById("retirer-compris");
  const confirmer = document.getElementById("retirer-confirmer");
  caseCompris.checked = false;
  confirmer.disabled = true;
  if (!boite.open) boite.showModal();
}

function confirmerRetraitAcces() {
  const caseCompris = document.getElementById("retirer-compris");
  if (!caseCompris.checked) return;
  const personne = membreDemo();
  const resultat = retirerTousLesAcces(
    personnes,
    personne.id,
    momentDemo(scenario),
    `Retiré par ${personne.prenom}`,
  );
  document.getElementById("retirer-acces").close();
  if (!resultat.ok) return;
  sauvegarder();
  afficher({ focus: "aide-generale" });
  toast("Accès retirés. Vos rendez-vous sont toujours là.");
}

function majSelecteur(role) {
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) {
    const actif = bouton.dataset.basculer === role;
    bouton.setAttribute("aria-checked", actif ? "true" : "false");
    bouton.tabIndex = actif ? 0 : -1;
  }
}

function lireThemeEnregistre() {
  try {
    return localStorage.getItem("unira-theme");
  } catch {
    return null;
  }
}

function majTheme() {
  const sombre = document.documentElement.classList.contains("dark");
  const bouton = document.getElementById("theme");
  const libelle = libelleTheme(sombre);
  if (bouton) {
    bouton.setAttribute("aria-pressed", sombre ? "true" : "false");
    bouton.setAttribute("aria-label", libelle);
    bouton.setAttribute("title", libelle);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", couleurNavigateur(sombre));
}

function poserTheme(sombre, enregistrer) {
  const racine = document.documentElement;
  racine.classList.add("theme-fige");
  racine.classList.toggle("dark", sombre);
  if (enregistrer) {
    try { localStorage.setItem("unira-theme", sombre ? "sombre" : "clair"); } catch { /* le choix reste pour cette visite */ }
  }
  majTheme();
  void racine.offsetWidth;
  requestAnimationFrame(() => racine.classList.remove("theme-fige"));
}

function appliquerThemeSysteme() {
  const enregistre = lireThemeEnregistre();
  if (themeEnregistre(enregistre)) return;
  const sombre = themeSombre({
    enregistre,
    prefereSombre: window.matchMedia("(prefers-color-scheme: dark)").matches,
  });
  poserTheme(sombre, false);
}

const CANAUX_NAV = {
  courriel: ["courriel non lu", "courriels non lus"],
  textos: ["conversation non lue", "conversations non lues"],
  telephone: ["message vocal non lu", "messages vocaux non lus"],
};

// Menu de l’espace intervenant, tiers et organisme : un groupe pour le dossier de l’usager choisi
// (son nom en titre, seulement ce qu’il a partagé), un groupe pour l’organisme (usagers, support).
function groupesNavigationIntervenant(route) {
  const groupes = [];
  const personne = route.vue === "personnes" && route.id ? trouverPersonne(personnes, route.id) : null;
  if (personne) {
    const actuelle = (PARTIES_DOSSIER.find((partie) => partie[3] === (route.sous === "avis" ? "" : route.sous || "")) || PARTIES_DOSSIER[0])[0];
    const comptes = classerAcces(personne);
    const enAttente = comptes.attente.length + (comptes.aSigner?.length || 0);
    groupes.push({
      dossier: true,
      titre: nomComplet(personne),
      court: personne.prenom,
      symbole: "personnes",
      entrees: entreesDossierToutes(personne, intervenantCourant(), optionsDossier(personne)).map((entree) => ({
        vue: entree.id,
        bloque: entree.bloque,
        libelle: entree.libelle,
        symbole: entree.symbole,
        chemin: entree.chemin,
        actuel: entree.id === actuelle,
        attente: entree.id === "acces" ? enAttente : 0,
        etiquette: ` demande${enAttente > 1 ? "s" : ""} en attente`,
      })),
    });
  }
  const courant = route.vue === "personnes" ? "" : route.vue;
  groupes.push({
    dossier: false,
    titre: scenario.organisme.nom,
    court: "Équipe",
    symbole: "organisme",
    entrees: navigationVisible(NAV.intervenant, reglagesDemo).map(([vue, libelle, symbole, chemin]) => {
      const attente = vue === "support" ? nombreBilletsOuverts("intervenant") : 0;
      return {
        vue,
        libelle,
        symbole,
        chemin: chemin || vue,
        actuel: vue === (courant === "personnes" ? "tableau" : courant),
        attente,
        etiquette: ` billet${attente > 1 ? "s" : ""} ouvert${attente > 1 ? "s" : ""}`,
      };
    }),
  });
  return groupes;
}

// Barre de gauche : seulement les modules principaux, le reste sous « Plus ».
// Ordre de priorité pour l’usager : ce qui demande une réponse (Actions à prendre), ses messages
// (courriel, textos, téléphone), ses papiers, puis ses rendez-vous. Démarches, Parcours, Accès,
// Ressources et Support passent sous Plus. Côté équipe : le dossier, ses papiers et ses démarches (l’agenda
// est en tête de la page Dossier) ; le reste du dossier sous Plus ; Usagers, Formulaires et Support restent.
const MENU_PRINCIPAUX = {
  membre: ["accueil", "actions", "agenda", "courriel", "textos", "telephone", "papiers"],
  dossier: ["dossier", "papiers", "demarches"],
};

function separerMenu(cle, entrees) {
  const ordre = MENU_PRINCIPAUX[cle];
  if (!ordre) return { principaux: entrees, reste: [] };
  return {
    principaux: entrees.filter((entree) => ordre.includes(entree.vue)),
    reste: entrees.filter((entree) => !ordre.includes(entree.vue)),
  };
}

function htmlMenuPlus(role, identifiant, reste) {
  if (!reste.length) return "";
  const total = reste.reduce((somme, entree) => somme + (entree.attente || 0), 0);
  const actif = reste.some((entree) => entree.actuel);
  const badge = total ? `<span class="nav-badge">${total}<span class="sr-only"> en attente dans Plus</span></span>` : "";
  const lignes = reste.map((entree) => {
    const compteur = entree.attente ? `<span slot="end" class="nav-badge">${entree.attente}<span class="sr-only">${echapper(entree.etiquette || "")}</span></span>` : "";
    return `<md-menu-item href="#/${role}/${echapper(entree.chemin)}"${entree.actuel ? ' selected aria-current="page"' : ""}><span slot="start" class="nav-plus-icone">${icone(entree.symbole)}</span><div slot="headline">${echapper(entree.libelle)}</div>${compteur}</md-menu-item>`;
  }).join("");
  return `<button type="button" class="nav-plus${actif ? " nav-plus-actif" : ""}" id="${identifiant}" data-menu-ouvrir="${identifiant}-menu" aria-haspopup="menu" aria-expanded="false" title="Plus">${icone("plus")}<span class="nav-libelle">Plus</span><span class="nav-court">Plus</span>${badge}</button>
    <md-menu class="nav-plus-menu" id="${identifiant}-menu" anchor="${identifiant}" positioning="popover" anchor-corner="end-end" menu-corner="end-start" aria-label="Autres modules">${lignes}</md-menu>`;
}

function lienNavigation(role, entree) {
  const actuel = entree.actuel ? ' aria-current="page"' : "";
  const badge = entree.attente
    ? `<span class="nav-badge">${entree.attente}<span class="sr-only">${entree.etiquette}</span></span>`
    : "";
  const libelle = entree.libelle;
  const court = libelleCourt(entree.vue, libelle);
  const cadenas = entree.bloque
    ? `<span class="nav-cadenas" aria-hidden="true">${icone("coffre")}</span><span class="sr-only"> (accès non accordé)</span>`
    : "";
  return `<a href="#/${role}/${entree.chemin}"${actuel}${entree.bloque ? ' class="nav-bloque"' : ""} title="${echapper(libelle)}">${icone(entree.symbole)}<span class="nav-libelle">${echapper(libelle)}</span><span class="nav-court">${echapper(court)}</span>${cadenas}${badge}</a>`;
}

// Ordinateur : tous les modules visibles, principaux d’abord, puis secondaires, sans séparateur.
// « Plus » seulement si la hauteur manque (mesure après le rendu). Le téléphone garde « Plus » dans sa barre.
function htmlMenuBureau(principaux, reste, role, identifiant) {
  if (!reste.length) return principaux.map((entree) => lienNavigation(role, entree)).join("");
  return `<div class="nav-tout">${principaux.map((entree) => lienNavigation(role, entree)).join("")}${reste.map((entree) => lienNavigation(role, entree)).join("")}</div>`
    + `<div class="nav-replie">${principaux.map((entree) => lienNavigation(role, entree)).join("")}${htmlMenuPlus(role, identifiant, reste)}</div>`;
}

let mesureMenuPrevue = false;
function mesurerMenuBureau() {
  if (mesureMenuPrevue) return;
  mesureMenuPrevue = true;
  requestAnimationFrame(() => {
    mesureMenuPrevue = false;
    const navigation = document.getElementById("admin-nav");
    if (!navigation) return;
    for (const bloc of navigation.querySelectorAll(".nav-tout, .nav-replie")) bloc.hidden = false;
    const manque = navigation.scrollHeight > navigation.clientHeight + 1;
    for (const bloc of navigation.querySelectorAll(manque ? ".nav-tout" : ".nav-replie")) bloc.hidden = true;
  });
}
window.addEventListener("resize", mesurerMenuBureau);

let menuPlusBranche = false;
const etatMenuPlus = new WeakMap();
// « Plus » : un menu Material ancré au bouton. Le clic sur le bouton ferme le menu s’il était ouvert.
function preparerMenuPlus() {
  if (document.querySelector("md-menu") && !customElements.get("md-menu")) chargerMateriel(true);
  if (menuPlusBranche) return;
  menuPlusBranche = true;
  document.addEventListener("pointerdown", (event) => {
    const bouton = event.target.closest?.("[data-menu-ouvrir]");
    if (bouton) etatMenuPlus.set(bouton, Boolean(document.getElementById(bouton.dataset.menuOuvrir)?.open));
  }, true);
  document.addEventListener("click", async (event) => {
    const bouton = event.target.closest?.("[data-menu-ouvrir]");
    if (!bouton) return;
    await customElements.whenDefined("md-menu");
    const menu = document.getElementById(bouton.dataset.menuOuvrir);
    if (!menu) return;
    const etaitOuvert = etatMenuPlus.has(bouton) ? etatMenuPlus.get(bouton) : menu.open;
    etatMenuPlus.delete(bouton);
    menu.open = !etaitOuvert;
    bouton.setAttribute("aria-expanded", String(menu.open));
  });
  document.addEventListener("closed", (event) => {
    const menu = event.target;
    if (menu?.matches?.("md-menu[anchor]")) document.getElementById(menu.getAttribute("anchor"))?.setAttribute("aria-expanded", "false");
  }, true);
}

function remplirNavigation(route) {
  let courant = route.role === "intervenant" && (route.vue === "tableau" || route.vue === "personnes")
    ? "tableau"
    : (routeValide(route) ? route.vue : "");
  if (route.role === "membre" && route.vue === "messages") courant = route.sous || "courriel";
  const navigation = document.getElementById("admin-nav");
  const nonLus = route.role === "membre" && membreDemo() ? compterCanauxNonLus(membreDemo()) : {};
  const elementsMobile = [];
  if (route.role === "intervenant") {
    const groupes = groupesNavigationIntervenant(route);
    navigation.innerHTML = groupes.map((groupe, index) => {
      const titreId = `nav-groupe-${index}`;
      const { principaux, reste } = separerMenu(groupe.dossier ? "dossier" : "equipe", groupe.entrees);
      const liens = htmlMenuBureau(principaux, reste, "intervenant", `nav-plus-${index}`);
      for (const entree of groupe.entrees) {
        elementsMobile.push({ role: "intervenant", vue: entree.vue, libelle: entree.libelle, symbole: entree.symbole, chemin: entree.chemin, attente: entree.attente, etiquette: entree.etiquette.trim(), actuel: entree.actuel, groupe: groupe.titre, dossier: groupe.dossier });
      }
      return `<div class="nav-groupe${groupe.dossier ? " nav-groupe-dossier" : ""}" role="group" aria-labelledby="${titreId}">
        <p class="nav-groupe-titre" id="${titreId}">${icone(groupe.symbole)}<span class="nav-libelle">${echapper(groupe.titre)}</span><span class="nav-court">${echapper(groupe.court)}</span></p>
        ${liens}
      </div>`;
    }).join("");
  } else {
    const entreesMembre = navigationVisible(NAV[route.role], reglagesDemo).map(([vue, libelle, symbole, chemin]) => {
      const canal = CANAUX_NAV[vue];
      const papiers = vue === "papiers" && route.role === "membre" ? aVoirPapiers(membreDemo()) : null;
      const attente = canal ? (nonLus[vue] || 0) : papiers ? papiers.total : vue === "actions" ? nombreADecider(membreDemo()) : vue === "support" ? nombreBilletsOuverts(route.role) : 0;
      const etiquette = canal
        ? ` ${attente > 1 ? canal[1] : canal[0]}`
        : papiers
        ? ` à voir (${papiers.etiquette})`
        : vue === "support"
        ? ` demande${attente > 1 ? "s" : ""} ouverte${attente > 1 ? "s" : ""}`
        : ` action${attente > 1 ? "s" : ""} à prendre`;
      const entree = { vue, libelle, symbole, chemin: chemin || vue, attente, etiquette, actuel: vue === courant };
      elementsMobile.push({ role: route.role, ...entree, etiquette: etiquette.trim() });
      return entree;
    });
    const { principaux, reste } = separerMenu(route.role, entreesMembre);
    navigation.innerHTML = htmlMenuBureau(principaux, reste, route.role, "nav-plus-0");
  }
  preparerMenuPlus();
  mesurerMenuBureau();
  // Téléphone : la même liste, en barre d’onglets et en grille « Plus ».
  rendreBarreMobile(route.role, elementsMobile, icone, { retourForce: redactionMobileOuverte(route) });
  const etatContact = route.role === "membre" && route.vue === "messages" && route.sous === "telephone"
    ? etatTelephone(route.id, route.suite || [])
    : null;
  // Formulaire : Annuler remplace la flèche, pour ne pas avoir deux façons de partir.
  if (etatContact && (etatContact.contactMode === "nouveau" || etatContact.contactMode === "modifier")) {
    const retour = document.getElementById("retour-ecran");
    if (retour) retour.hidden = true;
  }
  const qui = document.getElementById("feuille-qui");
  if (qui) qui.textContent = document.getElementById("marque-mobile")?.textContent || "";
  const lienCourant = navigation.querySelector("[aria-current='page']");
  requestAnimationFrame(() => {
    if (lienCourant) calerMenu(navigation, lienCourant);
    indiceDefilement(navigation);
  });
  navigation.addEventListener("scroll", () => indiceDefilement(navigation), { passive: true });
}

function calerMenu(navigation, lien) {
  const marge = 16;
  const max = Math.max(0, navigation.scrollWidth - navigation.clientWidth);
  const cadre = navigation.getBoundingClientRect();
  const boite = lien.getBoundingClientRect();
  let scroll = navigation.scrollLeft;
  if (boite.left < cadre.left + marge) scroll -= cadre.left + marge - boite.left;
  else if (boite.right > cadre.right - marge) scroll += boite.right - (cadre.right - marge);
  navigation.scrollLeft = Math.min(max, Math.max(0, scroll));
  masquerOngletCoupe(navigation, lien, max);
}

function masquerOngletCoupe(navigation, lien, max) {
  for (let essai = 0; essai < 8; essai += 1) {
    const cadre = navigation.getBoundingClientRect();
    const coupe = [...navigation.querySelectorAll("a")].find((candidat) => {
      if (candidat === lien) return false;
      const place = candidat.getBoundingClientRect();
      return place.left < cadre.left - 0.5 && place.right > cadre.left + 0.5;
    });
    if (!coupe) return;
    const place = coupe.getBoundingClientRect();
    const delta = place.right - cadre.left + 6;
    const prochain = navigation.scrollLeft + delta;
    if (prochain > max + 1) return;
    const actif = lien.getBoundingClientRect();
    if (actif.left - delta < cadre.left - 1) return;
    if (actif.right - delta > cadre.right - 1) return;
    navigation.scrollLeft = prochain;
  }
}

function indiceDefilement(navigation) {
  const cadre = navigation.getBoundingClientRect();
  const liens = [...navigation.querySelectorAll("a")];
  const premier = liens[0]?.getBoundingClientRect();
  const dernier = liens.at(-1)?.getBoundingClientRect();
  const partiel = liens.find((lien) => {
    const place = lien.getBoundingClientRect();
    return place.left < cadre.right - 8 && place.right > cadre.right + 4;
  });
  const resteADroite = Boolean(dernier && dernier.right > cadre.right + 4);
  const coupe = partiel
    ? Math.ceil(cadre.right - partiel.getBoundingClientRect().left)
    : (resteADroite ? 16 : 0);
  navigation.style.setProperty("--coupe-droite", `${coupe}px`);
  navigation.classList.toggle("defile-gauche", Boolean(premier && premier.right < cadre.left - 2));
  navigation.classList.toggle("defile-droite", resteADroite);
}

let toastAction = null;
function toast(texte, action = null) {
  const zone = document.getElementById("toast");
  zone.textContent = texte;
  toastAction = action;
  zone.classList.toggle("avec-action", Boolean(action));
  if (action) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "toast-action";
    bouton.dataset.toastAction = "1";
    bouton.textContent = action.libelle;
    zone.append(bouton);
  }
  zone.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { zone.classList.remove("visible"); toastAction = null; }, action ? 7000 : 4200);
}

// Le décompte de session s’arrête pendant un appel et pendant la rédaction d’un message.
function raisonPauseSession() {
  if (appelUi && appelUi.phase === "encours") return "appel";
  // Code QR affiché ou photo en cours : la personne a le téléphone en main, pas la souris. Seulement
  // si le panneau est vraiment à l’écran : coffre quitté ou « Ajouter un document » replié, la pause
  // tombe (sinon la session restait ouverte sans rien montrer).
  const panneau = document.getElementById("identite");
  // À l’étape « Transfert » (3), la photo est arrivée : la personne est revenue à l’ordinateur, pas de pause.
  if (identiteUi.ouvert && identiteUi.etape < 3 && panneau && panneau.getClientRects().length) return "numerisation";
  const main = document.getElementById("admin-main");
  if (!main) return "";
  const champs = main.querySelectorAll("textarea, #courriel-composer input[name=\"objet\"], #courriel-composer input[name=\"destinataire\"]");
  for (const champ of champs) {
    if (String(champ.value || "").trim()) return "redaction";
  }
  return "";
}

function figerDates(html) {
  // Le texte d’une zone de saisie reste tel quel : on n’y glisse pas de balises.
  return String(html).split(/(<textarea\b[\s\S]*?<\/textarea>)/).map((bout) => (
    bout.startsWith("<textarea") ? bout : figerDatesHorsSaisie(bout)
  )).join("");
}

function figerDatesHorsSaisie(html) {
  return html.replace(/>([^<]*)</g, (morceau, texte) => {
    if (!/\d{4}[-\u2011]\d{2}[-\u2011]\d{2}/.test(texte)) return morceau;
    const protege = texte.replace(
      /(\d{4})[-\u2011](\d{2})[-\u2011](\d{2})/g,
      '<span class="date">$1\u2011$2\u2011$3</span>',
    );
    return `>${protege}<`;
  });
}

function reduitMouvement() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function nomConsultante() {
  return `${scenario.intervenant.prenom} ${scenario.intervenant.nom}`;
}

function journaliserVues(route) {
  if (!scenario || route.role !== "intervenant") return;
  // Les consultations ne s’inscrivent que pour l’usager du dossier ouvert, et si son coffre-fort est ouvert.
  const ouvert = route.vue === "personnes" && route.id ? trouverPersonne(personnes, route.id) : null;
  const cibles = ouvert && route.sous === "papiers" && route.suite === "documents" && autorise(ouvert, "coffre")
    ? [ouvert]
    : [];
  const moment = momentDemo(scenario);
  const qui = nomConsultante();
  let change = false;
  for (const personne of cibles) {
    for (const document of personne.documents) {
      const resultat = noterConsultation(personnes, personne.id, document.id, moment, qui);
      if (resultat.ajoute) change = true;
    }
  }
  if (change) sauvegarder();
}

function afficherSortie() {
  document.body.dataset.vue = "fermee";
  document.body.dataset.ecran = "";
  const titreEl = document.getElementById("titre");
  // « Cacher l’écran » ne ferme pas la session : l’écran caché ne parle jamais de fermeture.
  titreEl.textContent = "Écran caché";
  titreEl.classList.remove("titre-accueil", "titre-comme-menu");
  document.title = "Écran caché — Unira";
  document.getElementById("marque-laterale").textContent = "";
  document.getElementById("marque-mobile").textContent = "";
  document.getElementById("admin-nav").innerHTML = "";
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) bouton.disabled = true;
  document.getElementById("admin-main").innerHTML = `<div class="ecran-cache"><button type="button" class="btn primary" id="reprendre">Afficher</button></div>`;
  titreEl.focus({ preventScroll: true });
}

// En-tête du Téléphone (petit écran) : le numéro de la personne sous le titre, à la place de la pastille « Mon numéro ».
function majSousTitre(route) {
  const lien = document.getElementById("titre-sous");
  if (!lien) return;
  const etat = route.role === "membre" && route.vue === "messages" && route.sous === "telephone" ? etatTelephone(route.id, route.suite || []) : null;
  const visible = Boolean(etat) && !etat.clavier && !etat.numero && !etat.contactMode;
  lien.hidden = !visible;
  lien.innerHTML = visible
    ? `<span>Mon numéro</span> <span class="titre-sous-numero">${echapper(formaterNumeroNA(membreDemo()?.numero || ""))}</span>`
    : "";
}

// Bouton Clavier (Material) : étendu en haut de la liste et en remontant, réduit en rond en descendant.
// Sous 360 px il reste rond : étendu, il toucherait les boutons d’appel des Contacts.
let dernierDefilement = 0;
function peindreBoutonClavier(enDefilement = false) {
  const cadre = document.querySelector(".admin-cadre");
  const y = cadre ? cadre.scrollTop : 0;
  if (enDefilement && Math.abs(y - dernierDefilement) < 6) return;
  const descend = enDefilement && y > dernierDefilement;
  dernierDefilement = y;
  const assezLarge = window.matchMedia("(min-width: 22.5rem)").matches;
  // Grand texte : le bouton est dans la page, il garde son libellé.
  const etendu = document.documentElement.classList.contains("texte-agrandi") || (assezLarge && (y < 24 || !descend));
  const bouton = document.querySelector(".tel-bouton-clavier, .msg-bouton-nouveau");
  if (!bouton) return;
  if (etendu) bouton.setAttribute("label", bouton.dataset.libelle || "Clavier");
  else bouton.removeAttribute("label");
}

/* ---------- Messagerie (petit écran) : destinataire en pastille, saisie ancrée, clavier virtuel ---------- */

function majEnvoiMessage(form) {
  const bouton = form?.querySelector(".msg-envoyer");
  if (!bouton) return;
  const texte = String(form.elements.texte?.value || "").trim();
  const destinataire = form.dataset.action === "texto-nouveau"
    ? Boolean(form.elements.contact?.value || String(form.elements.destinataire?.value || "").trim())
    : true;
  bouton.disabled = !(texte && destinataire);
}

function ajusterSaisie(textarea) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 128)}px`;
}

function filtrerContactsMessage(form) {
  const question = String(form.elements.destinataire?.value || "").trim().toLocaleLowerCase("fr");
  for (const ligne of form.querySelectorAll(".msg-contact")) ligne.hidden = Boolean(question) && !ligne.dataset.recherche.includes(question);
}

// La pastille remplace le champ quand un contact est choisi, ou qu’un nom ou un numéro est validé.
function peindreDestinataire(focusTexte = false) {
  const form = document.querySelector(".msg-nouveau");
  if (!form) return;
  const champ = form.elements.destinataire;
  const contact = form.elements.contact;
  const nom = String(champ.value || "").trim();
  const pastille = Boolean((contact.value || champ.dataset.pastille) && nom);
  const zone = form.querySelector(".msg-pastilles");
  const deja = zone.querySelector("md-input-chip")?.getAttribute("label");
  if (pastille && deja !== nom) zone.innerHTML = `<md-input-chip class="msg-pastille" label="${echapper(nom)}" aria-label-remove="Retirer ${echapper(nom)}" remove-only></md-input-chip>`;
  if (!pastille) zone.innerHTML = "";
  zone.hidden = !pastille;
  champ.hidden = pastille;
  form.querySelector(".msg-contacts").hidden = pastille;
  if (!pastille) filtrerContactsMessage(form);
  majEnvoiMessage(form);
  if (focusTexte && pastille) document.getElementById("texte-nouveau")?.focus();
}

function retirerDestinataire() {
  const form = document.querySelector(".msg-nouveau");
  if (!form) return;
  form.elements.contact.value = "";
  form.elements.destinataire.value = "";
  delete form.elements.destinataire.dataset.pastille;
  texteUi.contactId = "";
  peindreDestinataire();
  form.elements.destinataire.focus();
  brouillonDiffere();
}

function validerDestinataire(form) {
  const champ = form.elements.destinataire;
  const texte = String(champ.value || "").trim();
  if (!texte) return;
  const visibles = [...form.querySelectorAll(".msg-contact")].filter((ligne) => !ligne.hidden);
  if (visibles.length === 1) {
    form.elements.contact.value = visibles[0].dataset.choisirContact;
    champ.value = visibles[0].dataset.contactNom;
  } else champ.dataset.pastille = "1";
  peindreDestinataire(true);
  brouillonDiffere();
}

// Menus Material Web (Durée) : le module se charge à la demande, sur tout écran.
// S’il ne se charge pas, un menu natif prend la place, avec les mêmes options.
function preparerSelectsMateriel() {
  const menus = [...document.querySelectorAll("md-outlined-select")];
  if (!menus.length || customElements.get("md-outlined-select")) return;
  chargerMateriel(true).then((charge) => {
    if (charge) return;
    for (const menu of menus) {
      const natif = document.createElement("select");
      natif.id = menu.id;
      natif.name = menu.getAttribute("name") || "";
      natif.setAttribute("aria-label", menu.getAttribute("label") || "");
      for (const option of menu.querySelectorAll("md-select-option")) {
        const item = document.createElement("option");
        item.value = option.getAttribute("value") || "";
        item.textContent = option.textContent.trim();
        item.selected = option.hasAttribute("selected");
        natif.append(item);
      }
      menu.replaceWith(natif);
    }
  });
}

// Relance d’un accès expiré : les modules de l’ancien accès sont déjà cochés.
function precocherRelance() {
  const form = document.getElementById("form-consentement");
  const ancienId = form?.elements?.renouvelle?.value;
  if (!ancienId) return;
  const personne = trouverPersonne(personnes, form.elements.personne?.value || "");
  const ancien = listeAcces(personne || {}).find((item) => item.id === ancienId);
  if (!ancien) return;
  let derniere = null;
  for (const id of modulesDeAcces(ancien)) {
    const caseModule = form.querySelector(`input[data-acces-standard][value="${CSS.escape(id)}"]`);
    if (caseModule) { caseModule.checked = true; derniere = caseModule; }
  }
  if (derniere) appliquerAccesComplet(derniere);
}

function preparerMessagerieMateriel() {
  for (const form of document.querySelectorAll(".msg-materiel")) {
    ajusterSaisie(form.elements.texte);
    majEnvoiMessage(form);
  }
  peindreDestinataire();
  if (document.querySelector(".msg-fil")) {
    document.querySelector(".msg-fil .bulles")?.scrollTo({ top: 1e7, behavior: "instant" });
  }
}

// Hauteur visible : --ecran-hauteur suit visualViewport (et 100dvh en repli).
// Pendant la saisie, la barre du bas s’efface. Si le navigateur ne rétrécit pas la page
// (iOS ignore interactive-widget=resizes-content), --clavier-recouvrement complète le bas.
function majClavierVirtuel() {
  const vv = window.visualViewport;
  const actif = document.activeElement;
  const saisie = Boolean(actif?.closest?.(".msg-materiel, .courriel-materiel")) && /^(INPUT|TEXTAREA)$/.test(actif.tagName);
  document.body.classList.toggle("clavier-ouvert", saisie);
  const hauteur = vv ? Math.round(vv.height) : window.innerHeight;
  document.documentElement.style.setProperty("--ecran-hauteur", `${hauteur}px`);
  document.documentElement.style.setProperty("--ecran-decalage", `${vv ? Math.round(vv.offsetTop) : 0}px`);
  // La coquille suit déjà le visualViewport : pas de recouvrement supplémentaire, qui doublerait la marge.
  document.documentElement.style.setProperty("--clavier-recouvrement", "0px");
  if (document.querySelector(".msg-fil")) {
    document.querySelector(".msg-fil .bulles")?.scrollTo({ top: 1e7, behavior: "instant" });
  }
}

// Modules lus par l’intervenant à l’écran : chaque lecture permise s’inscrit au journal de l’usager.
function lecturesDeLaRoute(route) {
  if (route.role !== "intervenant") return [];
  const tous = (module) => personnes.map((personne) => [personne.id, module]);
  if (route.vue === "personnes") {
    if (route.sous === "demarches") return tous("demarches");
    if (!route.id) return [];
    if (route.sous === "parcours") return [[route.id, "demarches"]];
    if (route.sous === "avis") return [];
    return ["coffre", "agenda", "demarches", "courriel", "textos", "telephone"].map((module) => [route.id, module]);
  }
  if (route.vue === "papiers") {
    if (route.sous === "documents") return tous("coffre");
    if (route.sous === "courriel") return tous("courriel");
    if (route.sous === "courrier") return tous("courrier");
  }
  if (route.vue === "agenda") return tous("agenda");
  return [];
}

function journaliserLectures(route) {
  const moi = intervenantCourant();
  const moment = momentDemo(scenario);
  let ecrit = false;
  for (const [personneId, module] of lecturesDeLaRoute(route)) {
    const resultat = consulterModule(personnes, personneId, module, moi, moment);
    if (resultat.ok && resultat.entree) ecrit = true;
  }
  if (ecrit) sauvegarder();
}

function afficher(options = {}) {
  if (sortieEnCours) return;
  // Le formulaire va être remplacé : ce qui est tapé part d’abord dans les brouillons.
  enregistrerBrouillonCourant();
  document.getElementById("apercu")?.close();
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) bouton.disabled = false;
  if (sessionFermee()) {
    afficherSortie();
    return;
  }
  const route = lireRoute();
  // Ancienne adresse d’un module sans usager, ou un seul usager possible : on ramène à l’adresse du choix.
  if (route.role === "intervenant" && route.redirige) {
    history.replaceState(history.state, "", `${location.pathname}${location.search}#/intervenant/tableau`);
  }
  if (route.role === "intervenant" && route.vue === "tableau" && personnes.length === 1) {
    history.replaceState(history.state, "", `${location.pathname}${location.search}#/intervenant/personnes/${personnes[0].id}`);
    afficher(options);
    return;
  }
  if (route.role === "membre") noterConnexionMembre();
  if (!(route.role === "intervenant" && route.vue === "personnes" && route.sous === "demarches")) {
    demarcheEnEdition = "";
    demarcheARetirer = "";
    ajoutDemarcheOuvert = false;
  }
  journaliserVues(route);
  const titre = titreMobileTextos(route) || titreMobileCourriel(route) || titreDe(route);
  document.body.dataset.vue = route.role;
  document.body.dataset.ecran = routeValide(route) ? route.vue : "";
  const titreEl = document.getElementById("titre");
  titreEl.textContent = titre;
  titreEl.classList.toggle("titre-accueil", route.role === "membre" && route.vue === "accueil");
  const libelleMenu = route.role === "intervenant" && route.vue === "personnes"
    ? (PARTIES_DOSSIER.some((partie) => partie[1] === titre) ? titre : "")
    : NAV[route.role].find(([vue]) => vue === route.vue)?.[1];
  titreEl.classList.toggle("titre-comme-menu", libelleMenu === titre);
  document.title = `${titre} — Unira`;
  const marque = route.role === "membre" ? nomComplet(membreDemo()) : `Espace intervenant · ${nomIntervenant()}`;
  document.getElementById("marque-laterale").textContent = marque;
  document.getElementById("marque-mobile").textContent = marque;
  majSelecteur(route.role);
  peindreBandeauUsager(route);
  // Un autre usager : l’agenda repart d’aujourd’hui, rien ne reste du dossier précédent.
  const idDossier = route.role === "intervenant" && route.vue === "personnes" ? route.id : "";
  if (idDossier !== dossierPrecedent) {
    dossierPrecedent = idDossier;
    agenda = { mois: "", jour: "", evenement: "", personne: "", mode: "liste", fenetre: null };
  }
  // Le contenu d’abord (il marque ce qui est lu), puis le menu et ses compteurs.
  arreterLectureVocale();
  document.getElementById("admin-main").innerHTML = figerDates(corpsDe(route));
  appliquerAuxChamps(document.getElementById("admin-main"));
  reprendreSaisies();
  ameliorerSelects(document.getElementById("admin-main"));
  placerMaconnerie(document.getElementById("admin-main"));
  if (ficheAOuvrir && routeAgenda()) {
    const id = ficheAOuvrir;
    ficheAOuvrir = "";
    ouvrirFenetreAgenda({ type: "evenement", id });
  } else {
    ficheAOuvrir = "";
    peindreFenetreAgenda();
  }
  // Rappel de l’accueil : la fenêtre s’ouvre par-dessus ; à sa fermeture, l’état suit.
  const fenetreRappel = document.getElementById("rappel-fenetre");
  if (fenetreRappel && !fenetreRappel.open) {
    fenetreRappel.showModal();
    fenetreRappel.addEventListener("close", () => {
      if (!apercuCal.ajout) return;
      apercuCal = { ...apercuCal, ajout: false };
      afficher({ focus: "cal-ajout" });
    }, { once: true });
  }
  ajusterCalendrierAccueil();
  journaliserLectures(route);
  document.body.dataset.canal = route.role === "membre" && route.vue === "messages" ? (route.sous || "courriel") : "";
  remplirNavigation(route);
  synchroniserReglageSources();
  majSousTitre(route);
  peindreBoutonClavier();
  preparerMessagerieMateriel();
  preparerSelectsMateriel();
  if (document.querySelector("md-dialog") && !customElements.get("md-dialog")) chargerMateriel(true);
  precocherRelance();
  preparerRepertoire211();
  if (route.sous === "telephone" && route.vocal) {
    const ligne = document.querySelector(`[data-vocal="${CSS.escape(route.vocal)}"]`);
    if (ligne) {
      const lecture = ligne.querySelector("[data-lire-vocal]");
      lecture?.focus({ preventScroll: true });
      ligne.scrollIntoView({ block: "start", behavior: reduitMouvement() ? "auto" : "smooth" });
    }
  }
  majClavierVirtuel();
  preparerCanevasSignature();
  const bulles = document.querySelector(".bulles");
  if (bulles) bulles.scrollTop = bulles.scrollHeight;
  majPuceAudio();
  // Courriel : le curseur attend au-dessus de la signature (la sélection reste quand le champ prend le focus).
  const corpsCourriel = document.getElementById("texte-courriel");
  if (corpsCourriel && corpsCourriel.value.startsWith("\n\n-- \n") && document.activeElement !== corpsCourriel) corpsCourriel.setSelectionRange(0, 0);
  // Courriel en demi-écran : le tiroir des dossiers s’aligne sur la boîte de courriel (même haut, même bas).
  document.getElementById("courriel-dossiers")?.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    const boite = document.querySelector(".courriel-app")?.getBoundingClientRect();
    if (!boite) return;
    const haut = Math.max(8, boite.top);
    const bas = Math.min(window.innerHeight - 8, boite.bottom);
    event.target.style.setProperty("--tiroir-haut", `${Math.round(haut)}px`);
    event.target.style.setProperty("--tiroir-hauteur", `${Math.round(Math.max(240, bas - haut))}px`);
    event.target.style.setProperty("--tiroir-gauche", `${Math.round(Math.max(8, boite.left))}px`);
  });
  // Le tiroir reste ouvert pendant qu’on crée ou renomme un dossier.
  const tiroirCourriel = document.querySelector("#courriel-dossiers[popover][data-garder-ouvert]");
  if (tiroirCourriel && !window.matchMedia("(min-width: 75rem)").matches) {
    try { tiroirCourriel.showPopover(); } catch { /* déjà ouvert */ }
  }
  const focus = options.focus || (route.sous === "consentements" ? "qui-voit-quoi" : "");
  if (focus === "onglet-courant") {
    const onglet = document.querySelector("#admin-main [role='tab'][aria-selected='true'], #admin-main md-primary-tab[active]");
    // Un composant Material n’accepte le focus qu’une fois son premier rendu terminé.
    if (onglet?.updateComplete) onglet.updateComplete.then(() => onglet.focus({ preventScroll: true }));
    else onglet?.focus({ preventScroll: true });
    garderFocusSelecteur = false;
    placerMaconnerie(document.getElementById("admin-main"));
    return;
  }
  if (focus && !garderFocusSelecteur) {
    let cible = document.getElementById(focus);
    // Une cible repliée ou retirée de l’écran : on garde l’utilisateur près de l’endroit où il était.
    if ((!cible || !cible.getClientRects().length) && options.repli) {
      cible = options.repli.map((id) => document.getElementById(id)).find((item) => item?.getClientRects().length) || document.getElementById("titre");
    }
    if (cible) {
      const naturel = /^(A|BUTTON|INPUT|TEXTAREA|SELECT)$/.test(cible.tagName);
      if (!naturel) cible.tabIndex = -1;
      cible.focus({ preventScroll: true });
      if (focus === "titre") window.scrollTo({ top: 0, behavior: reduitMouvement() ? "auto" : "smooth" });
      else cible.scrollIntoView({ block: "center", behavior: reduitMouvement() ? "auto" : "smooth" });
    }
  }
  garderFocusSelecteur = false;
  placerMaconnerie(document.getElementById("admin-main"));
}

function sauvegarder() {
  if (posteOublie) return;
  ecrirePersonnes(personnes, stockage, scenario?.aujourdhui || "");
}

// Les brouillons de courriel passent tous par cette interface (js/brouillons-store.js).
function brouillonsStore() {
  return creerBrouillonsStore({ personnes: () => personnes, personneId: scenario.membreDemo, sauvegarder, stockage });
}

// Envoi groupé des brouillons : en démo il n’y a pas de serveur, donc rien ne part (voir CHANTIERS.md).
async function synchroniserBrouillons() {
  if (!scenario || !personnes.length) return;
  await brouillonsStore().synchroniser(null);
}

// Redaction petit écran ouverte : la flèche de l’en-tête sert à la fermer.
function redactionMobileOuverte() {
  return Boolean(document.querySelector(".courriel-redaction"));
}

// Lit le formulaire de courriel ouvert et l’enregistre en brouillon (tout de suite, sans attendre).
// Appelé à la saisie, avant chaque rendu, avant la déconnexion automatique ou volontaire.
let minuterieBrouillon = 0;
function enregistrerBrouillonCourant() {
  window.clearTimeout(minuterieBrouillon);
  garderSaisies();
  const form = document.getElementById("courriel-composer");
  if (!form || form.dataset.envoye || form.dataset.ferme || !scenario || !personnes.length) return null;
  const donnees = new FormData(form);
  // Petit écran : une réponse ou un transfert que l’on n’a pas touché n’est pas un brouillon.
  if (form.classList.contains("courriel-redaction") && !form.dataset.modifie && !donnees.get("brouillon") && ["reponse", "transfert"].includes(String(donnees.get("mode")))) {
    return { ok: true, vide: true, brouillon: null };
  }
  const resultat = brouillonsStore().enregistrer({
    id: donnees.get("brouillon"),
    destinataire: donnees.get("destinataire"),
    objet: donnees.get("objet"),
    // La signature seule n’est pas un brouillon.
    texte: corpsSansSignature(donnees.get("texte"), membreDemo()) ? donnees.get("texte") : "",
    fil: donnees.get("fil"),
    enReponseA: donnees.get("enReponseA"),
    mode: donnees.get("mode"),
    source: donnees.get("source"),
  }, momentDemo(scenario));
  if (!resultat.ok) return null;
  const champ = form.querySelector("[name=brouillon]");
  const id = resultat.brouillon?.id || "";
  if (champ) champ.value = id;
  if (courrielUi.composition) {
    if (id) courrielUi.composition.brouillonId = id;
    else delete courrielUi.composition.brouillonId;
  }
  const etat = form.querySelector("#brouillon-etat");
  if (etat && form.classList.contains("courriel-redaction")) {
    // Petit écran : « Brouillon enregistré », ou rien quand tout est vide.
    etat.textContent = resultat.brouillon ? "Brouillon enregistré" : "";
  } else if (etat && resultat.brouillon && resultat.change) {
    etat.textContent = `Brouillon enregistré à ${formaterHeure(resultat.brouillon.heure)}`;
  }
  const compte = document.querySelector('[data-dossier-courriel="brouillons"] .compte-dossier');
  if (compte) compte.textContent = String((membreDemo()?.brouillons || []).length);
  return resultat;
}

/* ---------- Brouillons de saisie : textos, Support (voir brouillons-saisie.js) ---------- */

function formulairesSaisie() {
  return [...document.querySelectorAll("#admin-main form[data-action]")].filter((form) => CHAMPS_SAISIE[form.dataset.action]);
}

// Formulaires dont on garde chaque champ changé (réponse du parcours, contact, rappel, consentement), en silence.
function formulairesComplets() {
  return [...document.querySelectorAll("#admin-main form[data-action]")].filter((form) => FORMULAIRES_COMPLETS.includes(form.dataset.action));
}

function heureMaintenant() {
  const maintenant = new Date();
  return `${String(maintenant.getHours()).padStart(2, "0")}:${String(maintenant.getMinutes()).padStart(2, "0")}`;
}

function etatSaisie(form, cle, texte) {
  let etat = [...document.querySelectorAll(".brouillon-saisie-etat")].find((element) => element.dataset.brouillonPour === cle);
  if (!texte) {
    etat?.remove();
    return;
  }
  if (!etat) {
    etat = document.createElement("p");
    etat.className = "meta brouillon-saisie-etat";
    etat.dataset.brouillonPour = cle;
    etat.setAttribute("role", "status");
    form.insertAdjacentElement("afterend", etat);
  }
  etat.innerHTML = `${echapper(texte)} <button type="button" class="lien-texte" data-effacer-saisie="${echapper(cle)}">Effacer le brouillon</button>`;
}

// Garde ce qui est tapé dans les textos et le Support. Appelé à la frappe (avec un
// court délai), avant chaque changement d’écran, et avant toute déconnexion.
function garderSaisies() {
  if (!scenario || posteOublie) return;
  const role = lireRoute().role;
  for (const form of formulairesSaisie()) {
    // Seulement ce qui a été tapé : un message ouvert sans changement n’est pas un brouillon.
    if (form.dataset.envoye || !form.dataset.modifie) continue;
    const cle = cleDeFormulaire(form, role);
    const resultat = garderBrouillon(stockage, cle, form.dataset.action, champsDe(form), heureMaintenant());
    if (!resultat.change) continue;
    etatSaisie(form, cle, resultat.brouillon ? `Brouillon enregistré à ${formaterHeure(resultat.brouillon.heure)}.` : "");
  }
  for (const form of formulairesComplets()) {
    if (form.dataset.envoye || !form.dataset.modifie) continue;
    garderFormulaire(stockage, cleFormulaireComplet(form, role), form, heureMaintenant());
  }
}

// Après un rendu : le brouillon revient dans le formulaire qui lui correspond.
function reprendreSaisies() {
  const role = lireRoute().role;
  for (const form of formulairesSaisie()) {
    const cle = cleDeFormulaire(form, role);
    const brouillon = brouillonDe(stockage, cle);
    if (!brouillon) continue;
    reprendreBrouillon(form, brouillon);
    form.dataset.modifie = "1";
    etatSaisie(form, cle, `Brouillon repris (enregistré à ${formaterHeure(brouillon.heure)}).`);
  }
  for (const form of formulairesComplets()) {
    const touches = reprendreFormulaire(form, brouillonDe(stockage, cleFormulaireComplet(form, role)));
    if (!touches.length) continue;
    form.dataset.modifie = "1";
    // « Autre », panneaux du consentement : l’écran réagit comme si la personne venait de choisir.
    for (const champ of touches) if (champ.type === "checkbox" || champ.type === "radio") champ.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function brouillonDiffere() {
  window.clearTimeout(minuterieBrouillon);
  const form = document.getElementById("courriel-composer");
  if (form?.classList.contains("courriel-redaction")) {
    form.dataset.modifie = "1";
    // Petit écran : « Enregistrement… » pendant la pause, puis « Brouillon enregistré ».
    const etat = form.querySelector("#brouillon-etat");
    const rempli = ["destinataire", "objet"].some((nom) => String(form.elements[nom]?.value || "").trim()) || Boolean(corpsSansSignature(form.elements.texte?.value, membreDemo()));
    if (etat) etat.textContent = rempli ? "Enregistrement…" : etat.textContent;
    minuterieBrouillon = window.setTimeout(enregistrerBrouillonCourant, DELAI_ENREGISTREMENT_MS);
    return;
  }
  minuterieBrouillon = window.setTimeout(enregistrerBrouillonCourant, 700);
}

function montrerErreur(form, message, selecteur) {
  const zone = form.querySelector(".field-error");
  const champ = form.querySelector(selecteur || "textarea, input");
  if (zone) {
    zone.hidden = false;
    zone.setAttribute("role", "alert");
    zone.textContent = message;
  }
  if (champ) {
    champ.setAttribute("aria-invalid", "true");
    if (zone?.id) champ.setAttribute("aria-describedby", zone.id);
    champ.focus();
  }
}

function basculer(role) {
  if (role === "admin") {
    location.assign("/admin");
    return;
  }
  if (role !== "membre" && role !== "intervenant") return;
  const route = lireRoute();
  if (route.role === role && routeValide(route)) return;
  const chemin = vueCorrespondante(role, route);
  const cible = `#/${role}/${chemin}`;
  if (location.hash !== cible) location.hash = cible;
  afficher({ focus: garderFocusSelecteur ? null : "titre" });
}

// Au-delà de QUOTA_ENVOIS destinataires dans la journée, chaque envoi passe par l’antirobot.
// Le défi est signé et vérifié par le serveur (/captcha, /courriel/verification). Dans une
// copie locale sans serveur, une simple confirmation tient lieu de démonstration.
let altchaCharge = null;

function chargerAltcha() {
  if (!altchaCharge) {
    if (!document.querySelector('link[href="/vendor/altcha/altcha.css"]')) {
      const feuille = document.createElement("link");
      feuille.rel = "stylesheet";
      feuille.href = "/vendor/altcha/altcha.css";
      document.head.append(feuille);
    }
    altchaCharge = chargerAltchaClassique();
  }
  return altchaCharge;
}

async function serveurAntirobot() {
  try {
    const reponse = await fetch("/captcha", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!reponse.ok) return false;
    const donnees = await reponse.json();
    return typeof donnees?.challenge === "string";
  } catch {
    return false;
  }
}

const CHAINES_ALTCHA_ENVOI = {
  label: "Je ne suis pas un robot",
  verifying: "Vérification…",
  verified: "Vérifié",
  error: "Échec de la vérification. Réessayez.",
  expired: "La vérification a expiré. Réessayez.",
  verificationRequired: "Vérification requise.",
  waitAlert: "",
};

function envoyerApresVerification(form) {
  form.dataset.verifie = "1";
  if (typeof form.requestSubmit === "function") form.requestSubmit();
  else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
}

async function demanderVerificationEnvoi(form) {
  // Toujours un défi neuf : une solution déjà utilisée ne vaut plus rien.
  form.querySelector(".verif-envoi")?.remove();
  const bloc = document.createElement("div");
  bloc.className = "verif-envoi";
  bloc.setAttribute("role", "group");
  bloc.setAttribute("aria-labelledby", "verif-envoi-titre");
  bloc.innerHTML = `<p id="verif-envoi-titre"><strong>Confirmez cet envoi.</strong></p>
    <p class="meta">Plus de ${QUOTA_ENVOIS} destinataires aujourd’hui.</p>
    <p class="meta" data-verif-etat tabindex="-1" role="status">Préparation de la vérification…</p>
    <div data-verif-zone></div>`;
  const barre = form.querySelector(".brouillon-etat") || form.firstElementChild;
  barre.after(bloc);
  const etat = bloc.querySelector("[data-verif-etat]");
  const zone = bloc.querySelector("[data-verif-zone]");
  etat.focus();
  const serveur = await serveurAntirobot();
  if (!serveur || !(await chargerAltcha())) {
    etat.textContent = "Copie locale : la vérification antirobot se fait sur le serveur de la démo.";
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "btn primary";
    bouton.textContent = "Confirmer l’envoi";
    bouton.addEventListener("click", () => envoyerApresVerification(form));
    zone.append(bouton);
    return;
  }
  etat.textContent = "Vérification automatique en cours. Ça prend quelques secondes.";
  const widget = document.createElement("altcha-widget");
  widget.setAttribute("auto", "onload");
  widget.setAttribute("challengeurl", "/captcha");
  widget.setAttribute("workerurl", `${location.origin}/vendor/altcha/worker.js`);
  widget.setAttribute("workers", "1");
  widget.setAttribute("hidefooter", "");
  widget.setAttribute("hidelogo", "");
  widget.setAttribute("name", "altcha");
  widget.setAttribute("strings", JSON.stringify(CHAINES_ALTCHA_ENVOI));
  widget.addEventListener("statechange", async (evenement) => {
    if (evenement.detail?.state !== "verified") return;
    try {
      const reponse = await fetch("/courriel/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ altcha: evenement.detail.payload }),
      });
      const donnees = await reponse.json().catch(() => ({}));
      if (!reponse.ok || donnees.ok !== true) throw new Error("refus");
      etat.textContent = "Vérifié. Envoi du courriel…";
      envoyerApresVerification(form);
    } catch {
      etat.textContent = "La vérification n’a pas abouti. Réessayez.";
      widget.reset?.();
    }
  });
  zone.append(widget);
}

function messageErreurCourriel(erreur) {
  if (erreur === "adresse") return "Indique une adresse de courriel valide. Sépare les adresses par une virgule.";
  if (erreur === "destinataires") return `Maximum ${QUOTA_DESTINATAIRES} destinataires par courriel.`;
  if (erreur === "plafond") return `Limite du jour atteinte (${PLAFOND_ENVOIS} destinataires). Pour protéger ton adresse, les envois reprennent demain. Tu peux encore recevoir des courriels et écrire à ton intervenante.`;
  if (erreur === "verification") return "Pour protéger ton adresse, confirme cet envoi ci-dessous.";
  return "Écris un objet et un message.";
}

// Dans un navigateur (ordinateur public possible), rien de personnel ne reste après la session.
function oublierSurCePoste() {
  if (estAppliDocument()) return;
  posteOublie = true;
  effacerDonneesPoste(localStorage, sessionStorage);
}

// À la déconnexion : dernier envoi groupé des brouillons, puis la copie locale part (le téléphone peut être partagé).
async function effacerBrouillonsLocaux() {
  try { await synchroniserBrouillons(); } catch { /* la copie locale part quand même */ }
  if (scenario) brouillonsStore().effacerLocal();
}

async function deconnecter() {
  enregistrerBrouillonCourant();
  oublierSurCePoste();
  await effacerBrouillonsLocaux();
  try {
    const reponse = await fetch("/deconnexion", { method: "POST", redirect: "manual" });
    if (reponse.status === 404 || reponse.status === 405 || reponse.status === 501) {
      toast("La déconnexion serveur n’est pas active dans cette copie locale.");
      return;
    }
    // Dans l’application installée, se déconnecter mène à l’écran du NIP.
    location.assign(destinationFermeture() || "/connexion");
  } catch {
    toast("La déconnexion serveur n’est pas active dans cette copie locale.");
  }
}

/** Pose l’image de la face en cours, puis mesure sa qualité sur place (rien n’est envoyé). */
function poserFaceScan(image) {
  const cle = identiteUi.etape === 1 ? "recto" : "verso";
  identiteUi[cle] = image;
  delete identiteUi.qualite[cle];
  afficher({ focus: "identite" });
  analyserImage(image).then((resultat) => {
    if (!resultat || identiteUi[cle] !== image) return;
    identiteUi.qualite[cle] = avisQualite(resultat.problemes, { vous: identiteUi.vous });
    afficher({ focus: "identite" });
  });
}

function imageSpecimen(face) {
  // Dessinée en 1280 × 800 : la taille d’une vraie photo lisible, pour que l’avis de qualité soit juste.
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "#f7f4ef";
  ctx.fillRect(0, 0, 640, 400);
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 584, 344);
  ctx.fillStyle = "#1c1917";
  ctx.font = "700 36px sans-serif";
  ctx.fillText(face === "verso" ? "VERSO" : "RECTO", 56, 110);
  ctx.font = "24px sans-serif";
  ctx.fillText("Spécimen fictif", 56, 168);
  ctx.fillText("Pièce d’identité", 56, 210);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function imageSansMetadonnees(fichier) {
  return new Promise((resolve) => {
    if (!fichier || !String(fichier.type).startsWith("image/")) {
      resolve("");
      return;
    }
    const url = URL.createObjectURL(fichier);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const largeur = Math.min(image.width || 640, 800);
      const hauteur = Math.max(1, Math.round((image.height || 400) * (largeur / (image.width || largeur))));
      canvas.width = largeur;
      canvas.height = hauteur;
      canvas.getContext("2d").drawImage(image, 0, 0, largeur, hauteur);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    image.src = url;
  });
}

function assurerJeton() {
  if (!jetonValide(identiteUi.jeton)) identiteUi.jeton = creerJetonIdentite();
  preparerRelais();
}

/*
 * Relais réel (functions/lib/numerisation.js) : le code QR devient un lien vers /numeriser, avec le
 * jeton et une clé neuve dans le fragment. L’ordinateur réserve l’empreinte du jeton, puis guette
 * la photo chiffrée. Sans serveur (copie locale), le code reste et « Simuler » fait la démonstration.
 */
async function preparerRelais() {
  const jeton = identiteUi.jeton?.jeton;
  if (!jeton || identiteUi.relaisPour === jeton) return;
  identiteUi.relaisPour = jeton;
  // Le temps de réserver le code : « Préparation du code… », jamais un code qui ne mène nulle part.
  identiteUi.relaisEtat = "attente";
  try {
    const cle = await genererCle();
    const id = await empreinteJeton(jeton);
    if (identiteUi.jeton?.jeton !== jeton) return;
    identiteUi.cle = cle;
    identiteUi.adresse = adresseNumerisation(location.origin, jeton, cle, identiteUi.vous, identiteUi.reprendre, depotCourant().type);
    const reponse = await fetch("/api/numerisation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    identiteUi.relaisId = reponse.ok ? id : "";
    // Chaque code réservé reste écouté pendant toute sa vie sur le serveur (10 minutes), même quand
    // le code affiché se renouvelle : la personne qui l’a déjà scanné peut prendre son temps.
    if (reponse.ok) identiteUi.relais = [...(identiteUi.relais || []), { id, cle, expire: Date.now() + DUREE_RELAIS_MS }];
    identiteUi.relaisEtat = reponse.ok ? "pret" : "absent";
  } catch {
    identiteUi.relaisId = "";
    identiteUi.relaisEtat = "absent";
  }
  if (identiteUi.ouvert && identiteUi.etape === 0) afficher({ focus: "identite" });
}

// Même durée que le serveur (functions/lib/numerisation.js, DUREE_RELAIS_MS).
const DUREE_RELAIS_MS = 10 * 60 * 1000;

// Replier « Ajouter un document » pendant que le code QR est affiché, c’est le fermer : sinon le
// prochain rafraîchissement le rouvrirait, et la pause de session tiendrait sans raison.
document.addEventListener("click", (event) => {
  const resume = event.target.closest?.("#depot-replie > summary");
  // Le clic arrive avant le changement : ouvert maintenant, donc on replie.
  if (!resume?.parentElement.open) return;
  // Replié : la prochaine ouverture repart de « Quel document ? ».
  const enCours = depotCourant().etape > 1;
  depotUi = DEPOT_VIDE();
  if (!identiteUi.ouvert || identiteUi.etape !== 0) {
    if (enCours) setTimeout(() => {
      afficher();
      document.querySelector("#depot-replie > summary")?.focus();
    }, 0);
    return;
  }
  identiteUi = { ...SCAN_VIDE(), jeton: identiteUi.jeton };
  // Après le repli : le formulaire retrouve « Scanner avec mon téléphone » au lieu du vieux code.
  setTimeout(() => {
    afficher();
    document.querySelector("#depot-replie > summary")?.focus();
  }, 0);
}, true);

let relaisEnCours = false;
let tourRelais = 0;
async function guetterRelais() {
  if (relaisEnCours || !identiteUi.ouvert || identiteUi.etape !== 0) return;
  identiteUi.relais = (identiteUi.relais || []).filter((r) => r.expire > Date.now());
  if (!identiteUi.relais.length) return;
  relaisEnCours = true;
  const etat = identiteUi;
  try {
    // Tous les codes encore valides : l’actuel et ceux déjà affichés (peut-être scannés).
    let recu = null;
    for (const relais of etat.relais) {
      const reponse = await fetch(`/api/numerisation?id=${encodeURIComponent(relais.id)}`, { cache: "no-store" });
      const corps = reponse.ok ? await reponse.json() : null;
      if (corps?.pret) { recu = { relais, donnees: corps.donnees }; break; }
    }
    if (recu && identiteUi === etat) {
      const { recto, verso, seule, lecture } = await dechiffrer(recu.relais.cle, recu.donnees);
      // Date d’expiration lue sur le téléphone (rien d’autre n’en vient) : proposée à l’étape 3, à vérifier.
      const lue = typeof lecture?.expiration === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(lecture.expiration) ? lecture.expiration : "";
      if (seule !== "verso") identiteUi.expirationLue = lue;
      identiteUi.relais = identiteUi.relais.filter((r) => r !== recu.relais);
      const image = (texte) => (typeof texte === "string" && texte.startsWith("data:image/") ? texte : "");
      if (seule === "recto" || seule === "verso") {
        // Une face reprise : l’autre reste telle quelle.
        const nouvelle = image(seule === "recto" ? recto : verso);
        if (nouvelle) { identiteUi[seule] = nouvelle; delete identiteUi.qualite[seule]; }
      } else {
        identiteUi.recto = image(recto);
        identiteUi.verso = image(verso);
      }
      identiteUi.reprendre = "";
      identiteUi.relaisId = "";
      identiteUi.etape = identiteUi.recto ? 3 : 0;
      afficher({ focus: "identite" });
      toast(identiteUi.vous ? "Photo reçue du téléphone. Vérifiez-la, puis confirmez." : "Photo reçue du téléphone. Vérifie-la, puis confirme.");
      for (const face of ["recto", "verso"]) {
        const photo = identiteUi[face];
        if (!photo) continue;
        analyserImage(photo).then((resultat) => {
          if (!resultat || identiteUi[face] !== photo) return;
          identiteUi.qualite[face] = avisQualite(resultat.problemes, { vous: identiteUi.vous });
          afficher({ focus: "identite" });
        });
      }
    }
  } catch {
    // Réseau ou clé : on réessaie au prochain tour ; le bouton « Simuler » reste disponible.
  } finally {
    relaisEnCours = false;
  }
}

async function rendrePagePdf() {
  if (!pdfEtat.doc) return;
  const page = await pdfEtat.doc.getPage(pdfEtat.page);
  const viewport = page.getViewport({ scale: pdfEtat.zoom });
  const canvas = document.getElementById("pdf-canvas");
  const contexte = canvas.getContext("2d", { alpha: false });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvasContext: contexte, viewport }).promise;
  const nombre = document.getElementById("pdf-page");
  if (nombre) nombre.textContent = `${pdfEtat.page} / ${pdfEtat.doc.numPages}`;
}

function octetsDataUrl(url) {
  const base64 = String(url).split(",")[1] || "";
  const binaire = atob(base64);
  const octets = new Uint8Array(binaire.length);
  for (let indice = 0; indice < binaire.length; indice += 1) octets[indice] = binaire.charCodeAt(indice);
  return octets;
}

function documentLocal(personneId, documentId) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne || depotVerrouille(personne)) return null;
  const document = (personne.documents || []).find((item) => item.id === documentId && item.contenuLocal);
  return document ? { personne, document } : null;
}

function telechargerDocumentLocal(personneId, documentId) {
  const trouve = documentLocal(personneId, documentId);
  if (!trouve) return;
  const lien = document.createElement("a");
  lien.href = trouve.document.contenuLocal;
  lien.download = trouve.document.fichier || "consentement.pdf";
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
}

async function ouvrirPdf(url, titre, nomFichier) {
  const boite = document.getElementById("pdf");
  document.getElementById("pdf-titre").textContent = titre || "Document";
  const lien = document.getElementById("pdf-telecharger");
  lien.href = url;
  const nom = nomFichier || (String(url).startsWith("data:") ? "document.pdf" : (url.split("/").pop() || "document.pdf"));
  lien.setAttribute("download", nom);
  pdfEtat.url = url;
  pdfEtat.page = 1;
  pdfEtat.zoom = 1.15;
  if (!boite.open) boite.showModal();
  try {
    if (pdfEtat.doc) await pdfEtat.doc.destroy().catch(() => {});
    const source = String(url).startsWith("data:") ? { data: octetsDataUrl(url) } : { url };
    const pdfjs = await pdfjsPret();
    const tache = pdfjs.getDocument({
      ...source,
      standardFontDataUrl: POLICE_PDF,
      isEvalSupported: false,
    });
    pdfEtat.doc = await tache.promise;
    await rendrePagePdf();
  } catch {
    document.getElementById("pdf-page").textContent = "Lecture impossible";
  }
}

function ouvrirVisio(url, titre) {
  const boite = document.getElementById("visio");
  document.getElementById("visio-titre").textContent = titre || "Salle d’attente";
  document.getElementById("visio-lien").textContent = url;
  document.getElementById("visio-micro").setAttribute("aria-pressed", "true");
  document.getElementById("visio-camera").setAttribute("aria-pressed", "true");
  document.getElementById("visio-apercu").classList.remove("fermee");
  if (!boite.open) boite.showModal();
}

function basculerMedia(bouton, cible) {
  const actif = bouton.getAttribute("aria-pressed") !== "true";
  bouton.setAttribute("aria-pressed", actif ? "true" : "false");
  if (cible) cible.classList.toggle("fermee", !actif);
}

function arreterAppelMinuteries() {
  if (appelMinuterie) clearTimeout(appelMinuterie);
  if (appelHorloge) clearInterval(appelHorloge);
  appelMinuterie = 0;
  appelHorloge = 0;
}

function peindreAppel(maintenant = Date.now()) {
  const corps = document.getElementById("appel-plein-corps");
  const boite = document.getElementById("appel-plein");
  if (!corps || !boite || !appelUi) return;
  // Le contenu est redessiné : le bouton qui avait le focus le retrouve.
  const actif = document.activeElement;
  const attributFocus = actif?.closest?.("#appel-plein")
    ? ["data-appel-muet", "data-appel-clavier", "data-appel-hautparleur", "data-appel-reduire"].find((nom) => actif.hasAttribute(nom))
    : "";
  const focusAvant = attributFocus ? `[${attributFocus}]` : "";
  corps.innerHTML = htmlAppelPlein(appelUi, maintenant);
  // Ordinateur : fenêtre d’appel flottante, non modale ; on garde la main sur le reste d’Unira.
  // Téléphone : plein écran, modal.
  const flottant = window.matchMedia("(min-width: 48rem) and (min-height: 32rem)").matches;
  boite.classList.toggle("appel-flottant", flottant);
  if (!boite.open) {
    if (flottant) boite.show();
    else boite.showModal();
    // Le focus va sur le nom, pas sur Raccrocher : une touche Entrée ne coupe pas l’appel par accident.
    document.getElementById("appel-plein-titre")?.focus({ preventScroll: true });
  } else if (focusAvant) {
    boite.querySelector(focusAvant)?.focus({ preventScroll: true });
  }
}

function fermerAppel({ duree = "Moins d’une minute", message = "" } = {}) {
  arreterAppelMinuteries();
  arreterSonnerie();
  if (appelUi?.id) {
    cloreAppelRecent(personnes, membreDemo().id, appelUi.id, duree);
    sauvegarder();
  }
  appelUi = null;
  const boite = document.getElementById("appel-plein");
  if (boite?.open) boite.close();
  afficher({ focus: "composeur", repli: ["panneau-telephone", "titre"] });
  if (message) toast(message);
}

function echecAppel() {
  if (!appelUi || appelUi.phase === "echoue") return;
  const maintenant = Date.now();
  appelUi = { ...appelUi, phase: "echoue", echec: maintenant };
  arreterSonnerie();
  jouerTonaliteEchec();
  peindreAppel(maintenant);
  appelMinuterie = setTimeout(() => fermerAppel({ duree: "Appel non abouti" }), DELAI_RETOUR_MS);
}

function filtrerSuggeres() {
  const zone = document.querySelector(".tel-suggeres");
  if (!zone) return;
  let visibles = 0;
  for (const ligne of zone.querySelectorAll(".tel-suggere")) {
    const ok = correspondT9({ nom: ligne.dataset.nom, lien: ligne.dataset.lien, numero: ligne.dataset.numero }, numeroCompose);
    ligne.hidden = !ok;
    if (ok) visibles += 1;
  }
  const titre = zone.querySelector(".tel-suggeres-titre");
  if (titre) titre.hidden = visibles === 0;
}

function majBoutonEffacer() {
  const effacer = document.querySelector(".tel-clavier-materiel .tel-effacer");
  if (!effacer) return;
  const vide = !numeroCompose;
  const bloque = document.querySelector(".tel-clavier-materiel [data-touche]")?.disabled;
  effacer.disabled = Boolean(bloque) || vide;
  effacer.classList.toggle("tel-effacer-vide", vide);
  if (vide) effacer.setAttribute("aria-hidden", "true");
  else effacer.removeAttribute("aria-hidden");
}

function afficherNumeroCompose() {
  const champ = document.getElementById("numero-compose");
  if (!champ) return;
  champ.value = formaterNumeroNA(numeroCompose);
  // La ligne de composition reste toujours visible, à hauteur fixe : la cacher faisait sauter le pavé sous le doigt.
  majBoutonEffacer();
  // Le focus reste sur la touche pressée : pas de cadre de focus qui saute sur le numéro. Le lecteur d’écran l’entend.
  const annonce = document.getElementById("numero-annonce");
  if (annonce) annonce.textContent = champ.value ? `Numéro : ${champ.value}` : "Numéro effacé";
  filtrerSuggeres();
}

// Messagerie vocale : la lecture est simulée (la démo n’a pas d’enregistrement audio). Un seul message à la fois.
let lectureVocale = { id: "", depart: 0, duree: 0, minuterie: 0 };

function arreterLectureVocale() {
  if (lectureVocale.minuterie) clearInterval(lectureVocale.minuterie);
  const ancien = lectureVocale.id
    ? document.querySelector(`[data-lire-vocal="${CSS.escape(lectureVocale.id)}"]`)
    : null;
  if (ancien) {
    ancien.setAttribute("aria-pressed", "false");
    if ("selected" in ancien) ancien.selected = false;
    ancien.closest("[data-vocal]")?.removeAttribute("data-lecture");
  }
  lectureVocale = { id: "", depart: 0, duree: 0, minuterie: 0 };
}

function basculerLectureVocale(bouton) {
  const id = bouton.dataset.lireVocal;
  const etaitEnCours = lectureVocale.id === id;
  arreterLectureVocale();
  const ligne = bouton.closest("[data-vocal]");
  if (etaitEnCours) {
    // Pause : la barre revient au début, comme un message qu’on réécoute.
    const barre = ligne?.querySelector(".tel-progression");
    if (barre) barre.value = 0;
    const temps = ligne?.querySelector("[data-vocal-temps]");
    if (temps) temps.textContent = formaterMinuteur(0);
    return;
  }
  const duree = Math.max(1, Number(bouton.dataset.duree) || 1);
  bouton.setAttribute("aria-pressed", "true");
  if ("selected" in bouton) bouton.selected = true;
  ligne?.setAttribute("data-lecture", "1");
  lectureVocale = { id, depart: Date.now(), duree, minuterie: 0 };
  lectureVocale.minuterie = setInterval(() => {
    const ecoule = Math.min(duree, (Date.now() - lectureVocale.depart) / 1000);
    const barre = ligne?.querySelector(".tel-progression");
    if (barre) barre.value = ecoule;
    const temps = ligne?.querySelector("[data-vocal-temps]");
    if (temps) temps.textContent = formaterMinuteur(ecoule);
    if (ecoule >= duree) {
      arreterLectureVocale();
      if (barre) barre.value = 0;
      if (temps) temps.textContent = formaterMinuteur(0);
    }
  }, 250);
}

// À l’ordinateur, l’appel passe par le micro et le casque de l’ordinateur.
const surOrdinateur = () => window.matchMedia?.("(min-width: 48rem) and (pointer: fine)").matches === true;

// La puce « casque » du Téléphone dit ce que l’ordinateur trouve ; elle se met à jour au branchement.
async function majPuceAudio() {
  const puce = document.querySelector("[data-etat-audio]");
  if (!puce) return;
  const etat = await lireEtatAudio();
  if (!etat || !puce.isConnected) return;
  puce.dataset.etatAudio = etat.etat;
  const texte = puce.querySelector("[data-etat-audio-texte]");
  if (texte) texte.textContent = etat.libelle;
}
navigator.mediaDevices?.addEventListener?.("devicechange", () => { majPuceAudio(); });
document.getElementById("audio-dialogue")?.addEventListener("close", () => { majPuceAudio(); });

function lancerAppel(nom, numero, { audioVerifie = false } = {}) {
  const propre = String(numero || "").trim();
  if (!propre) {
    toast("Indique un numéro.");
    document.getElementById("numero-compose")?.focus();
    return;
  }
  // Avant d’appeler depuis l’ordinateur : pas de micro, pas d’appel (sinon personne ne t’entend).
  if (!audioVerifie && surOrdinateur()) {
    lireEtatAudio().then((etat) => {
      if (etat?.etat === "aucun-micro") {
        toast("Aucun micro détecté. Branche ton casque, puis vérifie l’audio.");
        document.querySelector("[data-tester-audio]")?.click();
        majPuceAudio();
        return;
      }
      lancerAppel(nom, numero, { audioVerifie: true });
    });
    return;
  }
  const personne = membreDemo();
  if (depotVerrouille(personne)) {
    toast("La ligne est suspendue.");
    return;
  }
  arreterAppelMinuteries();
  if (appelUi?.id) cloreAppelRecent(personnes, personne.id, appelUi.id);
  const contact = contactDuNumero(propre);
  const indique = String(nom || "").trim();
  const nomConnu = indique && indique !== propre && indique !== formaterNumeroNA(propre) ? indique : (contact?.nom || "");
  const moment = momentDemo(scenario);
  const resultat = ajouterAppelRecent(personnes, personne.id, {
    sens: "sortant",
    nom: nomConnu || formaterNumeroNA(propre),
    organisme: contact?.lien || "",
    numero: formaterNumeroNA(propre),
    date: moment.date,
    heure: moment.heure,
  });
  numeroCompose = nettoyerNumero(propre);
  const depart = Date.now();
  appelUi = { ...creerAppel({ nom: nomConnu, numero: formaterNumeroNA(propre), maintenant: depart }), id: resultat.appel?.id || "" };
  if (resultat.ok) sauvegarder();
  // Débloque l’audio dans le geste (toucher Appeler) : resume() d’abord, puis la sonnerie.
  const pret = debloquerAudio();
  const sonner = () => {
    if (appelUi?.phase === "encours") demarrerSonnerie({ hautParleur: appelUi.hautParleur });
  };
  pret.then(sonner, sonner);
  peindreAppel(depart);
  appelHorloge = setInterval(() => {
    const chrono = document.querySelector("[data-appel-chrono]");
    if (chrono && appelUi?.phase === "encours") chrono.textContent = libelleDuree(Date.now() - appelUi.depart);
  }, 1000);
  appelMinuterie = setTimeout(echecAppel, DELAI_SANS_REPONSE_MS);
}

function gererCalendrier(event) {
  const ouvrir = event.target.closest("[data-cal-ouvrir]");
  if (ouvrir) {
    const jour = ouvrir.dataset.calOuvrir || "";
    if (jour) {
      agenda.jour = jour;
      agenda.mois = jour.slice(0, 7);
      agenda.evenement = ouvrir.dataset.calEvent || "";
    }
    return true;
  }
  const jour = event.target.closest("[data-cal-jour]");
  if (jour) {
    apercuCal = appliquerFiltreCalendrier(apercuCal, { type: "jour", jour: jour.dataset.calJour });
    const cible = apercuCal.portee === "jour" ? `cal-jour-${apercuCal.jour}` : "calendrier-apercu";
    afficher({ focus: cible });
    return true;
  }
  // Accueil : toucher un rendez-vous l’ouvre sur place (la fiche de l’agenda, en fenêtre) ;
  // le courrier et les documents mènent à leur page.
  const ligneCal = event.target.closest("[data-cal-fiche], [data-cal-href]");
  if (ligneCal) {
    const id = ligneCal.dataset.calFiche;
    if (id && evenementsVisibles("membre").some((item) => item.id === id)) ouvrirFenetreAgenda({ type: "evenement", id });
    else if (ligneCal.dataset.calHref) location.hash = ligneCal.dataset.calHref;
    return true;
  }
  const plusApercu = event.target.closest("[data-apercu-plus]");
  if (plusApercu) {
    const id = lireRoute().id;
    if (prochainsTout.has(id)) prochainsTout.delete(id);
    else prochainsTout.add(id);
    afficher({ focus: plusApercu.id });
    return true;
  }
  const suivre = event.target.closest("[data-agenda-suivre]");
  if (suivre) {
    // La ligne mène à l’agenda et y ouvre la fiche du rendez-vous.
    const evenement = evenementsAgenda(trouverPersonne(personnes, lireRoute().id) || {}).find((item) => idRangee(item) === `agenda-ev-${suivre.dataset.agendaSuivre}`);
    if (evenement) {
      agenda.mode = "liste";
      agenda.jour = evenement.date;
      agenda.mois = evenement.date.slice(0, 7);
      agenda.evenement = evenement.id;
      ficheAOuvrir = evenement.id;
    }
    return true;
  }
  if (event.target.closest("[data-cal-plus]")) {
    apercuCal = appliquerFiltreCalendrier(apercuCal, { type: "tout" });
    afficher({ focus: "cal-plus" });
    return true;
  }
  if (event.target.closest("[data-cal-ajout]")) {
    if (!apercuCal.ajout) apercuCal = appliquerFiltreCalendrier(apercuCal, { type: "ajout" });
    afficher();
    return true;
  }
  if (event.target.closest("[data-signature-defaut]")) {
    const champ = document.getElementById("signature-texte");
    const moi = membreDemo();
    if (champ && moi) champ.value = [nomComplet(moi), moi.courriel, moi.numero].filter(Boolean).join("\n");
    champ?.focus();
    return true;
  }
  const suggestion = event.target.closest("[data-suggestion-agenda]");
  if (suggestion) {
    const resultat = traiterSuggestionAgenda(personnes, scenario.membreDemo, suggestion.dataset.suggestionAgenda, suggestion.dataset.decision);
    if (resultat.ok) {
      sauvegarder();
      afficher();
      toast(resultat.rdv ? "Ajouté à ton agenda." : "Suggestion ignorée.");
    }
    return true;
  }
  const faite = event.target.closest("[data-proposition-faite]");
  if (faite) {
    const resultat = traiterPropositionDemarche(personnes, faite.dataset.personne, faite.dataset.demarche, faite.dataset.propositionFaite, "faite", momentDemo(scenario));
    if (resultat.ok) {
      sauvegarder();
      afficher();
      toast("Demande traitée.");
    }
    return true;
  }
  const ouvrirDialogue = event.target.closest("[data-ouvrir-dialogue]");
  if (ouvrirDialogue) {
    document.getElementById(ouvrirDialogue.dataset.ouvrirDialogue)?.showModal();
    return true;
  }
  const fermerDialogue = event.target.closest("[data-fermer-dialogue]");
  if (fermerDialogue) {
    fermerDialogue.closest("dialog")?.close();
    return true;
  }
  if (event.target.closest("[data-fermer-rappel]")) {
    document.getElementById("rappel-fenetre")?.close();
    return true;
  }
  return false;
}

function allerAuxCourriels(focus = null) {
  if (location.hash !== "#/membre/messages/courriel") {
    if (focus) focusDiffere = focus;
    location.hash = "#/membre/messages/courriel";
  } else afficher(focus ? { focus } : {});
}

// Quitter la rédaction : la nouvelle rédaction revient en arrière dans l’historique, les autres retombent sur l’écran d’où elles viennent.
function quitterRedaction() {
  courrielUi.composition = null;
  if (location.hash === "#/membre/messages/courriel/nouveau") {
    if (Number.isInteger(history.state?.profondeur) && history.state.profondeur > 0) history.back();
    else location.hash = "#/membre/messages/courriel";
    return;
  }
  afficher();
}

// La flèche de l’en-tête ferme la rédaction : le brouillon est gardé s’il n’est pas vide.
function fermerRedactionMobile() {
  const garde = enregistrerBrouillonCourant();
  const form = document.getElementById("courriel-composer");
  if (form) form.dataset.ferme = "1";
  if (garde?.brouillon) toast("Brouillon enregistré");
  quitterRedaction();
}

function supprimerBrouillonMateriel() {
  const form = document.getElementById("courriel-composer");
  if (!form) return;
  window.clearTimeout(minuterieBrouillon);
  const id = String(form.elements.brouillon?.value || "");
  const store = brouillonsStore();
  const copie = id ? store.lire(id) : null;
  form.dataset.ferme = "1";
  if (id) store.supprimer(id);
  quitterRedaction();
  if (!copie) return;
  toast("Brouillon supprimé", {
    libelle: "Annuler",
    auFait: () => {
      const remis = brouillonsStore().restaurer(copie);
      if (remis.ok && lireRoute().sous === "courriel") {
        courrielUi.composition = { mode: "brouillon", brouillonId: copie.id };
        afficher();
      }
    },
  });
}

// Courriel, petit écran : tiroir des dossiers, menus, feuille « Déplacer vers », brouillon, bouton d’action des messages d’état.
function gererCourrielMateriel(event) {
  const cible = event.target;
  if (!cible?.closest) return false;
  if (cible.closest("[data-toast-action]")) {
    const action = toastAction;
    toastAction = null;
    document.getElementById("toast")?.classList.remove("visible");
    action?.auFait?.();
    return true;
  }
  if (cible.closest("[data-ouvrir-tiroir]")) {
    const tiroir = document.getElementById("tiroir-dossiers");
    if (tiroir && !tiroir.open) tiroir.showModal();
    return true;
  }
  if (cible.matches?.("dialog.cm-tiroir, dialog.cm-feuille")) {
    cible.close();
    return true;
  }
  const menu = cible.closest("[data-ouvrir-menu]");
  if (menu) {
    const liste = document.getElementById(menu.dataset.ouvrirMenu);
    if (liste) liste.open = !liste.open;
    return true;
  }
  if (cible.closest("[data-ouvrir-deplacer]")) {
    const feuille = document.getElementById("feuille-deplacer");
    if (feuille && !feuille.open) feuille.showModal();
    return true;
  }
  const vers = cible.closest("[data-deplacer-vers]");
  if (vers) {
    const destination = vers.dataset.deplacerVers;
    const resultat = deplacerCourriel(personnes, scenario.membreDemo, vers.dataset.courriel, destination);
    document.getElementById("feuille-deplacer")?.close();
    if (!resultat.ok) return true;
    sauvegarder();
    const personne = membreDemo();
    const nom = destination
      ? (personne?.dossiersCourriel || []).find((item) => item.id === destination)?.nom
      : (resultat.courriel.dossier === "envoyes" ? "Envoyés" : "Boîte de réception");
    afficher({ focus: "titre" });
    toast(`Courriel déplacé dans « ${nom} ».`);
    return true;
  }
  if (cible.closest("[data-enregistrer-brouillon]")) {
    const garde = enregistrerBrouillonCourant();
    if (garde?.brouillon) toast("Brouillon enregistré");
    return true;
  }
  if (cible.closest("[data-supprimer-brouillon-materiel]")) {
    supprimerBrouillonMateriel();
    return true;
  }
  return false;
}

function gererDossiersCourriel(event) {
  // Depuis un courriel ouvert : le tiroir s’ouvre sur « Nouveau dossier » sans quitter le courriel ;
  // à la création, le courriel y est rangé.
  const ranger = event.target.closest("[data-ranger-nouveau-dossier]");
  if (ranger) {
    courrielUi.gestion = { type: "nouveau", ranger: ranger.dataset.rangerNouveauDossier };
    afficher({ focus: "nom-dossier" });
    return true;
  }
  if (event.target.closest("[data-nouveau-dossier]")) {
    const ouvre = courrielUi.gestion?.type !== "nouveau";
    courrielUi.gestion = ouvre ? { type: "nouveau" } : null;
    allerAuxCourriels(ouvre ? "nom-dossier" : null);
    return true;
  }
  if (event.target.closest("[data-annuler-dossier]")) {
    courrielUi.gestion = null;
    afficher();
    return true;
  }
  const renommer = event.target.closest("[data-renommer-dossier]");
  if (renommer) {
    courrielUi.gestion = { type: "renommer", id: renommer.dataset.renommerDossier };
    afficher({ focus: "nom-dossier" });
    return true;
  }
  const supprimer = event.target.closest("[data-supprimer-dossier]");
  if (supprimer) {
    courrielUi.gestion = { type: "supprimer", id: supprimer.dataset.supprimerDossier };
    afficher();
    document.querySelector("[data-confirmer-supprimer-dossier]")?.focus();
    return true;
  }
  const confirmer = event.target.closest("[data-confirmer-supprimer-dossier]");
  if (confirmer) {
    const resultat = supprimerDossierCourriel(personnes, scenario.membreDemo, confirmer.dataset.confirmerSupprimerDossier);
    if (!resultat.ok) return true;
    sauvegarder();
    courrielUi = { ...courrielUi, dossier: "reception", gestion: null, composition: null };
    allerAuxCourriels();
    toast(resultat.rendus ? "Dossier supprimé. Ses courriels sont revenus à leur place." : "Dossier supprimé.");
    return true;
  }
  return false;
}

function gererClicInterface(event) {
  const copier = event.target.closest("[data-copier]");
  if (copier) {
    const texte = copier.getAttribute("data-copier") || "";
    const annoncer = () => toast("Copié.");
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texte).then(annoncer, () => toast("Copie impossible."));
    else toast("Copie impossible.");
    return true;
  }
  if (gererCalendrier(event)) return true;
  if (gererCourrielMateriel(event)) return true;
  const dossier = event.target.closest("[data-dossier-courriel]");
  if (dossier) {
    courrielUi.dossier = dossier.dataset.dossierCourriel;
    courrielUi.composition = null;
    courrielUi.gestion = null;
    if (location.hash !== "#/membre/messages/courriel") location.hash = "#/membre/messages/courriel";
    else afficher();
    return true;
  }
  if (gererDossiersCourriel(event)) return true;
  const ouvrirBrouillon = event.target.closest("[data-ouvrir-brouillon]");
  if (ouvrirBrouillon) {
    enregistrerBrouillonCourant();
    courrielUi.composition = { mode: "brouillon", brouillonId: ouvrirBrouillon.dataset.ouvrirBrouillon };
    if (location.hash !== "#/membre/messages/courriel") {
      focusDiffere = "texte-courriel";
      location.hash = "#/membre/messages/courriel";
    } else afficher({ focus: "texte-courriel" });
    return true;
  }
  if (event.target.closest(".tel-fab")) focusDiffere = "numero-compose";
  const boutonClavier = event.target.closest(".tel-bouton-clavier");
  if (boutonClavier) {
    focusDiffere = "numero-compose";
    location.hash = boutonClavier.dataset.href;
    return true;
  }
  const deplierVocal = event.target.closest("[data-deplier-vocal]");
  if (deplierVocal) {
    const corps = document.getElementById(`vocal-corps-${deplierVocal.dataset.deplierVocal}`);
    // Les composants Material déplacent les attributs aria-* de l’hôte vers leur bouton interne : l’état se lit sur le corps.
    const ouvrir = corps ? corps.hidden : deplierVocal.dataset.ouvert !== "true";
    deplierVocal.setAttribute("aria-expanded", String(ouvrir));
    deplierVocal.dataset.ouvert = String(ouvrir);
    if (corps) corps.hidden = !ouvrir;
    return true;
  }
  const supprimerVocal = event.target.closest("[data-supprimer-vocal]");
  if (supprimerVocal) {
    const personne = membreDemo();
    const avant = personne.vocaux.length;
    personne.vocaux = personne.vocaux.filter((vocal) => vocal.id !== supprimerVocal.dataset.supprimerVocal);
    if (personne.vocaux.length !== avant) {
      sauvegarder();
      afficher({ focus: "titre" });
      toast("Message vocal supprimé.");
    }
    return true;
  }
  const effacerBrouillon = event.target.closest("[data-supprimer-brouillon]");
  if (effacerBrouillon) {
    const form = document.getElementById("courriel-composer");
    if (form) form.dataset.ferme = "1";
    brouillonsStore().supprimer(effacerBrouillon.dataset.supprimerBrouillon);
    courrielUi.composition = null;
    toast("Brouillon supprimé.");
    if (location.hash !== "#/membre/messages/courriel") location.hash = "#/membre/messages/courriel";
    else afficher();
    return true;
  }
  const transferer = event.target.closest("[data-transferer-courriel]");
  if (transferer) {
    courrielUi.composition = { mode: "transfert", id: transferer.dataset.transfererCourriel };
    afficher({ focus: "destinataire" });
    return true;
  }
  const versCorbeille = event.target.closest("[data-supprimer-courriel]");
  if (versCorbeille) {
    placerCorbeille(personnes, scenario.membreDemo, versCorbeille.dataset.supprimerCourriel, true);
    sauvegarder();
    toast("Courriel placé dans la corbeille. Vous pouvez le restaurer.");
    location.hash = "#/membre/messages/courriel";
    return true;
  }
  const restaurer = event.target.closest("[data-restaurer-courriel]");
  if (restaurer) {
    placerCorbeille(personnes, scenario.membreDemo, restaurer.dataset.restaurerCourriel, false);
    sauvegarder();
    toast("Courriel restauré dans la boîte.");
    afficher();
    return true;
  }
  const nonLu = event.target.closest("[data-non-lu-courriel]");
  if (nonLu) {
    marquerCourrielNonLu(personnes, scenario.membreDemo, nonLu.dataset.nonLuCourriel);
    sauvegarder();
    toast("Marqué comme non lu.");
    location.hash = "#/membre/messages/courriel";
    return true;
  }
  if (event.target.closest("[data-nouveau-courriel]")) {
    enregistrerBrouillonCourant();
    courrielUi.composition = { mode: "nouveau" };
    const ancre = "#/membre/messages/courriel/nouveau";
    if (location.hash !== ancre) {
      focusDiffere = "destinataire";
      location.hash = ancre;
    } else afficher({ focus: "destinataire" });
    return true;
  }
  const repondre = event.target.closest("[data-repondre-courriel]");
  if (repondre) {
    courrielUi.composition = { mode: "reponse", id: repondre.dataset.repondreCourriel };
    afficher();
    document.getElementById("texte-courriel")?.focus();
    return true;
  }
  if (event.target.closest("[data-fermer-courriel]")) {
    const garde = enregistrerBrouillonCourant();
    const form = document.getElementById("courriel-composer");
    if (form) form.dataset.ferme = "1";
    if (garde?.brouillon) toast("Brouillon gardé dans Brouillons.");
    courrielUi.composition = null;
    if (location.hash === "#/membre/messages/courriel/nouveau") location.hash = "#/membre/messages/courriel";
    else afficher();
    return true;
  }
  if (event.target.closest("[data-nouveau-texto]")) {
    const ancre = "#/membre/messages/textos/nouveau";
    if (location.hash === ancre) {
      texteUi.contactId = "";
      location.hash = "#/membre/messages/textos";
      return true;
    }
    texteUi.contactId = "";
    focusDiffere = "dest-texte";
    location.hash = ancre;
    return true;
  }
  if (event.target.closest("[data-fermer-texto]")) {
    texteUi.contactId = "";
    if (location.hash !== "#/membre/messages/textos") location.hash = "#/membre/messages/textos";
    else afficher();
    return true;
  }
  const touche = event.target.closest("[data-touche]");
  if (touche && !touche.disabled) {
    if (touche.dataset.touche === "0" && plusParAppuiLong) {
      plusParAppuiLong = false;
      return true;
    }
    if (numeroCompose.length < 20) numeroCompose = nettoyerNumero(`${numeroCompose}${touche.dataset.touche}`);
    jouerTouche(touche.dataset.touche);
    afficherNumeroCompose();
    return true;
  }
  if (event.target.closest("[data-effacer-touche]")) {
    if (ignorerClicApresEffacerLong) return true;
    numeroCompose = numeroCompose.slice(0, -1);
    afficherNumeroCompose();
    return true;
  }
  if (event.target.closest("[data-appeler-numero]")) {
    // 1, ou son propre numéro : la messagerie vocale, comme sur un cellulaire.
    if (composeBoiteVocale(numeroCompose, membreDemo()?.numero)) {
      numeroCompose = "";
      location.hash = `${ROUTE_TELEPHONE}/boite-vocale`;
      return true;
    }
    lancerAppel(numeroCompose, numeroCompose);
    return true;
  }
  const lireVocal = event.target.closest("[data-lire-vocal]");
  if (lireVocal) {
    basculerLectureVocale(lireVocal);
    return true;
  }
  const composer = event.target.closest("[data-composer-numero]");
  if (composer) {
    lancerAppel(composer.dataset.appelNom || "", composer.dataset.composerNumero || "");
    return true;
  }
  if (event.target.closest("[data-appel-muet]") && appelUi) {
    appelUi = { ...appelUi, muet: !appelUi.muet };
    peindreAppel();
    return true;
  }
  if (event.target.closest("[data-appel-hautparleur]") && appelUi) {
    appelUi = { ...appelUi, hautParleur: !appelUi.hautParleur };
    peindreAppel();
    // Le toucher débloque aussi l’audio, puis applique le volume (et setSinkId s’il existe).
    // On lit l’état au moment d’appliquer, si la personne a retouché entre-temps.
    debloquerAudio().then(async () => {
      if (!appelUi) return;
      const ok = await reglerHautParleur(appelUi.hautParleur);
      if (!ok && appelUi.hautParleur) {
        appelUi = { ...appelUi, hautParleur: false };
        peindreAppel();
      }
    });
    return true;
  }
  if (event.target.closest("[data-appel-reduire]") && appelUi) {
    appelUi = { ...appelUi, reduit: !appelUi.reduit, clavier: false };
    peindreAppel();
    return true;
  }
  if (event.target.closest("[data-appel-clavier]") && appelUi) {
    appelUi = { ...appelUi, clavier: !appelUi.clavier };
    peindreAppel();
    return true;
  }
  const toucheAppel = event.target.closest("[data-touche-appel]");
  if (toucheAppel && appelUi) {
    jouerTouche(toucheAppel.dataset.toucheAppel, { hautParleur: appelUi.hautParleur });
    appelUi = { ...appelUi, numero: formaterNumeroNA(`${nettoyerNumero(appelUi.numero)}${toucheAppel.dataset.toucheAppel}`.slice(0, 20)) };
    peindreAppel();
    return true;
  }
  if (event.target.closest("[data-raccrocher]")) {
    const echoue = appelUi?.phase === "echoue";
    if (!echoue) jouerFinAppel({ hautParleur: appelUi?.hautParleur });
    fermerAppel({
      duree: echoue ? "Appel non abouti" : "Moins d’une minute",
      message: echoue ? "" : "Appel terminé.",
    });
    return true;
  }
  const choisirContact = event.target.closest("[data-choisir-contact]");
  if (choisirContact) {
    const input = document.getElementById("dest-texte");
    const hidden = document.getElementById("contact-choisi");
    if (input && hidden && choisirContact.classList.contains("msg-contact")) {
      hidden.value = choisirContact.dataset.choisirContact;
      input.value = choisirContact.dataset.contactNom || "";
      texteUi.contactId = hidden.value;
      peindreDestinataire(true);
      brouillonDiffere();
      return true;
    }
    if (input && hidden) {
      const deja = hidden.value === choisirContact.dataset.choisirContact;
      hidden.value = deja ? "" : choisirContact.dataset.choisirContact;
      input.value = deja ? "" : (choisirContact.dataset.contactNom || "");
      for (const puce of document.querySelectorAll("[data-choisir-contact]")) {
        puce.setAttribute("aria-pressed", puce === choisirContact && !deja ? "true" : "false");
      }
      (deja ? input : document.getElementById("texte-nouveau"))?.focus();
    }
    return true;
  }
  const pdf = event.target.closest("[data-ouvrir-pdf]");
  if (pdf) {
    ouvrirPdf(pdf.dataset.ouvrirPdf, pdf.dataset.pdfTitre);
    return true;
  }
  const pdfLocal = event.target.closest("[data-pdf-document]");
  if (pdfLocal) {
    const trouve = documentLocal(pdfLocal.dataset.personne, pdfLocal.dataset.pdfDocument);
    if (trouve?.document.contenuLocal) ouvrirPdf(trouve.document.contenuLocal, trouve.document.nom, trouve.document.fichier);
    return true;
  }
  const imageLocale = event.target.closest("[data-image-document]");
  if (imageLocale) {
    const trouve = documentLocal(imageLocale.dataset.personne, imageLocale.dataset.imageDocument);
    if (trouve?.document.contenuLocal) {
      document.getElementById("apercu-titre").textContent = trouve.document.nom;
      reglerApercu({ telecharger: false });
      const corps = document.getElementById("apercu-corps");
      corps.replaceChildren();
      const image = document.createElement("img");
      image.className = "apercu-consentement";
      image.alt = trouve.document.nom;
      image.src = trouve.document.contenuLocal;
      corps.appendChild(image);
      const boite = document.getElementById("apercu");
      if (!boite.open) boite.showModal();
    }
    return true;
  }
  const telechargement = event.target.closest("[data-telecharger-document]");
  if (telechargement) {
    telechargerDocumentLocal(telechargement.dataset.personne, telechargement.dataset.telechargerDocument);
    return true;
  }
  if (event.target.closest("#effacer-signature")) {
    canevasSignature?.effacer();
    majBoutonSignature();
    return true;
  }
  const rejoindre = event.target.closest("[data-rejoindre]");
  if (rejoindre) {
    ouvrirVisio(rejoindre.dataset.visioUrl, rejoindre.dataset.visioTitre);
    return true;
  }
  if (event.target.closest("[data-visio-quitter]")) {
    document.getElementById("visio")?.close();
    return true;
  }
  if (event.target.closest("#visio-micro")) {
    basculerMedia(document.getElementById("visio-micro"));
    return true;
  }
  if (event.target.closest("#visio-camera")) {
    basculerMedia(document.getElementById("visio-camera"), document.getElementById("visio-apercu"));
    return true;
  }
  if (event.target.closest("[data-pdf-fermer]")) {
    document.getElementById("pdf")?.close();
    return true;
  }
  if (event.target.closest("[data-pdf-prev]") && pdfEtat.doc) {
    pdfEtat.page = Math.max(1, pdfEtat.page - 1);
    rendrePagePdf();
    return true;
  }
  if (event.target.closest("[data-pdf-next]") && pdfEtat.doc) {
    pdfEtat.page = Math.min(pdfEtat.doc.numPages, pdfEtat.page + 1);
    rendrePagePdf();
    return true;
  }
  if (event.target.closest("[data-pdf-zoom-in]")) {
    pdfEtat.zoom = Math.min(2.4, Math.round((pdfEtat.zoom + 0.2) * 10) / 10);
    rendrePagePdf();
    return true;
  }
  if (event.target.closest("[data-pdf-zoom-out]")) {
    pdfEtat.zoom = Math.max(0.6, Math.round((pdfEtat.zoom - 0.2) * 10) / 10);
    rendrePagePdf();
    return true;
  }
  if (event.target.closest("[data-pdf-imprimer]")) {
    window.print();
    return true;
  }
  if (event.target.closest("[data-ouvrir-identite]")) {
    const pour = cleScanCourante();
    const vous = pour !== "membre";
    if (surTelephone()) {
      identiteUi = { ...SCAN_VIDE(), ouvert: true, etape: 1, direct: true, pour, vous };
      afficher({ focus: "identite" });
      return true;
    }
    identiteUi = { ...SCAN_VIDE(), ouvert: true, pour, vous };
    assurerJeton();
    afficher({ focus: "identite" });
    return true;
  }
  if (event.target.closest("[data-fermer-identite]")) {
    identiteUi.ouvert = false;
    afficher();
    return true;
  }
  if (event.target.closest("[data-simuler-identite]")) {
    if (!jetonValide(identiteUi.jeton)) {
      toast("Jeton expiré.");
      assurerJeton();
      afficher({ focus: "identite" });
      return true;
    }
    identiteUi.etape = 1;
    afficher({ focus: "identite" });
    return true;
  }
  const specimen = event.target.closest("[data-specimen-identite]");
  if (specimen) {
    poserFaceScan(imageSpecimen(specimen.dataset.specimenIdentite));
    return true;
  }
  const reprendreFace = event.target.closest("[data-identite-telephone]");
  if (reprendreFace) {
    // Reprendre une seule face avec le téléphone : un code neuf, qui ne demande que cette face.
    const face = reprendreFace.dataset.identiteTelephone === "verso" ? "verso" : "recto";
    identiteUi = { ...identiteUi, etape: 0, reprendre: face, jeton: creerJetonIdentite(), cle: "", adresse: "", relaisId: "", relaisPour: "", relais: [], relaisEtat: "" };
    assurerJeton();
    afficher({ focus: "identite" });
    return true;
  }
  if (event.target.closest("[data-identite-retour]")) {
    // Reprise d’une face annulée : retour au transfert, rien n’est perdu.
    if (identiteUi.reprendre && identiteUi.etape === 0) {
      identiteUi.reprendre = "";
      identiteUi.etape = 3;
      afficher({ focus: "identite" });
      return true;
    }
    // Prise directe : pas d’étape « code QR » avant le recto, Retour referme.
    if (identiteUi.direct && identiteUi.etape <= 1) identiteUi = { ...SCAN_VIDE(), jeton: identiteUi.jeton };
    else identiteUi.etape = Math.max(0, identiteUi.etape - 1);
    afficher({ focus: "identite" });
    return true;
  }
  if (event.target.closest("[data-identite-sans-verso]")) {
    identiteUi.verso = "";
    delete identiteUi.qualite.verso;
    identiteUi.etape = 3;
    afficher({ focus: "identite" });
    return true;
  }
  if (event.target.closest("[data-identite-suite]")) {
    if (identiteUi.etape === 1 && identiteUi.recto) identiteUi.etape = 2;
    else if (identiteUi.etape === 2 && identiteUi.verso) identiteUi.etape = 3;
    afficher({ focus: "identite" });
    return true;
  }
  if (event.target.closest("[data-identite-confirmer]")) {
    const direct = Boolean(identiteUi.direct);
    const consommation = direct ? { ok: true } : consommerJeton(identiteUi.jeton);
    if (!consommation.ok) {
      toast(consommation.erreur === "utilise" ? "Jeton déjà détruit." : "Jeton expiré.");
      return true;
    }
    // La numérisation devient le fichier du formulaire : la personne choisit ensuite le type.
    const { pour, vous } = identiteUi;
    identiteUi = { ...SCAN_VIDE(), jeton: identiteUi.jeton, recto: identiteUi.recto, verso: identiteUi.verso, expirationLue: identiteUi.expirationLue, pret: true, pour, vous };
    // Le type est déjà choisi (étape 1) : on passe à « Vérifier et déposer ».
    if (depotCourant().etape === 2) depotUi = { ...depotUi, etape: 3 };
    afficher();
    document.querySelector('[data-etape-depot="3"]:not([hidden]) .etape-titre')?.focus();
    const formDepot = document.querySelector('#depot-document [data-etape-depot="3"]:not([hidden])')?.closest("form");
    if (formDepot) lancerLectureDepot(formDepot);
    const suite = vous ? "Vérifiez, puis déposez." : "Vérifie, puis dépose.";
    toast(direct ? `Photo prête. ${suite}` : `Numérisation reçue. Jeton détruit. ${suite}`);
    return true;
  }
  const demande = event.target.closest("[data-demander-acces]");
  if (demande) {
    const resultat = demanderAccesElement(personnes, demande.dataset.personne || scenario.membreDemo, {
      type: demande.dataset.demanderAcces,
      id: demande.dataset.elementId,
      demandeur: "equipe",
      intervenant: intervenantCourant(),
    }, momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "attente") toast("Demande déjà envoyée.");
    else if (!resultat.ok && resultat.erreur === "deja") toast("Déjà partagé.");
    else if (resultat.ok) {
      sauvegarder();
      afficher();
      toast("Demande d’accès envoyée.");
    }
    return true;
  }
  const reponse = event.target.closest("[data-reponse-demande]");
  if (reponse) {
    const resultat = repondreDemandeElement(personnes, reponse.dataset.reponseDemande, reponse.dataset.decision, momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "consentement") toast("Le partage est fermé dans Accès.");
    else if (resultat.ok) {
      sauvegarder();
      afficher({ focus: "a-decider", repli: ["qui-voit-quoi-resume"] });
      toast(reponse.dataset.decision === "accepter" ? "Accès accepté." : "Demande refusée.");
    }
    return true;
  }
  const vu = event.target.closest("[data-notification-vue]");
  if (vu) {
    marquerNotificationLue(personnes, vu.dataset.notificationVue);
    sauvegarder();
    afficher();
    return true;
  }
  return false;
}

function noterSuggestion(suggestion, ecran) {
  if (!suggestion?.precision) return;
  const entree = {
    genre: "autre",
    famille: suggestion.famille,
    precision: suggestion.precision,
    ecran: ecran || "",
    types: "",
    description: "",
  };
  memoriserRetour(localStorage, entree);
  transmettreRetour(fetch, "/api/suggestions", entree);
}

function choixOuVide(donnees, nom, options) {
  const choix = lireChoix(donnees, nom, options);
  if (choix.erreur === "vide") return { ok: true, texte: "", precision: "", suggestion: null, ids: [] };
  return choix;
}

// Noms à brouiller dans la capture, où qu’ils s’affichent : personnes, contacts, équipe, organisme.
function nomsPourCapture() {
  const noms = new Set();
  const ajouter = (valeur) => {
    const texte = String(valeur ?? "").trim();
    if (texte.length >= 3 && texte !== "Unira") noms.add(texte);
  };
  const personne = (p) => {
    ajouter(p?.prenom);
    ajouter(p?.nom);
    if (p?.prenom && p?.nom) ajouter(`${p.prenom} ${p.nom}`);
  };
  personne(scenario.intervenant);
  ajouter(scenario.organisme?.nom);
  for (const p of personnes) {
    personne(p);
    for (const c of p.contacts || []) ajouter(c.nom);
    for (const c of p.conversations || []) ajouter(c.nom);
    for (const c of p.appelsRecents || []) ajouter(c.nom);
    for (const a of p.acces || []) {
      ajouter(a.contact);
      ajouter(a.organisme);
      ajouter(a.equipe);
    }
  }
  return [...noms];
}

// Modifier une démarche : seulement depuis le dossier ouvert, avec un accès actif au module Démarches.
function contexteDemarches() {
  const route = lireRoute();
  if (route.role !== "intervenant" || route.vue !== "personnes" || !route.id) return null;
  const personne = trouverPersonne(personnes, route.id);
  if (!personne || !compteModifiable(personne)) return null;
  return { intervenant: intervenantCourant(), moment: momentDemo(scenario), personneId: route.id };
}

// L’usager, sur sa page Démarches, ne peut que cocher ou décocher une étape.
function contexteCochageUsager() {
  const route = lireRoute();
  if (route.role !== "membre" || route.vue !== "demarches") return null;
  const personne = membreDemo();
  if (!personne) return null;
  return { usager: { id: personne.id }, moment: momentDemo(scenario), personneId: personne.id };
}

function refocaliser(id) {
  if (!id) return;
  window.requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
}

/** Applique une modification de démarche : enregistre, redessine, rend le focus. Rend vrai si elle a réussi. */
function appliquerModificationDemarche(appel, { focus = "", message = "", contexte } = {}) {
  const ctx = contexte || contexteDemarches();
  if (!ctx) {
    toast("Accès fermé.");
    afficher();
    return false;
  }
  const resultat = appel(ctx);
  if (!resultat.ok) {
    toast(resultat.erreur === "ferme" ? "Accès fermé." : resultat.erreur === "limite" ? `Vingt étapes au plus.` : "Modification impossible.");
    afficher();
    return false;
  }
  if (resultat.entree || resultat.change !== false) sauvegarder();
  afficher();
  refocaliser(focus);
  if (message && resultat.change !== false) toast(message);
  return true;
}

function clicDemarche(event) {
  const cible = event.target;
  const ouvrir = cible.closest("#ouvrir-ajout-demarche");
  if (ouvrir) {
    ajoutDemarcheOuvert = !ajoutDemarcheOuvert;
    afficher();
    refocaliser(ajoutDemarcheOuvert ? "demarche-titre" : "ouvrir-ajout-demarche");
    return true;
  }
  if (cible.closest("#annuler-ajout-demarche")) {
    ajoutDemarcheOuvert = false;
    afficher();
    refocaliser("ouvrir-ajout-demarche");
    return true;
  }
  const modifier = cible.closest("[data-demarche-modifier]");
  if (modifier) {
    demarcheEnEdition = modifier.dataset.demarcheModifier;
    demarcheARetirer = "";
    afficher();
    refocaliser(`demarche-echeance-${demarcheEnEdition}`);
    document.querySelector(`[data-demarche-carte="${CSS.escape(demarcheEnEdition)}"]`)?.scrollIntoView({ block: "start", behavior: "auto" });
    return true;
  }
  const terminer = cible.closest("[data-demarche-terminer]");
  if (terminer) {
    const id = terminer.dataset.demarcheTerminer;
    demarcheEnEdition = "";
    demarcheARetirer = "";
    afficher();
    refocaliser(`modifier-${id}`);
    return true;
  }
  const retirer = cible.closest("[data-demarche-retirer]");
  if (retirer) {
    demarcheARetirer = retirer.dataset.demarcheRetirer;
    afficher();
    refocaliser(`confirmer-retrait-${demarcheARetirer}`);
    return true;
  }
  const annuler = cible.closest("[data-demarche-retirer-annuler]");
  if (annuler) {
    const id = annuler.dataset.demarcheRetirerAnnuler;
    demarcheARetirer = "";
    afficher();
    refocaliser(`terminer-${id}`);
    return true;
  }
  const confirmer = cible.closest("[data-demarche-retirer-confirmer]");
  if (confirmer) {
    const id = confirmer.dataset.demarcheRetirerConfirmer;
    demarcheARetirer = "";
    demarcheEnEdition = "";
    appliquerModificationDemarche((contexte) => retirerDemarche(personnes, id, contexte), { focus: "ouvrir-ajout-demarche", message: "Démarche retirée." });
    return true;
  }
  const deplacer = cible.closest("[data-etape-deplacer]");
  if (deplacer) {
    const { demarche, etapeId, etapeDeplacer } = { demarche: deplacer.dataset.demarche, etapeId: deplacer.dataset.etapeId, etapeDeplacer: Number(deplacer.dataset.etapeDeplacer) };
    appliquerModificationDemarche((contexte) => deplacerEtapeDemarche(personnes, demarche, etapeId, etapeDeplacer, contexte), { focus: `${etapeDeplacer < 0 ? "monter" : "descendre"}-${etapeId}` });
    return true;
  }
  const supprimer = cible.closest("[data-etape-supprimer]");
  if (supprimer) {
    const demarche = supprimer.dataset.demarche;
    appliquerModificationDemarche((contexte) => supprimerEtapeDemarche(personnes, demarche, supprimer.dataset.etapeSupprimer, contexte), { focus: `etape-nouvelle-${demarche}`, message: "Étape retirée." });
    return true;
  }
  const lienJournal = cible.closest("[data-journal-module]");
  if (lienJournal) {
    filtreJournalModule = lienJournal.dataset.journalModule;
    return false;
  }
  return false;
}

function onClic(event) {
  if (ignorerClicApresEffacerLong) {
    ignorerClicApresEffacerLong = false;
    return;
  }
  const simuler = event.target.closest("[data-sources-simuler]");
  if (simuler) {
    const champ = simuler.closest(".sources-reglage")?.querySelector("[data-sources-simuler-jours]");
    simulerAncienneteSources(localStorage, aujourdHuiSources(), Number(champ?.value));
    afficher();
    toast("Délai simulé. Les mentions suivent maintenant cette date de première visite.");
    return;
  }
  if (event.target.closest("#admin-main") && clicDemarche(event)) return;
  const modifierQuestion = event.target.closest("[data-parcours-modifier]");
  if (modifierQuestion) {
    const form = modifierQuestion.closest("form");
    montrerDetailComposer(form, true);
    form?.elements.namedItem("titre")?.focus();
    return;
  }
  const annulerContact = event.target.closest(".tel-contact-form .assistant-pied a.btn");
  if (annulerContact) {
    const formContact = annulerContact.closest("form");
    effacerBrouillonSaisie(stockage, cleFormulaireComplet(formContact, lireRoute().role));
    delete formContact.dataset.modifie;
  }
  const decliner = event.target.closest("[data-parcours-decliner]");
  if (decliner) {
    const resultat = declinerQuestion(personnes, scenario.membreDemo, decliner.dataset.parcoursDecliner, momentDemo(scenario));
    if (resultat.ok) {
      effacerBrouillonSaisie(stockage, `membre:question:${decliner.dataset.parcoursDecliner}`);
      sauvegarder();
      afficher({ focus: "titre" });
      toast("C’est noté.");
    }
    return;
  }
  const retirer = event.target.closest("[data-parcours-retirer]");
  if (retirer) {
    const resultat = retirerQuestion(personnes, retirer.dataset.personne, retirer.dataset.parcoursRetirer, auteurIntervenant());
    if (resultat.ok) {
      sauvegarder();
      afficher({ focus: "parcours-questions-titre" });
      toast("Question retirée.");
    }
    return;
  }
  if (event.target.closest("#quitter-rapidement")) {
    quitterRapidement();
    return;
  }
  if (event.target.closest("#signaler-bogue")) {
    // La capture se prend avant l’ouverture de la fenêtre, pour montrer l’écran réel.
    const route = lireRoute();
    ouvrirSignalement({ titre: titreEcranNeutre(titreDe(route), route), noms: nomsPourCapture() });
    return;
  }
  if (event.target.closest("[data-fermer-signalement]")) {
    document.getElementById("signalement")?.close();
    return;
  }
  if (event.target.closest("[data-fermer-retrait-equipe]")) {
    document.getElementById("retirer-mon-acces")?.close();
    return;
  }
  if (event.target.closest("#retirer-mon-confirmer")) {
    if (!retraitEquipe) return;
    const parLaPersonne = retraitEquipe.action === "retirer";
    const resultat = parLaPersonne
      ? changerAcces(personnes, retraitEquipe.personneId, retraitEquipe.accesId, "retirer", momentDemo(scenario), `Retiré par ${trouverPersonne(personnes, retraitEquipe.personneId)?.prenom || "la personne"}`)
      : changerAcces(personnes, retraitEquipe.personneId, retraitEquipe.accesId, "retirer-equipe", momentDemo(scenario), "Retiré par l’équipe d’accompagnement");
    retraitEquipe = null;
    document.getElementById("retirer-mon-acces")?.close();
    if (resultat.ok) {
      sauvegarder();
      afficher();
      toast(parLaPersonne ? "Accès retiré. Il passe dans les accès inactifs." : "Accès retiré. Il est maintenant dans les accès passés.");
    }
    return;
  }
  const radio = event.target.closest("[data-basculer]");
  if (radio) {
    if (sessionFermee()) return;
    basculer(radio.dataset.basculer);
    return;
  }
  if (event.target.closest("#quitter")) {
    cacherEcran();
    return;
  }
  if (event.target.closest("#ouvrir-ajout-usager")) {
    ajoutUsagerOuvert = !ajoutUsagerOuvert;
    afficher({ focus: ajoutUsagerOuvert ? "usager-prenom" : "ouvrir-ajout-usager" });
    return;
  }
  if (event.target.closest("#reprendre")) {
    reprendreEcran();
    return;
  }
  if (event.target.closest("#imprimer-attestation")) {
    // Vraie pièce : jamais imprimée nue, toujours en « copie remise » (destinataire et date en filigrane).
    if (attestationGenre === "document" && pieceReelle(specimenOuvert?.fiche) && !copieRemise) {
      afficherFormulaireCopie("imprimer");
      return;
    }
    window.print();
    return;
  }
  if (event.target.closest("[data-copie-annuler]")) {
    const { fiche, personne } = specimenOuvert || {};
    if (fiche) document.getElementById("apercu-corps").innerHTML = renduSpecimen(fiche, personne);
    return;
  }
  const filtreDoc = event.target.closest("[data-filtre-document]");
  if (filtreDoc) {
    filtreDocument = filtreDoc.dataset.filtreDocument;
    afficher();
    return;
  }
  const filtreTicket = event.target.closest("[data-filtre-billet]");
  if (filtreTicket) {
    filtreBillet = filtreTicket.dataset.filtreBillet;
    afficher();
    return;
  }
  const renouveler = event.target.closest("[data-renouveler]");
  if (renouveler) {
    const resultat = preparerRenouvellement(personnes, scenario.membreDemo, renouveler.dataset.renouveler, momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "deja") {
      toast("Le renouvellement est déjà préparé.");
      return;
    }
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: `document-${renouveler.dataset.renouveler}` });
    toast("Renouvellement préparé : démarche, rendez-vous et rappel texto.");
    return;
  }
  if (event.target.closest("#theme")) {
    poserTheme(!document.documentElement.classList.contains("dark"), true);
    return;
  }
  if (event.target.closest("[data-aide-generale]")) {
    const resultat = donnerAideGeneralisee(personnes, scenario.membreDemo, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "aide-generale" });
    toast("Accès complet activé. Vous pouvez le retirer quand vous voulez.");
    return;
  }
  if (event.target.closest("[data-ouvrir-retrait]")) {
    ouvrirRetraitAcces();
    return;
  }
  if (event.target.closest("[data-fermer-retrait]")) {
    document.getElementById("retirer-acces").close();
    return;
  }
  if (event.target.closest("#retirer-confirmer")) {
    confirmerRetraitAcces();
    return;
  }
  const effacerSaisie = event.target.closest("[data-effacer-saisie]");
  if (effacerSaisie) {
    const cle = effacerSaisie.dataset.effacerSaisie;
    effacerBrouillonSaisie(stockage, cle);
    const etat = effacerSaisie.closest(".brouillon-saisie-etat");
    const form = etat?.previousElementSibling;
    if (form instanceof HTMLFormElement) {
      for (const nom of CHAMPS_SAISIE[form.dataset.action] || []) {
        const champ = form.elements.namedItem(nom);
        if (champ && typeof champ.value === "string" && champ.type !== "hidden") champ.value = "";
      }
      form.querySelector("textarea")?.focus();
    }
    etat?.remove();
    toast("Brouillon effacé.");
    return;
  }
  if (event.target.closest("#revenir")) {
    fermerFeuille(document.getElementById("outils-demo-fenetre"));
    document.getElementById("boite-revenir").showModal();
    return;
  }
  if (event.target.closest("#deconnecter, [data-deconnecter]")) {
    deconnecter();
    return;
  }
  if (event.target.closest("[data-fermer-apercu]")) {
    document.getElementById("apercu").close();
    return;
  }
  if (event.target.closest("[data-zoom]")) {
    const agrandi = document.getElementById("apercu").classList.toggle("agrandi");
    const bouton = document.querySelector("#apercu [data-zoom]");
    bouton.textContent = agrandi ? "Réduire" : "Agrandir";
    bouton.setAttribute("aria-pressed", String(agrandi));
    return;
  }
  if (gererClicInterface(event)) return;
  const annulerSurPlace = event.target.closest("[data-annuler-sur-place]");
  if (annulerSurPlace) {
    changerAcces(personnes, annulerSurPlace.dataset.personne, annulerSurPlace.dataset.annulerSurPlace, "annuler", momentDemo(scenario));
    signatureSurPlace = null;
    sauvegarder();
    afficher({ focus: "recueil-titre" });
    toast("Signature annulée. Aucun accès n’a été donné.");
    return;
  }
  const relancer = event.target.closest("[data-relancer-acces]");
  if (relancer) {
    relanceAcces = { personneId: relancer.dataset.personne, accesId: relancer.dataset.relancerAcces };
    // Le formulaire est dans le dossier de l’usager : on y va, sans quitter cet usager.
    const cible = `#/intervenant/personnes/${relancer.dataset.personne}`;
    focusDiffere = "recueil-titre";
    if (location.hash === cible) afficher({ focus: "recueil-titre" });
    else location.hash = cible;
    return;
  }
  const retraitModule = event.target.closest("[data-retirer-module]");
  if (retraitModule) {
    const resultat = retirerModuleAcces(personnes, retraitModule.dataset.personne || scenario.membreDemo, retraitModule.dataset.accesId, retraitModule.dataset.retirerModule, momentDemo(scenario));
    if (resultat.ok) {
      sauvegarder();
      afficher({ focus: `acces-${retraitModule.dataset.accesId}`, repli: ["qui-voit-quoi-resume"] });
      toast("Module retiré.");
    }
    return;
  }
  const acces = event.target.closest("[data-acces-action]");
  if (acces) {
    const moment = momentDemo(scenario);
    const personneId = acces.dataset.personne || scenario.membreDemo;
    const action = acces.dataset.accesAction;
    if (action === "retirer-equipe") {
      retraitEquipe = { personneId, accesId: acces.dataset.accesId };
      const qui = trouverPersonne(personnes, personneId);
      const titreEquipe = document.getElementById("retirer-mon-titre");
      if (titreEquipe) titreEquipe.textContent = "Retirer mon accès ?";
      const boutonEquipe = document.getElementById("retirer-mon-confirmer");
      if (boutonEquipe) boutonEquipe.textContent = "Retirer mon accès";
      const texte = document.getElementById("retirer-mon-texte");
      if (texte) texte.textContent = `Vous ne verrez plus cet accès pour ${qui ? nomComplet(qui) : "cette personne"}. Il passera dans les accès passés, des deux côtés.`;
      document.getElementById("retirer-mon-acces")?.showModal();
      return;
    }
    if (action === "retirer" && lireRoute().role === "membre") {
      retraitEquipe = { personneId, accesId: acces.dataset.accesId, action: "retirer" };
      const titre = document.getElementById("retirer-mon-titre");
      if (titre) titre.textContent = "Retirer cet accès ?";
      const texte = document.getElementById("retirer-mon-texte");
      if (texte) texte.textContent = "Ton équipe d’accompagnement ne verra plus ce que cet accès lui permet de voir. Tu pourras le redonner plus tard.";
      const bouton = document.getElementById("retirer-mon-confirmer");
      if (bouton) bouton.textContent = "Retirer cet accès";
      document.getElementById("retirer-mon-acces")?.showModal();
      return;
    }
    const personne = trouverPersonne(personnes, personneId);
    const detail = action === "retirer"
      ? `Retiré par ${personne?.prenom || "la personne"}`
      : action === "refuser" ? "Refusé" : "";
    const caseEquipe = action === "autoriser" ? acces.closest("article")?.querySelector("[data-equipe-acces]") : null;
    const resultat = changerAcces(personnes, personneId, acces.dataset.accesId, action, moment, detail, caseEquipe ? { parEquipe: caseEquipe.checked } : {});
    if (!resultat.ok && resultat.erreur === "deja") toast("L’accès est déjà activé.");
    else if (!resultat.ok && resultat.erreur === "attente") toast("La demande est déjà en attente.");
    else if (resultat.ok) {
      sauvegarder();
      afficher({ focus: `acces-${acces.dataset.accesId}`, repli: ["a-decider", "qui-voit-quoi-resume", "recueil-titre"] });
      const textes = {
        demander: "Demande envoyée. Elle apparaît des deux côtés.",
        autoriser: "Accès autorisé. Il est maintenant actif.",
        reactiver: "Accès réactivé.",
        refuser: "Demande refusée. Elle passe dans les accès inactifs.",
        retirer: "Accès retiré. Il passe dans les accès inactifs.",
        annuler: "Demande annulée.",
      };
      toast(textes[action] || "Accès mis à jour.");
    }
    return;
  }
  const modeAgenda = event.target.closest("[data-agenda-mode]");
  if (modeAgenda) {
    agenda.mode = modeAgenda.dataset.agendaMode;
    afficher({ focus: `agenda-mode-${agenda.mode}` });
    return;
  }
  const allerAgenda = event.target.closest("[data-agenda-aller]");
  if (allerAgenda) {
    agenda.jour = allerAgenda.dataset.agendaAller;
    agenda.mois = agenda.jour.slice(0, 7);
    agenda.evenement = "";
    afficher();
    return;
  }
  if (event.target.closest("[data-agenda-aujourdhui]")) {
    agenda.mois = scenario.aujourdhui.slice(0, 7);
    agenda.jour = scenario.aujourdhui;
    agenda.evenement = "";
    afficher();
    return;
  }
  const planifierAgenda = event.target.closest("[data-agenda-planifier]");
  if (planifierAgenda) {
    ouvrirFenetreAgenda({ type: "planifier", personne: planifierAgenda.dataset.personne || "" });
    return;
  }
  const ouvrirAgenda = event.target.closest("[data-agenda-ouvrir]");
  if (ouvrirAgenda) {
    agenda.evenement = ouvrirAgenda.dataset.agendaOuvrir;
    ouvrirFenetreAgenda({ type: "evenement", id: agenda.evenement });
    return;
  }
  if (event.target.closest("[data-fermer-agenda]")) {
    document.getElementById("agenda-fenetre")?.close();
    return;
  }
  const jourAgenda = event.target.closest("[data-agenda-jour]");
  if (jourAgenda) {
    agenda.jour = jourAgenda.dataset.agendaJour;
    agenda.mois = agenda.jour.slice(0, 7);
    agenda.evenement = "";
    if (agenda.mode !== "mois" && agenda.mode !== "semaine") agenda.mode = "mois";
    afficher({ focus: "agenda-detail" });
    return;
  }
  // La vignette d’un document ouvre comme son bouton « Voir » / « Ouvrir » (essai réel : on clique
  // naturellement sur l’image). Au clavier, le bouton reste le seul arrêt : pas de doublon.
  const vignette = event.target.closest(".doc-ligne .doc-vignette");
  if (vignette) {
    vignette.closest(".doc-ligne")?.querySelector(".doc-actions button")?.click();
    return;
  }
  const voir = event.target.closest("[data-voir]");
  if (voir) {
    ouvrirApercu(voir.dataset.personne || scenario.membreDemo, voir.dataset.voir);
    return;
  }
  // « Ajouter un document » : une étape à la fois.
  const etapeDepot = event.target.closest("[data-depot-etapes] [data-depot-suivant], [data-depot-etapes] [data-depot-retour]");
  if (etapeDepot) {
    changerEtapeDepot(etapeDepot.closest("form"), etapeDepot.hasAttribute("data-depot-suivant") ? 1 : -1);
    return;
  }
  // « Poser une question » : une étape à la fois, sans défilement.
  const etapeBouton = event.target.closest("[data-une-etape] [data-etape-suivante], [data-une-etape] [data-etape-retour]");
  if (etapeBouton) {
    changerEtapeQuestion(etapeBouton.closest("form"), etapeBouton.hasAttribute("data-etape-suivante") ? 1 : -1);
    return;
  }
  const parCourriel = event.target.closest("[data-confirmer-courriel]");
  if (parCourriel) {
    const resultat = confirmerParCourriel(personnes, scenario.membreDemo, parCourriel.dataset.confirmerCourriel, momentCycle());
    if (!resultat.ok) {
      toast(resultat.erreur === "verification" || resultat.erreur === "plafond" ? "Limite d’envois atteinte pour aujourd’hui. Marque-le comme confirmé, ou réessaie demain." : "La confirmation n’a pas pu partir.");
      return;
    }
    sauvegarder();
    afficher();
    toast(`Confirmation envoyée à ${resultat.contact.nom}.`);
    return;
  }
  const soiMeme = event.target.closest("[data-confirmer-soi]");
  if (soiMeme) {
    if (!confirmerSoiMeme(personnes, scenario.membreDemo, soiMeme.dataset.confirmerSoi, momentCycle()).ok) return;
    sauvegarder();
    afficher();
    toast("Rendez-vous marqué comme confirmé.");
    return;
  }
  const confirmer = event.target.closest("[data-confirmer-rdv]");
  if (confirmer) {
    const resultat = confirmerRendezVous(personnes, confirmer.dataset.confirmerRdv);
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Rendez-vous confirmé.");
    return;
  }
  const reporter = event.target.closest("[data-reporter-rdv]");
  if (reporter) {
    const resultat = reporterRendezVous(personnes, reporter.dataset.reporterRdv, scenario.aujourdhui);
    if (!resultat.ok) {
      if (resultat.erreur === "passe") toast("Ce rendez-vous est déjà passé.");
      return;
    }
    agenda.jour = resultat.rdv.date;
    agenda.mois = resultat.rdv.date.slice(0, 7);
    agenda.evenement = resultat.rdv.id;
    sauvegarder();
    afficher(document.getElementById("agenda-fenetre")?.open ? {} : { focus: cibleFocusAgenda(resultat.rdv.id) });
    toast("Rendez-vous reporté d’une semaine.");
    return;
  }
  const texto = event.target.closest("[data-texto-rdv]");
  if (texto) {
    const resultat = envoyerRappelTexto(personnes, texto.dataset.textoRdv, momentDemo(scenario));
    if (!resultat.ok) {
      toast("Cette personne n’a pas accepté les textos.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Rappel ajouté aux textos de la personne.");
    return;
  }
  const partageBtn = event.target.closest("[data-partage-document]");
  if (partageBtn) {
    const resultat = reglerPartageDocument(personnes, partageBtn.dataset.partageDocument, partageBtn.dataset.partage === "oui");
    if (!resultat.ok) {
      toast("Le partage est fermé dans Accès.");
      return;
    }
    sauvegarder();
    afficher({ focus: `document-${resultat.document.id}` });
    toast(resultat.document.partage ? "Ton équipe peut voir ce document." : "Partage retiré.");
    return;
  }
  const recuperation = event.target.closest("[data-recuperation]");
  if (recuperation) {
    const resultat = preparerRecuperation(personnes, scenario.membreDemo, recuperation.dataset.recuperation, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "recuperation" });
    toast(resultat.personne.recuperation.voie === "confiance"
      ? "C’est prêt. Tu peux aller voir ta personne de confiance."
      : "C’est prêt. Tu peux aller voir un·e intervenant·e.");
    return;
  }
  const plusTard = event.target.closest("[data-confiance-plus-tard]");
  if (plusTard) {
    inscriptionConfiance = "";
    afficher({ focus: "recueil-titre" });
    return;
  }
  const ouvrirRecueil = event.target.closest("[data-recueil-ouvrir]");
  if (ouvrirRecueil) {
    const personneId = ouvrirRecueil.dataset.recueilOuvrir;
    const ouvert = !(recueilUi.personne === personneId && recueilUi.ouvert);
    recueilUi = { personne: personneId, ouvert };
    afficher({ focus: ouvert ? "recueil-titre" : "zone-acces-titre" });
    return;
  }
  const ouvrirCompte = event.target.closest("[data-compte-ouvrir]");
  if (ouvrirCompte) {
    const personneId = lireRoute().id;
    compteUi = { personne: personneId, ouvert: ouvrirCompte.dataset.compteOuvrir };
    afficher({ focus: ouvrirCompte.dataset.compteOuvrir === "pause" ? `pause-motif-${personneId}` : `confiance-${personneId}-nom` });
    return;
  }
  if (event.target.closest("[data-compte-fermer]")) {
    compteUi = { personne: "", ouvert: "" };
    afficher({ focus: "zone-compte-titre" });
    return;
  }
  const retirerConfiance = event.target.closest("[data-retirer-confiance]");
  if (retirerConfiance) {
    const resultat = retirerPersonneConfiance(personnes, retirerConfiance.dataset.retirerConfiance);
    if (!resultat.ok) return;
    noterActionDossier(retirerConfiance.dataset.retirerConfiance);
    compteUi = { personne: "", ouvert: "" };
    sauvegarder();
    afficher({ focus: "zone-compte-titre" });
    toast("Personne de confiance retirée.");
    return;
  }
  const restaurer = event.target.closest("[data-restaurer-compte]");
  if (restaurer) {
    const resultat = restaurerCompte(personnes, restaurer.dataset.restaurerCompte, membreConnecte()?.id, momentCycle(), {}, reglagesCycle);
    if (!resultat.ok) {
      toast("Seule l’équipe active au dossier peut restaurer ce compte.");
      return;
    }
    sauvegarder();
    afficher({ focus: "zone-compte-titre" });
    toast("Compte restauré.");
    return;
  }
  const reprendre = event.target.closest("[data-reprendre-compte]");
  if (reprendre) {
    const resultat = reprendreCompte(personnes, reprendre.dataset.reprendreCompte, membreConnecte()?.id, momentCycle());
    if (!resultat.ok) {
      toast("Seule l’équipe active au dossier peut lever la pause.");
      return;
    }
    sauvegarder();
    afficher({ focus: "zone-compte-titre" });
    toast("Pause levée.");
    return;
  }
  const retablir = event.target.closest("[data-retablir-acces]");
  if (retablir) {
    const resultat = retablirAcces(personnes, retablir.dataset.retablirAcces, nomIntervenant(), momentDemo(scenario));
    sauvegarder();
    if (!resultat.ok) {
      toast(resultat.erreur === "inactif" ? "Seul un intervenant actif au dossier peut rétablir l’accès." : "Aucune demande en cours.");
      return;
    }
    afficher({ focus: "recuperation" });
    toast("Accès rétabli.");
    return;
  }
  const appel = event.target.closest("[data-appel]");
  if (appel) {
    const contact = contactsPourRole(membreDemo(), "membre").find((item) => item.id === appel.dataset.appel);
    if (contact) lancerAppel(contact.nom, contact.numero);
    return;
  }
  const textoContact = event.target.closest("[data-texto-contact]");
  if (textoContact) {
    const contact = contactsPourRole(membreDemo(), "membre").find((item) => item.id === textoContact.dataset.textoContact);
    if (!contact) return;
    texteUi.contactId = contact.id;
    const hash = "#/membre/messages/textos/nouveau";
    if (location.hash !== hash) {
      focusDiffere = "texte-nouveau";
      location.hash = hash;
    } else afficher({ focus: "texte-nouveau" });
    return;
  }
  const ouvrirContact = event.target.closest("[data-ouvrir-contact]");
  if (ouvrirContact && !event.target.closest("[data-appel], [data-texto-contact]")) {
    location.hash = hrefContact(ouvrirContact.dataset.ouvrirContact);
    return;
  }
  const demanderSupprimer = event.target.closest("[data-demander-supprimer-contact]");
  if (demanderSupprimer) {
    contactAConfirmer = demanderSupprimer.dataset.demanderSupprimerContact;
    afficher({ focus: "supprimer-contact-titre" });
    return;
  }
  if (event.target.closest("[data-annuler-supprimer-contact]")) {
    contactAConfirmer = "";
    afficher({ focus: "titre" });
    return;
  }
  const retirerContactBtn = event.target.closest("[data-retirer-contact]");
  if (retirerContactBtn) {
    const resultat = retirerContact(personnes, scenario.membreDemo, retirerContactBtn.dataset.retirerContact);
    if (!resultat.ok) return;
    contactAConfirmer = "";
    sauvegarder();
    const liste = hrefTelephone("contacts");
    toast("Contact retiré de votre carnet.");
    if (location.hash === liste) afficher({ focus: "titre" });
    else location.hash = liste;
    return;
  }
  if (event.target.closest("[data-revoquer-procuration]")) {
    const actuel = membreDemo().domiciliation?.procuration || {};
    const resultat = reglerProcuration(personnes, scenario.membreDemo, { ...actuel, active: false });
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Procuration révoquée.");
    return;
  }
  const lettre = event.target.closest("[data-lettre]");
  if (lettre) {
    const resultat = ajouterLettre(personnes, lettre.dataset.lettre, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast(resultat.texto ? "Lettre arrivée. Le texto est parti." : "Lettre arrivée. La personne n’a pas accepté les textos.");
    return;
  }
  if (event.target.closest('[data-feuille-ouvrir="nouveau-billet"]')) {
    etapeBilletEquipe = 1;
    pourBilletEquipe = "";
    sujetBilletEquipe = "";
    setTimeout(() => majEtapesBilletEquipe(false), 0);
  }
  const suivantBillet = event.target.closest("[data-billet-equipe-suivant]");
  const precedentBillet = event.target.closest("[data-billet-equipe-precedent]");
  if (suivantBillet || precedentBillet) {
    const form = event.target.closest("form");
    const erreur = form?.querySelector("#erreur-billet");
    if (precedentBillet) {
      etapeBilletEquipe = Math.max(1, etapeBilletEquipe - 1);
      majEtapesBilletEquipe();
      return;
    }
    if (etapeBilletEquipe === 1) {
      const choix = form.querySelector("input[name=pour]:checked")?.value || "";
      if (!choix) {
        if (erreur) { erreur.textContent = "Choisissez pour qui est ce billet."; erreur.hidden = false; }
        return;
      }
      if (choix !== pourBilletEquipe) sujetBilletEquipe = "";
      pourBilletEquipe = choix;
    } else {
      const choix = form.querySelector("input[name=sujet]:checked")?.value || "";
      if (!choix) {
        if (erreur) { erreur.textContent = "Choisissez un sujet."; erreur.hidden = false; }
        return;
      }
      sujetBilletEquipe = choix;
      personneBilletEquipe = form.querySelector("[name=personne]")?.value || personneBilletEquipe;
    }
    etapeBilletEquipe = Math.min(3, etapeBilletEquipe + 1);
    majEtapesBilletEquipe();
    return;
  }
  const prendreBillet = event.target.closest("[data-prendre-billet]");
  if (prendreBillet) {
    const resultat = changerStatutBillet(personnes, prendreBillet.dataset.prendreBillet, "en-cours");
    if (!resultat.ok) return;
    // Prendre en charge attribue le billet à l’intervenant connecté et le passe « En cours ».
    resultat.billet.attribueA = billetEquipeNom();
    sauvegarder();
    afficher();
    toast("Billet pris en charge.");
    return;
  }
  const statutBillet = event.target.closest("[data-statut-billet]");
  if (statutBillet) {
    const resultat = changerStatutBillet(personnes, statutBillet.dataset.statutBillet, statutBillet.dataset.statut);
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Statut du billet mis à jour.");
    return;
  }
  if (event.target.closest("[data-copier-adresse]")) {
    const personne = membreDemo();
    const texte = [nomComplet(personne), ...lignesAdresse(personne)].join("\n");
    const fait = () => toast("Adresse copiée.");
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texte).then(fait, () => toast("Copie impossible : sélectionnez l’adresse à la main."));
    else toast("Copie impossible : sélectionnez l’adresse à la main.");
    return;
  }
  const codeReinitBtn = event.target.closest("[data-generer-code-reinit]");
  if (codeReinitBtn) {
    event.preventDefault();
    genererCodeReinitialisation(codeReinitBtn).catch(() => {});
    return;
  }
  const attestationBtn = event.target.closest("[data-attestation], [data-attestation-residence]");
  if (attestationBtn) {
    const genre = attestationBtn.hasAttribute("data-attestation-residence") ? "residence" : "domiciliation";
    ouvrirAttestation(attestationBtn.dataset.personne || scenario.membreDemo, genre);
    return;
  }
  if (event.target.closest("#telecharger-attestation")) {
    telechargerAttestation(membreDemo());
    return;
  }
  if (event.target.closest("[data-perte-annuler]")) {
    perteAConfirmer = null;
    afficher();
    return;
  }
  const perteBtn = event.target.closest("[data-perte]");
  if (perteBtn && !perteBtn.hasAttribute("data-perte-confirmee")) {
    perteAConfirmer = perteBtn.dataset.perte;
    afficher();
    document.querySelector("[data-perte-confirmee]")?.focus();
    return;
  }
  if (perteBtn) {
    perteAConfirmer = null;
    const resultat = signalerPerte(personnes, perteBtn.dataset.perte, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "titre" });
    toast(`Perte signalée pour ${resultat.personne.prenom}. La ligne est suspendue. Le numéro ne change pas.`);
    return;
  }
  const remiseBtn = event.target.closest("[data-remise]");
  if (remiseBtn) {
    const resultat = marquerRemise(personnes, remiseBtn.dataset.remise, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "titre" });
    toast(`Appareil remis à ${resultat.personne.prenom}. Le dépôt est rouvert.`);
  }
}

/* Courriel : glisser une ligne sur un dossier pour l’y ranger. Boîte de réception ou Envoyés :
   le courriel quitte son dossier et revient d’où il vient. Même règle que « Déplacer vers ». */
const TYPE_GLISSER_COURRIEL = "application/x-unira-courriel";
function cibleDepotCourriel(element) {
  const bouton = element?.closest?.("[data-dossier-courriel]");
  if (!bouton) return null;
  const id = bouton.dataset.dossierCourriel;
  if (id === "reception" || id === "envoyes") return { bouton, cible: "" };
  if (id.startsWith(PREFIXE_DOSSIER_PERSO)) return { bouton, cible: id.slice(PREFIXE_DOSSIER_PERSO.length) };
  return null;
}
function brancherGlisserCourriel() {
  let enCours = "";
  const nettoyer = () => {
    for (const el of document.querySelectorAll(".cible-depot")) el.classList.remove("cible-depot");
    document.body.classList.remove("glisse-courriel");
  };
  document.addEventListener("dragstart", (event) => {
    const ligne = event.target.closest?.("[data-courriel-glisser]");
    if (!ligne) return;
    enCours = ligne.dataset.courrielGlisser;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(TYPE_GLISSER_COURRIEL, enCours);
    document.body.classList.add("glisse-courriel");
  });
  document.addEventListener("dragend", () => { enCours = ""; nettoyer(); });
  document.addEventListener("dragover", (event) => {
    if (!enCours) return;
    const depot = cibleDepotCourriel(event.target);
    if (!depot) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (!depot.bouton.classList.contains("cible-depot")) {
      nettoyer();
      document.body.classList.add("glisse-courriel");
      depot.bouton.classList.add("cible-depot");
    }
  });
  document.addEventListener("dragleave", (event) => {
    const depot = cibleDepotCourriel(event.target);
    if (depot && !depot.bouton.contains(event.relatedTarget)) depot.bouton.classList.remove("cible-depot");
  });
  document.addEventListener("drop", (event) => {
    const depot = cibleDepotCourriel(event.target);
    const id = event.dataTransfer.getData(TYPE_GLISSER_COURRIEL) || enCours;
    if (!depot || !id) return;
    event.preventDefault();
    enCours = "";
    nettoyer();
    const resultat = deplacerCourriel(personnes, scenario.membreDemo, id, depot.cible);
    if (!resultat.ok) return;
    sauvegarder();
    const personne = personnes.find((item) => item.id === scenario.membreDemo);
    const nom = depot.cible
      ? (personne?.dossiersCourriel || []).find((item) => item.id === depot.cible)?.nom
      : (resultat.courriel.dossier === "envoyes" ? "Envoyés" : "Boîte de réception");
    afficher();
    toast(`Courriel déplacé dans « ${nom} ».`);
  });
}

function onChangement(event) {
  if (event.target.matches("[data-confirmation-auto]")) {
    const moi = trouverPersonne(personnes, scenario.membreDemo);
    if (!moi) return;
    moi.confirmationAuto = event.target.checked;
    const faits = confirmerAutomatiquement(personnes, scenario.membreDemo, momentCycle());
    sauvegarder();
    afficher();
    toast(!moi.confirmationAuto ? "Confirmation automatique désactivée."
      : faits.length ? `Confirmation automatique activée : ${faits.length} courriel${faits.length > 1 ? "s" : ""} envoyé${faits.length > 1 ? "s" : ""}.`
      : "Confirmation automatique activée.");
    return;
  }
  if (event.target.matches("[data-sources-choix]")) {
    reglerChoixSources(localStorage, aujourdHuiSources(), event.target.dataset.sourcesChoix);
    afficher();
    return;
  }
  if (event.target.matches("[data-sources-delai]")) {
    reglerDelaiSources(localStorage, aujourdHuiSources(), Number(event.target.value));
    afficher();
    return;
  }
  if (event.target.id === "parcours-modele") {
    appliquerModele(event.target.form, event.target.value);
    return;
  }
  if (event.target.matches("#parcours-composer input[name=type]")) {
    basculerTypeComposer(event.target.form);
    return;
  }
  if (event.target.matches("[data-parcours-partage]")) {
    const resultat = reglerPartageParcours(personnes, scenario.membreDemo, event.target.dataset.parcoursPartage, event.target.checked, momentDemo(scenario));
    if (!resultat.ok) {
      event.target.checked = !event.target.checked;
      return;
    }
    sauvegarder();
    toast(event.target.checked ? `Parcours partagé avec ${event.target.dataset.parcoursPartage}.` : `${event.target.dataset.parcoursPartage} ne voit plus ton parcours.`);
    return;
  }
  if (event.target.matches("md-tabs.tel-onglets")) {
    const href = event.target.activeTab?.dataset.href;
    if (href && location.hash !== href) {
      focusOngletClavier = true;
      location.hash = href;
    }
    return;
  }
  if (event.target.matches("[data-equipe-acces]")) {
    const personneId = event.target.dataset.personne || scenario.membreDemo;
    const cible = trouverPersonne(personnes, personneId);
    const acces = listeAcces(cible || {}).find((item) => item.id === event.target.dataset.equipeAcces);
    // Une demande en attente : le choix s’applique à l’acceptation.
    if (acces?.statut === "actif") {
      const resultat = reglerEquipeAcces(personnes, personneId, acces.id, event.target.checked, momentDemo(scenario));
      if (resultat.ok) sauvegarder();
    }
    return;
  }
  if (event.target.matches("[data-journal-filtre]")) {
    if (event.target.dataset.journalFiltre === "module") {
      filtreJournalModule = event.target.value;
      afficher({ focus: "journal-module" });
    } else {
      location.hash = `#/membre/acces/journal${event.target.value ? `/${encodeURIComponent(event.target.value)}` : ""}`;
    }
    return;
  }
  if (event.target.matches("[data-acces-complet], [data-acces-standard]")) {
    appliquerAccesComplet(event.target);
    return;
  }
  if (event.target.matches("[data-choix] input[type=radio]")) {
    // Un bouton radio ne signale que celui qu’on coche : on relit « Autre » à chaque fois.
    basculerPrecision(event.target.closest("[data-choix]").querySelector("[data-choix-autre]"));
    return;
  }
  if (event.target.matches("[data-choix-autre]")) {
    basculerPrecision(event.target);
    return;
  }
  if (event.target.id === "photo-identite") {
    imageSansMetadonnees(event.target.files?.[0]).then((image) => {
      if (image) poserFaceScan(image);
    });
    return;
  }
  const partage = event.target.closest("[data-partage-cible]");
  if (partage && event.target.matches("input[type=checkbox]")) {
    const resultat = reglerPartageElement(personnes, scenario.membreDemo, {
      type: partage.dataset.elementType,
      id: partage.dataset.elementId,
      cible: partage.dataset.partageCible,
      actif: event.target.checked,
    }, momentDemo(scenario));
    if (!resultat.ok) {
      event.target.checked = !event.target.checked;
      toast("Le partage est fermé dans Accès.");
      return;
    }
    sauvegarder();
    afficher();
    // Le message suit la dernière action : il remplace « Document déposé… ».
    const equipe = partage.dataset.partageCible === "equipe";
    toast(event.target.checked ? (equipe ? "Ton équipe peut le voir." : "Une personne de confiance peut le voir.") : "Partage retiré.");
    return;
  }
  if (event.target.matches("[data-tiers-type]")) {
    reglerPartageElement(personnes, scenario.membreDemo, {
      type: event.target.dataset.elementType,
      id: event.target.dataset.elementId,
      cible: "tiers",
      actif: true,
      tiersType: event.target.value,
    }, momentDemo(scenario));
    sauvegarder();
    return;
  }
  if (event.target.matches("input[type=file]")) {
    const nom = event.target.files?.[0]?.name;
    const zone = event.target.closest(".choix-fichier")?.querySelector("[data-nom-fichier]");
    if (zone) zone.textContent = nom || "Aucun fichier choisi";
    if (event.target.id === "fichier-consentement") {
      if (apercuFichierUrl) URL.revokeObjectURL(apercuFichierUrl);
      apercuFichierUrl = remplacerApercuFichier(document.getElementById("apercu-depot"), event.target.files?.[0] || null);
    }
    return;
  }
  if (event.target.id === "signature-confirme") {
    majBoutonSignature();
    return;
  }
  if (event.target.matches("[data-type-document]")) {
    depotUi = { ...depotCourant(), pour: cleScanCourante(), adresse: location.hash, type: event.target.value };
    const bloc = event.target.form?.querySelector("[data-precision]");
    if (bloc) bloc.hidden = event.target.value !== "autre";
    const expiration = event.target.form?.querySelector("[data-expiration-document]");
    const precision = TYPES_DOCUMENT.find((type) => type.id === event.target.value)?.expiration || "jour";
    const actuel = expiration?.querySelector("input")?.dataset.datePrecision === "mois" ? "mois" : expiration?.querySelector("input") ? "jour" : "aucune";
    // On ne refait le champ que si sa précision change : une date déjà tapée reste.
    if (expiration && precision !== actuel) expiration.innerHTML = champExpiration(expiration.dataset.id, event.target.value);
    return;
  }
  const caseConsentement = event.target.closest("[data-consentement]");
  if (caseConsentement) {
    reglerConsentement(personnes, scenario.membreDemo, caseConsentement.dataset.consentement, caseConsentement.checked, momentDemo(scenario));
    sauvegarder();
    afficher();
    toast("Consentement mis à jour.");
    return;
  }
  if (event.target.matches("[data-ouvrir]")) {
    reglerConsentement(personnes, scenario.membreDemo, "ouvrirCourrier", event.target.value === "oui");
    sauvegarder();
    afficher();
    toast("Choix sur le courrier mis à jour.");
    return;
  }
  if (event.target.name === "originaux") {
    reglerOriginaux(personnes, scenario.membreDemo, event.target.value);
    sauvegarder();
    toast("Choix sur les originaux mis à jour.");
    return;
  }
  if (event.target.matches("[data-ouvrir-courrier]")) {
    reglerConsentement(personnes, scenario.membreDemo, "ouvrirCourrier", event.target.checked);
    sauvegarder();
    afficher();
    toast("Choix sur le courrier mis à jour.");
    return;
  }
  if (event.target.matches("[data-protection]")) {
    reglerProtection(personnes, scenario.membreDemo, event.target.checked);
    sauvegarder();
    afficher();
    toast(event.target.checked ? "Mode protection activé." : "Mode protection retiré.");
    return;
  }
  if (event.target.matches("[data-mode-consentement]")) {
    basculerModeConsentement(event.target.form, event.target.value);
    return;
  }
  if (event.target.id === "filtre-personne" || event.target.id === "filtre-statut") {
    filtreDemarche = {
      personne: document.getElementById("filtre-personne")?.value || "",
      statut: document.getElementById("filtre-statut")?.value || "",
    };
    afficher();
    return;
  }
  const etape = event.target.closest("[data-etape]");
  if (etape) {
    const { demarche, etape: etapeId } = etape.dataset;
    appliquerModificationDemarche((contexte) => basculerEtapeDemarche(personnes, demarche, etapeId, contexte), { focus: `case-${etapeId}`, contexte: contexteCochageUsager() || undefined });
    return;
  }
  const dateLisible = event.target.closest("input[type=date][id]");
  if (dateLisible) {
    const affiche = document.getElementById(`${dateLisible.id}-lisible`);
    if (affiche) {
      const texteDate = dateLisible.value ? formaterDateLongue(dateLisible.value) : "";
      affiche.textContent = texteDate;
      affiche.hidden = !texteDate;
    }
  }
  const statut = event.target.closest("[data-demarche-statut]");
  if (statut) {
    const valeur = statut.value;
    appliquerModificationDemarche((contexte) => modifierDemarche(personnes, statut.dataset.demarcheStatut, { statut: valeur }, contexte), { focus: statut.id, message: "État modifié." });
    return;
  }
  const echeance = event.target.closest("[data-demarche-echeance]");
  if (echeance) {
    const valeur = echeance.value;
    appliquerModificationDemarche((contexte) => modifierDemarche(personnes, echeance.dataset.demarcheEcheance, { echeance: valeur }, contexte), { focus: echeance.id, message: "Échéance modifiée." });
    return;
  }
  const renommer = event.target.closest("[data-etape-renommer]");
  if (renommer) {
    const valeur = renommer.value;
    appliquerModificationDemarche((contexte) => renommerEtapeDemarche(personnes, renommer.dataset.demarche, renommer.dataset.etapeRenommer, valeur, contexte), { focus: renommer.id, message: "Étape renommée." });
  }
}

function lireImage(fichier) {
  return new Promise((resolve) => {
    if (!fichier || !String(fichier.type).startsWith("image/") || fichier.size > 450000) {
      resolve("");
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(typeof lecteur.result === "string" ? lecteur.result : "");
    lecteur.onerror = () => resolve("");
    lecteur.readAsDataURL(fichier);
  });
}

async function deposerDocument(form, donnees, moment) {
  const fichier = form.querySelector("input[type=file]")?.files?.[0];
  const intervenant = form.dataset.action === "document-intervenant";
  const personneId = intervenant ? String(donnees.get("personne") || "") : scenario.membreDemo;
  // Sans fichier choisi, la numérisation reçue du téléphone en tient lieu.
  const cle = intervenant ? `intervenant:${personneId}` : "membre";
  // Photo reçue mais « Confirmer le transfert » pas cliqué : déposer vaut confirmation (sinon
  // « Choisissez un fichier », alors que la photo est là sous les yeux).
  const recue = identiteUi.ouvert && identiteUi.etape === 3;
  const scan = !fichier && (identiteUi.pret || recue) && identiteUi.recto && identiteUi.pour === cle ? identiteUi : null;
  const image = scan ? scan.recto : await lireImage(fichier);
  const resultat = ajouterDocument(personnes, personneId, {
    type: donnees.get("type"),
    precision: donnees.get("precision"),
    fichier: scan ? "" : fichier?.name || "",
    numerise: Boolean(scan),
    image,
    // Visible par l’équipe par défaut (si le partage est ouvert dans Accès) ; la case de la carte le retire.
    partage: intervenant ? false : Boolean(membreDemo()?.consentements?.partage),
    deposePar: intervenant ? "intervenant" : "membre",
    expiration: donnees.get("expiration"),
  }, moment);
  if (!resultat.ok) {
    const messages = {
      type: "Choisissez un type de document.",
      precision: "Précisez ce que c’est.",
      fichier: "Choisissez un fichier.",
      vide: "Choisissez un type de document et un fichier.",
      consentement: "Le partage est fermé dans Accès.",
    };
    montrerErreur(form, messages[resultat.erreur] || "Le document n’a pas pu être déposé.");
    return;
  }
  if (scan) {
    resultat.document.verso = scan.verso || "";
    resultat.document.origine = "telephone";
    resultat.document.texte = "Numérisé avec le téléphone. Transfert chiffré, métadonnées retirées.";
    identiteUi = { ...SCAN_VIDE(), jeton: identiteUi.jeton };
  }
  if (resultat.document.partage) {
    resultat.document.partageEquipe = true;
    if (!resultat.personne.notificationsPartage) resultat.personne.notificationsPartage = [];
    resultat.personne.notificationsPartage.unshift({
      id: `notif-${Date.now()}`,
      elementType: "document",
      elementId: resultat.document.id,
      titre: resultat.document.nom,
      date: moment.date,
      heure: moment.heure,
      lu: false,
    });
  }
  depotUi = DEPOT_VIDE();
  sauvegarder();
  if (intervenant) {
    afficher();
    toast(`Document déposé dans la banque de ${resultat.personne.prenom}.`);
    return;
  }
  afficher({ focus: `document-${resultat.document.id}` });
  toast(resultat.document.partage ? "Document déposé et partagé." : "Document déposé. Il n’est pas partagé.");
}

function majBoutonSignature() {
  const bouton = document.getElementById("signer-accorder");
  if (!bouton) return;
  const traits = canevasSignature?.traits() || [];
  const manuscrit = traits.some((trait) => trait.length >= 2);
  const nom = document.getElementById("signature-nom")?.value.trim() || "";
  const confirme = document.getElementById("signature-confirme")?.checked;
  bouton.disabled = !(manuscrit || (nom.length >= 2 && confirme));
}

function preparerCanevasSignature() {
  canevasSignature?.detruire();
  canevasSignature = null;
  const canvas = document.getElementById("canevas-signature");
  if (!canvas) return;
  canevasSignature = brancherCanevas(canvas, () => majBoutonSignature());
  majBoutonSignature();
}

function messageConsentement(erreur) {
  return {
    nom: "Indiquez le nom du document.",
    fichier: "Choisissez un fichier PDF ou une image.",
    taille: "Ce fichier est trop lourd pour cette démo. Choisissez un fichier plus petit.",
    elements: "Cochez au moins un accès, ou précisez Autre.",
    precision: "Précisez l’autre accès.",
    "motif-precision": "Précisez l’autre motif.",
    duree: "Choisissez une durée.",
    relance: "Cet accès ne peut pas être relancé.",
    inactif: "Seule l’équipe active au dossier peut relancer.",
    signature: "Une nouvelle signature est nécessaire.",
    motif: "Cochez un motif, ou précisez Autre.",
    consentement: "Indiquez le lieu, une date (aaaa-mm-jj) et une heure (hh:mm).",
    personne: "Choisissez un usager.",
  }[erreur] || "Le consentement n’a pas pu être enregistré.";
}

const CHAMP_ERREUR_CONSENTEMENT = {
  nom: "#depot-nom",
  fichier: "#fichier-consentement",
  taille: "#fichier-consentement",
  elements: "#acces-complet",
  precision: "#acces-precision",
  "motif-precision": "#motif-precision",
  motif: "[name=motif]",
  consentement: "#consentement-lieu",
};

async function lireContenuConsentement(fichier) {
  if (!fichier) return "";
  const type = fichier.type || "";
  const nom = String(fichier.name || "").toLowerCase();
  const pdf = type === "application/pdf" || nom.endsWith(".pdf");
  const image = type.startsWith("image/");
  if (!pdf && !image) return "";
  if (fichier.size > 900000) return "trop-gros";
  return new Promise((resolve) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(typeof lecteur.result === "string" ? lecteur.result : "");
    lecteur.onerror = () => resolve("");
    lecteur.readAsDataURL(fichier);
  });
}

async function recueillirConsentement(form, donnees, moment) {
  const erreur = (code) => montrerErreur(form, messageConsentement(code), CHAMP_ERREUR_CONSENTEMENT[code] || "#form-consentement");
  const acces = lireAccesCouverts(donnees, "acces");
  if (!acces.ok) return erreur(acces.erreur === "vide" ? "elements" : acces.erreur);
  const motif = lireChoix(donnees, "motif", CHOIX["motifs-acces"]);
  if (!motif.ok) return erreur(motif.erreur === "vide" ? "motif" : "motif-precision");
  const personneId = String(donnees.get("personne") || "");
  const mode = String(donnees.get("mode") || "personne");
  const commun = {
    elements: idsAccesSoumis(acces),
    precision: acces.precision,
    duree: donnees.get("duree"),
    motif: motif.texte,
    organisme: scenario.organisme.nom,
    contact: nomIntervenant(),
    intervenantId: intervenantCourant().id,
    intervenantRole: intervenantCourant().role,
    parEquipe: lireEquipe(donnees),
    renouvelle: String(donnees.get("renouvelle") || ""),
  };
  let resultat;
  let contenu = "";
  if (mode === "document") {
    const fichier = form.querySelector("input[type=file]")?.files?.[0];
    contenu = await lireContenuConsentement(fichier);
    resultat = deposerConsentementSigne(personnes, personneId, {
      ...commun,
      nom: donnees.get("nom"),
      fichier: fichier?.name || "",
      contenu: contenu === "trop-gros" ? "" : contenu,
      lieu: donnees.get("lieu"),
      date: donnees.get("date"),
      heure: donnees.get("heure") || moment.heure,
      note: donnees.get("note"),
    }, moment);
  } else if (mode === "deja") {
    resultat = enregistrerDemandeAcces(personnes, personneId, {
      ...commun,
      consentementDejaDonne: true,
      lieu: donnees.get("lieu"),
      date: donnees.get("date"),
      heure: donnees.get("heure"),
      note: donnees.get("note"),
    }, moment);
  } else {
    resultat = envoyerFormulaireConsentement(personnes, personneId, commun, moment);
  }
  if (!resultat.ok) return erreur(contenu === "trop-gros" ? "taille" : resultat.erreur);
  if (acces.suggestion) noterSuggestion(acces.suggestion, "Usagers");
  if (motif.suggestion) noterSuggestion(motif.suggestion, "Accès");
  relanceAcces = null;
  sauvegarder();
  if (mode === "personne") {
    signatureSurPlace = { personneId, accesId: resultat.acces.id };
    afficher({ focus: "ecran-signature-titre" });
    toast("Remettez l’écran à la personne pour qu’elle lise et signe.");
    return;
  }
  afficher({ focus: `acces-${resultat.acces.id}` });
  toast({
    "en-ligne": "Formulaire envoyé dans l’espace de la personne.",
    document: "Document déposé. L’accès est actif.",
    deja: "Accès enregistré. La trace du consentement est visible des deux côtés.",
  }[mode]);
}

async function signerDepuisFormulaire(form, donnees, moment) {
  const traits = canevasSignature?.traits() || [];
  const manuscrit = traits.some((trait) => trait.length >= 2);
  const surPlace = donnees.get("sur-place") === "1";
  const personneId = surPlace ? String(donnees.get("personne") || "") : scenario.membreDemo;
  const resultat = await signerConsentement(personnes, personneId, String(donnees.get("acces") || ""), {
    mode: manuscrit ? "manuscrite" : "typographique",
    traits: manuscrit ? traits : [],
    nom: donnees.get("nom"),
    confirme: donnees.get("confirme") === "on",
    lieu: surPlace ? `En personne, avec ${nomIntervenant() || scenario.organisme.nom}` : "",
    surPlace,
  }, moment);
  if (!resultat.ok) {
    montrerErreur(form, resultat.erreur === "expire" ? "Cet accès est expiré." : "Tracez une signature, ou confirmez votre nom.", "#signature-nom");
    return;
  }
  sauvegarder();
  if (surPlace) {
    signatureSurPlace = null;
    afficher({ focus: `acces-${resultat.acces.id}` });
    toast("Consentement signé en personne. L’accès est actif.");
    return;
  }
  const cible = "#/membre/acces";
  if (location.hash === cible) afficher({ focus: `acces-${resultat.acces.id}` });
  else {
    focusDiffere = `acces-${resultat.acces.id}`;
    location.hash = cible;
  }
  toast("Consentement signé. L’accès est accordé.");
}

const ERREURS_PARCOURS = {
  titre: "Écrivez la question (au moins quelques mots).",
  type: "Choisissez un type de réponse.",
  options: "Donnez au moins deux choix, un par ligne (huit au plus ; de trois à sept pour une échelle).",
  domaine: "Ce domaine n’est pas suivi.",
  acces: "Le parcours n’est pas partagé avec votre organisme.",
  stade: "Choisissez un stade.",
  pareil: "C’est déjà le stade actuel.",
  deja: "Une proposition attend déjà une réponse pour ce domaine.",
  vide: "Choisissez une réponse, ou touchez « Je préfère ne pas répondre ».",
  precision: "Précisez « Autre ».",
  "un-seul": "Un seul choix pour cette question.",
};

function envoyerParcours(form, donnees, moment) {
  const action = form.dataset.action;
  const erreur = (code, selecteur) => montrerErreur(form, ERREURS_PARCOURS[code] || "Vérifiez le formulaire.", selecteur);
  if (action === "parcours-question") {
    const personneId = String(donnees.get("personne") || "");
    const resultat = envoyerQuestion(personnes, personneId, {
      modele: donnees.get("modele"),
      type: donnees.get("type"),
      titre: donnees.get("titre"),
      options: donnees.get("options"),
      autre: donnees.get("autre") === "1",
      domaine: donnees.get("domaine"),
      contexte: donnees.get("contexte"),
    }, moment, auteurIntervenant());
    if (!resultat.ok) {
      montrerDetailComposer(form, true);
      erreur(resultat.erreur, resultat.erreur === "options" ? "#parcours-options" : "#parcours-titre");
      return;
    }
    sauvegarder();
    const personne = trouverPersonne(personnes, personneId);
    afficher({ focus: "parcours-questions-titre" });
    toast(`Question envoyée à ${personne?.prenom || "la personne"}, dans ses actions à prendre.`);
    return;
  }
  if (action === "parcours-proposer") {
    const personneId = String(donnees.get("personne") || "");
    const resultat = proposerStade(personnes, personneId, {
      domaine: donnees.get("domaine"),
      stade: donnees.get("stade"),
      motif: donnees.get("motif"),
    }, moment, auteurIntervenant());
    if (!resultat.ok) {
      erreur(resultat.erreur, "input[name=stade]:not(:disabled)");
      return;
    }
    sauvegarder();
    const personne = trouverPersonne(personnes, personneId);
    afficher({ focus: `stade-intervenant-${resultat.question.domaine}-ouvrir` });
    toast(`Proposition envoyée. Rien ne change tant que ${personne?.prenom || "la personne"} n’a pas dit oui.`);
    return;
  }
  if (action === "parcours-repondre") {
    const questionId = String(donnees.get("question") || "");
    const nom = `q-${questionId}`;
    const resultat = repondreQuestion(personnes, scenario.membreDemo, questionId, {
      valeurs: donnees.getAll(nom),
      precision: donnees.get(`${nom}-precision`),
      texte: donnees.get("texte"),
      majParcours: donnees.get("majParcours") === "1",
      decision: donnees.get("decision"),
      stade: donnees.get("stade"),
    }, moment);
    if (!resultat.ok) {
      erreur(resultat.erreur, resultat.erreur === "precision" ? `[name="${nom}-precision"]` : "input:not([type=hidden])");
      return;
    }
    sauvegarder();
    afficher({ focus: "titre" });
    toast(resultat.repere ? `Réponse envoyée. Parcours à jour : « ${stadeParcours(resultat.repere.stade).nom} ».` : "Réponse envoyée.");
    return;
  }
  if (action === "parcours-placer") {
    const resultat = placerStade(personnes, scenario.membreDemo, {
      domaine: donnees.get("domaine"),
      stade: donnees.get("stade"),
      note: donnees.get("note"),
    }, moment);
    if (!resultat.ok) {
      erreur(resultat.erreur, "input[name=stade]:not(:disabled)");
      return;
    }
    sauvegarder();
    afficher({ focus: `stade-membre-${resultat.repere.domaine}-ouvrir` });
    toast(`C’est noté : « ${stadeParcours(resultat.repere.stade).nom} ».`);
    return;
  }
  if (action === "parcours-domaines") {
    const resultat = reglerDomainesSuivis(personnes, scenario.membreDemo, donnees.getAll("domaines"));
    if (!resultat.ok) {
      montrerErreur(form, "Gardez au moins un domaine.", "input[name=domaines]");
      return;
    }
    sauvegarder();
    afficher({ focus: "parcours-domaines-suivis-ouvrir" });
    toast("Domaines suivis enregistrés.");
  }
}

const ACTIONS_CYCLE = ["personne-confiance", "pause-compte", "restaurer-compte"];

function onEnvoyer(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.action) return;
  event.preventDefault();
  if (form.dataset.action === "copie-remise") {
    preparerCopieRemise(form);
    return;
  }
  const donnees = new FormData(form);
  const moment = momentDemo(scenario);
  const routeEnvoi = lireRoute();
  if (routeEnvoi.role === "intervenant") {
    const cibleId = String(donnees.get("personne") || (routeEnvoi.vue === "personnes" ? routeEnvoi.id || "" : ""));
    const cible = cibleId ? trouverPersonne(personnes, cibleId) : null;
    // Compte archivé : lecture seule. Ouvrir le coffre, c’est lire : ça reste permis.
    const lecture = ["restaurer-compte", "coffre"].includes(form.dataset.action);
    if (cible && !compteModifiable(cible) && !lecture) {
      toast("Compte archivé : lecture seule.");
      return;
    }
    // Une action réussie de l’équipe au dossier compte comme activité.
    if (cible && !ACTIONS_CYCLE.includes(form.dataset.action)) {
      window.setTimeout(() => {
        if (form.isConnected && form.querySelector(".field-error:not([hidden])")) return;
        noterActionDossier(cibleId);
        sauvegarder();
      }, 0);
    }
  }
  if (form.dataset.action.startsWith("parcours-")) {
    envoyerParcours(form, donnees, moment);
    return;
  }
  if (form.dataset.action === "creer-dossier" || form.dataset.action === "renommer-dossier") {
    const creation = form.dataset.action === "creer-dossier";
    const resultat = creation
      ? creerDossierCourriel(personnes, scenario.membreDemo, donnees.get("nom"))
      : renommerDossierCourriel(personnes, scenario.membreDemo, String(donnees.get("dossier") || ""), donnees.get("nom"));
    if (!resultat.ok) {
      montrerErreur(form, messageErreurDossier(resultat.erreur), "#nom-dossier");
      return;
    }
    const aRanger = creation ? courrielUi.gestion?.ranger : "";
    if (aRanger && deplacerCourriel(personnes, scenario.membreDemo, aRanger, resultat.dossier.id).ok) {
      sauvegarder();
      courrielUi.gestion = null;
      afficher({ focus: "deplacer-cible" });
      toast(`Dossier « ${resultat.dossier.nom} » créé ; le courriel y est rangé.`);
      return;
    }
    sauvegarder();
    courrielUi.gestion = null;
    if (creation) courrielUi.dossier = `${PREFIXE_DOSSIER_PERSO}${resultat.dossier.id}`;
    courrielUi.composition = null;
    allerAuxCourriels("titre");
    toast(creation ? `Dossier « ${resultat.dossier.nom} » créé.` : `Dossier renommé « ${resultat.dossier.nom} ».`);
    return;
  }
  if (form.dataset.action === "deplacer-courriel") {
    const courrielId = String(donnees.get("courriel") || "");
    const cible = String(donnees.get("cible") || "");
    const resultat = deplacerCourriel(personnes, scenario.membreDemo, courrielId, cible);
    if (!resultat.ok) return;
    sauvegarder();
    const personne = personnes.find((item) => item.id === scenario.membreDemo);
    const nom = cible
      ? (personne?.dossiersCourriel || []).find((item) => item.id === cible)?.nom
      : (resultat.courriel.dossier === "envoyes" ? "Envoyés" : "Boîte de réception");
    afficher({ focus: "deplacer-cible" });
    toast(`Courriel déplacé dans « ${nom} ».`);
    return;
  }
  if (form.dataset.action === "suivre-courriel") {
    const retirer = event.submitter?.name === "retirer";
    const resultat = suivreCourriel(personnes, scenario.membreDemo, String(donnees.get("courriel") || ""), retirer ? "" : donnees.get("date"));
    if (!resultat.ok) {
      montrerErreur(form, "Indique une date au format AAAA-MM-JJ.", "#suivi-date");
      return;
    }
    form.closest("dialog")?.close();
    sauvegarder();
    afficher();
    toast(resultat.retire ? "Suivi retiré." : `Ajouté à ton agenda : à suivre le ${formaterMoment(resultat.courriel.suivi.date)}`);
    return;
  }
  if (form.dataset.action === "signature-courriel") {
    const moi = membreDemo();
    if (moi) moi.signature = String(donnees.get("signature") || "").replace(/\r/g, "").trim().slice(0, 300);
    form.closest("dialog")?.close();
    sauvegarder();
    afficher();
    toast(moi?.signature ? "Signature enregistrée." : "Plus de signature sous tes courriels.");
    return;
  }
  if (form.dataset.action === "revoir-etapes") {
    const resultat = proposerSurDemarche(personnes, scenario.membreDemo, form.dataset.demarche, { source: "usager", type: "revoir-etapes", note: donnees.get("note") }, moment);
    if (!resultat.ok) {
      montrerErreur(form, "La demande n’a pas pu partir. Réessaie.");
      return;
    }
    form.closest("dialog")?.close();
    sauvegarder();
    afficher();
    toast(resultat.deja ? "Précision ajoutée à ta demande." : "Demande envoyée. L’équipe va revoir les étapes avec toi.");
    return;
  }
  if (form.dataset.action === "courriel") {
    // La signature seule ne fait pas un message.
    if (!corpsSansSignature(donnees.get("texte"), membreDemo())) {
      montrerErreur(form, "Écris un message avant d’envoyer.");
      return;
    }
    const resultat = ajouterCourriel(personnes, scenario.membreDemo, {
      destinataire: donnees.get("destinataire"),
      objet: donnees.get("objet"),
      texte: donnees.get("texte"),
      fil: donnees.get("fil"),
      enReponseA: donnees.get("enReponseA"),
    }, moment, {
      domainesExemptes: domainesAccompagnement(scenario),
      verifie: form.dataset.verifie === "1",
    });
    // Une vérification ne sert qu’à l’envoi qui l’a demandée.
    delete form.dataset.verifie;
    if (!resultat.ok && resultat.erreur === "verification") {
      demanderVerificationEnvoi(form);
      return;
    }
    if (!resultat.ok) {
      montrerErreur(form, messageErreurCourriel(resultat.erreur));
      return;
    }
    form.dataset.envoye = "1";
    const brouillonEnvoye = String(donnees.get("brouillon") || "");
    if (brouillonEnvoye) brouillonsStore().supprimer(brouillonEnvoye);
    courrielUi.composition = null;
    courrielUi.dossier = "envoyes";
    sauvegarder();
    toast("Courriel envoyé.");
    const ancre = `#/membre/messages/courriel/${resultat.courriel.id}`;
    if (location.hash === ancre) afficher({ focus: `courriel-${resultat.courriel.id}` });
    else location.hash = ancre;
    return;
  }
  if (form.dataset.action === "document" || form.dataset.action === "document-intervenant") {
    deposerDocument(form, donnees, moment);
    return;
  }
  if (form.dataset.action === "demarche") {
    const contexte = contexteDemarches();
    const resultat = contexte
      ? ajouterDemarche(personnes, String(donnees.get("personne") || ""), {
        titre: donnees.get("titre"),
        organisme: donnees.get("organisme"),
        echeance: donnees.get("echeance"),
      }, contexte)
      : { ok: false, erreur: "ferme" };
    if (!resultat.ok) {
      montrerErreur(form, resultat.erreur === "ferme" ? "Accès fermé." : "Écrivez un titre pour la démarche.");
      return;
    }
    sauvegarder();
    ajoutDemarcheOuvert = false;
    afficher();
    refocaliser("ouvrir-ajout-demarche");
    toast("Démarche ajoutée.");
    return;
  }
  if (form.dataset.action === "etape-ajout") {
    const demarche = form.dataset.demarche;
    const libelle = donnees.get("libelle");
    const contexte = contexteDemarches();
    const resultat = contexte ? ajouterEtapeDemarche(personnes, demarche, libelle, contexte) : { ok: false, erreur: "ferme" };
    if (!resultat.ok) {
      montrerErreur(form, resultat.erreur === "ferme" ? "Accès fermé." : resultat.erreur === "limite" ? "Vingt étapes au plus." : "Écrivez le nom de l’étape.", "input");
      return;
    }
    sauvegarder();
    afficher();
    refocaliser(`etape-nouvelle-${demarche}`);
    toast("Étape ajoutée.");
    return;
  }
  if (form.dataset.action === "ajout-usager") {
    const resultat = ajouterUsager(personnes, {
      prenom: donnees.get("prenom"),
      nom: donnees.get("nom"),
      organisme: scenario.organisme.nom,
      creePar: membreConnecte()?.id || "",
      date: momentCycle().date,
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez le prénom et le nom.", "#usager-prenom");
      return;
    }
    ajoutUsagerOuvert = false;
    rechercheUsager = "";
    sauvegarder();
    toast("Usager ajouté.");
    inscriptionConfiance = resultat.personne.id;
    const cible = `#/intervenant/personnes/${resultat.personne.id}`;
    focusDiffere = "confiance-prenom";
    if (location.hash === cible) afficher({ focus: "confiance-prenom" });
    else location.hash = cible;
    return;
  }
  if (form.dataset.action === "consentement") {
    recueillirConsentement(form, donnees, moment);
    return;
  }
  if (form.dataset.action === "personne-confiance") {
    const personneId = String(donnees.get("personne") || "");
    const resultat = reglerPersonneConfiance(personnes, personneId, {
      prenom: donnees.get("prenom"),
      nomFamille: donnees.get("nomFamille"),
      telephone: donnees.get("telephone"),
      courriel: donnees.get("courriel"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez le prénom, le nom et un moyen de la joindre.", form.dataset.inscription ? "#confiance-prenom" : `#confiance-${personneId}-prenom`);
      return;
    }
    noterActionDossier(personneId);
    const inscription = inscriptionConfiance === personneId;
    inscriptionConfiance = "";
    compteUi = { personne: "", ouvert: "" };
    sauvegarder();
    afficher({ focus: inscription ? "recueil-titre" : "zone-compte-titre" });
    toast("Personne de confiance enregistrée.");
    return;
  }
  if (form.dataset.action === "pause-compte") {
    const personneId = String(donnees.get("personne") || "");
    const resultat = mettreEnPause(personnes, personneId, membreConnecte()?.id, { motif: donnees.get("motif"), finPrevue: donnees.get("finPrevue") }, momentCycle());
    if (!resultat.ok) {
      const messages = { date: "La fin prévue doit être après aujourd’hui.", inactif: "Seule l’équipe active au dossier peut le faire." };
      montrerErreur(form, messages[resultat.erreur] || "La pause n’a pas pu être posée.", `#pause-fin-${personneId}`);
      return;
    }
    compteUi = { personne: "", ouvert: "" };
    sauvegarder();
    afficher({ focus: "zone-compte-titre" });
    toast("Compte en pause.");
    return;
  }
  if (form.dataset.action === "restaurer-compte") {
    const personneId = String(donnees.get("personne") || "");
    const resultat = restaurerCompte(personnes, personneId, membreConnecte()?.id, momentCycle(), {
      coordination: donnees.get("coordination"),
      code: donnees.get("code"),
    }, reglagesCycle);
    if (!resultat.ok) {
      const messages = { code: "Ce code ne correspond pas.", organisme: "Une personne de la coordination de l’organisme confirme.", inactif: "Seule l’équipe active au dossier peut le faire." };
      montrerErreur(form, messages[resultat.erreur] || "La restauration n’a pas pu se faire.", `#restaurer-code-${personneId}`);
      return;
    }
    sauvegarder();
    afficher({ focus: "zone-compte-titre" });
    toast("Compte restauré.");
    return;
  }
  if (form.dataset.action === "signer-consentement") {
    signerDepuisFormulaire(form, donnees, moment);
    return;
  }
  if (form.dataset.action === "renouveler-acces") {
    const resultat = preparerRenouvellementUsager(personnes, scenario.membreDemo, String(donnees.get("acces") || ""), { duree: donnees.get("duree") }, moment);
    if (!resultat.ok) {
      toast(resultat.erreur === "expire" ? "Cet accès est expiré." : "Choisissez une durée.");
      afficher();
      return;
    }
    sauvegarder();
    location.hash = `#/membre/acces/signer/${resultat.acces.id}`;
    return;
  }
  if (form.dataset.action === "demande-acces") {
    const motif = lireChoix(donnees, "motif", CHOIX["motifs-acces"]);
    if (!motif.ok) {
      montrerErreur(form, motif.erreur === "precision" ? "Précisez le motif." : "Cochez un motif.", "[name=motif]");
      return;
    }
    if (motif.suggestion) noterSuggestion(motif.suggestion, "Accès");
    const resultat = demanderAccesEquipe(personnes, String(donnees.get("personne") || ""), momentDemo(scenario), {
      organisme: scenario.organisme.nom,
      contact: nomIntervenant(),
      portee: motif.texte,
    });
    if (!resultat.ok && resultat.erreur === "deja") toast("L’accès est déjà activé.");
    else if (!resultat.ok && resultat.erreur === "attente") toast("La demande est déjà en attente.");
    else if (resultat.ok) {
      sauvegarder();
      afficher();
      toast("Demande envoyée. Elle apparaît des deux côtés.");
    }
    return;
  }
  if (form.dataset.action === "rappel-accueil") {
    const choix = lireChoix(donnees, "categorie", choixRappels(nomOrganismeCourrier(), articleOrganismeCourrier()));
    if (!choix.ok) {
      montrerErreur(form, choix.erreur === "precision" ? "Précise le rappel." : "Choisis un rappel.", "[name=categorie]");
      return;
    }
    if (choix.suggestion) noterSuggestion(choix.suggestion, "Accueil");
    const lieu = String(donnees.get("lieu") || "").trim();
    const resultat = ajouterRendezVous(personnes, scenario.membreDemo, {
      objet: choix.texte,
      date: donnees.get("date"),
      heure: donnees.get("heure"),
      lieu,
      organisme: lieu || "Rappel",
      duree: 30,
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indique le rappel, la date et l’heure.", "[name=categorie]");
      return;
    }
    apercuCal = {
      portee: "jour",
      jour: resultat.rdv.date,
      detail: resultat.rdv.id,
      ajout: false,
    };
    agenda.jour = resultat.rdv.date;
    agenda.mois = resultat.rdv.date.slice(0, 7);
    agenda.evenement = resultat.rdv.id;
    sauvegarder();
    afficher({ focus: `cal-rdv-${resultat.rdv.id}` });
    toast("Rappel ajouté dans ce navigateur.");
    return;
  }
  if (form.dataset.action === "rendezvous") {
    const choix = choixOuVide(donnees, "categorie", CHOIX.rencontres);
    if (choix.erreur === "precision") {
      montrerErreur(form, "Précisez le type de rencontre.", "[name=categorie-precision]");
      return;
    }
    if (choix.suggestion) noterSuggestion(choix.suggestion, "Agenda");
    const titre = String(donnees.get("objet") || "").trim();
    // Le titre est obligatoire ; le type est facultatif et le précède seulement s’il est choisi.
    if (!titre) {
      montrerErreur(form, "Ajoute un titre.", "#rdv-objet");
      return;
    }
    const objet = [choix.texte, titre].filter(Boolean).join(" — ");
    const participant = String(donnees.get("participant") || donnees.get("organisme") || "").trim();
    const modeBrut = String(donnees.get("mode") || "");
    const modeChoisi = ["personne", "mixte", "virtuel"].includes(modeBrut) ? modeBrut : "";
    const resultat = ajouterRendezVous(personnes, String(donnees.get("personne") || scenario.membreDemo), {
      objet,
      organisme: participant,
      participant,
      date: donnees.get("date"),
      heure: donnees.get("heure"),
      duree: donnees.get("duree"),
      lieu: modeChoisi === "virtuel" && !composerLieu(donnees, "rdv-lieu") ? "En ligne" : composerLieu(donnees, "rdv-lieu"),
      visio: modeChoisi ? modeChoisi !== "personne" : donnees.get("visio") === "on",
      mode: modeChoisi,
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez le titre, la date et l’heure.");
      return;
    }
    agenda.jour = resultat.rdv.date;
    agenda.mois = resultat.rdv.date.slice(0, 7);
    agenda.evenement = resultat.rdv.id;
    agenda.fenetre = null;
    document.getElementById("agenda-fenetre")?.close();
    sauvegarder();
    afficher({ focus: resultat.rdv.date === scenario.aujourdhui && agenda.mode === "liste" ? "agenda-jour-" + resultat.rdv.date : cibleFocusAgenda(resultat.rdv.id) });
    toast("Rencontre ajoutée.");
    return;
  }
  if (form.dataset.action === "texto-nouveau") {
    const texte = String(donnees.get("texte") || "");
    if (!texte.trim()) {
      montrerErreur(form, "Écris un message.", "#texte-nouveau");
      return;
    }
    const prep = preparerConversation(personnes, scenario.membreDemo, {
      contactId: donnees.get("contact"),
      libelle: donnees.get("destinataire"),
    });
    if (!prep.ok) {
      montrerErreur(form, "Choisissez un destinataire, ou écrivez un nom ou un numéro.", "#dest-texte");
      return;
    }
    const resultat = envoyerMessageTexte(personnes, scenario.membreDemo, prep.conversation.id, texte, moment);
    if (!resultat.ok) {
      montrerErreur(form, "Écris un message.", "#texte-nouveau");
      return;
    }
    texteUi.contactId = "";
    sauvegarder();
    if (!telephoneMateriel()) toast("Message envoyé."); // petit écran : la bulle suffit
    const ancre = `#/membre/messages/textos/${resultat.conversation.id}`;
    if (location.hash === ancre) afficher({ focus: "texte-message" });
    else {
      focusDiffere = "texte-message";
      location.hash = ancre;
    }
    return;
  }
  if (form.dataset.action === "texto") {
    const resultat = envoyerMessageTexte(personnes, scenario.membreDemo, String(donnees.get("conversation") || ""), donnees.get("texte"), moment);
    if (!resultat.ok) {
      montrerErreur(form, "Écris un message.", "#texte-message");
      return;
    }
    sauvegarder();
    afficher({ focus: "texte-message" });
    if (!telephoneMateriel()) toast("Message envoyé."); // petit écran : la bulle suffit
    return;
  }
  if (form.dataset.action === "lier-organisme") {
    const choisi = String(donnees.get("organisme") || "").trim();
    const autre = String(donnees.get("autre") || "").trim();
    if (autre) noterSuggestion({ famille: "organisme", precision: autre }, "Accès");
    const organisme = autre || choisi;
    const equipe = PARTENAIRES.find(([nom]) => nom === organisme)?.[1] || "";
    if (!organisme) {
      toast("Choisissez ou écrivez un organisme.");
      return;
    }
    const resultat = lierOrganisme(personnes, scenario.membreDemo, { organisme, equipe }, momentDemo(scenario));
    if (!resultat.ok) {
      toast("Cet organisme a déjà un accès actif.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Organisme lié. L’accès est actif.");
    return;
  }
  if (form.dataset.action === "quitter-organisme") {
    const organisme = String(donnees.get("organisme") || "");
    const resultat = quitterOrganisme(personnes, scenario.membreDemo, organisme, momentDemo(scenario), `Retiré par ${membreDemo().prenom}`);
    if (!resultat.ok) return;
    const intact = resultat.intact;
    const personne = resultat.personne;
    sauvegarder();
    afficher();
    const stable = intact.courriel === personne.courriel && intact.numero === personne.numero && intact.adresse === personne.adresse;
    toast(stable
      ? `Vous avez quitté ${organisme}. Votre courriel, votre numéro, votre adresse postale et votre dépôt restent les mêmes.`
      : `Vous avez quitté ${organisme}.`);
    return;
  }
  if (form.dataset.action === "fiche-volontaire") {
    const resultat = enregistrerFiche(personnes, scenario.membreDemo, {
      partagee: donnees.get("partagee") === "oui",
      langue: donnees.get("langue"),
      langueAutre: donnees.get("langueAutre"),
      moments: donnees.getAll("moments"),
      accessibilite: donnees.getAll("accessibilite"),
      accessibiliteAutre: donnees.get("accessibiliteAutre"),
      demarches: donnees.getAll("demarches"),
      demarchesAutre: donnees.get("demarchesAutre"),
    });
    if (!resultat.ok) return;
    reglerCanaux(personnes, scenario.membreDemo, donnees.getAll("canaux"));
    sauvegarder();
    afficher({ focus: "comment-me-joindre" });
    toast(resultat.fiche.partagee ? "Préférences enregistrées et partagées avec ton équipe." : "Préférences enregistrées. Elles restent chez toi.");
    return;
  }
  if (form.dataset.action === "contact" || form.dataset.action === "modifier-contact") {
    const champs = {
      prenom: donnees.get("prenom"),
      nomFamille: donnees.get("nomFamille"),
      etiquette: donnees.get("etiquette") || "",
      organisme: donnees.get("organisme") || "",
      numero: donnees.get("numero"),
      courriel: donnees.get("courriel"),
      confiance: donnees.get("confiance") === "oui",
    };
    const resultat = form.dataset.action === "modifier-contact"
      ? modifierContact(personnes, scenario.membreDemo, String(donnees.get("id") || ""), champs)
      : ajouterContact(personnes, scenario.membreDemo, champs);
    if (!resultat.ok) {
      montrerErreur(form, resultat.erreur === "introuvable" ? "Contact introuvable." : "Ajoute un nom, puis un téléphone ou un courriel.", "#contact-prenom");
      return;
    }
    sauvegarder();
    location.hash = hrefContact(resultat.contact.id);
    toast(form.dataset.action === "modifier-contact" || !resultat.cree ? "Contact mis à jour." : "Contact ajouté à ton carnet.");
    return;
  }
  if (form.dataset.action === "coffre") {
    if (!motFourni(donnees.get("mot"))) {
      montrerErreur(form, lireRoute().role === "membre" ? "Entre ton mot de passe." : "Entrez votre mot de passe.", "#coffre-mot");
      return;
    }
    coffreOuvert = lireRoute().role;
    afficher({ focus: "titre" });
    return;
  }
  if (form.dataset.action === "procuration") {
    const resultat = reglerProcuration(personnes, scenario.membreDemo, {
      active: true,
      prenom: donnees.get("prenom"),
      nomFamille: donnees.get("nomFamille"),
      lien: donnees.get("lien"),
      jusqua: donnees.get("jusqua"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez le prénom, le nom et la date de fin.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Procuration activée.");
    return;
  }
  if (form.dataset.action === "billet-equipe") {
    const texte = String(donnees.get("texte") || "").trim();
    const erreur = form.querySelector("#erreur-billet");
    if (!texte) {
      if (erreur) { erreur.textContent = "Écrivez votre message."; erreur.hidden = false; }
      return;
    }
    const pourMoi = pourBilletEquipe === "moi";
    const personneId = pourMoi ? scenario.membreDemo : (personneBilletEquipe || String(donnees.get("personne") || "") || personnes[0]?.id);
    const resultat = ouvrirBillet(personnes, personneId, {
      sujet: sujetBilletEquipe,
      pour: pourMoi ? "moi" : "personne",
      destinataire: `org:${scenario.organisme.nom}`,
      texte,
      de: "intervenant",
      attribueA: billetEquipeNom(),
    }, moment);
    if (!resultat.ok) {
      if (erreur) { erreur.textContent = resultat.erreur === "sujet" ? "Choisissez un sujet." : "Écrivez votre message."; erreur.hidden = false; }
      return;
    }
    sauvegarder();
    fermerFeuille(document.getElementById("nouveau-billet"));
    etapeBilletEquipe = 1;
    pourBilletEquipe = "";
    sujetBilletEquipe = "";
    location.hash = `#/intervenant/support/${resultat.billet.id}`;
    afficher();
    toast("Billet envoyé.");
    return;
  }
  if (form.dataset.action === "billet") {
    const route = lireRoute();
    const choix = lireChoix(donnees, "sujet", CHOIX.billets);
    if (!choix.ok) {
      montrerErreur(form, choix.erreur === "precision" ? "Précise le sujet." : "Choisis un sujet.", "[name=sujet]");
      return;
    }
    if (choix.suggestion) noterSuggestion(choix.suggestion, "Support");
    const sujet = choix.ids.find((id) => id !== "autre" && SUJETS_BILLET[id]) || "autre";
    const personneId = route.role === "intervenant" ? String(donnees.get("personne") || "") : scenario.membreDemo;
    const resultat = ouvrirBillet(personnes, personneId, {
      sujet,
      destinataire: route.role === "intervenant" ? `org:${scenario.organisme.nom}` : String(donnees.get("destinataire") || ""),
      titre: sujet === "autre" ? choix.precision : "",
      texte: donnees.get("texte"),
      de: route.role === "intervenant" ? "intervenant" : "membre",
    }, momentDemo(scenario));
    if (!resultat.ok) {
      const membre = route.role === "membre";
      montrerErreur(form, resultat.erreur === "sujet" ? (membre ? "Choisis un sujet." : "Cochez un sujet.") : (membre ? "Écris ton message." : "Écrivez votre message."));
      return;
    }
    sauvegarder();
    etapeQuestionMembre = 0;
    location.hash = `#/${route.role}/support/${resultat.billet.id}`;
    const membre = route.role === "membre";
    toast(resultat.billet.sujet === "perte"
      ? (membre ? "Demande envoyée. La récupération sans appareil est prête." : "Billet ouvert. La récupération sans appareil est prête.")
      : (membre ? `Demande envoyée à ${resultat.billet.destinataire.libelle}.` : "Billet ouvert."));
    return;
  }
  if (form.dataset.action === "consentement-deja") {
    const acces = lireAccesCouverts(donnees, "acces");
    const lieux = choixOuVide(donnees, "lieu-type", CHOIX["lieux-consentement"]);
    if (!acces.ok || lieux.erreur === "precision") {
      const message = acces.erreur === "precision" || lieux.erreur === "precision" ? "Précisez « Autre »." : "Cochez au moins un accès.";
      montrerErreur(form, message, "#erreur-consentement");
      return;
    }
    const lieuTexte = String(donnees.get("lieu") || "").trim();
    const lieu = [lieux.texte, lieuTexte].filter(Boolean).join(", ");
    const heureBrute = String(donnees.get("heure") || "").trim();
    const heureLue = heureBrute.match(/^(\d{1,2})\s*h\s*(\d{2})$/i);
    const heure = heureLue ? `${heureLue[1].padStart(2, "0")}:${heureLue[2]}` : heureBrute;
    if (acces.suggestion) noterSuggestion(acces.suggestion, "Accès");
    if (lieux.suggestion) noterSuggestion(lieux.suggestion, "Accès");
    const soumis = idsAccesSoumis(acces);
    const resultat = enregistrerConsentementDeja(personnes, String(donnees.get("personne") || ""), {
      acces: soumis.filter((id) => id !== "autre").length ? soumis : ["autre"],
      complet: acces.complet,
      libelle: acces.texte,
      lieu,
      date: donnees.get("date"),
      heure,
      note: donnees.get("note"),
    });
    if (!resultat.ok) {
      const messages = { lieu: "Indiquez le lieu.", moment: "Indiquez la date et l’heure.", acces: "Cochez au moins un accès." };
      montrerErreur(form, messages[resultat.erreur] || "Le consentement n’a pas été enregistré.", "#consent-lieu");
      return;
    }
    sauvegarder();
    afficher({ focus: "trace-consentement" });
    toast("Consentement enregistré dans la trace des choix.");
    return;
  }
  if (form.dataset.action === "signalement") {
    const choix = lireChoix(donnees, "types", CHOIX.signalement);
    if (!choix.ok) {
      montrerErreur(form, choix.erreur === "precision" ? "Précisez le problème." : "Cochez un type de problème.", "[name=types]");
      return;
    }
    const entree = {
      genre: "bogue",
      ecran: String(donnees.get("ecran") || ""),
      famille: "signalement",
      types: choix.texte,
      precision: choix.precision,
      description: String(donnees.get("description") || "").trim(),
    };
    // Le journal local ne garde ni l’image ni le journal technique : ils ne servent qu’à l’envoi.
    memoriserRetour(localStorage, entree);
    const { capture, journal } = piecesJointes();
    transmettreRetour(fetch, "/api/signalements", { ...entree, capture, journal }).then((envoye) => {
      toast(envoye ? "Signalement envoyé à l’administrateur d’Unira." : "Le signalement n’a pas pu partir. Réessayez dans un moment.");
    });
    form.reset();
    oublierSignalement();
    document.getElementById("signalement")?.close();
    return;
  }
  if (form.dataset.action === "reponse-billet") {
    const route = lireRoute();
    const resultat = repondreBillet(personnes, String(donnees.get("billet") || ""), donnees.get("texte"), momentDemo(scenario), route.role);
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez un message.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Message ajouté au billet.");
    return;
  }
  if (form.dataset.action === "mini-liste") {
    const ids = donnees.getAll("ressource");
    const resultat = envoyerMiniListe(personnes, String(donnees.get("personne") || ""), ids, catalogue211(), momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "nombre") {
      montrerErreur(form, "Cochez une, deux ou trois ressources.");
      return;
    }
    if (!resultat.ok && resultat.erreur === "textos") {
      montrerErreur(form, "Cette personne n’a pas accepté les textos.");
      return;
    }
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Mini-liste envoyée par texto.");
  }
}

function ouvrirApercu(personneId, documentId) {
  const personne = trouverPersonne(personnes, personneId);
  const fiche = personne?.documents.find((item) => item.id === documentId);
  if (!personne || !fiche) return;
  const route = lireRoute();
  if (depotVerrouille(personne)) {
    toast("Le dépôt est verrouillé.");
    return;
  }
  if (route.role === "intervenant" && !contenuDocumentVisible(personne, fiche, "intervenant")) {
    toast("Ce document n’est pas partagé.");
    return;
  }
  if (route.role === "intervenant") {
    const note = noterConsultation(personnes, personne.id, fiche.id, momentDemo(scenario), nomConsultante());
    if (note.ajoute) sauvegarder();
  }
  const boite = document.getElementById("apercu");
  document.getElementById("apercu-titre").textContent = fiche.nom;
  attestationGenre = "document";
  specimenOuvert = { fiche, personne };
  copieRemise = null;
  reglerApercu({});
  const corps = document.getElementById("apercu-corps");
  corps.innerHTML = renduSpecimen(fiche, personne);
  if (!boite.open) boite.showModal();
}

function reglerOrdreCanaux(id, action) {
  const ordre = canauxContact(membreDemo());
  const index = ordre.indexOf(id);
  if (action === "ajouter") {
    if (index < 0) ordre.push(id);
  } else if (index >= 0 && action === "retirer") {
    ordre.splice(index, 1);
  } else if (index >= 0 && action === "monter" && index > 0) {
    [ordre[index - 1], ordre[index]] = [ordre[index], ordre[index - 1]];
  } else if (index >= 0 && action === "descendre" && index < ordre.length - 1) {
    [ordre[index + 1], ordre[index]] = [ordre[index], ordre[index + 1]];
  } else {
    return;
  }
  const resultat = reglerCanaux(personnes, scenario.membreDemo, ordre);
  if (!resultat.ok) return;
  sauvegarder();
  afficher({ focus: "comment-me-joindre" });
  toast("Canaux mis à jour. Aucun n’est obligatoire.");
}

// L’aperçu repart toujours à la taille normale ; chaque document a son Imprimer, et son Télécharger sauf une image déposée.
function reglerApercu({ telecharger = true }) {
  document.getElementById("apercu").classList.remove("agrandi");
  const zoom = document.querySelector("#apercu [data-zoom]");
  zoom.textContent = "Agrandir";
  zoom.setAttribute("aria-pressed", "false");
  document.getElementById("imprimer-attestation").hidden = false;
  document.getElementById("telecharger-attestation").hidden = !telecharger;
}

function ouvrirAttestation(personneId, genre = "domiciliation") {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return;
  attestationGenre = genre === "residence" ? "residence" : "domiciliation";
  const boite = document.getElementById("apercu");
  document.getElementById("apercu-titre").textContent = attestationGenre === "residence" ? "Attestation de résidence" : "Attestation de domiciliation";
  reglerApercu({});
  const corps = document.getElementById("apercu-corps");
  corps.innerHTML = attestationGenre === "residence"
    ? renduAttestationResidence(personne, scenario.aujourdhui)
    : renduAttestation(personne, scenario.aujourdhui);
  if (!boite.open) boite.showModal();
}

/** Une vraie pièce (téléversée ou numérisée), avec une image : elle ne sort qu’en « copie remise ». */
function pieceReelle(fiche) {
  return Boolean(fiche && (fiche.origine === "telephone" || fiche.origine === "televerse") && typeof fiche.image === "string" && fiche.image.startsWith("data:image/"));
}

/** Formulaire dans l’aperçu : à qui va la copie, pour quoi ; l’intervenant peut noter « original vu ». */
function afficherFormulaireCopie(action) {
  const { fiche } = specimenOuvert || {};
  if (!fiche) return;
  const intervenant = lireRoute().role === "intervenant";
  const corps = document.getElementById("apercu-corps");
  corps.innerHTML = `<form class="copie-remise-form" data-action="copie-remise" data-suite="${action}" novalidate ${SANS_GESTIONNAIRE}>
    <h3>Copie remise par Unira</h3>
    <p class="meta">Le destinataire et la date sont écrits en travers de l’image : la copie ne pourra pas servir ailleurs. L’envoi est noté dans l’historique du document.</p>
    <div class="field">
      <label for="copie-destinataire">Destinataire</label>
      <input id="copie-destinataire" name="destinataire" maxlength="${LONGUEUR_MAX_DESTINATAIRE}" placeholder="Ex. : Refuge du quartier" required ${SANS_GESTIONNAIRE}>
      <p class="field-error" id="copie-destinataire-erreur" hidden>Indiquer à qui va la copie.</p>
    </div>
    <div class="field">
      <label for="copie-usage">Pour quoi <span class="aide">Facultatif</span></label>
      <input id="copie-usage" name="usage" maxlength="${LONGUEUR_MAX_USAGE}" placeholder="Ex. : demande d’hébergement" ${SANS_GESTIONNAIRE}>
    </div>
    ${intervenant ? `<label class="ligne-choix"><input type="checkbox" name="original-vu" ${SANS_GESTIONNAIRE}> J’ai vu l’original de cette pièce</label>` : ""}
    <p class="meta">Unira ne certifie pas la pièce : la copie le dit.</p>
    <div class="actions">
      <button type="button" class="btn" data-copie-annuler>Annuler</button>
      <button type="submit" class="btn primary">${action === "imprimer" ? "Préparer et imprimer" : "Préparer et télécharger"}</button>
    </div>
  </form>`;
  document.getElementById("copie-destinataire")?.focus();
}

async function preparerCopieRemise(form) {
  const { fiche, personne } = specimenOuvert || {};
  if (!fiche || !personne) return;
  const donnees = new FormData(form);
  const erreur = document.getElementById("copie-destinataire-erreur");
  const intervenant = lireRoute().role === "intervenant";
  const moment = momentDemo(scenario);
  const resultat = noterCopieRemise(personnes, personne.id, fiche.id, {
    destinataire: donnees.get("destinataire"),
    usage: donnees.get("usage"),
    originalVuPar: intervenant && donnees.get("original-vu") ? scenario.organisme.nom : "",
    par: intervenant ? nomConsultante() : "",
  }, moment);
  if (!resultat.ok) {
    if (erreur) erreur.hidden = false;
    document.getElementById("copie-destinataire")?.focus();
    return;
  }
  sauvegarder();
  // L’historique de la carte montrera la copie remise une fois l’aperçu fermé (afficher() le fermerait).
  rafraichirApresApercu = true;
  const url = await dessinerCopieRemise({
    recto: fiche.image,
    verso: fiche.verso,
    titre: fiche.nom,
    destinataire: resultat.copie.destinataire,
    usage: resultat.copie.usage,
    date: resultat.copie.date,
    originalVu: resultat.document.originalVu,
  });
  copieRemise = { url, nom: nomCopieRemise(fiche.nom, resultat.copie.destinataire, resultat.copie.date) };
  document.getElementById("apercu-corps").innerHTML = `<img class="copie-remise" src="${url}" alt="Copie remise à ${echapper(resultat.copie.destinataire)}, filigranée">`;
  if (form.dataset.suite === "imprimer") {
    await document.querySelector("#apercu-corps .copie-remise")?.decode().catch(() => {});
    window.print();
  } else {
    telechargerCopieRemise();
  }
}

function telechargerCopieRemise() {
  if (!copieRemise) return;
  const lien = document.createElement("a");
  lien.href = copieRemise.url;
  lien.download = copieRemise.nom;
  lien.click();
  toast("Copie remise téléchargée dans ce navigateur.");
}

async function telechargerSpecimenOuvert() {
  const { fiche, personne } = specimenOuvert || {};
  if (!fiche) return;
  if (pieceReelle(fiche)) {
    if (copieRemise) telechargerCopieRemise();
    else afficherFormulaireCopie("telecharger");
    return;
  }
  let feuilleStyle = "";
  try { feuilleStyle = await (await fetch(new URL("css/unira.css", document.baseURI))).text(); } catch { /* la page reste lisible sans la mise en forme */ }
  const page = `<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>${echapper(fiche.nom)} — spécimen</title><style>${feuilleStyle}</style></head><body style="background:#efeae4;padding:1rem">${renduSpecimen(fiche, personne)}</body></html>`;
  const lien = document.createElement("a");
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  lien.href = url;
  lien.download = `${String(fiche.nom).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}-specimen.html`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast("Spécimen téléchargé dans ce navigateur.");
}

function telechargerAttestation(personne) {
  if (attestationGenre === "document") {
    telechargerSpecimenOuvert();
    return;
  }
  const page = attestationGenre === "residence"
    ? htmlAttestationResidence(personne, scenario.aujourdhui)
    : htmlAttestation(personne, scenario.aujourdhui);
  const lien = document.createElement("a");
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  lien.href = url;
  lien.download = attestationGenre === "residence"
    ? "attestation-residence-specimen.html"
    : "attestation-domiciliation-specimen.html";
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast("Spécimen téléchargé dans ce navigateur.");
}

function cacherEcran() {
  coffreOuvert = "";
  try { sessionStorage.setItem("unira-session-fermee", "1"); } catch { /* la sortie visuelle continue */ }
  afficher();
}

function masquerPourSortie() {
  document.documentElement.classList.add("sortie-en-cours");
  document.title = "Session fermée";
  for (const id of ["marque-laterale", "marque-mobile", "titre"]) {
    const element = document.getElementById(id);
    if (element) element.textContent = "";
  }
  for (const id of ["admin-nav", "admin-main"]) {
    document.getElementById(id)?.replaceChildren();
  }
  for (const boite of document.querySelectorAll("dialog[open]")) {
    try { boite.close(); } catch { /* déjà fermée */ }
  }
}

async function quitterRapidement() {
  if (sortieEnCours) return;
  sortieEnCours = true;
  masquerPourSortie();
  try { effacerEtatLocal(sessionStorage, localStorage); } catch { /* la navigation continue */ }
  personnes = [];
  scenario = null;
  const sortie = await verrouillerSession(fetch);
  window.location.replace(sortie.replace);
}

function reprendreEcran() {
  try { sessionStorage.removeItem("unira-session-fermee"); } catch { /* on reprend quand même */ }
  afficher({ focus: "titre" });
}

function onEchap(event) {
  if (event.key !== "Escape" || sortieEnCours) return;
  const decision = interpreterEchap({
    touche: event.key,
    repetition: event.repeat,
    dialogueOuvert: Boolean(document.querySelector("dialog[open], md-dialog[open]")),
    ecranCache: sessionFermee(),
    dernier: dernierEchap,
    maintenant: Date.now(),
  });
  dernierEchap = decision.dernier;
  if (decision.action === "quitter") {
    event.preventDefault();
    quitterRapidement();
    return;
  }
  if (decision.action === "cacher") {
    event.preventDefault();
    cacherEcran();
  }
}

function onToucheSegment(event) {
  const onglet = event.target.closest?.("[role='tab']");
  if (!onglet || !onglet.closest("[role='tablist']")) return;
  if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
  const liste = onglet.closest("[role='tablist']");
  const onglets = [...liste.querySelectorAll("[role='tab']")];
  const index = onglets.indexOf(onglet);
  if (index < 0) return;
  event.preventDefault();
  const cible = onglets[prochainIndexOnglet(index, onglets.length, event.key)];
  const href = cible.getAttribute("href") || "";
  if (href && location.hash !== href) {
    focusOngletClavier = true;
    location.hash = href;
    return;
  }
  cible.focus();
}

function onToucheSelecteur(event) {
  const touches = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"];
  if (!touches.includes(event.key)) return;
  const boutons = [...event.currentTarget.querySelectorAll("[data-basculer]")].filter((bouton) => !bouton.hidden);
  const index = boutons.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const sens = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const cible = boutons[(index + sens + boutons.length) % boutons.length];
  // « Administration » ouvre une autre page : les flèches y posent le focus, Entrée l’ouvre.
  if (cible.dataset.basculer === "admin") {
    cible.focus();
    return;
  }
  garderFocusSelecteur = true;
  basculer(cible.dataset.basculer);
  cible.focus();
}

function afficherErreurLecture() {
  document.getElementById("titre").textContent = "Démo Unira";
  document.title = "Démo Unira";
  document.getElementById("admin-main").innerHTML = `<div class="panel lecture-impossible" role="alert"><h2>Votre espace n’a pas pu s’afficher.</h2><p>Rechargez la page. Si ça continue, demandez de l’aide à un intervenant.</p><div class="actions"><a class="btn primary" href="${echapper(location.pathname + location.search)}">Réessayer</a></div><details class="replie"><summary>Détail technique</summary><p class="meta">Les données de démonstration n’ont pas pu être lues.</p></details></div>`;
}

function appliquerBandeauReglage() {
  const zone = document.getElementById("bandeau-reglage");
  if (!zone) return;
  if (!reglagesDemo.bandeauActif || !reglagesDemo.bandeauTexte) {
    zone.hidden = true;
    zone.textContent = "";
    return;
  }
  zone.hidden = false;
  zone.textContent = reglagesDemo.bandeauTexte;
}

function demarrer() {
  if (!/^#\/(membre|intervenant)\//.test(location.hash)) {
    history.replaceState(null, "", "#/membre/accueil");
  }
  majTheme();
  const mediaTheme = window.matchMedia("(prefers-color-scheme: dark)");
  mediaTheme.addEventListener("change", appliquerThemeSysteme);
  document.getElementById("retirer-compris").addEventListener("change", (event) => {
    document.getElementById("retirer-confirmer").disabled = !event.target.checked;
  });
  document.body.addEventListener("click", onClic);
  let minuterieAjustement = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(minuterieAjustement);
    minuterieAjustement = window.setTimeout(ajusterCalendrierAccueil, 150);
  });
  document.fonts?.ready?.then(ajusterCalendrierAccueil);
  document.getElementById("agenda-fenetre")?.addEventListener("close", () => {
    const fenetre = agenda.fenetre;
    agenda.fenetre = null;
    // Fermée après un envoi : afficher() a déjà placé le focus.
    if (!fenetre) return;
    // La ligne d’où l’on venait a pu être redessinée : le focus y revient quand même.
    const retour = fenetre?.type === "evenement"
      ? document.getElementById(idRangee({ id: fenetre.id })) || document.getElementById(`cal-rdv-${fenetre.id}`)
      : document.querySelector("#admin-main [data-agenda-planifier]");
    if (retour && !retour.contains(document.activeElement)) retour.focus({ preventScroll: true });
  });
  document.body.addEventListener("change", onChangement);
  // Envoi d’une note, d’un texto ou d’un message au Support : le brouillon part avant le
  // traitement (sinon il reviendrait dans le champ au rendu suivant) ; s’il y a une erreur,
  // le formulaire reste et son brouillon est regardé.
  // Intervenant, tiers, organisme : aucune action ne vise un autre usager que celui du dossier ouvert.
  const gardeDossier = (event) => {
    const cible = event.target instanceof Element ? event.target : null;
    if (!cible || !cible.closest("#admin-main, #agenda-fenetre")) return;
    const porteur = cible.closest("[data-personne], [data-perte], [data-remise], [data-lettre]");
    const visee = porteur
      ? (porteur.dataset.personne ?? porteur.dataset.perte ?? porteur.dataset.remise ?? porteur.dataset.lettre)
      : (cible instanceof HTMLFormElement ? cible.elements.namedItem("personne")?.value : undefined);
    if (visee === undefined || actionPermise(visee)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  document.addEventListener("click", gardeDossier, true);
  document.addEventListener("submit", gardeDossier, true);
  document.getElementById("apercu")?.addEventListener("close", () => {
    if (!rafraichirApresApercu) return;
    rafraichirApresApercu = false;
    afficher();
  });
  document.body.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !(CHAMPS_SAISIE[form.dataset.action] || FORMULAIRES_COMPLETS.includes(form.dataset.action))) return;
    effacerBrouillonSaisie(stockage, cleDeFormulaire(form, lireRoute().role) || cleFormulaireComplet(form, lireRoute().role));
    form.dataset.envoye = "1";
    window.setTimeout(() => {
      // Seule une erreur affichée garde le formulaire : alors seulement, on regarde le brouillon.
      if (!form.isConnected || !form.querySelector(".field-error:not([hidden])")) return;
      delete form.dataset.envoye;
      garderSaisies();
    }, 0);
  }, true);
  document.body.addEventListener("submit", onEnvoyer);
  document.addEventListener("keydown", onEchap);
  // Nom d’une étape : Entrée valide le champ (une étape n’a pas de retour à la ligne).
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.target.matches?.("[data-etape-renommer]")) return;
    event.preventDefault();
    event.target.blur();
  });
  // Taper le numéro au clavier fait le même son que les touches à l’écran.
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.target?.id !== "numero-compose" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[0-9*#]$/.test(event.key)) jouerTouche(event.key);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.target.id === "numero-compose") {
      event.preventDefault();
      lancerAppel(numeroCompose, numeroCompose);
      return;
    }
    if (event.target.id === "dest-texte" && event.target.closest(".msg-nouveau")) {
      event.preventDefault();
      validerDestinataire(event.target.form);
      return;
    }
    // Petit écran : Entrée passe à la ligne, l’envoi se fait avec le bouton rond.
    const zone = event.target.closest?.(".saisie-texte, .nouveau-texte");
    if (!zone || zone.classList.contains("msg-materiel") || event.target.tagName !== "TEXTAREA") return;
    event.preventDefault();
    zone.requestSubmit();
  });
  for (const selecteur of document.querySelectorAll(".vue-switch")) selecteur.addEventListener("keydown", onToucheSelecteur);
  document.addEventListener("keydown", onToucheSegment);
  document.querySelector(".admin-cadre")?.addEventListener("scroll", () => peindreBoutonClavier(true), { passive: true });
  // Les onglets du Téléphone restent collés sous l’en-tête, dont la hauteur change (sous-titre, zone sûre du haut).
  const entete = document.querySelector(".admin-header");
  if (entete && "ResizeObserver" in window) {
    const mesurer = () => document.documentElement.style.setProperty("--hauteur-entete", `${Math.round(entete.getBoundingClientRect().height)}px`);
    new ResizeObserver(mesurer).observe(entete);
    mesurer();
  }
  // Grand texte (200 %) : « Quitter » passe en icône seule pour laisser sa place au titre.
  const racine = document.documentElement;
  const suivreTailleTexte = () => racine.classList.toggle("texte-agrandi", parseFloat(getComputedStyle(racine).fontSize) >= 20);
  suivreTailleTexte();
  window.addEventListener("resize", suivreTailleTexte);
  window.addEventListener("load", suivreTailleTexte);
  window.matchMedia(MEDIA_PETIT_ECRAN).addEventListener("change", async () => {
    await chargerMateriel();
    if (["telephone", "textos", "courriel"].includes(lireRoute().sous)) afficher();
  });
  document.getElementById("signalement")?.addEventListener("close", () => oublierSignalement());
  document.getElementById("boite-revenir").addEventListener("close", (event) => {
    if (event.target.returnValue !== "ok") return;
    effacerPersonnes(stockage);
    effacerTousBrouillonsSaisie(stockage);
    personnes = personnesInitiales(scenario);
    agenda = { mois: "", jour: "", evenement: "", personne: "", mode: "liste", fenetre: null };
    apercuCal = etatCalendrierInitial();
    courrielUi = { dossier: "reception", recherche: "", composition: null, gestion: null };
    texteUi = { contactId: "" };
    appelUi = null;
    numeroCompose = "";
    identiteUi = SCAN_VIDE();
    afficher({ focus: "titre" });
    toast("Données de départ rétablies.");
  });
  document.body.addEventListener("input", onSaisie);
  document.addEventListener("remove", (event) => {
    if (!event.target.closest?.(".msg-pastilles")) return;
    event.preventDefault();
    retirerDestinataire();
  }, true);
  // Envoyer ne retire pas le focus du champ : le clavier reste ouvert et la barre du bas ne bouge pas sous le doigt.
  document.addEventListener("mousedown", (event) => { if (event.target.closest?.(".msg-envoyer")) event.preventDefault(); });
  document.addEventListener("pointerdown", (event) => {
    const zero = event.target.closest(".tel-clavier-materiel [data-touche='0']");
    if (!zero || zero.disabled) return;
    plusParAppuiLong = false;
    window.clearTimeout(minuterieZero);
    minuterieZero = window.setTimeout(() => {
      minuterieZero = 0;
      plusParAppuiLong = true;
      if (!numeroCompose) {
        numeroCompose = "+";
        afficherNumeroCompose();
      }
    }, 500);
  });
  const finAppuiZero = () => { if (minuterieZero) { window.clearTimeout(minuterieZero); minuterieZero = 0; } };
  const arreterEffacerLong = () => {
    if (minuterieEffacer) { window.clearTimeout(minuterieEffacer); minuterieEffacer = 0; }
    if (intervalleEffacer) { window.clearInterval(intervalleEffacer); intervalleEffacer = 0; }
  };
  document.addEventListener("pointerdown", (event) => {
    const bouton = event.target.closest("[data-effacer-touche]");
    if (!bouton || bouton.disabled) return;
    ignorerClicApresEffacerLong = false;
    arreterEffacerLong();
    minuterieEffacer = window.setTimeout(() => {
      minuterieEffacer = 0;
      ignorerClicApresEffacerLong = true;
      const retirer = () => {
        if (!numeroCompose) {
          arreterEffacerLong();
          majBoutonEffacer();
          return;
        }
        numeroCompose = numeroCompose.slice(0, -1);
        afficherNumeroCompose();
      };
      retirer();
      intervalleEffacer = window.setInterval(retirer, 70);
    }, 400);
  });
  const finAppuiZeroOuEffacer = () => {
    finAppuiZero();
    arreterEffacerLong();
    if (ignorerClicApresEffacerLong) window.setTimeout(() => { ignorerClicApresEffacerLong = false; }, 500);
  };
  document.addEventListener("pointerup", finAppuiZeroOuEffacer);
  document.addEventListener("pointercancel", finAppuiZeroOuEffacer);
  document.addEventListener("contextmenu", (event) => {
    if (event.target.closest(".tel-clavier-materiel [data-touche='0'], [data-effacer-touche]")) event.preventDefault();
  });
  document.addEventListener("focusin", majClavierVirtuel);

  document.addEventListener("focusout", () => window.setTimeout(majClavierVirtuel, 0));

  window.visualViewport?.addEventListener("resize", majClavierVirtuel);
  window.visualViewport?.addEventListener("scroll", majClavierVirtuel);
  window.addEventListener("resize", majClavierVirtuel);
  window.addEventListener("orientationchange", majClavierVirtuel);
  window.addEventListener("hashchange", () => {
    // Rédaction petit écran quittée par le retour du téléphone : le brouillon est gardé s’il n’est pas vide.
    const redaction = document.querySelector(".courriel-redaction");
    if (redaction && !redaction.dataset.ferme && !redaction.dataset.envoye && enregistrerBrouillonCourant()?.brouillon) toast("Brouillon enregistré");
    courrielUi.composition = null;
    const route = lireRoute();
    if (!coffreResteOuvert(route, coffreOuvert)) coffreOuvert = "";
    const gardeContact = route.vue === "messages" && route.sous === "textos" && route.id === "nouveau";
    if (!gardeContact) texteUi.contactId = "";
    const focus = focusOngletClavier ? "onglet-courant" : (focusDiffere || "titre");
    focusOngletClavier = false;
    focusDiffere = "";
    afficher({ focus });
  });
  setInterval(() => {
    const decompte = document.querySelector("[data-decompte]");
    // Code expiré, fenêtre encore ouverte : un nouveau code, court lui aussi, sans rien à refaire.
    if (decompte && identiteUi.ouvert && identiteUi.etape === 0 && !jetonValide(identiteUi.jeton)) {
      identiteUi.jeton = creerJetonIdentite();
      identiteUi.adresse = "";
      identiteUi.relaisId = "";
      // Les anciens codes restent dans identiteUi.relais : toujours écoutés jusqu’à leur fin.
      preparerRelais();
      afficher();
    } else if (decompte) decompte.textContent = texteDecompte(identiteUi.jeton);
    // Une seconde sur deux : la photo du téléphone est-elle arrivée ?
    tourRelais = (tourRelais + 1) % 2;
    if (decompte && tourRelais === 0) guetterRelais();
    const horloge = document.querySelector("[data-horloge]");
    if (horloge) {
      const heure = heureActuelle();
      if (horloge.textContent !== heure) {
        horloge.textContent = heure;
        horloge.setAttribute("aria-label", `Heure : ${heure}`);
      }
    }
  }, 1000);
  demarrerMinuteur({ toast, avantDeconnexion: enregistrerBrouillonCourant, apresFermeture: oublierSurCePoste, raisonPause: raisonPauseSession });
  document.getElementById("retour-ecran")?.addEventListener("click", (event) => {
    if (!redactionMobileOuverte()) return;
    event.stopImmediatePropagation();
    fermerRedactionMobile();
  }, true);
  demarrerBarreMobile({ reduitMouvement });
  demarrerAppli({ toast, avantDeconnexion: enregistrerBrouillonCourant });
  demarrerTestAudio({ toast });
  // Le cycle de vie se réévalue au retour sur l’onglet et toutes les heures (changement de jour).
  const reevaluer = () => { if (document.visibilityState === "visible" && evaluerCycle()) afficher(); };
  document.addEventListener("visibilitychange", reevaluer);
  window.addEventListener("focus", reevaluer);
  setInterval(reevaluer, 60 * 60 * 1000);
  // Fermer l’onglet ou recharger garde aussi le brouillon.
  window.addEventListener("pagehide", () => { enregistrerBrouillonCourant(); synchroniserBrouillons(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    enregistrerBrouillonCourant();
    synchroniserBrouillons();
  });
  window.setInterval(synchroniserBrouillons, CADENCE_SYNCHRO_MS);
  surveillerMaconnerie();
  afficher();
}

function onSaisie(event) {
  const formSaisie = event.target.closest?.("form[data-action]");
  if (formSaisie && CHAMPS_SAISIE[formSaisie.dataset.action]) formSaisie.dataset.modifie = "1";
  if (event.target.closest?.("#courriel-composer") || (formSaisie && CHAMPS_SAISIE[formSaisie.dataset.action])) brouillonDiffere();
  else if (formSaisie && FORMULAIRES_COMPLETS.includes(formSaisie.dataset.action)) {
    formSaisie.dataset.modifie = "1";
    brouillonDiffere();
  }
  if (event.target.id === "signature-nom") {
    majBoutonSignature();
    return;
  }
  const formMsg = event.target.closest?.(".msg-materiel");
  if (formMsg) {
    if (event.target.id === "dest-texte") {
      delete event.target.dataset.pastille;
      filtrerContactsMessage(formMsg);
    }
    if (event.target.tagName === "TEXTAREA") ajusterSaisie(event.target);
    majEnvoiMessage(formMsg);
    return;
  }
  if (event.target.id === "numero-compose") {
    numeroCompose = nettoyerNumero(event.target.value).slice(0, 20);
    const affiche = formaterNumeroNA(numeroCompose);
    if (event.target.value !== affiche) event.target.value = affiche;
    majBoutonEffacer();
    filtrerSuggeres();
    return;
  }
  if (event.target.id === "recherche-usager") {
    rechercheUsager = event.target.value;
    const zone = document.getElementById("liste-usagers");
    if (zone) zone.outerHTML = htmlListeUsagers();
    placerMaconnerie(document.getElementById("admin-main"));
    return;
  }
  if (event.target.id !== "recherche-courriel") return;
  const pos = event.target.selectionStart;
  const id = event.target.id;
  if (id === "recherche-courriel") courrielUi.recherche = event.target.value;
  afficher();
  const champ = document.getElementById(id);
  if (!champ) return;
  champ.focus();
  if (typeof pos === "number") champ.setSelectionRange(pos, pos);
}

// Scénario : d’abord celui intégré à la page (aucun fichier à télécharger), sinon data/scenario.json.
async function lireScenario() {
  const integre = document.getElementById("unira-scenario");
  if (integre?.textContent?.trim()) {
    try {
      return JSON.parse(integre.textContent);
    } catch {
      // Bloc intégré illisible : on retombe sur le fichier.
    }
  }
  const reponseScenario = await fetch(adresseDepuisJs("../data/scenario.json"));
  if (!reponseScenario.ok) throw new Error("lecture");
  return reponseScenario.json();
}

async function chargerScenarioEtDemarrer() {
  try {
    scenario = ancrerScenario(await lireScenario(), dateIsoLocale());
    ancrerAffichage(scenario.aujourdhui);
    // Navigateur : ce qu’une ancienne version aurait laissé dans localStorage part tout de suite.
    if (!estAppliDocument()) effacerDonneesPoste(localStorage);
    personnes = lirePersonnes(scenario, stockage);
    // Une visite enregistrée avant le parcours le reçoit du scénario, sans perdre le reste.
    for (const personne of personnes) {
      const source = scenario.personnes.find((item) => item.id === personne.id);
      if (!personne.parcours && source?.parcours) personne.parcours = structuredClone(source.parcours);
    }
    reglagesCycle = lireReglagesCycle();
    evaluerCycle(true);
    reglagesDemo = await chargerReglagesDemo(fetch);
    appliquerBandeauReglage();
    await chargerMateriel();
    brancherAssistants(document);
    brancherLieux(document);
    brancherChampsDate(document);
    brancherGlisserCourriel();
    brancherFeuilles(document, {
      charger: () => chargerMateriel(true),
      echec: () => toast("La fenêtre n’a pas pu s’ouvrir. Recharge la page."),
    });
    appliquerAuDocument(document);
    try {
      demarrer();
    } catch {
      afficherErreurLecture();
    }
  } catch {
    afficherErreurLecture();
  }
}

// Lancé sans attendre (plus d’attente de premier niveau, incompatible avec un script classique).
chargerScenarioEtDemarrer();

