/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Qualité d’une photo de document, calculée dans le navigateur : rien n’est envoyé.
   Quatre mesures simples : résolution, netteté (variance du laplacien), éclairage
   (luminance moyenne) et reflets (part de pixels brûlés). Un avis, jamais un blocage. */

export const SEUILS_QUALITE = {
  largeurMin: 800, // px du plus grand côté
  nettete: 100, // variance du laplacien sur l’image réduite (valeur courante, à calibrer sur de vraies photos)
  sombre: 60, // luminance moyenne (0–255)
  reflet: 0.08, // part de pixels à 250 ou plus
};

/** Luminance (0–255) d’un pixel RGBA. */
function luminance(d, i) {
  return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
}

/**
 * Mesure une image déjà réduite. `pixels` : { data (RGBA), width, height } ; `original` : taille d’origine.
 * Retourne les mesures et la liste des problèmes (vide si la photo est bonne).
 */
export function mesurerQualite(pixels, original = { width: pixels.width, height: pixels.height }) {
  const { data, width, height } = pixels;
  const gris = new Float32Array(width * height);
  let somme = 0;
  let brules = 0;
  for (let p = 0; p < width * height; p += 1) {
    const l = luminance(data, p * 4);
    gris[p] = l;
    somme += l;
    if (l >= 250) brules += 1;
  }
  const total = Math.max(1, width * height);
  let n = 0;
  let moyenneLap = 0;
  let carres = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const lap = gris[i - 1] + gris[i + 1] + gris[i - width] + gris[i + width] - 4 * gris[i];
      n += 1;
      moyenneLap += lap;
      carres += lap * lap;
    }
  }
  const moyenne = n ? moyenneLap / n : 0;
  const mesures = {
    cote: Math.max(original.width || 0, original.height || 0),
    nettete: n ? carres / n - moyenne * moyenne : 0,
    luminosite: somme / total,
    reflet: brules / total,
  };
  return { mesures, problemes: problemesQualite(mesures) };
}

export function problemesQualite(mesures, seuils = SEUILS_QUALITE) {
  const problemes = [];
  if (mesures.cote < seuils.largeurMin) problemes.push("resolution");
  if (mesures.nettete < seuils.nettete) problemes.push("flou");
  // Un document est surtout du papier blanc : une moyenne claire est normale.
  // La surexposition se voit aux zones brûlées (reflet), pas à la moyenne.
  if (mesures.luminosite < seuils.sombre) problemes.push("sombre");
  if (mesures.reflet > seuils.reflet) problemes.push("reflet");
  return problemes;
}

const CONSEILS = {
  resolution: "Image trop petite : rapproche-toi du document.",
  flou: "Photo floue : tiens le téléphone immobile et laisse-le faire la mise au point.",
  sombre: "Photo trop sombre : va près d’une fenêtre ou allume une lampe.",
  reflet: "Reflet ou zone trop claire : incline un peu le document ou éloigne-le de la lumière directe.",
};

/** Phrase courte pour la personne : bonne photo, ou un conseil par problème. */
export function avisQualite(problemes) {
  if (!problemes?.length) return { ok: true, lignes: ["Photo nette et lisible."] };
  return { ok: false, lignes: problemes.map((code) => CONSEILS[code]).filter(Boolean) };
}

/** Navigateur seulement : mesure une image (URL de données) sur une copie réduite à 512 px. */
export function analyserImage(source) {
  return new Promise((resolve) => {
    if (typeof Image === "undefined" || !source) return resolve(null);
    const image = new Image();
    image.onload = () => {
      const echelle = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const largeur = Math.max(3, Math.round(image.naturalWidth * echelle));
      const hauteur = Math.max(3, Math.round(image.naturalHeight * echelle));
      const toile = document.createElement("canvas");
      toile.width = largeur;
      toile.height = hauteur;
      const ctx = toile.getContext("2d", { willReadFrequently: true });
      if (!ctx) return resolve(null);
      ctx.drawImage(image, 0, 0, largeur, hauteur);
      resolve(mesurerQualite(ctx.getImageData(0, 0, largeur, hauteur), { width: image.naturalWidth, height: image.naturalHeight }));
    };
    image.onerror = () => resolve(null);
    image.src = source;
  });
}
