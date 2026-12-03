/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Aperçu compact du calendrier : ruban de la semaine et prochains rendez-vous. */

import { echapper, formaterHeure } from "./texte.js";

const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
const STATUTS = { confirme: "Confirmé", "a-confirmer": "À confirmer", reporte: "Reporté" };
const PORTEES = ["prochains", "semaine", "tous"];

export function etatCalendrierInitial() {
  return { portee: "prochains", jour: "", detail: "", ajout: false };
}

export function appliquerFiltreCalendrier(etat, action) {
  const actuel = { ...etatCalendrierInitial(), ...(etat || {}) };
  if (action?.type === "portee") {
    const portee = PORTEES.includes(action.portee) ? action.portee : "prochains";
    return { ...actuel, portee, jour: "", detail: "", ajout: false };
  }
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
  const portee = etat?.portee || "prochains";
  if (portee === "jour" && etat?.jour) return tries.filter((rdv) => rdv.date === etat.jour);
  if (portee === "semaine") {
    const jours = new Set(semaineCivile(aujourdhui));
    return tries.filter((rdv) => jours.has(rdv.date));
  }
  const aVenir = tries.filter((rdv) => rdv.date >= aujourdhui);
  if (portee === "tous") return aVenir;
  return aVenir.slice(0, 3);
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
  if (portee === "semaine") return "Rien cette semaine.";
  return "Aucun rendez-vous à venir.";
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
      <span class="calendrier-quand">${echapper(quand)}</span>
      ${heure ? `<span class="calendrier-heure">${echapper(heure)}</span>` : `<span class="calendrier-heure"></span>`}
      <span class="calendrier-objet">${echapper(rdv.objet)}</span>
      ${lieu ? `<span class="calendrier-lieu">${echapper(lieu)}</span>` : ""}
    </button>
    ${detail}
  </li>`;
}

function formulaireRappel(aujourdhui, ouvert) {
  if (!ouvert) return "";
  return `<form class="calendrier-ajout" id="rappel-accueil" data-action="rappel-accueil" novalidate>
    <div class="field"><label for="rappel-objet">Rappel</label><input id="rappel-objet" name="objet" maxlength="120" autocomplete="off"></div>
    <div class="calendrier-ajout-ligne">
      <div class="field"><label for="rappel-date">Date</label><input id="rappel-date" name="date" type="date" value="${echapper(aujourdhui)}"></div>
      <div class="field"><label for="rappel-heure">Heure</label><input id="rappel-heure" name="heure" type="time" value="10:00"></div>
    </div>
    <div class="field"><label for="rappel-lieu">Lieu</label><input id="rappel-lieu" name="lieu" maxlength="80" autocomplete="off" placeholder="Comptoir, CLSC…"></div>
    <span class="field-error" id="erreur-rappel" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Enregistrer le rappel</button></div>
  </form>`;
}

export function htmlCalendrierApercu({ rendezvous, aujourdhui, etat, ancreAgenda = "#/membre/agenda" }) {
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
    return `<button type="button" class="${classes.join(" ")}" id="cal-jour-${iso}" data-cal-jour="${iso}" aria-pressed="${presse ? "true" : "false"}" aria-label="${echapper(libelleJour(iso, aujourdhui, nombre))}"><span class="calendrier-jour-nom">${echapper(JOURS_COURTS[date.utc.getUTCDay()])}</span><span class="calendrier-jour-num">${date.jour}</span><span class="calendrier-pastille" aria-hidden="true"></span></button>`;
  }).join("");
  const liste = selectionRendezVous(rendezvous, aujourdhui, courant);
  const lignes = liste.map((rdv) => ligneRendezVous(rdv, aujourdhui, courant.detail === rdv.id)).join("");
  const corps = lignes
    ? `<ul class="calendrier-liste">${lignes}</ul>`
    : `<p class="empty-state">${messageVide(courant.portee)}</p>`;
  const puces = [
    ["prochains", "Prochains", "Les 3 prochains rendez-vous"],
    ["semaine", "Semaine", "Rendez-vous de la semaine"],
    ["tous", "Tous", "Tous les prochains rendez-vous"],
  ].map(([id, libelle, aria]) => {
    const presse = courant.portee === id;
    return `<button type="button" class="calendrier-puce" id="cal-portee-${id}" data-cal-portee="${id}" aria-pressed="${presse ? "true" : "false"}" aria-label="${echapper(aria)}"><span>${libelle}</span></button>`;
  }).join("");
  return `<section class="panel calendrier-apercu" id="calendrier-apercu" aria-labelledby="calendrier-titre">
    <header class="calendrier-entete">
      <div>
        <h2 id="calendrier-titre">Calendrier</h2>
        <p class="etiquette">Prochains rendez-vous</p>
      </div>
      <a class="lien-texte" href="${echapper(ancreAgenda)}">Voir l’agenda</a>
    </header>
    <div class="calendrier-portee" role="group" aria-label="Période affichée">${puces}</div>
    <div class="calendrier-ruban" role="group" aria-label="Semaine du ${echapper(libelleDate(debut, false))} au ${echapper(libelleDate(fin, false))}">${ruban}</div>
    ${corps}
    <p class="calendrier-pied"><button type="button" class="lien-texte" id="cal-ajout" data-cal-ajout aria-expanded="${courant.ajout ? "true" : "false"}"${courant.ajout ? ` aria-controls="rappel-accueil"` : ""}>${courant.ajout ? "Fermer le formulaire" : "Ajouter un rappel"}</button></p>
    ${formulaireRappel(aujourdhui, courant.ajout)}
  </section>`;
}
