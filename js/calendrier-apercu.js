/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Aperçu compact du calendrier : ruban de la semaine et tout ce qui vient d’ici dimanche
   (rendez-vous et échéances), groupé par jour. Sur ordinateur et tablette, « Voir plus »
   déplie sur place ce qui ne tient pas sans faire défiler la page. */

import { echapper, formaterHeure } from "./texte.js";
import { CHOIX, choixRappels, htmlCases } from "./choix.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { libelleModeRencontre, lieuCourt, ouEvenement } from "./lieu-texte.js";

export { lieuCourt };

const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
const STATUTS = { confirme: "Confirmé", "a-confirmer": "À confirmer", reporte: "Reporté" };
const NOMBRE_APERCU = 2;

export function etatCalendrierInitial() {
  return { portee: "prochains", jour: "", detail: "", ajout: false, tout: false };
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
  if (action?.type === "tout") {
    return { ...actuel, tout: !actuel.tout };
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

/** Jour choisi : ce jour-là. Sinon, tout ce qui vient d’ici dimanche ; une semaine vide montre les deux suivants. */
export function selectionRendezVous(rendezvous, aujourdhui, etat) {
  const tries = rendezVousTries(rendezvous);
  if (etat?.portee === "jour" && etat?.jour) return tries.filter((rdv) => rdv.date === etat.jour);
  const dimanche = semaineCivile(aujourdhui)[6] || aujourdhui;
  const semaine = tries.filter((rdv) => rdv.date >= aujourdhui && rdv.date <= dimanche);
  return semaine.length ? semaine : tries.filter((rdv) => rdv.date >= aujourdhui).slice(0, NOMBRE_APERCU);
}

/** Les éléments de l’agenda (rendez-vous et échéances) dans la forme de l’aperçu. */
export function elementsApercu(evenements) {
  return (evenements || []).map((evenement) => ({
    id: evenement.id,
    type: evenement.type === "echeance" ? "echeance" : "rendez-vous",
    date: evenement.date,
    heure: evenement.heure || "",
    objet: evenement.objet || evenement.titre || "",
    lieu: evenement.lieu || "",
    visio: evenement.visio || "",
    mode: evenement.mode || "",
    organisme: evenement.organisme || "",
    service: evenement.service || "",
    statut: evenement.type === "echeance" ? "" : evenement.statut,
    documentId: evenement.documentId || "",
  }));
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

function libelleJour(iso, aujourdhui, nombre, echeances = 0) {
  const date = dateUtc(iso);
  if (!date) return String(iso || "");
  const index = date.utc.getUTCDay();
  const morceaux = [`${JOURS_LONGS[index]} ${date.jour} ${MOIS_LONGS[date.mois - 1]} ${date.annee}`];
  if (iso === aujourdhui) morceaux.push("aujourd’hui");
  if (index === 0 || index === 6) morceaux.push("fin de semaine");
  if (nombre === 1) morceaux.push("1 rendez-vous");
  else if (nombre > 1) morceaux.push(`${nombre} rendez-vous`);
  if (echeances === 1) morceaux.push("1 échéance");
  else if (echeances > 1) morceaux.push(`${echeances} échéances`);
  if (!nombre && !echeances) morceaux.push("rien de prévu");
  return morceaux.join(", ");
}

function messageVide(portee) {
  if (portee === "jour") return "Rien à cette date.";
  return "Rien de prévu pour l’instant.";
}

// Titre d’un groupe : « Aujourd’hui », « Demain », puis « Mercredi 9 décembre ».
function titreGroupe(iso, aujourdhui) {
  const date = dateUtc(iso);
  if (!date) return String(iso || "");
  const demain = new Date(dateUtc(aujourdhui)?.utc || date.utc);
  demain.setUTCDate(demain.getUTCDate() + 1);
  const complet = `${JOURS_LONGS[date.utc.getUTCDay()]} ${date.jour === 1 ? "1er" : date.jour} ${MOIS_LONGS[date.mois - 1]}`;
  if (iso === aujourdhui) return { principal: "Aujourd’hui", date: complet };
  if (iso === demain.toISOString().slice(0, 10)) return { principal: "Demain", date: complet };
  return { principal: complet.charAt(0).toLocaleUpperCase("fr-CA") + complet.slice(1), date: "" };
}

// Vue ouverte : l’adresse est déjà sous le titre. On ne répète que ce qu’elle ne dit pas
// (l’organisme s’il n’est pas dans l’adresse, le service).
function metaDetail(rdv, lieu) {
  const adresse = String(lieu || "").toLocaleLowerCase("fr-CA");
  return [rdv.organisme, rdv.service]
    .map((valeur) => String(valeur || "").trim())
    .filter((valeur) => valeur && !adresse.includes(valeur.toLocaleLowerCase("fr-CA")))
    .filter((valeur, i, liste) => liste.indexOf(valeur) === i)
    .join(" · ");
}

function ligneRendezVous(rdv, aujourdhui, ouvert) {
  const heure = rdv.heure ? formaterHeure(rdv.heure) : "";
  // L’adresse complète, sur une ligne qui peut passer à la ligne (jamais tronquée).
  const lieu = ouEvenement(rdv);
  const mode = rdv.type === "echeance" ? "" : libelleModeRencontre(rdv);
  const passe = rdv.date < aujourdhui ? " passe" : "";
  const destination = destinationRendezVous(rdv);
  const attrs = destination.jour
    ? ` data-cal-ouvrir="${echapper(destination.jour)}" data-cal-event="${echapper(destination.evenement || "")}"`
    : "";
  const statut = STATUTS[rdv.statut] || "";
  const detail = ouvert
    ? `<div class="calendrier-detail" id="cal-detail-${echapper(rdv.id)}">
        <p class="calendrier-meta"><span>${echapper(metaDetail(rdv, lieu))}</span>${statut ? `<span class="pill ${rdv.statut === "confirme" ? "pill-repondue" : "pill-recue"}">${echapper(statut)}</span>` : ""}</p>
        <p><a href="${echapper(destination.href)}"${attrs}>${echapper(destination.libelle)}</a></p>
      </div>`
    : "";
  return `<li>
    <button type="button" class="calendrier-rdv${passe}" id="cal-rdv-${echapper(rdv.id)}" data-cal-detail="${echapper(rdv.id)}" aria-expanded="${ouvert ? "true" : "false"}"${ouvert ? ` aria-controls="cal-detail-${echapper(rdv.id)}"` : ""}>
      <span class="calendrier-objet">${echapper(rdv.objet)}</span>
      ${heure ? `<span class="calendrier-heure">${echapper(heure)}</span>` : `<span class="calendrier-heure"></span>`}
      <span class="calendrier-sous">${rdv.type === "echeance" ? `<span class="calendrier-genre"><span class="calendrier-marque calendrier-marque-echeance" aria-hidden="true"></span>Échéance</span>` : ""}${lieu ? `<span class="calendrier-lieu">${echapper(lieu)}</span>` : ""}${mode ? `<span class="mode-rencontre" data-mode-rencontre="${echapper(rdv.mode || "")}">${echapper(mode)}</span>` : ""}</span>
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

export function htmlCalendrierApercu({ rendezvous, evenements, aujourdhui, etat, ancreAgenda = "#/membre/agenda", maintenant = new Date(), organisme } = {}) {
  const courant = { ...etatCalendrierInitial(), ...(etat || {}) };
  const jours = semaineCivile(aujourdhui);
  const elements = evenements ? elementsApercu(evenements) : (rendezvous || []);
  const compte = new Map();
  const compteEcheances = new Map();
  for (const element of elements) {
    const table = element.type === "echeance" ? compteEcheances : compte;
    table.set(element.date, (table.get(element.date) || 0) + 1);
  }
  const debut = jours[0];
  const fin = jours[6];
  const ruban = jours.map((iso) => {
    const date = dateUtc(iso);
    const nombre = compte.get(iso) || 0;
    const echeances = compteEcheances.get(iso) || 0;
    const classes = ["calendrier-jour"];
    if (iso === aujourdhui) classes.push("aujourdhui");
    if (nombre || echeances) classes.push("a-rendez-vous");
    // Un jour occupé porte une marque sous le chiffre : rond (rendez-vous), carré (échéance).
    const marques = `<span class="calendrier-jour-marques" aria-hidden="true">${nombre ? `<span class="calendrier-marque calendrier-marque-rdv"></span>` : ""}${echeances ? `<span class="calendrier-marque calendrier-marque-echeance"></span>` : ""}</span>`;
    const presse = courant.portee === "jour" && courant.jour === iso;
    return `<button type="button" class="${classes.join(" ")}" id="cal-jour-${iso}" data-cal-jour="${iso}" aria-pressed="${presse ? "true" : "false"}"><span class="sr-only">${echapper(libelleJour(iso, aujourdhui, nombre, echeances))}</span><span class="calendrier-jour-nom" aria-hidden="true">${echapper(JOURS_COURTS[date.utc.getUTCDay()])}</span><span class="calendrier-jour-num" aria-hidden="true">${date.jour}</span>${marques}</button>`;
  }).join("");
  const liste = selectionRendezVous(elements, aujourdhui, courant);
  const groupes = [];
  for (const element of liste) {
    if (groupes.at(-1)?.date !== element.date) groupes.push({ date: element.date, elements: [] });
    groupes.at(-1).elements.push(element);
  }
  const blocs = groupes.map(({ date, elements: duJour }) => {
    const titre = titreGroupe(date, aujourdhui);
    return `<li class="calendrier-groupe" data-cal-groupe="${echapper(date)}"><h3 class="calendrier-groupe-titre">${echapper(titre.principal)}${titre.date ? ` <span>${echapper(titre.date)}</span>` : ""}</h3><ul class="calendrier-liste">${duJour.map((rdv) => ligneRendezVous(rdv, aujourdhui, courant.detail === rdv.id)).join("")}</ul></li>`;
  }).join("");
  // « Voir plus » : affiché par ajusterApercu() seulement quand des lignes sont cachées.
  const plus = liste.length > NOMBRE_APERCU
    ? `<button type="button" class="btn calendrier-plus" id="cal-plus" data-cal-plus aria-expanded="${courant.tout ? "true" : "false"}" hidden>${courant.tout ? "Voir moins" : "Voir plus"}</button>`
    : "";
  const corps = blocs
    ? `<ul class="calendrier-groupes" data-cal-tout="${courant.tout ? "1" : "0"}">${blocs}</ul>${plus}`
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

/**
 * Cache les dernières lignes d’une liste tant qu’elle ferait défiler la page, et montre « Voir plus (N) ».
 * `contenu` : le bloc dont le bas compte (sans lui, seul le bas de `carte` compte).
 * Si la page défile même avec le minimum, ce n’est pas la liste : seul le bas de `carte` compte alors.
 * Une ligne dépliée par l’usager reste visible.
 */
export function ajusterDebordement(doc, { carte, lignes, groupes = [], bouton, contenu = null, tout = false, actif = true, minimum = NOMBRE_APERCU, marge = 16 }) {
  const montrer = () => {
    for (const groupe of groupes) groupe.hidden = ![...groupe.querySelectorAll("li")].some((li) => !li.hidden);
  };
  for (const ligne of lignes) ligne.hidden = false;
  montrer();
  if (!bouton || !carte) return 0;
  const vue = doc.defaultView;
  // Bas mesuré depuis le haut de la page (la barre latérale ne compte pas).
  const decalage = () => (vue.scrollY || 0) + (doc.querySelector(".admin-cadre")?.scrollTop || 0) + (doc.getElementById("admin-main")?.scrollTop || 0);
  const bas = (el) => el.getBoundingClientRect().bottom + decalage();
  const basContenu = () => (contenu ? Math.max(...[...contenu.children].filter((el) => el.getClientRects().length).map(bas)) : bas(carte));
  const limite = vue.innerHeight - marge;
  const pageDefile = () => basContenu() > limite;
  const carteDepasse = () => bas(carte) > limite;
  let caches = 0;
  if (actif && !tout) {
    bouton.hidden = false;
    lignes.forEach((ligne, i) => { ligne.hidden = i >= minimum; });
    montrer();
    const defileQuandMeme = pageDefile();
    for (const ligne of lignes) ligne.hidden = false;
    montrer();
    const trop = () => (defileQuandMeme ? carteDepasse() : pageDefile() || carteDepasse());
    let visibles = lignes.length;
    while (visibles > minimum && trop() && !lignes[visibles - 1].querySelector("[aria-expanded='true']")) {
      visibles -= 1;
      lignes[visibles].hidden = true;
      caches += 1;
      montrer();
    }
  }
  bouton.hidden = !tout && caches === 0;
  if (!tout) bouton.textContent = `Voir plus (${caches})`;
  return caches;
}

/** Carte Calendrier de l’accueil. */
export function ajusterApercu(doc, { actif = true, marge = 16 } = {}) {
  const carte = doc.getElementById("calendrier-apercu");
  const groupes = carte?.querySelector(".calendrier-groupes");
  if (!carte || !groupes) return 0;
  return ajusterDebordement(doc, {
    carte,
    lignes: [...groupes.querySelectorAll(".calendrier-liste > li")],
    groupes: [...groupes.querySelectorAll(".calendrier-groupe")],
    bouton: carte.querySelector("[data-cal-plus]"),
    contenu: carte.closest(".accueil-grille"),
    tout: groupes.dataset.calTout === "1",
    actif,
    marge,
  });
}
