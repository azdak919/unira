/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Capture de la fenêtre visible pour un signalement. Le navigateur redessine le DOM
   (modern-screenshot, MIT) : aucune invite de partage d’écran, aucun envoi tant que
   l’usager n’a pas confirmé. Les contenus privés sont masqués dans une copie du DOM,
   jamais dans la page affichée. L’image est compressée en JPEG sous une taille limite. */

import { domToCanvas } from "../vendor/modern-screenshot/modern-screenshot.mjs";
import { masquerCopie } from "./masquage.js";

export const CAPTURE_OCTETS_MAX = 260 * 1024;
export const CAPTURE_LARGEUR_MAX = 1000;
const DELAI_MS = 8000;
const QUALITES = [0.72, 0.6, 0.48, 0.36];

export function octetsDataUrl(dataUrl) {
  const base64 = String(dataUrl).split(",")[1] || "";
  return Math.floor(base64.length * 3 / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
}

// Compresse un canvas en JPEG sous la limite : baisse la qualité, puis la taille.
export function compresserCanvas(canvas, limite = CAPTURE_OCTETS_MAX, creerCanvas = null) {
  let source = canvas;
  for (let tour = 0; tour < 4; tour += 1) {
    for (const qualite of QUALITES) {
      const url = source.toDataURL("image/jpeg", qualite);
      if (octetsDataUrl(url) <= limite) return { dataUrl: url, largeur: source.width, hauteur: source.height, qualite };
    }
    const fabrique = creerCanvas || ((l, h) => {
      const c = document.createElement("canvas");
      c.width = l;
      c.height = h;
      return c;
    });
    const reduit = fabrique(Math.round(source.width * 0.75), Math.round(source.height * 0.75));
    const ctx = reduit.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, reduit.width, reduit.height);
    ctx.drawImage(source, 0, 0, reduit.width, reduit.height);
    source = reduit;
  }
  return null;
}

function avecDelai(promesse, ms) {
  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => rejeter(new Error("Capture trop longue")), ms);
    promesse.then((v) => { clearTimeout(minuterie); resoudre(v); }, (e) => { clearTimeout(minuterie); rejeter(e); });
  });
}

// Retourne { dataUrl, largeur, hauteur, zonesMasquees } ou lève une erreur.
export async function prendreCapture({ fenetre = window, exclure = ["#signaler-bogue"], noms = [] } = {}) {
  const doc = fenetre.document;
  const largeur = fenetre.innerWidth;
  const hauteur = fenetre.innerHeight;
  const echelle = Math.min(CAPTURE_LARGEUR_MAX / largeur, 2, fenetre.devicePixelRatio || 1);
  const racine = doc.documentElement;
  const fond = fenetre.getComputedStyle(doc.body).backgroundColor;
  let zones = 0;
  const canvas = await avecDelai(domToCanvas(racine, {
    width: largeur,
    height: hauteur,
    scale: echelle,
    backgroundColor: fond && fond !== "rgba(0, 0, 0, 0)" ? fond : "#ffffff",
    style: {
      transform: `translate(${-fenetre.scrollX}px, ${-fenetre.scrollY}px)`,
      transformOrigin: "0 0",
    },
    filter: (noeud) => !(noeud.nodeType === 1 && exclure.some((sel) => noeud.matches?.(sel))),
    fetch: { requestInit: { credentials: "same-origin" } },
    onCloneNode: (copie) => { zones = masquerCopie(copie, { noms }); },
  }), DELAI_MS);
  const compresse = compresserCanvas(canvas);
  if (!compresse) throw new Error("Capture trop lourde");
  return { ...compresse, zonesMasquees: zones };
}
