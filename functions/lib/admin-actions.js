/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Actions de l’espace d’administration. Le jeton signé n’est pas journalisé. */

import { noterJournal } from "./journal.js";
import { dureeAutorisee, libelleRecevable, stockLiens } from "./liens.js";
import {
  decrireChangements,
  enregistrerReglages,
  lireReglages,
  normaliserSaisie,
  reinitialiserReglages,
} from "./reglages.js";
import { libelleRole, roleAutorise } from "./roles.js";
import { retirerSignalement } from "./signalements.js";
import { creerStockage } from "./stockage.js";
import { confirmationRequise, courrielConfirme } from "./confirmation-courriel.js";

function identifiantCompte(valeur) {
  const id = String(valeur ?? "");
  return /^[A-Za-z0-9-]{8,80}$/.test(id) ? id : "";
}

async function actionCompte(env, action, formulaire) {
  const id = identifiantCompte(formulaire.get("id"));
  if (!id) return { erreur: "introuvable" };
  const stockage = creerStockage(env);
  let compte;
  try {
    compte = await stockage.parId(id);
  } catch {
    return { erreur: "indisponible" };
  }
  if (!compte) return { erreur: "introuvable" };
  const maintenant = Date.now();
  const sujet = compte.identifiant;
  const nom = compte.nom;
  try {
    // Tous sauf usager : pas d’approbation tant que le courriel n’est pas confirmé.
    if (action === "approuver" && compte.statut === "en_attente" && confirmationRequise(compte) && !courrielConfirme(compte)) {
      return { erreur: "courriel" };
    }
    if (action === "approuver" && compte.statut === "en_attente") {
      await stockage.decider(id, "approuve", maintenant);
      await noterJournal(env, { categorie: "compte", evenement: "approbation", sujet, detail: nom });
      return {};
    }
    if (action === "refuser" && compte.statut === "en_attente") {
      await stockage.decider(id, "refuse", maintenant);
      await noterJournal(env, { categorie: "compte", evenement: "refus", sujet, detail: nom });
      return {};
    }
    if (action === "revoquer" && compte.statut === "approuve") {
      await stockage.decider(id, "revoque", maintenant);
      await noterJournal(env, { categorie: "compte", evenement: "revocation", sujet, detail: nom });
      return {};
    }
    if ((action === "reactiver" || action === "reapprouver") && (compte.statut === "refuse" || compte.statut === "revoque")) {
      await stockage.decider(id, "approuve", maintenant);
      await noterJournal(env, { categorie: "compte", evenement: "reactivation", sujet, detail: nom });
      return {};
    }
    if (action === "role" && compte.statut === "approuve") {
      const role = String(formulaire.get("role") ?? "");
      if (!roleAutorise(role, compte.role)) return { erreur: "role" };
      if (role === compte.role) return {};
      await stockage.changerRole(id, role, maintenant);
      await noterJournal(env, {
        categorie: "compte",
        evenement: "changement_role",
        sujet,
        detail: `${libelleRole(compte.role)} → ${libelleRole(role)}`,
      });
      return {};
    }
  } catch {
    return { erreur: "indisponible" };
  }
  return {};
}

async function actionCreerLien(env, formulaire, deps) {
  const heures = dureeAutorisee(formulaire.get("duree"));
  if (!heures) return { onglet: "liens", erreur: "duree" };
  const libelle = libelleRecevable(formulaire.get("libelle"));
  if (!libelle.ok) return { onglet: "liens", erreur: "libelle" };
  const espace = formulaire.get("espace") === "intervenant" ? "intervenant" : "membre";
  const id = crypto.randomUUID();
  const maintenant = Date.now();
  let signe;
  try {
    signe = await deps.genererJeton(env, { heures, espace, maintenant, jti: id });
    const acces = await stockLiens(env);
    await acces.stock.inserer({
      id,
      libelle: libelle.libelle,
      cree_le: maintenant,
      expire_le: signe.expiration,
    });
  } catch {
    return { onglet: "liens", erreur: "indisponible" };
  }
  const duree = heures === 168 ? "7 jours" : `${heures} h`;
  await noterJournal(env, {
    categorie: "lien",
    evenement: "lien_cree",
    sujet: libelle.libelle || "Sans libellé",
    detail: duree,
  });
  const url = `${deps.origine}/connexion?jeton=${encodeURIComponent(signe.jeton)}`;
  return {
    onglet: "liens",
    lienCree: { url, libelle: libelle.libelle, expiration: signe.expiration },
  };
}

async function actionRevoquerLien(env, formulaire) {
  const id = identifiantCompte(formulaire.get("id"));
  if (!id) return { onglet: "liens", erreur: "introuvable" };
  try {
    const acces = await stockLiens(env);
    const lien = await acces.stock.parId(id);
    if (!lien || lien.revoque_le) return { onglet: "liens" };
    await acces.stock.revoquer(id, Date.now());
    await noterJournal(env, {
      categorie: "lien",
      evenement: "lien_revoque",
      sujet: lien.libelle || "Sans libellé",
      detail: "Lien révoqué",
    });
  } catch {
    return { onglet: "liens", erreur: "indisponible" };
  }
  return { onglet: "liens" };
}

async function actionReglages(env, formulaire) {
  try {
    const avant = await lireReglages(env);
    const apres = normaliserSaisie(formulaire);
    const phrases = decrireChangements(avant, apres);
    if (phrases.length) {
      await enregistrerReglages(env, apres);
      await noterJournal(env, {
        categorie: "reglages",
        evenement: "reglages_modifies",
        sujet: "Démonstration",
        detail: phrases.join(", "),
      });
    }
  } catch {
    return { onglet: "reglages", erreur: "indisponible" };
  }
  return { onglet: "reglages" };
}

function libelleSignalement(entree) {
  return entree.types || entree.precision || entree.famille || "Signalement";
}

async function actionSupprimerSignalement(env, formulaire) {
  const resultat = await retirerSignalement(env, formulaire.get("id"));
  if (!resultat.ok) return { onglet: "signalements", erreur: resultat.erreur };
  const entree = resultat.entree;
  const detail = [entree.ecran, entree.description || entree.precision].filter(Boolean).join(" · ");
  await noterJournal(env, {
    categorie: "signalement",
    evenement: "signalement_retire",
    sujet: libelleSignalement(entree),
    detail,
  });
  return { onglet: "signalements" };
}

async function actionReinitialiser(env) {
  try {
    await reinitialiserReglages(env);
    await noterJournal(env, {
      categorie: "reglages",
      evenement: "reglages_reinitialises",
      sujet: "Valeurs par défaut",
      detail: "Réglages rétablis",
    });
  } catch {
    return { onglet: "reglages", erreur: "indisponible" };
  }
  return { onglet: "reglages" };
}

export async function appliquerActionAdmin(env, formulaire, deps) {
  const action = String(formulaire.get("action") ?? "");
  if (["approuver", "refuser", "revoquer", "reapprouver", "reactiver", "role"].includes(action)) {
    const resultat = await actionCompte(env, action, formulaire);
    return { onglet: "comptes", ...resultat };
  }
  if (action === "creer_lien") return actionCreerLien(env, formulaire, deps);
  if (action === "revoquer_lien") return actionRevoquerLien(env, formulaire);
  if (action === "enregistrer_reglages") return actionReglages(env, formulaire);
  if (action === "reinitialiser_reglages") return actionReinitialiser(env);
  if (action === "supprimer_signalement") return actionSupprimerSignalement(env, formulaire);
  return { onglet: "comptes" };
}
