/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Bibliothèques tierces chargées seulement au besoin (visionneuse PDF, composants Material Web,
   antirobot, carte), sous forme de scripts classiques : un seul fichier chacune, sans
   type="module" ni import. Dans le paquet classique intégré à la page, plus aucun
   import() ne subsiste, ce qui garde le paquet lisible par les vieux navigateurs. */

const BASE_JS = new URL("/js/", (globalThis.location && globalThis.location.href) || "http://localhost/").href;

/** Adresse absolue d’un fichier, relative au dossier js/ (remplace import.meta.url dans le paquet). */
export function adresseDepuisJs(chemin) {
  return new URL(chemin, BASE_JS).href;
}

const charges = new Map();

/**
 * Charge un script classique une seule fois et rend l’objet global qu’il définit
 * (ou true si aucun nom n’est donné : bibliothèque qui s’enregistre d’elle-même).
 */
export function chargerScriptClassique(chemin, nomGlobal = "") {
  const adresse = adresseDepuisJs(chemin);
  const cle = `${adresse}|${nomGlobal}`;
  if (charges.has(cle)) return charges.get(cle);
  const promesse = new Promise((resoudre, rejeter) => {
    if (nomGlobal && globalThis[nomGlobal]) {
      resoudre(globalThis[nomGlobal]);
      return;
    }
    const script = document.createElement("script");
    script.src = adresse;
    script.async = true;
    script.onload = () => {
      if (!nomGlobal) resoudre(true);
      else if (globalThis[nomGlobal]) resoudre(globalThis[nomGlobal]);
      else rejeter(new Error("Bibliothèque absente"));
    };
    script.onerror = () => rejeter(new Error("Chargement impossible"));
    document.head.append(script);
  });
  charges.set(cle, promesse);
  promesse.catch(() => charges.delete(cle));
  return promesse;
}

export const chargerPdfjsClassique = () => chargerScriptClassique("../vendor/pdfjs/pdf-classique.js", "UniraPdfjs");
export const chargerMaterialWebClassique = () => chargerScriptClassique("../vendor/material-web/material-web-classique.js").then(() => true, () => false);
export const chargerAltchaClassique = () => chargerScriptClassique("../vendor/altcha/altcha-classique.js").then(() => true, () => false);
// Lecture de la date d’expiration (Tesseract.js, Apache-2.0) : script classique, objet global « Tesseract ».
export const chargerTesseractClassique = () => chargerScriptClassique("../vendor/tesseract/7.0.0/tesseract.min.js", "Tesseract");
export const chargerMaplibreClassique = () => chargerScriptClassique("../vendor/maplibre-gl/maplibre-classique.js", "UniraMaplibre");
