/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Chiffrement du relais de numérisation (voir functions/lib/numerisation.js), partagé par
   l’ordinateur (app) et le téléphone (/numeriser). AES-GCM 256 bits, Web Crypto du navigateur.
   La clé voyage dans le fragment du code QR (#jeton.clé) : le serveur ne la voit jamais. */

const enB64 = (octets) => btoa(String.fromCharCode(...new Uint8Array(octets)));
const deB64 = (texte) => Uint8Array.from(atob(texte), (c) => c.charCodeAt(0));
const enB64Url = (octets) => enB64(octets).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64Url = (texte) => deB64(String(texte).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(texte).length + 3) % 4));

/** Gros tableaux : btoa par morceaux, sans dépasser la pile d’appels. */
function enB64Long(octets) {
  const vue = new Uint8Array(octets);
  let binaire = "";
  for (let i = 0; i < vue.length; i += 0x8000) binaire += String.fromCharCode(...vue.subarray(i, i + 0x8000));
  return btoa(binaire);
}

/** Clé neuve, en base64url (43 caractères), pour le fragment du code QR. */
export async function genererCle() {
  const cle = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  return enB64Url(await crypto.subtle.exportKey("raw", cle));
}

function importerCle(texte, usages) {
  return crypto.subtle.importKey("raw", deB64Url(texte), { name: "AES-GCM" }, false, usages);
}

/** Chiffre un objet (JSON) : { iv, chiffre } en base64. */
export async function chiffrer(cleTexte, objet) {
  const cle = await importerCle(cleTexte, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, new TextEncoder().encode(JSON.stringify(objet)));
  return { iv: enB64(iv), chiffre: enB64Long(chiffre) };
}

/** Déchiffre { iv, chiffre } ; lève une erreur si la clé ne correspond pas ou si le chiffré a été modifié. */
export async function dechiffrer(cleTexte, { iv, chiffre }) {
  const cle = await importerCle(cleTexte, ["decrypt"]);
  const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, cle, deB64(chiffre));
  return JSON.parse(new TextDecoder().decode(clair));
}

/** Empreinte SHA-256 (hex) du jeton : c’est tout ce que le serveur connaît. */
export async function empreinteJeton(jeton) {
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(jeton)));
  return [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, "0")).join("");
}

/** Adresse du code QR : la page du téléphone, le jeton et la clé dans le fragment, « v » pour le vouvoiement. */
// `face` (« recto » ou « verso ») : reprendre une seule face, sans toucher à l’autre.
export function adresseNumerisation(origine, jeton, cle, vous = false, face = "", type = "") {
  const seule = face === "recto" || face === "verso" ? `.${face}` : "";
  // Le type de document (« t-ramq ») : le téléphone sait quoi demander. Dans le fragment, jamais envoyé au serveur.
  const quoi = /^[a-z0-9-]{1,40}$/.test(String(type)) ? `.t-${type}` : "";
  return `${origine}/numeriser#${jeton}.${cle}${vous ? ".v" : ""}${seule}${quoi}`;
}

/** Lit le fragment « jeton.clé[.v][.recto|.verso][.t-type] » ; null s’il est mal formé. */
export function lireFragment(fragment) {
  const [jeton, cle, ...options] = String(fragment || "").replace(/^#/, "").split(".");
  if (!/^[0-9a-f]{32}$/.test(jeton || "") || !/^[A-Za-z0-9_-]{43}$/.test(cle || "")) return null;
  const face = options.find((o) => o === "recto" || o === "verso") || "";
  const type = options.find((o) => /^t-[a-z0-9-]{1,40}$/.test(o))?.slice(2) || "";
  return { jeton, cle, vous: options.includes("v"), ...(face ? { face } : {}), ...(type ? { type } : {}) };
}

/**
 * Photo du téléphone ramenée à 1600 px au plus, en JPEG : plus légère pour le relais, et redessinée
 * sur une toile, donc sans les métadonnées de l’appareil (lieu, modèle, date).
 */
export function reduireImage(fichier, cote = 1600, qualite = 0.82) {
  return new Promise((resolve) => {
    if (!fichier) return resolve("");
    const url = URL.createObjectURL(fichier);
    const image = new Image();
    image.onload = () => {
      const echelle = Math.min(1, cote / Math.max(image.naturalWidth, image.naturalHeight));
      const toile = document.createElement("canvas");
      toile.width = Math.round(image.naturalWidth * echelle);
      toile.height = Math.round(image.naturalHeight * echelle);
      toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
      URL.revokeObjectURL(url);
      resolve(toile.toDataURL("image/jpeg", qualite));
    };
    image.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
    image.src = url;
  });
}
