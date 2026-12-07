/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal d’activité. Jamais de mot de passe, ni de jeton brut. */

import { etatLocal } from "./etat.js";
import { modeStockageAdmin } from "./migration-admin.js";

export const LIMITE_JOURNAL = 300;
export const AFFICHAGE_JOURNAL = 80;

const CATEGORIES = new Set(["compte", "connexion", "lien", "reglages", "signalement"]);
const EVENEMENTS = new Set([
  "demande_compte",
  "connexion_reussie",
  "connexion_echouee",
  "lien_cree",
  "lien_revoque",
  "approbation",
  "refus",
  "revocation",
  "reactivation",
  "changement_role",
  "reglages_modifies",
  "reglages_cycle_modifies",
  "reglages_reinitialises",
  "signalement_retire",
  "signalement_traite",
  "signalement_rouvert",
  "liens_purges",
  "role_admin_accorde",
  "role_admin_retire",
  "acces_reinitialise",
  "compte_supprime",
  "demande_aide_acces",
  "rappel_inactivite",
  "desactivation_inactivite",
  "code_comptoir",
  "compte_modifie",
  "demande_billet_support",
]);

export function assainirTexte(valeur, max) {
  const texte = String(valeur ?? "").replace(/[\u0000-\u001f]/g, "").trim();
  return [...texte].slice(0, max).join("");
}

export function masquerSecrets(texte, env) {
  let propre = String(texte ?? "");
  const secrets = [env?.DEMO_PASS, env?.ADMIN_PASS, env?.SESSION_SECRET, env?.PASSWORD_PEPPER, env?.ALTCHA_SECRET]
    .map((valeur) => String(valeur ?? "").trim())
    .filter((valeur) => valeur.length >= 6);
  for (const secret of secrets) {
    if (propre.includes(secret)) propre = propre.split(secret).join("(masqué)");
  }
  return propre.replace(/jeton=[A-Za-z0-9\-._~%]+/gi, "jeton=(omis)");
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    id: String(ligne.id),
    cree_le: Number(ligne.cree_le),
    categorie: String(ligne.categorie),
    evenement: String(ligne.evenement),
    sujet: ligne.sujet == null ? "" : String(ligne.sujet),
    detail: ligne.detail == null ? "" : String(ligne.detail),
    auteur: ligne.auteur == null ? "" : String(ligne.auteur),
  };
}

function purger(liste) {
  liste.sort((a, b) => b.cree_le - a.cree_le || String(b.id).localeCompare(String(a.id)));
  if (liste.length > LIMITE_JOURNAL) liste.length = LIMITE_JOURNAL;
}

// Compte supprimé : ses lignes du journal d’activité perdent le courriel, le nom et le détail.
export const SUJET_EFFACE = "(compte supprimé)";

function mentionne(entree, valeurs) {
  const sujet = String(entree.sujet ?? "").toLowerCase();
  const detail = String(entree.detail ?? "").toLowerCase();
  return valeurs.some((v) => sujet === v || (v.length >= 4 && (sujet.includes(v) || detail.includes(v))));
}

function anonymiser(entree) {
  entree.sujet = SUJET_EFFACE;
  entree.detail = "";
}

function journalMemoire(liste) {
  return {
    async ajouter(entree) {
      liste.push({ ...entree });
      purger(liste);
    },
    async effacerMentions(valeurs) {
      let n = 0;
      for (const entree of liste) {
        if (mentionne(entree, valeurs)) { anonymiser(entree); n += 1; }
      }
      return n;
    },
    async lister(categorie) {
      const trie = [...liste].sort((a, b) => b.cree_le - a.cree_le);
      const filtre = categorie ? trie.filter((entree) => entree.categorie === categorie) : trie;
      return filtre.slice(0, AFFICHAGE_JOURNAL).map(normaliser);
    },
  };
}

function journalD1(db) {
  return {
    async ajouter(entree) {
      await db.prepare(
        "INSERT INTO journal_activite (id, cree_le, categorie, evenement, sujet, detail, auteur) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).bind(entree.id, entree.cree_le, entree.categorie, entree.evenement, entree.sujet || null, entree.detail || null, entree.auteur || null).run();
      await db.prepare(
        `DELETE FROM journal_activite WHERE cree_le < (
          SELECT cree_le FROM journal_activite ORDER BY cree_le DESC LIMIT 1 OFFSET ?
        )`,
      ).bind(LIMITE_JOURNAL - 1).run();
    },
    async effacerMentions(valeurs) {
      const resultat = await db.prepare("SELECT id, sujet, detail FROM journal_activite").all();
      let n = 0;
      for (const ligne of resultat?.results ?? []) {
        if (!mentionne(ligne, valeurs)) continue;
        await db.prepare("UPDATE journal_activite SET sujet = ?, detail = NULL WHERE id = ?").bind(SUJET_EFFACE, ligne.id).run();
        n += 1;
      }
      return n;
    },
    async lister(categorie) {
      const requete = categorie
        ? db.prepare("SELECT id, cree_le, categorie, evenement, sujet, detail, auteur FROM journal_activite WHERE categorie = ? ORDER BY cree_le DESC LIMIT ?").bind(categorie, AFFICHAGE_JOURNAL)
        : db.prepare("SELECT id, cree_le, categorie, evenement, sujet, detail, auteur FROM journal_activite ORDER BY cree_le DESC LIMIT ?").bind(AFFICHAGE_JOURNAL);
      const resultat = await requete.all();
      return (resultat?.results ?? []).map(normaliser);
    },
  };
}

async function stockJournal(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return journalD1(env.UNIRA_DB);
  return journalMemoire(etatLocal(env).journal);
}

export function sujetIdentifiable(env, identifiant) {
  const brut = String(identifiant ?? "").trim();
  if (!brut) return "(vide)";
  const masque = masquerSecrets(brut, env);
  if (masque !== brut || masque.includes("(masqué)")) return "(masqué)";
  return assainirTexte(masque, 120) || "(vide)";
}

export async function noterJournal(env, entree) {
  try {
    if (!CATEGORIES.has(entree?.categorie) || !EVENEMENTS.has(entree?.evenement)) return;
    const propre = {
      id: crypto.randomUUID(),
      cree_le: Number.isFinite(entree.cree_le) ? entree.cree_le : Date.now(),
      categorie: entree.categorie,
      evenement: entree.evenement,
      sujet: masquerSecrets(assainirTexte(entree.sujet, 120), env),
      detail: masquerSecrets(assainirTexte(entree.detail, 200), env),
      auteur: masquerSecrets(assainirTexte(entree.auteur, 120), env),
    };
    await (await stockJournal(env)).ajouter(propre);
  } catch {
    // Le journal ne doit jamais empêcher la connexion, la demande ou l’action.
  }
}

/** Efface du journal d’activité toute mention des valeurs données (courriel, nom). Retourne le nombre de lignes touchées. */
export async function effacerMentionsJournal(env, valeurs) {
  const propres = [...new Set(valeurs.map((v) => String(v ?? "").trim().toLowerCase()).filter((v) => v.length >= 3))];
  if (!propres.length) return 0;
  try {
    return await (await stockJournal(env)).effacerMentions(propres);
  } catch {
    return 0;
  }
}

export async function lireJournal(env, categorie) {
  const demandee = CATEGORIES.has(categorie) ? categorie : "";
  try {
    return await (await stockJournal(env)).lister(demandee);
  } catch {
    return [];
  }
}
