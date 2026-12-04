/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Cases à cocher et précision « Autre », pour les choix répétitifs. */

import { echapper } from "./texte.js";

export const CHOIX = {
  "motifs-acces": [
    ["suivi", "Suivi administratif"],
    ["rendez-vous", "Rendez-vous et rappels"],
    ["courrier", "Courrier"],
    ["papiers", "Papiers choisis"],
  ],
  "lieux-consentement": [
    ["comptoir", "Comptoir"],
    ["appel", "Appel"],
    ["rencontre", "Rencontre"],
    ["courriel", "Courriel"],
  ],
  billets: [
    ["perte", "Appareil perdu ou volé"],
    ["courrier", "Problème de courrier ou d’adresse"],
    ["acces", "Question sur les accès ou les documents"],
    ["aide", "Aide pour utiliser Unira"],
  ],
  notes: [
    ["rappel", "Rappel"],
    ["rendez-vous", "Rendez-vous"],
    ["courrier", "Courrier"],
    ["demarche", "Démarche"],
    ["personnel", "Note personnelle"],
  ],
  rappels: [
    ["comptoir", "Passer au comptoir"],
    ["courrier", "Courrier à retirer"],
    ["rendez-vous", "Rendez-vous"],
    ["demarche", "Démarche"],
  ],
  "acces-couverts": [
    ["courrier", "Courrier"],
    ["papiers", "Papiers"],
    ["agenda", "Agenda"],
    ["demarches", "Démarches"],
    ["textos", "Rappels par messagerie texte"],
  ],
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

export function htmlCases({ nom, legende, options, obligatoire = true }) {
  const cases = options.map(([id, libelle]) => `<label class="ligne-choix"><input type="checkbox" name="${echapper(nom)}" value="${echapper(id)}"> ${echapper(libelle)}</label>`).join("");
  const precisionId = `${nom}-precision`;
  return `<fieldset class="choix-groupe" data-choix="${echapper(nom)}">
    <legend>${echapper(legende)}${obligatoire ? "" : " <span class=\"meta\">(facultatif)</span>"}</legend>
    <div class="choix-cases">${cases}<label class="ligne-choix"><input type="checkbox" name="${echapper(nom)}" value="autre" data-choix-autre="${echapper(nom)}"> Autre</label></div>
    <div class="field choix-precision" data-precision-pour="${echapper(nom)}" hidden>
      <label for="${echapper(precisionId)}">Précision</label>
      <input id="${echapper(precisionId)}" name="${echapper(nom)}-precision" maxlength="160" autocomplete="off">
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
