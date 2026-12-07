/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Poivre serveur, sel factice et comparaison en temps constant.
   Le PBKDF2 reste dans le navigateur : le serveur ne voit jamais le mot de passe. */

import { LONGUEUR_IDENTIFIANT_MAX, lireNaissance, nettoyerPartieNom, normaliserIdentifiantSaisi, partieNomValide } from "../../js/identite-demande.js";
import { depuisHex, hmacHex, hmacOctets, identique, versBase64, versHex } from "./codec.js";

// Règles d’identité partagées avec le navigateur.
export { LONGUEUR_PARTIE_NOM, nettoyerPartieNom, partieNomValide } from "../../js/identite-demande.js";

export const ITERATIONS = 100_000;
export const LONGUEUR_MIN = 10;

export function forceSuffisante(motDePasse) {
  return [...String(motDePasse ?? "")].length >= LONGUEUR_MIN;
}

// Forme canonique (NFKC, minuscules), sans troncature : voir js/identite-demande.js.
export function normaliserIdentifiant(valeur) {
  return normaliserIdentifiantSaisi(valeur);
}

// ASCII seulement, et jamais au-delà de 120 caractères : homoglyphes (cyrillique, grec), caractères
// invisibles et marques combinantes ne passent pas ; ce qui reste est déjà en forme canonique.
export function identifiantRecevable(valeur) {
  const texte = String(valeur ?? "");
  return [...texte].length <= LONGUEUR_IDENTIFIANT_MAX && /^[a-z0-9._+@-]{3,120}$/.test(texte);
}

async function matierePoivre(env) {
  const fourni = String(env?.PASSWORD_PEPPER ?? "").trim();
  if (fourni) return fourni;
  const session = String(env?.SESSION_SECRET ?? "").trim();
  if (session) return hmacHex(session, "unira-poivre-v1");
  return hmacHex("unira-poivre-v1", String(env?.DEMO_PASS ?? ""));
}

/** Octets dérivés du poivre pour un usage donné (chiffrement du secret TOTP, jetons, codes de secours). */
export async function deriverDuPoivre(env, contexte) {
  return hmacOctets(await matierePoivre(env), `unira:${contexte}`);
}

export async function selFactice(env, identifiant) {
  const mac = await hmacOctets(await matierePoivre(env), `sel-factice:${normaliserIdentifiant(identifiant)}`);
  return versBase64(mac.slice(0, 16));
}

export async function scellerEmpreinte(env, empreinteHex) {
  const octets = depuisHex(String(empreinteHex ?? "").toLowerCase());
  if (octets.length !== 32) return versHex(await hmacOctets(await matierePoivre(env), "empreinte-invalide"));
  return versHex(await hmacOctets(await matierePoivre(env), octets));
}

export function comparerHmac(gaucheHex, droiteHex) {
  return identique(depuisHex(gaucheHex), depuisHex(droiteHex));
}

export function selValide(texte) {
  return depuisBase64Longueur(texte) === 16;
}

function depuisBase64Longueur(texte) {
  const propre = String(texte ?? "");
  if (propre.length < 16 || propre.length > 64) return 0;
  const rempli = propre.replaceAll("-", "+").replaceAll("_", "/");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(rempli)) return 0;
  try {
    const remplissage = rempli.length % 4 === 0 ? "" : "=".repeat(4 - (rempli.length % 4));
    return atob(rempli + remplissage).length;
  } catch {
    return 0;
  }
}

export function validerDemande(champs) {
  const prenom = nettoyerPartieNom(champs.prenom);
  const nomFamille = nettoyerPartieNom(champs.nom_famille);
  const nom = [prenom, nomFamille].filter(Boolean).join(" ");
  const identifiant = normaliserIdentifiant(champs.identifiant);
  const role = champs.role === "intervenant" ? "intervenant" : champs.role === "membre" ? "membre" : "";
  // Âge minimal (14 ans et plus). Usager : date de naissance exigée (aussi pour les homonymes).
  // Intervenant : pas de date, mais la case « J’ai 14 ans ou plus » est exigée ; le serveur refuse sans elle.
  const naissance = role === "membre"
    ? lireNaissance({ jour: champs.naissance_jour, mois: champs.naissance_mois, annee: champs.naissance_annee }, champs.aujourdhui)
    : role === "intervenant" && champs.age14 !== "oui"
      ? { iso: "", erreur: "case" }
      : { iso: "", erreur: "" };
  const motif = String(champs.motif ?? "").trim().replace(/\s+/g, " ");
  const empreinte = String(champs.empreinte ?? "").trim().toLowerCase();
  const sel = String(champs.sel ?? "").trim();
  const iterations = Number(champs.iterations);
  const nomOk = partieNomValide(prenom) && partieNomValide(nomFamille);
  const motifOk = [...motif].length <= 400 && !/[\u0000-\u001f]/.test(motif);
  const ok = nomOk
    && !naissance.erreur
    && identifiantRecevable(identifiant)
    && (role === "membre" || role === "intervenant")
    && motifOk
    && selValide(sel)
    && iterations === ITERATIONS
    && /^[0-9a-f]{64}$/.test(empreinte);
  return {
    ok,
    nomOk,
    naissanceErreur: naissance.erreur,
    valeurs: { nom, prenom, nomFamille, dateNaissance: naissance.iso, naissance: { jour: champs.naissance_jour ?? "", mois: champs.naissance_mois ?? "", annee: champs.naissance_annee ?? "" }, age14: role === "intervenant" && champs.age14 === "oui" ? "oui" : "", identifiant, role, motif, sel, empreinte, iterations: ITERATIONS },
  };
}
