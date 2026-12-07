/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal des accès de l’usager : en ajout seulement, chaîné par empreinte SHA-256.
   Inspiré des pistes d’audit de l’ISO 27789 (qui, quand, quoi, action) ; voir docs/journal-acces.md.
   Aucune fonction ne modifie ni ne supprime une entrée : la seule écriture est ajouterEntree.
   En production, l’écriture se fera du côté du serveur au Québec ; ici le journal vit dans le stockage de la démo. */

import { sha256Hex } from "./sha256.js";

export const ACTIONS_JOURNAL = {
  consultation: "Consultation",
  demande: "Demande",
  acceptation: "Acceptation",
  refus: "Refus",
  retrait: "Retrait",
  renouvellement: "Renouvellement",
  modification: "Modification",
  equipe: "Équipe",
};

export const EMPREINTE_GENESE = "0".repeat(64);
export const HEURE_OUVERTURE = 7;
export const HEURE_FERMETURE = 20;
const FENETRE_DOUBLON_MIN = 5;

function minutes(date, heure) {
  const [annee, mois, jour] = String(date).split("-").map(Number);
  const [h, m] = String(heure).split(":").map(Number);
  return Math.floor(Date.UTC(annee, mois - 1, jour, h || 0, m || 0) / 60000);
}

/** Consultation hors de 7 h à 20 h, ou par quelqu’un dont le nom n’est pas sur la demande. */
export function detecterInhabituel({ action, heure, nominatif }) {
  const codes = [];
  if (action !== "consultation") return codes;
  const h = Number(String(heure).slice(0, 2));
  if (Number.isFinite(h) && (h < HEURE_OUVERTURE || h >= HEURE_FERMETURE)) codes.push("hors-heures");
  if (nominatif === false) codes.push("hors-demande");
  return codes;
}

function texteCanonique(entree) {
  return JSON.stringify([
    entree.seq, entree.date, entree.heure,
    entree.qui.id, entree.qui.nom, entree.qui.organisme, entree.qui.role,
    entree.par, entree.module, entree.objet, entree.action, entree.motif, entree.accesId,
    entree.nominatif, entree.inhabituel, entree.precedent,
  ]);
}

export function empreinteEntree(entree) {
  return sha256Hex(texteCanonique(entree));
}

export function lireJournalBrut(personne) {
  return Array.isArray(personne?.journalAcces) ? personne.journalAcces : [];
}

function texte(valeur, max) {
  return String(valeur ?? "").trim().slice(0, max);
}

/** Ajoute une entrée à la fin de la chaîne. Rend l’entrée, ou null pour un doublon de consultation. */
export function ajouterEntree(personne, champs) {
  if (!personne) return null;
  if (!ACTIONS_JOURNAL[champs.action]) throw new Error("action de journal inconnue");
  if (!Array.isArray(personne.journalAcces)) personne.journalAcces = [];
  const journal = personne.journalAcces;
  const qui = {
    id: texte(champs.qui?.id, 80),
    nom: texte(champs.qui?.nom, 120),
    organisme: texte(champs.qui?.organisme, 120),
    role: texte(champs.qui?.role, 80),
  };
  const date = texte(champs.date, 10);
  const heure = texte(champs.heure, 5);
  const module = champs.module ? texte(champs.module, 40) : null;
  const objet = champs.objet ? texte(champs.objet, 160) : null;
  if (champs.action === "consultation") {
    const base = minutes(date, heure);
    const doublon = journal.some((entree) => (
      entree.action === "consultation" && entree.qui.id === qui.id && entree.qui.nom === qui.nom
      && entree.module === module && entree.objet === objet
      && entree.date === date && Math.abs(minutes(entree.date, entree.heure) - base) < FENETRE_DOUBLON_MIN
    ));
    if (doublon) return null;
  }
  const nominatif = champs.action === "consultation" ? champs.nominatif !== false : null;
  const brouillon = {
    seq: journal.length + 1,
    date,
    heure,
    qui,
    par: champs.par === "usager" ? "usager" : "intervenant",
    module,
    objet,
    action: champs.action,
    motif: champs.motif ? texte(champs.motif, 240) : null,
    accesId: champs.accesId ? texte(champs.accesId, 80) : null,
    nominatif,
    inhabituel: detecterInhabituel({ action: champs.action, heure, nominatif }).join(","),
    precedent: journal.length ? journal[journal.length - 1].hash : EMPREINTE_GENESE,
  };
  const entree = { ...brouillon, hash: empreinteEntree(brouillon) };
  Object.freeze(entree.qui);
  Object.freeze(entree);
  journal.push(entree);
  return entree;
}

/** Recalcule la chaîne. Une entrée modifiée, retirée, insérée ou déplacée la rompt. */
export function verifierJournal(journal) {
  let precedent = EMPREINTE_GENESE;
  const liste = Array.isArray(journal) ? journal : [];
  for (let index = 0; index < liste.length; index += 1) {
    const entree = liste[index];
    if (!entree || !entree.qui || entree.seq !== index + 1 || entree.precedent !== precedent) {
      return { ok: false, index };
    }
    const { hash, ...reste } = entree;
    if (hash !== empreinteEntree(reste)) return { ok: false, index };
    precedent = hash;
  }
  return { ok: true, index: -1 };
}

/** Entrées d’un dossier, la plus récente en premier ; filtre facultatif par intervenant et par module. */
export function entreesJournal(personne, { intervenant = "", module = "" } = {}) {
  return [...lireJournalBrut(personne)]
    .filter((entree) => (!intervenant || entree.qui.id === intervenant || entree.qui.nom === intervenant) && (!module || entree.module === module))
    .sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`) || b.seq - a.seq);
}

export function intervenantsDuJournal(personne) {
  const vus = new Map();
  for (const entree of lireJournalBrut(personne)) {
    const cle = entree.qui.id || entree.qui.nom;
    if (!vus.has(cle)) vus.set(cle, { id: cle, nom: entree.qui.nom, organisme: entree.qui.organisme });
  }
  return [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Entrées d’amorçage (données de démo) : reçoivent leur chaîne dans l’ordre. */
export function sceller(personne, amorces) {
  personne.journalAcces = [];
  const ordre = [...amorces].sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  for (const amorce of ordre) ajouterEntree(personne, amorce);
  return personne.journalAcces;
}
