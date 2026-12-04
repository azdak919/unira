/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Écran d’appel plein écran. En démo, l’appel n’aboutit pas. */

import { echapper } from "./texte.js";

export const DELAI_SANS_REPONSE_MS = 4000;
export const DELAI_RETOUR_MS = 2000;
const NOTES_ECHEC = [620, 480, 350];

export function nomAfficheAppel(nom, numero) {
  const indique = String(nom || "").trim();
  const compose = String(numero || "").trim();
  if (!indique || indique === compose) return "Numéro inconnu";
  return indique.slice(0, 80);
}

export function creerAppel({ nom, numero, maintenant = 0 } = {}) {
  const compose = String(numero || "").trim();
  return {
    nom: nomAfficheAppel(nom, compose),
    numero: compose,
    phase: "encours",
    depart: maintenant,
    echec: 0,
    muet: false,
    hautParleur: false,
    clavier: false,
  };
}

export function avancerAppel(appel, maintenant, delai = DELAI_SANS_REPONSE_MS) {
  if (!appel || appel.phase !== "encours") return appel;
  if (maintenant - appel.depart < delai) return appel;
  return { ...appel, phase: "echoue", echec: maintenant };
}

export function doitFermerAppel(appel, maintenant, delai = DELAI_RETOUR_MS) {
  return Boolean(appel && appel.phase === "echoue" && maintenant - appel.echec >= delai);
}

export function libelleDuree(ms) {
  const total = Math.max(0, Math.floor(Number(ms) / 1000));
  const minutes = Math.floor(total / 60);
  const secondes = String(total % 60).padStart(2, "0");
  return `${minutes} min ${secondes} s`;
}

export function htmlAppelPlein(appel, maintenant = 0) {
  if (!appel) return "";
  const echec = appel.phase === "echoue";
  const etat = echec ? "Appel non abouti" : "Appel en cours…";
  const detail = echec
    ? `<p class="appel-detail">La ligne n’a pas abouti. Aucun appel réel n’est passé.</p><button type="button" class="btn appel-fermer" data-raccrocher>Fermer</button>`
    : `<p class="appel-chrono" data-appel-chrono>${echapper(libelleDuree(maintenant - appel.depart))}</p>`;
  const clavier = appel.clavier
    ? `<div class="appel-clavier" role="group" aria-label="Clavier">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((touche) => `<button type="button" class="btn" data-touche-appel="${touche}">${touche}</button>`).join("")}</div>`
    : "";
  return `<div class="appel-ecran" data-phase="${echec ? "echoue" : "encours"}">
    <div class="appel-identite">
      <p class="appel-nom" id="appel-plein-titre">${echapper(appel.nom)}</p>
      <p class="appel-numero">${echapper(appel.numero)}</p>
      <p class="appel-etat" data-appel-etat>${etat}</p>
      ${detail}
      ${clavier}
    </div>
    <div class="appel-commandes">
      <button type="button" class="appel-rond" data-appel-muet aria-pressed="${appel.muet ? "true" : "false"}"><span aria-hidden="true">Muet</span><span class="sr-only">Muet</span></button>
      <button type="button" class="appel-rond" data-appel-clavier aria-pressed="${appel.clavier ? "true" : "false"}"><span aria-hidden="true">Clavier</span><span class="sr-only">Clavier</span></button>
      <button type="button" class="appel-rond" data-appel-hautparleur aria-pressed="${appel.hautParleur ? "true" : "false"}"><span aria-hidden="true">Haut-parleur</span><span class="sr-only">Haut-parleur</span></button>
      <button type="button" class="appel-rond appel-raccrocher" data-raccrocher><span aria-hidden="true">Raccrocher</span><span class="sr-only">Raccrocher</span></button>
    </div>
  </div>`;
}

export function jouerTonaliteEchec(fabrique) {
  let contexte;
  try {
    const Cree = fabrique || globalThis.AudioContext || globalThis.webkitAudioContext;
    if (typeof Cree !== "function") return false;
    contexte = new Cree();
  } catch {
    return false;
  }
  try {
    const debut = Number(contexte.currentTime) || 0;
    NOTES_ECHEC.forEach((frequence, index) => {
      const osc = contexte.createOscillator();
      const gain = contexte.createGain();
      osc.type = "sine";
      osc.frequency.value = frequence;
      const quand = debut + index * 0.28;
      gain.gain.setValueAtTime(0.0001, quand);
      gain.gain.exponentialRampToValueAtTime(0.18, quand + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, quand + 0.18);
      osc.connect(gain);
      gain.connect(contexte.destination);
      osc.start(quand);
      osc.stop(quand + 0.2);
    });
    const fermer = () => {
      try { contexte.close?.(); } catch { /* le navigateur a déjà fermé l’audio */ }
    };
    if (typeof setTimeout === "function") setTimeout(fermer, 1200);
    return true;
  } catch {
    try { contexte.close?.(); } catch { /* audio bloqué */ }
    return false;
  }
}
