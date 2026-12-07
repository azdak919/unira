/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Dérivation du mot de passe dans le navigateur : PBKDF2-SHA256, 100 000 itérations.
   Le serveur ne voit jamais le mot de passe, seulement l’empreinte dérivée. */

export const ITERATIONS = 100_000;

export function selAleatoire() {
  const octets = crypto.getRandomValues(new Uint8Array(16));
  let binaire = "";
  for (const octet of octets) binaire += String.fromCharCode(octet);
  return btoa(binaire);
}

// Forme canonique du mot de passe : NFC (RFC 8265). « é » tapé d’un seul caractère ou en deux (e + accent) donne
// la même empreinte, d’un appareil ou d’un clavier à l’autre. L’ASCII n’est pas touché.
export function formeCanoniqueMotDePasse(motDePasse) {
  return String(motDePasse ?? "").normalize("NFC");
}

export async function deriver(motDePasse, selBase64) {
  const binaire = atob(selBase64);
  const sel = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i += 1) sel[i] = binaire.charCodeAt(i);
  if (sel.length !== 16) throw new Error("sel");
  const cle = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(formeCanoniqueMotDePasse(motDePasse)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: sel,
    iterations: ITERATIONS,
  }, cle, 256);
  return [...new Uint8Array(bits)].map((octet) => octet.toString(16).padStart(2, "0")).join("");
}
