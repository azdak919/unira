/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Comptes dans D1 quand UNIRA_DB est relié, sinon dans une mémoire d’isolat. */

import { etatLocal } from "./etat.js";

export const REQUETE_CREATION = `CREATE TABLE IF NOT EXISTS comptes (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  identifiant TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  motif TEXT,
  sel TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  passe_hmac TEXT NOT NULL,
  statut TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  decide_le INTEGER
)`;

const SCHEMAS = new WeakMap();

export function baseReliee(env) {
  return typeof env?.UNIRA_DB?.prepare === "function";
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    id: String(ligne.id),
    nom: String(ligne.nom),
    identifiant: String(ligne.identifiant),
    role: String(ligne.role),
    motif: ligne.motif == null ? "" : String(ligne.motif),
    sel: String(ligne.sel),
    iterations: Number(ligne.iterations),
    passe_hmac: String(ligne.passe_hmac),
    statut: String(ligne.statut),
    cree_le: Number(ligne.cree_le),
    decide_le: ligne.decide_le == null || ligne.decide_le === "" ? null : Number(ligne.decide_le),
  };
}

function stockageMemoire(map) {
  return {
    async parIdentifiant(identifiant) {
      for (const ligne of map.values()) {
        if (ligne.identifiant === identifiant) return normaliser(ligne);
      }
      return null;
    },
    async parId(id) {
      return normaliser(map.get(id));
    },
    async inserer(compte) {
      if ([...map.values()].some((ligne) => ligne.identifiant === compte.identifiant)) {
        const erreur = new Error("identifiant déjà présent");
        erreur.code = "UNIQUE";
        throw erreur;
      }
      map.set(compte.id, { ...compte, motif: compte.motif || null, decide_le: compte.decide_le ?? null });
    },
    async decider(id, statut, decideLe) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.statut = statut;
      ligne.decide_le = decideLe;
    },
    async rouvrir(compte) {
      const ligne = map.get(compte.id);
      if (!ligne) return;
      Object.assign(ligne, {
        nom: compte.nom,
        role: compte.role,
        motif: compte.motif || null,
        sel: compte.sel,
        iterations: compte.iterations,
        passe_hmac: compte.passe_hmac,
        statut: "en_attente",
        cree_le: compte.cree_le,
        decide_le: null,
      });
    },
    async lister() {
      return [...map.values()].map(normaliser).sort((a, b) => b.cree_le - a.cree_le);
    },
  };
}

function stockageD1(db) {
  async function assurer() {
    let promesse = SCHEMAS.get(db);
    if (!promesse) {
      promesse = db.prepare(REQUETE_CREATION).run().catch((erreur) => {
        SCHEMAS.delete(db);
        throw erreur;
      });
      SCHEMAS.set(db, promesse);
    }
    await promesse;
  }

  const colonnes = "id, nom, identifiant, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le";

  return {
    async parIdentifiant(identifiant) {
      await assurer();
      const ligne = await db.prepare(`SELECT ${colonnes} FROM comptes WHERE identifiant = ?`).bind(identifiant).first();
      return normaliser(ligne);
    },
    async parId(id) {
      await assurer();
      const ligne = await db.prepare(`SELECT ${colonnes} FROM comptes WHERE id = ?`).bind(id).first();
      return normaliser(ligne);
    },
    async inserer(compte) {
      await assurer();
      await db.prepare(
        `INSERT INTO comptes (${colonnes}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        compte.id,
        compte.nom,
        compte.identifiant,
        compte.role,
        compte.motif || null,
        compte.sel,
        compte.iterations,
        compte.passe_hmac,
        compte.statut,
        compte.cree_le,
        compte.decide_le ?? null,
      ).run();
    },
    async decider(id, statut, decideLe) {
      await assurer();
      await db.prepare("UPDATE comptes SET statut = ?, decide_le = ? WHERE id = ?").bind(statut, decideLe, id).run();
    },
    async rouvrir(compte) {
      await assurer();
      await db.prepare(
        "UPDATE comptes SET nom = ?, role = ?, motif = ?, sel = ?, iterations = ?, passe_hmac = ?, statut = ?, cree_le = ?, decide_le = ? WHERE id = ?",
      ).bind(
        compte.nom,
        compte.role,
        compte.motif || null,
        compte.sel,
        compte.iterations,
        compte.passe_hmac,
        "en_attente",
        compte.cree_le,
        null,
        compte.id,
      ).run();
    },
    async lister() {
      await assurer();
      const resultat = await db.prepare(`SELECT ${colonnes} FROM comptes ORDER BY cree_le DESC`).all();
      return (resultat?.results ?? []).map(normaliser);
    },
  };
}

export function creerStockage(env) {
  if (baseReliee(env)) return stockageD1(env.UNIRA_DB);
  return stockageMemoire(etatLocal(env).comptes);
}
