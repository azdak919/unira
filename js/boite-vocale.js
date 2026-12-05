/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Messagerie vocale : les messages laissés au numéro de la personne, avec leur transcription.
   La liste elle-même se dessine dans telephone.js (onglet Messagerie vocale).
   - On y arrive par l’onglet du Téléphone, ou en composant 1 (comme sur un
     cellulaire) ou son propre numéro, puis Appeler.
   - La transcription est automatique : les mots dont le moteur doute sont soulignés, et ce qu’il
     n’a pas compris est marqué « inaudible ». Dans le texte source, [[mot]] marque un doute et
     [[inaudible]] un passage non compris.
   - L’audio et le texte appartiennent à la personne : l’équipe d’accompagnement voit seulement
     qu’un message existe, jamais son contenu. Dans la démo, les messages sont des exemples. */

import { echapper } from "./texte.js";

/** Découpe une transcription : texte sûr, mots incertains, passages inaudibles. */
export function segmentsTranscription(texte) {
  const segments = [];
  const motif = /\[\[([^\]]*)\]\]/g;
  let depart = 0;
  let trouve;
  const source = String(texte || "");
  while ((trouve = motif.exec(source))) {
    if (trouve.index > depart) segments.push({ genre: "sur", texte: source.slice(depart, trouve.index) });
    const contenu = trouve[1].trim();
    segments.push(contenu.toLowerCase() === "inaudible" || !contenu
      ? { genre: "inaudible", texte: "" }
      : { genre: "incertain", texte: contenu });
    depart = motif.lastIndex;
  }
  if (depart < source.length) segments.push({ genre: "sur", texte: source.slice(depart) });
  return segments;
}

export function htmlTranscription(texte) {
  return segmentsTranscription(texte).map((segment) => {
    if (segment.genre === "incertain") return `<mark class="mot-incertain" title="Mot incertain">${echapper(segment.texte)}</mark>`;
    if (segment.genre === "inaudible") return `<span class="passage-inaudible">(inaudible)</span>`;
    return echapper(segment.texte);
  }).join("");
}

/** Transcription en texte simple (lecteur d’écran, copie) : les doutes sont dits. */
export function texteTranscription(texte) {
  return segmentsTranscription(texte).map((segment) => {
    if (segment.genre === "incertain") return `${segment.texte} (incertain)`;
    if (segment.genre === "inaudible") return "(inaudible)";
    return segment.texte;
  }).join("");
}

export function aDesDoutes(texte) {
  return segmentsTranscription(texte).some((segment) => segment.genre !== "sur");
}

/** Le numéro composé mène-t-il à la boîte vocale ? 1 seul, ou son propre numéro. */
export function composeBoiteVocale(numero, numeroPersonne) {
  const chiffres = (valeur) => String(valeur || "").replace(/\D/g, "");
  const compose = chiffres(numero);
  if (!compose) return false;
  return compose === "1" || (chiffres(numeroPersonne).length >= 7 && compose === chiffres(numeroPersonne));
}
