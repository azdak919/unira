/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Où garder ce qui est personnel (données de la démo, brouillons, choix audio) :
   - dans l’application installée (son propre téléphone, NIP) : localStorage, qui dure ;
   - dans un navigateur, qui peut être un ordinateur public : sessionStorage, qui disparaît avec
     l’onglet ; et tout est effacé à la fermeture de la session.
   Les clés effacées sont dans sortie-rapide.js (effacerDonneesPoste). */

export function estAppliDocument(doc = globalThis.document) {
  try { return Boolean(doc?.documentElement?.classList.contains("appli")); } catch { return false; }
}

export function stockageDonnees({
  appli = estAppliDocument(),
  local = globalThis.localStorage,
  session = globalThis.sessionStorage,
} = {}) {
  return appli ? local : session;
}
