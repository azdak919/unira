/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Signalements de bogue et suggestions « Autre ».
   D1 si UNIRA_DB est présent, sinon mémoire de l’instance. */

import { etatLocal } from "./etat.js";
import { modeStockageAdmin } from "./migration-admin.js";
import { assainirTexte, masquerSecrets } from "./journal.js";

export const LIMITE_SIGNALEMENTS = 200;

const GENRES = new Set(["bogue", "autre"]);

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
  };
}

function purger(liste) {
  liste.sort((a, b) => b.cree_le - a.cree_le || String(b.id).localeCompare(String(a.id)));
  if (liste.length > LIMITE_SIGNALEMENTS) liste.length = LIMITE_SIGNALEMENTS;
}

function memoire(liste) {
  return {
    async ajouter(entree) {
      liste.push({ ...entree });
      purger(liste);
    },
    async lister() {
      return [...liste].sort((a, b) => b.cree_le - a.cree_le).slice(0, 80).map(normaliser);
    },
  };
}

function d1(db) {
  return {
    async ajouter(entree) {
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
    },
    async lister() {
      const resultat = await db.prepare(
        "SELECT id, cree_le, genre, ecran, famille, types, precision, description FROM signalements ORDER BY cree_le DESC LIMIT 80",
      ).all();
      return (resultat?.results ?? []).map(normaliser);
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

export async function enregistrerSignalement(env, champs, maintenant = Date.now()) {
  const entree = preparerSignalement(env, champs, maintenant);
  if (!entree) return { ok: false, erreur: "incomplet" };
  try {
    await (await stock(env)).ajouter(entree);
    return { ok: true, entree };
  } catch {
    return { ok: false, erreur: "stockage" };
  }
}

export async function lireSignalements(env) {
  try {
    return await (await stock(env)).lister();
  } catch {
    return [];
  }
}
