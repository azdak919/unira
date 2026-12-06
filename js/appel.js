/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Écran d’appel. Sur un téléphone : plein écran. Sur un ordinateur : une fenêtre d’appel flottante
   en bas à droite, qui laisse utiliser le reste d’Unira (prendre une note, ouvrir un document),
   et qu’on peut réduire. En démo, l’appel n’aboutit pas. */

import { echapper } from "./texte.js";
import { contexteAudio } from "./sons-appel.js";

/** Six secondes : un cycle de tonalité de retour (2 s de son, 4 s de silence), deux de plus qu’avant. */
export const DELAI_SANS_REPONSE_MS = 6000;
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
    reduit: false,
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

const ICONES_APPEL = {
  muet: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  muetActif: '<path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-11.5 5.4M5 11a7 7 0 0 0 .5 2.6M12 18v3M3 3l18 18"/>',
  clavier: '<circle cx="6" cy="5" r="1.3"/><circle cx="12" cy="5" r="1.3"/><circle cx="18" cy="5" r="1.3"/><circle cx="6" cy="11" r="1.3"/><circle cx="12" cy="11" r="1.3"/><circle cx="18" cy="11" r="1.3"/><circle cx="6" cy="17" r="1.3"/><circle cx="12" cy="17" r="1.3"/><circle cx="18" cy="17" r="1.3"/><circle cx="12" cy="22" r="1.3"/>',
  hautParleur: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  raccrocher: '<path fill="currentColor" stroke="none" d="M1.5 13.2C7.6 7.6 16.4 7.6 22.5 13.2c.5.5.5 1.2 0 1.7l-2.2 2.2c-.4.4-1.1.5-1.6.2l-2.6-1.6c-.4-.3-.7-.8-.6-1.3l.2-1.6c-2.4-.9-5-.9-7.4 0l.2 1.6c.1.5-.2 1-.6 1.3l-2.6 1.6c-.5.3-1.2.2-1.6-.2L1.5 14.9c-.5-.5-.5-1.2 0-1.7z"/>',
  reduire: '<path d="M5 12h14"/>',
  agrandir: '<path d="M5 15l7-7 7 7"/>',
  personne: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
};

function iconeAppel(nom) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES_APPEL[nom]}</svg>`;
}

/** Initiales pour l’avatar ; un numéro inconnu garde une silhouette. */
export function initialesAppel(nom) {
  const propre = String(nom || "").trim();
  if (!propre || propre === "Numéro inconnu" || /^[\d\s+()-]+$/.test(propre)) return "";
  const mots = propre.split(/\s+/).filter((mot) => /\p{L}/u.test(mot));
  return mots.slice(0, 2).map((mot) => mot.match(/\p{L}/u)[0].toLocaleUpperCase("fr-CA")).join("");
}

export function htmlAppelPlein(appel, maintenant = 0) {
  if (!appel) return "";
  const echec = appel.phase === "echoue";
  const etat = echec ? "Appel non abouti" : "Appel en cours…";
  const chrono = echec ? "" : `<span class="appel-chrono" data-appel-chrono>${echapper(libelleDuree(maintenant - appel.depart))}</span>`;
  const initiales = initialesAppel(appel.nom);
  const avatar = `<span class="appel-avatar" aria-hidden="true">${initiales ? echapper(initiales) : iconeAppel("personne")}</span>`;
  const clavier = appel.clavier && !echec
    ? `<div class="appel-clavier" role="group" aria-label="Clavier">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((touche) => `<button type="button" class="btn" data-touche-appel="${touche}">${touche}</button>`).join("")}</div>`
    : "";
  const bascule = (attribut, actif, icone, libelle) => `<button type="button" class="appel-rond" ${attribut} aria-pressed="${actif ? "true" : "false"}">
        <span class="appel-rond-icone">${iconeAppel(icone)}</span><span class="appel-rond-libelle">${libelle}</span>
      </button>`;
  const commandes = echec
    ? `<div class="appel-commandes appel-commandes-fin"><button type="button" class="btn appel-fermer" data-raccrocher>Fermer</button></div>`
    : `<div class="appel-commandes">
      ${bascule("data-appel-muet", appel.muet, appel.muet ? "muetActif" : "muet", "Muet")}
      ${bascule("data-appel-clavier", appel.clavier, "clavier", "Clavier")}
      ${bascule("data-appel-hautparleur", appel.hautParleur, "hautParleur", "Haut-parleur")}
      <button type="button" class="appel-raccrocher" data-raccrocher>${iconeAppel("raccrocher")}<span>Raccrocher</span></button>
    </div>`;
  const reduire = `<button type="button" class="appel-reduire" data-appel-reduire aria-expanded="${appel.reduit ? "false" : "true"}" aria-label="${appel.reduit ? "Agrandir la fenêtre d’appel" : "Réduire la fenêtre d’appel"}" title="${appel.reduit ? "Agrandir" : "Réduire"}">${iconeAppel(appel.reduit ? "agrandir" : "reduire")}</button>`;
  return `<div class="appel-ecran" data-phase="${echec ? "echoue" : "encours"}"${appel.reduit ? ' data-reduit="1"' : ""}>
    <div class="appel-identite">
      ${avatar}
      <div class="appel-texte">
        <p class="appel-nom" id="appel-plein-titre" tabindex="-1">${echapper(appel.nom)}</p>
        <p class="appel-numero">${echapper(appel.numero)}</p>
        <p class="appel-etat" data-appel-etat>${etat}${chrono ? ` · ${chrono}` : ""}</p>
        ${echec ? `<p class="appel-detail">La ligne n’a pas abouti. Aucun appel réel n’est passé.</p>` : ""}
      </div>
      ${reduire}
    </div>
    ${clavier}
    ${commandes}
  </div>`;
}

export function jouerTonaliteEchec(fabrique) {
  // Hors test, on réutilise le contexte déjà débloqué pendant l’appel : un nouveau
  // contexte créé à la minuterie (sans geste) resterait muet sur mobile.
  let contexte = !fabrique ? contexteAudio() : null;
  const partage = Boolean(contexte);
  if (!contexte) {
    try {
      const Cree = fabrique || globalThis.AudioContext || globalThis.webkitAudioContext;
      if (typeof Cree !== "function") return false;
      contexte = new Cree();
    } catch {
      return false;
    }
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
    if (!partage && typeof setTimeout === "function") {
      setTimeout(() => {
        try { contexte.close?.(); } catch { /* le navigateur a déjà fermé l’audio */ }
      }, 1200);
    }
    return true;
  } catch {
    if (!partage) {
      try { contexte.close?.(); } catch { /* audio bloqué */ }
    }
    return false;
  }
}
