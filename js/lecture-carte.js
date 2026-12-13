/*
 * Lecture de la date d’expiration sur la photo d’une pièce, sur le téléphone (page /numeriser).
 * Tesseract.js (Apache-2.0), hébergé par Unira dans vendor/tesseract/, lit le texte de la photo ;
 * ce module n’en garde que la date d’expiration. Le texte lu (nom, numéro…) ne quitte jamais le
 * téléphone : seule la date part, chiffrée avec la photo, et l’ordinateur la propose à vérifier.
 * Module sans donnée, lisible sans session.
 */

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « 2032-04 » → « avril 2032 (2032-04) » ; « 2028-05-31 » → « 31 mai 2028 (2028-05-31) ». */
export function libelleExpiration(valeur) {
  const m = String(valeur || "").match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return "";
  const mois = MOIS[Number(m[2]) - 1];
  if (!mois) return "";
  return `${m[3] ? `${Number(m[3])} ` : ""}${mois} ${m[1]} (${valeur})`;
}

/** Erreurs de lecture courantes près des chiffres : O → 0, I ou l → 1, S → 5, B → 8. */
function corrigerChiffres(texte) {
  return String(texte || "")
    .replace(/(?<=\d)[OoQD]|[OoQD](?=\d)/g, "0")
    .replace(/(?<=\d)[Il|!]|[Il|!](?=\d)/g, "1")
    .replace(/(?<=\d)S|S(?=\d)/g, "5")
    .replace(/(?<=\d)B|B(?=\d)/g, "8");
}

/**
 * La date d’expiration lue dans le texte d’une pièce, ou "" si rien de sûr.
 * precision : « mois » (AAAA-MM, carte RAMQ) ou « jour » (AAAA-MM-JJ) ; « aucune » ne lit rien.
 * Une date retenue est à venir (pas avant le mois en cours) et à moins de 15 ans. Près du mot « EXP »
 * (« Expiration », « Exp. »), elle passe devant ; sinon, la plus lointaine (la date de naissance et la
 * date de délivrance sont passées).
 */
export function lireExpiration(texte, precision = "mois", aujourdhui = "") {
  if (precision !== "mois" && precision !== "jour") return "";
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(aujourdhui) ? aujourdhui : new Date().toISOString().slice(0, 10);
  const anneeCourante = Number(jour.slice(0, 4));
  const moisCourant = jour.slice(0, 7);
  const propre = corrigerChiffres(texte).replace(/[‐-―]/g, "-");
  const motif = /(?<![\d])(20\d{2})\s?[-/. ]?\s?(0[1-9]|1[0-2])(?:\s?[-/. ]?\s?(0[1-9]|[12]\d|3[01]))?(?![\d])/g;
  const candidats = [];
  for (const m of propre.matchAll(motif)) {
    const annee = Number(m[1]);
    if (annee > anneeCourante + 15) continue;
    const valeurMois = `${m[1]}-${m[2]}`;
    if (valeurMois < moisCourant) continue;
    const avant = propre.slice(Math.max(0, m.index - 24), m.index);
    candidats.push({ mois: valeurMois, jour: m[3] ? `${valeurMois}-${m[3]}` : "", exp: /EXP/i.test(avant) });
  }
  const utiles = candidats.filter((c) => (precision === "mois" ? true : Boolean(c.jour)));
  if (!utiles.length) return "";
  utiles.sort((a, b) => Number(b.exp) - Number(a.exp) || (b.jour || b.mois).localeCompare(a.jour || a.mois));
  return precision === "mois" ? utiles[0].mois : utiles[0].jour;
}
