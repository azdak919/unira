/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Cycle de vie des comptes d’accès (table comptes) : rien ne reste plus longtemps que nécessaire.
   - Compte approuvé sans connexion depuis 150 jours : rappel par courriel (s’il y en a un).
   - 180 jours sans connexion : désactivé (révoqué). L’administration peut le réactiver.
   - Refusé ou révoqué depuis 12 mois : supprimé, avec son journal et ses liens.
   - Demande jamais traitée depuis 90 jours : supprimée.
   Les administrateurs sont exclus : un balayage ne doit jamais fermer l’administration.
   Suppression : le journal d’activité perd aussi le courriel et le nom de la personne. */

import { courrielValide, envoyerCourriel, fournisseurCourriel, messageRappelInactivite } from "./courriel.js";
import { noterCompte } from "./journal-compte.js";
import { effacerMentionsJournal, noterJournal } from "./journal.js";
import { libelleRole } from "./roles.js";
import { effacerCompteAudit, noterAudit } from "./audit.js";
import { creerStockage } from "./stockage.js";

const JOUR = 24 * 60 * 60 * 1000;
export const CYCLE_COMPTES = Object.freeze({ rappelJours: 30, inactiviteJours: 180, conservationJours: 365, attenteJours: 90 });
export const AUTEUR_CYCLE = "Cycle de vie automatique";

const dateLongue = (quand) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeZone: "America/Toronto" }).format(new Date(quand));

/** Dernière activité connue : connexion, sinon décision (approbation, réactivation), sinon création. */
export function derniereActivite(compte) {
  return Math.max(Number(compte.derniere_connexion_le) || 0, Number(compte.decide_le) || 0, Number(compte.cree_le) || 0);
}

/** Supprime un compte et efface ses mentions du journal d’activité. Trace minimale : rôle et date de la demande. */
export async function supprimerCompte(env, compte, { auteur = "", motif = "" } = {}) {
  const stockage = creerStockage(env);
  await stockage.supprimer(compte.id);
  await effacerMentionsJournal(env, [compte.identifiant, compte.courriel_attente, compte.nom]);
  await effacerCompteAudit(env, compte);
  await noterJournal(env, {
    auteur,
    categorie: "compte",
    evenement: "compte_supprime",
    sujet: libelleRole(compte.role),
    detail: `Demande du ${dateLongue(compte.cree_le)}${motif ? ` · ${motif}` : ""}`,
  });
}

/** Applique les règles. Idempotent : le rappel n’est envoyé qu’une fois par période d’inactivité. */
export async function balayerComptes(env, { origine = "", effectuer = globalThis.fetch, maintenant = Date.now() } = {}) {
  const bilan = { rappels: 0, desactives: 0, supprimes: 0 };
  const stockage = creerStockage(env);
  const comptes = await stockage.lister();
  const { rappelJours, inactiviteJours, conservationJours, attenteJours } = CYCLE_COMPTES;
  for (const compte of comptes) {
    if (compte.admin) continue;
    try {
      if (compte.statut === "approuve") {
        const depuis = derniereActivite(compte);
        const ecoule = maintenant - depuis;
        if (ecoule >= inactiviteJours * JOUR) {
          await stockage.decider(compte.id, "revoque", maintenant);
          await noterCompte(env, compte.id, "desactivation_inactivite", `${inactiviteJours} jours sans connexion`, maintenant);
          await noterJournal(env, { auteur: AUTEUR_CYCLE, categorie: "compte", evenement: "desactivation_inactivite", sujet: compte.identifiant, detail: `${inactiviteJours} jours sans connexion` });
          await noterAudit(env, { auteur: AUTEUR_CYCLE, action: "desactivation_inactivite", entite: "compte", entiteId: compte.id, libelle: `${compte.nom} (${compte.identifiant})`, avant: { statut: "Approuvé" }, apres: { statut: "Révoqué" } }, maintenant);
          bilan.desactives += 1;
        } else if (ecoule >= (inactiviteJours - rappelJours) * JOUR && !(compte.rappel_inactivite_le > depuis)) {
          let envoye = false;
          if (courrielValide(compte.identifiant) && fournisseurCourriel(env) && origine) {
            envoye = await envoyerCourriel(env, effectuer, [compte.identifiant], messageRappelInactivite({
              lien: `${origine}/connexion`,
              date: dateLongue(depuis + inactiviteJours * JOUR),
            }));
          }
          await stockage.noterRappel(compte.id, maintenant);
          await noterCompte(env, compte.id, "rappel_inactivite", envoye ? "Rappel envoyé par courriel" : "Aucun courriel : rappel non envoyé", maintenant);
          if (envoye) bilan.rappels += 1;
        }
      } else if (compte.statut === "refuse" || compte.statut === "revoque") {
        const depuis = Number(compte.decide_le) || Number(compte.cree_le) || 0;
        if (maintenant - depuis >= conservationJours * JOUR) {
          await supprimerCompte(env, compte, { auteur: AUTEUR_CYCLE, motif: compte.statut === "refuse" ? "refusé depuis 12 mois" : "révoqué depuis 12 mois" });
          await noterAudit(env, { auteur: AUTEUR_CYCLE, action: "suppression_automatique", entite: "compte", entiteId: compte.id, libelle: libelleRole(compte.role), avant: { statut: compte.statut === "refuse" ? "Refusé" : "Révoqué" }, apres: null }, maintenant);
          bilan.supprimes += 1;
        }
      } else if (compte.statut === "en_attente" && maintenant - (Number(compte.cree_le) || 0) >= attenteJours * JOUR) {
        await supprimerCompte(env, compte, { auteur: AUTEUR_CYCLE, motif: `demande non traitée depuis ${attenteJours} jours` });
        await noterAudit(env, { auteur: AUTEUR_CYCLE, action: "suppression_automatique", entite: "compte", entiteId: compte.id, libelle: libelleRole(compte.role), avant: { statut: "En attente" }, apres: null }, maintenant);
        bilan.supprimes += 1;
      }
    } catch {
      // Un compte en erreur n’arrête pas le balayage des autres.
    }
  }
  return bilan;
}
