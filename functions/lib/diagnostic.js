/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Diagnostic de démarrage : erreurs captées par js/demarrage-secours.js.
   Gardé 30 jours dans D1. Aucune donnée personnelle, aucune adresse IP. */

import { modeStockageAdmin } from "./migration-admin.js";
import { etatLocal } from "./etat.js";

export const RETENTION_DIAGNOSTIC_MS = 30 * 24 * 60 * 60 * 1000;
export const DIAGNOSTIC_OCTETS_MAX = 2048;
const TYPES = new Set(["erreur", "rejet", "chargement", "module", "delai"]);
const ESPACES = new Set(["membre", "intervenant"]);

export function navigateurReduit(ua) {
  const texte = String(ua || "");
  const essais = [
    ["Edge", /Edg(?:e|A|iOS)?\/(\d+)/],
    ["Opera", /OPR\/(\d+)/],
    ["Samsung Internet", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+)[\d.]*\s+(?:Mobile\/\S+\s+)?Safari/],
  ];
  for (const [nom, motif] of essais) {
    const m = motif.exec(texte);
    if (m) return `${nom} ${m[1]}`;
  }
  return texte ? "Autre" : "Inconnu";
}

function texteCourt(valeur, max) {
  return String(valeur ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function entreeDiagnostic(corps, ua, maintenant = Date.now()) {
  if (!corps || typeof corps !== "object") return null;
  const code = String(corps.code ?? "").toUpperCase();
  if (!/^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(code)) return null;
  const type = String(corps.type ?? "");
  if (!TYPES.has(type)) return null;
  let fichier = texteCourt(corps.fichier, 160);
  // Chemin seulement : jamais de requête (jeton) ni d’ancre.
  fichier = fichier.split(/[?#]/)[0];
  if (fichier && !fichier.startsWith("/") && !fichier.startsWith("externe:")) fichier = "";
  const espace = ESPACES.has(corps.espace) ? corps.espace : "";
  return {
    id: crypto.randomUUID(),
    cree_le: maintenant,
    code,
    type,
    fichier,
    message: texteCourt(corps.message, 200),
    navigateur: navigateurReduit(ua),
    espace,
  };
}

function memoire(env) {
  const etat = etatLocal(env);
  if (!Array.isArray(etat.diagnostics)) etat.diagnostics = [];
  return etat.diagnostics;
}

export async function enregistrerDiagnostic(env, entree) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") {
    const db = env.UNIRA_DB;
    await db.prepare(
      "INSERT INTO diagnostics (id, cree_le, code, type, fichier, message, navigateur, espace) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(entree.id, entree.cree_le, entree.code, entree.type, entree.fichier || null, entree.message || null, entree.navigateur, entree.espace || null).run();
    await db.prepare("DELETE FROM diagnostics WHERE cree_le < ?").bind(entree.cree_le - RETENTION_DIAGNOSTIC_MS).run();
    return true;
  }
  const liste = memoire(env);
  liste.unshift(entree);
  const seuil = entree.cree_le - RETENTION_DIAGNOSTIC_MS;
  for (let i = liste.length - 1; i >= 0; i -= 1) if (liste[i].cree_le < seuil) liste.splice(i, 1);
  return true;
}

export async function lireDiagnostics(env, limite = 100, maintenant = Date.now()) {
  const seuil = maintenant - RETENTION_DIAGNOSTIC_MS;
  try {
    const mode = await modeStockageAdmin(env);
    if (mode === "d1") {
      const r = await env.UNIRA_DB.prepare(
        "SELECT cree_le, code, type, fichier, message, navigateur, espace FROM diagnostics WHERE cree_le >= ? ORDER BY cree_le DESC LIMIT ?",
      ).bind(seuil, limite).all();
      return r?.results ?? [];
    }
    return memoire(env).filter((d) => d.cree_le >= seuil).slice(0, limite);
  } catch {
    return [];
  }
}
