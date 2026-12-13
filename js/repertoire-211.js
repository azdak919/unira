/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Ressources : une seule liste, tirée du répertoire du 211. Les fiches viennent de /api/ressources-211
   (même domaine) : le navigateur ne contacte jamais le 211, qui ne voit donc pas qui cherche quoi.
   Les rubriques d’une fiche ne sont remplies qu’avec les champs du 211 ; sans donnée, la rubrique n’existe pas. */

import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { htmlBoutonCarte, htmlBoutonCopier } from "./lieu.js";
import { echapper, formaterDateLongue } from "./texte.js";
import { placerMaconnerie } from "./maconnerie.js";
import { chargerMaterialWebClassique } from "./bibliotheques.js";
import { ouvrirFeuille } from "./feuille.js";


const PAR_PAGE = 12;
const LARGE = "(min-width: 48rem) and (min-height: 32rem)";
// Valeur de repli de l’importateur quand la fiche n’a pas d’heures : ce n’est pas une donnée.
const HORAIRE_ABSENT = /^voir la fiche du 211$/i;

let etat = "inconnu"; // inconnu, chargement, pret, absent
let repertoire = null;
let affichees = PAR_PAGE;
let ecouteurs = false;
let recherche = "";
let precis = new Set();

/**
 * Filtres fins, lus dans le texte des fiches du 211 (heures, commentaires, clientèle, frais) :
 * jamais une étiquette inventée. Une puce n’apparaît que si au moins une fiche y répond.
 * Au Québec : déjeuner = matin, dîner = midi, souper = soir. Les groupes se combinent (ET),
 * les puces d’un même groupe s’additionnent (OU), comme sur les répertoires de type 211 ou findhelp.
 */
export const FILTRES_PRECIS_211 = Object.freeze([
  { id: "dejeuner", groupe: "Quoi ?", libelle: "Déjeuner", motif: /\b(petits?[- ])?d[eé]jeuners?\b/i },
  { id: "diner", groupe: "Quoi ?", libelle: "Dîner", motif: /\bd[iî]ners?\b/i },
  { id: "souper", groupe: "Quoi ?", libelle: "Souper", motif: /\bsoupers?\b/i },
  // La catégorie du 211 (BM-6500.6500), plus les fiches qui parlent de douches ou de lessive ; elle n’a pas sa propre puce.
  { id: "hygiene", groupe: "Quoi ?", libelle: "Se laver, faire sa lessive", categorie: "Hygiène et douches", motif: /\bdouches?\b|se laver|buanderie|lessive|laveuse|hygi[eè]ne/i },
  { id: "depannage", groupe: "Quoi ?", libelle: "Paniers de nourriture et épicerie", motif: /d[eé]pannage|paniers?|[eé]picerie|comptoir alimentaire|banque alimentaire/i },
  // « Hommes et femmes » s’adresse à tout le monde : ni l’une ni l’autre puce.
  { id: "hommes", groupe: "Pour qui ?", libelle: "Hommes", motif: /(?!)/, teste: (texte) => /\bhommes?\b/i.test(texte) && !/\bfemmes?\b/i.test(texte), champs: ["public", "nom"] },
  { id: "femmes", groupe: "Pour qui ?", libelle: "Femmes", motif: /(?!)/, teste: (texte) => /\bfemmes?\b/i.test(texte) && !/\bhommes?\b/i.test(texte), champs: ["public", "nom"] },
  { id: "familles", groupe: "Pour qui ?", libelle: "Familles et enfants", motif: /famille|enfants?|parents?/i, champs: ["public", "nom"] },
  { id: "jeunes", groupe: "Pour qui ?", libelle: "Jeunes", motif: /\bjeunes?\b|adolescent|\b1[2-8] ?(à|-) ?(2[0-9]|3[0-5]) ans/i, champs: ["public", "nom"] },
  { id: "aines", groupe: "Pour qui ?", libelle: "Aînés", motif: /a[iî]n[eé]s?|65 ans|personnes [aâ]g[eé]es/i, champs: ["public", "nom"] },
  { id: "immigrants", groupe: "Pour qui ?", libelle: "Personnes immigrantes", motif: /immigr|r[eé]fugi[eé]|nouveaux? arrivants?|demandeurs? d.asile/i, champs: ["public", "nom"] },
  { id: "autochtones", groupe: "Pour qui ?", libelle: "Autochtones", motif: /autochtone|premi[eè]res? nations?|inuits?|m[eé]tis/i, champs: ["public", "nom"] },
  { id: "semaine", groupe: "Quand ?", libelle: "En semaine", motif: /\b(lun|mar|mer|jeu|ven)\b|\b(lundi|mardi|mercredi|jeudi|vendredi)s?\b|en semaine|7 jours|24 ?h ?\/ ?24/i, champs: ["horaire"] },
  { id: "fin-semaine", groupe: "Quand ?", libelle: "Fin de semaine", motif: /\b(sam|samedi|dim|dimanche)\b|7 jours|fin de semaine|lun-dim|lundi au dimanche|24 ?h ?\/ ?24/i, champs: ["horaire"] },
  // Matin, après-midi, soir : lus dans les plages « 9 h-16 h » de l’horaire (une fermeture à 18 h n’est pas du soir).
  { id: "matin", groupe: "Quand ?", libelle: "Matin", motif: /\bmatin|avant-midi/i, teste: (texte) => plagesHoraire(texte).some(([debut]) => debut < 11), champs: ["horaire"] },
  { id: "apres-midi", groupe: "Quand ?", libelle: "Après-midi", motif: /apr[eè]s-midi/i, teste: (texte) => plagesHoraire(texte).some(([debut, fin]) => debut < 17 && fin > 13), champs: ["horaire"] },
  { id: "soir", groupe: "Quand ?", libelle: "Soir ou nuit", motif: /\bsoir|\bnuit|24 ?h ?\/ ?24|24 heures/i, teste: (texte) => plagesHoraire(texte).some(([debut, fin]) => fin > 19 || debut >= 18), champs: ["horaire"] },
  { id: "sans-rdv", groupe: "Comment ?", libelle: "Sans rendez-vous", motif: /sans (rendez-vous|rdv)|accueil libre|aucun rendez-vous|pas (besoin )?de rendez-vous|se pr[eé]senter (sur place|directement)|pr[eé]sentez-vous|sur place, sans/i },
  { id: "gratuit", groupe: "Comment ?", libelle: "Gratuit", motif: /gratuit|aucuns? frais|sans frais|aucun co[uû]t|sans co[uû]t|\b0 ?\$/i, champs: ["frais", "avis", "apporter"] },
]);

const CHAMPS_PRECIS = ["nom", "horaire", "avis", "public", "apporter", "frais"];

/** Coordonnées de la fiche, si l’importateur les a : la carte n’a pas à chercher l’adresse. */
export function coordonnees211(r) {
  const lat = Number(r?.lat);
  const lon = Number(r?.lon);
  return r?.lat != null && r?.lon != null && Number.isFinite(lat) && Number.isFinite(lon) ? { lat: String(lat), lon: String(lon) } : {};
}

/**
 * « Voir sur la carte » d’une fiche 211 : avec ses coordonnées, ou une adresse qui a un numéro.
 * Une fiche réduite à la ville (adresse confidentielle, service à domicile) n’a pas de bouton :
 * la carte ne montrerait que « Carte indisponible ».
 */
export function boutonCarte211(r) {
  const coordonnees = coordonnees211(r);
  if (!coordonnees.lat && !/\d/.test(String(r?.lieu || ""))) return "";
  return htmlBoutonCarte({ nom: r.nom, adresse: r.lieu, ...coordonnees });
}

export function repond211(r, filtre) {
  if (filtre.categorie && categoriesDe(r).includes(filtre.categorie)) return true;
  if (!filtre.motif) return false;
  const champs = filtre.champs || CHAMPS_PRECIS;
  const texte = champs.map((champ) => r?.[champ] || "").join(" \n ");
  return filtre.motif.test(texte) || Boolean(filtre.teste?.(texte));
}

const HEURE_211 = String.raw`(\d{1,2})\s?h(?:\s?(\d{2}))?|midi|minuit`;
const PLAGE_211 = new RegExp(String.raw`(${HEURE_211})\s?(?:-|–|à)\s?(${HEURE_211})`, "gi");
const SEULE_211 = new RegExp(HEURE_211, "gi");

function valeurHeure(texte) {
  const t = texte.toLowerCase();
  if (t === "midi") return 12;
  if (t === "minuit") return 24;
  const m = /(\d{1,2})\s?h(?:\s?(\d{2}))?/.exec(t);
  return m ? Number(m[1]) + Number(m[2] || 0) / 60 : NaN;
}

/** Plages d’ouverture lues dans un horaire : « 9 h-16 h », « 11 h 30 à 13 h », « 22 h-7 h » (nuit, finit le lendemain). Une heure seule compte pour une heure. */
export function plagesHoraire(texte) {
  const plages = [];
  const reste = String(texte || "").replace(PLAGE_211, (tout, debut, _h1, _m1, fin) => {
    const a = valeurHeure(debut);
    let b = valeurHeure(fin);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      if (b <= a) b += 24;
      plages.push([a, b]);
    }
    return " ";
  });
  for (const m of reste.matchAll(SEULE_211)) {
    const a = valeurHeure(m[0]);
    if (Number.isFinite(a)) plages.push([a, a + 1]);
  }
  return plages;
}

const PREFIXE_CATEGORIE = "cat:";

/** Les catégories des fiches deviennent les premiers choix de « Quoi ? » (plus de rangée à part). */
function filtreCategorie(nom) {
  return { id: `${PREFIXE_CATEGORIE}${nom}`, groupe: "Quoi ?", libelle: nom, categorie: nom };
}

function filtreParId(id) {
  if (id.startsWith(PREFIXE_CATEGORIE)) return filtreCategorie(id.slice(PREFIXE_CATEGORIE.length));
  return FILTRES_PRECIS_211.find((filtre) => filtre.id === id) || null;
}

/** Les filtres qui ont au moins une fiche, avec leur nombre : les catégories d’abord, puis les filtres lus dans le texte. */
export function filtresPrecisPresents(ressources) {
  // Une catégorie reprise par un filtre en mots simples (« Se laver… ») n’a pas de puce à elle.
  const reprises = new Set(FILTRES_PRECIS_211.map((filtre) => filtre.categorie).filter(Boolean));
  return [...categories211(ressources).filter((nom) => !reprises.has(nom)).map(filtreCategorie), ...FILTRES_PRECIS_211]
    .map((filtre) => ({ ...filtre, nombre: (ressources || []).filter((r) => repond211(r, filtre)).length }))
    .filter((filtre) => filtre.nombre > 0);
}

function passePrecis(r, choisis) {
  if (!choisis?.size) return true;
  const groupes = new Map();
  for (const id of choisis) {
    const filtre = filtreParId(id);
    if (!filtre) continue;
    if (!groupes.has(filtre.groupe)) groupes.set(filtre.groupe, []);
    groupes.get(filtre.groupe).push(filtre);
  }
  return [...groupes.values()].every((liste) => liste.some((filtre) => repond211(r, filtre)));
}

/** Les fiches chargées : la mini-liste par texto s’y réfère. */
export function catalogue211() {
  return repertoire?.ressources || [];
}

/** Les catégories qui existent dans les fiches, jamais une liste écrite à la main. */
export function categoriesDe(r) {
  return r.categories?.length ? r.categories : [r.categorie].filter(Boolean);
}

export function categories211(ressources) {
  return [...new Set((ressources || []).flatMap(categoriesDe))].sort((a, b) => a.localeCompare(b, "fr"));
}

function phraseHoraires(role) {
  return role === "intervenant"
    ? "Les horaires changent : appelez avant d’y envoyer la personne."
    : "Les horaires changent : appelle avant d’y aller.";
}

function boutonAppel211() {
  return `<button type="button" class="btn btn-discret btn-avec-icone ressources-211" data-composer-numero="211" data-appel-nom="211"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.6 3.5 9 3l1.7 4.2-1.9 1.4a11 11 0 0 0 5.6 5.6l1.4-1.9L20 13.9l-.5 2.4a2.5 2.5 0 0 1-2.5 2c-7.2 0-13-5.8-13-13a2.5 2.5 0 0 1 2.6-1.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Appeler le 211</span></button>`;
}

/** La page : l’emplacement où le répertoire se peint. `mini` : cases de mini-liste (intervenant, avec un usager choisi). */
export function sectionRepertoire211({ role = "membre", mini = false } = {}) {
  return `<section class="repertoire-211" data-repertoire-211 data-role="${echapper(role)}"${mini ? " data-mini-liste" : ""} aria-label="Ressources">${contenu(role)}</section>`;
}

function contenu(role) {
  if (etat === "absent") {
    return `<p class="notice">${role === "intervenant" ? "Le répertoire n’est pas disponible pour l’instant. Composez le 211." : "Le répertoire n’est pas disponible pour l’instant. Appelle le 211, on te dirigera."}</p><div class="actions">${boutonAppel211()}</div>`;
  }
  if (etat !== "pret") return `<p class="meta" role="status">Chargement des ressources…</p>`;
  return `<div class="ressources-haut">
    <div class="ressources-recherche">
      <div class="field"><label class="sr-only" for="recherche-211">Chercher une ressource</label><input id="recherche-211" type="search" data-filtre-211 placeholder="Nom, quartier, service" value="${echapper(recherche)}" autocomplete="off" ${SANS_GESTIONNAIRE}></div>
    </div>
    ${htmlFiltresPrecis()}
  </div>
  <div class="ressources-ligne"><p class="meta ressources-compte" role="status" aria-live="polite" data-compte-211></p>${boutonAppel211()}</div>
  <p class="meta">${phraseHoraires(role)}</p>
  <div class="pile pres-liste cartes-maconnerie" data-liste-211></div>
  <div class="actions"><button type="button" class="btn" data-plus-211 hidden>Voir plus</button></div>
  <p class="meta ressources-credit">${echapper(phraseCredit())}</p>`;
}

// « Effacer les filtres » suit les choix, sans repeindre les puces (le focus reste).
function majAffiner(section) {
  const effacer = section.querySelector("[data-precis-effacer]");
  if (effacer) effacer.disabled = !precis.size && !recherche;
}

// Les filtres, en questions (Quoi ? Pour qui ? Quand ? Comment ?), toujours visibles. Rien de coché : tout s’affiche.
function htmlFiltresPrecis() {
  const presents = filtresPrecisPresents(repertoire?.ressources);
  if (!presents.length) return "";
  const groupes = [...new Set(presents.map((filtre) => filtre.groupe))];
  const lignes = groupes.map((groupe) => `<div class="affiner-groupe"><p class="affiner-titre" id="affiner-${sansAccents(groupe).replace(/\W+/g, "-")}">${echapper(groupe)}</p><md-chip-set aria-labelledby="affiner-${sansAccents(groupe).replace(/\W+/g, "-")}">${presents.filter((filtre) => filtre.groupe === groupe).map((filtre) => `<md-filter-chip label="${echapper(filtre.libelle)} (${filtre.nombre})" data-precis="${echapper(filtre.id)}"${precis.has(filtre.id) ? " selected" : ""}></md-filter-chip>`).join("")}</md-chip-set></div>`).join("");
  return `<section class="ressources-affiner" aria-label="Filtres"><div class="affiner-corps">${lignes}<button type="button" class="btn btn-discret btn-avec-icone" data-precis-effacer${precis.size || recherche ? "" : " disabled"}><svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Réinitialiser les filtres</span></button></div></section>`;
}

function phraseCredit() {
  const date = /^\d{4}-\d{2}-\d{2}/.exec(repertoire.genere_le || "")?.[0];
  return `Fiches : Centre d’information et de référence (CIR) Québec et régions, 211${date ? `. Mises à jour le ${formaterDateLongue(date)}` : ""}.`;
}

// « Aide alimentaire - famille 418-555-0100 poste 227 » → libellé, numéro affiché, poste, lien tel:.
export function decouperTelephone(texte) {
  const brut = String(texte || "").trim();
  const m = /\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})(\s*(?:poste|p\.|#)\s*\d+)?/i.exec(brut);
  if (!m) return { libelle: brut, numero: "", poste: "", href: "" };
  return {
    libelle: brut.slice(0, m.index).replace(/[\s:–-]+$/, "").trim(),
    numero: `${m[1]} ${m[2]}-${m[3]}`,
    poste: (m[4] || "").trim(),
    href: `tel:+1${m[1]}${m[2]}${m[3]}`,
  };
}

function rubrique(titre, valeur) {
  return valeur ? `<div><dt>${titre}</dt><dd>${echapper(valeur)}</dd></div>` : "";
}

/* Ponctuation propre, sans rien inventer : espaces en double, espaces avant « . , ; : », « . ; » ou « ; . »,
   points-virgules ou virgules en fin de texte ou juste avant des points de suspension. */
/** « 9 h 30-16 h » → « 9 h 30-16 h 00 » : une heure s’écrit toujours avec ses minutes. « 24 h/24 » reste tel quel. */
export function heuresAvecMinutes(texte) {
  return String(texte ?? "").replace(/\b([01]?\d|2[0-3]) ?h(\d{2})\b/g, "$1\u00a0h\u00a0$2").replace(/\b([01]?\d|2[0-3]) ?h(?![\s\u00a0]?\d)(?![a-zA-ZÀ-ÿ])(?! ?\/ ?24| sur 24)/g, "$1\u00a0h\u00a000");
}

export function ponctuationPropre(texte) {
  let t = String(texte || "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s+([.,;:!?])/g, "$1");
  t = t.replace(/([.;])\s*[;,]\s*/g, "$1 ").replace(/,\s*;\s*/g, "; ");
  t = t.replace(/[;,]\s*(?=…|\.\.\.)/g, " ");
  t = t.replace(/[;,:]+$/, "");
  return t.trim();
}

/* Adresse sur une ligne, sans « Canada », sans la province répétée et sans le nom du lieu ou de l’organisme en tête. */
export function adresseCourte(lieu, nom = "") {
  let parties = String(lieu || "").split(",").map((p) => p.trim()).filter(Boolean);
  parties = parties.map((p) => p.replace(/\bcanada\b,?\s*/i, "").trim()).filter(Boolean);
  const mots = (t) => String(t).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
  const nomMots = mots(nom);
  while (parties.length > 1 && nomMots && (nomMots.includes(mots(parties[0])) || mots(parties[0]).includes(nomMots)) && !/\d/.test(parties[0])) parties.shift();
  // « 305, rue Racine » → « 305, rue Racine » gardé ; province QC retirée si la ville est là.
  parties = parties.map((p) => p.replace(/\bQC\b\s*/g, "").trim()).filter(Boolean);
  return ponctuationPropre(parties.join(", ")).replace(/,\s*,/g, ",");
}

/** Aperçu de la fiche : le numéro et la rue, puis la ville. Sans nom d’édifice, ni province, ni code postal. */
export function adresseApercu(lieu, nom = "") {
  let parties = adresseCourte(lieu, nom).split(",").map((p) => p.trim()).filter(Boolean);
  const rue = parties.findIndex((p) => /^\d/.test(p));
  if (rue > 0) parties = parties.slice(rue);
  parties = parties.filter((p) => !/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i.test(p));
  return parties.join(", ");
}

/** Aperçu de l’horaire : la première phrase, la plus utile (« Lun-jeu 9 h 30-16 h 00 ») ; le reste est dans les détails. */
export function horaireApercu(horaire) {
  const net = heuresAvecMinutes(ponctuationPropre(horaire));
  const premiere = net.split(/\s*;\s*|\.\s+(?=[A-ZÀ-Ý])/)[0].replace(/\.$/, "").trim();
  return premiere || net;
}

function lignesTexte(texte) {
  return ponctuationPropre(texte).split(/\s*;\s*|\.\s+(?=[A-ZÀ-Ý])/).map((l) => l.replace(/\.$/, "").trim()).filter(Boolean);
}

const ICONES_211 = {
  heures: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  adresse: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.25"/>',
  autobus: '<rect x="5" y="3.5" width="14" height="14" rx="2.5"/><path d="M5 11h14M8.5 21l1.5-3.5M15.5 21 14 17.5"/><circle cx="8.5" cy="14.2" r="0.8"/><circle cx="15.5" cy="14.2" r="0.8"/>',
  pourqui: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.8a3 3 0 0 1 0 5.4M17 13.8a5.5 5.5 0 0 1 3.5 5.2"/>',
  apporter: '<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  cout: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.5c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8 0 2.6 5 1.3 5 3.9 0 1.1-1.1 1.8-2.5 1.8-1.1 0-2-.4-2.5-1.2M12 6.8v1.5M12 15.8v1.5"/>',
};

function icone211(nom) {
  return `<svg class="detail-211-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES_211[nom]}</svg>`;
}

function sectionDetail(icone, titre, contenu) {
  if (!contenu) return "";
  return `<section class="detail-211-section"><h3>${icone211(icone)}<span>${titre}</span></h3><ul class="detail-211-liste">${contenu}</ul></section>`;
}

function listeLignes(texte) {
  return lignesTexte(texte).map((l) => `<li>${echapper(l)}</li>`).join("");
}

function boutonAppelerInterne(r, tel, classe = "btn primary") {
  if (!tel.numero) return "";
  // Le numéro reste visible : on peut aussi le composer d’un autre téléphone que celui d’Unira.
  return `<button type="button" class="${classe} btn-avec-icone btn-appeler" data-composer-numero="${echapper(tel.numero)}" data-appel-nom="${echapper(r.nom)}" aria-label="Appeler ${echapper(r.nom)} au ${echapper(tel.numero)}${tel.poste ? `, ${echapper(tel.poste)}` : ""}">${ICONE_TEL}<span>${echapper(tel.numero)}${tel.poste ? ` <span class="poste-211">${echapper(tel.poste)}</span>` : ""}</span></button>`;
}

const ICONE_TEL = '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.6 3.5 9 3l1.7 4.2-1.9 1.4a11 11 0 0 0 5.6 5.6l1.4-1.9L20 13.9l-.5 2.4a2.5 2.5 0 0 1-2.5 2c-7.2 0-13-5.8-13-13a2.5 2.5 0 0 1 2.6-1.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

export function detailsRessource211(r) {
  const tel = decouperTelephone(r.telephone);
  const horaire = HORAIRE_ABSENT.test(String(r.horaire || "").trim()) ? "" : heuresAvecMinutes(r.horaire);
  const adresse = adresseCourte(r.lieu, r.nom);
  const copie = adresse
    ? `<button type="button" class="btn btn-discret detail-211-copier" data-copier="${echapper(adresse)}">Copier l’adresse</button>`
    : "";
  const adresseContenu = adresse ? `<li data-prive>${echapper(adresse)}</li><li class="detail-211-copier-ligne">${copie}</li>` : "";
  const telNote = [tel.libelle, tel.poste].filter(Boolean).map(ponctuationPropre).filter(Boolean).join(", ");
  const maj = /^\d{4}-\d{2}-\d{2}/.exec(r.maj || "")?.[0];
  return `<div class="detail-211-tete">
      <h2 id="details-211-titre">${echapper(r.nom)}</h2>
      <span class="pill pill-cours">${echapper(r.categorie)}</span>
      <div class="detail-211-actions">${boutonAppelerInterne(r, tel)}${boutonCarte211(r)}</div>
      ${telNote ? `<p class="meta">${echapper(telNote)}</p>` : ""}
    </div>
    ${sectionDetail("heures", "Heures", listeLignes(horaire))}
    ${sectionDetail("adresse", "Adresse", adresseContenu)}
    ${sectionDetail("autobus", "Autobus", listeLignes(r.acces))}
    ${sectionDetail("pourqui", "Pour qui", listeLignes(r.public))}
    ${sectionDetail("apporter", "À apporter", listeLignes(r.apporter))}
    ${sectionDetail("cout", "Coût", listeLignes(r.frais))}
    <p class="meta detail-211-credit">Fiche : Centre d’information et de référence (CIR) Québec et régions, 211${maj ? `. Mise à jour le ${echapper(formaterDateLongue(maj))}` : ""}.</p>`;
}

export function carte211(r, { choix = false } = {}) {
  const tel = decouperTelephone(r.telephone);
  const horaire = HORAIRE_ABSENT.test(String(r.horaire || "").trim()) ? "" : horaireApercu(r.horaire);
  const adresse = adresseApercu(r.lieu, r.nom);
  const caseChoix = choix
    ? `<label class="ligne-choix"><input type="checkbox" name="ressource" value="${echapper(r.id)}" form="mini-liste"> Inclure dans la mini-liste</label>`
    : "";
  return `<article class="panel ressource-carte ressource-compacte">
    <div class="ressource-entete"><h3>${echapper(r.nom)}</h3><span class="pill pill-cours">${echapper(r.categorie)}</span></div>
    ${adresse ? `<p class="ressource-adresse" data-prive>${echapper(adresse)}</p>` : ""}
    ${horaire ? `<p class="ressource-heures">${echapper(horaire)}</p>` : ""}
    <div class="ressource-actions">${boutonAppelerInterne(r, tel)}${boutonCarte211(r)}</div>
    <button type="button" class="ressource-details-lien" data-details-211="${echapper(r.id ?? r.num ?? r.nom)}" aria-haspopup="dialog">Voir les détails</button>
    ${caseChoix}
  </article>`;
}

function sansAccents(texte) {
  return String(texte || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filtrer211(ressources, recherche, categorie, choisis = new Set()) {
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  return ressources.filter((r) => {
    if (categorie && !categoriesDe(r).includes(categorie)) return false;
    if (!passePrecis(r, choisis)) return false;
    if (!mots.length) return true;
    const texte = sansAccents([r.nom, r.lieu, r.public, r.secteurs, r.categorie, r.acces].join(" "));
    return mots.every((mot) => texte.includes(mot));
  });
}

function peindreListe(section) {
  const liste = section.querySelector("[data-liste-211]");
  if (!liste) return;
  const role = section.dataset.role || "membre";
  const trouvees = filtrer211(repertoire.ressources, recherche, "", precis);
  liste.innerHTML = trouvees.slice(0, affichees).map((r) => carte211(r, { choix: section.hasAttribute("data-mini-liste") })).join("")
    || `<p class="empty-state">${role === "intervenant" ? "Aucune ressource ne correspond. Essayez un autre mot, ou composez le 211." : "Aucune ressource ne correspond. Essaie un autre mot, ou appelle le 211."}</p>`;
  // Large : les détails sont ouverts. Petit écran : fiche résumée, détails au toucher.
  if (window.matchMedia(LARGE).matches) liste.querySelectorAll("details").forEach((d) => { d.open = true; });
  const compte = section.querySelector("[data-compte-211]");
  const choix = [...precis].map((id) => filtreParId(id)?.libelle).filter(Boolean);
  if (compte) compte.textContent = `${trouvees.length} ressource${trouvees.length > 1 ? "s" : ""}${choix.length ? ` : ${choix.join(", ")}` : ""}`;
  const plus = section.querySelector("[data-plus-211]");
  if (plus) plus.hidden = trouvees.length <= affichees;
  placerMaconnerie(liste.parentElement || document);
}

function peindre() {
  const section = document.querySelector("[data-repertoire-211]");
  if (!section) return;
  section.innerHTML = contenu(section.dataset.role || "membre");
  if (etat === "pret") peindreListe(section);
  // Les puces collent sous l’en-tête, quelle qu’en soit la hauteur.
  const entete = document.querySelector(".admin-header");
  if (entete) section.style.setProperty("--haut-entete", `${entete.offsetHeight}px`);
}

function brancherEcouteurs() {
  if (ecouteurs) return;
  ecouteurs = true;
  document.addEventListener("input", (event) => {
    if (!event.target.closest?.("[data-filtre-211]")) return;
    recherche = event.target.value || "";
    affichees = PAR_PAGE;
    const section = event.target.closest("[data-repertoire-211]");
    if (section) { peindreListe(section); majAffiner(section); }
  });
  document.addEventListener("keydown", (event) => {
    // La recherche ne doit jamais envoyer un formulaire.
    if (event.key === "Enter" && event.target.closest?.("[data-filtre-211]")) event.preventDefault();
  });
  document.addEventListener("click", (event) => {
    const section = event.target.closest?.("[data-repertoire-211]");
    const fin = event.target.closest?.("md-filter-chip[data-precis]");
    if (fin && section) {
      if (fin.selected) precis.add(fin.dataset.precis);
      else precis.delete(fin.dataset.precis);
      affichees = PAR_PAGE;
      peindreListe(section);
      majAffiner(section);
      return;
    }
    if (event.target.closest?.("[data-precis-effacer]") && section) {
      precis = new Set();
      recherche = "";
      const champ = section.querySelector("[data-filtre-211]");
      if (champ) champ.value = "";
      section.querySelectorAll("md-filter-chip[data-precis]").forEach((p) => { p.selected = false; });
      affichees = PAR_PAGE;
      peindreListe(section);
      majAffiner(section);
      return;
    }
    const details = event.target.closest?.("[data-details-211]");
    if (details && repertoire) {
      const r = repertoire.ressources.find((item) => String(item.id ?? item.num ?? item.nom) === details.getAttribute("data-details-211"));
      const zone = document.getElementById("details-211-corps");
      if (r && zone) {
        zone.innerHTML = detailsRessource211(r);
        ouvrirFeuille(document, "details-211", chargerPuces);
      }
      return;
    }
    const bouton = event.target.closest?.("[data-plus-211]");
    if (!bouton || !section) return;
    affichees += PAR_PAGE;
    peindreListe(section);
  });
}

let materiel = null;
function chargerPuces() {
  materiel ??= chargerMaterialWebClassique();
  return materiel;
}

// Appelée après chaque rendu : charge une seule fois, puis repeint la section si elle est à l’écran.
export async function preparerRepertoire211() {
  if (!document.querySelector("[data-repertoire-211]")) return;
  brancherEcouteurs();
  await chargerPuces();
  if (etat === "pret" || etat === "absent") {
    affichees = PAR_PAGE;
    peindre();
    return;
  }
  if (etat === "chargement") return;
  etat = "chargement";
  try {
    const reponse = await fetch("/api/ressources-211", { credentials: "same-origin", headers: { Accept: "application/json" } });
    const corps = reponse.ok ? await reponse.json() : null;
    if (corps?.disponible && Array.isArray(corps.ressources) && corps.ressources.length) {
      repertoire = corps;
      etat = "pret";
    } else {
      etat = "absent";
    }
  } catch {
    etat = "absent";
  }
  peindre();
}
