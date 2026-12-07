/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Cases à cocher et précision « Autre », pour les choix répétitifs. */

import { MODULES_ACCES, libelleEquipe } from "./acces-modules.js";
import { idDemoPourAcces } from "./modules-app.js";
import { moduleActif, reglagesDemoParDefaut } from "./reglages-demo.js";
import { aLOrganisme, echapper } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

export const ID_ACCES_COMPLET = "complet";
export const LIBELLE_ACCES_COMPLET = "Accès complet";

// Les modules du site, dans l’ordre de la navigation (js/acces-modules.js).
export const ACCES_STANDARDS = MODULES_ACCES.map(([id, libelle]) => [id, libelle]);


export const CHOIX = {
  "motifs-acces": [
    ["suivi", "Suivi administratif"],
    ["rendez-vous", "Rendez-vous et rappels"],
    ["logement", "Logement"],
    ["finances", "Impôt et aide financière"],
  ],
  "lieux-consentement": [
    ["comptoir", "Comptoir"],
    ["appel", "Appel"],
    ["rencontre", "Rencontre"],
    ["courriel", "Courriel"],
  ],
  billets: [
    ["demarche", "Question sur une démarche"],
    ["perte", "Appareil perdu ou volé"],
    ["courrier", "Problème de courrier ou d’adresse"],
    ["acces", "Question sur les accès ou les documents"],
    ["aide", "Aide pour utiliser Unira"],
  ],
  rappels: [
    ["comptoir", "Passer au comptoir"],
    ["courrier", "Courrier à retirer"],
    ["rendez-vous", "Rendez-vous"],
    ["demarche", "Démarche"],
  ],
  "acces-couverts": ACCES_STANDARDS,
  rencontres: [
    ["suivi", "Suivi"],
    ["clinique", "Clinique"],
    ["comptoir", "Comptoir"],
    ["demarche", "Démarche"],
  ],
  signalement: [
    ["affichage", "Affichage"],
    ["bouton", "Bouton qui ne répond pas"],
    ["texte", "Texte peu clair"],
    ["confidentialite", "Confidentialité ou accès"],
  ],
};

export function htmlCases({ nom, legende, options, obligatoire = true, type = "checkbox" }) {
  const genre = type === "radio" ? "radio" : "checkbox";
  const cases = options.map(([id, libelle]) => `<label class="ligne-choix"><input type="${genre}" name="${echapper(nom)}" value="${echapper(id)}" ${SANS_GESTIONNAIRE}> ${echapper(libelle)}</label>`).join("");
  const precisionId = `${nom}-precision`;
  return `<fieldset class="choix-groupe" data-choix="${echapper(nom)}">
    <legend><span class="intitule">${echapper(legende)}${obligatoire ? "" : ' <span class="aide">Facultatif</span>'}</span></legend>
    <div class="choix-cases">${cases}<label class="ligne-choix"><input type="${genre}" name="${echapper(nom)}" value="autre" data-choix-autre="${echapper(nom)}" ${SANS_GESTIONNAIRE}> Autre</label></div>
    <div class="field choix-precision" data-precision-pour="${echapper(nom)}" hidden>
      <label for="${echapper(precisionId)}">Précision</label>
      <input id="${echapper(precisionId)}" name="${echapper(nom)}-precision" maxlength="160" ${SANS_GESTIONNAIRE}>
    </div>
  </fieldset>`;
}

export function lireChoix(donnees, nom, options) {
  const bruts = typeof donnees.getAll === "function" ? donnees.getAll(nom) : [];
  const ids = bruts.map((valeur) => String(valeur || "").trim()).filter(Boolean);
  const connus = new Map(options);
  const etiquettes = [];
  for (const id of ids) {
    if (id === "autre") continue;
    if (connus.has(id)) etiquettes.push(connus.get(id));
  }
  const autre = ids.includes("autre");
  const precision = String(donnees.get?.(`${nom}-precision`) || "").trim().slice(0, 160);
  if (!etiquettes.length && !autre) return { ok: false, erreur: "vide", ids, etiquettes, precision: "", texte: "", suggestion: null };
  if (autre && !precision) return { ok: false, erreur: "precision", ids, etiquettes, precision: "", texte: "", suggestion: null };
  if (autre) etiquettes.push(precision);
  return {
    ok: true,
    ids,
    etiquettes,
    precision: autre ? precision : "",
    texte: etiquettes.join(", "),
    suggestion: autre ? { famille: nom, precision } : null,
  };
}

export function basculerPrecision(caseAutre) {
  if (!caseAutre) return null;
  const nom = caseAutre.getAttribute("data-choix-autre") || "";
  const racine = caseAutre.closest("form, dialog, .panel, fieldset") || caseAutre.parentElement;
  const zone = racine?.querySelector(`[data-precision-pour="${nom}"]`);
  if (!zone) return null;
  zone.hidden = !caseAutre.checked;
  if (caseAutre.checked) zone.querySelector("input, textarea")?.focus();
  return zone;
}

export function htmlAccesCouverts({ nom, legende, classe = "", icone = null, reglages = null }) {
  const actif = reglages || reglagesDemoParDefaut();
  const visibles = MODULES_ACCES.filter(([id]) => moduleActif(idDemoPourAcces(id), actif));
  const complet = `<label class="ligne-choix ligne-acces-complet"><input type="checkbox" name="${echapper(nom)}" id="${echapper(nom)}-${ID_ACCES_COMPLET}" value="${ID_ACCES_COMPLET}" data-acces-complet> <span><strong>${LIBELLE_ACCES_COMPLET}</strong></span></label>`;
  const cases = visibles.map(([id, libelle, symbole]) => `<label class="ligne-choix ligne-module"><input type="checkbox" name="${echapper(nom)}" id="${echapper(nom)}-${echapper(id)}" value="${echapper(id)}" data-acces-standard> ${icone ? `<span class="module-icone">${icone(symbole)}</span>` : ""}<span>${echapper(libelle)}</span></label>`).join("");
  const classes = ["choix-groupe", classe].filter(Boolean).join(" ");
  return `<fieldset class="${classes}" data-choix="${echapper(nom)}" data-acces-couverts>
    <legend>${echapper(legende)}</legend>
    <div class="choix-cases">${complet}${cases}</div>
  </fieldset>`;
}

/** Case « Équipe de [organisme] », cochée par défaut : l’accès vaut pour toute l’équipe. */
export function htmlEquipeOrganisme({ organisme, nom = "equipe", coche = true }) {
  return `<label class="ligne-choix ligne-equipe"><input type="checkbox" name="${echapper(nom)}" value="1"${coche ? " checked" : ""} data-acces-equipe> <span>${echapper(libelleEquipe(organisme))}</span></label>`;
}

export function etatAccesComplet(etat, cible, coche) {
  const standards = { ...(etat?.standards || {}) };
  if (cible === ID_ACCES_COMPLET) {
    for (const id of Object.keys(standards)) standards[id] = Boolean(coche);
    return { complet: Boolean(coche), standards };
  }
  if (Object.prototype.hasOwnProperty.call(standards, cible)) {
    standards[cible] = Boolean(coche);
    return { complet: Object.values(standards).every(Boolean), standards };
  }
  return { complet: Boolean(etat?.complet), standards };
}

export function appliquerAccesComplet(caseModifiee) {
  if (!caseModifiee?.closest) return null;
  const groupe = caseModifiee.closest("[data-acces-couverts]");
  if (!groupe) return null;
  const complet = groupe.querySelector("[data-acces-complet]");
  const cases = [...groupe.querySelectorAll("[data-acces-standard]")];
  if (!complet || !cases.length) return null;
  const standards = {};
  for (const item of cases) standards[item.value] = item.checked;
  const cible = caseModifiee.hasAttribute("data-acces-complet") ? ID_ACCES_COMPLET : caseModifiee.value;
  const suivant = etatAccesComplet({ complet: complet.checked, standards }, cible, caseModifiee.checked);
  complet.checked = suivant.complet;
  for (const item of cases) item.checked = Boolean(suivant.standards[item.value]);
  return suivant;
}

export function idsAccesSoumis(choix) {
  const ids = choix?.complet ? [ID_ACCES_COMPLET, ...(choix.elements || [])] : [...(choix?.elements || [])];
  if (choix?.precision) ids.push("autre");
  return ids;
}

export function lireAccesCouverts(donnees, nom) {
  const bruts = typeof donnees.getAll === "function" ? donnees.getAll(nom) : [];
  const ids = bruts.map((valeur) => String(valeur || "").trim()).filter(Boolean);
  const autre = ids.includes("autre");
  const precision = String(donnees.get?.(`${nom}-precision`) || "").trim().slice(0, 160);
  const coches = ACCES_STANDARDS.map(([id]) => id).filter((id) => ids.includes(id));
  const complet = ids.includes(ID_ACCES_COMPLET) || (ACCES_STANDARDS.length > 0 && coches.length === ACCES_STANDARDS.length);
  if (!coches.length && !complet && !autre) {
    return { ok: false, erreur: "vide", ids, elements: [], precision: "", texte: "", complet: false, suggestion: null };
  }
  if (autre && !precision) {
    return { ok: false, erreur: "precision", ids, elements: [], precision: "", texte: "", complet: false, suggestion: null };
  }
  const elements = complet ? ACCES_STANDARDS.map(([id]) => id) : coches;
  const texte = complet
    ? (precision ? `${LIBELLE_ACCES_COMPLET} — ${precision}` : LIBELLE_ACCES_COMPLET)
    : [...elements.map((id) => ACCES_STANDARDS.find(([cle]) => cle === id)[1]), precision].filter(Boolean).join(", ");
  return {
    ok: true,
    ids,
    elements,
    complet,
    precision: autre ? precision : "",
    texte,
    suggestion: autre ? { famille: nom, precision } : null,
  };
}

export function lireEquipe(donnees, nom = "equipe") {
  return donnees?.get?.(nom) === "1";
}

export function choixRappels(nomOrganisme, article) {
  return CHOIX.rappels.map(([id, libelle]) => (
    id === "comptoir" ? [id, `Passer ${aLOrganisme(nomOrganisme, { article })}`] : [id, libelle]
  ));
}
