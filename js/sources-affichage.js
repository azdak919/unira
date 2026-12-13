/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Mentions de sources : d’où vient un document ou un stade, pour rassurer
   les professionnelles et professionnels qui visitent la démo.
   Un choix manuel (afficher ou masquer) l’emporte sur le délai automatique. */

import { ajouterJoursIso, ecartJoursIso } from "./store.js";

export const CLE_SOURCES = "unira-sources-affichage";
export const DELAI_SOURCES_DEFAUT = 30;

const ORIGINES = {
  numerisation: "Copie numérisée.",
  televerse: "Fichier déposé dans le coffre.",
  "capture-qr": "Numérisé avec le téléphone.",
  telephone: "Numérisé avec le téléphone.",
  "depot-consentement": "Dépôt avec un consentement.",
  signature: "Document signé dans Unira.",
};

export function jourIso(date = new Date()) {
  const decalage = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - decalage).toISOString().slice(0, 10);
}

export function prefsSourcesParDefaut(aujourdHui) {
  return {
    premiereVisite: aujourdHui,
    choix: null,
    delaiJours: DELAI_SOURCES_DEFAUT,
  };
}

export function normaliserPrefsSources(donnees, aujourdHui) {
  const base = prefsSourcesParDefaut(aujourdHui);
  const source = donnees && typeof donnees === "object" ? donnees : {};
  const delai = Number(source.delaiJours);
  const choix = source.choix === "afficher" || source.choix === "masquer" ? source.choix : null;
  const visite = /^\d{4}-\d{2}-\d{2}$/.test(String(source.premiereVisite || ""))
    ? source.premiereVisite
    : aujourdHui;
  return {
    premiereVisite: visite,
    choix,
    delaiJours: Number.isInteger(delai) && delai >= 1 && delai <= 3650 ? delai : base.delaiJours,
  };
}

export function lirePrefsSources(stockage, aujourdHui) {
  let brut = null;
  try { brut = stockage?.getItem?.(CLE_SOURCES); } catch { brut = null; }
  if (!brut) return prefsSourcesParDefaut(aujourdHui);
  try { return normaliserPrefsSources(JSON.parse(brut), aujourdHui); } catch {
    return prefsSourcesParDefaut(aujourdHui);
  }
}

export function ecrirePrefsSources(stockage, prefs) {
  try { stockage?.setItem?.(CLE_SOURCES, JSON.stringify(prefs)); } catch { /* le choix reste pour cette visite */ }
  return prefs;
}

/** Enregistre la date de première visite si elle n’y est pas encore. */
export function assurerPrefsSources(stockage, aujourdHui) {
  let brut = null;
  try { brut = stockage?.getItem?.(CLE_SOURCES); } catch { brut = null; }
  if (!brut) return ecrirePrefsSources(stockage, prefsSourcesParDefaut(aujourdHui));
  return ecrirePrefsSources(stockage, lirePrefsSources(stockage, aujourdHui));
}

/** Visible si le choix manuel le dit, sinon tant que le délai depuis la première visite n’est pas écoulé. */
export function mentionsSourcesVisibles(prefs, aujourdHui) {
  if (prefs?.choix === "afficher") return true;
  if (prefs?.choix === "masquer") return false;
  const delai = prefs?.delaiJours ?? DELAI_SOURCES_DEFAUT;
  return ecartJoursIso(prefs?.premiereVisite || aujourdHui, aujourdHui) < delai;
}

export function reglerChoixSources(stockage, aujourdHui, choix) {
  const prefs = lirePrefsSources(stockage, aujourdHui);
  prefs.choix = choix === "afficher" || choix === "masquer" ? choix : null;
  return ecrirePrefsSources(stockage, prefs);
}

export function reglerDelaiSources(stockage, aujourdHui, jours) {
  const prefs = normaliserPrefsSources({
    ...lirePrefsSources(stockage, aujourdHui),
    delaiJours: Number(jours),
  }, aujourdHui);
  return ecrirePrefsSources(stockage, prefs);
}

/** Recule la première visite de `jours` par rapport à aujourd’hui, pour simuler le délai. */
export function simulerAncienneteSources(stockage, aujourdHui, jours) {
  const n = Number(jours);
  const recul = Number.isInteger(n) && n >= 0 && n <= 3650 ? n : 0;
  const prefs = lirePrefsSources(stockage, aujourdHui);
  prefs.premiereVisite = ajouterJoursIso(aujourdHui, -recul);
  return ecrirePrefsSources(stockage, prefs);
}

export function lignesSourcesDocument(document) {
  const lignes = [];
  if (document?.organisme) lignes.push(`Émetteur : ${document.organisme}.`);
  if (document?.date) lignes.push({ typ: "date", date: document.date, heure: document.heure || "" });
  if (document?.origine && ORIGINES[document.origine]) lignes.push(ORIGINES[document.origine]);
  if (document?.deposePar === "intervenant") lignes.push("Dépôt : l’équipe d’accompagnement.");
  else if (document?.deposePar === "membre") lignes.push("Dépôt : la personne.");
  if (!lignes.length) lignes.push("Aucune indication de provenance n’est enregistrée pour ce document.");
  return lignes;
}

export function lignesSourcesParcours(personne, domaineId, questions = []) {
  const parcours = personne?.parcours || {};
  const historique = (parcours.historique || []).filter((entree) => entree.domaine === domaineId);
  const derniere = historique[historique.length - 1];
  const lignes = [];
  if (!derniere) {
    lignes.push("Aucun repère n’a encore été validé pour ce domaine.");
  } else {
    lignes.push({ typ: "stade", stade: derniere.stade });
    if (derniere.validePar) {
      lignes.push({ typ: "valide", nom: derniere.validePar, date: derniere.date, heure: derniere.heure || "" });
    }
    const source = derniere.source || {};
    const question = source.questionId
      ? questions.find((item) => item.id === source.questionId) || (parcours.questions || []).find((item) => item.id === source.questionId)
      : null;
    if (source.type === "reponse") {
      if (question?.titre) lignes.push({ typ: "reponse", titre: question.titre });
      else lignes.push("D’après une réponse de la personne.");
    } else if (source.type === "proposition") {
      const qui = derniere.par?.nom;
      const organisme = derniere.par?.organisme;
      const auteur = [qui, organisme].filter(Boolean).join(" · ");
      if (auteur) lignes.push(`D’après l’accord donné à une proposition de ${auteur}.`);
      else lignes.push("D’après l’accord donné à une proposition de l’équipe.");
    } else if (source.type === "membre") {
      lignes.push("Repère posé par la personne elle-même.");
    } else if (source.type === "bilan") {
      lignes.push("Repère issu d’un bilan fait ensemble.");
    }
  }
  lignes.push({ typ: "echelle" });
  return lignes;
}
