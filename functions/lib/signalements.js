/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Signalements de bogue et suggestions « Autre ».
   D1 si UNIRA_DB est présent, sinon mémoire de l’instance.
   Les pièces d’un signalement (capture, journal technique, référence du billet chez un
   fournisseur) sont à part, pour garder la liste légère. */

import { etatLocal } from "./etat.js";
import { modeStockageAdmin } from "./migration-admin.js";
import { assainirTexte, masquerSecrets } from "./journal.js";

export const LIMITE_SIGNALEMENTS = 200;
// En mémoire, seules les captures les plus récentes sont gardées (l’isolat a peu de place).
export const LIMITE_CAPTURES_MEMOIRE = 20;

const GENRES = new Set(["bogue", "autre"]);

function analyserJournal(valeur) {
  if (!valeur) return null;
  if (typeof valeur === "object") return valeur;
  try {
    const journal = JSON.parse(String(valeur));
    return journal && typeof journal === "object" ? journal : null;
  } catch {
    return null;
  }
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    id: String(ligne.id),
    cree_le: Number(ligne.cree_le),
    genre: String(ligne.genre),
    ecran: ligne.ecran == null ? "" : String(ligne.ecran),
    famille: ligne.famille == null ? "" : String(ligne.famille),
    types: ligne.types == null ? "" : String(ligne.types),
    precision: ligne.precision == null ? "" : String(ligne.precision),
    description: ligne.description == null ? "" : String(ligne.description),
    a_capture: Boolean(ligne.a_capture),
    journal: analyserJournal(ligne.journal),
    fournisseur: ligne.fournisseur == null ? "" : String(ligne.fournisseur),
    reference: ligne.reference == null ? "" : String(ligne.reference),
  };
}

function purger(liste) {
  liste.sort((a, b) => b.cree_le - a.cree_le || String(b.id).localeCompare(String(a.id)));
  if (liste.length > LIMITE_SIGNALEMENTS) liste.length = LIMITE_SIGNALEMENTS;
  liste.slice(LIMITE_CAPTURES_MEMOIRE).forEach((entree) => {
    if (entree.capture) {
      entree.capture = null;
      entree.a_capture = false;
    }
  });
}

function memoire(liste) {
  return {
    async ajouter(entree, pieces) {
      liste.push({
        ...entree,
        capture: pieces?.capture?.base64 ?? null,
        capture_type: pieces?.capture?.type ?? null,
        a_capture: Boolean(pieces?.capture),
        journal: pieces?.journal ?? null,
        fournisseur: pieces?.fournisseur ?? null,
        reference: pieces?.reference ?? null,
      });
      purger(liste);
    },
    async lister() {
      return [...liste].sort((a, b) => b.cree_le - a.cree_le).slice(0, 80).map(normaliser);
    },
    async capture(id) {
      const ligne = liste.find((entree) => entree.id === id);
      return ligne?.capture ? { type: ligne.capture_type, base64: ligne.capture } : null;
    },
    async retirer(id) {
      const indice = liste.findIndex((entree) => entree.id === id);
      if (indice < 0) return null;
      const [entree] = liste.splice(indice, 1);
      return normaliser({
        ...entree,
        a_capture: Boolean(entree.capture),
        journal: entree.journal ?? null,
        fournisseur: entree.fournisseur ?? null,
        reference: entree.reference ?? null,
      });
    },
  };
}

function d1(db) {
  return {
    async ajouter(entree, pieces) {
      await db.prepare(
        `INSERT INTO signalements (id, cree_le, genre, ecran, famille, types, precision, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        entree.id,
        entree.cree_le,
        entree.genre,
        entree.ecran || null,
        entree.famille || null,
        entree.types || null,
        entree.precision || null,
        entree.description || null,
      ).run();
      if (pieces && (pieces.capture || pieces.journal || pieces.fournisseur)) {
        await db.prepare(
          `INSERT INTO signalements_pieces (id, capture, capture_type, journal, fournisseur, reference)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).bind(
          entree.id,
          pieces.capture?.base64 ?? null,
          pieces.capture?.type ?? null,
          pieces.journal ? JSON.stringify(pieces.journal) : null,
          pieces.fournisseur ?? null,
          pieces.reference ?? null,
        ).run();
        // Les pièces des signalements les plus anciens s’effacent avec eux.
        await db.prepare(
          `DELETE FROM signalements_pieces WHERE id NOT IN (
            SELECT id FROM signalements ORDER BY cree_le DESC LIMIT ?
          )`,
        ).bind(LIMITE_SIGNALEMENTS).run();
      }
    },
    async lister() {
      const resultat = await db.prepare(
        `SELECT s.id, s.cree_le, s.genre, s.ecran, s.famille, s.types, s.precision, s.description,
                (p.capture IS NOT NULL) AS a_capture, p.journal, p.fournisseur, p.reference
         FROM signalements s LEFT JOIN signalements_pieces p ON p.id = s.id
         ORDER BY s.cree_le DESC LIMIT 80`,
      ).all();
      return (resultat?.results ?? []).map(normaliser);
    },
    async capture(id) {
      const ligne = await db.prepare("SELECT capture, capture_type FROM signalements_pieces WHERE id = ?").bind(id).first();
      return ligne?.capture ? { type: String(ligne.capture_type), base64: String(ligne.capture) } : null;
    },
    async retirer(id) {
      const ligne = await db.prepare(
        `SELECT s.id, s.cree_le, s.genre, s.ecran, s.famille, s.types, s.precision, s.description,
                (p.capture IS NOT NULL) AS a_capture, p.journal, p.fournisseur, p.reference
         FROM signalements s LEFT JOIN signalements_pieces p ON p.id = s.id
         WHERE s.id = ?`,
      ).bind(id).first();
      if (!ligne) return null;
      await db.prepare("DELETE FROM signalements_pieces WHERE id = ?").bind(id).run();
      await db.prepare("DELETE FROM signalements WHERE id = ?").bind(id).run();
      return normaliser(ligne);
    },
  };
}

async function stock(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return d1(env.UNIRA_DB);
  if (!Array.isArray(etatLocal(env).signalements)) etatLocal(env).signalements = [];
  return memoire(etatLocal(env).signalements);
}

export function preparerSignalement(env, champs, maintenant = Date.now()) {
  const genre = GENRES.has(champs?.genre) ? champs.genre : "";
  if (!genre) return null;
  const precision = masquerSecrets(assainirTexte(champs.precision, 160), env);
  const description = masquerSecrets(assainirTexte(champs.description, 500), env);
  const types = masquerSecrets(assainirTexte(champs.types, 180), env);
  if (genre === "bogue" && !types) return null;
  if (genre === "autre" && !precision) return null;
  return {
    id: crypto.randomUUID(),
    cree_le: maintenant,
    genre,
    ecran: masquerSecrets(assainirTexte(champs.ecran, 80), env),
    famille: masquerSecrets(assainirTexte(champs.famille, 40), env),
    types,
    precision,
    description,
  };
}

// Garde un signalement déjà préparé, avec ses pièces facultatives.
export async function conserverSignalement(env, entree, pieces = null) {
  try {
    await (await stock(env)).ajouter(entree, pieces);
    return { ok: true, entree };
  } catch {
    return { ok: false, erreur: "stockage" };
  }
}

export async function enregistrerSignalement(env, champs, maintenant = Date.now(), pieces = null) {
  const entree = preparerSignalement(env, champs, maintenant);
  if (!entree) return { ok: false, erreur: "incomplet" };
  return conserverSignalement(env, entree, pieces);
}

export async function lireSignalements(env) {
  try {
    return await (await stock(env)).lister();
  } catch {
    return [];
  }
}

export async function lireCapture(env, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id ?? ""))) return null;
  try {
    return await (await stock(env)).capture(String(id));
  } catch {
    return null;
  }
}

// Retire un signalement et ses pièces (capture, journal technique) par identifiant exact.
export async function retirerSignalement(env, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id ?? ""))) return { ok: false, erreur: "introuvable" };
  try {
    const entree = await (await stock(env)).retirer(String(id));
    if (!entree) return { ok: false, erreur: "introuvable" };
    return { ok: true, entree };
  } catch {
    return { ok: false, erreur: "indisponible" };
  }
}
