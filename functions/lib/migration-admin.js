/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Migration idempotente de l’espace d’administration.
   Le texte suit schema/002_admin.sql. Aucun secret n’y figure. */

import { baseReliee } from "./stockage.js";

export const ENONCES_ADMIN = [
  `CREATE TABLE IF NOT EXISTS liens_temporaires (
  id TEXT PRIMARY KEY,
  libelle TEXT,
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL,
  revoque_le INTEGER,
  utilisations INTEGER NOT NULL DEFAULT 0,
  derniere_utilisation_le INTEGER
)`,
  `CREATE INDEX IF NOT EXISTS idx_liens_expire ON liens_temporaires (expire_le)`,
  `CREATE TABLE IF NOT EXISTS journal_activite (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  categorie TEXT NOT NULL,
  evenement TEXT NOT NULL,
  sujet TEXT,
  detail TEXT
)`,
  `CREATE INDEX IF NOT EXISTS idx_journal_cree ON journal_activite (cree_le)`,
  `CREATE TABLE IF NOT EXISTS reglages_demo (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
)`,
  `ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER`,
  `CREATE TABLE IF NOT EXISTS signalements (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  genre TEXT NOT NULL,
  ecran TEXT,
  famille TEXT,
  types TEXT,
  precision TEXT,
  description TEXT
)`,
  `CREATE INDEX IF NOT EXISTS idx_signalements_cree ON signalements (cree_le)`,
  `CREATE TABLE IF NOT EXISTS signalements_pieces (
  id TEXT PRIMARY KEY,
  capture TEXT,
  capture_type TEXT,
  journal TEXT,
  fournisseur TEXT,
  reference TEXT
)`,
  // Qui a fait l’action d’administration : nom du compte administrateur, ou « Accès de secours ».
  `ALTER TABLE journal_activite ADD COLUMN auteur TEXT`,
  // Suivi d’un signalement : null = à traiter ; date = traité (schema/011_signalements_statut.sql).
  `ALTER TABLE signalements ADD COLUMN traite_le INTEGER`,
  `CREATE TABLE IF NOT EXISTS reglages_cycle (
  organisme TEXT PRIMARY KEY,
  rappel_jours INTEGER NOT NULL,
  desactivation_jours INTEGER NOT NULL,
  archivage_mois INTEGER NOT NULL
)`,
  // Erreurs de démarrage envoyées par js/demarrage-secours.js : aucune donnée personnelle, aucune adresse IP.
  `CREATE TABLE IF NOT EXISTS diagnostics (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  code TEXT NOT NULL,
  type TEXT NOT NULL,
  fichier TEXT,
  message TEXT,
  navigateur TEXT,
  espace TEXT
)`,
  `CREATE INDEX IF NOT EXISTS diagnostics_cree_le ON diagnostics (cree_le)`,
];

const MODES = new WeakMap();

function message(erreur) {
  return String(erreur?.message || erreur || "");
}

function lignesDe(resultat) {
  if (Array.isArray(resultat?.results)) return resultat.results;
  if (Array.isArray(resultat)) return resultat;
  return [];
}

async function colonnes(db, table) {
  const info = await db.prepare(`PRAGMA table_info(${table})`).all();
  const noms = new Set();
  for (const ligne of lignesDe(info)) {
    if (ligne && typeof ligne.name === "string") noms.add(ligne.name);
  }
  return noms;
}

export async function appliquerEnonces(db, enonces = ENONCES_ADMIN) {
  let comptes = null;
  try {
    comptes = await colonnes(db, "comptes");
  } catch {
    comptes = null;
  }
  for (const statement of enonces) {
    if (/^CREATE INDEX/i.test(statement)) {
      try {
        await db.prepare(statement).run();
      } catch {
        // L’index accélère le ménage. Son absence ne bloque pas la démo.
      }
      continue;
    }
    const ajout = /^ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)\b/i.exec(statement);
    if (ajout) {
      const [, table, colonne] = ajout;
      let presentes = table === "comptes" ? comptes : null;
      if (table !== "comptes") {
        try { presentes = await colonnes(db, table); } catch { presentes = null; }
      }
      if (presentes?.has(colonne)) continue;
      try {
        await db.prepare(statement).run();
      } catch (erreur) {
        if (/duplicate column/i.test(message(erreur))) continue;
        throw erreur;
      }
      continue;
    }
    await db.prepare(statement).run();
  }
}

export async function modeStockageAdmin(env) {
  if (!baseReliee(env)) return "memoire";
  const db = env.UNIRA_DB;
  const connu = MODES.get(db);
  if (connu) return connu;
  try {
    await appliquerEnonces(db);
    MODES.set(db, "d1");
    return "d1";
  } catch {
    MODES.set(db, "degrade");
    return "degrade";
  }
}

export function libelleMode(mode) {
  return mode === "d1" ? "Connexion D1 active" : "Repli mémoire";
}

export function precisionMode(mode) {
  if (mode === "degrade") {
    return "La migration n’est pas encore appliquée. Les volets nouveaux restent dans cette instance.";
  }
  if (mode === "memoire") return "Aucune base D1 n’est reliée. Les données restent dans cette instance.";
  return "";
}
