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
import {
  decrireReglagesCycle,
  enregistrerReglagesCycle,
  saisieReglagesCycle,
} from "./reglages-cycle.js";
import { libelleRole, roleAutorise } from "./roles.js";
import { lireSignalements, retirerSignalement } from "./signalements.js";
import { noterAudit } from "./audit.js";
import { creerStockage } from "./stockage.js";
import { confirmationRequise, courrielConfirme, emettreCodeComptoir, emettreLien } from "./confirmation-courriel.js";
import { courrielValide, envoyerCourriel, fournisseurCourriel, messageApprobation } from "./courriel.js";
import { noterCompte } from "./journal-compte.js";
import { supprimerCompte } from "./cycle-comptes.js";

function identifiantCompte(valeur) {
  const id = String(valeur ?? "");
  return /^[A-Za-z0-9-]{8,80}$/.test(id) ? id : "";
}

async function actionCompte(env, action, formulaire, deps = {}) {
  const auteur = deps.auteur || "";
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
      await noterJournal(env, { auteur, categorie: "compte", evenement: "approbation", sujet, detail: nom });
      // La personne apprend qu’elle peut se connecter (si son identifiant est un courriel).
      if (courrielValide(compte.identifiant) && fournisseurCourriel(env) && deps.origine) {
        try {
          await envoyerCourriel(env, deps.effectuer || globalThis.fetch, [compte.identifiant], messageApprobation({ lien: `${deps.origine}/connexion` }));
        } catch { /* l’approbation reste faite */ }
      }
      return {};
    }
    if (action === "refuser" && compte.statut === "en_attente") {
      await stockage.decider(id, "refuse", maintenant);
      await noterJournal(env, { auteur, categorie: "compte", evenement: "refus", sujet, detail: nom });
      return {};
    }
    if (action === "revoquer" && compte.statut === "approuve") {
      await stockage.decider(id, "revoque", maintenant);
      await noterJournal(env, { auteur, categorie: "compte", evenement: "revocation", sujet, detail: nom });
      return {};
    }
    if ((action === "reactiver" || action === "reapprouver") && (compte.statut === "refuse" || compte.statut === "revoque")) {
      await stockage.decider(id, "approuve", maintenant);
      await noterJournal(env, { auteur, categorie: "compte", evenement: "reactivation", sujet, detail: nom });
      return {};
    }
    if (action === "donner_admin" && compte.statut === "approuve" && !compte.admin) {
      // L’administrateur se connecte par courriel confirmé et double authentification.
      if (!courrielValide(compte.identifiant) || !courrielConfirme(compte)) return { erreur: "admin_courriel" };
      await stockage.fixerAdmin(id, true);
      await noterJournal(env, { auteur, categorie: "compte", evenement: "role_admin_accorde", sujet, detail: nom });
      await noterCompte(env, id, "role_admin_accorde", auteur ? `Par ${auteur}` : "", maintenant);
      return {};
    }
    if (action === "retirer_admin" && compte.admin) {
      const autres = (await stockage.lister()).filter((autre) => autre.id !== id && autre.admin && autre.statut === "approuve");
      if (!autres.length) return { erreur: "dernier_admin" };
      await stockage.fixerAdmin(id, false);
      await noterJournal(env, { auteur, categorie: "compte", evenement: "role_admin_retire", sujet, detail: nom });
      await noterCompte(env, id, "role_admin_retire", auteur ? `Par ${auteur}` : "", maintenant);
      return {};
    }
    if ((action === "reinitialiser_acces" || action === "reinitialiser_comptoir") && compte.statut === "approuve") {
      // Sans courriel, ou au choix de l’administration : un code court remis en personne.
      if (action === "reinitialiser_comptoir" || !courrielValide(compte.identifiant)) {
        await stockage.desactiverTotp(id);
        const code = await emettreCodeComptoir(env, compte, maintenant);
        const fixe = await stockage.parId(id);
        await stockage.changerMotDePasse(id, { sel: fixe.sel, iterations: fixe.iterations, passe_hmac: `reinitialise:${crypto.randomUUID()}` });
        await noterCompte(env, id, "code_comptoir", auteur ? `Par ${auteur}` : "", maintenant);
        await noterJournal(env, { auteur, categorie: "compte", evenement: "acces_reinitialise", sujet, detail: "Code de réinitialisation remis en personne" });
        return { reinitialise: "comptoir", codeComptoir: code };
      }
      // Double authentification remise à zéro et sessions fermées ; le lien choisit le mot de passe.
      await stockage.desactiverTotp(id);
      const fixe = await stockage.parId(id);
      const resultat = await emettreLien(env, {
        compte: fixe,
        genre: "reinitialisation",
        origine: deps.origine,
        effectuer: deps.effectuer,
        maintenant,
        limiter: false,
      });
      // Un faux mot de passe ferme aussi les sessions ouvertes, jusqu’à l’usage du lien.
      await stockage.changerMotDePasse(id, { sel: fixe.sel, iterations: fixe.iterations, passe_hmac: `reinitialise:${crypto.randomUUID()}` });
      await noterCompte(env, id, "double_facteur_desactivee", "Réinitialisation par l’administration", maintenant);
      await noterJournal(env, {
        auteur,
        categorie: "compte",
        evenement: "acces_reinitialise",
        sujet,
        detail: resultat.ok && resultat.mode === "courriel" ? "Lien envoyé par courriel" : "Lien gardé dans la fiche (envoi impossible)",
      });
      return { reinitialise: resultat.ok && resultat.mode === "courriel" ? "courriel" : "fiche" };
    }
    if (action === "supprimer_compte" && (compte.statut === "refuse" || compte.statut === "revoque")) {
      if (compte.admin) return { erreur: "admin_suppression" };
      await supprimerCompte(env, compte, { auteur });
      return { supprime: true };
    }
    if (action === "role" && compte.statut === "approuve") {
      const role = String(formulaire.get("role") ?? "");
      if (!roleAutorise(role, compte.role)) return { erreur: "role" };
      if (role === compte.role) return {};
      await stockage.changerRole(id, role, maintenant);
      await noterJournal(env, {
        auteur,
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
  const auteur = deps.auteur || "";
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
    auteur,
    categorie: "lien",
    evenement: "lien_cree",
    sujet: libelle.libelle || "Sans libellé",
    detail: duree,
  });
  const url = `${deps.origine}/connexion?jeton=${encodeURIComponent(signe.jeton)}`;
  return {
    onglet: "liens",
    lienCree: { id, url, libelle: libelle.libelle, expiration: signe.expiration },
  };
}

async function actionRevoquerLien(env, formulaire, auteur = "") {
  const id = identifiantCompte(formulaire.get("id"));
  if (!id) return { onglet: "liens", erreur: "introuvable" };
  try {
    const acces = await stockLiens(env);
    const lien = await acces.stock.parId(id);
    if (!lien || lien.revoque_le) return { onglet: "liens" };
    await acces.stock.revoquer(id, Date.now());
    await noterJournal(env, {
      auteur,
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


async function actionReglagesCycle(env, formulaire, auteur = "") {
  const { organisme, reglages } = saisieReglagesCycle(formulaire);
  if (!organisme) return { onglet: "reglages", erreur: "organisme" };
  try {
    const resultat = await enregistrerReglagesCycle(env, organisme, reglages);
    if (!resultat.ok) return { onglet: "reglages", erreur: resultat.erreur || "indisponible" };
    await noterJournal(env, {
      auteur,
      categorie: "reglages",
      evenement: "reglages_cycle_modifies",
      sujet: resultat.organisme,
      detail: decrireReglagesCycle(resultat.reglages),
    });
    return { onglet: "reglages", organisme: resultat.organisme };
  } catch {
    return { onglet: "reglages", erreur: "indisponible" };
  }
}

async function actionReglages(env, formulaire, auteur = "") {
  try {
    const avant = await lireReglages(env);
    const apres = normaliserSaisie(formulaire);
    const phrases = decrireChangements(avant, apres);
    if (phrases.length) {
      await enregistrerReglages(env, apres);
      await noterJournal(env, {
        auteur,
        categorie: "reglages",
        evenement: "reglages_modifies",
        sujet: "Démonstration",
        detail: phrases.join(", "),
      });
    }
  } catch {
    return { onglet: "reglages", erreur: "indisponible" };
  }
  if (String(formulaire.get("organisme") ?? "").trim()) {
    const cycle = await actionReglagesCycle(env, formulaire, auteur);
    if (cycle.erreur) return cycle;
    return { onglet: "reglages", organisme: cycle.organisme || formulaire.get("organisme") };
  }
  return { onglet: "reglages" };
}

function libelleSignalement(entree) {
  return entree.types || entree.precision || entree.famille || "Signalement";
}

async function actionSupprimerSignalement(env, formulaire, auteur = "") {
  const resultat = await retirerSignalement(env, formulaire.get("id"));
  if (!resultat.ok) return { onglet: "signalements", erreur: resultat.erreur };
  const entree = resultat.entree;
  const detail = [entree.ecran, entree.description || entree.precision].filter(Boolean).join(" · ");
  await noterJournal(env, {
    auteur,
    categorie: "signalement",
    evenement: "signalement_retire",
    sujet: libelleSignalement(entree),
    detail,
  });
  return { onglet: "signalements" };
}

async function actionReinitialiser(env, auteur = "") {
  try {
    await reinitialiserReglages(env);
    await noterJournal(env, {
      auteur,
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

/* Ce que l’audit retient d’un compte : jamais de mot de passe, de secret ni de code. */
export function instantaneCompte(compte) {
  if (!compte) return null;
  return {
    nom: compte.nom,
    identifiant: compte.identifiant,
    role: libelleRole(compte.role),
    statut: LIBELLES_STATUT[compte.statut] || compte.statut,
    admin: Boolean(compte.admin),
    double_authentification: Boolean(compte.totp_actif),
    courriel_confirme: Boolean(compte.courriel_confirme_le),
  };
}

const LIBELLES_STATUT = { en_attente: "En attente", approuve: "Approuvé", refuse: "Refusé", revoque: "Révoqué" };
const ACTIONS_COMPTE = ["approuver", "refuser", "revoquer", "reapprouver", "reactiver", "role", "donner_admin", "retirer_admin", "reinitialiser_acces", "reinitialiser_comptoir", "supprimer_compte"];

function instantaneReglages(reglages) {
  return Object.fromEntries(Object.entries(reglages || {}).map(([cle, valeur]) => [cle, valeur === "1" ? true : valeur === "0" ? false : valeur]));
}

/* Chaque action réussie laisse une ligne d’audit : qui, quoi, quand, avant et après. */
export async function appliquerActionAdmin(env, formulaire, deps) {
  const action = String(formulaire.get("action") ?? "");
  const auteur = deps?.auteur || "";
  const id = String(formulaire.get("id") ?? "");
  let avant = null;
  let libelle = "";
  try {
    if (ACTIONS_COMPTE.includes(action) && identifiantCompte(id)) {
      const compte = await creerStockage(env).parId(id);
      avant = instantaneCompte(compte);
      libelle = compte ? (action === "supprimer_compte" ? libelleRole(compte.role) : `${compte.nom} (${compte.identifiant})`) : "";
    } else if (action === "revoquer_lien" && identifiantCompte(id)) {
      const lien = await (await stockLiens(env)).stock.parId(id);
      if (lien) { avant = { etat: lien.revoque_le ? "Révoqué" : "Actif" }; libelle = lien.libelle || "Sans libellé"; }
    } else if (action === "enregistrer_reglages" || action === "reinitialiser_reglages") {
      avant = instantaneReglages(await lireReglages(env));
      libelle = "Démonstration";
    } else if (action === "supprimer_signalement") {
      const entree = (await lireSignalements(env)).find((e) => e.id === id);
      if (entree) { avant = { description: libelleSignalement(entree) }; libelle = entree.ecran || "Signalement"; }
    }
  } catch { /* l’audit suit l’action ; il ne la bloque pas */ }
  const resultat = await executerAction(env, action, formulaire, deps, auteur);
  if (resultat.erreur) return resultat;
  try {
    let apres = null;
    let entite = "compte";
    let entiteId = id;
    if (ACTIONS_COMPTE.includes(action)) {
      apres = action === "supprimer_compte" ? null : instantaneCompte(await creerStockage(env).parId(id));
      // Suppression : ni nom ni courriel dans l’audit, seulement le rôle.
      if (action === "supprimer_compte") avant = avant ? { role: avant.role, statut: avant.statut } : null;
    } else if (action === "creer_lien" && resultat.lienCree) {
      entite = "lien";
      entiteId = resultat.lienCree.id || "";
      libelle = resultat.lienCree.libelle || "Sans libellé";
      apres = { libelle, expiration: new Date(resultat.lienCree.expiration).toISOString().slice(0, 16).replace("T", " ") + " UTC", etat: "Actif" };
    } else if (action === "revoquer_lien") {
      entite = "lien";
      apres = avant ? { etat: "Révoqué" } : null;
    } else if (action === "enregistrer_reglages" || action === "reinitialiser_reglages") {
      entite = "reglages";
      entiteId = "";
      apres = instantaneReglages(await lireReglages(env));
    } else if (action === "supprimer_signalement") {
      entite = "signalement";
    } else {
      return resultat;
    }
    await noterAudit(env, { auteur: auteur || "Inconnu", action, entite, entiteId, libelle, avant, apres });
  } catch { /* idem */ }
  return resultat;
}

async function executerAction(env, action, formulaire, deps, auteur) {
  if (ACTIONS_COMPTE.includes(action)) {
    const resultat = await actionCompte(env, action, formulaire, deps);
    return { onglet: "comptes", ...resultat };
  }
  if (action === "creer_lien") return actionCreerLien(env, formulaire, deps);
  if (action === "revoquer_lien") return actionRevoquerLien(env, formulaire, auteur);
  if (action === "enregistrer_reglages") return actionReglages(env, formulaire, auteur);
  if (action === "enregistrer_cycle") return actionReglagesCycle(env, formulaire, auteur);
  if (action === "reinitialiser_reglages") return actionReinitialiser(env, auteur);
  if (action === "supprimer_signalement") return actionSupprimerSignalement(env, formulaire, auteur);
  return { onglet: "comptes" };
}
