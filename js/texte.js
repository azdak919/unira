/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison. */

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

const NBSP = "\u00a0";

/** Typographie française : espace insécable avant : ; ! ? et » , après «, entre un nombre et son unité,
    et autour de « à » devant une heure. Ainsi, une ligne ne commence jamais par un deux-points. */
export function typographie(texte) {
  return String(texte ?? "")
    .replace(/[ \u202f]+([:;!?»])/g, `${NBSP}$1`)
    .replace(/(«)[ \u202f]+/g, `$1${NBSP}`)
    .replace(/(\d) (min|h|km|%|\$)(?![\p{L}\d])/gu, `$1${NBSP}$2`)
    .replace(/ (à) (\d)/g, `${NBSP}$1${NBSP}$2`);
}

/** Applique la typographie aux seuls nœuds de texte d’un fragment HTML (pas aux balises ni aux attributs). */
export function typographierHtml(html) {
  return String(html ?? "").split(/(<[^>]*>)/).map((morceau) => (morceau.startsWith("<") ? morceau : typographie(morceau))).join("");
}

/** Adresse affichée : coupure possible après @ ou un point, jamais au milieu d’un mot. */
export function formaterAdresse(adresse) {
  const protegee = echapper(adresse).replace(/-/g, "\u2011");
  return `<span class="adr">${protegee.replace(/@/g, "@<wbr>").replace(/\./g, ".<wbr>")}</span>`;
}

export function formaterHeure(heure) {
  const [heures, minutes = "00"] = String(heure).split(":");
  // Toujours les minutes : « 9 h 00 », « 9 h 30 » (choix de Charles, le 10 décembre 2026 ; l’OQLF admet les deux).
  return `${Number(heures)}\u00a0h\u00a0${String(minutes).padStart(2, "0")}`;
}

const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS_COURT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

let jourReference = "";

/** Date du scénario, pour écrire « aujourd’hui » ou « demain » au lieu d’une date brute. */
export function ancrerAffichage(iso) {
  jourReference = String(iso || "");
}

function decalerIso(iso, jours) {
  const morceaux = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return "";
  const date = new Date(Date.UTC(Number(morceaux[1]), Number(morceaux[2]) - 1, Number(morceaux[3]) + jours));
  const mois = String(date.getUTCMonth() + 1).padStart(2, "0");
  const jour = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${mois}-${jour}`;
}

function relatif(iso, reference) {
  if (!reference) return "";
  if (iso === reference) return "aujourd’hui";
  if (iso === decalerIso(reference, 1)) return "demain";
  if (iso === decalerIso(reference, -1)) return "hier";
  return "";
}

export function formaterMoment(date, heure, reference) {
  const brut = String(date ?? "");
  const morceaux = brut.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) {
    const jour = brut.replace(/(\d{4})-(\d{2})-(\d{2})/g, "$1\u2011$2\u2011$3");
    if (!heure) return jour;
    return `${jour} à ${formaterHeure(heure)}`;
  }
  const iso = `${morceaux[1]}-${morceaux[2]}-${morceaux[3]}`;
  const ref = reference === undefined ? jourReference : String(reference || "");
  const proche = relatif(iso, ref);
  let base = proche;
  if (!base) {
    const utc = new Date(Date.UTC(Number(morceaux[1]), Number(morceaux[2]) - 1, Number(morceaux[3])));
    const annee = Number(morceaux[1]);
    const anneeRef = ref ? Number(ref.slice(0, 4)) : NaN;
    const avecAnnee = !Number.isFinite(anneeRef) || annee !== anneeRef ? ` ${annee}` : "";
    base = `${JOURS_COURT[utc.getUTCDay()]} ${Number(morceaux[3])} ${MOIS_COURT[Number(morceaux[2]) - 1] || ""}${avecAnnee}`;
  }
  if (!heure) return base;
  return `${base} à ${formaterHeure(heure)}`;
}

export function formaterAvecArticle(date, heure, reference) {
  const texte = formaterMoment(date, heure, reference);
  if (/^(aujourd’hui|demain|hier)\b/.test(texte)) return texte;
  return `le ${texte}`;
}

export function formaterJusqua(date, reference) {
  const texte = formaterMoment(date, "", reference);
  if (/^(aujourd’hui|demain|hier)$/.test(texte)) return `jusqu’à ${texte}`;
  return `jusqu’au ${texte}`;
}

export function formaterTitreJour(date, reference) {
  const texte = formaterMoment(date, "", reference);
  if (!texte) return "";
  return texte.charAt(0).toLocaleUpperCase("fr-CA") + texte.slice(1);
}

export function formaterDateCourte(date) {
  const morceaux = String(date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return String(date ?? "");
  return `${Number(morceaux[3])} ${MOIS_COURT[Number(morceaux[2]) - 1] || ""}`;
}

export function formaterDateLongue(date, heure) {
  const morceaux = String(date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!morceaux) return formaterMoment(date, heure);
  const jour = Number(morceaux[3]) === 1 ? "1er" : String(Number(morceaux[3]));
  const base = `${jour} ${MOIS_LONG[Number(morceaux[2]) - 1] || ""} ${morceaux[1]}`;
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

/* Adresse de correspondance, écrite comme une adresse civique : le code Unira est le numéro
   d’appartement. Une seule source pour l’écran, la copie, les attestations et le courriel.
   Un champ par valeur : adresse (numéro et rue), ville, codePostal. Selon Postes Canada, la
   deuxième ligne se lit « Québec (Québec)  G1R 4S7 » (deux espaces avant le code postal). */
export const FORMAT_CODE_POSTAL = /^[A-CEGHJ-NPRSTVXY]\d[A-CEGHJ-NPRSTV-Z] \d[A-CEGHJ-NPRSTV-Z]\d$/;

export function lignesAdresse(personne) {
  let rue = String(personne?.adresse ?? "").trim();
  let ville = String(personne?.ville ?? "").trim();
  const codePostal = String(personne?.codePostal ?? "").trim().toUpperCase();
  if (!ville) {
    // Données gardées avant la séparation des champs : « 120, rue des Berges, Québec ».
    const morceaux = rue.split(",").map((morceau) => morceau.trim()).filter(Boolean);
    ville = morceaux.length > 2 ? morceaux.pop() : "";
    rue = morceaux.join(", ");
  }
  const appartement = personne?.code ? `, app. ${personne.code}` : "";
  const deuxieme = [ville ? `${ville} (Québec)` : "", codePostal].filter(Boolean).join("  ");
  return [`${rue}${appartement}`, deuxieme].filter(Boolean);
}

/** Une ligne d’adresse prête pour l’écran : rien ne se coupe dans « U‑1042 » ni dans « G1R 4S7 », l’écart avant le code postal reste visible. */
export function htmlLigneAdresse(ligne) {
  return echapper(ligne)
    .replace(/-/g, "\u2011")
    .replace("app. ", "app.\u00a0")
    .replace(/ {2}/, "\u00a0\u00a0")
    .replace(/([A-Z]\d[A-Z]) (\d[A-Z]\d)$/, "$1\u00a0$2");
}

/** Libellé d’étiquette, jamais utilisé comme nom d’un contact. */
export const LIBELLE_PERSONNE_CONFIANCE = "Personne de confiance";

/** Étiquette discrète, à placer près du vrai nom, pas en titre. */
export function htmlEtiquetteConfiance() {
  return `<span class="etiquette-confiance">${LIBELLE_PERSONNE_CONFIANCE}</span>`;
}

/** Accord de l’article devant le nom d’un organisme, pour dire « à la Maison des Berges ». */
const ORGANISMES_FEMININS = /^(maison|clinique|halte|table|résidence|auberge|fondation|équipe)\b/i;
const ORGANISMES_MASCULINS = /^(centre|office|organisme|service|comité|secours|bureau|conseil|foyer|refuge|clsc|cisss|ciusss|chsld|cab)\b/i;
// Noms propres qui se disent sans article : « à Lauberivière ».
const ORGANISMES_SANS_ARTICLE = /^(lauberivière)\b/i;

export function articleOrganisme(nom, article) {
  if (article) {
    const propre = String(article).toLowerCase().replace(/’/g, "'");
    if (propre === "les") return "les";
    if (propre === "le") return "le";
    if (propre === "l" || propre === "l'") return "l";
    return "la";
  }
  const n = String(nom || "").trim();
  const prefixe = n.match(/^(les|la|le)\s+/i) || n.match(/^(l['’])/i);
  if (prefixe) {
    const mot = prefixe[1].toLowerCase().replace("’", "'");
    if (mot === "les") return "les";
    if (mot === "la") return "la";
    if (mot.startsWith("l'")) return "l";
    return "le";
  }
  if (ORGANISMES_SANS_ARTICLE.test(n)) return "";
  if (ORGANISMES_MASCULINS.test(n)) return "le";
  if (ORGANISMES_FEMININS.test(n)) return "la";
  return "la";
}

// Élision devant une voyelle : « l’Office », « l’Aide juridique ».
function articleElide(nom, article) {
  const art = articleOrganisme(nom, article);
  const appellation = nomSansArticle(nom) || nom;
  return (art === "le" || art === "la") && /^[aeiouyàâäéèêëîïôöùûü]/i.test(appellation) ? "l" : art;
}

function nomSansArticle(nom) {
  return String(nom || "").trim().replace(/^(les|la|le)\s+/i, "").replace(/^(l['’])/i, "");
}

/** « de la Maison des Berges », « du Centre … », « de l’Office … », « des … ». */
export function deLOrganisme(nom, options = {}) {
  const brut = String(nom || "").trim();
  if (!brut) return "de l’organisme";
  const art = articleElide(brut, options.article);
  const appellation = nomSansArticle(brut) || brut;
  if (art === "") return `de ${appellation}`;
  if (art === "le") return `du ${appellation}`;
  if (art === "les") return `des ${appellation}`;
  if (art === "l") return `de l’${appellation}`;
  return `de la ${appellation}`;
}

/** « à la Maison des Berges », « au Centre … », « vers la Maison des Berges ». */
export function aLOrganisme(nom, options = {}) {
  const brut = String(nom || "").trim();
  if (!brut) return options.capitale ? "À l’organisme" : "à l’organisme";
  const art = articleElide(brut, options.article);
  const appellation = nomSansArticle(brut) || brut;
  const vers = options.preposition === "vers";
  let phrase;
  if (art === "") phrase = `${vers ? "vers" : "à"} ${appellation}`;
  else if (vers) {
    if (art === "le") phrase = `vers le ${appellation}`;
    else if (art === "les") phrase = `vers les ${appellation}`;
    else if (art === "l") phrase = `vers l’${appellation}`;
    else phrase = `vers la ${appellation}`;
  } else if (art === "le") phrase = `au ${appellation}`;
  else if (art === "les") phrase = `aux ${appellation}`;
  else if (art === "l") phrase = `à l’${appellation}`;
  else phrase = `à la ${appellation}`;
  return options.capitale ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : phrase;
}
