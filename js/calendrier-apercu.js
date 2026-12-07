/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Aperçu compact du calendrier : ruban de la semaine et prochains rendez-vous. */

import { echapper, formaterHeure } from "./texte.js";
import { CHOIX, choixRappels, htmlCases } from "./choix.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
const STATUTS = { confirme: "Confirmé", "a-confirmer": "À confirmer", reporte: "Reporté" };
const NOMBRE_APERCU = 2;

export function etatCalendrierInitial() {
  return { portee: "prochains", jour: "", detail: "", ajout: false };
}

export function appliquerFiltreCalendrier(etat, action) {
  const actuel = { ...etatCalendrierInitial(), ...(etat || {}) };
  if (action?.type === "jour") {
    const jour = String(action.jour || "");
    if (actuel.portee === "jour" && actuel.jour === jour) {
      return { ...actuel, portee: "prochains", jour: "", detail: "", ajout: false };
    }
    return { ...actuel, portee: "jour", jour, detail: "", ajout: false };
  }
  if (action?.type === "detail") {
    const id = String(action.id || "");
    return { ...actuel, detail: actuel.detail === id ? "" : id };
  }
  if (action?.type === "ajout") {
    return { ...actuel, ajout: !actuel.ajout, detail: "" };
  }
  return actuel;
}

function dateUtc(iso) {
  const morceaux = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!morceaux) return null;
  const annee = Number(morceaux[1]);
  const mois = Number(morceaux[2]);
  const jour = Number(morceaux[3]);
  return { annee, mois, jour, utc: new Date(Date.UTC(annee, mois - 1, jour)) };
}

export function semaineCivile(iso) {
  const base = dateUtc(iso);
  if (!base) return [];
  const decalage = (base.utc.getUTCDay() + 6) % 7;
  const lundi = new Date(base.utc);
  lundi.setUTCDate(base.utc.getUTCDate() - decalage);
  return Array.from({ length: 7 }, (_, indice) => {
    const date = new Date(lundi);
    date.setUTCDate(lundi.getUTCDate() + indice);
    return date.toISOString().slice(0, 10);
  });
}

export function rendezVousTries(rendezvous) {
  return [...(rendezvous || [])].sort((a, b) => `${a.date}T${a.heure || ""}`.localeCompare(`${b.date}T${b.heure || ""}`));
}

export function selectionRendezVous(rendezvous, aujourdhui, etat) {
  const tries = rendezVousTries(rendezvous);
  if (etat?.portee === "jour" && etat?.jour) return tries.filter((rdv) => rdv.date === etat.jour);
  return tries.filter((rdv) => rdv.date >= aujourdhui).slice(0, NOMBRE_APERCU);
}

export function lieuCourt(lieu) {
  const texte = String(lieu || "").split(",")[0].trim();
  if (texte.length <= 36) return texte;
  const coupe = texte.slice(0, 36).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "");
  return `${coupe}…`;
}

export function destinationRendezVous(rdv) {
  const texte = `${rdv?.objet || ""} ${rdv?.lieu || ""}`.toLocaleLowerCase("fr-CA");
  if (texte.includes("courrier") || texte.includes("comptoir")) {
    return { href: "#/membre/papiers/courrier", libelle: "Voir le courrier" };
  }
  if (rdv?.documentId) {
    return { href: "#/membre/papiers/documents", libelle: "Voir le document" };
  }
  return {
    href: "#/membre/agenda",
    libelle: "Ouvrir dans l’agenda",
    jour: rdv?.date || "",
    evenement: rdv?.id || "",
  };
}

function libelleDate(iso, court) {
  const date = dateUtc(iso);
  if (!date) return String(iso || "");
  const mois = (court ? MOIS_COURTS : MOIS_LONGS)[date.mois - 1] || "";
  return `${date.jour} ${mois}${court ? "" : ` ${date.annee}`}`;
}

function libelleJour(iso, aujourdhui, nombre) {
  const date = dateUtc(iso);
  if (!date) return String(iso || "");
  const index = date.utc.getUTCDay();
  const morceaux = [`${JOURS_LONGS[index]} ${date.jour} ${MOIS_LONGS[date.mois - 1]} ${date.annee}`];
  if (iso === aujourdhui) morceaux.push("aujourd’hui");
  if (index === 0 || index === 6) morceaux.push("fin de semaine");
  if (nombre === 1) morceaux.push("1 rendez-vous");
  else if (nombre > 1) morceaux.push(`${nombre} rendez-vous`);
  else morceaux.push("aucun rendez-vous");
  return morceaux.join(", ");
}

function messageVide(portee) {
  if (portee === "jour") return "Rien à cette date.";
  return "Rien de prévu pour l’instant.";
}

function ligneRendezVous(rdv, aujourdhui, ouvert) {
  const date = dateUtc(rdv.date);
  const index = date ? date.utc.getUTCDay() : 0;
  const quand = date ? `${JOURS_COURTS[index]} ${date.jour} ${MOIS_COURTS[date.mois - 1]}` : echapper(rdv.date);
  const heure = rdv.heure ? formaterHeure(rdv.heure) : "";
  const lieu = lieuCourt(rdv.lieu);
  const passe = rdv.date < aujourdhui ? " passe" : "";
  const destination = destinationRendezVous(rdv);
  const attrs = destination.jour
    ? ` data-cal-ouvrir="${echapper(destination.jour)}" data-cal-event="${echapper(destination.evenement || "")}"`
    : "";
  const statut = STATUTS[rdv.statut] || "";
  const detail = ouvert
    ? `<div class="calendrier-detail" id="cal-detail-${echapper(rdv.id)}">
        ${rdv.lieu ? `<p>${echapper(rdv.lieu)}</p>` : ""}
        <p class="calendrier-meta"><span>${echapper([rdv.organisme, rdv.service].filter(Boolean).join(" · "))}</span>${statut ? `<span class="pill ${rdv.statut === "confirme" ? "pill-repondue" : "pill-recue"}">${echapper(statut)}</span>` : ""}</p>
        <p><a href="${echapper(destination.href)}"${attrs}>${echapper(destination.libelle)}</a></p>
      </div>`
    : "";
  return `<li>
    <button type="button" class="calendrier-rdv${passe}" id="cal-rdv-${echapper(rdv.id)}" data-cal-detail="${echapper(rdv.id)}" aria-expanded="${ouvert ? "true" : "false"}"${ouvert ? ` aria-controls="cal-detail-${echapper(rdv.id)}"` : ""}>
      <span class="calendrier-objet">${echapper(rdv.objet)}</span>
      ${heure ? `<span class="calendrier-heure">${echapper(heure)}</span>` : `<span class="calendrier-heure"></span>`}
      <span class="calendrier-sous"><span class="calendrier-quand">${echapper(quand)}</span>${lieu ? `<span class="calendrier-lieu">${echapper(lieu)}</span>` : ""}</span>
    </button>
    ${detail}
  </li>`;
}

const ICONE_AJOUTER = `<svg class="icone-ajouter" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6v12M6 12h12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const ICONE_FERMER = `<svg class="icone-fermer" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

function formulaireRappel(aujourdhui, ouvert, organisme) {
  if (!ouvert) return "";
  const rappels = choixRappels(organisme?.nom, organisme?.article);
  return `<form class="calendrier-ajout" id="rappel-accueil" data-action="rappel-accueil" novalidate ${SANS_GESTIONNAIRE}>
    ${htmlCases({ nom: "categorie", legende: "Rappel", options: rappels })}
    <div class="calendrier-ajout-ligne">
      <div class="field"><label for="rappel-date">Date</label><input id="rappel-date" name="date" type="date" value="${echapper(aujourdhui)}" ${SANS_GESTIONNAIRE}></div>
      <div class="field"><label for="rappel-heure">Heure</label><input id="rappel-heure" name="heure" type="time" value="10:00" ${SANS_GESTIONNAIRE}></div>
    </div>
    <div class="field"><label for="rappel-lieu">Lieu</label><input id="rappel-lieu" name="lieu" maxlength="80" placeholder="Comptoir, CLSC…" ${SANS_GESTIONNAIRE}></div>
    <span class="field-error" id="erreur-rappel" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Enregistrer le rappel</button></div>
  </form>`;
}

// L’heure qui s’affiche sous la date du jour, en français (« 11 h 05 »).
export function heureActuelle(date = new Date()) {
  return formaterHeure(`${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`);
}

export function htmlCalendrierApercu({ rendezvous, aujourdhui, etat, ancreAgenda = "#/membre/agenda", maintenant = new Date(), organisme } = {}) {
  const courant = { ...etatCalendrierInitial(), ...(etat || {}) };
  const jours = semaineCivile(aujourdhui);
  const compte = new Map();
  for (const rdv of rendezvous || []) compte.set(rdv.date, (compte.get(rdv.date) || 0) + 1);
  const debut = jours[0];
  const fin = jours[6];
  const ruban = jours.map((iso) => {
    const date = dateUtc(iso);
    const nombre = compte.get(iso) || 0;
    const classes = ["calendrier-jour"];
    if (iso === aujourdhui) classes.push("aujourdhui");
    if (nombre) classes.push("a-rendez-vous");
    const presse = courant.portee === "jour" && courant.jour === iso;
    return `<button type="button" class="${classes.join(" ")}" id="cal-jour-${iso}" data-cal-jour="${iso}" aria-pressed="${presse ? "true" : "false"}"><span class="sr-only">${echapper(libelleJour(iso, aujourdhui, nombre))}</span><span class="calendrier-jour-nom" aria-hidden="true">${echapper(JOURS_COURTS[date.utc.getUTCDay()])}</span><span class="calendrier-jour-num" aria-hidden="true">${date.jour}</span></button>`;
  }).join("");
  const liste = selectionRendezVous(rendezvous, aujourdhui, courant);
  const lignes = liste.map((rdv) => ligneRendezVous(rdv, aujourdhui, courant.detail === rdv.id)).join("");
  const corps = lignes
    ? `<ul class="calendrier-liste">${lignes}</ul>`
    : `<p class="empty-state">${messageVide(courant.portee)}</p>`;
  const jourCourant = dateUtc(aujourdhui);
  const enGros = jourCourant
    ? `<p class="calendrier-date-jour" aria-label="Aujourd’hui : ${echapper(libelleDate(aujourdhui, false))}"><span class="calendrier-gros-chiffre" aria-hidden="true">${jourCourant.jour}</span><span class="calendrier-gros-texte" aria-hidden="true"><strong>${echapper(JOURS_LONGS[jourCourant.utc.getUTCDay()])}</strong><span>${echapper(MOIS_LONGS[jourCourant.mois - 1])} ${jourCourant.annee}</span></span><time class="calendrier-horloge" data-horloge aria-label="Heure : ${echapper(heureActuelle(maintenant))}">${echapper(heureActuelle(maintenant))}</time></p>`
    : "";
  const libelleAjout = courant.ajout
    ? `${ICONE_FERMER}<span class="pilule-texte">Fermer</span>`
    : `${ICONE_AJOUTER}<span class="pilule-texte">Rappel</span>`;
  const ariaAjout = courant.ajout ? "Fermer le formulaire" : "Ajouter un rappel";
  return `<section class="panel calendrier-apercu" id="calendrier-apercu" aria-labelledby="calendrier-titre">
    <header class="calendrier-entete">
      <div class="calendrier-titre-bloc">
        <h2 id="calendrier-titre">Calendrier</h2>
        ${enGros}
      </div>
      <p class="calendrier-actions">
        <a class="lien-texte" href="${echapper(ancreAgenda)}">Voir l’agenda</a>
        <button type="button" class="lien-texte btn-avec-icone" id="cal-ajout" data-cal-ajout aria-expanded="${courant.ajout ? "true" : "false"}" aria-label="${ariaAjout}"${courant.ajout ? ` aria-controls="rappel-accueil"` : ""}>${libelleAjout}</button>
      </p>
    </header>
    <div class="calendrier-ruban" role="group" aria-label="Semaine du ${echapper(libelleDate(debut, false))} au ${echapper(libelleDate(fin, false))}">${ruban}</div>
    ${corps}
    ${formulaireRappel(aujourdhui, courant.ajout, organisme)}
  </section>`;
}
