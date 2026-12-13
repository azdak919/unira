/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Les deux écrans lisent les mêmes personnes. Le contenu d’un courriel
   ou d’un message vocal ne sort jamais vers l’équipe d’accompagnement. */

import { adresseUnira, attribuerAdressesUnira, renommerDansCourriels } from "./adresse-unira.js";
import { ETIQUETTES_AVEC_ORGANISME, ETIQUETTES_CONTACT } from "./etiquettes-contact.js";
import { ACCES_STANDARDS } from "./choix.js";
import { assurerTextosVocaux } from "./vocal-textos.js";
import {
  IDS_MODULES,
  PERSONNEL_PARTENAIRES,
  accesNominatif,
  depuisAnciensElements,
  etatEcheance,
  libelleEquipe,
  modulesDeAcces,
  moduleAutorise,
  accesPourModule,
  normaliserModules,
  phraseModules,
  trouverIntervenant,
} from "./acces-modules.js";
import { ajouterEntree, sceller } from "./journal-acces.js";
import { aLOrganisme, formaterDateLongue, formaterHeure } from "./texte.js";
import { genererPdfConsentement } from "./pdf-consentement.js";
import {
  REGLAGES_CYCLE_DEFAUT,
  appliquerTransition,
  assurerCycle,
  composerAvis,
  creerEnvoyeurDemo,
  cycleInitial,
  etapeCycleVie,
  leverPause,
  normaliserReglages,
  noterActionEquipe,
  plusMois,
  poserPause,
  restaurerCycle,
  transitionsAFaire,
} from "./cycle-vie.js";

export const CLE_STOCKAGE = "unira-demo-v10";
// Envois du jour, comptés par destinataire (pas par courriel) : un seul courriel à
// 300 adresses ne passe pas sous le seuil. Les adresses de l’organisme qui accompagne
// la personne ne comptent pas : on ne freine jamais un message à son intervenante.
export const QUOTA_ENVOIS = 15; // au-delà : vérification antirobot à chaque envoi
export const PLAFOND_ENVOIS = 40; // plafond ferme : les envois reprennent le lendemain
export const QUOTA_DESTINATAIRES = 5; // par courriel
export const MAX_DOSSIERS_PERSO = 12;
export const LONGUEUR_NOM_DOSSIER = 40;

const CLES_CONSENTEMENT = ["numerisation", "textos", "sauvegarde", "partage", "statistiques", "ouvrirCourrier"];

let compteur = 0;

export function nouvelId(prefixe) {
  compteur += 1;
  return `${prefixe}-${Date.now().toString(36)}-${compteur}`;
}

export function personnesInitiales(scenario) {
  return normaliserDureesAcces(migrerV15versV16(migrerV14versV15(structuredClone(scenario.personnes), scenario), scenario, { depuisStockage: false }));
}

/**
 * Aucun accès n’est illimité : un an au plus. Rattrape les données gardées avant cette règle
 * (accès actifs sans fin ou au-delà d’un an, demandes « jusqu’au retrait ») sans rien effacer.
 * Idempotent : à chaque lecture du stockage, et aussi sur le scénario.
 */
export function normaliserDureesAcces(personnes) {
  for (const personne of personnes) {
    for (const acces of listeAcces(personne)) {
      const encours = acces.statut === "actif" || acces.statut === "en-attente" || acces.statut === "a-signer";
      const trop = Number(acces.dureeJours) > DUREE_MAX_JOURS;
      if (!encours && !trop) continue;
      if (!acces.dureeJours && acces.dateFin && acces.dateActivation) {
        const ecart = ecartJoursIso(acces.dateActivation, acces.dateFin);
        if (ecart > 0) acces.dureeJours = ecart;
      }
      const jours = joursPlafonnes(acces.dureeJours);
      const libelleOk = DUREES_ACCES.some(([, libelle]) => libelle === acces.duree) && !trop && acces.dureeJours;
      acces.dureeJours = jours;
      if (!libelleOk) acces.duree = libelleDuree(jours);
      if (acces.statut !== "actif") continue;
      const depuis = acces.dateActivation || acces.dateDemande || dateIsoLocale();
      if (!acces.dateActivation) acces.dateActivation = depuis;
      const limite = ajouterJoursIso(depuis, jours);
      if (!acces.dateFin || String(acces.dateFin) > limite) acces.dateFin = limite;
    }
  }
  return personnes;
}

// Version 15 : organisme créateur, moyen de joindre la personne de confiance, cycle de vie du compte.
// Version 16 : accès par module, rattachés à un intervenant nommé ; journal des accès chaîné ;
// chaque message vocal a son texto (transcription et lien vers la boîte vocale).
export const VERSION_STOCKAGE = 16;

export function migrerV14versV15(personnes, scenario = {}) {
  const organisme = scenario?.organisme?.nom || "Maison des Berges";
  for (const personne of personnes) {
    const source = (scenario?.personnes || []).find((item) => item.id === personne.id);
    if (!personne.organismeCreateur) personne.organismeCreateur = source?.organismeCreateur || personne.relais?.organisme || organisme;
    if (personne.relais && typeof personne.relais.confianceJoindre !== "string") personne.relais.confianceJoindre = "";
    if (!personne.cycleVie) {
      personne.cycleVie = source?.cycleVie ? structuredClone(source.cycleVie) : cycleInitial(null);
      if (!source?.cycleVie) personne.cycleVie.derniereConnexion = scenario?.aujourdhui || null;
    }
    assurerCycle(personne, scenario?.aujourdhui);
  }
  return personnes;
}

const PERSONNEL_DEMO = () => [...COLLEGUES_DEMO, ...PERSONNEL_PARTENAIRES];

function qualifierAcces(acces) {
  const membre = trouverIntervenant(PERSONNEL_DEMO(), { id: acces.intervenantId, nom: acces.contact, organisme: acces.organisme });
  return {
    id: acces.intervenantId || membre?.id || "",
    nom: acces.contact || "",
    organisme: acces.organisme || "",
    role: acces.intervenantRole || membre?.role || "",
  };
}

// depuisStockage : vrai pour des données gardées par une version précédente (anciens identifiants de cases).
export function migrerV15versV16(personnes, scenario = {}, { depuisStockage = true } = {}) {
  for (const personne of personnes) {
    const source = (scenario?.personnes || []).find((item) => item.id === personne.id);
    for (const acces of listeAcces(personne)) {
      const modele = (source?.acces || []).find((item) => item.id === acces.id);
      if (depuisStockage && Array.isArray(acces.elements)) {
        const converti = depuisAnciensElements(acces.elements);
        // Un ancien « Accès complet » couvrait tout : il couvre tous les modules.
        acces.elements = acces.complet === true ? [...IDS_MODULES] : converti.elements;
        if (converti.rappels) acces.rappels = true;
        acces.complet = acces.elements.length === IDS_MODULES.length;
        acces.portee = phraseModules(acces.elements) + (acces.precision ? ` — ${acces.precision}` : "");
      } else if (!Array.isArray(acces.elements) && modele?.elements) {
        acces.elements = [...modele.elements];
        acces.portee = modele.portee ?? acces.portee;
      }
      if (modele) {
        for (const cle of ["contact", "intervenantId", "intervenantRole", "duree", "dureeJours"]) {
          if ((acces[cle] === undefined || acces[cle] === "" || acces[cle] === null) && modele[cle] !== undefined) acces[cle] = modele[cle];
        }
      }
      if (typeof acces.parEquipe !== "boolean") acces.parEquipe = typeof modele?.parEquipe === "boolean" ? modele.parEquipe : true;
      if (!acces.intervenantId) {
        const membre = trouverIntervenant(PERSONNEL_DEMO(), { nom: acces.contact, organisme: acces.organisme });
        if (membre) {
          acces.intervenantId = membre.id;
          if (!acces.intervenantRole) acces.intervenantRole = membre.role;
        }
      }
    }
    for (const demande of personne.demandesAcces || []) {
      const modele = (source?.demandesAcces || []).find((item) => item.id === demande.id);
      if (modele?.intervenant && !demande.intervenant) demande.intervenant = structuredClone(modele.intervenant);
    }
    const brut = Array.isArray(personne.journalAcces) ? personne.journalAcces : null;
    if (brut && brut.length && !brut[0].hash) {
      sceller(personne, [...brut]);
    } else if (!brut) {
      const amorces = Array.isArray(source?.journalAcces) ? source.journalAcces.map((amorce) => structuredClone(amorce)) : [];
      if (amorces.length) sceller(personne, amorces);
      else personne.journalAcces = [];
    }
    assurerTextosVocaux(personne);
  }
  // Chaque usager a son adresse prenom.nom.N@unira.ca ; l’ancien format sans numéro est repris.
  attribuerAdressesUnira(personnes, { renommer: renommerDansCourriels });
  return personnes;
}

/**
 * Données gardées avant la séparation de l’adresse en champs distincts : on reprend la rue, la ville et le
 * code postal du scénario pour la même personne. Idempotent ; ne touche pas une adresse déjà complète.
 */
export function completerAdresses(personnes, scenario) {
  for (const personne of personnes) {
    if (personne.ville !== undefined && personne.codePostal !== undefined) continue;
    const reference = (scenario?.personnes || []).find((item) => item.id === personne.id);
    if (!reference || reference.adresse === undefined) continue;
    // ancienne forme « rue, ville » : la rue seule reste dans « adresse »
    if (personne.ville === undefined && String(personne.adresse || "").includes(",")) personne.adresse = reference.adresse;
    if (personne.ville === undefined) personne.ville = reference.ville ?? "";
    if (personne.codePostal === undefined) personne.codePostal = reference.codePostal ?? "";
  }
  return personnes;
}

export function lirePersonnes(scenario, stockage) {
  if (stockage) {
    try {
      const brut = stockage.getItem(CLE_STOCKAGE);
      if (brut) {
        const lu = JSON.parse(brut);
        if (
          lu
          && [14, 15, VERSION_STOCKAGE].includes(lu.version)
          && lu.ancre === scenario.aujourdhui
          && Array.isArray(lu.personnes)
          && lu.personnes.length > 0
        ) {
          let personnes = lu.personnes;
          if (lu.version === 14) personnes = migrerV14versV15(personnes, scenario);
          if (lu.version < 16) personnes = migrerV15versV16(personnes, scenario);
          return completerAdresses(normaliserDureesAcces(personnes), scenario);
        }
      }
    } catch {
      /* stockage illisible : on repart du scénario fictif */
    }
  }
  return personnesInitiales(scenario);
}

export function ecrirePersonnes(personnes, stockage, ancre = "") {
  try {
    stockage.setItem(CLE_STOCKAGE, JSON.stringify({ version: VERSION_STOCKAGE, ancre, personnes }));
  } catch {
    /* le navigateur refuse le stockage : la visite en cours continue */
  }
}

export function effacerPersonnes(stockage) {
  try {
    stockage.removeItem(CLE_STOCKAGE);
  } catch {
    /* rien à effacer */
  }
}

export function trouverPersonne(personnes, id) {
  return personnes.find((personne) => personne.id === id) ?? null;
}

export function depotVerrouille(personne) {
  return Boolean(personne.perte && personne.perte.etape >= 2 && personne.perte.etape < 4);
}

export function contenuDocumentVisible(personne, document, role) {
  if (depotVerrouille(personne)) return false;
  if (role === "membre") return true;
  if (document?.consentementAcces) return true;
  if (accesCompletActif(personne)) return true;
  return Boolean(personne.consentements.partage && document.partage);
}

export function noterConsultation(personnes, personneId, documentId, moment, qui) {
  const personne = trouverPersonne(personnes, personneId);
  const document = personne?.documents.find((item) => item.id === documentId);
  if (!personne || !document) return { ok: false, erreur: "introuvable" };
  if (!contenuDocumentVisible(personne, document, "intervenant")) return { ok: false, erreur: "ferme" };
  if (!Array.isArray(document.consultations)) document.consultations = [];
  const deja = document.consultations.some((entree) => entree.qui === qui && entree.date === moment.date);
  if (deja) return { ok: true, ajoute: false, document };
  document.consultations.push({ qui, date: moment.date, heure: moment.heure });
  return { ok: true, ajoute: true, document };
}

/**
 * « Copie remise par Unira » : chaque copie téléchargée ou imprimée est notée dans l’historique de la
 * pièce (à qui, pour quoi, quand), pour que la personne sache où circulent ses copies. Un intervenant
 * peut y joindre son constat « original vu ». Rien ne quitte le navigateur.
 */
export function noterCopieRemise(personnes, personneId, documentId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  const document = personne?.documents.find((item) => item.id === documentId);
  if (!personne || !document) return { ok: false, erreur: "introuvable" };
  const nettoyer = (texte) => String(texte ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const destinataire = nettoyer(champs.destinataire);
  if (!destinataire) return { ok: false, erreur: "destinataire" };
  const usage = nettoyer(champs.usage);
  if (champs.originalVuPar) document.originalVu = { par: nettoyer(champs.originalVuPar), date: moment.date };
  if (!Array.isArray(document.copies)) document.copies = [];
  const copie = { destinataire, usage, date: moment.date, heure: moment.heure, par: nettoyer(champs.par) || "" };
  document.copies.push(copie);
  return { ok: true, copie, document };
}

function neutraliserVouvoiement(texte) {
  return String(texte || "")
    .replace(/\bVous êtes attendu\b/g, "La personne est attendue")
    .replace(/\bVous êtes attendue\b/g, "La personne est attendue")
    .replace(/\bvotre\b/gi, "son")
    .replace(/\bvos\b/gi, "ses")
    .replace(/\bvous\b/gi, "la personne");
}

export function apercuIntervenant(personne, document) {
  if (!contenuDocumentVisible(personne, document, "intervenant")) {
    if (document.classe === "piece") return neutraliserVouvoiement(document.apercu);
    return "Document déposé. Le contenu n’est pas partagé.";
  }
  if (document.classe === "piece") return neutraliserVouvoiement(document.apercu);
  return neutraliserVouvoiement(document.texte || document.apercu || document.nom);
}

const ADRESSE_SIMPLE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function separerDestinataires(texte) {
  return String(texte ?? "").split(/[,;]/).map((item) => item.trim()).filter(Boolean);
}

// Domaines de l’organisme qui accompagne la personne (son intervenante).
export function domainesAccompagnement(scenario) {
  const domaines = scenario?.organisme?.domaines;
  return Array.isArray(domaines) ? domaines.map((item) => String(item).toLowerCase()) : [];
}

export function adresseExemptee(adresse, domainesExemptes = []) {
  const domaine = String(adresse ?? "").toLowerCase().split("@")[1] || "";
  return Boolean(domaine) && domainesExemptes.includes(domaine);
}

function destinatairesComptes(destinataires, domainesExemptes) {
  return destinataires.filter((adresse) => !adresseExemptee(adresse, domainesExemptes)).length;
}

// Destinataires du jour qui comptent dans la limite (hors organisme d’accompagnement).
export function envoisDuJour(personne, date, domainesExemptes = []) {
  return (personne?.courriels || [])
    .filter((courriel) => courriel.dossier === "envoyes" && courriel.date === date)
    .reduce((total, courriel) => total + destinatairesComptes(separerDestinataires(courriel.destinataire), domainesExemptes), 0);
}

// Ce que l’envoi demande : rien, une vérification antirobot, ou rien n’est possible avant demain.
export function etatQuotaEnvoi(personne, destinataire, date, domainesExemptes = []) {
  const deja = envoisDuJour(personne, date, domainesExemptes);
  const nouveaux = destinatairesComptes(separerDestinataires(destinataire), domainesExemptes);
  if (nouveaux === 0) return { deja, nouveaux, etape: "libre" };
  if (deja + nouveaux > PLAFOND_ENVOIS) return { deja, nouveaux, etape: "plafond" };
  if (deja + nouveaux > QUOTA_ENVOIS) return { deja, nouveaux, etape: "verification" };
  return { deja, nouveaux, etape: "libre" };
}

export function ajouterCourriel(personnes, personneId, champs, moment, options = {}) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const texte = String(champs.texte ?? "").trim();
  const objet = String(champs.objet ?? "").trim();
  const destinataires = separerDestinataires(champs.destinataire);
  if (!texte || !objet) return { ok: false, erreur: "vide" };
  if (!destinataires.length || !destinataires.every((adresse) => ADRESSE_SIMPLE.test(adresse))) return { ok: false, erreur: "adresse" };
  if (destinataires.length > QUOTA_DESTINATAIRES) return { ok: false, erreur: "destinataires" };
  const destinataire = destinataires.join(", ");
  const exemptes = options.domainesExemptes || [];
  const quota = etatQuotaEnvoi(personne, destinataire, moment.date, exemptes);
  if (quota.etape === "plafond") return { ok: false, erreur: "plafond" };
  if (quota.etape === "verification" && options.verifie !== true) return { ok: false, erreur: "verification" };
  const courriel = {
    id: nouvelId("courriel"),
    dossier: "envoyes",
    auteurNom: `${personne.prenom} ${personne.nom}`,
    expediteur: personne.courriel,
    destinataire,
    objet,
    texte,
    apercu: texte.replace(/\s+/g, " ").slice(0, 140),
    date: moment.date,
    heure: moment.heure,
    lu: true,
    fil: String(champs.fil || "").trim() || nouvelId("fil"),
    enReponseA: String(champs.enReponseA || "").trim() || null,
    pieces: [],
  };
  personne.courriels.unshift(courriel);
  return { ok: true, courriel };
}

// Dossiers créés par la personne. Un courriel classé quitte la boîte de réception
// (ou Envoyés) et reste dans son dossier ; il revient si le dossier est supprimé.
export function nettoyerNomDossier(nom) {
  return String(nom ?? "").replace(/\s+/g, " ").trim().slice(0, LONGUEUR_NOM_DOSSIER);
}

const NOMS_RESERVES = ["boîte de réception", "boite de reception", "réception", "non lus", "à suivre", "a suivre", "brouillons", "envoyés", "envoyes", "corbeille"];

function verifierNomDossier(personne, nom, ignorerId = "") {
  const propre = nettoyerNomDossier(nom);
  if (!propre) return { ok: false, erreur: "nom-vide" };
  const cle = propre.toLocaleLowerCase("fr");
  if (NOMS_RESERVES.includes(cle)) return { ok: false, erreur: "nom-reserve" };
  const doublon = (personne.dossiersCourriel || []).some((dossier) => dossier.id !== ignorerId && dossier.nom.toLocaleLowerCase("fr") === cle);
  if (doublon) return { ok: false, erreur: "nom-doublon" };
  return { ok: true, nom: propre };
}

export function creerDossierCourriel(personnes, personneId, nom) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!Array.isArray(personne.dossiersCourriel)) personne.dossiersCourriel = [];
  if (personne.dossiersCourriel.length >= MAX_DOSSIERS_PERSO) return { ok: false, erreur: "trop-dossiers" };
  const verif = verifierNomDossier(personne, nom);
  if (!verif.ok) return verif;
  const dossier = { id: nouvelId("dossier"), nom: verif.nom };
  personne.dossiersCourriel.push(dossier);
  return { ok: true, dossier };
}

export function renommerDossierCourriel(personnes, personneId, dossierId, nom) {
  const personne = trouverPersonne(personnes, personneId);
  const dossier = personne?.dossiersCourriel?.find((item) => item.id === dossierId);
  if (!dossier) return { ok: false, erreur: "introuvable" };
  const verif = verifierNomDossier(personne, nom, dossierId);
  if (!verif.ok) return verif;
  dossier.nom = verif.nom;
  return { ok: true, dossier };
}

export function supprimerDossierCourriel(personnes, personneId, dossierId) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne?.dossiersCourriel?.some((item) => item.id === dossierId)) return { ok: false, erreur: "introuvable" };
  personne.dossiersCourriel = personne.dossiersCourriel.filter((item) => item.id !== dossierId);
  let rendus = 0;
  for (const courriel of personne.courriels || []) {
    if (courriel.classement === dossierId) {
      delete courriel.classement;
      rendus += 1;
    }
  }
  return { ok: true, rendus };
}

// cible : l’id d’un dossier perso, ou "" pour revenir à la boîte de réception (ou Envoyés).
export function deplacerCourriel(personnes, personneId, courrielId, cible) {
  const personne = trouverPersonne(personnes, personneId);
  const courriel = personne?.courriels?.find((item) => item.id === courrielId);
  if (!courriel) return { ok: false, erreur: "introuvable" };
  const id = String(cible ?? "");
  if (id && !(personne.dossiersCourriel || []).some((item) => item.id === id)) return { ok: false, erreur: "dossier" };
  if (id) courriel.classement = id;
  else delete courriel.classement;
  return { ok: true, courriel };
}

/**
 * Drapeau de suivi d’un courriel (le « $flagged » de JMAP), avec la date où y revenir.
 * date vide : retire le suivi. La date apparaît comme une échéance dans l’agenda de l’usager.
 */
export function suivreCourriel(personnes, personneId, courrielId, date) {
  const personne = trouverPersonne(personnes, personneId);
  const courriel = personne?.courriels?.find((item) => item.id === courrielId);
  if (!courriel) return { ok: false, erreur: "introuvable" };
  const valeur = String(date ?? "").trim();
  if (!valeur) {
    delete courriel.suivi;
    return { ok: true, courriel, retire: true };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valeur) || Number.isNaN(Date.parse(`${valeur}T12:00:00`))) return { ok: false, erreur: "date" };
  courriel.suivi = { date: valeur };
  return { ok: true, courriel };
}

export const TYPES_DOCUMENT = [
  // expiration : « mois » si la pièce n’indique que le mois et l’année (carte RAMQ, valide jusqu’au
  // dernier jour du mois inscrit) ; « aucune » si elle n’expire pas ; sinon la date complète.
  { id: "ramq", libelle: "Carte d’assurance maladie (RAMQ)", categorie: "identite", classe: "piece", genre: "f", expiration: "mois" },
  { id: "pacam-4622", libelle: "Confirmation d’identité et de domicile (formulaire 4622 — PACAM)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "permis", libelle: "Permis de conduire ou carte d’identité", categorie: "identite", classe: "piece", genre: "m" },
  { id: "naissance", libelle: "Certificat de naissance", categorie: "identite", classe: "piece", genre: "m", expiration: "aucune" },
  { id: "repondant", libelle: "Déclaration du répondant (Directeur de l’état civil)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "nas", libelle: "Confirmation de numéro d’assurance sociale (NAS)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "impots", libelle: "Avis de cotisation (impôts)", categorie: "impots", classe: "courrier", genre: "m" },
  { id: "aide-sociale", libelle: "Lettre d’aide sociale ou de solidarité sociale", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "services-quebec", libelle: "Lettre de Services Québec", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "carnet-reclamation", libelle: "Carnet de réclamation", categorie: "aide", classe: "courrier", genre: "m" },
  { id: "attestation-residence", libelle: "Attestation de résidence", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "logement", libelle: "Bail ou lettre de logement", categorie: "logement", classe: "courrier", genre: "m" },
  { id: "registre-logement", libelle: "Avis d’inscription au registre des demandes de logement", categorie: "logement", classe: "courrier", genre: "m" },
  { id: "domiciliation", libelle: "Attestation de domiciliation", categorie: "logement", classe: "courrier", genre: "f" },
  { id: "medical", libelle: "Ordonnance ou document médical", categorie: "sante", classe: "courrier", genre: "f" },
  { id: "revenu", libelle: "Relevé d’emploi ou preuve de revenu", categorie: "impots", classe: "courrier", genre: "m" },
  { id: "organisme", libelle: "Lettre d’un organisme ou d’un service public", categorie: "logement", classe: "courrier", genre: "f" },
  { id: "constat", libelle: "Constat d’infraction municipal", categorie: "justice", classe: "courrier", genre: "m" },
  { id: "pajic", libelle: "Avis de démarche d’accompagnement justice", categorie: "justice", classe: "courrier", genre: "m" },
  { id: "autre", libelle: "Autre", categorie: "autre", classe: "autre", genre: "m" },
];

/**
 * Nom du fichier d’une numérisation : le type et la date, lisibles et sûrs pour un téléchargement
 * (« carte-d-assurance-maladie-ramq-2026-12-13.jpg ») plutôt qu’un « numerisation.jpg » anonyme.
 */
export function nomNumerisation(titre, date, extension = "jpg") {
  const base = String(titre || "document").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "document";
  const ext = String(extension || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  return `${base}${/^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? `-${date}` : ""}${ext ? `.${ext}` : ""}`;
}

/**
 * Nom final d’un document déposé : le type et la date aussi pour un fichier choisi, avec son extension
 * (« IMG_4032.HEIC » devient « carte-d-assurance-maladie-ramq-2026-12-13.heic »). Le type se choisit
 * avant le fichier (« Ajouter un document » par étapes), donc le nom suit toujours le type.
 */
export function nomDocumentDepose(titre, date, fichierChoisi = "") {
  const choisi = String(fichierChoisi || "").trim();
  if (!choisi) return nomNumerisation(titre, date);
  const extension = /\.([A-Za-z0-9]{1,5})$/.exec(choisi)?.[1] || "";
  return nomNumerisation(titre, date, extension);
}

/**
 * État d’une pièce selon sa date d’expiration : expirée, bientôt (dans les 90 jours, le temps de la
 * renouveler) ou valide. Essai réel : une carte RAMQ valide jusqu’en 2032 s’affichait en jaune.
 */
export const DOCUMENT_BIENTOT_JOURS = 90;
export function validiteSelonDate(expiration, aujourdhui) {
  const jours = (Date.parse(`${expiration}T00:00:00Z`) - Date.parse(`${aujourdhui}T00:00:00Z`)) / 86400000;
  if (!Number.isFinite(jours)) return "bientot";
  if (jours < 0) return "expire";
  return jours <= DOCUMENT_BIENTOT_JOURS ? "bientot" : "valide";
}

export function ajouterDocument(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const type = TYPES_DOCUMENT.find((item) => item.id === champs.type);
  const precision = String(champs.precision ?? "").trim();
  const numerise = Boolean(champs.numerise);
  const choisi = String(champs.fichier ?? "").trim();
  if (!type && !choisi && !numerise) return { ok: false, erreur: "vide" };
  if (!type) return { ok: false, erreur: "type" };
  if (type.id === "autre" && !precision) return { ok: false, erreur: "precision" };
  const titreFichier = type.id === "autre" ? precision : type.libelle;
  const fichier = numerise ? nomNumerisation(titreFichier, moment?.date) : choisi ? nomDocumentDepose(titreFichier, moment?.date, choisi) : "";
  if (!fichier) return { ok: false, erreur: "fichier" };
  const parIntervenant = champs.deposePar === "intervenant";
  const explicite = Boolean(champs.partage);
  const demandePartage = type.categorie === "justice" && parIntervenant
    ? false
    : parIntervenant
      ? Boolean(personne.consentements.partage)
      : explicite;
  if (demandePartage && !personne.consentements.partage) return { ok: false, erreur: "consentement" };
  const titre = type.id === "autre" ? precision.slice(0, 120) : type.libelle;
  const image = typeof champs.image === "string" && champs.image.startsWith("data:image/") ? champs.image : "";
  // Expiration au mois (AAAA-MM) : valide jusqu’au dernier jour de ce mois.
  const saisie = String(champs.expiration ?? "").trim();
  const auMois = type.expiration === "mois" && /^\d{4}-(0[1-9]|1[0-2])$/.test(saisie);
  const expiration = type.expiration === "aucune"
    ? ""
    : auMois
      ? new Date(Date.UTC(Number(saisie.slice(0, 4)), Number(saisie.slice(5, 7)), 0)).toISOString().slice(0, 10)
      : /^\d{4}-\d{2}-\d{2}$/.test(saisie) ? saisie : "";
  const document = {
    id: nouvelId("document"),
    nom: titre,
    fichier,
    type: type.id,
    classe: type.classe,
    categorie: type.categorie,
    genre: type.genre,
    origine: "televerse",
    deposePar: parIntervenant ? "intervenant" : "membre",
    date: moment.date,
    heure: moment.heure,
    apercu: parIntervenant ? `${titre}. Déposé par l’équipe d’accompagnement.` : `${titre}. Déposé par la personne.`,
    texte: `Fichier « ${fichier} » gardé dans ce navigateur. Rien n’a été envoyé.`,
    image,
    partage: demandePartage,
    papier: "Aucun original papier.",
    consultations: [],
    ...(expiration ? { expiration, validite: validiteSelonDate(expiration, moment?.date) } : {}),
    ...(expiration && auMois ? { expirationPrecision: "mois" } : {}),
  };
  personne.documents.unshift(document);
  return { ok: true, document, personne };
}

export function reglerPartageDocument(personnes, documentId, partage) {
  for (const personne of personnes) {
    const document = personne.documents.find((item) => item.id === documentId);
    if (!document) continue;
    if (partage && !personne.consentements.partage) return { ok: false, erreur: "consentement" };
    document.partage = Boolean(partage);
    return { ok: true, document, personne };
  }
  return { ok: false, erreur: "introuvable" };
}

export function reglerConsentement(personnes, personneId, cle, valeur, moment = null) {
  if (!CLES_CONSENTEMENT.includes(cle)) return { ok: false, erreur: "cle" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  personne.consentements[cle] = Boolean(valeur);
  if (cle === "partage") {
    if (valeur) {
      const equipe = assurerAccesEquipe(personne);
      const depuis = moment?.date || dateIsoLocale();
      equipe.statut = "actif";
      equipe.dateActivation = depuis;
      fixerEcheance(equipe, depuis);
      equipe.motif = null;
      equipe.motifDetail = null;
    } else {
      const equipe = accesEquipeSoins(personne);
      if (equipe && equipe.statut === "actif") {
        equipe.statut = "inactif";
        equipe.motif = "retire";
        equipe.motifDetail = equipe.motifDetail || "Retiré par la personne";
      }
      for (const document of personne.documents) document.partage = false;
    }
    memoriserEtatEquipe(personne);
  }
  return { ok: true, personne };
}

const EQUIPE_SOINS = {
  id: "acces-berges",
  organisme: "Maison des Berges",
  equipe: "équipe d’accompagnement",
  contact: "",
  portee: "Documents que la personne choisit, un à un, et le suivi administratif.",
};

export function listeAcces(personne) {
  if (!Array.isArray(personne.acces)) personne.acces = [];
  return personne.acces;
}

export function classerAcces(personne) {
  const liste = listeAcces(personne);
  const rang = (acces) => acces.dateFin || acces.dateActivation || acces.dateDemande || "";
  const tri = (a, b) => rang(b).localeCompare(rang(a));
  const expire = (acces) => acces.statut === "inactif" && acces.motif === "expire" && !acces.renouvelePar;
  return {
    actifs: liste.filter((acces) => acces.statut === "actif").sort(tri),
    attente: liste.filter((acces) => acces.statut === "en-attente").sort(tri),
    aSigner: liste.filter((acces) => acces.statut === "a-signer").sort(tri),
    expires: liste.filter(expire).sort(tri),
    inactifs: liste.filter((acces) => acces.statut === "inactif" && !expire(acces) && (acces.dateActivation || acces.motif)).sort(tri),
  };
}

// Un accès expiré dont tous les modules sont déjà couverts par un accès actif de la même personne (intervenant)
// et du même organisme n’a plus rien à demander : il va dans l’historique, sans action. S’il ne reste qu’une
// partie des modules, seule cette partie est montrée, et « Demander l’accès » ne vise qu’elle.
function cleTitulaire(acces) {
  return `${acces.intervenantId || acces.contact || ""}|${acces.organisme || ""}`;
}

export function repartirExpires(personne) {
  const liste = listeAcces(personne);
  const couverts = new Map();
  const enCours = new Map();
  for (const acces of liste) {
    const cible = acces.statut === "actif" ? couverts : (acces.statut === "en-attente" || acces.statut === "a-signer") ? enCours : null;
    if (!cible) continue;
    const cle = cleTitulaire(acces);
    const ensemble = cible.get(cle) || new Set();
    for (const m of modulesDeAcces(acces)) ensemble.add(m);
    cible.set(cle, ensemble);
  }
  const expire = (acces) => acces.statut === "inactif" && acces.motif === "expire" && !acces.renouvelePar;
  const expires = [];
  const historique = [];
  for (const acces of liste.filter(expire)) {
    const cle = cleTitulaire(acces);
    const actifs = couverts.get(cle) || new Set();
    const demandes = enCours.get(cle) || new Set();
    const modules = modulesDeAcces(acces);
    const restants = modules.filter((m) => !actifs.has(m));
    // Un module déjà demandé (en attente) ne se redemande pas non plus.
    const aDemander = restants.filter((m) => !demandes.has(m));
    if (modules.length && !restants.length) historique.push({ acces, couverture: "couvert", modules: [] });
    else expires.push({ acces, couverture: restants.length < modules.length ? "partiel" : "aucun", modules: restants, aDemander });
  }
  return { expires, historique };
}

export function accesEquipeSoins(personne) {
  return listeAcces(personne).find((acces) => acces.equipeSoins) || null;
}

export function assurerAccesEquipe(personne, contexte = {}) {
  const existant = accesEquipeSoins(personne);
  if (existant) return existant;
  const acces = {
    ...EQUIPE_SOINS,
    ...contexte,
    id: EQUIPE_SOINS.id,
    equipeSoins: true,
    statut: "inactif",
    dateActivation: null,
    dateFin: null,
    dateDemande: null,
    motif: null,
    motifDetail: null,
  };
  listeAcces(personne).unshift(acces);
  return acces;
}

function memoriserEtatEquipe(personne) {
  const equipe = accesEquipeSoins(personne);
  const etat = !equipe
    ? (personne.consentements.partage ? "active" : "desactive")
    : equipe.statut === "actif"
      ? "active"
      : equipe.statut === "en-attente"
        ? "en-attente"
        : "desactive";
  if (!personne.accesEquipe || typeof personne.accesEquipe !== "object") {
    personne.accesEquipe = { etat, journal: [] };
  }
  if (!Array.isArray(personne.accesEquipe.journal)) personne.accesEquipe.journal = [];
  personne.accesEquipe.etat = etat;
  return personne.accesEquipe;
}

function noterAcces(personne, moment, action) {
  if (!moment) return;
  memoriserEtatEquipe(personne).journal.unshift({
    date: moment.date,
    heure: moment.heure,
    action,
  });
}

export function etatAccesEquipe(personne) {
  const equipe = accesEquipeSoins(personne);
  if (equipe) {
    if (equipe.statut === "actif") return "active";
    if (equipe.statut === "en-attente") return "en-attente";
    return "desactive";
  }
  return personne.consentements?.partage ? "active" : "desactive";
}

export function mentionNonPartage(document) {
  if (document.partage) return "";
  return document.genre === "m" ? "non partagé" : "non partagée";
}

export function peutConfirmerRendezVous(rdv) {
  return rdv.statut !== "confirme";
}

const PHRASES_ACCES = {
  autoriser: "Accès donné à l’équipe d’accompagnement",
  reactiver: "Accès donné à l’équipe d’accompagnement",
  refuser: "Demande refusée par la personne",
  retirer: "Accès retiré par la personne",
  "retirer-equipe": "Accès retiré par l’équipe d’accompagnement",
  demander: "Demande envoyée par l’équipe d’accompagnement",
  annuler: "Demande annulée par l’équipe d’accompagnement",
};

export function changerAcces(personnes, personneId, accesId, action, moment, detail, options = {}) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = listeAcces(personne).find((item) => item.id === accesId);
  if (!acces) return { ok: false, erreur: "introuvable" };
  const quand = moment?.date || "";

  if (action === "autoriser") {
    if (acces.statut !== "en-attente") return { ok: false, erreur: "etat", personne };
    if (typeof options.parEquipe === "boolean" && options.parEquipe !== acces.parEquipe) {
      acces.parEquipe = options.parEquipe;
      journaliserAcces(personne, acces, "equipe", moment, { par: "usager", module: null, objet: options.parEquipe ? "Équipe" : "Demandeur seul" });
    }
    acces.statut = "actif";
    acces.dateActivation = quand;
    fixerEcheance(acces, quand);
    acces.motif = null;
    acces.motifDetail = null;
    acces.motifAvant = null;
    acces.detailAvant = null;
    acces.finAvant = null;
  } else if (action === "refuser") {
    if (acces.statut !== "en-attente" && acces.statut !== "a-signer") return { ok: false, erreur: "etat", personne };
    acces.statut = "inactif";
    acces.motif = "refuse";
    acces.motifDetail = detail || "Refusé";
    if (!acces.dateActivation) acces.dateFin = quand;
  } else if (action === "retirer" || action === "retirer-equipe") {
    if (acces.statut !== "actif") return { ok: false, erreur: "etat", personne };
    acces.statut = "inactif";
    acces.motif = "retire";
    acces.motifDetail = detail || (action === "retirer-equipe" ? "Retiré par l’équipe d’accompagnement" : "Retiré par la personne");
    acces.dateFin = quand;
  } else if (action === "reactiver") {
    if (acces.statut !== "inactif") return { ok: false, erreur: "etat", personne };
    // Un accès expiré ne se rouvre jamais d’un clic : il faut une nouvelle signature.
    if (acces.motif === "expire") return { ok: false, erreur: "expire", personne };
    acces.statut = "actif";
    acces.dateActivation = quand;
    fixerEcheance(acces, quand);
    acces.motif = null;
    acces.motifDetail = null;
  } else if (action === "demander") {
    if (acces.statut === "actif") return { ok: false, erreur: "deja", personne };
    if (acces.statut === "en-attente") return { ok: false, erreur: "attente", personne };
    if (acces.motif === "expire") return { ok: false, erreur: "expire", personne };
    acces.motifAvant = acces.motif;
    acces.detailAvant = acces.motifDetail;
    acces.finAvant = acces.dateFin;
    acces.statut = "en-attente";
    acces.dateDemande = quand;
  } else if (action === "annuler") {
    if (acces.statut !== "en-attente" && acces.statut !== "a-signer") return { ok: false, erreur: "etat", personne };
    if (acces.dateActivation || acces.motifAvant) {
      acces.statut = "inactif";
      acces.motif = acces.motifAvant || "retire";
      acces.motifDetail = acces.detailAvant || "Retiré par la personne";
      acces.dateFin = acces.finAvant || acces.dateFin;
    } else {
      acces.statut = "ferme";
    }
  } else {
    return { ok: false, erreur: "decision", personne };
  }

  if (acces.equipeSoins) {
    personne.consentements.partage = acces.statut === "actif";
    if (acces.statut !== "actif") {
      for (const document of personne.documents || []) document.partage = false;
    }
    memoriserEtatEquipe(personne);
    if (PHRASES_ACCES[action]) noterAcces(personne, moment, PHRASES_ACCES[action]);
  } else if (action === "retirer-equipe") {
    memoriserEtatEquipe(personne);
    noterAcces(personne, moment, PHRASES_ACCES[action]);
  }
  const journal = ACTION_JOURNAL_DE[action];
  if (journal) journaliserAcces(personne, acces, journal.action, moment, { par: journal.par });
  return { ok: true, personne, acces };
}

const ACTION_JOURNAL_DE = {
  autoriser: { action: "acceptation", par: "usager" },
  reactiver: { action: "acceptation", par: "usager" },
  refuser: { action: "refus", par: "usager" },
  retirer: { action: "retrait", par: "usager" },
  "retirer-equipe": { action: "retrait", par: "intervenant" },
  demander: { action: "demande", par: "intervenant" },
  annuler: { action: "retrait", par: "intervenant" },
};

/** Une entrée du journal par module de l’accès (ou une seule, sans module). */
function journaliserAcces(personne, acces, action, moment, { par = "usager", module, objet = null } = {}) {
  if (!moment?.date) return;
  const modules = module !== undefined ? [module] : modulesDeAcces(acces);
  for (const cible of (modules.length ? modules : [null])) {
    ajouterEntree(personne, {
      action,
      par,
      date: moment.date,
      heure: moment.heure || "00:00",
      qui: qualifierAcces(acces),
      module: cible,
      objet,
      motif: acces.motifDemande || null,
      accesId: acces.id,
    });
  }
}

/** La personne retire un seul module d’un accès ; sans module restant, l’accès tout entier est retiré. */
export function retirerModuleAcces(personnes, personneId, accesId, module, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = listeAcces(personne).find((item) => item.id === accesId);
  if (!acces) return { ok: false, erreur: "introuvable" };
  if (acces.statut !== "actif" || acces.equipeSoins) return { ok: false, erreur: "etat", personne };
  const restants = normaliserModules(acces.elements);
  if (!restants.includes(module)) return { ok: false, erreur: "module", personne };
  if (restants.length === 1) return changerAcces(personnes, personneId, accesId, "retirer", moment, "Retiré par la personne");
  acces.elements = restants.filter((id) => id !== module);
  acces.complet = false;
  acces.portee = phraseModules(acces.elements);
  journaliserAcces(personne, acces, "retrait", moment, { par: "usager", module });
  return { ok: true, personne, acces };
}

/** La personne étend l’accès à toute l’équipe de l’organisme, ou le limite au demandeur nommé. */
export function reglerEquipeAcces(personnes, personneId, accesId, actif, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = listeAcces(personne).find((item) => item.id === accesId);
  if (!acces) return { ok: false, erreur: "introuvable" };
  if (acces.equipeSoins || (acces.statut !== "actif" && acces.statut !== "en-attente")) return { ok: false, erreur: "etat", personne };
  const valeur = Boolean(actif);
  if (acces.parEquipe === valeur) return { ok: true, personne, acces, change: false };
  acces.parEquipe = valeur;
  journaliserAcces(personne, acces, "equipe", moment, { par: "usager", module: null, objet: valeur ? "Toute l’équipe" : "Demandeur seul" });
  return { ok: true, personne, acces, change: true };
}

export function intervenantsDemo() {
  return PERSONNEL_DEMO();
}

/** Moteur d’autorisation : cet intervenant peut-il lire ce module de ce dossier ? */
export function moduleOuvert(personne, module, intervenant, aujourdhui = "") {
  return moduleAutorise(personne, module, intervenant, { aujourdhui, personnel: PERSONNEL_DEMO() });
}

/**
 * Lecture d’un module par un intervenant : refusée sans accès, sinon inscrite au journal
 * avec le nom de l’intervenant qui consulte. Rend l’entrée, ou null pour une relecture rapprochée.
 */
export function consulterModule(personnes, personneId, module, intervenant, moment, objet = null) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const options = { aujourdhui: moment?.date || "", personnel: PERSONNEL_DEMO() };
  const acces = accesPourModule(personne, module, intervenant, options);
  if (!acces) return { ok: false, erreur: "module", personne };
  const membre = trouverIntervenant(options.personnel, intervenant);
  const entree = ajouterEntree(personne, {
    action: "consultation",
    par: "intervenant",
    date: moment.date,
    heure: moment.heure || "00:00",
    qui: { id: membre?.id || intervenant.id, nom: membre?.nom || intervenant.nom, organisme: membre?.organisme || intervenant.organisme, role: membre?.role || intervenant.role || "" },
    module,
    objet,
    motif: acces.motifDemande || null,
    accesId: acces.id,
    nominatif: accesNominatif(acces, intervenant),
  });
  return { ok: true, personne, acces, entree };
}

export function demanderAccesEquipe(personnes, personneId, moment, contexte = {}) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const equipe = assurerAccesEquipe(personne, contexte);
  const portee = String(contexte.portee ?? "").trim();
  if (portee) equipe.portee = portee.slice(0, 240);
  return changerAcces(personnes, personneId, equipe.id, "demander", moment);
}

export function enregistrerConsentementDeja(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = Array.isArray(champs.acces) ? champs.acces.map((id) => String(id)).filter(Boolean) : [];
  const complet = champs.complet === true || acces.includes("complet");
  if (!acces.length && !complet) return { ok: false, erreur: "acces" };
  const date = String(champs.date ?? "").trim();
  const heure = String(champs.heure ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return { ok: false, erreur: "moment" };
  const lieu = String(champs.lieu ?? "").trim().slice(0, 120);
  if (!lieu) return { ok: false, erreur: "lieu" };
  const libelle = String(champs.libelle ?? "").trim().slice(0, 240);
  if (!libelle) return { ok: false, erreur: "acces" };
  const note = String(champs.note ?? "").trim().slice(0, 500);
  const trace = {
    id: nouvelId("trace"),
    acces: complet ? ELEMENTS_ACCES.map(([id]) => id) : acces,
    complet,
    libelle: complet && !libelle.includes("Accès complet") ? `Accès complet${libelle ? ` — ${libelle}` : ""}` : libelle,
    lieu,
    date,
    heure,
    note,
  };
  if (!Array.isArray(personne.tracesConsentement)) personne.tracesConsentement = [];
  personne.tracesConsentement.unshift(trace);
  noterAcces(personne, { date, heure }, `Consentement déjà donné : ${trace.libelle}. Lieu : ${lieu}`);
  return { ok: true, personne, trace };
}

export function repondreAccesEquipe(personnes, personneId, decision, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const equipe = assurerAccesEquipe(personne);
  const action = decision === "donner"
    ? (equipe.statut === "en-attente" ? "autoriser" : "reactiver")
    : decision;
  if (!["autoriser", "reactiver", "refuser", "retirer"].includes(action)) {
    return { ok: false, erreur: "decision", personne };
  }
  const detail = decision === "retirer" ? "Retiré par la personne" : decision === "refuser" ? "Refusé" : "";
  return changerAcces(personnes, personneId, equipe.id, action, moment, detail);
}

export function reglerOriginaux(personnes, personneId, valeur) {
  if (valeur !== "destruction-30" && valeur !== "casier") return { ok: false, erreur: "valeur" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  personne.consentements.originaux = valeur;
  return { ok: true, personne };
}

export function signalerPerte(personnes, personneId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (personne.perte && personne.perte.etape >= 2 && personne.perte.etape < 4) {
    return { ok: false, erreur: "deja" };
  }
  personne.perte = { etape: 2, date: moment.date, heure: moment.heure };
  return { ok: true, personne };
}

export function marquerRemise(personnes, personneId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne?.perte || personne.perte.etape < 2 || personne.perte.etape >= 4) {
    return { ok: false, erreur: "etat" };
  }
  personne.perte = { etape: 4, date: moment.date, heure: moment.heure };
  return { ok: true, personne };
}

export function resumeCourriel(personne) {
  const recus = personne.courriels.filter((courriel) => courriel.dossier === "recus").length;
  const envoyes = personne.courriels.filter((courriel) => courriel.dossier === "envoyes").length;
  const dernier = [...personne.courriels].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`))[0];
  return { recus, envoyes, dernier: dernier?.date ?? null };
}

export function momentDemo(scenario, date = new Date()) {
  const heures = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return { date: scenario.aujourdhui, heure: `${heures}:${minutes}` };
}

export function dateIsoLocale(date = new Date()) {
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mois}-${jour}`;
}

export function heureIsoLocale(date = new Date()) {
  const heures = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${heures}:${minutes}`;
}

export function ajouterJoursIso(iso, jours) {
  const morceaux = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return String(iso || "");
  const date = new Date(Date.UTC(Number(morceaux[1]), Number(morceaux[2]) - 1, Number(morceaux[3]) + jours));
  const mois = String(date.getUTCMonth() + 1).padStart(2, "0");
  const jour = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${mois}-${jour}`;
}

export function ecartJoursIso(depuis, vers) {
  const depart = Date.parse(`${depuis}T00:00:00Z`);
  const arrivee = Date.parse(`${vers}T00:00:00Z`);
  if (Number.isNaN(depart) || Number.isNaN(arrivee)) return 0;
  return Math.round((arrivee - depart) / 86400000);
}

const MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

export function decalerTexteDates(texte, delta, anneeAncre) {
  if (typeof texte !== "string" || !delta) return texte;
  const avecIso = texte.replace(/\d{4}-\d{2}-\d{2}/g, (iso) => ajouterJoursIso(iso, delta));
  return avecIso.replace(
    /\b((dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)\s+)?(\d{1,2})(?:er)?\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?:\s+(\d{4}))?/gi,
    (match, _groupe, jourSemaine, jour, mois, annee) => {
      const moisIndex = MOIS_FR.indexOf(String(mois).toLowerCase());
      if (moisIndex < 0) return match;
      const an = annee ? Number(annee) : anneeAncre;
      const date = new Date(Date.UTC(an, moisIndex, Number(jour) + delta));
      const nouveauJour = date.getUTCDate();
      const nouveauMois = MOIS_FR[date.getUTCMonth()];
      let prefixe = "";
      if (jourSemaine) {
        const nom = JOURS_FR[date.getUTCDay()];
        const capital = jourSemaine[0] === jourSemaine[0].toUpperCase();
        prefixe = `${capital ? nom[0].toUpperCase() + nom.slice(1) : nom} `;
      }
      const suffixe = nouveauJour === 1 ? "er" : "";
      const anneeTexte = annee ? ` ${date.getUTCFullYear()}` : "";
      return `${prefixe}${nouveauJour}${suffixe} ${nouveauMois}${anneeTexte}`;
    },
  );
}

function decalerValeur(valeur, delta, annee) {
  if (typeof valeur === "string") return decalerTexteDates(valeur, delta, annee);
  if (Array.isArray(valeur)) return valeur.map((item) => decalerValeur(item, delta, annee));
  if (valeur && typeof valeur === "object") {
    const copie = {};
    for (const [cle, val] of Object.entries(valeur)) copie[cle] = decalerValeur(val, delta, annee);
    return copie;
  }
  return valeur;
}

export function ancrerScenario(scenario, reference = dateIsoLocale()) {
  const origine = String(scenario?.aujourdhui || "");
  const cible = String(reference || origine);
  const copie = structuredClone(scenario);
  const delta = ecartJoursIso(origine, cible);
  if (!delta) return copie;
  const annee = Number(origine.slice(0, 4)) || 2026;
  const decale = decalerValeur(copie, delta, annee);
  decale.aujourdhui = cible;
  return decale;
}

export function libelleJourRelatif(iso, aujourdhui) {
  if (!iso || !aujourdhui) return "";
  if (iso === aujourdhui) return "Aujourd’hui";
  if (iso === ajouterJoursIso(aujourdhui, -1)) return "Hier";
  if (iso === ajouterJoursIso(aujourdhui, 1)) return "Demain";
  return "";
}

const SENS_APPEL = new Set(["entrant", "sortant", "manque"]);

export function ajouterAppelRecent(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const numero = String(champs.numero ?? "").trim();
  if (!numero) return { ok: false, erreur: "vide" };
  if (!Array.isArray(personne.appelsRecents)) personne.appelsRecents = [];
  const sens = SENS_APPEL.has(champs.sens) ? champs.sens : "sortant";
  const appel = {
    id: nouvelId("appel"),
    sens,
    nom: String(champs.nom ?? numero).trim().slice(0, 80) || numero.slice(0, 20),
    organisme: String(champs.organisme ?? "").trim().slice(0, 80),
    numero: numero.slice(0, 20),
    date: String(champs.date ?? ""),
    heure: String(champs.heure ?? ""),
    duree: String(champs.duree ?? "").trim().slice(0, 40),
  };
  personne.appelsRecents.unshift(appel);
  return { ok: true, personne, appel };
}

export function cloreAppelRecent(personnes, personneId, appelId, duree = "Moins d’une minute") {
  const personne = trouverPersonne(personnes, personneId);
  const appel = (personne?.appelsRecents || []).find((item) => item.id === appelId);
  if (!personne || !appel) return { ok: false, erreur: "introuvable" };
  if (!appel.duree) appel.duree = String(duree || "Moins d’une minute").slice(0, 40);
  return { ok: true, personne, appel };
}

function calculerStatutDemarche(demarche) {
  const etapes = demarche.etapes || [];
  const faits = etapes.filter((etape) => etape.fait).length;
  if (etapes.length && faits === etapes.length) return "termine";
  // Attendre la réponse d’un organisme ne se défait pas en cochant ou en changeant une étape.
  if (demarche.statut === "en-attente") return "en-attente";
  if (faits > 0) return "en-cours";
  return "a-faire";
}

function heureLisible(heure) {
  return formaterHeure(heure);
}

export const STATUTS_DEMARCHE = {
  "a-faire": "À faire",
  "en-cours": "En cours",
  "en-attente": "En attente d’un organisme",
  termine: "Terminé",
};

export const MAX_ETAPES_DEMARCHE = 20;
const MAX_LIBELLE_ETAPE = 160;

function texteCourt(valeur, max) {
  return String(valeur ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/**
 * Modifier les démarches d’un usager (ajouter, renommer, retirer, changer l’état ou l’échéance)
 * exige un accès actif qui couvre le module Démarches pour cet intervenant (ou son équipe),
 * comme la lecture. Sans accès : refus, rien n’est écrit.
 * `contexte` : { intervenant, moment: { date, heure } }.
 * L’usager, lui, ne passe pas par ici : il ne peut que cocher ou décocher ses propres étapes
 * (`ouvrirCochageUsager`, appelé seulement par `basculerEtapeDemarche`).
 */
function ouvrirEditionDemarches(personnes, { personneId = "", demarcheId = "" }, contexte) {
  const intervenant = contexte?.intervenant;
  const moment = contexte?.moment;
  if (!intervenant || !moment?.date) return { ok: false, erreur: "acteur" };
  let personne = personneId ? trouverPersonne(personnes, personneId) : null;
  let demarche = null;
  if (demarcheId) {
    for (const candidate of personneId ? [personne].filter(Boolean) : personnes) {
      demarche = (candidate.demarches || []).find((item) => item.id === demarcheId) || null;
      if (demarche) { personne = candidate; break; }
    }
    if (!demarche) return { ok: false, erreur: "introuvable" };
  }
  if (!personne) return { ok: false, erreur: "personne" };
  const options = { aujourdhui: moment.date, personnel: PERSONNEL_DEMO() };
  const acces = accesPourModule(personne, "demarches", intervenant, options);
  if (!acces || (personne.voirDemarches === false && !accesCompletActif(personne))) return { ok: false, erreur: "ferme", personne };
  return { ok: true, personne, demarche, acces, options, intervenant, moment };
}

function nomDeLaPersonne(personne) {
  return `${personne?.prenom || ""} ${personne?.nom || ""}`.replace(/\s+/g, " ").trim();
}

/** L’usager ne touche qu’à ses propres étapes : pas d’accès d’équipe requis. */
function ouvrirCochageUsager(personnes, demarcheId, contexte) {
  const usager = contexte?.usager;
  const moment = contexte?.moment;
  if (!usager?.id || !moment?.date) return { ok: false, erreur: "acteur" };
  const personne = trouverPersonne(personnes, usager.id);
  if (!personne) return { ok: false, erreur: "personne" };
  const demarche = (personne.demarches || []).find((item) => item.id === demarcheId) || null;
  if (!demarche) return { ok: false, erreur: "introuvable" };
  return { ok: true, personne, demarche, moment, par: "usager" };
}

/** Une entrée du journal de l’usager et la trace « Modifié par… » de la démarche. */
function journaliserModificationDemarche(edition, titre, resume, demarche = null) {
  const { personne, moment } = edition;
  const heure = moment.heure || "00:00";
  let qui;
  let par;
  let accesId = null;
  let nominatif = null;
  if (edition.par === "usager") {
    qui = { id: personne.id || "", nom: nomDeLaPersonne(personne), organisme: "", role: "" };
    par = "usager";
  } else {
    const { acces, options, intervenant } = edition;
    const membre = trouverIntervenant(options.personnel, intervenant);
    qui = {
      id: membre?.id || intervenant.id || "",
      nom: membre?.nom || intervenant.nom || "",
      organisme: membre?.organisme || intervenant.organisme || "",
      role: membre?.role || intervenant.role || "",
    };
    par = "intervenant";
    accesId = acces.id;
    nominatif = accesNominatif(acces, intervenant);
  }
  const entree = ajouterEntree(personne, {
    action: "modification",
    par,
    date: moment.date,
    heure,
    qui,
    module: "demarches",
    objet: `${titre} · ${resume}`,
    accesId,
    nominatif,
  });
  if (demarche) {
    demarche.derniereModification = { ...qui, date: moment.date, heure, resume: texteCourt(resume, 160) };
  }
  return entree;
}

const ECHEANCE_VALIDE = /^\d{4}-\d{2}-\d{2}$/;

function echeanceLisible(echeance) {
  return echeance ? formaterDateLongue(echeance) : "aucune";
}

function resultatModification(edition, entree, extra = {}) {
  return { ok: true, personne: edition.personne, demarche: edition.demarche, entree, ...extra };
}

export function basculerEtapeDemarche(personnes, demarcheId, etapeId, contexte) {
  const edition = contexte?.usager && !contexte?.intervenant
    ? ouvrirCochageUsager(personnes, demarcheId, contexte)
    : ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const etape = (demarche.etapes || []).find((item) => item.id === etapeId);
  if (!etape) return { ok: false, erreur: "etape" };
  etape.fait = !etape.fait;
  demarche.statut = calculerStatutDemarche(demarche);
  const entree = journaliserModificationDemarche(edition, demarche.titre, `${etape.fait ? "Étape cochée" : "Étape décochée"} : ${etape.libelle}`, demarche);
  return resultatModification(edition, entree, { etape });
}

export function ajouterEtapeDemarche(personnes, demarcheId, libelle, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const texte = texteCourt(libelle, MAX_LIBELLE_ETAPE);
  if (!texte) return { ok: false, erreur: "vide" };
  if (!demarche.etapes) demarche.etapes = [];
  if (demarche.etapes.length >= MAX_ETAPES_DEMARCHE) return { ok: false, erreur: "limite" };
  const etape = { id: nouvelId("etape"), libelle: texte, fait: false };
  demarche.etapes.push(etape);
  demarche.statut = calculerStatutDemarche(demarche);
  const entree = journaliserModificationDemarche(edition, demarche.titre, `Étape ajoutée : ${texte}`, demarche);
  return resultatModification(edition, entree, { etape });
}

/**
 * Propositions sur une démarche : une demande qui attend l’équipe, jamais un changement direct.
 * Aujourd’hui l’usager demande de revoir les étapes (source « usager »). Plus tard, une IA locale
 * qui lit un courriel ou un texto pourra proposer une étape, une échéance ou un rendez-vous
 * (source « ia-locale », « courriel », « texto ») par la même voie : l’équipe accepte ou écarte.
 */
export const SOURCES_PROPOSITION = Object.freeze({
  usager: "Demande de l’usager",
  courriel: "Repéré dans un courriel",
  texto: "Repéré dans un texto",
  "ia-locale": "Suggestion de l’assistant local (à vérifier)",
});
export const TYPES_PROPOSITION = Object.freeze(["revoir-etapes", "etape", "echeance", "rendez-vous"]);

export function proposerSurDemarche(personnes, personneId, demarcheId, { source = "usager", type = "revoir-etapes", note = "", contenu = null } = {}, moment = {}) {
  const personne = (personnes || []).find((item) => item.id === personneId);
  const demarche = personne?.demarches?.find((item) => item.id === demarcheId);
  if (!demarche) return { ok: false, erreur: "demarche" };
  if (!SOURCES_PROPOSITION[source] || !TYPES_PROPOSITION.includes(type)) return { ok: false, erreur: "type" };
  if (!demarche.propositions) demarche.propositions = [];
  // Une seule demande « revoir les étapes » en attente à la fois : la deuxième met la note à jour.
  const existante = demarche.propositions.find((item) => item.statut === "en-attente" && item.type === type && item.source === source && type === "revoir-etapes");
  const texte = texteCourt(note, 500);
  if (existante) {
    if (texte) existante.note = texte;
    return { ok: true, proposition: existante, deja: true };
  }
  const proposition = {
    id: nouvelId("prop"),
    source,
    type,
    note: texte,
    contenu,
    date: moment.date || "",
    heure: moment.heure || "",
    statut: "en-attente",
  };
  demarche.propositions.push(proposition);
  return { ok: true, proposition };
}

export function propositionsEnAttente(demarche) {
  return (demarche?.propositions || []).filter((item) => item.statut === "en-attente");
}

export function traiterPropositionDemarche(personnes, personneId, demarcheId, propositionId, decision = "faite", moment = {}) {
  const personne = (personnes || []).find((item) => item.id === personneId);
  const demarche = personne?.demarches?.find((item) => item.id === demarcheId);
  const proposition = demarche?.propositions?.find((item) => item.id === propositionId);
  if (!proposition) return { ok: false, erreur: "proposition" };
  if (!["faite", "ecartee"].includes(decision)) return { ok: false, erreur: "decision" };
  proposition.statut = decision;
  proposition.traiteeLe = moment.date || "";
  // La boucle se ferme : l’usager qui a demandé reçoit un avis d’Unira, avec un lien vers ses démarches.
  if (proposition.source === "usager" && decision === "faite") {
    const texte = [`Bonjour ${personne.prenom || ""},`.replace(" ,", ","), `L’équipe a revu les étapes de « ${demarche.titre} ».`, "Tu peux les regarder dans Démarches."].join("\n\n");
    if (!Array.isArray(personne.courriels)) personne.courriels = [];
    personne.courriels.unshift({
      id: nouvelId("courriel"),
      dossier: "recus",
      auteurNom: "Unira",
      expediteur: "avis@unira.ca",
      destinataire: personne.courriel || "",
      objet: `Étapes revues : ${demarche.titre}`,
      texte,
      apercu: texte.replace(/\s+/g, " ").slice(0, 140),
      date: moment.date || "",
      heure: moment.heure || "00:00",
      lu: false,
      fil: nouvelId("fil"),
      enReponseA: null,
      pieces: [],
      lien: { libelle: "Voir mes démarches", href: "#/membre/demarches" },
    });
  }
  return { ok: true, proposition };
}

export function renommerEtapeDemarche(personnes, demarcheId, etapeId, libelle, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const etape = (demarche.etapes || []).find((item) => item.id === etapeId);
  if (!etape) return { ok: false, erreur: "etape" };
  const texte = texteCourt(libelle, MAX_LIBELLE_ETAPE);
  if (!texte) return { ok: false, erreur: "vide", etape };
  if (texte === etape.libelle) return resultatModification(edition, null, { etape, change: false });
  const avant = etape.libelle;
  etape.libelle = texte;
  const entree = journaliserModificationDemarche(edition, demarche.titre, `Étape renommée : ${avant} → ${texte}`, demarche);
  return resultatModification(edition, entree, { etape, change: true });
}

/** `sens` : -1 monte l’étape d’un rang, 1 la descend. */
export function deplacerEtapeDemarche(personnes, demarcheId, etapeId, sens, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const etapes = demarche.etapes || [];
  const index = etapes.findIndex((item) => item.id === etapeId);
  if (index < 0) return { ok: false, erreur: "etape" };
  const cible = index + (Number(sens) < 0 ? -1 : 1);
  if (cible < 0 || cible >= etapes.length) return resultatModification(edition, null, { etape: etapes[index], change: false });
  const [etape] = etapes.splice(index, 1);
  etapes.splice(cible, 0, etape);
  const entree = journaliserModificationDemarche(edition, demarche.titre, `Étape déplacée : ${etape.libelle} (rang ${cible + 1} sur ${etapes.length})`, demarche);
  return resultatModification(edition, entree, { etape, change: true });
}

export function supprimerEtapeDemarche(personnes, demarcheId, etapeId, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const index = (demarche.etapes || []).findIndex((item) => item.id === etapeId);
  if (index < 0) return { ok: false, erreur: "etape" };
  const [etape] = demarche.etapes.splice(index, 1);
  demarche.statut = calculerStatutDemarche(demarche);
  const entree = journaliserModificationDemarche(edition, demarche.titre, `Étape retirée : ${etape.libelle}`, demarche);
  return resultatModification(edition, entree, { etape });
}

/** Échéance (« » pour aucune) et état. Un champ inchangé n’écrit rien. */
export function modifierDemarche(personnes, demarcheId, champs, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { demarche } = edition;
  const resumes = [];
  if (champs.echeance !== undefined) {
    const echeance = String(champs.echeance ?? "").trim();
    if (echeance && !ECHEANCE_VALIDE.test(echeance)) return { ok: false, erreur: "echeance" };
    if (echeance && Number.isNaN(Date.parse(`${echeance}T00:00:00Z`))) return { ok: false, erreur: "echeance" };
    if (echeance !== (demarche.echeance || "")) {
      resumes.push(`Échéance changée : ${echeanceLisible(demarche.echeance)} → ${echeanceLisible(echeance)}`);
      demarche.echeance = echeance;
    }
  }
  if (champs.statut !== undefined) {
    const statut = String(champs.statut ?? "");
    if (!STATUTS_DEMARCHE[statut]) return { ok: false, erreur: "statut" };
    if (statut !== demarche.statut) {
      resumes.push(`État changé : ${STATUTS_DEMARCHE[demarche.statut] || demarche.statut} → ${STATUTS_DEMARCHE[statut]}`);
      demarche.statut = statut;
    }
  }
  if (!resumes.length) return resultatModification(edition, null, { change: false });
  const entrees = resumes.map((resume) => journaliserModificationDemarche(edition, demarche.titre, resume, demarche));
  return resultatModification(edition, entrees[entrees.length - 1], { change: true });
}

export function ajouterDemarche(personnes, personneId, champs, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { personneId }, contexte);
  if (!edition.ok) return edition;
  const { personne } = edition;
  const titre = texteCourt(champs.titre, 120);
  if (!titre) return { ok: false, erreur: "vide" };
  const echeance = String(champs.echeance ?? "").trim();
  if (echeance && (!ECHEANCE_VALIDE.test(echeance) || Number.isNaN(Date.parse(`${echeance}T00:00:00Z`)))) return { ok: false, erreur: "echeance" };
  if (!personne.demarches) personne.demarches = [];
  const demarche = {
    id: nouvelId("demarche"),
    titre,
    organisme: texteCourt(champs.organisme, 120) || "Maison des Berges",
    echeance,
    statut: "a-faire",
    documents: [],
    etapes: [
      { id: nouvelId("etape"), libelle: "Rassembler les pièces", fait: false },
      { id: nouvelId("etape"), libelle: "Déposer la demande", fait: false },
      { id: nouvelId("etape"), libelle: "Confirmer la réponse", fait: false },
    ],
  };
  personne.demarches.unshift(demarche);
  const entree = journaliserModificationDemarche(edition, titre, "Démarche ajoutée", demarche);
  return { ok: true, demarche, personne, entree };
}

export function retirerDemarche(personnes, demarcheId, contexte) {
  const edition = ouvrirEditionDemarches(personnes, { demarcheId, personneId: contexte?.personneId }, contexte);
  if (!edition.ok) return edition;
  const { personne, demarche } = edition;
  personne.demarches.splice(personne.demarches.indexOf(demarche), 1);
  const entree = journaliserModificationDemarche(edition, demarche.titre, "Démarche retirée");
  return { ok: true, personne, demarche, entree };
}

function trouverRendezVous(personnes, rdvId) {
  for (const personne of personnes) {
    const rdv = (personne.rendezvous || []).find((item) => item.id === rdvId);
    if (rdv) return { personne, rdv };
  }
  return null;
}

export function confirmerRendezVous(personnes, rdvId, confirmation = null) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  trouve.rdv.statut = "confirme";
  if (confirmation) trouve.rdv.confirmation = confirmation;
  return { ok: true, ...trouve };
}

/* Confirmation d’un rendez-vous par l’usager.
   - Si l’organisme (ou la personne) du rendez-vous est dans ses contacts avec un courriel :
     un courriel tout prêt part de son adresse Unira, et le rendez-vous passe à « Confirmé ».
   - Sinon, l’usager peut retirer « À confirmer » lui-même.
   - Option : le faire automatiquement pour chaque rendez-vous à confirmer (personne.confirmationAuto). */
function cleNom(texte) {
  return String(texte || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr-CA").replace(/\s+/g, " ").trim();
}

export function contactPourConfirmer(personne, rdv) {
  if (!personne || !rdv) return null;
  const cibles = [rdv.organisme, rdv.participant, rdv.service].map(cleNom).filter(Boolean);
  return (personne.contacts || []).find((contact) => contact.courriel
    && [contact.organisme, contact.nom].map(cleNom).some((nom) => nom && cibles.includes(nom))) || null;
}

export function courrielConfirmation(personne, rdv) {
  const quand = `${formaterDateLongue(rdv.date)} à ${formaterHeure(rdv.heure)}`;
  const titre = rdv.objet || "Rendez-vous";
  return {
    objet: `Confirmation : ${titre}, ${quand}`,
    texte: `Bonjour,\n\nJe confirme ma présence au rendez-vous « ${titre} » le ${quand}${rdv.lieu ? `, ${rdv.lieu}` : ""}.\n\nMerci,\n${personne.prenom} ${personne.nom}`,
  };
}

export function confirmerParCourriel(personnes, personneId, rdvId, moment, options = {}) {
  const personne = trouverPersonne(personnes, personneId);
  const rdv = (personne?.rendezvous || []).find((item) => item.id === rdvId);
  if (!rdv) return { ok: false, erreur: "introuvable" };
  if (rdv.statut !== "a-confirmer") return { ok: false, erreur: "deja" };
  const contact = contactPourConfirmer(personne, rdv);
  if (!contact) return { ok: false, erreur: "contact" };
  const envoi = ajouterCourriel(personnes, personneId, { destinataire: contact.courriel, ...courrielConfirmation(personne, rdv) }, moment, options);
  if (!envoi.ok) return envoi;
  // Envoyé au nom de l’usager sans clic de sa part : la trace le dit, dans Envoyés.
  if (options.auto === true && envoi.courriel) envoi.courriel.envoiAutomatique = true;
  rdv.statut = "confirme";
  rdv.confirmation = { moyen: "courriel", a: contact.courriel, nom: contact.nom, date: moment.date, heure: moment.heure, auto: options.auto === true };
  return { ok: true, rdv, contact, courriel: envoi.courriel };
}

export function confirmerSoiMeme(personnes, personneId, rdvId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  const rdv = (personne?.rendezvous || []).find((item) => item.id === rdvId);
  if (!rdv) return { ok: false, erreur: "introuvable" };
  rdv.statut = "confirme";
  rdv.confirmation = { moyen: "usager", date: moment.date, heure: moment.heure };
  return { ok: true, rdv };
}

/** Confirme par courriel chaque rendez-vous à venir encore « À confirmer », si un contact le permet. */
export function confirmerAutomatiquement(personnes, personneId, moment, options = {}) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne?.confirmationAuto) return [];
  const faits = [];
  for (const rdv of personne.rendezvous || []) {
    if (rdv.statut !== "a-confirmer" || String(rdv.date) < moment.date || !contactPourConfirmer(personne, rdv)) continue;
    const resultat = confirmerParCourriel(personnes, personneId, rdv.id, moment, { ...options, auto: true });
    if (resultat.ok) faits.push(resultat);
  }
  return faits;
}

// « 2026-12-03 » → « 3 décembre » (« 1er » le premier du mois), la forme que lisent les messages.
function dateEcriteIso(iso) {
  const [, mois, jour] = String(iso).split("-").map(Number);
  return mois && jour ? `${jour}${jour === 1 ? "er" : ""} ${MOIS_FR[mois - 1]}` : "";
}

function contientDate(texte, iso) {
  const ecrite = dateEcriteIso(iso);
  return String(texte || "").includes(iso) || (ecrite && new RegExp(`(^|[^\\d])${ecrite}(?![\\p{L}\\d])`, "u").test(String(texte || "")));
}

function decalerTexteDate(texte, ancienne, nouvelle) {
  const ecrite = dateEcriteIso(ancienne);
  const avecIso = String(texte || "").split(ancienne).join(nouvelle);
  return ecrite ? avecIso.replace(new RegExp(`(^|[^\\d])${ecrite}(?![\\p{L}\\d])`, "gu"), `$1${dateEcriteIso(nouvelle)}`) : avecIso;
}

export function reporterRendezVous(personnes, rdvId, aujourdhui) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  if (aujourdhui && trouve.rdv.date < aujourdhui) return { ok: false, erreur: "passe" };
  const ancienne = trouve.rdv.date;
  const nouvelle = ajouterJoursIso(ancienne, 7);
  trouve.rdv.date = nouvelle;
  trouve.rdv.statut = "reporte";
  if (trouve.rdv.rappelTexto?.date) trouve.rdv.rappelTexto.date = ajouterJoursIso(trouve.rdv.rappelTexto.date, 7);
  const personne = trouve.personne;
  for (const rappel of personne.rappels || []) {
    const memeJour = rappel.dateRdv === ancienne;
    const memeObjet = rappel.objet && trouve.rdv.objet && rappel.objet.includes(trouve.rdv.objet.slice(0, 12));
    if (!memeJour && !memeObjet) continue;
    if (rappel.dateRdv) rappel.dateRdv = nouvelle;
    for (const texto of rappel.textos || []) {
      if (texto.date) texto.date = ajouterJoursIso(texto.date, 7);
      texto.texte = decalerTexteDate(texto.texte, ancienne, nouvelle);
    }
  }
  for (const alerte of personne.alertes || []) {
    if (!contientDate(alerte.texte, ancienne)) continue;
    alerte.texte = decalerTexteDate(alerte.texte, ancienne, nouvelle);
    if (!alerte.envoye && alerte.date) alerte.date = ajouterJoursIso(alerte.date, 7);
  }
  return { ok: true, ...trouve };
}

export function preparerRenouvellement(personnes, personneId, documentId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const document = (personne.documents || []).find((item) => item.id === documentId);
  if (!document) return { ok: false, erreur: "introuvable" };
  if (document.validite !== "bientot" && document.validite !== "expire") return { ok: false, erreur: "document" };
  const marque = `renouvellement:${document.id}`;
  if ((personne.demarches || []).some((item) => item.marque === marque)) return { ok: false, erreur: "deja" };
  if (!personne.demarches) personne.demarches = [];
  if (!personne.rendezvous) personne.rendezvous = [];
  if (!personne.alertes) personne.alertes = [];
  const echeance = document.expiration || ajouterJoursIso(moment.date, 30);
  let dateRdv = ajouterJoursIso(echeance, -21);
  if (dateRdv <= moment.date) dateRdv = ajouterJoursIso(moment.date, 14);
  const demarche = {
    id: nouvelId("demarche"),
    marque,
    titre: `Renouvellement · ${document.nom}`,
    organisme: document.organisme || "Maison des Berges",
    echeance,
    statut: "a-faire",
    documents: [document.id],
    etapes: [
      { id: nouvelId("etape"), libelle: "Rassembler les pièces", fait: false },
      { id: nouvelId("etape"), libelle: "Prendre rendez-vous", fait: true },
      { id: nouvelId("etape"), libelle: "Déposer la demande", fait: false },
    ],
  };
  const rdv = {
    id: nouvelId("rdv"),
    objet: `Renouvellement · ${document.nom}`,
    organisme: document.organisme || "Maison des Berges",
    service: "",
    date: dateRdv,
    heure: "10:00",
    lieu: "Maison des Berges, Québec",
    statut: "a-confirmer",
    documentId: document.id,
    marque,
    rappelTexto: { libelle: "Texto J-2", envoye: false },
    rappelVocal: { libelle: "Boîte vocale J-1 prévue", envoye: false },
  };
  if (personne.consentements.textos) {
    personne.alertes.unshift({
      id: nouvelId("alerte"),
      objet: "Rappel de renouvellement",
      date: moment.date,
      heure: moment.heure,
      texte: `Rappel : renouvellement de ${document.nom}, le ${dateRdv} à 10 h 00.`,
      envoye: true,
      marque,
    });
    rdv.rappelTexto = { libelle: "Texto envoyé", envoye: true, date: moment.date, heure: moment.heure };
  }
  personne.demarches.unshift(demarche);
  personne.rendezvous.push(rdv);
  personne.rendezvous.sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  return { ok: true, demarche, rdv, personne };
}

/**
 * Suggestions d’agenda : un rendez-vous repéré dans un courriel ou un texto (plus tard par une IA
 * locale) attend la personne. Rien n’entre à l’agenda sans son « Ajouter ».
 */
export function suggererRendezVous(personnes, personneId, { source = "ia-locale", objet = "", date = "", heure = "", lieu = "", origine = null } = {}, moment = {}) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!SOURCES_PROPOSITION[source] || source === "usager") return { ok: false, erreur: "source" };
  const titre = texteCourt(objet, 120);
  if (!titre || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { ok: false, erreur: "champs" };
  if (!Array.isArray(personne.suggestionsAgenda)) personne.suggestionsAgenda = [];
  // La même suggestion (même objet, même jour) ne revient pas deux fois.
  const deja = personne.suggestionsAgenda.find((item) => item.objet === titre && item.date === date && item.statut === "en-attente");
  if (deja) return { ok: true, suggestion: deja, deja: true };
  const suggestion = { id: nouvelId("sugg"), source, objet: titre, date, heure: /^\d{2}:\d{2}$/.test(String(heure)) ? heure : "", lieu: texteCourt(lieu, 120), origine, statut: "en-attente", creeLe: moment.date || "" };
  personne.suggestionsAgenda.push(suggestion);
  return { ok: true, suggestion };
}

export function suggestionsAgendaEnAttente(personne) {
  return (personne?.suggestionsAgenda || []).filter((item) => item.statut === "en-attente");
}

export function traiterSuggestionAgenda(personnes, personneId, suggestionId, decision) {
  const personne = trouverPersonne(personnes, personneId);
  const suggestion = personne?.suggestionsAgenda?.find((item) => item.id === suggestionId);
  if (!suggestion || suggestion.statut !== "en-attente") return { ok: false, erreur: "suggestion" };
  if (decision === "ecarter") {
    suggestion.statut = "ecartee";
    return { ok: true, suggestion };
  }
  if (decision !== "ajouter") return { ok: false, erreur: "decision" };
  const resultat = ajouterRendezVous(personnes, personneId, { objet: suggestion.objet, date: suggestion.date, heure: suggestion.heure || "09:00", lieu: suggestion.lieu, organisme: suggestion.lieu || "", duree: 30 });
  if (!resultat.ok) return resultat;
  suggestion.statut = "ajoutee";
  return { ok: true, suggestion, rdv: resultat.rdv };
}

export function ajouterRendezVous(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const objet = String(champs.objet ?? "").trim();
  const date = String(champs.date ?? "").trim();
  const heure = String(champs.heure ?? "").trim();
  if (!objet || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) {
    return { ok: false, erreur: "vide" };
  }
  if (!personne.rendezvous) personne.rendezvous = [];
  const id = nouvelId("rdv");
  const duree = [15, 30, 45, 60, 90].includes(Number(champs.duree)) ? Number(champs.duree) : 60;
  const participant = String(champs.participant ?? champs.service ?? "").trim().slice(0, 120);
  const rdv = {
    id,
    objet,
    organisme: String(champs.organisme ?? "").trim(),
    service: participant,
    participant,
    date,
    heure,
    duree,
    lieu: String(champs.lieu ?? "").trim(),
    statut: "a-confirmer",
    documentId: null,
    visio: champs.visio ? `https://visio.unira.ca/rencontre-${id}` : "",
    ...(champs.mode ? { mode: champs.mode } : {}),
    partageEquipe: false,
    partageTiers: false,
    tiersType: "",
    rappelTexto: { libelle: "Texto à envoyer", envoye: false },
    rappelVocal: { libelle: "Boîte vocale non prévue", envoye: false },
  };
  personne.rendezvous.push(rdv);
  personne.rendezvous.sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  return { ok: true, rdv, personne };
}

export function evenementsAgenda(personne) {
  const evenements = [];
  for (const rdv of personne.rendezvous || []) {
    evenements.push({
      id: rdv.id,
      type: "rendez-vous",
      date: rdv.date,
      heure: rdv.heure || "",
      duree: rdv.duree || 0,
      titre: rdv.objet,
      organisme: rdv.organisme || "",
      service: rdv.service || rdv.participant || "",
      participant: rdv.participant || rdv.service || "",
      lieu: rdv.lieu || "",
      statut: rdv.statut || "",
      documentId: rdv.documentId || null,
      visio: rdv.visio || "",
      mode: rdv.mode || "",
      partageEquipe: Boolean(rdv.partageEquipe),
      partageTiers: Boolean(rdv.partageTiers),
      tiersType: rdv.tiersType || "",
      rappelTexto: rdv.rappelTexto?.libelle || "",
      rappelVocal: rdv.rappelVocal?.libelle || "",
      personneId: personne.id,
    });
  }
  for (const document of personne.documents || []) {
    if (!document.expiration) continue;
    evenements.push({
      id: `exp-${document.id}`,
      type: "echeance",
      date: document.expiration,
      heure: "",
      titre: `Expiration · ${document.nom}`,
      organisme: document.organisme || "",
      service: "",
      lieu: "",
      statut: document.validite || "echeance",
      documentId: document.id,
      rappelTexto: "",
      rappelVocal: "",
      personneId: personne.id,
    });
  }
  for (const pli of personne.plis || []) {
    if (!pli.limite) continue;
    evenements.push({
      id: `pli-${pli.id}`,
      type: "echeance",
      date: pli.limite,
      heure: "",
      titre: `Limite du casier · ${pli.description}`,
      organisme: "Unira",
      service: pli.casier ? `Casier ${pli.casier}` : "",
      lieu: "Casier de correspondance",
      statut: "echeance",
      documentId: null,
      rappelTexto: "",
      rappelVocal: "",
      detail: pli.detail || "",
      personneId: personne.id,
    });
  }
  // Courriels à suivre : privés à l’usager (jamais montrés à l’intervenant, voir evenementsVisibles).
  for (const courriel of personne.courriels || []) {
    if (!courriel.suivi?.date || courriel.corbeille) continue;
    evenements.push({
      id: `suivi-${courriel.id}`,
      type: "echeance",
      date: courriel.suivi.date,
      heure: "",
      titre: `Suivi du courriel · ${courriel.objet || "(sans objet)"}`,
      organisme: courriel.dossier === "envoyes" ? courriel.destinataire || "" : courriel.auteurNom || "",
      service: "",
      lieu: "",
      statut: "echeance",
      documentId: null,
      courrielId: courriel.id,
      rappelTexto: "",
      rappelVocal: "",
      personneId: personne.id,
    });
  }
  if (personne.domiciliation?.echeance) {
    evenements.push({
      id: "domiciliation",
      type: "echeance",
      date: personne.domiciliation.echeance,
      heure: "",
      titre: "Échéance de domiciliation",
      organisme: "Unira",
      service: "",
      lieu: [personne.adresse, personne.ville].filter(Boolean).join(", "),
      statut: "echeance",
      documentId: null,
      rappelTexto: `Rappel automatique le ${dateRappelDomiciliation(personne.domiciliation.echeance)}`,
      rappelVocal: "",
      personneId: personne.id,
    });
  }
  evenements.sort((a, b) => `${a.date}T${a.heure || "99:99"}`.localeCompare(`${b.date}T${b.heure || "99:99"}`));
  return evenements;
}

export function envoyerRappelTexto(personnes, rdvId, moment) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  if (!rappelsAutorises(trouve.personne)) return { ok: false, erreur: "textos" };
  if (!trouve.personne.alertes) trouve.personne.alertes = [];
  const jour = String(trouve.rdv.date).replace(/-/g, "\u2011");
  trouve.personne.alertes.unshift({
    id: nouvelId("alerte"),
    objet: "Rappel de rendez-vous",
    date: moment.date,
    heure: moment.heure,
    texte: `Rappel : ${trouve.rdv.objet}, le ${jour} à ${heureLisible(trouve.rdv.heure)}.`,
    envoye: true,
  });
  trouve.rdv.rappelTexto = { libelle: "Texto envoyé", envoye: true, date: moment.date, heure: moment.heure };
  return { ok: true, ...trouve };
}

const ETATS_A_RETIRER = new Set(["a-retirer", "scelle-casier", "non-ouvert"]);

export function lierOrganisme(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const organisme = String(champs.organisme ?? "").trim();
  if (!organisme) return { ok: false, erreur: "vide" };
  const deja = listeAcces(personne).some((acces) => acces.organisme === organisme && acces.statut === "actif");
  if (deja) return { ok: false, erreur: "deja", personne };
  const acces = {
    id: nouvelId("acces"),
    organisme,
    equipe: String(champs.equipe ?? "").trim(),
    contact: "",
    portee: String(champs.portee ?? "").trim() || "Suivi administratif que vous choisissez, un à un.",
    statut: "actif",
    equipeSoins: false,
    dateActivation: moment.date,
    dureeJours: DUREE_MAX_JOURS,
    duree: libelleDuree(DUREE_MAX_JOURS),
    dateFin: ajouterJoursIso(moment.date, DUREE_MAX_JOURS),
    dateDemande: moment.date,
    motif: null,
    motifDetail: null,
  };
  listeAcces(personne).unshift(acces);
  return { ok: true, personne, acces };
}

export function quitterOrganisme(personnes, personneId, organisme, moment, detail) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const nom = String(organisme ?? "").trim();
  const cibles = listeAcces(personne).filter((acces) => acces.organisme === nom && (acces.statut === "actif" || acces.statut === "en-attente"));
  if (!cibles.length) return { ok: false, erreur: "introuvable", personne };
  const avant = {
    courriel: personne.courriel,
    numero: personne.numero,
    adresse: personne.adresse,
    documents: personne.documents.map((document) => document.id),
  };
  for (const acces of cibles) {
    const action = acces.statut === "en-attente" ? "refuser" : "retirer";
    changerAcces(personnes, personneId, acces.id, action, moment, detail || "Retiré par la personne");
  }
  return { ok: true, personne, organisme: nom, intact: avant };
}

export const CANAUX_CONTACT = [
  ["courriel", "Courriel"],
  ["texto", "Messagerie texte"],
  ["telephone", "Téléphone"],
  ["comptoir", "Avis à l’organisme"],
];

export function libelleCanalContact(id, nomOrganisme, article) {
  if (id === "comptoir") return `Avis ${aLOrganisme(nomOrganisme, { article })}`;
  return CANAUX_CONTACT.find(([cle]) => cle === id)?.[1] || id;
}

function lieuCourrierPersonne(personne) {
  return personne?.organismeCreateur || organismeRelais(personne) || "";
}

export function canauxContact(personne) {
  const liste = personne?.ficheVolontaire?.canaux;
  if (!Array.isArray(liste)) return [];
  const permis = new Set(CANAUX_CONTACT.map(([id]) => id));
  return liste.filter((id, index) => permis.has(id) && liste.indexOf(id) === index);
}

export function reglerCanaux(personnes, personneId, canaux) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!personne.ficheVolontaire) {
    personne.ficheVolontaire = ficheNormalisee({});
  }
  const permis = new Set(CANAUX_CONTACT.map(([id]) => id));
  const propres = [];
  for (const id of canaux || []) {
    if (permis.has(id) && !propres.includes(id)) propres.push(id);
  }
  personne.ficheVolontaire.canaux = propres;
  return { ok: true, personne, canaux: propres };
}

/** Réponses possibles de « Mes préférences » : des choix, jamais du texte libre (« Autre » ouvre un champ court). */
export const OPTIONS_FICHE = {
  langue: [["francais", "Français"], ["anglais", "Anglais"], ["autre", "Autre"]],
  moments: [["matin", "Le matin"], ["apres-midi", "L’après-midi"], ["soir", "Le soir"]],
  canaux: [
    ["texto", "Message texte dans Unira"],
    ["courriel", "Courriel dans Unira"],
    ["telephone", "Appel dans Unira"],
    ["comptoir", "En personne, à l’organisme"],
  ],
  accessibilite: [
    ["mobilite", "Me déplacer ou monter des escaliers"],
    ["vue", "Voir"],
    ["ouie", "Entendre"],
    ["lecture", "Lire ou écrire"],
    ["concentration", "Me concentrer ou me souvenir"],
    ["autre", "Autre"],
  ],
  demarches: [
    ["assurance-maladie", "Carte d’assurance maladie"],
    ["identite", "Pièces d’identité"],
    ["logement", "Logement"],
    ["revenu", "Revenu et budget"],
    ["emploi", "Emploi"],
    ["sante", "Santé"],
    ["autre", "Autre"],
  ],
};
export const LONGUEUR_AUTRE = 40;

function ids(liste) { return new Set(liste.map(([id]) => id)); }
function choisir(valeur, permis) {
  const brut = Array.isArray(valeur) ? valeur : valeur ? [valeur] : [];
  return brut.filter((id, i) => permis.has(id) && brut.indexOf(id) === i);
}
function court(valeur) { return String(valeur ?? "").replace(/\s+/g, " ").trim().slice(0, LONGUEUR_AUTRE); }

/** Ramène une fiche (ancienne, en texte libre, ou nouvelle) à des choix connus. */
export function ficheNormalisee(fiche) {
  const source = fiche || {};
  const langue = typeof source.langue === "string" ? source.langue : "";
  const idLangue = OPTIONS_FICHE.langue.find(([id, nom]) => id === langue || nom.toLowerCase() === langue.toLowerCase())?.[0] || (langue ? "autre" : "");
  const autre = (cle, choix) => (choix.includes("autre") ? court(source[`${cle}Autre`]) : "");
  const accessibilite = choisir(source.accessibilite, ids(OPTIONS_FICHE.accessibilite));
  const demarches = choisir(source.demarches, ids(OPTIONS_FICHE.demarches));
  return {
    partagee: Boolean(source.partagee),
    langue: idLangue,
    langueAutre: idLangue === "autre" ? court(source.langueAutre || langue) : "",
    moments: choisir(source.moments, ids(OPTIONS_FICHE.moments)),
    canaux: choisir(source.canaux, ids(OPTIONS_FICHE.canaux)),
    accessibilite,
    accessibiliteAutre: autre("accessibilite", accessibilite),
    demarches,
    demarchesAutre: autre("demarches", demarches),
  };
}

export function enregistrerFiche(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const actuelle = ficheNormalisee(personne.ficheVolontaire);
  const fusion = { ...actuelle };
  for (const cle of Object.keys(actuelle)) if (cle in champs) fusion[cle] = champs[cle];
  personne.ficheVolontaire = ficheNormalisee(fusion);
  return { ok: true, personne, fiche: personne.ficheVolontaire };
}

export function fichePourRole(personne, role) {
  const fiche = personne?.ficheVolontaire;
  if (!fiche) return null;
  if (role === "intervenant" && !fiche.partagee) return null;
  return fiche;
}

export function contactsPourRole(personne, role) {
  if (role !== "membre") return [];
  return Array.isArray(personne?.contacts) ? personne.contacts : [];
}

/** Nom affiché : prénom et nom de famille, ou le champ unique « nom ». */
export function nomComposeContact(champs) {
  if (champs && ("prenom" in champs || "nomFamille" in champs)) {
    return `${String(champs.prenom ?? "").trim()} ${String(champs.nomFamille ?? "").trim()}`.trim();
  }
  return String(champs?.nom ?? "").trim();
}

/** Découpe un nom affiché pour le formulaire (premier mot = prénom, le reste = nom). */
export function decomposerNomContact(nom) {
  const texte = String(nom || "").trim();
  if (!texte) return { prenom: "", nomFamille: "" };
  const espace = texte.indexOf(" ");
  if (espace === -1) return { prenom: texte, nomFamille: "" };
  return { prenom: texte.slice(0, espace), nomFamille: texte.slice(espace + 1) };
}

function appliquerChampsContact(contact, champs) {
  const nom = nomComposeContact(champs);
  if (nom) contact.nom = nom.slice(0, 80);
  if ("lien" in champs) contact.lien = String(champs.lien ?? "").trim().slice(0, 80);
  if ("etiquette" in champs || "organisme" in champs) {
    const etiquette = ETIQUETTES_CONTACT.some(([id]) => id === champs.etiquette) ? champs.etiquette : (contact.etiquette || "");
    const organisme = ETIQUETTES_AVEC_ORGANISME.includes(etiquette) ? String(champs.organisme ?? "").replace(/\s+/g, " ").trim().slice(0, 60) : "";
    if (etiquette) contact.etiquette = etiquette; else delete contact.etiquette;
    if (organisme) contact.organisme = organisme; else delete contact.organisme;
    const libelle = ETIQUETTES_CONTACT.find(([id]) => id === etiquette)?.[1] || "";
    // « lien » reste le texte court affiché dans les listes : dérivé, jamais saisi.
    contact.lien = etiquette === "organisme" ? (organisme || libelle) : etiquette === "autre" ? "" : [libelle, organisme].filter(Boolean).join(", ");
  }
  if ("numero" in champs) {
    const numero = String(champs.numero ?? "").trim().slice(0, 20);
    if (numero) contact.numero = numero;
    else delete contact.numero;
  }
  if ("courriel" in champs) {
    const courriel = String(champs.courriel ?? "").trim().slice(0, 120);
    if (courriel) contact.courriel = courriel;
    else delete contact.courriel;
  }
  return contact;
}

function reglerConfianceContact(personne, contact, confiance) {
  if (confiance) {
    synchroniserContactConfiance(personne, { nom: contact.nom, joindre: contact.numero || contact.courriel || "" });
    return;
  }
  if (!contact.confiance) return;
  synchroniserContactConfiance(personne, { nom: "", joindre: "" });
  if (!personne.relais) personne.relais = { organisme: personne.organismeCreateur || organismeRelais(personne), confiance: "" };
  personne.relais.confiance = "";
  personne.relais.confianceJoindre = "";
}

export function ajouterContact(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const nom = nomComposeContact(champs);
  const numero = String(champs.numero ?? "").trim();
  const courriel = String(champs.courriel ?? "").trim();
  if (!nom || (!numero && !courriel)) return { ok: false, erreur: "vide" };
  if (!personne.contacts) personne.contacts = [];
  const existant = trouverContactParJoindre(personne, numero || courriel);
  let contact;
  let cree = false;
  if (existant) {
    contact = existant;
    appliquerChampsContact(contact, {
      ...champs,
      lien: "lien" in champs ? champs.lien : contact.lien,
    });
  } else {
    contact = { id: nouvelId("contact") };
    appliquerChampsContact(contact, {
      ...champs,
      lien: "lien" in champs ? champs.lien : "Proche",
    });
    personne.contacts.push(contact);
    cree = true;
  }
  if ("confiance" in champs) reglerConfianceContact(personne, contact, Boolean(champs.confiance));
  return { ok: true, personne, contact, cree };
}

export function modifierContact(personnes, personneId, contactId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const contact = (personne.contacts || []).find((item) => item.id === contactId);
  if (!contact) return { ok: false, erreur: "introuvable" };
  const parties = decomposerNomContact(contact.nom);
  const nom = nomComposeContact(
    ("prenom" in champs || "nomFamille" in champs)
      ? {
        prenom: "prenom" in champs ? champs.prenom : parties.prenom,
        nomFamille: "nomFamille" in champs ? champs.nomFamille : parties.nomFamille,
      }
      : ("nom" in champs ? champs : { nom: contact.nom }),
  );
  const numero = "numero" in champs ? String(champs.numero ?? "").trim() : (contact.numero || "");
  const courriel = "courriel" in champs ? String(champs.courriel ?? "").trim() : (contact.courriel || "");
  if (!nom || (!numero && !courriel)) return { ok: false, erreur: "vide" };
  appliquerChampsContact(contact, champs);
  if ("confiance" in champs) reglerConfianceContact(personne, contact, Boolean(champs.confiance));
  return { ok: true, personne, contact };
}

export function retirerContact(personnes, personneId, contactId) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const cible = (personne.contacts || []).find((contact) => contact.id === contactId);
  if (!cible) return { ok: false, erreur: "introuvable" };
  if (cible.confiance) reglerConfianceContact(personne, cible, false);
  personne.contacts = personne.contacts.filter((contact) => contact.id !== contactId);
  return { ok: true, personne };
}

export function enveloppesARetirer(personne) {
  return (personne?.plis || []).filter((pli) => ETATS_A_RETIRER.has(pli.etat));
}

export function ajouterLettre(personnes, personneId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!personne.plis) personne.plis = [];
  const texto = rappelsAutorises(personne);
  const pli = {
    id: nouvelId("pli"),
    description: "Lettre",
    date: moment.date,
    etat: "a-retirer",
    detail: `Arrivée ${aLOrganisme(lieuCourrierPersonne(personne))}. Elle vous attend.`,
    texto: texto ? { envoye: true, date: moment.date, heure: moment.heure } : { envoye: false },
  };
  personne.plis.unshift(pli);
  if (texto) {
    if (!personne.alertes) personne.alertes = [];
    personne.alertes.unshift({
      id: nouvelId("alerte"),
      objet: "Courrier reçu",
      date: moment.date,
      heure: moment.heure,
      texte: `Une enveloppe vous attend ${aLOrganisme(lieuCourrierPersonne(personne))}. Le contenu de la lettre n’est pas dans ce message.`,
      envoye: true,
    });
  }
  return { ok: true, personne, pli, texto };
}

export function dateRappelDomiciliation(echeance) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(echeance || ""))) return "";
  return ajouterJoursIso(echeance, -30);
}

export function reglerProcuration(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!personne.domiciliation) personne.domiciliation = {};
  const active = Boolean(champs.active);
  const prenom = String(champs.prenom ?? "").trim().slice(0, 50);
  const nomFamille = String(champs.nomFamille ?? "").trim().slice(0, 50);
  const nom = (prenom && nomFamille ? `${prenom} ${nomFamille}` : String(champs.nom ?? personne.domiciliation.procuration?.nom ?? "")).trim();
  if (active && !nom) return { ok: false, erreur: "vide" };
  const jusqua = String(champs.jusqua ?? personne.domiciliation.procuration?.jusqua ?? "").trim();
  if (active && !/^\d{4}-\d{2}-\d{2}$/.test(jusqua)) return { ok: false, erreur: "date" };
  personne.domiciliation.procuration = {
    active,
    nom,
    lien: String(champs.lien ?? personne.domiciliation.procuration?.lien ?? "Proche").trim() || "Proche",
    jusqua,
  };
  return { ok: true, personne };
}

export function reglerProtection(personnes, personneId, valeur) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!personne.domiciliation) personne.domiciliation = {};
  personne.domiciliation.protection = Boolean(valeur);
  return { ok: true, personne };
}

// Personnel de l’organisme : une seule liste, pour l’emploi comme pour les codes.
// Démo seulement : en production, chaque membre a son propre code, jamais affiché.
// emploi.actif passe à false au départ de la personne : elle sort alors de toutes les listes.
export const COLLEGUES_DEMO = [
  { id: "col-julie", nom: "Julie Tremblay", role: "Coordonnatrice", organisme: "Maison des Berges", courriel: "julie.tremblay@maison-des-berges.exemple", code: "482913", emploi: { actif: true } },
  { id: "col-marc", nom: "Marc-André Lavoie", role: "Intervenant", organisme: "Maison des Berges", courriel: "marc-andre.lavoie@maison-des-berges.exemple", code: "730551", emploi: { actif: true } },
  { id: "col-samira", nom: "Samira Nguyen", role: "Intervenante communautaire", organisme: "Maison des Berges", courriel: "samira.nguyen@maison-des-berges.exemple", code: "615208", emploi: { actif: true } },
  { id: "col-camille", nom: "Camille Bouchard", role: "Intervenante", organisme: "Maison des Berges", courriel: "camille.bouchard@maison-des-berges.exemple", code: "204876", emploi: { actif: true } },
  { id: "col-etienne", nom: "Étienne Roy", role: "Intervenant", organisme: "Maison des Berges", courriel: "etienne.roy@maison-des-berges.exemple", code: "397024", emploi: { actif: false } },
];

function emploiActif(membre) {
  return Boolean(membre) && membre.emploi?.actif === true;
}

function dateIso(valeur) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(valeur || "")) ? String(valeur) : "";
}

// Un accès est valide tant qu’il est actif et que sa date de fin n’est pas passée.
function accesValide(acces, aujourdhui) {
  if (!acces || acces.statut !== "actif") return false;
  const fin = dateIso(acces.dateFin);
  return !fin || !aujourdhui || fin >= aujourdhui;
}

// L’organisme du bouton et des validateurs de recours : relais.organisme, sinon l’accès d’accompagnement.
export function organismeRelais(personne) {
  return String(personne?.relais?.organisme || accesEquipeSoins(personne || {})?.organisme || EQUIPE_SOINS.organisme).trim();
}

// Le personnel actif de l’organisme du dossier : tout membre dont l’emploi est actif.
// Les accès du dossier (acces) et la liste du personnel (COLLEGUES_DEMO) restent les seules sources.
export function personnelActif(personne, personnel = COLLEGUES_DEMO) {
  const organisme = organismeRelais(personne);
  return personnel.filter((membre) => membre.organisme === organisme && emploiActif(membre));
}

// Les intervenants actifs au dossier : désignés sur l’accès de l’organisme, accès
// non expiré (dateFin de leur désignation), emploi actif. Un départ, une fin d’accès
// ou un accès non renouvelé les retire de la liste sans autre geste.
export function intervenantsActifs(personne, aujourdhui, personnel = COLLEGUES_DEMO) {
  const equipe = accesEquipeSoins(personne);
  const designes = Array.isArray(equipe?.intervenants) ? equipe.intervenants : [];
  if (!accesValide(equipe, aujourdhui)) return [];
  const actifs = new Map(personnelActif(personne, personnel).map((membre) => [membre.id, membre]));
  const liste = [];
  for (const designation of designes) {
    const membre = actifs.get(designation?.id);
    if (!membre || liste.some((item) => item.id === membre.id)) continue;
    const fin = dateIso(designation.dateFin);
    if (fin && aujourdhui && fin < aujourdhui) continue;
    liste.push({ id: membre.id, nom: membre.nom, role: membre.role, organisme: membre.organisme });
  }
  return liste;
}

// Organismes liés au dossier : l’organisme créateur du compte, puis relais.organisme s’il diffère.
export function organismesDossier(personne) {
  const liste = [String(personne?.organismeCreateur || "").trim(), organismeRelais(personne)].filter(Boolean);
  return [...new Set(liste)];
}

// Personnel actif des organismes du dossier (créateur d’abord), sans doublon.
export function personnelActifDossier(personne, personnel = COLLEGUES_DEMO) {
  const organismes = organismesDossier(personne);
  return personnel.filter((membre) => organismes.includes(membre.organisme) && emploiActif(membre))
    .sort((a, b) => organismes.indexOf(a.organisme) - organismes.indexOf(b.organisme));
}

// Ordre de repli pour retrouver l’accès : personne de confiance, intervenants actifs au dossier,
// personnel actif de l’organisme créateur, puis de relais.organisme s’il diffère.
export function ordreRepliRecuperation(personne, aujourdhui, personnel = COLLEGUES_DEMO) {
  const ordre = [];
  const confiance = String(personne?.relais?.confiance || "").trim();
  if (confiance) ordre.push({ voie: "confiance", nom: confiance, joindre: String(personne.relais.confianceJoindre || "") });
  const intervenants = intervenantsActifs(personne, aujourdhui, personnel);
  if (intervenants.length) ordre.push({ voie: "intervenants", membres: intervenants });
  const createur = String(personne?.organismeCreateur || "").trim();
  const relais = organismeRelais(personne);
  for (const [voie, organisme] of [["organisme-createur", createur], ["organisme-relais", relais]]) {
    if (!organisme || (voie === "organisme-relais" && organisme === createur)) continue;
    const membres = personnel.filter((membre) => membre.organisme === organisme && emploiActif(membre));
    if (membres.length) ordre.push({ voie, organisme, membres });
  }
  return ordre;
}


const LIBELLE_CONFIANCE = "Personne de confiance";

function chiffresJoindre(valeur) {
  return String(valeur || "").replace(/\D/g, "");
}

function courrielJoindre(valeur) {
  const texte = String(valeur || "").trim().toLowerCase();
  return texte.includes("@") ? texte : "";
}

function normaliserChiffres(chiffres) {
  return chiffres.length === 11 && chiffres.startsWith("1") ? chiffres.slice(1) : chiffres;
}

/** Même numéro (chiffres, sans le 1 initial à 11 chiffres) ou même courriel, insensible à la casse. */
export function memeJoindre(a, b) {
  const courrielA = courrielJoindre(a);
  const courrielB = courrielJoindre(b);
  if (courrielA && courrielB) return courrielA === courrielB;
  const chiffresA = normaliserChiffres(chiffresJoindre(a));
  const chiffresB = normaliserChiffres(chiffresJoindre(b));
  return Boolean(chiffresA && chiffresB && chiffresA === chiffresB);
}

function joindreDuContact(contact) {
  return String(contact?.numero || contact?.courriel || "").trim();
}

function appliquerJoindre(contact, joindre) {
  const courriel = courrielJoindre(joindre);
  if (courriel) {
    contact.courriel = courriel.slice(0, 120);
    if (!chiffresJoindre(contact.numero || "")) delete contact.numero;
  } else if (chiffresJoindre(joindre)) {
    contact.numero = String(joindre).trim().slice(0, 20);
  }
}

function trouverContactParJoindre(personne, joindre) {
  if (!joindre) return null;
  return (personne.contacts || []).find((contact) => memeJoindre(joindreDuContact(contact), joindre) || memeJoindre(contact.numero, joindre) || memeJoindre(contact.courriel, joindre)) || null;
}

function alignerMentionsConfiance(personne, { nom = "", joindre = "", confiance = false, precedent = "" } = {}) {
  for (const conversation of personne.conversations || []) {
    const vise = conversation.confiance
      || conversation.lien === LIBELLE_CONFIANCE
      || (joindre && memeJoindre(conversation.numero, joindre))
      || (nom && conversation.nom === precedent);
    if (!vise) continue;
    if (nom) conversation.nom = nom;
    if (joindre && chiffresJoindre(joindre)) conversation.numero = String(joindre).trim();
    if (confiance) {
      conversation.confiance = true;
      if (!conversation.lien || conversation.lien === LIBELLE_CONFIANCE) conversation.lien = "";
    } else {
      delete conversation.confiance;
      if (conversation.lien === LIBELLE_CONFIANCE) conversation.lien = "";
    }
  }
  for (const appel of personne.appelsRecents || []) {
    const vise = appel.confiance
      || appel.organisme === LIBELLE_CONFIANCE
      || (joindre && memeJoindre(appel.numero, joindre))
      || (nom && appel.nom === precedent);
    if (!vise) continue;
    if (nom) appel.nom = nom;
    if (joindre && chiffresJoindre(joindre)) appel.numero = String(joindre).trim();
    if (confiance) {
      appel.confiance = true;
      if (!appel.organisme || appel.organisme === LIBELLE_CONFIANCE) appel.organisme = "";
    } else {
      delete appel.confiance;
      if (appel.organisme === LIBELLE_CONFIANCE) appel.organisme = "";
    }
  }
  const procuration = personne.domiciliation?.procuration;
  if (procuration && confiance && nom && (procuration.nom === LIBELLE_CONFIANCE || procuration.nom === precedent)) {
    procuration.nom = nom;
  }
}

/**
 * Crée ou met à jour le contact du bottin lié à la personne de confiance.
 * Correspondance : déjà marqué, ou même numéro, ou même courriel — pas de doublon.
 * Si on retire le rôle, le contact reste, sans l’étiquette.
 */
export function synchroniserContactConfiance(personne, champs) {
  if (!personne) return null;
  if (!personne.contacts) personne.contacts = [];
  const nom = String(champs?.nom ?? "").trim().slice(0, 80);
  const joindre = String(champs?.joindre ?? "").trim().slice(0, 120);
  const precedent = String(personne.relais?.confiance || "").trim();
  if (!nom) {
    for (const contact of personne.contacts) delete contact.confiance;
    alignerMentionsConfiance(personne, { nom: "", joindre: "", confiance: false, precedent });
    return null;
  }
  const existant = trouverContactParJoindre(personne, joindre) || personne.contacts.find((contact) => contact.confiance) || null;
  for (const contact of personne.contacts) {
    if (contact !== existant) delete contact.confiance;
  }
  let contact = existant;
  if (!contact) {
    contact = { id: nouvelId("contact"), nom, lien: "", confiance: true };
    appliquerJoindre(contact, joindre);
    personne.contacts.push(contact);
  } else {
    contact.nom = nom;
    contact.confiance = true;
    if (contact.lien === LIBELLE_CONFIANCE) contact.lien = "";
    appliquerJoindre(contact, joindre);
  }
  alignerMentionsConfiance(personne, { nom, joindre, confiance: true, precedent: precedent || LIBELLE_CONFIANCE });
  return contact;
}

function identiteConfiance(champs) {
  const prenom = String(champs?.prenom ?? "").trim().slice(0, 50);
  const nomFamille = String(champs?.nomFamille ?? "").trim().slice(0, 50);
  const telephone = String(champs?.telephone ?? "").trim().slice(0, 20);
  const courriel = String(champs?.courriel ?? "").trim().slice(0, 120);
  const joindre = telephone || courriel || String(champs?.joindre ?? "").trim().slice(0, 120);
  if (prenom && nomFamille) {
    return { prenom, nomFamille, nom: `${prenom} ${nomFamille}`.trim(), telephone, courriel, joindre };
  }
  const nom = String(champs?.nom ?? "").trim().slice(0, 80);
  return { prenom: "", nomFamille: "", nom, telephone, courriel, joindre };
}

export function reglerPersonneConfiance(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const identite = identiteConfiance(champs);
  if (!identite.nom || !identite.joindre) return { ok: false, erreur: "vide" };
  if (!personne.relais) personne.relais = { organisme: personne.organismeCreateur || organismeRelais(personne), confiance: "" };
  const contact = synchroniserContactConfiance(personne, { nom: identite.nom, joindre: identite.joindre });
  if (identite.telephone && identite.courriel && contact) {
    contact.numero = identite.telephone;
    contact.courriel = identite.courriel;
  }
  personne.relais.confiance = identite.nom;
  personne.relais.confiancePrenom = identite.prenom;
  personne.relais.confianceNom = identite.nomFamille;
  personne.relais.confianceTelephone = identite.telephone;
  personne.relais.confianceCourriel = identite.courriel;
  personne.relais.confianceJoindre = identite.joindre;
  return { ok: true, personne, contact };
}

/** Retire le rôle de personne de confiance. Le contact reste dans le bottin, sans l’étiquette. */
export function retirerPersonneConfiance(personnes, personneId) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!personne.relais) personne.relais = { organisme: personne.organismeCreateur || organismeRelais(personne), confiance: "" };
  synchroniserContactConfiance(personne, { nom: "", joindre: "" });
  personne.relais.confiance = "";
  personne.relais.confianceJoindre = "";
  return { ok: true, personne };
}

/* ---------- Cycle de vie : équipe active, avis, restauration ---------- */

// L’équipe intervenue au dossier qui a ENCORE un statut actif : emploi actif, et accès valide.
// - désignés sur un accès du dossier : accès actif non expiré, désignation non expirée ;
// - autres personnes intervenues (création, restauration, pause, clé) : membres de l’organisme
//   créateur, ou d’un organisme dont l’accès au dossier est valide.
// Les anciens employés n’apparaissent jamais. S’il ne reste personne, le personnel actif de
// l’organisme créateur reçoit l’avis.
export function equipeActiveAuDossier(personne, aujourdhui, personnel = COLLEGUES_DEMO) {
  const parId = new Map(personnel.map((membre) => [membre.id, membre]));
  const retenus = new Map();
  const organismesValides = new Set([String(personne?.organismeCreateur || "").trim()].filter(Boolean));
  for (const acces of listeAcces(personne)) {
    if (!accesValide(acces, aujourdhui)) continue;
    organismesValides.add(acces.organisme);
    for (const designation of acces.intervenants || []) {
      const membre = parId.get(designation?.id);
      const fin = dateIso(designation?.dateFin);
      if (!emploiActif(membre) || (fin && fin < aujourdhui)) continue;
      retenus.set(membre.id, membre);
    }
  }
  const autres = [personne?.creePar, ...(personne?.cycleVie?.intervenus || [])];
  for (const id of autres) {
    const membre = parId.get(id);
    if (emploiActif(membre) && organismesValides.has(membre.organisme)) retenus.set(membre.id, membre);
  }
  let liste = [...retenus.values()];
  if (!liste.length) {
    const createur = String(personne?.organismeCreateur || organismeRelais(personne));
    liste = personnel.filter((membre) => membre.organisme === createur && emploiActif(membre));
  }
  return liste.map((membre) => ({ id: membre.id, nom: membre.nom, courriel: membre.courriel || "", organisme: membre.organisme }));
}

// Qui peut restaurer en un geste ou poser une pause : un intervenant actif au dossier,
// ou un membre actif du personnel de l’organisme.
export function peutAgirSurCompte(personne, membreId, aujourdhui, personnel = COLLEGUES_DEMO) {
  if (!membreId) return false;
  return intervenantsActifs(personne, aujourdhui, personnel).some((membre) => membre.id === membreId)
    || personnelActifDossier(personne, personnel).some((membre) => membre.id === membreId);
}

export function reglagesCyclePour(reglages, personne) {
  const organisme = personne?.organismeCreateur || organismeRelais(personne);
  return normaliserReglages(reglages?.[organisme] || REGLAGES_CYCLE_DEFAUT);
}

function envoyerAvis(personne, type, transition, moment, reglages, envoyeur, personnel) {
  const r = reglagesCyclePour(reglages, personne);
  const organisme = personne.organismeCreateur || organismeRelais(personne);
  const date = transition.date || moment.date;
  const echeance = type === "rappel" ? transition.echeance
    : type === "desactivation" ? plusMois(date, r.archivageMois) : "";
  const destinataires = equipeActiveAuDossier(personne, moment.date, personnel);
  const { objet, corps } = composerAvis(type, {
    nom: `${personne.prenom} ${personne.nom}`.trim(),
    organisme,
    date,
    echeance,
    reglages: r,
  });
  return envoyeur.envoyer(personne, {
    id: nouvelId("avis"),
    type,
    date: moment.date,
    heure: moment.heure,
    de: "avis@unira.ca",
    a: destinataires,
    objet,
    corps,
  });
}

/**
 * Évaluation quotidienne : applique les transitions dues à chaque compte, note chaque
 * transition au journal d’audit et envoie l’avis à l’équipe active du dossier.
 * La même fonction sert au chargement de la démo, au workflow planifié et, en production,
 * à la tâche planifiée.
 */
export function evaluerCycleVie(personnes, moment, reglages = {}, envoyeur = creerEnvoyeurDemo(), personnel = COLLEGUES_DEMO) {
  const faites = [];
  for (const personne of personnes) {
    assurerCycle(personne, moment.date);
    const transitions = transitionsAFaire(personne, moment.date, reglagesCyclePour(reglages, personne));
    // Un rattrapage (plusieurs échéances passées d’un coup) note chaque transition au journal,
    // mais n’envoie que l’avis de la dernière : un avis périmé n’aide personne.
    const derniere = transitions.filter((item) => item.type !== "reprise").at(-1);
    for (const transition of transitions) {
      const entree = appliquerTransition(personne, transition, moment, "Unira");
      if (transition === derniere) envoyerAvis(personne, transition.type, transition, moment, reglages, envoyeur, personnel);
      faites.push({ personne: personne.id, ...entree });
    }
  }
  return faites;
}

export function restaurerCompte(personnes, personneId, membreId, moment, champs = {}, reglages = {}, envoyeur = creerEnvoyeurDemo(), personnel = COLLEGUES_DEMO) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const cycle = assurerCycle(personne, moment.date);
  if (cycle.etat !== "desactive" && cycle.etat !== "archive") return { ok: false, erreur: "etat" };
  const membre = personnel.find((item) => item.id === membreId);
  if (!membre || !peutAgirSurCompte(personne, membreId, moment.date, personnel)) return { ok: false, erreur: "inactif" };
  let par = membre.nom;
  if (cycle.etat === "archive") {
    // Depuis l’archive, l’organisme décide : une personne de la coordination confirme avec son code.
    const coordination = personnel.find((item) => item.id === champs?.coordination);
    const valide = coordination && emploiActif(coordination) && /coordon/i.test(coordination.role)
      && organismesDossier(personne).includes(coordination.organisme);
    if (!valide) return { ok: false, erreur: "organisme" };
    if (String(champs.code ?? "").replace(/\s/g, "") !== coordination.code) return { ok: false, erreur: "code" };
    par = `${membre.nom}, avec ${coordination.nom}`;
  }
  const resultat = restaurerCycle(personne, moment, par);
  if (!resultat.ok) return resultat;
  noterActionEquipe(personne, membreId, moment);
  noterAcces(personne, moment, `Compte restauré par ${par}`);
  envoyerAvis(personne, "restauration", { date: moment.date }, moment, reglages, envoyeur, personnel);
  return { ok: true, personne };
}

export function mettreEnPause(personnes, personneId, membreId, champs, moment, personnel = COLLEGUES_DEMO) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!peutAgirSurCompte(personne, membreId, moment.date, personnel)) return { ok: false, erreur: "inactif" };
  const membre = personnel.find((item) => item.id === membreId);
  const resultat = poserPause(personne, champs, moment, membre.nom);
  if (!resultat.ok) return resultat;
  noterActionEquipe(personne, membreId, moment);
  noterAcces(personne, moment, `Compte mis en pause par ${membre.nom}`);
  return { ok: true, personne };
}

export function reprendreCompte(personnes, personneId, membreId, moment, personnel = COLLEGUES_DEMO) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!peutAgirSurCompte(personne, membreId, moment.date, personnel)) return { ok: false, erreur: "inactif" };
  const membre = personnel.find((item) => item.id === membreId);
  const resultat = leverPause(personne, moment, membre.nom);
  if (!resultat.ok) return resultat;
  noterActionEquipe(personne, membreId, moment);
  noterAcces(personne, moment, `Pause levée par ${membre.nom}`);
  return { ok: true, personne };
}

// Qui peut rétablir l’accès : un intervenant actif au dossier ; s’il n’y en a aucun, le personnel actif de l’organisme.
export function peutRetablirAcces(personne, nom, aujourdhui, personnel = COLLEGUES_DEMO) {
  const cherche = String(nom || "").trim();
  if (!cherche) return false;
  const intervenants = intervenantsActifs(personne, aujourdhui, personnel);
  const candidats = intervenants.length ? intervenants : personnelActifDossier(personne, personnel);
  return candidats.some((membre) => membre.nom === cherche);
}

export function preparerRecuperation(personnes, personneId, voie, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (voie === "relais") voie = "intervenant";
  if (voie !== "confiance" && voie !== "intervenant") return { ok: false, erreur: "voie" };
  const relais = personne.relais || {};
  personne.recuperation = {
    voie,
    organisme: organismeRelais(personne),
    confiance: relais.confiance || "",
    etat: "prete",
    date: moment.date,
    heure: moment.heure,
  };
  return { ok: true, personne };
}

// L’intervenant vérifie l’identité avec la personne devant lui, puis rétablit l’accès. Inscrit au journal.
export function retablirAcces(personnes, personneId, intervenant, moment, personnel = COLLEGUES_DEMO) {
  const personne = trouverPersonne(personnes, personneId);
  const rec = personne?.recuperation;
  if (!rec || rec.etat === "confirmee") return { ok: false, erreur: "etat" };
  const nom = String(intervenant || "").trim();
  if (!nom) return { ok: false, erreur: "intervenant" };
  if (!peutRetablirAcces(personne, nom, moment.date, personnel)) {
    noterAcces(personne, moment, `Accès non rétabli : ${nom} n’est pas actif au dossier`);
    return { ok: false, erreur: "inactif" };
  }
  rec.etat = "confirmee";
  rec.par = { nom, date: moment.date, heure: moment.heure };
  rec.date = moment.date;
  rec.heure = moment.heure;
  noterAcces(personne, moment, `Accès rétabli par ${nom}, identité vérifiée en personne`);
  // Un compte désactivé revient avec l’accès. Une archive exige l’organisme.
  if (personne.cycleVie?.etat === "desactive") {
    restaurerCycle(personne, moment, nom, "recuperation");
    envoyerAvis(personne, "restauration", { date: moment.date }, moment, {}, creerEnvoyeurDemo(), personnel);
  }
  return { ok: true, personne };
}

export function envoyerMiniListe(personnes, personneId, identifiants, catalogue, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const ids = [...new Set((identifiants || []).map((id) => String(id)))];
  if (ids.length < 1 || ids.length > 3) return { ok: false, erreur: "nombre" };
  if (!personne.consentements.textos) return { ok: false, erreur: "textos" };
  const choisis = ids.map((id) => (catalogue || []).find((ressource) => ressource.id === id)).filter(Boolean);
  if (choisis.length !== ids.length) return { ok: false, erreur: "introuvable" };
  if (!personne.alertes) personne.alertes = [];
  const lignes = choisis.map((ressource) => ligneRessourceTexto(ressource)).join(" · ");
  personne.alertes.unshift({
    id: nouvelId("alerte"),
    objet: "Aide près d’ici",
    date: moment.date,
    heure: moment.heure,
    texte: `Mini-liste : ${lignes}. Le 211 confirme les horaires.`,
    envoye: true,
    ressources: ids,
  });
  return { ok: true, personne, choisis };
}

export const SUJETS_BILLET = {
  demarche: "Question sur une démarche",
  perte: "Appareil perdu ou volé",
  courrier: "Problème de courrier ou d’adresse",
  acces: "Question sur mes accès ou documents",
  aide: "Aide pour utiliser Unira",
  technique: "Problème technique",
  compte: "Mon compte ou ma connexion",
  autre: "Autre demande",
};

const STATUTS_BILLET_OK = ["ouvert", "en-cours", "regle"];

function prochainNumeroBillet(personnes) {
  let max = 110;
  for (const personne of personnes) {
    for (const billet of personne.billets || []) {
      const numero = Number(String(billet.id).replace(/^UN-/, ""));
      if (numero > max) max = numero;
    }
  }
  return max + 1;
}

// Une ligne de la mini-liste : nom, adresse, numéro. Les lignes d’écoute sur la violence restent discrètes (sans adresse).
function ligneRessourceTexto(ressource) {
  const discret = /violence/i.test(`${ressource.nom} ${ressource.categorie}`);
  const nom = discret ? "Ligne d’écoute confidentielle" : ressource.nom;
  const numero = /(?:1[-.\s])?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/.exec(String(ressource.telephone || ""))?.[0] || "";
  const telephone = numero ? numero.replace(/^\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})$/, "$1 $2-$3").replace(/^1[-.\s]/, "1 ") : "";
  if (discret) return telephone ? `${nom} — ${telephone}` : nom;
  const adresse = ressource.lieu ? ` — ${ressource.lieu}` : "";
  return telephone ? `${nom}${adresse} — ${telephone}` : `${nom}${adresse}`;
}

export function passeFiltreDocument(document, filtre) {
  if (!filtre || filtre === "tous") return true;
  if (filtre === "bientot") return document.validite === "bientot" || document.validite === "expire";
  return document.categorie === filtre;
}

export function passeFiltreBillet(billet, filtre) {
  if (!filtre || filtre === "tous") return true;
  if (filtre === "regles") return billet.statut === "regle";
  if (filtre === "ouverts") return billet.statut === "ouvert";
  if (filtre === "cours") return billet.statut === "en-cours";
  return billet.statut !== "regle";
}

export function billetVisiblePour(personnes, billetId, role, membreId) {
  const trouve = trouverBillet(personnes, billetId);
  if (!trouve) return null;
  if (role === "membre" && trouve.personne.id !== membreId) return null;
  return trouve;
}

export function accesEquipeActif(personne) {
  return etatAccesEquipe(personne) === "active";
}

export function aideGeneraliseeActive(personne) {
  return Boolean(personne?.aideGeneralisee?.actif);
}

export function donnerAideGeneralisee(personnes, personneId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const equipe = assurerAccesEquipe(personne);
  if (equipe.statut === "en-attente") {
    const resultat = changerAcces(personnes, personneId, equipe.id, "autoriser", moment);
    if (!resultat.ok) return resultat;
  } else if (equipe.statut !== "actif") {
    const resultat = changerAcces(personnes, personneId, equipe.id, "reactiver", moment);
    if (!resultat.ok) return resultat;
  }
  personne.consentements.partage = true;
  for (const document of personne.documents || []) {
    document.partage = true;
    document.partageEquipe = true;
  }
  for (const rdv of personne.rendezvous || []) rdv.partageEquipe = true;
  personne.aideGeneralisee = {
    actif: true,
    depuis: moment?.date || "",
    heure: moment?.heure || "",
    duree: equipe.duree || libelleDuree(DUREE_MAX_JOURS),
    dateFin: equipe.dateFin || null,
  };
  personne.voirDemarches = true;
  memoriserEtatEquipe(personne);
  noterAcces(personne, moment, "Aide généralisée donnée à l’équipe");
  return { ok: true, personne };
}

export function retirerTousLesAcces(personnes, personneId, moment, detail) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const phrase = detail || "Retiré par la personne";
  const rendezVous = (personne.rendezvous || []).map((rdv) => ({ id: rdv.id, date: rdv.date, objet: rdv.objet }));
  const cibles = listeAcces(personne).filter((acces) => (
    acces.statut === "actif" || acces.statut === "en-attente" || acces.statut === "a-signer"
  ));
  for (const acces of cibles) {
    const action = acces.statut === "actif" ? "retirer" : acces.statut === "a-signer" ? "annuler" : "refuser";
    changerAcces(personnes, personneId, acces.id, action, moment, phrase);
  }
  personne.consentements.partage = false;
  for (const document of personne.documents || []) {
    document.partage = false;
    document.partageEquipe = false;
  }
  for (const rdv of personne.rendezvous || []) rdv.partageEquipe = false;
  for (const demande of personne.demandesAcces || []) {
    if (demande.statut === "en-attente") demande.statut = "refusee";
  }
  if (personne.aideGeneralisee) personne.aideGeneralisee.actif = false;
  personne.voirDemarches = false;
  memoriserEtatEquipe(personne);
  return { ok: true, personne, retires: cibles.length, rendezVous };
}

export function trouverBillet(personnes, billetId) {
  for (const personne of personnes) {
    const billet = (personne.billets || []).find((item) => item.id === billetId);
    if (billet) return { personne, billet };
  }
  return null;
}

export function billetsPersonne(personne) {
  return [...(personne?.billets || [])].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

export const DESTINATAIRE_UNIRA = { id: "unira", type: "unira", organisme: "Unira", contact: "", libelle: "L’équipe Unira (problème technique)" };

export function destinatairesBillet(personne) {
  const vus = new Map();
  for (const acces of listeAcces(personne)) {
    if (acces.statut !== "actif" || !acces.organisme || vus.has(acces.organisme)) continue;
    const contact = acces.contact || "";
    vus.set(acces.organisme, {
      id: `org:${acces.organisme}`,
      type: "organisme",
      organisme: acces.organisme,
      contact,
      libelle: contact ? `${contact} · ${acces.organisme}` : acces.organisme,
    });
  }
  return [...vus.values(), DESTINATAIRE_UNIRA];
}

export function destinataireParDefaut(personne, sujet) {
  const liste = destinatairesBillet(personne);
  if (sujet === "aide") return DESTINATAIRE_UNIRA;
  return liste.find((item) => item.type === "organisme") || DESTINATAIRE_UNIRA;
}

export function billetPourOrganisme(billet, organisme) {
  if (!billet?.destinataire) return true;
  return billet.destinataire.type === "organisme" && billet.destinataire.organisme === organisme;
}

export function ouvrirBillet(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const sujet = String(champs.sujet || "");
  if (!SUJETS_BILLET[sujet]) return { ok: false, erreur: "sujet" };
  const texte = String(champs.texte ?? "").trim();
  if (!texte) return { ok: false, erreur: "vide" };
  if (!personne.billets) personne.billets = [];
  const pourMoi = champs.pour === "moi";
  const choisi = pourMoi ? DESTINATAIRE_UNIRA : destinatairesBillet(personne).find((item) => item.id === champs.destinataire);
  const { id: _id, ...destinataire } = choisi || destinataireParDefaut(personne, sujet);
  const billet = {
    id: `UN-${prochainNumeroBillet(personnes)}`,
    ...(pourMoi ? { pour: "moi" } : {}),
    ...(champs.attribueA ? { attribueA: String(champs.attribueA) } : {}),
    sujet,
    titre: String(champs.titre || "").trim().slice(0, 120) || SUJETS_BILLET[sujet],
    statut: "ouvert",
    urgent: sujet === "perte",
    destinataire,
    date: moment.date,
    heure: moment.heure,
    messages: [{ de: champs.de === "intervenant" ? "intervenant" : "membre", texte: texte.slice(0, 2000), date: moment.date, heure: moment.heure }],
  };
  personne.billets.unshift(billet);
  if (sujet === "perte") preparerRecuperation(personnes, personneId, "intervenant", moment);
  return { ok: true, personne, billet };
}

export function repondreBillet(personnes, billetId, texte, moment, de) {
  const trouve = trouverBillet(personnes, billetId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  const message = String(texte ?? "").trim();
  if (!message) return { ok: false, erreur: "vide" };
  trouve.billet.messages.push({
    de: de === "intervenant" ? "intervenant" : "membre",
    texte: message.slice(0, 2000),
    date: moment.date,
    heure: moment.heure,
  });
  return { ok: true, ...trouve };
}

export function changerStatutBillet(personnes, billetId, statut) {
  if (!STATUTS_BILLET_OK.includes(statut)) return { ok: false, erreur: "statut" };
  const trouve = trouverBillet(personnes, billetId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  trouve.billet.statut = statut;
  return { ok: true, ...trouve };
}

export const ELEMENTS_ACCES = ACCES_STANDARDS;

export function accesCompletActif(personne) {
  return listeAcces(personne).some((acces) => acces.statut === "actif" && (acces.complet === true || (!acces.equipeSoins && normaliserModules(acces.elements).length === IDS_MODULES.length)));
}

/** Un accès actif couvre-t-il ce module, quel que soit l’intervenant ? */
export function domaineCouvert(personne, domaine) {
  return listeAcces(personne).some((acces) => acces.statut === "actif" && modulesDeAcces(acces).includes(domaine));
}

function rappelsAutorises(personne) {
  return Boolean(personne?.consentements?.textos)
    || accesCompletActif(personne)
    || domaineCouvert(personne, "textos")
    || listeAcces(personne).some((acces) => acces.statut === "actif" && acces.rappels === true);
}

// Aucun accès n’est illimité : un an au maximum, renouvelé par une nouvelle signature.
export const DUREE_MAX_JOURS = 365;
export const DUREES_ACCES = [
  ["7", "7 jours"],
  ["30", "30 jours"],
  ["90", "90 jours"],
  ["180", "6 mois"],
  ["365", "1 an"],
];
export const DUREE_ACCES_DEFAUT = "90";
// Rappels avant l’échéance, en jours. Un rappel n’est envoyé que si la durée l’excède.
export const RAPPELS_ECHEANCE_JOURS = [30, 7];
export const DELAI_EXPIRE_BIENTOT_JOURS = 30;

export function libelleDuree(jours) {
  const nombre = joursPlafonnes(jours);
  if (nombre === 365) return "1 an";
  if (nombre === 180) return "6 mois";
  return nombre === 1 ? "1 jour" : `${nombre} jours`;
}

export function joursPlafonnes(jours) {
  const nombre = Math.round(Number(jours));
  return Number.isFinite(nombre) && nombre > 0 ? Math.min(nombre, DUREE_MAX_JOURS) : DUREE_MAX_JOURS;
}

/** Fixe la durée (un an au plus) et la date de fin d’un accès qui commence à `depuis`. */
function fixerEcheance(acces, depuis) {
  acces.dureeJours = joursPlafonnes(acces.dureeJours);
  acces.duree = libelleDuree(acces.dureeJours);
  acces.dateFin = depuis ? ajouterJoursIso(depuis, acces.dureeJours) : null;
}

function dateIsoValide(valeur) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const [annee, mois, jour] = valeur.split("-").map(Number);
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  return date.getUTCFullYear() === annee && date.getUTCMonth() === mois - 1 && date.getUTCDate() === jour;
}

function heureIsoValide(valeur) {
  const morceaux = String(valeur).match(/^(\d{2}):(\d{2})$/);
  if (!morceaux) return false;
  const heures = Number(morceaux[1]);
  const minutes = Number(morceaux[2]);
  return heures <= 23 && minutes <= 59;
}

function identifiantUsager(prenom, nom, personnes) {
  const base = `${prenom} ${nom}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "usager";
  let id = base;
  let indice = 2;
  while (personnes.some((personne) => personne.id === id)) {
    id = `${base}-${indice}`;
    indice += 1;
  }
  return id;
}

function repartirContact(contact) {
  const valeur = String(contact ?? "").trim().slice(0, 120);
  if (!valeur) return { telephone: "", courriel: "" };
  if (valeur.includes("@")) return { telephone: "", courriel: valeur };
  return { telephone: valeur, courriel: "" };
}

function squeletteUsager({ id, prenom, nom, telephone, courriel, note }) {
  return {
    id,
    prenom,
    nom,
    ajoutDemo: true,
    code: "",
    numero: "",
    telephone,
    courriel,
    adresse: "",
    ville: "",
    codePostal: "",
    noteAccueil: note,
    consentements: {
      numerisation: false,
      textos: false,
      sauvegarde: false,
      partage: false,
      statistiques: false,
      ouvrirCourrier: false,
      originaux: "casier",
    },
    documents: [],
    courriels: [],
    vocaux: [],
    plis: [],
    rendezvous: [],
    demarches: [],
    notes: [],
    acces: [],
    alertes: [],
    billets: [],
    contacts: [],
    demandesAcces: [],
    conversations: [],
    ficheVolontaire: ficheNormalisee({}),
  };
}

// Adresses Unira : voir js/adresse-unira.js (prenom.nom.1@unira.ca, .2 pour l’homonyme suivant).
export { DOMAINE_UNIRA, adresseUnira } from "./adresse-unira.js";

export function ajouterUsager(personnes, champs) {
  const prenom = String(champs.prenom ?? "").trim().slice(0, 80);
  const nom = String(champs.nom ?? "").trim().slice(0, 80);
  if (!prenom || !nom) return { ok: false, erreur: "vide" };
  const personne = squeletteUsager({
    id: identifiantUsager(prenom, nom, personnes),
    prenom,
    nom,
    telephone: "",
    courriel: adresseUnira(prenom, nom, personnes),
    note: "",
  });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(champs.date || "")) ? champs.date : null;
  personne.organismeCreateur = String(champs.organisme || EQUIPE_SOINS.organisme).trim();
  personne.creePar = champs.creePar || "";
  personne.relais = { organisme: personne.organismeCreateur, confiance: "", confianceJoindre: "" };
  personne.cycleVie = cycleInitial(date);
  if (personne.creePar) personne.cycleVie.intervenus.push(personne.creePar);
  personnes.push(personne);
  return { ok: true, personne };
}

function normaliserElements(champs) {
  const bruts = Array.isArray(champs.elements)
    ? champs.elements.map((item) => String(item).trim())
    : String(champs.elements ?? "").split(",").map((item) => item.trim());
  const ids = bruts.filter(Boolean);
  const autre = ids.includes("autre");
  const precision = String(champs.precision ?? "").trim().slice(0, 160);
  if (autre && !precision) return { ok: false, erreur: "precision" };
  const permis = new Map(ELEMENTS_ACCES);
  const coches = normaliserModules(ids.filter((id) => id !== "complet" && id !== "autre"));
  const tous = ELEMENTS_ACCES.map(([id]) => id);
  const complet = ids.includes("complet") || (tous.length > 0 && tous.every((id) => coches.includes(id)));
  const elements = complet ? tous : coches;
  if (!elements.length && !precision) return { ok: false, erreur: "elements" };
  const portee = complet
    ? (precision ? `Accès complet — ${precision}` : "Accès complet")
    : [...elements.map((id) => permis.get(id)), precision].filter(Boolean).join(", ");
  return { ok: true, elements, precision: autre ? precision : "", portee, complet };
}

function consentementDejaDonne(valeur) {
  return valeur === true || valeur === "on" || valeur === "oui" || valeur === "1";
}

export function traceConsentement(acces) {
  const trace = acces?.consentement;
  if (!trace?.lieu || !trace.date || !trace.heure) return null;
  return {
    lieu: trace.lieu,
    date: trace.date,
    heure: trace.heure,
    note: trace.note || "",
  };
}

export function enregistrerDemandeAcces(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const couverture = normaliserElements(champs);
  if (!couverture.ok) return couverture;
  const duree = DUREES_ACCES.find(([id]) => id === String(champs.duree ?? ""));
  if (!duree) return { ok: false, erreur: "duree" };
  const motif = String(champs.motif ?? "").trim().slice(0, 240);
  if (!motif) return { ok: false, erreur: "motif" };
  const deja = consentementDejaDonne(champs.consentementDejaDonne);
  // Un renouvellement exige une nouvelle signature : jamais « déjà donné de vive voix ».
  if (String(champs.renouvelle ?? "").trim()) return { ok: false, erreur: "signature" };
  let consentement = null;
  if (deja) {
    const lieu = String(champs.lieu ?? "").trim().slice(0, 160);
    const date = String(champs.date ?? "").trim();
    const heure = String(champs.heure ?? "").trim();
    const note = String(champs.note ?? "").trim().slice(0, 400);
    if (!lieu || !dateIsoValide(date) || !heureIsoValide(heure)) {
      return { ok: false, erreur: "consentement" };
    }
    consentement = { lieu, date, heure, note };
  }
  const quand = consentement?.date || moment?.date || "";
  const acces = {
    id: nouvelId("acces"),
    ...lireOrganismeAcces(champs),
    equipe: "équipe d’accompagnement",
    portee: couverture.portee,
    elements: couverture.elements,
    complet: couverture.complet,
    precision: couverture.precision,
    motifDemande: motif,
    duree: duree[1],
    dureeJours: Number(duree[0]),
    statut: consentement ? "actif" : "en-attente",
    equipeSoins: false,
    dateActivation: consentement ? consentement.date : null,
    dateFin: consentement ? ajouterJoursIso(consentement.date, Number(duree[0])) : null,
    dateDemande: quand,
    motif: null,
    motifDetail: null,
    consentement,
  };
  listeAcces(personne).unshift(acces);
  journaliserAcces(personne, acces, "demande", { date: moment?.date || quand, heure: moment?.heure || "00:00" }, { par: "intervenant" });
  if (consentement) journaliserAcces(personne, acces, "acceptation", { date: consentement.date, heure: consentement.heure }, { par: "usager" });
  return { ok: true, personne, acces };
}

function lirePortee(champs) {
  return normaliserElements(champs);
}

function lireDureeAcces(valeur) {
  return DUREES_ACCES.find(([id]) => id === String(valeur ?? "")) || null;
}

function lireOrganismeAcces(champs) {
  const organisme = String(champs.organisme ?? "Maison des Berges").trim().slice(0, 120) || "Maison des Berges";
  const contact = String(champs.contact ?? "").trim().slice(0, 120);
  const membre = trouverIntervenant(PERSONNEL_DEMO(), { id: champs.intervenantId || "", nom: contact, organisme });
  return {
    organisme,
    contact: contact || membre?.nom || "",
    intervenantId: membre?.id || String(champs.intervenantId ?? "").slice(0, 80),
    intervenantRole: membre?.role || String(champs.intervenantRole ?? "").trim().slice(0, 80),
    parEquipe: champs.parEquipe !== false,
  };
}

function contenuLocalValide(valeur) {
  return /^data:(application\/pdf|image\/[a-z0-9.+-]+);base64,[a-z0-9+/=]+$/i.test(String(valeur || ""));
}

function mimeContenu(contenu) {
  const fin = String(contenu).indexOf(";");
  return fin > 5 ? contenu.slice(5, fin).toLowerCase() : "";
}

function documentConsentement({
  id, nom, fichier, mime, contenu, date, heure, texte, empreinte, deposePar,
}) {
  return {
    id,
    nom,
    fichier,
    type: "consentement",
    classe: "courrier",
    categorie: "consentement",
    genre: "m",
    origine: deposePar === "intervenant" ? "depot-consentement" : "signature",
    deposePar,
    date,
    heure,
    apercu: String(texte || "").replace(/\s+/g, " ").slice(0, 180),
    texte,
    image: mime.startsWith("image/") ? contenu : "",
    contenuLocal: contenu,
    mime,
    empreinte: empreinte || "",
    consentementAcces: true,
    partage: false,
    papier: empreinte ? "Consentement horodaté" : "Document de consentement déposé",
    consultations: [],
    validite: "valide",
  };
}

function accesConsentement({
  id, organisme, contact, intervenantId, intervenantRole, parEquipe, portee, elements, complet, precision, motif, duree, quand, consentement, statut, documentId, empreinte, charge,
}) {
  return {
    id,
    organisme,
    equipe: "équipe d’accompagnement",
    contact,
    intervenantId: intervenantId || "",
    intervenantRole: intervenantRole || "",
    parEquipe: parEquipe !== false,
    portee,
    elements,
    complet: Boolean(complet),
    precision: precision || "",
    motifDemande: motif,
    duree: duree[1],
    dureeJours: Number(duree[0]),
    statut,
    equipeSoins: false,
    dateActivation: statut === "actif" ? (consentement?.date || quand) : null,
    dateFin: statut === "actif" && consentement?.date
      ? ajouterJoursIso(consentement.date, Number(duree[0]))
      : null,
    dateDemande: quand,
    motif: null,
    motifDetail: null,
    consentement,
    documentId: documentId || null,
    empreinte: empreinte || "",
    charge: charge || "",
  };
}

export function deposerConsentementSigne(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const nom = String(champs.nom ?? "").trim().slice(0, 120);
  if (!nom) return { ok: false, erreur: "nom" };
  const fichier = String(champs.fichier ?? "").trim().slice(0, 180);
  const contenu = String(champs.contenu ?? "");
  if (!fichier || !contenuLocalValide(contenu)) return { ok: false, erreur: "fichier" };
  if (contenu.length > 1600000) return { ok: false, erreur: "taille" };
  const portee = lirePortee(champs);
  if (!portee.ok) return portee;
  const duree = lireDureeAcces(champs.duree);
  if (!duree) return { ok: false, erreur: "duree" };
  const lieu = String(champs.lieu ?? "").trim().slice(0, 160);
  const date = String(champs.date ?? "").trim();
  const heure = String(champs.heure ?? moment?.heure ?? "").trim();
  const note = String(champs.note ?? "").trim().slice(0, 400);
  if (!lieu || !dateIsoValide(date) || !heureIsoValide(heure)) return { ok: false, erreur: "consentement" };
  const demandeur = lireOrganismeAcces(champs);
  const relance = lireRelance(personne, champs, { date: moment?.date || date }, demandeur);
  if (!relance.ok) return relance;
  const documentId = nouvelId("document");
  const accesId = nouvelId("acces");
  const mime = mimeContenu(contenu);
  const texte = note
    ? `${nom}. Déposé le ${date} à ${heure}, ${lieu}. ${note}`
    : `${nom}. Déposé le ${date} à ${heure}, ${lieu}.`;
  const document = documentConsentement({
    id: documentId,
    nom,
    fichier,
    mime,
    contenu,
    date,
    heure,
    texte,
    empreinte: "",
    deposePar: "intervenant",
  });
  document.accesId = accesId;
  const acces = accesConsentement({
    id: accesId,
    ...demandeur,
    portee: portee.portee,
    elements: portee.elements,
    complet: portee.complet,
    precision: portee.precision,
    motif: String(champs.motif ?? "").trim().slice(0, 240) || note || "Document de consentement déposé",
    duree,
    quand: date,
    statut: "actif",
    documentId,
    consentement: { lieu, date, heure, note, mode: "document" },
  });
  if (!Array.isArray(personne.documents)) personne.documents = [];
  personne.documents.unshift(document);
  listeAcces(personne).unshift(acces);
  journaliserAcces(personne, acces, "demande", { date, heure }, { par: "intervenant", objet: relance.ancien ? "Renouvellement" : null });
  journaliserAcces(personne, acces, "acceptation", { date, heure }, { par: "usager" });
  if (relance.ancien) lierRenouvellement(personne, relance.ancien, acces, { date, heure }, "intervenant");
  return { ok: true, personne, acces, document };
}

export function envoyerFormulaireConsentement(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const portee = lirePortee(champs);
  if (!portee.ok) return portee;
  const duree = lireDureeAcces(champs.duree);
  if (!duree) return { ok: false, erreur: "duree" };
  const motif = String(champs.motif ?? "").trim().slice(0, 240);
  if (!motif) return { ok: false, erreur: "motif" };
  const quand = moment?.date || "";
  if (!dateIsoValide(quand)) return { ok: false, erreur: "moment" };
  const demandeur = lireOrganismeAcces(champs);
  const relance = lireRelance(personne, champs, moment, demandeur);
  if (!relance.ok) return relance;
  const acces = accesConsentement({
    id: nouvelId("acces"),
    ...demandeur,
    portee: portee.portee,
    elements: portee.elements,
    complet: portee.complet,
    precision: portee.precision,
    motif,
    duree,
    quand,
    statut: "a-signer",
    consentement: null,
  });
  acces.formulaire = true;
  if (relance.ancien) acces.renouvelle = relance.ancien.id;
  listeAcces(personne).unshift(acces);
  journaliserAcces(personne, acces, "demande", { date: quand, heure: moment?.heure || "00:00" }, { par: "intervenant", objet: relance.ancien ? "Renouvellement" : null });
  return { ok: true, personne, acces };
}

/**
 * Relance d’un accès expiré par l’équipe : seul un intervenant en emploi, lié au dossier, le fait,
 * pour l’organisme de l’accès expiré. Toujours une nouvelle signature (jamais « de vive voix »).
 */
function lireRelance(personne, champs, moment, demandeur) {
  const id = String(champs.renouvelle ?? "").trim();
  if (!id) return { ok: true, ancien: null };
  const ancien = listeAcces(personne).find((item) => item.id === id);
  if (!ancien || ancien.renouvelePar || etatEcheance(ancien, moment?.date) !== "expire") return { ok: false, erreur: "relance" };
  if (consentementDejaDonne(champs.consentementDejaDonne)) return { ok: false, erreur: "signature" };
  const membre = trouverIntervenant(PERSONNEL_DEMO(), { id: String(champs.intervenantId ?? "") });
  const lie = emploiActif(membre)
    && (peutAgirSurCompte(personne, membre.id, moment?.date || "", PERSONNEL_DEMO()) || membre.organisme === ancien.organisme);
  if (!lie || demandeur?.organisme !== ancien.organisme || membre.organisme !== ancien.organisme) return { ok: false, erreur: "inactif" };
  return { ok: true, ancien };
}

/** Le nouveau consentement signé remplace l’ancien, qui reste dans l’historique. */
function lierRenouvellement(personne, ancien, nouveau, moment, par) {
  nouveau.renouvelle = ancien.id;
  ancien.renouvelePar = nouveau.id;
  if (ancien.statut === "actif") {
    ancien.statut = "inactif";
    ancien.motif = "renouvele";
    ancien.motifDetail = "Renouvelé";
    if (!ancien.dateFin || String(ancien.dateFin) > moment.date) ancien.dateFin = moment.date;
  }
  if (ancien.equipeSoins) {
    ancien.equipeSoins = false;
    nouveau.equipeSoins = true;
    nouveau.intervenants = structuredClone(ancien.intervenants || []);
    personne.consentements.partage = true;
    memoriserEtatEquipe(personne);
    noterAcces(personne, moment, "Accès donné à l’équipe d’accompagnement");
  }
  journaliserAcces(personne, nouveau, "renouvellement", moment, { par });
}

/**
 * L’usager renouvelle par le lien du rappel, avant l’échéance : il choisit la durée (un an au plus)
 * et arrive à l’écran de signature, le même que pour le premier consentement.
 * Rien n’est prolongé tant qu’il n’a pas signé.
 */
export function preparerRenouvellementUsager(personnes, personneId, accesId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const ancien = listeAcces(personne).find((item) => item.id === accesId);
  if (!ancien) return { ok: false, erreur: "introuvable" };
  if (ancien.statut !== "actif" || ancien.renouvelePar || etatEcheance(ancien, moment?.date) === "expire") return { ok: false, erreur: "expire" };
  const duree = lireDureeAcces(champs?.duree);
  if (!duree) return { ok: false, erreur: "duree" };
  const quand = moment?.date || "";
  if (!dateIsoValide(quand)) return { ok: false, erreur: "moment" };
  let acces = listeAcces(personne).find((item) => item.statut === "a-signer" && item.renouvelle === ancien.id);
  if (acces) {
    acces.duree = duree[1];
    acces.dureeJours = Number(duree[0]);
    return { ok: true, personne, acces, reprise: true };
  }
  const elements = [...modulesDeAcces(ancien)];
  acces = accesConsentement({
    id: nouvelId("acces"),
    organisme: ancien.organisme,
    contact: ancien.contact,
    intervenantId: ancien.intervenantId,
    intervenantRole: ancien.intervenantRole,
    parEquipe: ancien.parEquipe,
    portee: ancien.equipeSoins ? phraseModules(elements) : ancien.portee,
    elements,
    complet: ancien.equipeSoins ? false : ancien.complet,
    precision: ancien.precision,
    motif: ancien.motifDemande || "Accompagnement",
    duree,
    quand,
    statut: "a-signer",
    consentement: null,
  });
  acces.formulaire = true;
  acces.renouvelle = ancien.id;
  acces.renouvelleParUsager = true;
  listeAcces(personne).unshift(acces);
  return { ok: true, personne, acces, reprise: false };
}

function phraseDelai(restants) {
  if (restants <= 0) return "aujourd’hui";
  if (restants === 1) return "demain";
  return `dans ${restants} jours`;
}

/**
 * Évaluation des échéances d’accès, au chargement, au retour sur l’onglet et toutes les heures
 * (comme le cycle de vie des comptes). Sans serveur ni coût :
 * - un accès dont la date de fin est passée devient « expiré » ;
 * - 30 jours puis 7 jours avant la fin, un message d’Unira arrive dans le Courriel de l’usager,
 *   avec le lien de renouvellement. Un rappel n’est envoyé que si la durée l’excède.
 * Idempotent : chaque rappel n’est envoyé qu’une fois.
 */
export function evaluerEcheancesAcces(personnes, moment) {
  const faites = [];
  const aujourdhui = moment?.date || "";
  if (!dateIsoValide(aujourdhui)) return faites;
  for (const personne of personnes) {
    for (const acces of [...listeAcces(personne)]) {
      if (acces.statut !== "actif" || !acces.dateFin) continue;
      if (etatEcheance(acces, aujourdhui) === "expire") {
        acces.statut = "inactif";
        acces.motif = "expire";
        acces.motifDetail = "Expiré";
        if (acces.equipeSoins) {
          personne.consentements.partage = false;
          for (const document of personne.documents || []) document.partage = false;
          if (personne.aideGeneralisee) personne.aideGeneralisee.actif = false;
          memoriserEtatEquipe(personne);
          noterAcces(personne, moment, "Accès de l’équipe d’accompagnement expiré");
        }
        faites.push({ personne: personne.id, acces: acces.id, type: "expiration" });
        continue;
      }
      const restants = ecartJoursIso(aujourdhui, acces.dateFin);
      const duree = acces.dureeJours || ecartJoursIso(acces.dateActivation || aujourdhui, acces.dateFin);
      const dus = RAPPELS_ECHEANCE_JOURS.filter((palier) => restants <= palier && duree > palier);
      if (!dus.length) continue;
      const envoyes = acces.rappelsEcheance && typeof acces.rappelsEcheance === "object" ? acces.rappelsEcheance : {};
      const palier = Math.min(...dus);
      const aEnvoyer = !envoyes[palier];
      acces.rappelsEcheance = { ...envoyes, ...Object.fromEntries(dus.map((jours) => [jours, envoyes[jours] || aujourdhui])) };
      if (!aEnvoyer) continue;
      deposerRappelEcheance(personne, acces, restants, moment);
      faites.push({ personne: personne.id, acces: acces.id, type: "rappel", palier });
    }
  }
  return faites;
}

function deposerRappelEcheance(personne, acces, restants, moment) {
  const qui = acces.equipeSoins ? libelleEquipe(acces.organisme) : (acces.contact ? `${acces.contact} (${acces.organisme})` : acces.organisme);
  const modules = phraseModules(modulesDeAcces(acces));
  const texte = [
    `Bonjour ${personne.prenom},`,
    `L’accès de ${qui} se termine le ${formaterDateLongue(acces.dateFin)}.`,
    `Modules : ${modules}.`,
  ].join("\n\n");
  const courriel = {
    id: nouvelId("courriel"),
    dossier: "recus",
    auteurNom: "Unira",
    expediteur: "avis@unira.ca",
    destinataire: personne.courriel || "",
    objet: `Un accès se termine ${phraseDelai(restants)}`,
    texte,
    apercu: texte.replace(/\s+/g, " ").slice(0, 140),
    date: moment.date,
    heure: moment.heure || "00:00",
    lu: false,
    fil: nouvelId("fil"),
    enReponseA: null,
    pieces: [],
    lien: { libelle: "Renouveler l’accès", href: `#/membre/acces/renouveler/${acces.id}` },
  };
  if (!Array.isArray(personne.courriels)) personne.courriels = [];
  personne.courriels.unshift(courriel);
  return courriel;
}

function normaliserTraits(valeur) {
  if (!Array.isArray(valeur)) return [];
  const traits = [];
  for (const trait of valeur.slice(0, 40)) {
    if (!Array.isArray(trait)) continue;
    const points = [];
    for (const point of trait.slice(0, 500)) {
      const x = Number(point?.x);
      const y = Number(point?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      points.push({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) });
    }
    if (points.length) traits.push(points);
  }
  return traits;
}

function signatureValide(champs) {
  const mode = champs.mode === "typographique" ? "typographique" : "manuscrite";
  const traits = normaliserTraits(champs.traits);
  const nom = String(champs.nom ?? "").trim().slice(0, 80);
  const confirme = champs.confirme === true || champs.confirme === "on" || champs.confirme === "oui";
  if (mode === "typographique") {
    if (nom.length < 2 || !confirme) return { ok: false, erreur: "signature" };
    return { ok: true, mode, traits: [], nom };
  }
  if (!traits.some((trait) => trait.length >= 2)) return { ok: false, erreur: "signature" };
  return { ok: true, mode, traits, nom: "" };
}

export async function signerConsentement(personnes, personneId, accesId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = listeAcces(personne).find((item) => item.id === accesId);
  if (!acces || acces.statut !== "a-signer") return { ok: false, erreur: "etat" };
  if (acces.renouvelle && acces.renouvelleParUsager === true) {
    // Par le lien du rappel, seulement avant l’échéance : passé ce jour, c’est l’équipe qui relance.
    const ancien = listeAcces(personne).find((item) => item.id === acces.renouvelle);
    if (!ancien || ancien.statut !== "actif" || etatEcheance(ancien, moment?.date) === "expire" || ancien.renouvelePar) {
      return { ok: false, erreur: "expire" };
    }
  }
  const signature = signatureValide(champs || {});
  if (!signature.ok) return signature;
  const date = String(moment?.date ?? "").trim();
  const heure = String(moment?.heure ?? "").trim();
  if (!dateIsoValide(date) || !heureIsoValide(heure)) return { ok: false, erreur: "moment" };
  const lieu = String(champs.lieu ?? "").trim().slice(0, 160) || "Espace de la personne";
  const charge = {
    personne: `${personne.prenom} ${personne.nom}`,
    organisme: acces.organisme,
    intervenant: acces.contact || "",
    acces: acces.portee,
    complet: Boolean(acces.complet),
    precision: acces.precision || "",
    duree: acces.duree,
    motif: acces.motifDemande || "",
    equipe: acces.parEquipe === true,
    date,
    heure,
    lieu,
    mode: signature.mode,
    signatureNom: signature.nom,
    traits: signature.traits,
  };
  let pdf;
  try {
    pdf = await genererPdfConsentement(charge);
  } catch {
    return { ok: false, erreur: "pdf" };
  }
  const documentId = nouvelId("document");
  const nom = `Consentement signé — ${acces.organisme}`;
  const texte = `Consentement signé et horodaté le ${date} à ${heure}. Empreinte SHA-256 : ${pdf.empreinte}`;
  const document = documentConsentement({
    id: documentId,
    nom,
    fichier: pdf.fichier,
    mime: "application/pdf",
    contenu: pdf.dataUrl,
    date,
    heure,
    texte,
    empreinte: pdf.empreinte,
    deposePar: "membre",
  });
  document.accesId = acces.id;
  if (!Array.isArray(personne.documents)) personne.documents = [];
  personne.documents.unshift(document);
  acces.statut = "actif";
  acces.dateActivation = date;
  fixerEcheance(acces, date);
  acces.motif = null;
  acces.motifDetail = null;
  acces.documentId = documentId;
  acces.empreinte = pdf.empreinte;
  acces.charge = pdf.charge;
  acces.consentement = {
    lieu,
    date,
    heure,
    note: "",
    mode: champs.surPlace ? "signature-sur-place" : "signature",
  };
  journaliserAcces(personne, acces, "acceptation", { date, heure }, { par: "usager" });
  if (acces.renouvelle) {
    const ancien = listeAcces(personne).find((item) => item.id === acces.renouvelle);
    if (ancien) lierRenouvellement(personne, ancien, acces, { date, heure }, "usager");
  }
  return { ok: true, personne, acces, document, empreinte: pdf.empreinte };
}

export { ETIQUETTES_AVEC_ORGANISME, ETIQUETTES_CONTACT };
