/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Cycle de vie d’un compte usager : actif, en pause, désactivé, archivé.
   Module pur : aucune lecture du DOM, de l’horloge ou du stockage. Chaque fonction reçoit
   « maintenant » (date ISO AAAA-MM-JJ) et les réglages de l’organisme.

   Activité : toute connexion de l’usager, toute action d’un intervenant ou du personnel actif
   au dossier, tout rendez-vous passé. La pause gèle le décompte. Délais par défaut, réglables
   par organisme : rappel 30 jours avant, désactivation après 180 jours sans activité,
   archivage 12 mois après la désactivation. */

export const REGLAGES_CYCLE_DEFAUT = Object.freeze({ rappelJours: 30, desactivationJours: 180, archivageMois: 12 });
export const BORNES_CYCLE = Object.freeze({
  rappelJours: [7, 90],
  desactivationJours: [60, 730],
  archivageMois: [3, 60],
});
export const ETATS_CYCLE = Object.freeze({ actif: "Actif", pause: "En pause", desactive: "Désactivé", archive: "Archivé" });
export const MOTIFS_PAUSE = Object.freeze({ hospitalisation: "Hospitalisation", therapie: "Thérapie", detention: "Détention", autre: "Autre" });

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function dateValide(valeur) {
  return ISO.test(String(valeur || "")) ? String(valeur) : "";
}

export function plusJours(iso, jours) {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j + jours));
  return d.toISOString().slice(0, 10);
}

// Ajoute des mois en restant dans le mois visé (31 janvier + 1 mois = 28 ou 29 février).
export function plusMois(iso, mois) {
  const [a, m, j] = iso.split("-").map(Number);
  const cible = new Date(Date.UTC(a, m - 1 + mois, 1));
  const dernier = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(j, dernier));
  return cible.toISOString().slice(0, 10);
}

export function ecartJours(depuis, vers) {
  return Math.round((Date.parse(`${vers}T00:00:00Z`) - Date.parse(`${depuis}T00:00:00Z`)) / 86400000);
}

export function dateLongue(iso) {
  const d = dateValide(iso);
  if (!d) return "";
  const [a, m, j] = d.split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

function borner(valeur, [min, max], defaut) {
  const n = Math.round(Number(valeur));
  if (!Number.isFinite(n)) return defaut;
  return Math.min(max, Math.max(min, n));
}

export function normaliserReglages(reglages = {}) {
  const r = {
    rappelJours: borner(reglages?.rappelJours, BORNES_CYCLE.rappelJours, REGLAGES_CYCLE_DEFAUT.rappelJours),
    desactivationJours: borner(reglages?.desactivationJours, BORNES_CYCLE.desactivationJours, REGLAGES_CYCLE_DEFAUT.desactivationJours),
    archivageMois: borner(reglages?.archivageMois, BORNES_CYCLE.archivageMois, REGLAGES_CYCLE_DEFAUT.archivageMois),
  };
  // Le rappel part toujours avant la désactivation, jamais le jour même de la dernière activité.
  r.rappelJours = Math.min(r.rappelJours, r.desactivationJours - 1);
  return r;
}

export function cycleInitial(date) {
  return {
    etat: "actif",
    derniereConnexion: null,
    derniereActionEquipe: dateValide(date) || null,
    repriseLe: null,
    pause: null,
    rappelPour: null,
    desactiveLe: null,
    archiveLe: null,
    restaureLe: null,
    sessionsRevoqueesLe: null,
    services: { numero: "actif", textos: "actif", courriel: "actif" },
    entrants: "livres",
    donnees: "actives",
    facturable: true,
    debutFacturation: dateValide(date) || null,
    finFacturation: null,
    intervenus: [],
    journal: [],
    avis: [],
  };
}

export function assurerCycle(compte, date) {
  if (!compte.cycleVie || typeof compte.cycleVie !== "object") compte.cycleVie = cycleInitial(date);
  const base = cycleInitial(date);
  for (const [cle, valeur] of Object.entries(base)) {
    if (!(cle in compte.cycleVie)) compte.cycleVie[cle] = valeur;
  }
  if (!Array.isArray(compte.cycleVie.journal)) compte.cycleVie.journal = [];
  if (!Array.isArray(compte.cycleVie.avis)) compte.cycleVie.avis = [];
  if (!Array.isArray(compte.cycleVie.intervenus)) compte.cycleVie.intervenus = [];
  return compte.cycleVie;
}

// Dernière activité connue à la date donnée : connexion, action de l’équipe, rendez-vous passé,
// note de suivi, restauration, reprise après une pause. Une date future ne compte pas.
export function derniereActivite(compte, maintenant) {
  const cycle = compte?.cycleVie || {};
  const dates = [
    cycle.derniereConnexion,
    cycle.derniereActionEquipe,
    cycle.restaureLe,
    cycle.repriseLe,
    cycle.debutFacturation,
    ...(compte?.rendezvous || []).map((rdv) => rdv?.date),
    ...(compte?.notes || []).map((note) => note?.date),
  ].map(dateValide).filter((d) => d && d <= maintenant);
  return dates.sort().at(-1) || null;
}

/**
 * Étape où le compte devrait être à la date `maintenant`.
 * Retourne { etape, derniereActivite, dateRappel, dateDesactivation, dateArchivage, finPause }.
 * etape vaut « actif », « rappel » (actif, dans la fenêtre du rappel), « pause », « reprise »
 * (pause à lever), « desactive » ou « archive ».
 */
export function etapeCycleVie(compte, maintenant, reglages = REGLAGES_CYCLE_DEFAUT) {
  const r = normaliserReglages(reglages);
  const cycle = compte?.cycleVie || {};
  const etat = cycle.etat || "actif";
  const vide = { derniereActivite: derniereActivite(compte, maintenant), dateRappel: null, dateDesactivation: null, dateArchivage: null, finPause: null };
  if (etat === "archive") return { ...vide, etape: "archive", dateArchivage: cycle.archiveLe || null };
  if (etat === "desactive") {
    const depuis = dateValide(cycle.desactiveLe) || maintenant;
    const dateArchivage = plusMois(depuis, r.archivageMois);
    return { ...vide, etape: maintenant >= dateArchivage ? "archive" : "desactive", dateDesactivation: depuis, dateArchivage };
  }
  if (etat === "pause") {
    const finPause = dateValide(cycle.pause?.finPrevue) || null;
    return { ...vide, etape: finPause && maintenant >= finPause ? "reprise" : "pause", finPause };
  }
  const reference = vide.derniereActivite || maintenant;
  const dateDesactivation = plusJours(reference, r.desactivationJours);
  const dateRappel = plusJours(dateDesactivation, -r.rappelJours);
  const dateArchivage = plusMois(dateDesactivation, r.archivageMois);
  let etape = "actif";
  if (maintenant >= dateArchivage) etape = "archive";
  else if (maintenant >= dateDesactivation) etape = "desactive";
  else if (maintenant >= dateRappel) etape = "rappel";
  return { ...vide, etape, dateRappel, dateDesactivation, dateArchivage };
}

/**
 * Transitions à appliquer, dans l’ordre, pour amener le compte à la date `maintenant`.
 * Un rattrapage (évaluation manquée) date chaque transition à son échéance réelle.
 * Un rappel dont la fenêtre est passée n’est pas envoyé en retard.
 */
export function transitionsAFaire(compte, maintenant, reglages = REGLAGES_CYCLE_DEFAUT) {
  const r = normaliserReglages(reglages);
  const etape = etapeCycleVie(compte, maintenant, r);
  const cycle = compte?.cycleVie || {};
  const liste = [];
  if (etape.etape === "reprise") {
    liste.push({ type: "reprise", date: etape.finPause, motif: "date prévue" });
    const apres = structuredClone(compte);
    apres.cycleVie = { ...apres.cycleVie, etat: "actif", pause: null, repriseLe: etape.finPause };
    return [...liste, ...transitionsAFaire(apres, maintenant, r)];
  }
  if (etape.etape === "rappel" && cycle.rappelPour !== etape.dateDesactivation) {
    liste.push({ type: "rappel", date: maintenant, echeance: etape.dateDesactivation });
  }
  if ((cycle.etat || "actif") === "actif" && (etape.etape === "desactive" || etape.etape === "archive")) {
    liste.push({ type: "desactivation", date: etape.dateDesactivation });
    if (etape.etape === "archive") liste.push({ type: "archivage", date: etape.dateArchivage });
  }
  if (cycle.etat === "desactive" && etape.etape === "archive") liste.push({ type: "archivage", date: etape.dateArchivage });
  return liste;
}

function noter(cycle, entree) {
  cycle.journal.unshift(entree);
  return entree;
}

/**
 * Applique une transition. Retourne l’entrée du journal d’audit.
 * Désactivation : sessions révoquées, numéro, textos et courriel suspendus, entrants mis en
 * file, données conservées chiffrées, connexion bloquée sauf restauration.
 * Archivage : lecture seule, facturation arrêtée (facturable=false, finFacturation), numéro en réserve.
 */
export function appliquerTransition(compte, transition, moment, par = "Unira") {
  const cycle = assurerCycle(compte, moment.date);
  const date = dateValide(transition.date) || moment.date;
  const de = cycle.etat;
  if (transition.type === "rappel") {
    cycle.rappelPour = transition.echeance;
    return noter(cycle, { date: moment.date, heure: moment.heure, type: "rappel", de, vers: de, par, detail: `Désactivation prévue le ${dateLongue(transition.echeance)}` });
  }
  if (transition.type === "reprise") {
    cycle.etat = "actif";
    cycle.pause = null;
    cycle.repriseLe = date;
    return noter(cycle, { date, heure: moment.heure, type: "reprise", de, vers: "actif", par, detail: transition.motif || "" });
  }
  if (transition.type === "desactivation") {
    cycle.etat = "desactive";
    cycle.desactiveLe = date;
    cycle.sessionsRevoqueesLe = date;
    cycle.services = { numero: "suspendu", textos: "suspendu", courriel: "suspendu" };
    cycle.entrants = "en-file";
    cycle.donnees = "chiffrees";
    cycle.rappelPour = null;
    return noter(cycle, { date, heure: moment.heure, type: "desactivation", de, vers: "desactive", par, detail: "Sessions révoquées, services suspendus" });
  }
  if (transition.type === "archivage") {
    cycle.etat = "archive";
    cycle.archiveLe = date;
    cycle.services = { numero: "reserve", textos: "suspendu", courriel: "suspendu" };
    cycle.entrants = "en-file";
    cycle.donnees = "chiffrees";
    cycle.facturable = false;
    cycle.finFacturation = date;
    return noter(cycle, { date, heure: moment.heure, type: "archivage", de, vers: "archive", par, detail: "Lecture seule, facturation arrêtée, numéro en réserve" });
  }
  throw new Error(`Transition inconnue : ${transition.type}`);
}

// Connexion de l’usager : bloquée hors de l’état actif, sauf la pause, qu’elle lève.
export function noterConnexion(compte, moment) {
  const cycle = assurerCycle(compte, moment.date);
  if (cycle.etat === "desactive" || cycle.etat === "archive") return { ok: false, erreur: "bloque" };
  let entree = null;
  if (cycle.etat === "pause") entree = appliquerTransition(compte, { type: "reprise", date: moment.date, motif: "première connexion" }, moment, "Usager");
  cycle.derniereConnexion = moment.date;
  return { ok: true, entree };
}

// Action d’un membre actif de l’équipe au dossier : remet le compteur à zéro (pas la pause).
export function noterActionEquipe(compte, membreId, moment) {
  const cycle = assurerCycle(compte, moment.date);
  if (cycle.etat === "archive") return { ok: false, erreur: "archive" };
  if (cycle.etat === "actif" || cycle.etat === "pause") cycle.derniereActionEquipe = moment.date;
  if (membreId && !cycle.intervenus.includes(membreId)) cycle.intervenus.push(membreId);
  return { ok: true };
}

export function poserPause(compte, champs, moment, par) {
  const cycle = assurerCycle(compte, moment.date);
  if (cycle.etat !== "actif") return { ok: false, erreur: "etat" };
  const motif = MOTIFS_PAUSE[champs?.motif] ? champs.motif : "";
  const finPrevue = dateValide(champs?.finPrevue);
  if (finPrevue && finPrevue <= moment.date) return { ok: false, erreur: "date" };
  cycle.etat = "pause";
  cycle.pause = { depuis: moment.date, motif, finPrevue: finPrevue || null, par };
  cycle.rappelPour = null;
  const detail = [motif ? MOTIFS_PAUSE[motif] : "", finPrevue ? `fin prévue le ${dateLongue(finPrevue)}` : ""].filter(Boolean).join(", ");
  return { ok: true, entree: noter(cycle, { date: moment.date, heure: moment.heure, type: "pause", de: "actif", vers: "pause", par, detail }) };
}

export function leverPause(compte, moment, par) {
  const cycle = assurerCycle(compte, moment.date);
  if (cycle.etat !== "pause") return { ok: false, erreur: "etat" };
  return { ok: true, entree: appliquerTransition(compte, { type: "reprise", date: moment.date, motif: "levée" }, moment, par) };
}

// Restauration : remet le compte actif, rouvre les services, reprend la facturation après une archive.
export function restaurerCycle(compte, moment, par, voie = "equipe") {
  const cycle = assurerCycle(compte, moment.date);
  const de = cycle.etat;
  if (de !== "desactive" && de !== "archive") return { ok: false, erreur: "etat" };
  cycle.etat = "actif";
  cycle.restaureLe = moment.date;
  cycle.services = { numero: "actif", textos: "actif", courriel: "actif" };
  cycle.entrants = "livres";
  cycle.donnees = "actives";
  cycle.desactiveLe = null;
  cycle.rappelPour = null;
  if (de === "archive") {
    cycle.archiveLe = null;
    cycle.facturable = true;
    cycle.debutFacturation = moment.date;
    cycle.finFacturation = null;
  }
  return { ok: true, entree: noter(cycle, { date: moment.date, heure: moment.heure, type: "restauration", de, vers: "actif", par, detail: voie === "recuperation" ? "Identité vérifiée en personne" : de === "archive" ? "Depuis l’archive, avec l’organisme" : "" }) };
}

export function estFacturable(compte) {
  return (compte?.cycleVie?.facturable ?? true) !== false;
}

export function comptesFacturables(comptes) {
  return (comptes || []).filter(estFacturable).length;
}

export function compteModifiable(compte) {
  return (compte?.cycleVie?.etat || "actif") !== "archive";
}

/* ---------- Avis par courriel ---------- */

// « de Noémie », « d’Alexis » : élision devant une voyelle ou un h muet.
export function de(nom) {
  return /^[aeiouyhàâäéèêëîïôöùûü]/i.test(String(nom || "")) ? `d’${nom}` : `de ${nom}`;
}

const OBJETS = {
  rappel: (nom) => `Compte ${de(nom)} : désactivation prévue`,
  desactivation: (nom) => `Compte ${de(nom)} désactivé`,
  archivage: (nom) => `Compte ${de(nom)} archivé`,
  restauration: (nom) => `Compte ${de(nom)} restauré`,
};

export function composerAvis(type, { nom, organisme, date, echeance, reglages = REGLAGES_CYCLE_DEFAUT }) {
  const r = normaliserReglages(reglages);
  const lignes = {
    rappel: [
      `Le compte Unira ${de(nom)} sera désactivé le ${dateLongue(echeance)}, faute d’activité.`,
      "Une connexion de la personne, une action au dossier, un rendez-vous ou une pause l’évite.",
    ],
    desactivation: [
      `Le compte Unira ${de(nom)} est désactivé depuis le ${dateLongue(date)}, après ${r.desactivationJours} jours sans activité.`,
      "Sessions fermées. Numéro, textos et courriel suspendus. Messages entrants gardés en file. Données conservées chiffrées.",
      `Restauration possible jusqu’au ${dateLongue(echeance)}, depuis le dossier.`,
    ],
    archivage: [
      `Le compte Unira ${de(nom)} est archivé depuis le ${dateLongue(date)}.`,
      "Dossier en lecture seule. Facturation arrêtée. Numéro mis en réserve.",
      `Restauration possible avec l’accord de ${organisme}.`,
    ],
    restauration: [
      `Le compte Unira ${de(nom)} est actif de nouveau depuis le ${dateLongue(date)}.`,
      "Numéro, textos et courriel rétablis.",
    ],
  }[type];
  if (!lignes) throw new Error(`Avis inconnu : ${type}`);
  return {
    objet: OBJETS[type](nom),
    corps: ["Bonjour,", "", ...lignes, "", "Vous recevez cet avis parce que vous êtes intervenu·e au dossier.", "", "Unira"].join("\n"),
  };
}

/**
 * Interface d’envoi. La démo met l’avis en file dans le dossier (visible par l’équipe) ;
 * la production branchera ici l’envoi SMTP (Stalwart), sans changer l’appelant.
 */
export function creerEnvoyeurDemo() {
  return {
    envoyer(compte, avis) {
      const cycle = assurerCycle(compte, avis.date);
      const entree = { ...avis, statut: "en-file", canal: "demo" };
      cycle.avis.unshift(entree);
      return { ok: true, avis: entree };
    },
  };
}
