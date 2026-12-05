/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fenêtre « Signaler un problème » : prend la capture AVANT l’ouverture pour montrer l’écran
   réel, puis affiche l’aperçu (flouté), la case « Joindre la capture » et le journal technique. */

import { prendreCapture } from "./capture-ecran.js";
import { composerJournal } from "./journal-bogue.js";
import { journalEnTexte, nettoyerTexte } from "./nettoyage-journal.js";

let etat = { capture: null, journal: null };
let occupe = false;

// Titre d’écran sans nom de personne : « Bonjour Mathieu » devient « Accueil ».
export function titreEcranNeutre(titre, route) {
  if (route?.vue === "accueil") return "Accueil";
  if (route?.role === "intervenant" && route?.id) return "Fiche d’une personne";
  return nettoyerTexte(String(titre ?? "").replace(/^(Demande|Billet)\s+\S.*$/u, "$1"), 80);
}

function elements(doc) {
  return {
    dialogue: doc.getElementById("signalement"),
    ecran: doc.getElementById("signalement-ecran"),
    ecranValeur: doc.getElementById("signalement-ecran-valeur"),
    case: doc.getElementById("signalement-joindre-capture"),
    figure: doc.getElementById("signalement-apercu"),
    image: doc.getElementById("signalement-capture-img"),
    etat: doc.getElementById("signalement-capture-etat"),
    journal: doc.getElementById("signalement-journal-texte"),
  };
}

export function afficherApercu(doc, { capture, journal, titre }) {
  const el = elements(doc);
  if (el.ecran) el.ecran.textContent = titre;
  if (el.ecranValeur) el.ecranValeur.value = titre;
  if (el.journal) el.journal.textContent = journalEnTexte(journal);
  const ok = Boolean(capture?.dataUrl);
  if (el.case) {
    el.case.disabled = !ok;
    el.case.checked = ok;
  }
  if (el.figure) el.figure.hidden = !ok;
  if (el.image) {
    if (ok) el.image.src = capture.dataUrl;
    else el.image.removeAttribute("src");
  }
  if (el.etat) {
    el.etat.textContent = ok
      ? `Image prête (${Math.max(1, Math.round(capture.dataUrl.length * 0.75 / 1024))}\u00a0Ko). Ce qui est écrit, les noms, les messages, les documents, les numéros et les adresses y sont brouillés.`
      : "La capture n’a pas pu être prise sur cet appareil. Le signalement peut partir sans image.";
  }
}

export async function ouvrirSignalement({ doc = document, titre, noms = [] }) {
  if (occupe) return;
  const bouton = doc.getElementById("signaler-bogue");
  occupe = true;
  bouton?.setAttribute("aria-busy", "true");
  let capture = null;
  try {
    capture = await prendreCapture({ noms });
  } catch (erreur) {
    console.warn("Capture d’écran impossible :", erreur?.message || "erreur");
  }
  try {
    etat = { capture, journal: composerJournal({ ecran: titre }) };
    afficherApercu(doc, { ...etat, titre });
    elements(doc).dialogue?.showModal();
  } finally {
    occupe = false;
    bouton?.removeAttribute("aria-busy");
  }
}

// Ce qui part avec le signalement : l’image seulement si la case est cochée.
export function piecesJointes(doc = document) {
  const el = elements(doc);
  const joindre = Boolean(el.case?.checked && !el.case.disabled && etat.capture?.dataUrl);
  return { capture: joindre ? etat.capture.dataUrl : "", journal: etat.journal };
}

export function oublierSignalement(doc = document) {
  etat = { capture: null, journal: null };
  const el = elements(doc);
  if (el.image) el.image.removeAttribute("src");
  if (el.journal) el.journal.textContent = "";
}
