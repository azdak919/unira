/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Le « où » d’un rendez-vous, partout pareil : le lieu, « Au téléphone » ou « En ligne ». */

const LONGUEUR_COURTE = 36;

/** « CLSC de la Haute-Ville, local 2, Québec » → « CLSC de la Haute-Ville » ; « 120, rue des Berges, bureau 2 » → « 120, rue des Berges ». */
export function lieuCourt(lieu) {
  const morceaux = String(lieu || "").split(",").map((morceau) => morceau.trim()).filter(Boolean);
  if (!morceaux.length) return "";
  const texte = /^\d+[a-z]?$/i.test(morceaux[0]) && morceaux[1] ? `${morceaux[0]}, ${morceaux[1]}` : morceaux[0];
  if (texte.length <= LONGUEUR_COURTE) return texte;
  const coupe = texte.slice(0, LONGUEUR_COURTE).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "");
  return `${coupe}…`;
}

/** Où a lieu l’événement. `court` garde le premier morceau du lieu (aperçus, listes). */
export function ouEvenement(evenement, { court = false } = {}) {
  const lieu = String(evenement?.lieu || "").trim();
  if (/^(au|par) t[ée]l[ée]phone/i.test(lieu)) return "Au téléphone";
  if (/^(en ligne|en visio|visioconf)/i.test(lieu) || (!lieu && evenement?.visio)) return "En ligne";
  return court ? lieuCourt(lieu) : lieu;
}

/**
 * Mode de rencontre : « personne », « mixte » (en personne, virtuel possible) ou « virtuel ».
 * Déduit du lieu et du lien vidéo ; un champ `mode` enregistré a priorité.
 */
export const MODES_RENCONTRE = [
  ["personne", "En personne"],
  ["mixte", "En personne, virtuel possible"],
  ["virtuel", "Virtuel"],
];

export function modeRencontre(evenement) {
  const enregistre = evenement?.mode;
  if (MODES_RENCONTRE.some(([id]) => id === enregistre)) return enregistre;
  const lieu = String(evenement?.lieu || "").trim();
  if (/^(au|par) t[ée]l[ée]phone/i.test(lieu)) return "telephone";
  if (/^(en ligne|en visio|visioconf)/i.test(lieu)) return "virtuel";
  if (!lieu && evenement?.visio) return "virtuel";
  return evenement?.visio ? "mixte" : "personne";
}

export function libelleModeRencontre(evenement) {
  const mode = modeRencontre(evenement);
  return MODES_RENCONTRE.find(([id]) => id === mode)?.[1] || "";
}

/** Une pastille par statut : « mixte » donne « En personne » et « Virtuel possible ». */
const PASTILLES_MODE = {
  personne: [["personne", "En personne"]],
  mixte: [["personne", "En personne"], ["virtuel-possible", "Virtuel possible"]],
  virtuel: [["virtuel", "Virtuel"]],
};

export function pastillesModeRencontre(evenement) {
  if (evenement?.type === "echeance") return [];
  return PASTILLES_MODE[modeRencontre(evenement)] || [];
}

const echapperAttr = (texte) => String(texte).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Les pastilles de mode, groupées ; chaîne vide s’il n’y en a pas. */
export function htmlModeRencontre(evenement, { statut = "" } = {}) {
  const pastilles = pastillesModeRencontre(evenement);
  if (!pastilles.length && !statut) return "";
  // `statut` : une pastille déjà composée (« À confirmer »…), rangée avec les autres.
  return `<span class="modes-rencontre">${pastilles
    .map(([id, libelle]) => `<span class="mode-rencontre" data-mode="${echapperAttr(id)}">${echapperAttr(libelle)}</span>`)
    .join("")}${statut}</span>`;
}
