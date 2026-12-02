/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak. */

const ECHAPPEMENTS = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ECHAPPEMENTS[caractere]);
}

/** Adresse affichée : coupure possible après @ ou un point, jamais au milieu d’un mot. */
export function formaterAdresse(adresse) {
  const protegee = echapper(adresse).replace(/-/g, "\u2011");
  return `<span class="adr">${protegee.replace(/@/g, "@<wbr>").replace(/\./g, ".<wbr>")}</span>`;
}

export function formaterHeure(heure) {
  const [heures, minutes] = String(heure).split(":");
  return `${Number(heures)}\u00a0h\u00a0${minutes}`;
}

export function formaterMoment(date, heure) {
  const jour = String(date ?? "").replace(/(\d{4})-(\d{2})-(\d{2})/g, "$1\u2011$2\u2011$3");
  if (!heure) return jour;
  return `${jour} à ${formaterHeure(heure)}`;
}

const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function formaterDateCourte(date) {
  const morceaux = String(date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return String(date ?? "");
  return `${Number(morceaux[3])} ${MOIS_COURT[Number(morceaux[2]) - 1] || ""}`;
}

export function formaterDateLongue(date, heure) {
  const morceaux = String(date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return formaterMoment(date, heure);
  const base = `${Number(morceaux[3])} ${MOIS_LONG[Number(morceaux[2]) - 1] || ""} ${morceaux[1]}`;
  if (!heure) return base;
  return `${base} à ${formaterHeure(heure)}`;
}

export function retirerPrefixe(prefixe, libelle) {
  const texte = String(libelle ?? "").trim();
  const debut = String(prefixe ?? "").trim();
  if (!debut) return texte;
  const motif = new RegExp(`^${debut.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i");
  return texte.replace(motif, "");
}

export function extrait(texte, max = 110) {
  const propre = String(texte ?? "").replace(/\s+/g, " ").trim();
  if (propre.length <= max) return propre;
  const coupe = propre.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:!?…]+$/, "");
  return `${coupe}…`;
}
