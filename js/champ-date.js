/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Dates et heures à la québécoise, quelle que soit la langue du navigateur.
   Le champ date natif suit la langue de l’interface du navigateur (mm/dd/yyyy en anglais) et
   le champ heure, l’horloge de 12 heures (AM/PM). Ici :
   - la date s’écrit AAAA-MM-JJ (format numérique recommandé par l’OQLF), se lit en toutes
     lettres sous le champ (« jeudi 10 décembre 2026 ») et se choisit dans un petit calendrier
     qui commence le lundi ;
   - l’heure se choisit dans une liste aux quinze minutes (« 14 h 30 ») ;
   - la fin d’une rencontre se choisit comme dans Google Agenda : « 15 h 30 (1 h) ».
   La valeur envoyée reste la même qu’avant : AAAA-MM-JJ, HH:MM et la durée en minutes. */

import { echapper, formaterHeure } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const ENTETE = ["L", "M", "M", "J", "V", "S", "D"];
const ENTETE_LONG = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const DUREES = [15, 30, 45, 60, 90, 120, 180, 240];

const CALENDRIER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;

function deux(n) {
  return String(n).padStart(2, "0");
}

function versIso(date) {
  return `${date.getUTCFullYear()}-${deux(date.getUTCMonth() + 1)}-${deux(date.getUTCDate())}`;
}

function depuisIso(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return versIso(date) === iso ? date : null;
}

function aujourdhuiLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

/**
 * Ce qu’on a tapé, ramené à AAAA-MM-JJ : « 2026-12-10 », « 2026 12 10 », « 20261210 »,
 * ou « 10/12/2026 » (jour d’abord, à la québécoise). Vide si la date n’existe pas.
 */
export function normaliserDate(texte) {
  const brut = String(texte ?? "").trim();
  let m = brut.match(/^(\d{4})\D?(\d{1,2})\D?(\d{1,2})$/);
  if (m) {
    const iso = `${m[1]}-${deux(m[2])}-${deux(m[3])}`;
    return depuisIso(iso) ? iso : "";
  }
  m = brut.match(/^(\d{1,2})\D(\d{1,2})\D(\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${deux(m[2])}-${deux(m[1])}`;
    return depuisIso(iso) ? iso : "";
  }
  return "";
}

/** « jeudi 10 décembre 2026 », « vendredi 1er janvier 2027 ». */
export function dateEnLettres(iso) {
  const date = depuisIso(iso);
  if (!date) return "";
  const jour = date.getUTCDate();
  return `${JOURS[date.getUTCDay()]} ${jour === 1 ? "1er" : jour} ${MOIS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * Un mois, ramené à AAAA-MM : « 2027-01 », « 2027 1 », « 202701 », « 01/2027 ». Vide sinon.
 * Pour les pièces dont l’expiration ne porte que le mois et l’année (carte RAMQ : valide jusqu’au
 * dernier jour du mois inscrit).
 */
export function normaliserMois(texte) {
  const brut = String(texte ?? "").trim();
  let m = brut.match(/^(\d{4})\D?(\d{1,2})$/);
  if (!m) {
    const inverse = brut.match(/^(\d{1,2})\D(\d{4})$/);
    if (inverse) m = [brut, inverse[2], inverse[1]];
  }
  if (!m) return "";
  const mois = Number(m[2]);
  return mois >= 1 && mois <= 12 ? `${m[1]}-${deux(mois)}` : "";
}

/** « janvier 2027 ». */
export function moisEnLettres(valeur) {
  const m = String(valeur || "").match(/^(\d{4})-(\d{2})$/);
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${MOIS[Number(m[2]) - 1]} ${m[1]}` : "";
}

/**
 * « janvier 2027 (2027-01) » : le nom et le chiffre du mois, comme sur la carte. Beaucoup de
 * personnes ne font pas le lien entre « avril » et « 04 », alors qu’une carte RAMQ n’imprime que
 * « 2032 04 » (essai réel, 13 déc.).
 */
export function moisAvecChiffre(valeur) {
  const lettres = moisEnLettres(valeur);
  return lettres ? `${lettres} (${valeur})` : "";
}

/** Dernier jour du mois : « 2027-01 » → « 2027-01-31 ». */
export function finDuMois(valeur) {
  const m = String(valeur || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return "";
  return versIso(new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)));
}

const estMois = (champ) => champ?.dataset?.datePrecision === "mois";
const normaliser = (champ, texte) => (estMois(champ) ? normaliserMois(texte) : normaliserDate(texte));

function indice(valeur, precision = "jour") {
  if (precision === "mois") return moisAvecChiffre(valeur) || "Format : AAAA-MM";
  return dateEnLettres(valeur) || "Format : AAAA-MM-JJ";
}

/**
 * Le champ date. `attributs` passe tel quel à l’input (data-*, name…) ; l’id reste celui
 * de l’input, pour les étiquettes, le focus et les tests.
 */
export function htmlChampDate({ id, nom = "", valeur = "", libelle = "Date", facultatif = false, min = "", aujourdhui = "", attributs = "", etiquetteCachee = false, precision = "jour" } = {}) {
  const i = echapper(id);
  const mois = precision === "mois";
  const nomAttr = nom ? ` name="${echapper(nom)}"` : "";
  const aide = facultatif ? ` <span class="aide">Facultatif</span>` : "";
  const donnees = [min ? ` data-date-min="${echapper(min)}"` : "", aujourdhui ? ` data-aujourdhui="${echapper(aujourdhui)}"` : "", facultatif ? " data-date-facultative" : "", mois ? ` data-date-precision="mois"` : ""].join("");
  return `<div class="field champ-date" data-champ-date>
    <label for="${i}"${etiquetteCachee ? ' class="sr-only"' : ""}><span class="intitule">${echapper(libelle)}${aide}</span></label>
    <div class="champ-date-saisie">
      <input id="${i}"${nomAttr} type="text" inputmode="numeric" autocomplete="off" maxlength="${mois ? 7 : 10}" placeholder="${mois ? "AAAA-MM" : "AAAA-MM-JJ"}" value="${echapper(valeur)}" aria-describedby="${i}-lisible"${donnees} ${attributs} ${SANS_GESTIONNAIRE}>
      <button type="button" class="champ-date-ouvrir" popovertarget="${i}-calendrier" aria-label="Choisir dans le calendrier" title="Calendrier">${CALENDRIER}</button>
    </div>
    <p class="meta champ-date-lisible" id="${i}-lisible">${echapper(indice(valeur, precision))}</p>
    <div class="champ-date-calendrier" id="${i}-calendrier" popover data-pour="${i}" role="dialog" aria-label="${mois ? "Choisir le mois" : "Choisir la date"}"></div>
  </div>`;
}

/** Heures aux quinze minutes, de 6 h à 22 h ; une valeur hors de cette plage est gardée. */
export function heuresProposees(valeur = "") {
  const liste = [];
  for (let m = 6 * 60; m <= 22 * 60; m += 15) liste.push(`${deux(Math.floor(m / 60))}:${deux(m % 60)}`);
  if (/^\d{2}:\d{2}$/.test(valeur) && !liste.includes(valeur)) {
    liste.push(valeur);
    liste.sort();
  }
  return liste;
}

export function htmlChampHeure({ id, nom = "heure", valeur = "10:00", libelle = "Début", etiquetteCachee = false, fin = "" } = {}) {
  const options = heuresProposees(valeur).map((h) => `<option value="${h}"${h === valeur ? " selected" : ""}>${formaterHeure(h)}</option>`).join("");
  return `<div class="field champ-heure"><label for="${echapper(id)}"${etiquetteCachee ? ' class="sr-only"' : ""}><span class="intitule">${echapper(libelle)}</span></label><select id="${echapper(id)}" name="${echapper(nom)}"${fin ? ` data-heure-debut="${echapper(fin)}"` : ""} ${SANS_GESTIONNAIRE}>${options}</select></div>`;
}

/** « 1 h », « 30 min », « 1 h 30 ». */
export function dureeEnLettres(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${deux(m)}` : `${h} h`;
}

function ajouter(heure, minutes) {
  const [h, m] = String(heure || "10:00").split(":").map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${deux(Math.floor(total / 60))}:${deux(total % 60)}`;
}

/** Libellé d’une fin : « 15 h 30 (1 h 30) ». */
export function libelleFin(debut, minutes) {
  return `${formaterHeure(ajouter(debut, minutes))} (${dureeEnLettres(minutes)})`;
}

/** La fin, choisie comme dans Google Agenda ; la valeur envoyée est la durée en minutes. */
export function htmlChampFin({ id, nom = "duree", debut = "10:00", duree = 60, libelle = "Fin", etiquetteCachee = false } = {}) {
  const options = DUREES.map((d) => `<option value="${d}"${d === duree ? " selected" : ""}>${libelleFin(debut, d)}</option>`).join("");
  return `<div class="field champ-heure"><label for="${echapper(id)}"${etiquetteCachee ? ' class="sr-only"' : ""}><span class="intitule">${echapper(libelle)}</span></label><select id="${echapper(id)}" name="${echapper(nom)}" ${SANS_GESTIONNAIRE}>${options}</select></div>`;
}

function grille(pop, mois, choisie, aujourdhui, min) {
  const [annee, m] = mois.split("-").map(Number);
  const premier = new Date(Date.UTC(annee, m - 1, 1));
  const decalage = (premier.getUTCDay() + 6) % 7;
  const jours = new Date(Date.UTC(annee, m, 0)).getUTCDate();
  const cible = choisie && choisie.startsWith(mois) ? choisie : (aujourdhui.startsWith(mois) ? aujourdhui : `${mois}-01`);
  const cases = [];
  for (let i = 0; i < decalage; i += 1) cases.push(`<span class="cal-vide" aria-hidden="true"></span>`);
  for (let j = 1; j <= jours; j += 1) {
    const iso = `${mois}-${deux(j)}`;
    const attrs = [
      iso === choisie ? ` aria-pressed="true"` : ` aria-pressed="false"`,
      iso === aujourdhui ? ` aria-current="date"` : "",
      min && iso < min ? " disabled" : "",
      iso === cible ? "" : ` tabindex="-1"`,
    ].join("");
    cases.push(`<button type="button" class="cal-jour" data-cal-choisir="${iso}" aria-label="${dateEnLettres(iso)}"${attrs}>${j}</button>`);
  }
  const facultative = pop._champ?.hasAttribute("data-date-facultative");
  pop.dataset.mois = mois;
  pop.innerHTML = `<div class="cal-entete">
      <button type="button" class="cal-nav" data-cal-mois="-1" aria-label="Mois précédent">‹</button>
      <button type="button" class="cal-titre" data-cal-annees aria-live="polite" aria-label="${MOIS[m - 1]} ${annee}, choisir l’année">${MOIS[m - 1]} ${annee}<span class="cal-fleche" aria-hidden="true">▾</span></button>
      <button type="button" class="cal-nav" data-cal-mois="1" aria-label="Mois suivant">›</button>
    </div>
    <div class="cal-semaine" aria-hidden="true">${ENTETE.map((l, i) => `<span title="${ENTETE_LONG[i]}">${l}</span>`).join("")}</div>
    <div class="cal-jours" role="group" aria-label="${MOIS[m - 1]} ${annee}">${cases.join("")}</div>
    <div class="cal-pied"><button type="button" class="btn btn-lien" data-cal-choisir="${aujourdhui}">Aujourd’hui</button>${facultative ? `<button type="button" class="btn btn-lien" data-cal-choisir="">Effacer</button>` : ""}</div>`;
}

/*
 * Choisir l’année d’un coup (date de naissance, expiration lointaine), comme le sélecteur de
 * Material 3 : le titre ouvre la liste des années, une année ramène à la grille du même mois.
 */
function grilleAnnees(pop, mois, aujourdhui, min) {
  const [annee, m] = mois.split("-").map(Number);
  const courante = Number(aujourdhui.slice(0, 4));
  const premiere = Math.min(annee, courante - 110);
  const derniere = Math.max(annee, courante + 30);
  const anneeMin = min ? Number(min.slice(0, 4)) : 0;
  const cases = [];
  for (let a = premiere; a <= derniere; a += 1) {
    const attrs = [
      a === annee ? ` aria-pressed="true"` : ` aria-pressed="false" tabindex="-1"`,
      a === courante ? ` aria-current="date"` : "",
      a < anneeMin ? " disabled" : "",
    ].join("");
    cases.push(`<button type="button" class="cal-annee" data-cal-annee="${a}"${attrs}>${a}</button>`);
  }
  pop.dataset.mois = mois;
  pop.innerHTML = `<div class="cal-entete">
      <button type="button" class="cal-titre" data-cal-retour aria-label="${MOIS[m - 1]} ${annee}, revenir aux jours">${MOIS[m - 1]} ${annee}<span class="cal-fleche" aria-hidden="true">▴</span></button>
    </div>
    <div class="cal-annees" role="group" aria-label="Choisir l’année">${cases.join("")}</div>`;
  const choisie = pop.querySelector(".cal-annee[aria-pressed='true']");
  choisie?.scrollIntoView({ block: "center" });
  choisie?.focus();
}

/** Précision « mois » : les douze mois de l’année ; le titre (l’année) ouvre la liste des années. */
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function grilleMois(pop, mois, choisie, aujourdhui, min) {
  const annee = Number(mois.slice(0, 4));
  const cases = MOIS_COURTS.map((court, index) => {
    const valeur = `${annee}-${deux(index + 1)}`;
    const attrs = [
      valeur === choisie ? ` aria-pressed="true"` : ` aria-pressed="false"`,
      valeur === aujourdhui.slice(0, 7) ? ` aria-current="date"` : "",
      min && valeur < min.slice(0, 7) ? " disabled" : "",
      valeur === (choisie?.startsWith(String(annee)) ? choisie : mois) ? "" : ` tabindex="-1"`,
    ].join("");
    // Le chiffre en gros, le nom dessous : on retrouve le « 04 » imprimé sur la carte.
    return `<button type="button" class="cal-annee" data-cal-choisir="${valeur}" aria-label="${MOIS[index]} ${annee}, mois ${deux(index + 1)}"${attrs}><span class="cal-mois-chiffre">${deux(index + 1)}</span><span class="cal-mois-nom">${court}</span></button>`;
  });
  const facultative = pop._champ?.hasAttribute("data-date-facultative");
  pop.dataset.mois = mois;
  pop.innerHTML = `<div class="cal-entete">
      <button type="button" class="cal-nav" data-cal-mois="-12" aria-label="Année précédente">‹</button>
      <button type="button" class="cal-titre" data-cal-annees aria-live="polite" aria-label="${annee}, choisir l’année">${annee}<span class="cal-fleche" aria-hidden="true">▾</span></button>
      <button type="button" class="cal-nav" data-cal-mois="12" aria-label="Année suivante">›</button>
    </div>
    <div class="cal-annees cal-mois" role="group" aria-label="${annee}">${cases.join("")}</div>
    <div class="cal-pied"><button type="button" class="btn btn-lien" data-cal-choisir="${aujourdhui.slice(0, 7)}">Ce mois-ci</button>${facultative ? `<button type="button" class="btn btn-lien" data-cal-choisir="">Effacer</button>` : ""}</div>`;
}

/** La bonne grille selon la précision du champ. */
function grillePour(pop, champ, mois) {
  const valeur = normaliser(champ, champ.value);
  const aujourdhui = champ.dataset.aujourdhui || aujourdhuiLocal();
  const min = champ.dataset.dateMin || "";
  if (estMois(champ)) grilleMois(pop, mois, valeur, aujourdhui, min);
  else grille(pop, mois, valeur, aujourdhui, min);
}

function placer(pop, ancre) {
  const vue = pop.ownerDocument.defaultView;
  const r = ancre.getBoundingClientRect();
  const largeur = pop.offsetWidth;
  const hauteur = pop.offsetHeight;
  const gauche = Math.max(8, Math.min(r.left, vue.innerWidth - largeur - 8));
  const dessous = r.bottom + 4;
  const haut = dessous + hauteur > vue.innerHeight - 8 && r.top - hauteur - 4 > 8 ? r.top - hauteur - 4 : Math.max(8, Math.min(dessous, vue.innerHeight - hauteur - 8));
  pop.style.left = `${Math.round(gauche)}px`;
  pop.style.top = `${Math.round(haut)}px`;
}

function poser(champ, iso) {
  champ.value = iso;
  const lisible = champ.ownerDocument.getElementById(`${champ.id}-lisible`);
  if (lisible) lisible.textContent = indice(iso, estMois(champ) ? "mois" : "jour");
  champ.dispatchEvent(new Event("input", { bubbles: true }));
  champ.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Délégation, une fois pour tout le document. */
export function brancherChampsDate(doc) {
  if (doc._champsDate) return;
  doc._champsDate = true;
  const champDe = (pop) => doc.getElementById(pop.dataset.pour);

  doc.addEventListener("toggle", (event) => {
    const pop = event.target;
    if (!pop?.classList?.contains("champ-date-calendrier") || event.newState !== "open") return;
    const champ = champDe(pop);
    if (!champ) return;
    pop._champ = champ;
    const valeur = normaliser(champ, champ.value);
    const aujourdhui = champ.dataset.aujourdhui || aujourdhuiLocal();
    grillePour(pop, champ, (valeur || aujourdhui).slice(0, 7));
    placer(pop, champ.closest(".champ-date-saisie") || champ);
    pop.querySelector(".cal-jour:not([tabindex='-1']), .cal-mois .cal-annee:not([tabindex='-1'])")?.focus();
  }, true);

  doc.addEventListener("click", (event) => {
    const pop = event.target.closest?.(".champ-date-calendrier");
    if (!pop) return;
    const champ = pop._champ || champDe(pop);
    if (event.target.closest("[data-cal-annees]")) {
      grilleAnnees(pop, pop.dataset.mois, champ.dataset.aujourdhui || aujourdhuiLocal(), champ.dataset.dateMin || "");
      return;
    }
    const annee = event.target.closest("[data-cal-annee]");
    if (annee || event.target.closest("[data-cal-retour]")) {
      if (annee?.disabled) return;
      const mois = annee ? `${annee.dataset.calAnnee}-${pop.dataset.mois.slice(5)}` : pop.dataset.mois;
      grillePour(pop, champ, mois);
      pop.querySelector("[data-cal-annees]")?.focus();
      return;
    }
    const nav = event.target.closest("[data-cal-mois]");
    if (nav) {
      const [a, m] = pop.dataset.mois.split("-").map(Number);
      const suivant = new Date(Date.UTC(a, m - 1 + Number(nav.dataset.calMois), 1));
      grillePour(pop, champ, versIso(suivant).slice(0, 7));
      pop.querySelector(`[data-cal-mois="${nav.dataset.calMois}"]`)?.focus();
      return;
    }
    const jour = event.target.closest("[data-cal-choisir]");
    if (!jour || jour.disabled) return;
    poser(champ, jour.dataset.calChoisir);
    pop.hidePopover();
    champ.focus();
  });

  // Échap ferme le calendrier seulement, pas la fenêtre qui le contient.
  doc.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const pop = event.target.closest?.(".champ-date-calendrier");
    if (!pop) return;
    event.preventDefault();
    event.stopPropagation();
    pop.hidePopover();
    (pop._champ || champDe(pop))?.focus();
  }, true);

  // Flèches : jour à jour ; haut et bas : semaine à semaine ; Page préc./suiv. : mois.
  doc.addEventListener("keydown", (event) => {
    const bouton = event.target.closest?.(".cal-jour");
    if (!bouton) return;
    const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    const mois = { PageUp: -1, PageDown: 1 }[event.key];
    if (pas == null && mois == null) return;
    event.preventDefault();
    const pop = bouton.closest(".champ-date-calendrier");
    const champ = pop._champ || champDe(pop);
    const date = depuisIso(bouton.dataset.calChoisir);
    if (pas != null) date.setUTCDate(date.getUTCDate() + pas);
    else date.setUTCMonth(date.getUTCMonth() + mois);
    const iso = versIso(date);
    if (!iso.startsWith(pop.dataset.mois)) grille(pop, iso.slice(0, 7), normaliserDate(champ.value), champ.dataset.aujourdhui || aujourdhuiLocal(), champ.dataset.dateMin || "");
    for (const b of pop.querySelectorAll(".cal-jour")) b.tabIndex = b.dataset.calChoisir === iso ? 0 : -1;
    pop.querySelector(`.cal-jour[data-cal-choisir="${iso}"]`)?.focus();
  });

  // Liste des années : gauche et droite d’une année, haut et bas d’une rangée (trois par rangée).
  doc.addEventListener("keydown", (event) => {
    const bouton = event.target.closest?.(".cal-annee");
    if (!bouton) return;
    if (!bouton.dataset.calAnnee) {
      // Grille des mois : même déplacement, de mois en mois.
      const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
      if (pas == null) return;
      event.preventDefault();
      const boutons = [...bouton.parentElement.querySelectorAll(".cal-annee")];
      const cible = boutons[boutons.indexOf(bouton) + pas];
      if (!cible) return;
      bouton.tabIndex = -1;
      cible.tabIndex = 0;
      cible.focus();
      return;
    }
    const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (pas == null) return;
    event.preventDefault();
    const cible = bouton.parentElement.querySelector(`[data-cal-annee="${Number(bouton.dataset.calAnnee) + pas}"]`);
    if (!cible) return;
    bouton.tabIndex = -1;
    cible.tabIndex = 0;
    cible.focus();
    cible.scrollIntoView({ block: "nearest" });
  });

  // Ce qu’on tape : la date en lettres suit ; à la sortie du champ, on remet au format.
  doc.addEventListener("input", (event) => {
    const champ = event.target.closest?.("[data-champ-date] input");
    if (!champ) return;
    const lisible = doc.getElementById(`${champ.id}-lisible`);
    if (lisible) lisible.textContent = indice(normaliser(champ, champ.value), estMois(champ) ? "mois" : "jour");
  });
  doc.addEventListener("focusout", (event) => {
    const champ = event.target.closest?.("[data-champ-date] input");
    if (!champ || !champ.value.trim()) return;
    const iso = normaliser(champ, champ.value);
    if (iso && iso !== champ.value) poser(champ, iso);
  });

  // Pastilles à choix facultatif (type de rencontre) : toucher la pastille choisie la retire.
  doc.addEventListener("pointerdown", (event) => {
    const radio = event.target.closest?.(".planif-types .puce-choix")?.querySelector("input[type=radio]");
    if (radio) radio.dataset.etaitCoche = radio.checked ? "1" : "";
  }, true);
  doc.addEventListener("click", (event) => {
    const radio = event.target.closest?.(".planif-types .puce-choix input[type=radio]");
    if (!radio || radio.dataset.etaitCoche !== "1") return;
    radio.dataset.etaitCoche = "";
    radio.checked = false;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // Début changé : les libellés de fin suivent (« 15 h 30 (1 h) »).
  doc.addEventListener("change", (event) => {
    const debut = event.target.closest?.("[data-heure-debut]");
    if (!debut) return;
    const fin = doc.getElementById(debut.dataset.heureDebut);
    if (!fin) return;
    for (const option of fin.options) option.textContent = libelleFin(debut.value, Number(option.value));
  });
}
