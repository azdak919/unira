/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   État mémoire partagé par isolat, isolé par objet d’environnement dans les tests. */

const PAR_ENV = new WeakMap();

function creer() {
  return {
    comptes: new Map(),
    limites: new Map(),
    rejeux: new Map(),
    liens: new Map(),
    journal: [],
    journalComptes: new Map(),
    reglages: new Map(),
    reglagesCycle: new Map(),
    signalements: [],
    liensDossier: new Map(),
    billetsSupport: [],
    appareils: new Map(),
    journalAppareils: [],
    avisAppareils: [],
  };
}

const GLOBAL = creer();

export function etatLocal(env) {
  if (env?.CF_PAGES === "1" || env?.CF_PAGES === 1) return GLOBAL;
  if (!env || typeof env !== "object") return GLOBAL;
  let courant = PAR_ENV.get(env);
  if (!courant) {
    courant = creer();
    PAR_ENV.set(env, courant);
  }
  return courant;
}
