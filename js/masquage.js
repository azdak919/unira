/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Masquage des contenus privés dans la COPIE du DOM qui sert à la capture d’écran.
   La page affichée n’est jamais modifiée. Le texte masqué est remplacé par des « x » de
   même longueur : la mise en page reste fidèle, et le contenu d’origine n’existe plus
   dans l’image. Les zones à masquer portent data-prive ; les champs de saisie, les images,
   les canvas, les cadres et les listes de messages, de documents et de noms sont masqués
   d’office. Tout texte restant passe par le même nettoyage que le journal (courriels,
   numéros, adresses, jetons). */

import { retirerDonneesPersonnelles } from "./nettoyage-journal.js";

// Éléments masqués en entier : leur texte, leurs images et leurs champs.
export const SELECTEURS_PRIVES = [
  "[data-prive]",
  // Courriel, messages, textos, boîte vocale.
  ".courriel-liste", ".courriel-lecture", ".courriel-objet", ".courriel-apercu", ".courriel-qui",
  ".courriel-quand", ".courriel-entete", ".origine-courriel", ".bulles", ".fil",
  ".vocal-transcription", ".vocal-entete", ".passage-inaudible", ".mot-incertain",
  ".conversations-colonne", ".messagerie-cadre", ".telephone-corps", ".tel-mon-numero",
  // Documents, courrier, pièces d’identité, notes, signature.
  ".liste-docs", ".liste-preuves", ".liste-plis", ".pieces-jointes", ".vignette", ".vignette-cadre",
  ".note-lecture", ".note-editeur", ".notes-liste", ".notes-detail", ".note-privee",
  ".identite-apercus", ".identite-qr", ".qr-code", ".recuperation-corps", ".numero-carte",
  // Personnes, numéros, adresses, rendez-vous.
  ".nom-lien", ".zone-usager", ".zones-usager", ".grille-usagers", ".puce-contact", ".pastilles-contacts",
  ".destinataire-billet", ".telephone-principal", ".champ-valeur", ".fait-valeur", ".demande-faits",
  ".ressource-faits", ".agenda-ligne", ".agenda-detail-entete", ".agenda-col-detail", ".visio-ligne",
].join(", ");

// Toujours masqués, où qu’ils soient.
export const SELECTEURS_SAISIE = "input, textarea, select, [contenteditable=''], [contenteditable='true']";
export const SELECTEURS_MEDIAS = "img, canvas, video, audio, iframe, object, embed, picture, svg[data-prive]";

const PIXEL_TRANSPARENT = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const TEXTE = 3;
const ELEMENT = 1;

// Remplace lettres et chiffres par « x » ; garde espaces et ponctuation.
export function masquerTexte(texte) {
  return String(texte ?? "").replace(/[\p{L}\p{N}]/gu, "x");
}

function estElement(noeud) {
  return noeud && noeud.nodeType === ELEMENT;
}

function masquerNoeudsTexte(racine) {
  const pile = [racine];
  while (pile.length) {
    const noeud = pile.pop();
    if (noeud.nodeType === TEXTE) {
      noeud.data = masquerTexte(noeud.data);
      continue;
    }
    if (noeud.nodeType !== ELEMENT) continue;
    // Les <style> et <script> ne sont pas du contenu : on n’y touche pas.
    const balise = String(noeud.tagName || "").toLowerCase();
    if (balise === "style" || balise === "script") continue;
    for (const attribut of ["alt", "title", "aria-label", "placeholder", "value", "href", "data-nom"]) {
      if (typeof noeud.hasAttribute === "function" && noeud.hasAttribute(attribut)) {
        noeud.setAttribute(attribut, masquerTexte(noeud.getAttribute(attribut)));
      }
    }
    for (const enfant of Array.from(noeud.childNodes || [])) pile.push(enfant);
  }
}

function griser(element) {
  if (!estElement(element)) return;
  const style = element.style;
  if (!style) return;
  style.setProperty("filter", "blur(4px)");
  style.setProperty("opacity", "0.85");
  style.setProperty("pointer-events", "none");
  style.setProperty("user-select", "none");
}

function masquerMedia(element) {
  const balise = String(element.tagName || "").toLowerCase();
  if (balise === "img") {
    element.setAttribute("src", PIXEL_TRANSPARENT);
    element.removeAttribute("srcset");
    element.removeAttribute("alt");
  }
  const style = element.style;
  if (style) {
    style.setProperty("background", "repeating-linear-gradient(45deg, #9ca3af 0 6px, #d1d5db 6px 12px)");
    style.setProperty("background-image", "repeating-linear-gradient(45deg, #9ca3af 0 6px, #d1d5db 6px 12px)");
    style.setProperty("filter", "none");
    style.setProperty("border", "1px solid #6b7280");
  }
  if (balise === "svg" || balise === "canvas") {
    for (const enfant of Array.from(element.childNodes || [])) element.removeChild(enfant);
  }
}

function masquerChamp(element) {
  const balise = String(element.tagName || "").toLowerCase();
  if (balise === "input") {
    // Les cases et boutons radio disent seulement « coché ou non » : on garde cela,
    // mais jamais le texte saisi.
    const type = String(element.getAttribute("type") || "text").toLowerCase();
    if (type === "checkbox" || type === "radio") return;
    element.setAttribute("value", "");
    element.removeAttribute("placeholder");
    element.value = "";
    return;
  }
  if (balise === "textarea") {
    element.textContent = "";
    element.removeAttribute("placeholder");
    return;
  }
  if (balise === "select") {
    masquerNoeudsTexte(element);
    return;
  }
  // contenteditable
  masquerNoeudsTexte(element);
}

// Masque en place la copie « racine » (un arbre détaché). Retourne le nombre de zones masquées.
export function masquerCopie(racine, { noms = [] } = {}) {
  if (!racine || typeof racine.querySelectorAll !== "function") return 0;
  let n = 0;
  const prives = new Set(racine.querySelectorAll(SELECTEURS_PRIVES));
  if (typeof racine.matches === "function" && racine.matches(SELECTEURS_PRIVES)) prives.add(racine);
  for (const element of prives) {
    masquerNoeudsTexte(element);
    griser(element);
    for (const media of element.querySelectorAll?.(SELECTEURS_MEDIAS) ?? []) masquerMedia(media);
    for (const champ of element.querySelectorAll?.(SELECTEURS_SAISIE) ?? []) masquerChamp(champ);
    if (element.matches?.(SELECTEURS_MEDIAS)) masquerMedia(element);
    n += 1;
  }
  for (const champ of racine.querySelectorAll(SELECTEURS_SAISIE)) {
    masquerChamp(champ);
    n += 1;
  }
  for (const media of racine.querySelectorAll(SELECTEURS_MEDIAS)) {
    masquerMedia(media);
  }
  nettoyerTextesRestants(racine, noms);
  return n;
}

function sansAccent(texte) {
  return Array.from(texte, (c) => c.normalize("NFD")[0].toLocaleLowerCase("fr"));
}

const estLettre = (c) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

function trouver(botte, aiguille, depart) {
  for (let i = depart; i <= botte.length - aiguille.length; i += 1) {
    let j = 0;
    while (j < aiguille.length && botte[i + j] === aiguille[j]) j += 1;
    if (j === aiguille.length) return i;
  }
  return -1;
}

// Remplace par des « x » tout nom de la liste (prénom, nom, organisme…), sans égard aux
// accents ni aux majuscules, quand il forme un mot entier.
export function masquerNomsConnus(texte, noms) {
  if (!noms?.length || !texte) return texte;
  const sortie = Array.from(texte);
  const base = sansAccent(texte);
  let change = false;
  for (const nom of noms) {
    const cible = sansAccent(String(nom));
    if (cible.length < 3) continue;
    let index = trouver(base, cible, 0);
    while (index >= 0) {
      if (!estLettre(base[index - 1]) && !estLettre(base[index + cible.length])) {
        for (let i = index; i < index + cible.length; i += 1) {
          if (estLettre(sortie[i])) sortie[i] = "x";
        }
        change = true;
      }
      index = trouver(base, cible, index + cible.length);
    }
  }
  return change ? sortie.join("") : texte;
}

// Filet de sécurité : même hors des zones marquées, un courriel, un numéro, une adresse
// ou un jeton ne doivent pas apparaître dans l’image.
export function nettoyerTextesRestants(racine, noms = []) {
  const pile = [racine];
  while (pile.length) {
    const noeud = pile.pop();
    if (noeud.nodeType === TEXTE) {
      const avant = noeud.data;
      if (/\S/.test(avant)) {
        const apres = masquerNomsConnus(retirerDonneesPersonnelles(avant, { numeros: false })
          .replace(/\((?:courriel|téléphone|numéro|adresse|code postal|jeton|id|omis)\)/g, "xxxxxxxx"), noms);
        if (apres !== avant) noeud.data = apres;
      }
      continue;
    }
    if (noeud.nodeType !== ELEMENT) continue;
    const balise = String(noeud.tagName || "").toLowerCase();
    if (balise === "style" || balise === "script") continue;
    for (const enfant of Array.from(noeud.childNodes || [])) pile.push(enfant);
  }
}
