/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Brouillons de saisie : textos (nouveau message et réponse) et messages au Support.
   Le courriel a ses propres brouillons (dossier Brouillons) ; ceci couvre le reste, pour que
   rien de ce qu’on tape ne se perde : changement d’écran, rechargement, session fermée.
   Enregistré pendant la frappe, avant chaque changement d’écran et avant toute déconnexion ;
   repris quand le même formulaire revient ; effacé à l’envoi, par « Effacer le brouillon »,
   par Revenir au début et par Quitter rapidement. Rien ne quitte cet appareil.

   Les formulaires « complets » (réponse à une question du parcours, contact, rappel, demande de
   consentement) gardent chaque champ que la personne a changé, cases et choix compris, sans rien
   écrire à l’écran. Jamais : mot de passe, signature, fichier, champ caché. */

export const CLE_BROUILLONS_SAISIE = "unira-brouillons-saisie";

// Champs gardés pour chaque formulaire. Le premier qui contient du texte « compte » : un
// brouillon sans texte n’est pas gardé.
export const CHAMPS_SAISIE = {
  texto: ["texte"],
  "texto-nouveau": ["destinataire", "contact", "texte"],
  billet: ["texte"],
  "reponse-billet": ["texte"],
};

const CHAMPS_TEXTE = {
  texto: ["texte"],
  "texto-nouveau": ["texte"],
  billet: ["texte"],
  "reponse-billet": ["texte"],
};

function valeur(form, nom) {
  const champ = form?.elements?.namedItem?.(nom);
  if (!champ || typeof champ.value !== "string") return "";
  return champ.value;
}

/** Clé stable d’un formulaire : l’espace, le genre et ce qu’il vise (conversation, billet). */
export function cleDeFormulaire(form, role) {
  const action = form?.dataset?.action;
  if (!CHAMPS_SAISIE[action]) return "";
  const espace = role === "intervenant" ? "intervenant" : "membre";
  if (action === "texto") return valeur(form, "conversation") ? `${espace}:texto:${valeur(form, "conversation")}` : "";
  if (action === "texto-nouveau") return `${espace}:texto:nouveau`;
  if (action === "billet") return `${espace}:billet:nouveau`;
  return valeur(form, "billet") ? `${espace}:billet:${valeur(form, "billet")}` : "";
}

export function champsDe(form) {
  const champs = {};
  for (const nom of CHAMPS_SAISIE[form?.dataset?.action] || []) champs[nom] = valeur(form, nom);
  return champs;
}

export function aDuTexte(action, champs) {
  return (CHAMPS_TEXTE[action] || []).some((nom) => String(champs?.[nom] ?? "").trim());
}

export function lireBrouillons(stockage) {
  try {
    const brut = stockage?.getItem(CLE_BROUILLONS_SAISIE);
    const lu = brut ? JSON.parse(brut) : {};
    return lu && typeof lu === "object" && !Array.isArray(lu) ? lu : {};
  } catch {
    return {};
  }
}

function ecrireTous(stockage, tous) {
  try {
    if (Object.keys(tous).length) stockage?.setItem(CLE_BROUILLONS_SAISIE, JSON.stringify(tous));
    else stockage?.removeItem(CLE_BROUILLONS_SAISIE);
    return true;
  } catch {
    return false;
  }
}

/** Garde (ou retire, s’il n’y a plus de texte) le brouillon d’une clé. */
export function garderBrouillon(stockage, cle, action, champs, heure) {
  if (!cle) return { change: false, brouillon: null };
  const tous = lireBrouillons(stockage);
  const avant = tous[cle];
  if (!aDuTexte(action, champs)) {
    if (!avant) return { change: false, brouillon: null };
    delete tous[cle];
    ecrireTous(stockage, tous);
    return { change: true, brouillon: null };
  }
  const identique = avant && Object.keys(champs).every((nom) => (avant.champs?.[nom] ?? "") === champs[nom]);
  if (identique) return { change: false, brouillon: avant };
  const brouillon = { champs: { ...champs }, heure };
  tous[cle] = brouillon;
  ecrireTous(stockage, tous);
  return { change: true, brouillon };
}

export function brouillonDe(stockage, cle) {
  return cle ? lireBrouillons(stockage)[cle] || null : null;
}

export function effacerBrouillonSaisie(stockage, cle) {
  if (!cle) return;
  const tous = lireBrouillons(stockage);
  if (!(cle in tous)) return;
  delete tous[cle];
  ecrireTous(stockage, tous);
}

export function effacerTousBrouillonsSaisie(stockage) {
  try { stockage?.removeItem(CLE_BROUILLONS_SAISIE); } catch { /* rien à effacer */ }
}

/** Remet le brouillon dans le formulaire. Renvoie vrai si quelque chose a été repris. */
export function reprendreBrouillon(form, brouillon) {
  if (!form || !brouillon?.champs) return false;
  let repris = false;
  for (const [nom, texte] of Object.entries(brouillon.champs)) {
    const champ = form.elements?.namedItem?.(nom);
    if (!champ || typeof champ.value !== "string" || champ.value === texte) continue;
    champ.value = texte;
    repris = true;
  }
  return repris;
}

/* ---------- Formulaires complets : toute valeur changée, cases et choix compris ---------- */

export const FORMULAIRES_COMPLETS = ["parcours-repondre", "contact", "modifier-contact", "rappel-accueil", "consentement"];

const TYPES_IGNORES = new Set(["hidden", "password", "file", "submit", "button", "reset", "image"]);

/** Clé stable d’un formulaire complet : l’espace, le genre, et ce qu’il vise (question, contact, personne). */
export function cleFormulaireComplet(form, role) {
  const action = form?.dataset?.action;
  if (!FORMULAIRES_COMPLETS.includes(action)) return "";
  const espace = role === "intervenant" ? "intervenant" : "membre";
  if (action === "parcours-repondre") return valeur(form, "question") ? `${espace}:question:${valeur(form, "question")}` : "";
  if (action === "modifier-contact") return valeur(form, "id") ? `${espace}:contact:${valeur(form, "id")}` : "";
  if (action === "contact") return `${espace}:contact:nouveau`;
  if (action === "rappel-accueil") return `${espace}:rappel:nouveau`;
  return `${espace}:consentement:${valeur(form, "personne")}:${valeur(form, "renouvelle")}`;
}

function valeurParDefaut(champ) {
  if (champ.options) {
    const choisie = Array.from(champ.options).find((option) => option.defaultSelected);
    return choisie ? choisie.value : champ.options[0]?.value ?? "";
  }
  return champ.defaultValue ?? "";
}

/** Ce qui a changé depuis l’ouverture du formulaire : [{ nom, valeur, coche }] ou [{ nom, texte }]. */
export function entreesChangees(form) {
  const entrees = [];
  for (const champ of Array.from(form?.elements || [])) {
    if (!champ.name || champ.disabled || TYPES_IGNORES.has(champ.type)) continue;
    if (champ.type === "checkbox" || champ.type === "radio") {
      if (champ.checked !== Boolean(champ.defaultChecked)) entrees.push({ nom: champ.name, valeur: champ.value, coche: Boolean(champ.checked) });
    } else if (typeof champ.value === "string" && champ.value !== valeurParDefaut(champ)) {
      entrees.push({ nom: champ.name, texte: champ.value });
    }
  }
  return entrees;
}

/** Garde les champs changés d’un formulaire complet, ou retire le brouillon s’il n’y a plus rien. */
export function garderFormulaire(stockage, cle, form, heure) {
  if (!cle) return { change: false, brouillon: null };
  const tous = lireBrouillons(stockage);
  const avant = tous[cle];
  const entrees = entreesChangees(form);
  if (!entrees.length) {
    if (!avant) return { change: false, brouillon: null };
    delete tous[cle];
    ecrireTous(stockage, tous);
    return { change: true, brouillon: null };
  }
  if (avant && JSON.stringify(avant.entrees) === JSON.stringify(entrees)) return { change: false, brouillon: avant };
  const brouillon = { entrees, heure };
  tous[cle] = brouillon;
  ecrireTous(stockage, tous);
  return { change: true, brouillon };
}

/** Remet les champs changés. Renvoie les champs touchés (pour que l’écran réagisse : « Autre », panneaux). */
export function reprendreFormulaire(form, brouillon) {
  const touches = [];
  if (!form || !Array.isArray(brouillon?.entrees)) return touches;
  const champs = Array.from(form.elements || []);
  for (const entree of brouillon.entrees) {
    const champ = champs.find((c) => c.name === entree.nom && !TYPES_IGNORES.has(c.type)
      && (entree.texte !== undefined || ((c.type === "checkbox" || c.type === "radio") && c.value === entree.valeur)));
    if (!champ) continue;
    if (entree.texte !== undefined) {
      if (champ.type === "checkbox" || champ.type === "radio" || champ.value === entree.texte) continue;
      champ.value = entree.texte;
    } else {
      if (champ.checked === entree.coche) continue;
      champ.checked = entree.coche;
    }
    touches.push(champ);
  }
  return touches;
}
