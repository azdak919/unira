/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adresse Unira d’un usager, comme à l’Université Laval : prenom.nom.1@unira.ca pour la première
   personne de ce nom, prenom.nom.2@unira.ca pour la suivante, et ainsi de suite.
   - Le numéro est toujours là, dès la première : une adresse ne change jamais quand un homonyme arrive.
   - Une adresse attribuée n’est jamais réattribuée à quelqu’un d’autre.
   Module pur, sans navigateur ni stockage : la future plateforme (serveur, importation, migration)
   l’utilise tel quel pour attribuer les mêmes adresses. */

export const DOMAINE_UNIRA = "unira.ca";

const MOTIF = /^(.+)\.(\d+)@unira\.ca$/;

/** « Éloïse » → « eloise » ; « St-Pierre » → « st-pierre » ; « D’Amours » → « d-amours ». */
export function partieAdresse(texte) {
  return String(texte ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("fr-CA")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** « Mathieu », « Bérubé » → « mathieu.berube ». */
export function baseAdresse(prenom, nom) {
  return [partieAdresse(prenom), partieAdresse(nom)].filter(Boolean).join(".") || "usager";
}

function minuscule(adresse) {
  return String(adresse || "").trim().toLocaleLowerCase("fr-CA");
}

/** Prochaine adresse libre pour ce nom : .1, sinon .2, etc. `prises` : adresses déjà attribuées. */
export function adresseUnira(prenom, nom, prises = []) {
  const base = baseAdresse(prenom, nom);
  const ensemble = prises instanceof Set ? prises : new Set([...prises].map((p) => minuscule(typeof p === "string" ? p : p?.courriel)));
  let n = 1;
  while (ensemble.has(`${base}.${n}@${DOMAINE_UNIRA}`)) n += 1;
  return `${base}.${n}@${DOMAINE_UNIRA}`;
}

/** Vrai si l’adresse suit la règle pour ce nom (prenom.nom.N@unira.ca). */
export function adresseConforme(adresse, prenom, nom) {
  const m = minuscule(adresse).match(MOTIF);
  return Boolean(m && m[1] === baseAdresse(prenom, nom) && Number(m[2]) >= 1);
}

/**
 * Donne à chaque usager une adresse conforme, dans l’ordre de la liste. Les adresses déjà
 * conformes sont gardées ; les autres (ancien format sans numéro, ou absentes) reçoivent la
 * prochaine libre. `renommer(personne, ancienne, nouvelle)` permet de suivre le changement
 * ailleurs (courriels déjà reçus). Idempotent. Rend la liste des changements.
 */
export function attribuerAdressesUnira(personnes, { renommer = null } = {}) {
  const usagers = (personnes || []).filter((p) => p && p.prenom && p.nom);
  const prises = new Set();
  for (const p of usagers) {
    const a = minuscule(p.courriel);
    if (adresseConforme(a, p.prenom, p.nom) && !prises.has(a)) prises.add(a);
  }
  const changements = [];
  const gardees = new Set();
  for (const p of usagers) {
    const a = minuscule(p.courriel);
    if (prises.has(a) && !gardees.has(a)) {
      gardees.add(a);
      continue;
    }
    const nouvelle = adresseUnira(p.prenom, p.nom, prises);
    prises.add(nouvelle);
    gardees.add(nouvelle);
    if (p.courriel && renommer) renommer(p, p.courriel, nouvelle);
    changements.push({ id: p.id, ancienne: p.courriel || "", nouvelle });
    p.courriel = nouvelle;
  }
  return changements;
}

/** Suit le changement d’adresse dans les courriels déjà reçus ou envoyés par l’usager. */
export function renommerDansCourriels(personne, ancienne, nouvelle) {
  const vieille = minuscule(ancienne);
  for (const courriel of personne.courriels || []) {
    for (const champ of ["destinataire", "expediteur"]) {
      if (minuscule(courriel[champ]) === vieille) courriel[champ] = nouvelle;
    }
  }
}
