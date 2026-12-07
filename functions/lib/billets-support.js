/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Billets de support ouverts sans session (dernier recours pour retrouver l’accès).
   La réponse publique est identique, que le compte existe ou non. Minimisation : nom,
   date de naissance, moyen de contact facultatif, message. Pas de code ni de secret. */

import { etatLocal } from "./etat.js";
import { noterJournal } from "./journal.js";
import { aLienDossier } from "./liens-dossier.js";
import { baseReliee, creerStockage } from "./stockage.js";

export const REQUETE_BILLETS_SUPPORT = `CREATE TABLE IF NOT EXISTS billets_support (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  nom TEXT NOT NULL,
  naissance TEXT NOT NULL,
  joindre TEXT,
  message TEXT NOT NULL,
  compte_id TEXT
)`;
export const INDEX_BILLETS_SUPPORT = "CREATE INDEX IF NOT EXISTS idx_billets_support ON billets_support (cree_le)";

const PREPARES = new WeakSet();

function propre(valeur, max) {
  return [...String(valeur ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").normalize("NFC").trim().replace(/\s+/g, " ")].slice(0, max).join("");
}

function nomNorme(valeur) {
  return propre(valeur, 120).toLocaleLowerCase("fr");
}

async function assurer(db) {
  if (PREPARES.has(db)) return;
  await db.prepare(REQUETE_BILLETS_SUPPORT).run();
  try {
    await db.prepare(INDEX_BILLETS_SUPPORT).run();
  } catch {
    // L’index accélère la lecture ; son absence ne bloque rien.
  }
  PREPARES.add(db);
}

async function rattacherSiUnique(env, nom, naissance) {
  const compose = nomNorme(nom);
  const date = String(naissance || "");
  if (!compose || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  try {
    const candidats = (await creerStockage(env).lister()).filter((compte) => (
      compte.statut === "approuve"
      && compte.role === "membre"
      && compte.date_naissance === date
      && nomNorme(compte.nom || `${compte.prenom || ""} ${compte.nom_famille || ""}`) === compose
    ));
    return candidats.length === 1 ? candidats[0].id : null;
  } catch {
    return null;
  }
}


/** Date de calendrier (pas de seuil d’âge) : { iso, erreur }. */
export function lireDateCalendrier({ jour, mois, annee }, aujourdhui = "") {
  const [j, m, a] = [jour, mois, annee].map((valeur) => String(valeur ?? "").trim());
  if (!j || !m || !a) return { iso: "", erreur: "champs" };
  if (!/^\d{1,2}$/.test(j) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) return { iso: "", erreur: "champs" };
  const [nj, nm, na] = [Number(j), Number(m), Number(a)];
  const date = new Date(Date.UTC(na, nm - 1, nj));
  if (nm < 1 || nm > 12 || date.getUTCFullYear() !== na || date.getUTCMonth() !== nm - 1 || date.getUTCDate() !== nj) {
    return { iso: "", erreur: "champs" };
  }
  const iso = `${String(na).padStart(4, "0")}-${String(nm).padStart(2, "0")}-${String(nj).padStart(2, "0")}`;
  if (aujourdhui && iso > aujourdhui) return { iso: "", erreur: "champs" };
  return { iso, erreur: "" };
}

export async function deposerBilletSupport(env, champs, maintenant = Date.now()) {
  const nom = propre(champs.nom, 101);
  const naissance = String(champs.naissance ?? "").trim();
  const joindre = propre(champs.joindre, 120);
  const message = propre(champs.message, 1000);
  if (nom.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(naissance) || message.length < 3) {
    return { ok: false, erreur: "champs" };
  }
  const compteId = await rattacherSiUnique(env, nom, naissance);
  const entree = {
    id: crypto.randomUUID(),
    cree_le: maintenant,
    nom,
    naissance,
    joindre,
    message,
    compte_id: compteId || null,
  };
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    await db.prepare("INSERT INTO billets_support (id, cree_le, nom, naissance, joindre, message, compte_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(entree.id, entree.cree_le, entree.nom, entree.naissance, entree.joindre || null, entree.message, entree.compte_id).run();
  } else {
    etatLocal(env).billetsSupport.push(entree);
  }
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "demande_billet_support",
    sujet: nom,
    detail: "Billet de support ouvert",
    cree_le: maintenant,
  });
  return { ok: true, id: entree.id };
}

export async function listerBilletsSupport(env) {
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    const { results = [] } = await db.prepare("SELECT id, cree_le, nom, naissance, joindre, message, compte_id FROM billets_support ORDER BY cree_le DESC").all();
    return results;
  }
  return [...etatLocal(env).billetsSupport].sort((a, b) => b.cree_le - a.cree_le);
}

/** Pour l’intervenant : seulement les billets rattachés à un dossier auquel il a accès. */
export async function listerBilletsPourIntervenant(env, intervenantId) {
  const tous = await listerBilletsSupport(env);
  const visibles = [];
  for (const billet of tous) {
    if (!billet.compte_id) continue;
    if (await aLienDossier(env, intervenantId, billet.compte_id)) visibles.push(billet);
  }
  return visibles;
}
