/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Assistant à une question à la fois pour les formulaires de l’usager : des choix (puces à cocher ou à
   sélectionner), jamais de texte libre, sauf un champ court qui n’apparaît que si « Autre » est choisi.
   Se place dans une fenêtre de feuille.js (option `assistant`). Précédent, Suivant, puis le bouton principal
   à la dernière question. Sans script, toutes les questions restent visibles dans le formulaire. */

import { echapper } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

/**
 * @param {string} id préfixe des identifiants
 * @param {Array<{id:string, question:string, mode:"unique"|"multiple", options:Array<[string,string]>,
 *   valeur?:string|string[], autre?:{nom:string, etiquette:string, valeur?:string, max?:number}}>} etapes
 */
export function htmlQuestions(id, etapes) {
  const total = etapes.length;
  const corps = etapes.map((etape, index) => {
    const valeurs = new Set([].concat(etape.valeur ?? []));
    const type = etape.mode === "multiple" ? "checkbox" : "radio";
    const declencheurs = new Set(etape.autre?.valeurs || ["autre"]);
    const puces = (etape.options || []).map(([valeur, libelle]) => {
      const attributs = `${valeurs.has(valeur) ? " checked" : ""}${declencheurs.has(valeur) ? " data-declencheur" : ""}`;
      return `<label class="choix-puce"><input type="${type}" name="${echapper(etape.id)}" value="${echapper(valeur)}"${attributs} ${SANS_GESTIONNAIRE}><span>${echapper(libelle)}</span></label>`;
    }).join("");
    const autre = etape.autre
      ? `<div class="field assistant-autre" data-autre-champ${[...valeurs].some((v) => declencheurs.has(v)) ? "" : " hidden"}><label for="${echapper(id)}-${echapper(etape.autre.nom)}">${echapper(etape.autre.etiquette)}</label><input id="${echapper(id)}-${echapper(etape.autre.nom)}" name="${echapper(etape.autre.nom)}" maxlength="${etape.autre.max || 40}" value="${echapper(etape.autre.valeur || "")}" autocomplete="off" ${SANS_GESTIONNAIRE}></div>`
      : "";
    return `<fieldset class="assistant-etape" data-question="${index}"${index ? " hidden" : ""}>
      <legend tabindex="-1">${echapper(etape.question)}</legend>
      ${etape.corps ? `<div class="assistant-champs">${etape.corps}</div>` : ""}${puces ? `<div class="choix-puces choix-puces-${etape.mode}">${puces}</div>` : ""}${autre}
    </fieldset>`;
  }).join("");
  return `<p class="assistant-progres" data-assistant-progres aria-live="polite">Question 1 sur ${total}</p>
    <div class="assistant-barre" aria-hidden="true"><span data-assistant-barre style="width:${Math.round(100 / total)}%"></span></div>${corps}`;
}

function montrer(fenetre, index) {
  const etapes = [...fenetre.querySelectorAll(".assistant-etape")];
  const dernier = etapes.length - 1;
  const courant = Math.max(0, Math.min(index, dernier));
  etapes.forEach((etape, i) => { etape.hidden = i !== courant; });
  fenetre.dataset.questionCourante = String(courant);
  const progres = fenetre.querySelector("[data-assistant-progres]");
  if (progres) progres.textContent = `Question ${courant + 1} sur ${etapes.length}`;
  const barre = fenetre.querySelector("[data-assistant-barre]");
  if (barre) barre.style.width = `${Math.round(((courant + 1) / etapes.length) * 100)}%`;
  fenetre.querySelector("[data-assistant-precedent]").hidden = courant === 0;
  fenetre.querySelector("[data-assistant-suivant]").hidden = courant === dernier;
  fenetre.querySelector("[data-assistant-fin]").hidden = courant !== dernier;
  etapes[courant]?.querySelector("legend")?.focus();
}

/** Pied d’un assistant posé dans une page (pas dans une fenêtre) : actions groupées en bas, à droite. */
export function htmlPiedAssistant({ retour, valider = "Enregistrer", annuler = "Annuler" }) {
  return `<div class="assistant-pied">
    <a class="btn" href="${echapper(retour)}">${echapper(annuler)}</a>
    <span class="assistant-pied-actions">
      <button type="button" class="btn" data-assistant-precedent hidden>Précédent</button>
      <button type="button" class="btn primary" data-assistant-suivant>Suivant</button>
      <button type="submit" class="btn primary" data-assistant-fin hidden>${echapper(valider)}</button>
    </span>
  </div>`;
}

/** Remet l’assistant à la première question à chaque ouverture. */
export function reinitialiserAssistant(fenetre) {
  if (fenetre?.matches?.("[data-assistant]")) montrer(fenetre, 0);
}

export function brancherAssistants(doc) {
  doc.addEventListener("click", (event) => {
    const bouton = event.target.closest?.("[data-assistant-suivant], [data-assistant-precedent]");
    if (!bouton) return;
    const fenetre = bouton.closest("[data-assistant]");
    if (!fenetre) return;
    const courant = Number(fenetre.dataset.questionCourante || 0);
    montrer(fenetre, courant + (bouton.matches("[data-assistant-suivant]") ? 1 : -1));
  });
  // « Autre » ouvre un champ court, et lui seul ; « Autre » décoché le referme.
  doc.addEventListener("change", (event) => {
    const etape = event.target.closest?.(".assistant-etape");
    if (!etape) return;
    const champ = etape.querySelector("[data-autre-champ]");
    if (!champ) return;
    const declencheur = etape.querySelector("input[data-declencheur]:checked");
    champ.hidden = !declencheur;
    if (!champ.hidden && event.target.matches("[data-declencheur]")) champ.querySelector("input")?.focus();
  });
  doc.addEventListener("open", (event) => reinitialiserAssistant(event.target), true);
}
