/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Mot de passe à usage unique basé sur le temps (TOTP, RFC 6238 ; HOTP, RFC 4226).
   HMAC-SHA1, 6 chiffres, période de 30 s : les réglages que lisent Aegis, 2FAS, Google
   Authenticator, Bitwarden et les autres applications ouvertes. Web Crypto seulement. */

export const PERIODE = 30;
export const CHIFFRES = 6;
export const TOLERANCE = 1;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function versBase32(octets) {
  let bits = 0;
  let valeur = 0;
  let sortie = "";
  for (const octet of octets) {
    valeur = (valeur << 8) | octet;
    bits += 8;
    while (bits >= 5) {
      sortie += ALPHABET[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}

export function depuisBase32(texte) {
  const propre = String(texte ?? "").toUpperCase().replace(/[\s=-]/g, "");
  if (!/^[A-Z2-7]*$/.test(propre)) return new Uint8Array();
  let bits = 0;
  let valeur = 0;
  const octets = [];
  for (const caractere of propre) {
    valeur = (valeur << 5) | ALPHABET.indexOf(caractere);
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(octets);
}

/** Clé de 160 bits (20 octets), en base 32 : 32 caractères. */
export function genererCle() {
  return versBase32(crypto.getRandomValues(new Uint8Array(20)));
}

async function hotp(cleOctets, compteur) {
  const cle = await crypto.subtle.importKey("raw", cleOctets, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const message = new Uint8Array(8);
  new DataView(message.buffer).setBigUint64(0, BigInt(compteur));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", cle, message));
  const decalage = mac[mac.length - 1] & 15;
  const entier = ((mac[decalage] & 127) << 24) | (mac[decalage + 1] << 16) | (mac[decalage + 2] << 8) | mac[decalage + 3];
  return String(entier % 10 ** CHIFFRES).padStart(CHIFFRES, "0");
}

export function compteurPour(maintenantMs = Date.now()) {
  return Math.floor(maintenantMs / 1000 / PERIODE);
}

export async function codePour(cleBase32, maintenantMs = Date.now()) {
  return hotp(depuisBase32(cleBase32), compteurPour(maintenantMs));
}

function egaux(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

export function formeCode(texte) {
  return /^[0-9]{6}$/.test(String(texte ?? "").replace(/\s+/g, ""));
}

/** Rend le compteur de la période qui correspond (à ± 1 période), ou null. Aucune sortie précoce. */
export async function verifierCode(cleBase32, saisi, maintenantMs = Date.now()) {
  const code = String(saisi ?? "").replace(/\s+/g, "");
  const octets = depuisBase32(cleBase32);
  if (!formeCode(code) || octets.length < 10) return null;
  const centre = compteurPour(maintenantMs);
  let trouve = null;
  for (let delta = -TOLERANCE; delta <= TOLERANCE; delta += 1) {
    const attendu = await hotp(octets, centre + delta);
    if (egaux(attendu, code) && trouve === null) trouve = centre + delta;
  }
  return trouve;
}

export function uriOtpauth({ cle, compte, emetteur = "Unira" }) {
  const etiquette = `${encodeURIComponent(emetteur)}:${encodeURIComponent(compte)}`;
  const params = new URLSearchParams({ secret: cle, issuer: emetteur, algorithm: "SHA1", digits: String(CHIFFRES), period: String(PERIODE) });
  return `otpauth://totp/${etiquette}?${params.toString()}`;
}
