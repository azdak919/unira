/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Brouillons de courriel derrière une interface unique : enregistrer, lire, supprimer, lister.
   Le reste de l’application ne connaît que cette interface.

   En démo, le stockage est celui des données de la démo (personne.brouillons, voir store.js et boite.js).
   Le branchement de production (Worker et D1) remplace seulement cette couche : voir CHANTIERS.md.

   Modèle visé :
   - copie locale immédiate après une pause de saisie (DELAI_ENREGISTREMENT_MS) ;
   - un journal local des écritures à envoyer, avec l’identifiant stable du brouillon et l’horodatage
     de la dernière modification (modifieLe) ;
   - envoi groupé au serveur toutes les CADENCE_SYNCHRO_MS, ou à pagehide et visibilitychange ;
   - « dernière écriture gagne » : fusionner() garde la version dont modifieLe est le plus récent ;
   - la copie locale (journal compris) est effacée à la déconnexion : le téléphone peut être partagé. */

import { enregistrerBrouillon, supprimerBrouillon } from "./boite.js";
import { trouverPersonne } from "./store.js";

export const CLE_BROUILLONS_COURRIEL = "unira-brouillons-courriel";
export const DELAI_ENREGISTREMENT_MS = 1000;
export const CADENCE_SYNCHRO_MS = 12000;

function lireJournal(stockage) {
  try {
    const lu = JSON.parse(stockage?.getItem(CLE_BROUILLONS_COURRIEL) || "null");
    if (lu && lu.version === 1 && lu.attente && typeof lu.attente === "object") return lu.attente;
  } catch { /* journal illisible : on repart à vide */ }
  return {};
}

function ecrireJournal(stockage, attente) {
  try {
    if (Object.keys(attente).length) stockage?.setItem(CLE_BROUILLONS_COURRIEL, JSON.stringify({ version: 1, attente }));
    else stockage?.removeItem(CLE_BROUILLONS_COURRIEL);
  } catch { /* le navigateur refuse le stockage : la visite en cours continue */ }
}

/** Dernière écriture gagne : garde, pour chaque identifiant, la version la plus récente (égalité : le local). */
export function fusionner(locaux, distants) {
  const par = new Map();
  for (const brouillon of locaux || []) par.set(brouillon.id, brouillon);
  for (const distant of distants || []) {
    const local = par.get(distant.id);
    if (!local || Number(distant.modifieLe || 0) > Number(local.modifieLe || 0)) par.set(distant.id, distant);
  }
  return [...par.values()].sort((a, b) => Number(b.modifieLe || 0) - Number(a.modifieLe || 0));
}

/**
 * @param {object} options
 * @param {() => object[]} options.personnes données de la démo
 * @param {string} options.personneId
 * @param {() => void} options.sauvegarder écrit les données de la démo
 * @param {Storage} [options.stockage] où garder le journal local
 * @param {() => number} [options.horloge]
 */
export function creerBrouillonsStore({ personnes, personneId, sauvegarder = () => {}, stockage = null, horloge = () => Date.now() }) {
  const personne = () => trouverPersonne(personnes(), personneId);
  const noter = (id, supprime, brouillon) => {
    const attente = lireJournal(stockage);
    attente[id] = { modifieLe: horloge(), supprime, ...(supprime ? {} : { brouillon }) };
    ecrireJournal(stockage, attente);
  };
  return {
    lister() {
      return [...(personne()?.brouillons || [])].sort((a, b) => Number(b.modifieLe || 0) - Number(a.modifieLe || 0));
    },
    lire(id) {
      return (personne()?.brouillons || []).find((item) => item.id === id) || null;
    },
    /** Enregistre ou met à jour le même brouillon (id stable). Un brouillon vide est retiré. */
    enregistrer(champs, moment) {
      const resultat = enregistrerBrouillon(personnes(), personneId, champs, moment);
      if (!resultat.ok) return resultat;
      if (resultat.change && resultat.brouillon) {
        resultat.brouillon.modifieLe = horloge();
        noter(resultat.brouillon.id, false, { ...resultat.brouillon });
      }
      if (resultat.vide && champs?.id) noter(String(champs.id), true);
      if (resultat.change || resultat.vide) sauvegarder();
      return resultat;
    },
    supprimer(id) {
      const resultat = supprimerBrouillon(personnes(), personneId, id);
      if (resultat.ok) { noter(id, true); sauvegarder(); }
      return resultat;
    },
    /** Remet un brouillon supprimé (Annuler). */
    restaurer(brouillon) {
      const p = personne();
      if (!p || !brouillon?.id) return { ok: false };
      if (!Array.isArray(p.brouillons)) p.brouillons = [];
      if (p.brouillons.some((item) => item.id === brouillon.id)) return { ok: true, brouillon };
      const remis = { ...brouillon, modifieLe: horloge() };
      p.brouillons.unshift(remis);
      noter(remis.id, false, { ...remis });
      sauvegarder();
      return { ok: true, brouillon: remis };
    },
    /** Écritures qui n’ont pas encore été envoyées au serveur. */
    enAttente() {
      const attente = lireJournal(stockage);
      return Object.entries(attente).map(([id, valeur]) => ({ id, ...valeur }));
    },
    /** Envoi groupé. Sans serveur (démo), rien ne part et le journal reste tel quel. */
    async synchroniser(envoyer = null) {
      const lot = this.enAttente();
      if (!lot.length || typeof envoyer !== "function") return { ok: true, envoyes: 0 };
      try {
        await envoyer({
          brouillons: lot.filter((item) => !item.supprime).map((item) => item.brouillon),
          supprimes: lot.filter((item) => item.supprime).map((item) => ({ id: item.id, modifieLe: item.modifieLe })),
        });
      } catch {
        return { ok: false, envoyes: 0 };
      }
      const attente = lireJournal(stockage);
      for (const item of lot) if (attente[item.id]?.modifieLe === item.modifieLe) delete attente[item.id];
      ecrireJournal(stockage, attente);
      return { ok: true, envoyes: lot.length };
    },
    /** À la déconnexion : la copie locale du journal part, même sur l’appareil d’une personne. */
    effacerLocal() {
      try { stockage?.removeItem(CLE_BROUILLONS_COURRIEL); } catch { /* rien à effacer */ }
    },
  };
}
