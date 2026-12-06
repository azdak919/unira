/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Double authentification : secret TOTP chiffré (AES-GCM), codes de secours à usage unique
   (seule l’empreinte HMAC est gardée), jeton d’amorçage sans état, rejeu refusé.
   Aucun secret ni code n’est écrit dans un journal. */

import { depuisBase64, hmacHex, versBase64, versHex } from "./codec.js";
import { deriverDuPoivre } from "./mots-de-passe.js";
import { genererCle, uriOtpauth, verifierCode } from "./totp.js";

export const NB_CODES_SECOURS = 10;
export const DUREE_AMORCE_MS = 15 * 60 * 1000;
// Alphabet sans caractères ambigus (ni 0, o, 1, l, i).
const ALPHABET_CODES = "abcdefghjkmnpqrstuvwxyz23456789";

function aleatoire(n) {
  const octets = crypto.getRandomValues(new Uint8Array(n));
  let sortie = "";
  for (const octet of octets) sortie += ALPHABET_CODES[octet % ALPHABET_CODES.length];
  return sortie;
}

export function normaliserCodeSecours(texte) {
  return String(texte ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function formeCodeSecours(texte) {
  return /^[a-z0-9]{10}$/.test(normaliserCodeSecours(texte));
}

export function genererCodesSecours() {
  return Array.from({ length: NB_CODES_SECOURS }, () => {
    const brut = aleatoire(10);
    return `${brut.slice(0, 5)}-${brut.slice(5)}`;
  });
}

export async function empreinteCodeSecours(env, code) {
  const cle = versHex(await deriverDuPoivre(env, "codes-secours"));
  return hmacHex(cle, `code-secours:${normaliserCodeSecours(code)}`);
}

async function cleAes(env) {
  const octets = await deriverDuPoivre(env, "totp-chiffrement");
  return crypto.subtle.importKey("raw", octets, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function chiffrer(env, texte, contexte = "") {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const donnees = new TextEncoder().encode(String(texte));
  const chiffre = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(contexte) },
    await cleAes(env),
    donnees,
  ));
  return `v1.${versBase64(iv)}.${versBase64(chiffre)}`;
}

export async function dechiffrer(env, valeur, contexte = "") {
  const [version, iv, chiffre] = String(valeur ?? "").split(".");
  if (version !== "v1" || !iv || !chiffre) return null;
  try {
    const clair = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: depuisBase64(iv), additionalData: new TextEncoder().encode(contexte) },
      await cleAes(env),
      depuisBase64(chiffre),
    );
    return new TextDecoder().decode(clair);
  } catch {
    return null;
  }
}

/** Qui exige la double authentification : tout compte qui n’arrive pas dans l’espace usager (intervenant,
 *  organisme, et les rôles à venir), et tout administrateur. Usager et visiteur : facultative. */
export function doubleFacteurExigee(compte) {
  if (!compte) return false;
  return Boolean(compte.admin) || (compte.role !== "membre" && compte.role !== "visiteur");
}

export function doubleFacteurActive(compte) {
  return Boolean(compte?.totp_actif) && Boolean(compte?.totp_secret);
}

/** Amorce : clé, adresse otpauth, codes de secours en clair (affichés une seule fois) et jeton scellé. */
export async function amorcer(env, etiquette, maintenant = Date.now()) {
  const cle = genererCle();
  const codes = genererCodesSecours();
  const empreintes = [];
  for (const code of codes) empreintes.push(await empreinteCodeSecours(env, code));
  const jeton = await chiffrer(env, JSON.stringify({ c: cle, h: empreintes, e: maintenant + DUREE_AMORCE_MS }), "amorce");
  return { cle, uri: uriOtpauth({ cle, compte: etiquette }), codes, jeton };
}

/** Ouvre le jeton, vérifie le code saisi. Rend { cle, empreintes, compteur } ou null. */
export async function confirmerAmorce(env, jeton, code, maintenant = Date.now()) {
  const brut = await dechiffrer(env, jeton, "amorce");
  if (!brut) return null;
  let donnees;
  try {
    donnees = JSON.parse(brut);
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.c !== "string" || !Array.isArray(donnees.h) || !(donnees.e > maintenant)) return null;
  const compteur = await verifierCode(donnees.c, code, maintenant);
  if (compteur === null) return null;
  return { cle: donnees.c, empreintes: donnees.h.map(String), compteur };
}

/** Code vérifié pendant l’assistant de demande : rend une preuve scellée (clé, empreintes, compteur)
 *  qui remplace le code à l’envoi. Les codes de secours ne s’affichent qu’après cette vérification. */
export async function verifierAmorce(env, jeton, code, maintenant = Date.now()) {
  const confirme = await confirmerAmorce(env, jeton, code, maintenant);
  if (!confirme) return null;
  return chiffrer(env, JSON.stringify({ c: confirme.cle, h: confirme.empreintes, k: confirme.compteur, e: maintenant + DUREE_AMORCE_MS }), "amorce-verifiee");
}

/** Ouvre la preuve de verifierAmorce. Rend { cle, empreintes, compteur } ou null. */
export async function ouvrirPreuveAmorce(env, preuve, maintenant = Date.now()) {
  const brut = await dechiffrer(env, String(preuve ?? ""), "amorce-verifiee");
  if (!brut) return null;
  try {
    const donnees = JSON.parse(brut);
    if (typeof donnees?.c !== "string" || !Array.isArray(donnees.h) || !Number.isInteger(donnees.k) || !(donnees.e > maintenant)) return null;
    return { cle: donnees.c, empreintes: donnees.h.map(String), compteur: donnees.k };
  } catch {
    return null;
  }
}

export async function enregistrementTotp(env, cle, empreintes) {
  return { totp_secret: await chiffrer(env, cle, "totp"), codes_secours: JSON.stringify(empreintes) };
}

export function lireCodesSecours(compte) {
  try {
    const liste = JSON.parse(compte?.codes_secours || "[]");
    return Array.isArray(liste) ? liste.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Vérifie un code TOTP ou un code de secours pour ce compte.
 * Rend { ok:false } ou { ok:true, genre:"totp", compteur } ou { ok:true, genre:"secours", restants }.
 * Le rejeu d’un code TOTP et la réutilisation d’un code de secours sont refusés par `stockage`.
 */
export async function verifierSecondFacteur(env, stockage, compte, saisi, maintenant = Date.now()) {
  const texte = String(saisi ?? "").trim();
  if (!doubleFacteurActive(compte) || !texte) return { ok: false };
  if (/^[0-9\s]{6,7}$/.test(texte)) {
    const cle = await dechiffrer(env, compte.totp_secret, "totp");
    if (!cle) return { ok: false };
    const compteur = await verifierCode(cle, texte, maintenant);
    if (compteur === null) return { ok: false };
    const accepte = await stockage.noterTotp(compte.id, compteur);
    return accepte ? { ok: true, genre: "totp", compteur } : { ok: false, rejeu: true };
  }
  if (formeCodeSecours(texte)) {
    const empreinte = await empreinteCodeSecours(env, texte);
    const liste = lireCodesSecours(compte);
    if (!liste.includes(empreinte)) return { ok: false };
    const restants = await stockage.consommerCodeSecours(compte.id, empreinte);
    return restants === null ? { ok: false } : { ok: true, genre: "secours", restants };
  }
  return { ok: false };
}
