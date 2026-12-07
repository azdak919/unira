/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lien entre un compte intervenant (ou organisme) et le dossier d’un usager.
   Vérifié côté serveur avant d’émettre un code de réinitialisation. */

import { etatLocal } from "./etat.js";
import { baseReliee } from "./stockage.js";

export const REQUETE_LIENS_DOSSIER = `CREATE TABLE IF NOT EXISTS liens_dossier (
  intervenant_id TEXT NOT NULL,
  usager_id TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (intervenant_id, usager_id)
)`;

const PREPARES = new WeakSet();

async function assurer(db) {
  if (PREPARES.has(db)) return;
  await db.prepare(REQUETE_LIENS_DOSSIER).run();
  PREPARES.add(db);
}

function cle(intervenantId, usagerId) {
  return `${intervenantId}\t${usagerId}`;
}

export async function accorderLienDossier(env, intervenantId, usagerId, maintenant = Date.now()) {
  if (!intervenantId || !usagerId) return false;
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    await db.prepare("INSERT OR IGNORE INTO liens_dossier (intervenant_id, usager_id, cree_le) VALUES (?, ?, ?)")
      .bind(String(intervenantId), String(usagerId), maintenant).run();
    return true;
  }
  etatLocal(env).liensDossier.set(cle(intervenantId, usagerId), {
    intervenant_id: String(intervenantId),
    usager_id: String(usagerId),
    cree_le: maintenant,
  });
  return true;
}

export async function retirerLienDossier(env, intervenantId, usagerId) {
  if (!intervenantId || !usagerId) return false;
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    await db.prepare("DELETE FROM liens_dossier WHERE intervenant_id = ? AND usager_id = ?")
      .bind(String(intervenantId), String(usagerId)).run();
    return true;
  }
  return etatLocal(env).liensDossier.delete(cle(intervenantId, usagerId));
}

export async function aLienDossier(env, intervenantId, usagerId) {
  if (!intervenantId || !usagerId) return false;
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    const ligne = await db.prepare("SELECT 1 AS ok FROM liens_dossier WHERE intervenant_id = ? AND usager_id = ?")
      .bind(String(intervenantId), String(usagerId)).first();
    return Boolean(ligne);
  }
  return etatLocal(env).liensDossier.has(cle(intervenantId, usagerId));
}

export async function idsUsagersLies(env, intervenantId) {
  if (!intervenantId) return [];
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    const { results = [] } = await db.prepare("SELECT usager_id FROM liens_dossier WHERE intervenant_id = ?")
      .bind(String(intervenantId)).all();
    return results.map((ligne) => ligne.usager_id);
  }
  const ids = [];
  for (const lien of etatLocal(env).liensDossier.values()) {
    if (lien.intervenant_id === String(intervenantId)) ids.push(lien.usager_id);
  }
  return ids;
}
