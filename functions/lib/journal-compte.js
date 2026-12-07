/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal d’activité du compte, visible par l’usager (Gérer votre compte > Sécurité).
   En ajout seulement, chaîné par empreinte SHA-256. Aucune fonction ne modifie ni ne supprime
   une entrée. Jamais de mot de passe, de code ni de secret : seulement l’événement. */

import { sha256Hex } from "./codec.js";
import { etatLocal } from "./etat.js";
import { baseReliee, REQUETE_JOURNAL_COMPTE } from "./stockage.js";

export const EVENEMENTS_COMPTE = {
  connexion: "Connexion",
  connexion_refusee: "Connexion refusée",
  code_refuse: "Code de vérification refusé",
  courriel_modifie: "Courriel modifié",
  courriel_lien_envoye: "Lien de confirmation envoyé",
  courriel_confirme: "Courriel confirmé",
  courriel_changement_demande: "Changement de courriel demandé",
  courriel_changement_annule: "Changement de courriel annulé",
  mot_de_passe_modifie: "Mot de passe modifié",
  double_facteur_activee: "Double authentification activée",
  double_facteur_desactivee: "Double authentification désactivée",
  code_secours_utilise: "Code de secours utilisé",
  codes_secours_renouveles: "Codes de secours renouvelés",
  role_admin_accorde: "Rôle d’administrateur accordé",
  role_admin_retire: "Rôle d’administrateur retiré",
  rappel_inactivite: "Rappel avant désactivation",
  desactivation_inactivite: "Désactivé faute d’utilisation",
  code_comptoir: "Code de réinitialisation remis",
};

const GENESE = "0".repeat(64);
const AFFICHAGE = 60;
const PREPARES = new WeakSet();

function propre(valeur, max) {
  return [...String(valeur ?? "").replace(/[\u0000-\u001f]/g, "").trim()].slice(0, max).join("");
}

async function assurer(db) {
  if (PREPARES.has(db)) return;
  await db.prepare(REQUETE_JOURNAL_COMPTE).run();
  PREPARES.add(db);
}

export async function noterCompte(env, compteId, evenement, detail = "", maintenant = Date.now()) {
  if (!compteId || !EVENEMENTS_COMPTE[evenement]) return;
  const entree = {
    id: crypto.randomUUID(),
    compte_id: String(compteId),
    cree_le: maintenant,
    evenement,
    detail: propre(detail, 160),
  };
  try {
    if (baseReliee(env)) {
      const db = env.UNIRA_DB;
      await assurer(db);
      const dernier = await db.prepare("SELECT empreinte FROM journal_compte WHERE compte_id = ? ORDER BY cree_le DESC, id DESC LIMIT 1")
        .bind(entree.compte_id).first();
      const precedent = dernier?.empreinte || GENESE;
      const empreinte = await sha256Hex(JSON.stringify([precedent, entree.id, entree.cree_le, entree.evenement, entree.detail]));
      await db.prepare("INSERT INTO journal_compte (id, compte_id, cree_le, evenement, detail, precedent, empreinte) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(entree.id, entree.compte_id, entree.cree_le, entree.evenement, entree.detail, precedent, empreinte).run();
      return;
    }
    const map = etatLocal(env).journalComptes;
    const liste = map.get(entree.compte_id) || [];
    const precedent = liste.length ? liste[liste.length - 1].empreinte : GENESE;
    entree.precedent = precedent;
    entree.empreinte = await sha256Hex(JSON.stringify([precedent, entree.id, entree.cree_le, entree.evenement, entree.detail]));
    liste.push(entree);
    map.set(entree.compte_id, liste);
  } catch {
    // Le journal ne bloque jamais l’action de la personne.
  }
}

export async function lireCompte(env, compteId, limite = AFFICHAGE) {
  try {
    if (baseReliee(env)) {
      const db = env.UNIRA_DB;
      await assurer(db);
      const r = await db.prepare("SELECT id, cree_le, evenement, detail FROM journal_compte WHERE compte_id = ? ORDER BY cree_le DESC, id DESC LIMIT ?")
        .bind(String(compteId), limite).all();
      return (r?.results ?? []).map((l) => ({ id: String(l.id), cree_le: Number(l.cree_le), evenement: String(l.evenement), detail: String(l.detail ?? "") }));
    }
    const liste = etatLocal(env).journalComptes.get(String(compteId)) || [];
    return liste.slice(-limite).reverse().map(({ id, cree_le, evenement, detail }) => ({ id, cree_le, evenement, detail }));
  } catch {
    return [];
  }
}
