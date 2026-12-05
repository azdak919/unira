/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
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
  decide_le INTEGER,
  derniere_connexion_le INTEGER
)`;

const SCHEMAS = new WeakMap();
const SANS_COLONNE = new WeakMap();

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
    derniere_connexion_le: ligne.derniere_connexion_le == null || ligne.derniere_connexion_le === ""
      ? null
      : Number(ligne.derniere_connexion_le),
  };
}

function messageErreur(erreur) {
  return String(erreur?.message || erreur || "");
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
      map.set(compte.id, {
        ...compte,
        motif: compte.motif || null,
        decide_le: compte.decide_le ?? null,
        derniere_connexion_le: compte.derniere_connexion_le ?? null,
      });
    },
    async decider(id, statut, decideLe) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.statut = statut;
      ligne.decide_le = decideLe;
    },
    async changerRole(id, role, decideLe) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.role = role;
      ligne.decide_le = decideLe;
    },
    async noterConnexion(id, quand) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.derniere_connexion_le = quand;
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

  async function lire(suite, params, plusieurs) {
    await assurer();
    const executer = async (avecColonne) => {
      const liste = avecColonne ? `${colonnes}, derniere_connexion_le` : colonnes;
      const requete = db.prepare(`SELECT ${liste} FROM comptes ${suite}`);
      const lie = params.length ? requete.bind(...params) : requete;
      return plusieurs ? lie.all() : lie.first();
    };
    const rendre = (brut) => (plusieurs
      ? (brut?.results ?? []).map(normaliser)
      : normaliser(brut));
    if (SANS_COLONNE.get(db)) return rendre(await executer(false));
    try {
      return rendre(await executer(true));
    } catch (erreur) {
      if (!/no such column/i.test(messageErreur(erreur))) throw erreur;
      try {
        await db.prepare("ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER").run();
      } catch (alteration) {
        if (!/duplicate column/i.test(messageErreur(alteration))) SANS_COLONNE.set(db, true);
      }
      if (SANS_COLONNE.get(db)) return rendre(await executer(false));
      return rendre(await executer(true));
    }
  }

  return {
    async parIdentifiant(identifiant) {
      return lire("WHERE identifiant = ?", [identifiant], false);
    },
    async parId(id) {
      return lire("WHERE id = ?", [id], false);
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
    async changerRole(id, role, decideLe) {
      await assurer();
      await db.prepare("UPDATE comptes SET role = ?, decide_le = ? WHERE id = ?").bind(role, decideLe, id).run();
    },
    async noterConnexion(id, quand) {
      await assurer();
      try {
        await db.prepare("UPDATE comptes SET derniere_connexion_le = ? WHERE id = ?").bind(quand, id).run();
      } catch (erreur) {
        if (!/no such column/i.test(messageErreur(erreur))) return;
        try {
          await db.prepare("ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER").run();
          await db.prepare("UPDATE comptes SET derniere_connexion_le = ? WHERE id = ?").bind(quand, id).run();
        } catch {
          // La connexion reste valable même si l’horodatage ne peut pas être écrit.
        }
      }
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
      return lire("ORDER BY cree_le DESC", [], true);
    },
  };
}

export function creerStockage(env) {
  if (baseReliee(env)) return stockageD1(env.UNIRA_DB);
  return stockageMemoire(etatLocal(env).comptes);
}
