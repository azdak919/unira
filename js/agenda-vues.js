/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Agenda : vue Liste par défaut (aujourd’hui d’abord, puis un groupe par jour),
   Semaine et Mois en second. Construit sur place plutôt qu’avec une bibliothèque :
   voir docs/agenda.md (poids sur 3G, lecteur d’écran, Material Web). */

import { echapper, formaterHeure } from "./texte.js";
import { libelleModeRencontre, ouEvenement } from "./lieu-texte.js";

export const MODES_AGENDA = [
  ["liste", "Liste"],
  ["semaine", "Semaine"],
  ["mois", "Mois"],
];

const JOURS_LONG = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function enUtc(iso) {
  const [annee, mois, jour] = String(iso).split("-").map(Number);
  return new Date(Date.UTC(annee, mois - 1, jour));
}

function versIso(date) {
  return date.toISOString().slice(0, 10);
}

export function decalerJours(iso, jours) {
  const date = enUtc(iso);
  date.setUTCDate(date.getUTCDate() + jours);
  return versIso(date);
}

/** Lundi de la semaine qui contient la date : la semaine commence le lundi (Québec). */
export function lundiDe(iso) {
  const date = enUtc(iso);
  return decalerJours(iso, -((date.getUTCDay() + 6) % 7));
}

export function joursSemaine(iso) {
  const lundi = lundiDe(iso);
  return Array.from({ length: 7 }, (_, i) => decalerJours(lundi, i));
}

/** « lundi 7 décembre » (avec l’année si elle diffère de la référence). */
export function dateLongue(iso, reference = "") {
  const date = enUtc(iso);
  const jour = date.getUTCDate() === 1 ? "1er" : String(date.getUTCDate());
  const annee = reference && reference.slice(0, 4) !== iso.slice(0, 4) ? ` ${iso.slice(0, 4)}` : "";
  return `${JOURS_LONG[date.getUTCDay()]} ${jour} ${MOIS_LONG[date.getUTCMonth()]}${annee}`;
}

/** Titre d’un jour : « Aujourd’hui », « Demain » ou le jour de la semaine, puis la date. */
export function titreJour(iso, reference) {
  const longue = dateLongue(iso, reference);
  if (iso === reference) return { principal: "Aujourd’hui", date: longue };
  if (iso === decalerJours(reference, 1)) return { principal: "Demain", date: longue };
  return { principal: longue.charAt(0).toLocaleUpperCase("fr-CA") + longue.slice(1), date: "" };
}

export function libelleSemaine(iso, reference = "") {
  const jours = joursSemaine(iso);
  const debut = enUtc(jours[0]);
  const fin = enUtc(jours[6]);
  const memeMois = debut.getUTCMonth() === fin.getUTCMonth();
  const premier = debut.getUTCDate() === 1 ? "1er" : String(debut.getUTCDate());
  const dernier = fin.getUTCDate() === 1 ? "1er" : String(fin.getUTCDate());
  const annee = reference && reference.slice(0, 4) !== jours[6].slice(0, 4) ? ` ${jours[6].slice(0, 4)}` : "";
  return memeMois
    ? `Du ${premier} au ${dernier} ${MOIS_LONG[fin.getUTCMonth()]}${annee}`
    : `Du ${premier} ${MOIS_LONG[debut.getUTCMonth()]} au ${dernier} ${MOIS_LONG[fin.getUTCMonth()]}${annee}`;
}

function cleTri(evenement) {
  // Une échéance sans heure passe en premier dans sa journée.
  return `${evenement.date}T${evenement.heure || "00:00"}`;
}

export function trierEvenements(evenements) {
  return [...evenements].sort((a, b) => cleTri(a).localeCompare(cleTri(b)) || String(a.titre).localeCompare(String(b.titre), "fr-CA"));
}

/** Les jours à partir de la référence, chacun avec ses éléments dans l’ordre de l’heure. */
export function grouperParJour(evenements, reference, { passes = false } = {}) {
  const groupes = new Map();
  const choisis = trierEvenements(evenements.filter((evenement) => (passes ? evenement.date < reference : evenement.date >= reference)));
  if (passes) choisis.reverse();
  for (const evenement of choisis) {
    if (!groupes.has(evenement.date)) groupes.set(evenement.date, []);
    groupes.get(evenement.date).push(evenement);
  }
  return [...groupes].map(([date, liste]) => ({ date, evenements: liste }));
}

/** Rendez-vous ou Échéance : une icône ET un mot, jamais la couleur seule. */
export function htmlGenre(type, icone) {
  const echeance = type === "echeance";
  return `<span class="agenda-genre ${echeance ? "agenda-genre-echeance" : "agenda-genre-rdv"}">${icone(echeance ? "echeance" : "rendezvous")}<span>${echeance ? "Échéance" : "Rendez-vous"}</span></span>`;
}

export function htmlModesAgenda(mode) {
  const boutons = MODES_AGENDA.map(([id, libelle]) => (
    `<button type="button" class="agenda-mode" id="agenda-mode-${id}" data-agenda-mode="${id}" aria-pressed="${id === mode ? "true" : "false"}">${libelle}</button>`
  )).join("");
  return `<div class="agenda-modes" role="group" aria-label="Affichage">${boutons}</div>`;
}

function heureOuJournee(evenement) {
  return evenement.heure ? formaterHeure(evenement.heure) : "Toute la journée";
}

export function idRangee(evenement) {
  return `agenda-ev-${String(evenement.id).replace(/[^\w-]/g, "")}`;
}

/**
 * Une ligne de la liste : l’heure, le titre, l’endroit, le genre. Elle ouvre la fiche par-dessus la page,
 * ou, avec `href`, mène à l’agenda (aperçus hors de l’agenda).
 */
export function htmlRangee(evenement, { icone, choisi = "", href = "", court = false } = {}) {
  // « CLSC · CLSC, local 2 » se lit mal : le lieu seul suffit quand il nomme déjà l’organisme.
  const organisme = String(evenement.organisme || "");
  const endroit = ouEvenement(evenement, { court });
  const distance = endroit === "En ligne" || endroit === "Au téléphone";
  const lieu = !organisme || distance || endroit.startsWith(organisme) ? endroit : [organisme, endroit].filter(Boolean).join(" · ");
  const mode = evenement.type === "echeance" ? "" : libelleModeRencontre(evenement);
  const classes = ["agenda-rangee"];
  if (evenement.type === "echeance") classes.push("agenda-rangee-echeance");
  if (choisi && choisi === evenement.id) classes.push("choisi");
  const contenu = `<span class="agenda-heure">${echapper(heureOuJournee(evenement))}</span>
    <span class="agenda-rangee-texte"><strong>${echapper(evenement.titre)}</strong>${lieu ? `<span class="meta agenda-ou" data-prive>${echapper(lieu)}</span>` : ""}${mode ? `<span class="mode-rencontre">${echapper(mode)}</span>` : ""}</span>
    ${htmlGenre(evenement.type, icone)}`;
  if (href) return `<li><a class="${classes.join(" ")}" id="${idRangee(evenement)}-apercu" href="${echapper(href)}">${contenu}</a></li>`;
  return `<li><button type="button" class="${classes.join(" ")}" id="${idRangee(evenement)}" data-agenda-ouvrir="${echapper(evenement.id)}" data-agenda-date="${echapper(evenement.date)}">
    ${contenu}
  </button></li>`;
}

/**
 * Aperçu « Prochains rendez-vous » hors de l’agenda : même présentation que la liste
 * (un groupe par jour ; heure, titre, lieu), et « Voir plus » si la page défilerait.
 */
export function htmlProchainsAgenda({ evenements, reference, icone, href, id, tout = false, vide }) {
  const groupes = grouperParJour(evenements, reference);
  if (!groupes.length) return `<p class="empty-state">${echapper(vide)}</p>`;
  const sections = groupes.map(({ date, evenements: liste }) => {
    const titre = enteteJour(date, reference, "h3");
    const idTitre = `${id}-${titre.id}`;
    return `<section class="agenda-groupe" data-apercu-groupe aria-labelledby="${idTitre}">${titre.html.replace(`id="${titre.id}"`, `id="${idTitre}"`)}<ul class="agenda-rangees">${liste.map((evenement) => htmlRangee(evenement, { icone, href: href(evenement) })).join("")}</ul></section>`;
  }).join("");
  return `<div class="agenda-liste agenda-apercu-liste" id="${echapper(id)}" data-apercu-liste data-tout="${tout ? "1" : "0"}">${sections}</div>
    <button type="button" class="btn agenda-apercu-plus" id="${echapper(id)}-plus" data-apercu-plus="${echapper(id)}" aria-expanded="${tout ? "true" : "false"}" aria-controls="${echapper(id)}"${tout ? "" : " hidden"}>${tout ? "Voir moins" : "Voir plus"}</button>`;
}

function enteteJour(date, reference, niveau = "h2") {
  const titre = titreJour(date, reference);
  const id = `agenda-jour-${date}`;
  return { id, html: `<${niveau} class="agenda-jour-titre" id="${id}">${echapper(titre.principal)}${titre.date ? ` <span class="agenda-jour-date">${echapper(titre.date)}</span>` : ""}</${niveau}>` };
}

/**
 * Vue Liste. `carte(evenement)` rend la fiche complète d’aujourd’hui (avec « Rejoindre la rencontre »).
 * Les jours suivants sont des lignes qui ouvrent la fiche par-dessus la page.
 */
export function htmlListeAgenda({ evenements, reference, carte, icone, choisi = "", vide, avecPasses = false }) {
  const aujourdhui = trierEvenements(evenements.filter((evenement) => evenement.date === reference));
  const entete = enteteJour(reference, reference);
  const blocAujourdhui = `<section class="agenda-groupe agenda-groupe-aujourdhui" aria-labelledby="${entete.id}">${entete.html}
    <div class="pile">${aujourdhui.map(carte).join("") || `<p class="empty-state">${echapper(vide.aujourdhui)}</p>`}</div></section>`;
  const suite = grouperParJour(evenements, decalerJours(reference, 1)).map(({ date, evenements: liste }) => {
    const titre = enteteJour(date, reference);
    return `<section class="agenda-groupe" aria-labelledby="${titre.id}">${titre.html}<ul class="agenda-rangees">${liste.map((evenement) => htmlRangee(evenement, { icone, choisi })).join("")}</ul></section>`;
  }).join("");
  const passes = avecPasses ? grouperParJour(evenements, reference, { passes: true }) : [];
  const blocPasses = passes.length
    ? `<details class="replie agenda-passes"><summary>Passés</summary><div class="replie-corps">${passes.map(({ date, evenements: liste }) => {
      const titre = enteteJour(date, reference, "h3");
      return `<section class="agenda-groupe" aria-labelledby="${titre.id}">${titre.html}<ul class="agenda-rangees">${liste.map((evenement) => htmlRangee(evenement, { icone, choisi })).join("")}</ul></section>`;
    }).join("")}</div></details>`
    : "";
  return `<div class="agenda-liste">${blocAujourdhui}${suite || `<p class="empty-state">${echapper(vide.avenir)}</p>`}${blocPasses}</div>`;
}

/** Vue Semaine : sept jours, du lundi au dimanche, chacun avec ses lignes. */
export function htmlSemaineAgenda({ evenements, jour, reference, icone, choisi = "" }) {
  const jours = joursSemaine(jour);
  const colonnes = jours.map((date) => {
    const liste = trierEvenements(evenements.filter((evenement) => evenement.date === date));
    const utc = enUtc(date);
    const classes = ["agenda-semaine-jour"];
    if (date === reference) classes.push("aujourdhui");
    if (utc.getUTCDay() === 0 || utc.getUTCDay() === 6) classes.push("fin-de-semaine");
    const titre = `${JOURS_COURT[utc.getUTCDay()]} ${utc.getUTCDate()}`;
    const marque = date === reference ? ` <span class="agenda-marque-jour">Aujourd’hui</span>` : "";
    return `<li class="${classes.join(" ")}"><h3 class="agenda-semaine-titre" aria-label="${echapper(dateLongue(date, reference))}"><span aria-hidden="true">${echapper(titre)}</span>${marque}</h3>${liste.length ? `<ul class="agenda-rangees">${liste.map((evenement) => htmlRangee(evenement, { icone, choisi })).join("")}</ul>` : `<p class="agenda-semaine-vide">—</p>`}</li>`;
  }).join("");
  return `<ol class="agenda-semaine" aria-label="${echapper(libelleSemaine(jour, reference))}">${colonnes}</ol>`;
}

/** Barre de navigation commune à Semaine et Mois. */
export function htmlNavAgenda({ libelle, precedent, suivant, unite, icone }) {
  return `<div class="agenda-barre"><p class="agenda-periode" aria-live="polite">${echapper(libelle)}</p><div class="agenda-nav">
    <button type="button" class="btn btn-avec-icone" data-agenda-aller="${echapper(precedent)}">${icone("precedent")}<span class="sr-only">${echapper(unite)} </span>Précédent</button>
    <button type="button" class="btn" data-agenda-aujourdhui="1">Aujourd’hui</button>
    <button type="button" class="btn btn-avec-icone" data-agenda-aller="${echapper(suivant)}"><span class="sr-only">${echapper(unite)} </span>Suivant${icone("suivant")}</button>
  </div></div>`;
}
