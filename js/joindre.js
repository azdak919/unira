/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Moyens pour joindre une personne sur les formulaires publics (billet, aide).
   Le champ de saisie n’apparaît qu’après un choix ; le libellé suit ce choix. */

export const MOYENS_JOINDRE = [
  ["telephone", "Téléphone"],
  ["courriel", "Courriel"],
  ["autre", "Autre"],
];

export const CHAMPS_JOINDRE = {
  telephone: { libelle: "Numéro de téléphone", type: "tel", inputmode: "tel", autocomplete: "tel" },
  courriel: { libelle: "Adresse courriel", type: "email", inputmode: "email", autocomplete: "email" },
  autre: { libelle: "Où ou comment vous joindre", type: "text", inputmode: "text", autocomplete: "off" },
};
