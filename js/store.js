/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Les deux écrans lisent les mêmes personnes. Le contenu d’un courriel
   ou d’un message vocal ne sort jamais vers l’intervenante. */

export const CLE_STOCKAGE = "unira-demo-v2";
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
        if (lu && lu.version === 2 && Array.isArray(lu.personnes) && lu.personnes.length > 0) {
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
    stockage.setItem(CLE_STOCKAGE, JSON.stringify({ version: 2, personnes }));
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
  if (document.classe === "piece") return false;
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
  if (document.classe === "piece") return document.apercu;
  if (contenuDocumentVisible(personne, document, "intervenant")) return document.texte;
  return "Document déposé. Le contenu n’est pas partagé.";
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
    if (document.classe === "piece" && partage) return { ok: false, erreur: "piece" };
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
  if (cle === "partage" && !valeur) {
    for (const document of personne.documents) document.partage = false;
  }
  return { ok: true, personne };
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
