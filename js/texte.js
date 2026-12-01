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

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/** Date pour l’écran : « lundi 30 novembre », avec l’année seulement si elle diffère de l’année courante. */
export function dateLisible(iso, aujourdhui = "") {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!morceaux) return String(iso ?? "");
  const [, annee, mois, jour] = morceaux;
  const date = new Date(Date.UTC(Number(annee), Number(mois) - 1, Number(jour)));
  const memeAnnee = String(aujourdhui).slice(0, 4) === annee;
  const base = `${Number(jour) === 1 ? "1er" : Number(jour)} ${MOIS[Number(mois) - 1]}`;
  return memeAnnee ? `${JOURS[date.getUTCDay()]} ${base}` : `${base} ${annee}`;
}

/** Heure pour l’écran : « 16 h » ou « 14 h 30 ». */
export function heureLisible(heure) {
  const [heures, minutes] = String(heure).split(":");
  return minutes === "00" ? `${Number(heures)} h` : `${Number(heures)} h ${minutes}`;
}

export function momentLisible(date, heure, aujourdhui = "") {
  const jour = dateLisible(date, aujourdhui);
  return heure ? `${jour} à ${heureLisible(heure)}` : jour;
}

export function extrait(texte, max = 110) {
  const propre = String(texte ?? "").replace(/\s+/g, " ").trim();
  if (propre.length <= max) return propre;
  const coupe = propre.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:!?…]+$/, "");
  return `${coupe}…`;
}
