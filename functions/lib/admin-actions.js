/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Actions de l’espace d’administration. Le jeton signé n’est pas journalisé. */

import { noterJournal } from "./journal.js";
import { DELAI_PURGE_LIENS, dureeAutorisee, etatLien, libelleRecevable, stockLiens } from "./liens.js";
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
  lireReglagesCycle,
  saisieReglagesCycle,
} from "./reglages-cycle.js";
import { libelleRole, roleAutorise } from "./roles.js";
import { lireSignalement, lireSignalements, marquerSignalement, retirerSignalement } from "./signalements.js";
import { noterAudit } from "./audit.js";
import { creerStockage } from "./stockage.js";
import { confirmationRequise, courrielConfirme, demanderChangement, emettreCodeComptoir, emettreLien } from "./confirmation-courriel.js";
import { MESSAGES_MODIFICATION, validerModificationCompte } from "../../js/regles-compte-admin.js";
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


async function actionMarquerSignalement(env, formulaire, traite, auteur = "") {
  const entree = await lireSignalement(env, formulaire.get("id"));
  if (!entree) return { onglet: "signalements", erreur: "introuvable" };
  const resultat = await marquerSignalement(env, entree.id, traite);
  if (!resultat.ok) return { onglet: "signalements", erreur: resultat.erreur };
  await noterJournal(env, {
    auteur,
    categorie: "signalement",
    evenement: traite ? "signalement_traite" : "signalement_rouvert",
    sujet: libelleSignalement(entree),
    detail: entree.ecran || "",
  });
  return { onglet: "signalements" };
}

/* Efface les liens expirés ou révoqués depuis plus de 30 jours. */
async function actionPurgerLiens(env, auteur = "") {
  try {
    const n = await (await stockLiens(env)).stock.purger(Date.now() - DELAI_PURGE_LIENS);
    if (n) {
      await noterJournal(env, { auteur, categorie: "lien", evenement: "liens_purges", sujet: `${n} lien${n > 1 ? "s" : ""}`, detail: "Expirés ou révoqués depuis plus de 30 jours" });
    }
    return { onglet: "liens", purge: n };
  } catch {
    return { onglet: "liens", erreur: "indisponible" };
  }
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
    courriel_en_attente: compte.courriel_attente || "",
  };
}

/* Actions groupées : chaque compte passe par la même action, la même garde et le même audit. */
export const OPERATIONS_GROUPE = {
  approuver: "Approuver",
  refuser: "Refuser",
  revoquer: "Révoquer",
  reactiver: "Réactiver",
  supprimer_compte: "Supprimer définitivement",
};
// Lots sur les autres volets : opération → garde. Chaque élément repasse par appliquerActionAdmin.
const GROUPES = {
  comptes: { operations: OPERATIONS_GROUPE },
  liens: {
    operations: { revoquer_lien: "Révoquer" },
    lire: async (env, id) => (await stockLiens(env)).stock.parId(id),
    applicable: (operation, lien) => Boolean(lien) && etatLien(lien, Date.now()) === "actif",
    valide: (id) => identifiantCompte(id),
  },
  signalements: {
    operations: { traiter_signalement: "Marquer traité", rouvrir_signalement: "Remettre à traiter", supprimer_signalement: "Retirer définitivement" },
    lire: (env, id) => lireSignalement(env, id),
    applicable: (operation, e) => Boolean(e) && (operation === "supprimer_signalement" || (operation === "traiter_signalement") === !e.traite_le),
    valide: (id) => /^[0-9a-f-]{36}$/i.test(id),
  },
};
export const MAX_GROUPE = 100;

function applicable(operation, compte) {
  if (!compte) return false;
  if (operation === "approuver") return compte.statut === "en_attente" && (!confirmationRequise(compte) || courrielConfirme(compte));
  if (operation === "refuser") return compte.statut === "en_attente";
  // Un administrateur ne se révoque ni ne se supprime en lot : geste un par un, depuis sa fiche.
  if (operation === "revoquer") return compte.statut === "approuve" && !compte.admin;
  if (operation === "reactiver") return compte.statut === "refuse" || compte.statut === "revoque";
  if (operation === "supprimer_compte") return (compte.statut === "refuse" || compte.statut === "revoque") && !compte.admin;
  return false;
}

async function actionGroupe(env, formulaire, deps) {
  const cible = Object.hasOwn(GROUPES, String(formulaire.get("cible") ?? "")) ? String(formulaire.get("cible")) : "comptes";
  const groupe = GROUPES[cible];
  const operation = String(formulaire.get("operation") ?? "");
  if (!Object.hasOwn(groupe.operations, operation)) return { onglet: cible, erreur: "operation" };
  const valide = groupe.valide || identifiantCompte;
  const ids = [...new Set(formulaire.getAll("ids").map(String).filter((id) => valide(id)))];
  if (!ids.length) return { onglet: cible, erreur: "selection" };
  if (ids.length > MAX_GROUPE) return { onglet: cible, erreur: "selection_trop" };
  const bilan = { operation, faits: 0, ignores: 0, echecs: 0 };
  const stockage = creerStockage(env);
  const lire = groupe.lire || ((_env, id) => stockage.parId(id));
  const garde = groupe.applicable || applicable;
  for (const id of ids) {
    let element = null;
    try { element = await lire(env, id); } catch { bilan.echecs += 1; continue; }
    if (!garde(operation, element)) { bilan.ignores += 1; continue; }
    const un = new FormData();
    un.set("action", operation);
    un.set("id", id);
    const resultat = await appliquerActionAdmin(env, un, deps);
    if (resultat.erreur) bilan.echecs += 1;
    else bilan.faits += 1;
  }
  return { onglet: cible, groupe: bilan };
}

/* Modifier le nom et l’identifiant. Un courriel requis (tous sauf usager) passe par un lien de confirmation. */
async function actionModifierCompte(env, formulaire, deps) {
  const id = identifiantCompte(formulaire.get("id"));
  if (!id) return { onglet: "comptes", erreur: "introuvable" };
  const stockage = creerStockage(env);
  let compte;
  try { compte = await stockage.parId(id); } catch { return { onglet: "comptes", erreur: "indisponible", fiche: id }; }
  if (!compte) return { onglet: "comptes", erreur: "introuvable" };
  const courrielRequis = confirmationRequise(compte);
  const saisie = { prenom: formulaire.get("prenom"), nom_famille: formulaire.get("nom_famille"), identifiant: formulaire.get("identifiant") };
  const { valeurs, erreurs } = validerModificationCompte(saisie, { courrielRequis });
  const echec = (champs) => ({ onglet: "comptes", fiche: id, erreursChamps: champs, saisie: valeurs, statut: 400 });
  if (Object.keys(erreurs).length) return echec(erreurs);
  const changeIdentifiant = valeurs.identifiant !== compte.identifiant;
  if (changeIdentifiant) {
    const autre = await stockage.parIdentifiant(valeurs.identifiant);
    if (autre && autre.id !== id) return echec({ identifiant: MESSAGES_MODIFICATION.pris });
  }
  const changeNom = valeurs.prenom !== (compte.prenom || "") || valeurs.nom_famille !== (compte.nom_famille || "") || `${valeurs.prenom} ${valeurs.nom_famille}` !== compte.nom;
  let modifie = "aucun";
  try {
    if (changeNom) {
      await stockage.changerNom(id, valeurs);
      modifie = "fait";
    }
    if (changeIdentifiant) {
      if (courrielRequis) {
        // La nouvelle adresse doit être confirmée par la personne : l’administration ne la confirme pas à sa place.
        const resultat = await demanderChangement(env, { compte, nouvelle: valeurs.identifiant, origine: deps.origine, effectuer: deps.effectuer });
        if (!resultat.ok) return resultat.erreur === "limite" ? { onglet: "comptes", fiche: id, erreur: "limite_courriel" } : echec({ identifiant: MESSAGES_MODIFICATION.courriel });
        modifie = "courriel";
      } else {
        await stockage.changerIdentifiant(id, valeurs.identifiant);
        await noterCompte(env, id, "courriel_modifie", `${compte.identifiant} → ${valeurs.identifiant} (administration)`);
        modifie = "fait";
      }
    }
  } catch (erreur) {
    if (erreur?.code === "UNIQUE" || /UNIQUE/i.test(String(erreur?.message))) return echec({ identifiant: MESSAGES_MODIFICATION.pris });
    return { onglet: "comptes", fiche: id, erreur: "indisponible" };
  }
  if (modifie !== "aucun") {
    await noterJournal(env, { auteur: deps.auteur || "", categorie: "compte", evenement: "compte_modifie", sujet: compte.identifiant, detail: modifie === "courriel" ? `Nouveau courriel à confirmer : ${valeurs.identifiant}` : `${valeurs.prenom} ${valeurs.nom_famille}` });
  }
  return { onglet: "comptes", fiche: id, modifie };
}

const LIBELLES_STATUT = { en_attente: "En attente", approuve: "Approuvé", refuse: "Refusé", revoque: "Révoqué" };
const ACTIONS_COMPTE = ["modifier_compte", "approuver", "refuser", "revoquer", "reapprouver", "reactiver", "role", "donner_admin", "retirer_admin", "reinitialiser_acces", "reinitialiser_comptoir", "supprimer_compte"];

function instantaneCycle(r) {
  return { rappel_jours: r.rappelJours, desactivation_jours: r.desactivationJours, archivage_mois: r.archivageMois };
}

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
      const entree = (await lireSignalement(env, id)) || (await lireSignalements(env)).find((e) => e.id === id);
      if (entree) { avant = { description: libelleSignalement(entree) }; libelle = entree.ecran || "Signalement"; }
    } else if (action === "traiter_signalement" || action === "rouvrir_signalement") {
      const entree = await lireSignalement(env, id);
      if (entree) { avant = { etat: entree.traite_le ? "Traité" : "À traiter" }; libelle = libelleSignalement(entree); }
    } else if (action === "enregistrer_cycle") {
      const organisme = saisieReglagesCycle(formulaire).organisme;
      const ligne = (await lireReglagesCycle(env)).find((r) => r.organisme === organisme);
      avant = ligne ? instantaneCycle(ligne) : null;
      libelle = organisme;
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
    } else if (action === "traiter_signalement" || action === "rouvrir_signalement") {
      entite = "signalement";
      apres = { etat: action === "traiter_signalement" ? "Traité" : "À traiter" };
    } else if (action === "purger_liens") {
      if (!resultat.purge) return resultat;
      entite = "lien";
      entiteId = "";
      libelle = `${resultat.purge} lien${resultat.purge > 1 ? "s" : ""} expiré${resultat.purge > 1 ? "s" : ""} ou révoqué${resultat.purge > 1 ? "s" : ""}`;
      apres = { supprimes: resultat.purge };
    } else if (action === "enregistrer_cycle") {
      entite = "reglages";
      entiteId = resultat.organisme || "";
      libelle = resultat.organisme || libelle;
      apres = instantaneCycle((await lireReglagesCycle(env)).find((r) => r.organisme === resultat.organisme) || {});
    } else {
      return resultat;
    }
    await noterAudit(env, { auteur: auteur || "Inconnu", action, entite, entiteId, libelle, avant, apres });
  } catch { /* idem */ }
  return resultat;
}

async function executerAction(env, action, formulaire, deps, auteur) {
  if (action === "groupe") return actionGroupe(env, formulaire, deps);
  if (action === "modifier_compte") return actionModifierCompte(env, formulaire, deps);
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
  if (action === "traiter_signalement") return actionMarquerSignalement(env, formulaire, true, auteur);
  if (action === "rouvrir_signalement") return actionMarquerSignalement(env, formulaire, false, auteur);
  if (action === "purger_liens") return actionPurgerLiens(env, auteur);
  return { onglet: "comptes" };
}
