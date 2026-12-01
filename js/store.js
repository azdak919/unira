/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Les deux écrans lisent les mêmes personnes. Le contenu d’un courriel
   ou d’un message vocal ne sort jamais vers l’intervenante. */

export const CLE_STOCKAGE = "unira-demo-v3";
export const QUOTA_ENVOIS = 15;
export const QUOTA_DESTINATAIRES = 5;

const CLES_CONSENTEMENT = ["numerisation", "textos", "sauvegarde", "partage", "statistiques", "ouvrirCourrier"];

let compteur = 0;

export function nouvelId(prefixe) {
  compteur += 1;
  return `${prefixe}-${Date.now().toString(36)}-${compteur}`;
}

export function personnesInitiales(scenario) {
  return structuredClone(scenario.personnes);
}

export function lirePersonnes(scenario, stockage) {
  if (stockage) {
    try {
      const brut = stockage.getItem(CLE_STOCKAGE);
      if (brut) {
        const lu = JSON.parse(brut);
        if (lu && lu.version === 3 && Array.isArray(lu.personnes) && lu.personnes.length > 0) {
          return lu.personnes;
        }
      }
    } catch {
      /* stockage illisible : on repart du scénario fictif */
    }
  }
  return personnesInitiales(scenario);
}

export function ecrirePersonnes(personnes, stockage) {
  try {
    stockage.setItem(CLE_STOCKAGE, JSON.stringify({ version: 3, personnes }));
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

export function apercuIntervenant(personne, document) {
  if (!contenuDocumentVisible(personne, document, "intervenant")) {
    if (document.classe === "piece") return document.apercu;
    return "Document déposé. Le contenu n’est pas partagé.";
  }
  if (document.classe === "piece") return document.apercu;
  return document.texte;
}

function envoisDuJour(personne, date) {
  return personne.courriels.filter((courriel) => courriel.dossier === "envoyes" && courriel.date === date).length;
}

export function ajouterCourriel(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const texte = String(champs.texte ?? "").trim();
  const objet = String(champs.objet ?? "").trim();
  const destinataire = String(champs.destinataire ?? "").trim();
  if (!texte || !objet) return { ok: false, erreur: "vide" };
  if (!destinataire.includes("@") || destinataire.includes(" ")) return { ok: false, erreur: "adresse" };
  const destinataires = destinataire.split(",").map((item) => item.trim()).filter(Boolean);
  if (destinataires.length > QUOTA_DESTINATAIRES) return { ok: false, erreur: "destinataires" };
  if (envoisDuJour(personne, moment.date) >= QUOTA_ENVOIS) return { ok: false, erreur: "quota" };
  const courriel = {
    id: nouvelId("courriel"),
    dossier: "envoyes",
    auteurNom: `${personne.prenom} ${personne.nom}`,
    expediteur: personne.courriel,
    destinataire,
    objet,
    texte,
    date: moment.date,
    heure: moment.heure,
  };
  personne.courriels.unshift(courriel);
  return { ok: true, courriel };
}

export function ajouterDocument(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const nom = String(champs.nom ?? "").trim();
  if (!nom) return { ok: false, erreur: "vide" };
  const classe = ["courrier", "piece", "autre"].includes(champs.classe) ? champs.classe : "autre";
  const demandePartage = Boolean(champs.partage);
  if (demandePartage && !personne.consentements.partage) return { ok: false, erreur: "consentement" };
  const document = {
    id: nouvelId("document"),
    nom,
    classe,
    origine: "televerse",
    date: moment.date,
    heure: moment.heure,
    apercu: "Fichier déposé par la personne.",
    texte: "Fichier gardé dans ce navigateur. Rien n’a été envoyé.",
    partage: demandePartage,
    papier: "Aucun original papier.",
    consultations: [],
  };
  personne.documents.unshift(document);
  return { ok: true, document };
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

export function reglerConsentement(personnes, personneId, cle, valeur) {
  if (!CLES_CONSENTEMENT.includes(cle)) return { ok: false, erreur: "cle" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  personne.consentements[cle] = Boolean(valeur);
  if (cle === "partage") {
    const acces = assurerAcces(personne);
    if (valeur) acces.etat = "active";
    else {
      acces.etat = "desactive";
      for (const document of personne.documents) document.partage = false;
    }
  }
  return { ok: true, personne };
}

function assurerAcces(personne) {
  if (!personne.accesEquipe || typeof personne.accesEquipe !== "object") {
    personne.accesEquipe = {
      etat: personne.consentements.partage ? "active" : "desactive",
      journal: [],
    };
  }
  if (!Array.isArray(personne.accesEquipe.journal)) personne.accesEquipe.journal = [];
  return personne.accesEquipe;
}

function noterAcces(personne, moment, action) {
  assurerAcces(personne).journal.unshift({
    date: moment.date,
    heure: moment.heure,
    action,
  });
}

export function etatAccesEquipe(personne) {
  const acces = assurerAcces(personne);
  if (personne.consentements.partage) return "active";
  return acces.etat === "en-attente" ? "en-attente" : "desactive";
}

export function mentionNonPartage(document) {
  if (document.partage) return "";
  return document.genre === "m" ? "non partagé" : "non partagée";
}

export function peutConfirmerRendezVous(rdv) {
  return rdv.statut !== "confirme";
}

export function demanderAccesEquipe(personnes, personneId, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (etatAccesEquipe(personne) === "active") return { ok: false, erreur: "deja", personne };
  const acces = assurerAcces(personne);
  if (acces.etat === "en-attente") return { ok: false, erreur: "attente", personne };
  acces.etat = "en-attente";
  noterAcces(personne, moment, "Demande envoyée par l’équipe de soins");
  return { ok: true, personne };
}

export function repondreAccesEquipe(personnes, personneId, decision, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const acces = assurerAcces(personne);
  if (decision === "donner") {
    personne.consentements.partage = true;
    acces.etat = "active";
    noterAcces(personne, moment, "Accès donné à l’équipe de soins");
    return { ok: true, personne };
  }
  if (decision === "refuser") {
    acces.etat = "desactive";
    noterAcces(personne, moment, "Demande refusée par la personne");
    return { ok: true, personne };
  }
  if (decision === "retirer") {
    personne.consentements.partage = false;
    acces.etat = "desactive";
    for (const document of personne.documents) document.partage = false;
    noterAcces(personne, moment, "Accès retiré par la personne");
    return { ok: true, personne };
  }
  return { ok: false, erreur: "decision" };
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

function calculerStatutDemarche(demarche) {
  const etapes = demarche.etapes || [];
  const faits = etapes.filter((etape) => etape.fait).length;
  if (etapes.length && faits === etapes.length) return "termine";
  if (faits > 0) return "en-cours";
  if (demarche.statut === "en-attente") return "en-attente";
  return "a-faire";
}

function ajouterJoursIso(iso, jours) {
  const [annee, mois, jour] = String(iso).split("-").map(Number);
  const date = new Date(Date.UTC(annee, mois - 1, jour + jours));
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const j = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${m}-${j}`;
}

function heureLisible(heure) {
  const [heures, minutes] = String(heure).split(":");
  return `${Number(heures)}\u00a0h\u00a0${minutes}`;
}

export function basculerEtapeDemarche(personnes, demarcheId, etapeId) {
  for (const personne of personnes) {
    const demarche = (personne.demarches || []).find((item) => item.id === demarcheId);
    if (!demarche) continue;
    const etape = (demarche.etapes || []).find((item) => item.id === etapeId);
    if (!etape) return { ok: false, erreur: "etape" };
    etape.fait = !etape.fait;
    demarche.statut = calculerStatutDemarche(demarche);
    return { ok: true, demarche, personne };
  }
  return { ok: false, erreur: "introuvable" };
}

export function ajouterDemarche(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const titre = String(champs.titre ?? "").trim();
  if (!titre) return { ok: false, erreur: "vide" };
  if (!personne.demarches) personne.demarches = [];
  const demarche = {
    id: nouvelId("demarche"),
    titre,
    organisme: String(champs.organisme ?? "Maison des Berges").trim() || "Maison des Berges",
    echeance: String(champs.echeance ?? "").trim(),
    statut: "a-faire",
    documents: [],
    etapes: [
      { id: nouvelId("etape"), libelle: "Rassembler les pièces", fait: false },
      { id: nouvelId("etape"), libelle: "Déposer la demande", fait: false },
      { id: nouvelId("etape"), libelle: "Confirmer la réponse", fait: false },
    ],
  };
  personne.demarches.unshift(demarche);
  return { ok: true, demarche, personne };
}

function trouverRendezVous(personnes, rdvId) {
  for (const personne of personnes) {
    const rdv = (personne.rendezvous || []).find((item) => item.id === rdvId);
    if (rdv) return { personne, rdv };
  }
  return null;
}

export function confirmerRendezVous(personnes, rdvId) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  trouve.rdv.statut = "confirme";
  return { ok: true, ...trouve };
}

export function reporterRendezVous(personnes, rdvId) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  trouve.rdv.date = ajouterJoursIso(trouve.rdv.date, 7);
  trouve.rdv.statut = "reporte";
  return { ok: true, ...trouve };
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
  const rdv = {
    id: nouvelId("rdv"),
    objet,
    organisme: String(champs.organisme ?? "Maison des Berges").trim() || "Maison des Berges",
    service: "",
    date,
    heure,
    lieu: String(champs.lieu ?? "À préciser").trim() || "À préciser",
    statut: "a-confirmer",
    documentId: null,
    rappelTexto: { libelle: "Texto à envoyer", envoye: false },
    rappelVocal: { libelle: "Boîte vocale non prévue", envoye: false },
  };
  personne.rendezvous.push(rdv);
  personne.rendezvous.sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  return { ok: true, rdv, personne };
}

export function envoyerRappelTexto(personnes, rdvId, moment) {
  const trouve = trouverRendezVous(personnes, rdvId);
  if (!trouve) return { ok: false, erreur: "introuvable" };
  if (!trouve.personne.consentements.textos) return { ok: false, erreur: "textos" };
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
