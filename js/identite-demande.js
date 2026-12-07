/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Règles d’identité de la demande de compte, communes au navigateur et au serveur.
   Prénom et nom de famille en deux champs (HumanName de HL7 FHIR : given, family) ; lettres,
   espaces, traits d’union et apostrophes (W3C, « Personal names around the world »).
   Date de naissance (FHIR birthDate) : prouve l’âge minimal et départage les homonymes. */

export const LONGUEUR_PARTIE_NOM = 50;
export const AGE_MINIMUM = 14;
export const AGE_MAXIMUM = 120;
const MOTIF_PARTIE_NOM = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

export function nettoyerPartieNom(valeur) {
  return String(valeur ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
}

// Identifiant de connexion : forme canonique unique, la même dans le navigateur et sur le serveur.
// NFKC replie les formes de compatibilité (pleine chasse « ａ », « ſ », signe Kelvin « K ») sur leurs
// lettres de base ; la casse est ensuite ramenée au minuscule. Aucune coupure silencieuse : au-delà
// de 120 caractères l’identifiant est refusé par le motif, jamais tronqué en un autre identifiant
// (deux saisies différentes ne doivent jamais viser le même compte). Le plafond de 256 ne sert qu’à
// borner le travail ; une valeur plus longue que 120 reste invalide, coupée ou non.
export const LONGUEUR_IDENTIFIANT_MAX = 120;
export function normaliserIdentifiantSaisi(valeur) {
  return String(valeur ?? "").trim().slice(0, 512).normalize("NFKC").toLowerCase().normalize("NFKC").trim().slice(0, 256);
}

export function partieNomValide(valeur) {
  const propre = nettoyerPartieNom(valeur);
  return [...propre].length <= LONGUEUR_PARTIE_NOM && MOTIF_PARTIE_NOM.test(propre);
}

// Date du jour à Montréal, « AAAA-MM-JJ ».
export function aujourdhuiMontreal(maintenant = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(maintenant);
}

// Jour, mois et année saisis → { iso, erreur } ; erreur : vide, invalide, futur, age.
export function lireNaissance({ jour, mois, annee }, aujourdhui = aujourdhuiMontreal()) {
  const [j, m, a] = [jour, mois, annee].map((valeur) => String(valeur ?? "").trim());
  if (!j && !m && !a) return { iso: "", erreur: "vide" };
  if (!/^\d{1,2}$/.test(j) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) return { iso: "", erreur: "invalide" };
  const [nj, nm, na] = [Number(j), Number(m), Number(a)];
  const date = new Date(Date.UTC(na, nm - 1, nj));
  if (nm < 1 || nm > 12 || date.getUTCFullYear() !== na || date.getUTCMonth() !== nm - 1 || date.getUTCDate() !== nj) {
    return { iso: "", erreur: "invalide" };
  }
  const iso = `${a}-${String(nm).padStart(2, "0")}-${String(nj).padStart(2, "0")}`;
  if (iso > aujourdhui) return { iso: "", erreur: "futur" };
  const [aa, am, aj] = aujourdhui.split("-").map(Number);
  const age = aa - na - (am < nm || (am === nm && aj < nj) ? 1 : 0);
  if (age > AGE_MAXIMUM) return { iso: "", erreur: "invalide" };
  if (age < AGE_MINIMUM) return { iso: "", erreur: "age" };
  return { iso, erreur: "" };
}

export const MESSAGES_NAISSANCE = Object.freeze({
  vide: "Entrez votre date de naissance.",
  invalide: "Cette date n’existe pas. Vérifiez le jour, le mois et l’année.",
  futur: "La date de naissance ne peut pas être dans le futur.",
  age: `Cette date correspond à moins de ${AGE_MINIMUM} ans.`,
  case: "Confirmez que vous avez 14 ans ou plus.",
});
