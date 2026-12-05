/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sortie discrète : verrou de session, puis page neutre.
   Un seul Échap ne quitte pas. Deux Échap rapprochés, oui. */

import { CLE_BROUILLONS_COURRIEL } from "./brouillons-store.js";
import { CLE_BROUILLONS_SAISIE } from "./brouillons-saisie.js";
import { CLE_AUDIO } from "./test-audio.js";
import { CLE_STOCKAGE } from "./store.js";

export const URL_SORTIE = "/sortie/";
export const DELAI_DOUBLE_ECHAP_MS = 700;
export const ATTENTE_DECONNEXION_MS = 400;
export const CLE_SORTIE = "unira-sortie-rapide";

export function interpreterEchap({
  touche,
  repetition = false,
  dialogueOuvert = false,
  ecranCache = false,
  dernier = 0,
  maintenant = 0,
  delai = DELAI_DOUBLE_ECHAP_MS,
} = {}) {
  if (touche !== "Escape" || repetition) return { action: "aucune", dernier };
  const rapproche = dernier > 0 && maintenant >= dernier && maintenant - dernier <= delai;
  if (rapproche) return { action: "quitter", dernier: 0 };
  if (dialogueOuvert || ecranCache) return { action: "armer", dernier: maintenant };
  return { action: "cacher", dernier: maintenant };
}

// Tout ce qui est personnel sur ce poste : données de la démo (courriels, brouillons de courriel…),
// brouillons de notes, textos et Support, choix de micro et de sortie (identifiants d’appareils).
export const CLES_PERSONNELLES = [CLE_STOCKAGE, CLE_BROUILLONS_SAISIE, CLE_BROUILLONS_COURRIEL, CLE_AUDIO];

export function effacerDonneesPoste(...stockages) {
  for (const stockage of stockages) {
    for (const cle of CLES_PERSONNELLES) {
      try { stockage?.removeItem(cle); } catch { /* on continue */ }
    }
  }
}

export function effacerEtatLocal(stockageSession, stockageLocal) {
  try { stockageSession?.setItem(CLE_SORTIE, "1"); } catch { /* navigation quand même */ }
  try { stockageSession?.removeItem("unira-session-fermee"); } catch { /* navigation quand même */ }
  effacerDonneesPoste(stockageLocal, stockageSession);
}

export async function verrouillerSession(envoyer, attenteMs = ATTENTE_DECONNEXION_MS) {
  let deconnexionTerminee = false;
  const envoi = Promise.resolve()
    // tout=1 : efface aussi le NIP de l’application, comme le reste.
    .then(() => envoyer("/deconnexion?tout=1", {
      method: "POST",
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
      keepalive: true,
    }))
    .then(() => { deconnexionTerminee = true; })
    .catch(() => { deconnexionTerminee = true; });
  await Promise.race([
    envoi,
    new Promise((resoudre) => { setTimeout(resoudre, attenteMs); }),
  ]);
  return { replace: URL_SORTIE, deconnexionTerminee };
}
