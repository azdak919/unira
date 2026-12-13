/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Espace intervenant, tiers et organisme : tout part d’un usager choisi.
   L’usager actif vit dans l’adresse (#/intervenant/personnes/<id>/…). Ce module décide,
   pour cet usager seul, quelles parties du dossier existent et lesquelles sont ouvertes.
   Il ne lit rien d’un autre dossier : l’app et le serveur s’en servent pour refuser. */

import { IDS_MODULES, moduleAutorise } from "./acces-modules.js";

/** Parties du dossier : [id, libellé, symbole, sous-chemin, modules dont un suffit (vide : toujours ; « * » : n’importe lequel)]. */
export const PARTIES_DOSSIER = [
  ["dossier", "Dossier", "tableau", "", []],
  ["agenda", "Agenda", "agenda", "agenda", ["agenda"]],
  ["courriel", "Courriel", "courriel", "courriel", ["courriel"]],
  ["textos", "Messagerie texte", "textos", "textos", ["textos"]],
  ["telephone", "Téléphone et boîte vocale", "telephone", "telephone", ["telephone"]],
  ["papiers", "Courrier et documents", "papiers", "papiers", ["courrier", "coffre"]],
  ["demarches", "Démarches", "demarches", "demarches", ["demarches"]],
  ["parcours", "Parcours", "parcours", "parcours", []],
  ["acces", "Accès", "acces", "acces", []],
  // Ressources ne lit rien du dossier (répertoire public) : toujours ouvert.
  ["ressources", "Ressources", "ressources", "ressources", []],
  // Perte ou vol sert quand la personne a perdu son téléphone et ne peut plus ouvrir d’accès :
  // ouvert dès qu’elle a un lien avec l’organisme (un accès, même en attente ou expiré).
  ["perte", "Perte ou vol", "perte", "perte", ["lien"]],
];

/** Anciennes entrées transversales du menu : sans usager choisi, elles ramènent au choix. */
export const VUES_SANS_USAGER = ["agenda", "notes", "acces", "papiers", "courriel", "documents", "courrier", "demarches", "perte", "parcours"];

/** Onglets de « Courrier et documents » : [id, module requis]. */
export const ONGLETS_PAPIERS = [
  ["courrier", "courrier"],
  ["documents", "coffre"],
];

/** Partie du dossier visée par un sous-chemin (« agenda », « papiers »…), ou null si elle n’existe pas. */
export function partieDeSousChemin(sous) {
  const cle = sous || "";
  return PARTIES_DOSSIER.find((partie) => partie[3] === cle) || null;
}

function ouvre(personne, module, intervenant, options) {
  return moduleAutorise(personne, module, intervenant, options);
}

/** Cette partie du dossier est-elle ouverte à cet intervenant, pour CET usager ? */
export function partieAutorisee(personne, id, intervenant, options = {}) {
  if (!personne || !intervenant) return false;
  const partie = PARTIES_DOSSIER.find((item) => item[0] === id);
  if (!partie) return false;
  // Un module masqué par l’administration de la démo disparaît aussi du dossier.
  if (typeof options.partieActive === "function" && !options.partieActive(id)) return false;
  if (id === "parcours") return options.parcoursVisible === true;
  if (partie[4].includes("lien")) {
    const lien = (personne.acces || []).some((acces) => acces?.organisme && acces.organisme === intervenant.organisme);
    return lien || IDS_MODULES.some((module) => ouvre(personne, module, intervenant, options));
  }
  const modules = partie[4].includes("*") ? IDS_MODULES : partie[4];
  if (!modules.length) return true;
  return modules.some((module) => ouvre(personne, module, intervenant, options));
}

/** Onglets de « Courrier et documents » que cet usager a ouverts à cet intervenant. */
export function ongletsPapiersAutorises(personne, intervenant, options = {}) {
  return ONGLETS_PAPIERS.filter(([, module]) => ouvre(personne, module, intervenant, options)).map(([id]) => id);
}

/** Entrées du menu du dossier : seulement ce que cet usager a partagé. */
export function entreesDossier(personne, intervenant, options = {}) {
  return PARTIES_DOSSIER
    .filter(([id]) => partieAutorisee(personne, id, intervenant, options))
    .map(([id, libelle, symbole, sous]) => ({
      id,
      libelle,
      symbole,
      chemin: `personnes/${personne.id}${sous ? `/${sous}` : ""}`,
    }));
}

/**
 * Menu complet du dossier : tous les modules, dans l’ordre de l’app de l’usager, avec l’état de chacun.
 * Un module que l’usager n’a pas partagé reste dans le menu, marqué `bloque`, pour pouvoir demander l’accès.
 */
export function entreesDossierToutes(personne, intervenant, options = {}) {
  return PARTIES_DOSSIER
    .filter(([id]) => typeof options.partieActive !== "function" || options.partieActive(id))
    .map(([id, libelle, symbole, sous]) => ({
      id,
      libelle,
      symbole,
      chemin: `personnes/${personne.id}${sous ? `/${sous}` : ""}`,
      bloque: !partieAutorisee(personne, id, intervenant, options),
    }));
}

/** Route d’un lien profond, lue dans les segments après « intervenant ». */
export function lireRouteDossier(segments) {
  const [id, sous, suite] = segments;
  if (!id) return { id: null, sous: null, suite: null };
  return { id, sous: sous || null, suite: suite || null };
}

/** Le dossier demandé est-il lisible ? Refus si l’usager est inconnu ou la partie fermée. */
export function lectureDossier(personnes, route, intervenant, options = {}) {
  const personne = (personnes || []).find((item) => item.id === route?.id) || null;
  if (!personne) return { ok: false, erreur: "personne" };
  const partie = partieDeSousChemin(route.sous === "avis" ? "" : route.sous);
  if (!partie) return { ok: false, erreur: "partie", personne };
  if (!partieAutorisee(personne, partie[0], intervenant, options)) return { ok: false, erreur: "ferme", personne };
  if (partie[0] === "papiers" && route.suite && !ongletsPapiersAutorises(personne, intervenant, options).includes(route.suite)) {
    return { ok: false, erreur: "ferme", personne };
  }
  return { ok: true, personne, partie: partie[0] };
}

/** Une action visant l’usager `cible` n’est permise que depuis le dossier de cet usager. */
export function actionDansLeDossier(route, cible) {
  return Boolean(route?.id) && String(route.id) === String(cible || "");
}
