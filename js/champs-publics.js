/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Formulaires publics : menu Mois en Material Web, et champ pour joindre
   visible seulement après le choix du moyen, avec le bon libellé et le bon type. */

import { CHAMPS_JOINDRE } from "./joindre.js";
import { ameliorerSelects } from "./select-materiel.js";

function appliquerJoindre(groupe) {
  const moyen = groupe.querySelector("input[name=moyen]:checked")?.value;
  const champ = groupe.querySelector(".champ-joindre");
  const saisie = groupe.querySelector("input[name=joindre]");
  const libelle = groupe.querySelector("[data-libelle-joindre]");
  if (!champ || !saisie) return;
  const conf = CHAMPS_JOINDRE[moyen];
  if (!conf) {
    if (libelle) libelle.textContent = "";
    saisie.required = false;
    return;
  }
  if (libelle) libelle.textContent = conf.libelle;
  if (saisie.type !== conf.type) saisie.type = conf.type;
  saisie.inputMode = conf.inputmode;
  saisie.setAttribute("autocomplete", conf.autocomplete);
  saisie.required = groupe.dataset.joindreRequis === "oui";
}

function preparerJoindre() {
  for (const groupe of document.querySelectorAll("fieldset.joindre")) {
    groupe.addEventListener("change", (evenement) => {
      if (evenement.target.name === "moyen") appliquerJoindre(groupe);
    });
    appliquerJoindre(groupe);
  }
}

preparerJoindre();
ameliorerSelects();
