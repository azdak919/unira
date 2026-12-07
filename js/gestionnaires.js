/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Attributs pour écarter les gestionnaires de mots de passe et le remplissage automatique
   sur tous les champs d’Unira (NIP, connexion, recherche, formulaires).

   Sources consultées le 5 décembre 2026 :
   - Bitwarden : attribut `data-bwignore` annoncé comme exclusion officielle pour les
     développeurs (notes de version et forum Bitwarden, 2021). Toujours présent dans le
     code de l’extension. Depuis août 2026, une version en cours de l’extension peut
     n’honorer cet attribut que si la personne l’active (réglage désactivé par défaut).
     On le pose quand même ; le vrai levier pour le NIP est de ne plus utiliser
     type="password".
   - 1Password : `data-1p-ignore` (ou `data-op-ignore`) sur un champ, ou sur <body>
     pour toute la page. Documentation officielle :
     https://www.1password.dev/web/compatible-website-design
   - LastPass : `data-lpignore="true"` (mécanisme documenté pour les propriétaires de
     sites ; le réglage « Respect AutoComplete=off » de l’extension peut aussi entrer
     en jeu). Référence souvent citée :
     https://support.lastpass.com/s/document-item?language=en_US&bundleId=lastpass&topicId=LastPass/c_lp_prevent_fields_from_being_filled_automatically.html
   - Dashlane : `data-form-type="other"` pour qu’un champ ou un formulaire soit ignoré.
     Documentation officielle :
     https://support.dashlane.com/hc/en-us/articles/4420122792594-Optimize-your-web-forms-for-Dashlane-autofill

   Limite (à connaître, rien dans l’interface) : Chrome ignore parfois
   autocomplete="off" sur un champ type="password" et peut quand même proposer
   d’enregistrer ou de remplir le mot de passe. Les champs NIP n’utilisent donc
   plus type="password" : type="text", saisie numérique, et masquage visuel
   (-webkit-text-security, ou les points du pavé). Voir docs/gestionnaires.md. */

export const ATTRIBUTS_GESTIONNAIRES = {
  autocomplete: "off",
  "data-bwignore": "true",
  "data-1p-ignore": "",
  "data-op-ignore": "",
  "data-lpignore": "true",
  "data-form-type": "other",
};

const ATTRIBUTS_IGNORE = `data-bwignore="true" data-1p-ignore data-op-ignore data-lpignore="true" data-form-type="other"`;

/** Attributs d’un champ, avec un autocomplete précis (prénom, nom de famille) ou « off ». */
export function attributsChamp(autocomplete = "off") {
  return `autocomplete="${autocomplete}" ${ATTRIBUTS_IGNORE}`;
}

/** À interpoler dans un champ, une zone de texte, une liste ou un formulaire des gabarits. */
export const SANS_GESTIONNAIRE = attributsChamp("off");
export const CHAMP_PRENOM = attributsChamp("given-name");
export const CHAMP_NOM_FAMILLE = attributsChamp("family-name");

const AUTOCOMPLETE_CONSERVES = new Set(["given-name", "family-name"]);

/** Types d’input que les gestionnaires ne traitent pas (et que le test ignore). */
export const TYPES_HORS_CHAMP = new Set([
  "hidden",
  "submit",
  "reset",
  "button",
  "image",
  "file",
  "checkbox",
  "radio",
]);

export function champAProteger(element) {
  if (!(element instanceof Element)) return false;
  const nom = element.tagName.toLowerCase();
  if (nom === "form" || nom === "textarea" || nom === "select") return true;
  if (nom !== "input") return false;
  return !TYPES_HORS_CHAMP.has((element.getAttribute("type") || "text").toLowerCase());
}

export function appliquerAuChamp(element) {
  if (!champAProteger(element)) return false;
  const actuel = (element.getAttribute("autocomplete") || "").trim();
  if (!AUTOCOMPLETE_CONSERVES.has(actuel)) element.setAttribute("autocomplete", "off");
  element.setAttribute("data-bwignore", "true");
  element.setAttribute("data-1p-ignore", "");
  element.setAttribute("data-op-ignore", "");
  element.setAttribute("data-lpignore", "true");
  element.setAttribute("data-form-type", "other");
  return true;
}

export function appliquerAuxChamps(racine = document) {
  if (!racine) return 0;
  let compte = 0;
  if (racine instanceof Element && champAProteger(racine) && appliquerAuChamp(racine)) compte += 1;
  const liste = racine.querySelectorAll?.("form, input, textarea, select");
  if (!liste) return compte;
  for (const element of liste) {
    if (appliquerAuChamp(element)) compte += 1;
  }
  return compte;
}

export function appliquerAuDocument(documentCible = document) {
  const corps = documentCible.body;
  if (corps) {
    corps.setAttribute("data-1p-ignore", "");
    corps.setAttribute("data-op-ignore", "");
    corps.setAttribute("data-bwignore", "true");
    corps.setAttribute("data-lpignore", "true");
    corps.setAttribute("data-form-type", "other");
  }
  return appliquerAuxChamps(documentCible);
}

/** Attributs exigés par le test qui scanne le HTML et les gabarits. */
export const ATTRIBUTS_EXIGES = [
  ["autocomplete", "off"],
  ["data-bwignore", "true"],
  ["data-1p-ignore", null],
  ["data-op-ignore", null],
  ["data-lpignore", "true"],
  ["data-form-type", "other"],
];
