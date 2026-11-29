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

export function formaterArgent(montant, afficherCentimes = true) {
  const nombre = Number(montant);
  if (!Number.isFinite(nombre)) return "—";
  const negatif = nombre < 0;
  const valeur = Math.round(Math.abs(nombre) * 100) / 100;
  const [entier, decimales] = valeur.toFixed(2).split(".");
  const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const signe = negatif ? "−" : "";
  if (!afficherCentimes && decimales === "00") return `${signe}${groupe}\u00a0$`;
  return `${signe}${groupe},${decimales}\u00a0$`;
}

export function formaterMontantSigne(montant) {
  const texte = formaterArgent(montant);
  if (Number(montant) > 0) return `+${texte}`;
  return texte;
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

export function extrait(texte, max = 110) {
  const propre = String(texte ?? "").replace(/\s+/g, " ").trim();
  if (propre.length <= max) return propre;
  const coupe = propre.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:!?…]+$/, "");
  return `${coupe}…`;
}
