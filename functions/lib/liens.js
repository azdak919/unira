/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Métadonnées des liens temporaires. Le secret reste dans la signature,
   jamais dans la base. Les anciens jetons sans jti ne passent pas ici. */

import { etatLocal } from "./etat.js";
import { modeStockageAdmin } from "./migration-admin.js";

export const DUREES_LIEN = [
  { heures: 2, libelle: "2 h" },
  { heures: 4, libelle: "4 h" },
  { heures: 24, libelle: "24 h" },
  { heures: 168, libelle: "7 jours" },
];

export function dureeAutorisee(valeur) {
  const heures = Number(valeur);
  return DUREES_LIEN.some((duree) => duree.heures === heures) ? heures : 0;
}

export function libelleRecevable(valeur) {
  const texte = String(valeur ?? "").replace(/\s+/g, " ").trim();
  if (/[\u0000-\u001f]/.test(texte)) return { ok: false, libelle: "" };
  if ([...texte].length > 80) return { ok: false, libelle: "" };
  return { ok: true, libelle: texte };
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    id: String(ligne.id),
    libelle: ligne.libelle == null ? "" : String(ligne.libelle),
    cree_le: Number(ligne.cree_le),
    expire_le: Number(ligne.expire_le),
    revoque_le: ligne.revoque_le == null || ligne.revoque_le === "" ? null : Number(ligne.revoque_le),
    utilisations: Number(ligne.utilisations) || 0,
    derniere_utilisation_le: ligne.derniere_utilisation_le == null || ligne.derniere_utilisation_le === ""
      ? null
      : Number(ligne.derniere_utilisation_le),
  };
}

function changements(resultat) {
  const valeur = resultat?.meta?.changes ?? resultat?.changes;
  return Number.isFinite(valeur) ? valeur : null;
}

function liensMemoire(map) {
  return {
    async parId(id) {
      return normaliser(map.get(id));
    },
    async inserer(lien) {
      if (map.has(lien.id)) {
        const erreur = new Error("lien déjà présent");
        erreur.code = "UNIQUE";
        throw erreur;
      }
      map.set(lien.id, {
        id: lien.id,
        libelle: lien.libelle || "",
        cree_le: lien.cree_le,
        expire_le: lien.expire_le,
        revoque_le: null,
        utilisations: 0,
        derniere_utilisation_le: null,
      });
    },
    async revoquer(id, quand) {
      const ligne = map.get(id);
      if (!ligne || ligne.revoque_le) return false;
      ligne.revoque_le = quand;
      return true;
    },
    async noterUtilisation(id, quand) {
      const ligne = map.get(id);
      if (!ligne || ligne.revoque_le || ligne.expire_le <= quand) return false;
      ligne.utilisations += 1;
      ligne.derniere_utilisation_le = quand;
      return true;
    },
    async lister() {
      return [...map.values()].map(normaliser).sort((a, b) => b.cree_le - a.cree_le).slice(0, 100);
    },
  };
}

const COLONNES = "id, libelle, cree_le, expire_le, revoque_le, utilisations, derniere_utilisation_le";

function liensD1(db) {
  return {
    async parId(id) {
      const ligne = await db.prepare(`SELECT ${COLONNES} FROM liens_temporaires WHERE id = ?`).bind(id).first();
      return normaliser(ligne);
    },
    async inserer(lien) {
      await db.prepare(
        `INSERT INTO liens_temporaires (id, libelle, cree_le, expire_le, revoque_le, utilisations, derniere_utilisation_le)
         VALUES (?, ?, ?, ?, NULL, 0, NULL)`,
      ).bind(lien.id, lien.libelle || null, lien.cree_le, lien.expire_le).run();
    },
    async revoquer(id, quand) {
      const resultat = await db.prepare(
        "UPDATE liens_temporaires SET revoque_le = ? WHERE id = ? AND revoque_le IS NULL",
      ).bind(quand, id).run();
      const n = changements(resultat);
      return n == null ? true : n > 0;
    },
    async noterUtilisation(id, quand) {
      const resultat = await db.prepare(
        "UPDATE liens_temporaires SET utilisations = utilisations + 1, derniere_utilisation_le = ? WHERE id = ? AND revoque_le IS NULL AND expire_le > ?",
      ).bind(quand, id, quand).run();
      const n = changements(resultat);
      return n == null ? true : n > 0;
    },
    async lister() {
      const resultat = await db.prepare(
        `SELECT ${COLONNES} FROM liens_temporaires ORDER BY cree_le DESC LIMIT 100`,
      ).all();
      return (resultat?.results ?? []).map(normaliser);
    },
  };
}

export async function stockLiens(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return { mode, stock: liensD1(env.UNIRA_DB) };
  return { mode, stock: liensMemoire(etatLocal(env).liens) };
}

export async function lireLiens(env) {
  try {
    return await (await stockLiens(env)).stock.lister();
  } catch {
    return [];
  }
}

export async function autoriserLien(env, jti, maintenant) {
  if (typeof jti !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(jti)) return false;
  let acces;
  try {
    acces = await stockLiens(env);
  } catch {
    return true;
  }
  try {
    const lien = await acces.stock.parId(jti);
    if (!lien) return acces.mode === "degrade";
    if (lien.revoque_le || lien.expire_le <= maintenant) return false;
    const note = await acces.stock.noterUtilisation(jti, maintenant);
    return note !== false;
  } catch (erreur) {
    if (/no such table/i.test(String(erreur?.message || erreur))) return true;
    return acces.mode === "degrade";
  }
}
