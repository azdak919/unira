/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Encodages partagés. Aucun secret n’est journalisé ici. */

export function versHex(octets) {
  let hex = "";
  for (const octet of octets) hex += octet.toString(16).padStart(2, "0");
  return hex;
}

export function depuisHex(texte) {
  const propre = String(texte ?? "");
  if (!/^[0-9a-f]+$/i.test(propre) || propre.length % 2 !== 0) return new Uint8Array();
  const octets = new Uint8Array(propre.length / 2);
  for (let i = 0; i < octets.length; i += 1) octets[i] = Number.parseInt(propre.slice(i * 2, i * 2 + 2), 16);
  return octets;
}

export function versBase64(octets) {
  let binaire = "";
  for (const octet of octets) binaire += String.fromCharCode(octet);
  return btoa(binaire);
}

export function depuisBase64(texte) {
  const propre = String(texte ?? "").replaceAll("-", "+").replaceAll("_", "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(propre)) return new Uint8Array();
  const remplissage = propre.length % 4 === 0 ? "" : "=".repeat(4 - (propre.length % 4));
  let binaire;
  try {
    binaire = atob(propre + remplissage);
  } catch {
    return new Uint8Array();
  }
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);
  return octets;
}

export function identique(gauche, droite) {
  const a = gauche instanceof Uint8Array ? gauche : new Uint8Array();
  const b = droite instanceof Uint8Array ? droite : new Uint8Array();
  const longueur = Math.max(a.length, b.length);
  let difference = a.length === b.length ? 0 : 1;
  for (let i = 0; i < longueur; i += 1) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}

export async function hmacOctets(secret, donnees) {
  const cle = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const charge = typeof donnees === "string" ? new TextEncoder().encode(donnees) : donnees;
  return new Uint8Array(await crypto.subtle.sign("HMAC", cle, charge));
}

export async function hmacHex(secret, donnees) {
  return versHex(await hmacOctets(secret, donnees));
}

export async function sha256Hex(texte) {
  const octets = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(texte))));
  return versHex(octets);
}
