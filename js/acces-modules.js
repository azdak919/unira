/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Les modules du site : ce que l’usager accorde, et le moteur qui l’applique.
   Un accès donne un ou plusieurs modules, jamais un objet précis.
   Les modules suivent la navigation de l’app : Courriel, Messagerie texte, Téléphone
   (avec la boîte vocale et le bottin), Coffre-fort, Courrier, Agenda, Démarches.
   Le module Notes a été retiré de l’interface (décision de Charles, 6 décembre 2026) ;
   les données déjà enregistrées sont conservées. */

import { deLOrganisme } from "./texte.js";

// [identifiant, libellé, icône de l’app]
export const MODULES_ACCES = [
  ["courriel", "Courriel", "courriel"],
  ["textos", "Messagerie texte", "textos"],
  ["telephone", "Téléphone et boîte vocale", "telephone"],
  ["coffre", "Coffre-fort", "coffre"],
  ["courrier", "Courrier", "courrier"],
  ["agenda", "Agenda", "agenda"],
  ["demarches", "Démarches", "demarches"],
];

export const IDS_MODULES = MODULES_ACCES.map(([id]) => id);

// L’accès d’accompagnement de l’équipe (hérité) couvre ces modules ; le détail se règle élément par élément.
export const MODULES_EQUIPE_SOINS = ["courrier", "coffre", "agenda", "demarches"];

// Anciens identifiants de cases, lus à la migration et à la saisie.
const ANCIENS = {
  courrier: ["courrier"],
  papiers: ["coffre"],
  agenda: ["agenda"],
  demarches: ["demarches"],
  messages: ["courriel", "textos"],
  notes: ["notes"],
};

export function moduleConnu(id) {
  return IDS_MODULES.includes(id);
}

const MODULES_RETIRES = { notes: "Notes" };

export function libelleModule(id) {
  return MODULES_ACCES.find(([cle]) => cle === id)?.[1] || MODULES_RETIRES[id] || String(id || "");
}

export function symboleModule(id) {
  return MODULES_ACCES.find(([cle]) => cle === id)?.[2] || "acces";
}

/** Ordonne et dédoublonne des identifiants de modules, en convertissant les anciens. */
export function normaliserModules(ids) {
  const vus = new Set();
  for (const brut of Array.isArray(ids) ? ids : []) {
    const id = String(brut);
    for (const module of (IDS_MODULES.includes(id) ? [id] : ANCIENS[id] || [])) vus.add(module);
  }
  return IDS_MODULES.filter((id) => vus.has(id));
}

/** Convertit les anciennes cases ; « textos » (rappels) n’ouvre pas la lecture des textos. */
export function depuisAnciensElements(ids) {
  const liste = Array.isArray(ids) ? ids.map(String) : [];
  return { elements: normaliserModules(liste.filter((id) => id !== "textos")), rappels: liste.includes("textos") };
}

export function phraseModules(elements) {
  const ids = normaliserModules(elements);
  if (ids.length === IDS_MODULES.length) return "Accès complet";
  return ids.map(libelleModule).join(", ");
}

export function modulesDeAcces(acces) {
  if (!acces) return [];
  // « Accès complet » couvre tous les modules, ceux d’aujourd’hui et ceux qu’on ajoutera.
  if (acces.complet === true) return [...IDS_MODULES];
  if (acces.equipeSoins) return MODULES_EQUIPE_SOINS;
  return normaliserModules(acces.elements);
}

// Intervenants d’organismes qui ne sont pas l’organisme de la démo. Démo seulement.
export const PERSONNEL_PARTENAIRES = [
  { id: "ext-quai-gagnon", nom: "Élise Gagnon", role: "Infirmière de liaison", organisme: "Clinique du Quai", emploi: { actif: true } },
  { id: "ext-quai-beaulieu", nom: "Luc Beaulieu", role: "Secrétaire médical", organisme: "Clinique du Quai", emploi: { actif: true } },
  { id: "ext-omh-dube", nom: "Patrick Dubé", role: "Conseiller en logement", organisme: "Office municipal d’habitation de Québec", emploi: { actif: true } },
  { id: "ext-omh-roy", nom: "Sophie Roy", role: "Agente de location", organisme: "Office municipal d’habitation de Québec", emploi: { actif: true } },
  { id: "ext-clsc-cote", nom: "Mélanie Côté", role: "Travailleuse sociale", organisme: "CLSC de la Haute-Ville", emploi: { actif: true } },
  { id: "ext-clsc-paradis", nom: "Hugo Paradis", role: "Infirmier", organisme: "CLSC de la Haute-Ville", emploi: { actif: true } },
  { id: "ext-impot-ouellet", nom: "Nadia Ouellet", role: "Bénévole en impôt", organisme: "Clinique d’impôt communautaire", emploi: { actif: true } },
  { id: "ext-logement-st-pierre", nom: "Jacques St-Pierre", role: "Conseiller", organisme: "Aide au logement de Québec", emploi: { actif: true } },
  { id: "ext-juridique-tardif", nom: "Isabelle Tardif", role: "Avocate", organisme: "Aide juridique de Québec", emploi: { actif: true } },
];

/** « Équipe de la Maison des Berges », « Équipe de l’Aide juridique de Québec » : l’article suit le nom. */
export function libelleEquipe(organisme) {
  return `Équipe ${deLOrganisme(organisme)}`;
}

export function membresOrganisme(organisme, personnel) {
  return (personnel || []).filter((membre) => membre.organisme === organisme && membre.emploi?.actif === true);
}

export function trouverIntervenant(personnel, { id, nom, organisme }) {
  return (personnel || []).find((membre) => (id ? membre.id === id : membre.nom === nom) && (!organisme || membre.organisme === organisme)) || null;
}

export function accesExpire(acces, aujourdhui) {
  return Boolean(acces?.dateFin && aujourdhui && String(acces.dateFin) < String(aujourdhui));
}

// Un accès expire bientôt dans ce délai (en jours) avant sa date de fin.
export const DELAI_EXPIRE_BIENTOT = 30;

function ecartEnJours(depuis, vers) {
  const a = Date.parse(`${depuis}T00:00:00Z`);
  const b = Date.parse(`${vers}T00:00:00Z`);
  return Number.isNaN(a) || Number.isNaN(b) ? Infinity : Math.round((b - a) / 86400000);
}

/** « bientot », « expire » ou « » : l’état de l’échéance d’un accès, à la date donnée. */
export function etatEcheance(acces, aujourdhui, delai = DELAI_EXPIRE_BIENTOT) {
  if (!acces || !aujourdhui) return "";
  if (acces.statut === "inactif" && acces.motif === "expire") return acces.renouvelePar ? "" : "expire";
  if (acces.statut !== "actif" || !acces.dateFin) return "";
  if (accesExpire(acces, aujourdhui)) return "expire";
  return ecartEnJours(aujourdhui, acces.dateFin) <= delai ? "bientot" : "";
}

/** La demande porte-t-elle le nom de cet intervenant ? */
export function accesNominatif(acces, intervenant) {
  if (!acces || !intervenant) return false;
  if (acces.intervenantId) return acces.intervenantId === intervenant.id;
  return Boolean(acces.contact) && acces.contact === intervenant.nom;
}

/**
 * Un accès ouvre un module à un intervenant si, ensemble :
 * l’accès est actif et non expiré, il couvre le module, il vient de l’organisme de l’intervenant,
 * l’intervenant est en emploi, et il est le demandeur nommé ou l’accès est étendu à toute l’équipe.
 */
export function accesOuvreModule(acces, module, intervenant, { aujourdhui = "", personnel = [] } = {}) {
  if (!acces || !intervenant || acces.statut !== "actif" || accesExpire(acces, aujourdhui)) return false;
  if (!modulesDeAcces(acces).includes(module)) return false;
  if (!acces.organisme || acces.organisme !== intervenant.organisme) return false;
  const membre = trouverIntervenant(personnel, intervenant);
  if (!membre || membre.emploi?.actif !== true) return false;
  if (acces.parEquipe === true || acces.equipeSoins === true) return true;
  return acces.intervenantId === intervenant.id;
}

export function accesPourModule(personne, module, intervenant, options = {}) {
  const liste = Array.isArray(personne?.acces) ? personne.acces : [];
  const candidats = liste.filter((acces) => accesOuvreModule(acces, module, intervenant, options));
  // Le demandeur nommé passe avant l’accès d’équipe : c’est lui que le journal retient.
  return candidats.find((acces) => accesNominatif(acces, intervenant)) || candidats[0] || null;
}

export function moduleAutorise(personne, module, intervenant, options = {}) {
  return Boolean(accesPourModule(personne, module, intervenant, options));
}

export function modulesAutorises(personne, intervenant, options = {}) {
  return IDS_MODULES.filter((module) => moduleAutorise(personne, module, intervenant, options));
}
