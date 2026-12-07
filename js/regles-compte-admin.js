/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Modification d’un compte par l’administration : mêmes règles dans le navigateur (validation en
   direct) et sur le serveur (seule autorité). Aucun accès au DOM ni au stockage. */

import { nettoyerPartieNom, normaliserIdentifiantSaisi as normaliserIdentifiantCanonique, partieNomValide } from "./identite-demande.js";

const MOTIF_IDENTIFIANT = /^[a-z0-9._+@-]{3,120}$/;
const MOTIF_COURRIEL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

export const MESSAGES_MODIFICATION = Object.freeze({
  prenom: "Entrez un prénom en lettres (traits d’union et apostrophes permis), 50 caractères au plus.",
  nom_famille: "Entrez un nom en lettres (traits d’union et apostrophes permis), 50 caractères au plus.",
  identifiant: "De 3 à 120 caractères : lettres minuscules, chiffres, point, tiret, plus, arobase.",
  courriel: "Ce compte doit avoir un courriel comme identifiant (exemple : nom@organisme.ca).",
  pris: "Cet identifiant est déjà utilisé par un autre compte.",
});

// Même forme canonique que le serveur (NFKC, minuscules), sans coupure : un identifiant trop long est refusé.
export function normaliserIdentifiantSaisi(valeur) {
  return normaliserIdentifiantCanonique(valeur);
}

/**
 * Valide la saisie. `courrielRequis` : vrai pour tout compte autre qu’usager.
 * Retourne { valeurs, erreurs } ; erreurs est vide si tout est bon.
 */
export function validerModificationCompte(saisie, { courrielRequis = false } = {}) {
  const valeurs = {
    prenom: nettoyerPartieNom(saisie?.prenom),
    nom_famille: nettoyerPartieNom(saisie?.nom_famille),
    identifiant: normaliserIdentifiantSaisi(saisie?.identifiant),
  };
  const erreurs = {};
  if (!partieNomValide(valeurs.prenom)) erreurs.prenom = MESSAGES_MODIFICATION.prenom;
  if (!partieNomValide(valeurs.nom_famille)) erreurs.nom_famille = MESSAGES_MODIFICATION.nom_famille;
  if (!MOTIF_IDENTIFIANT.test(valeurs.identifiant)) erreurs.identifiant = MESSAGES_MODIFICATION.identifiant;
  else if (courrielRequis && !MOTIF_COURRIEL.test(valeurs.identifiant)) erreurs.identifiant = MESSAGES_MODIFICATION.courriel;
  return { valeurs, erreurs };
}
