/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Qualité d’une photo de document, calculée dans le navigateur : rien n’est envoyé.
   Quatre mesures simples : résolution, netteté (variance du laplacien), éclairage
   (luminance moyenne) et reflets (part de pixels brûlés). Un avis, jamais un blocage. */

export const SEUILS_QUALITE = {
  largeurMin: 800, // px du plus grand côté
  // Variance du laplacien sur l’image réduite à 512 px. Calibrée sur les spécimens de la démo photographiés
  // à 1600 px : nets 1900–10 000, flou 2 px 300–580, flou 3 px (petit texte illisible) 74–161.
  nettete: 200,
  sombre: 60, // luminance moyenne (0–255)
  reflet: 0.08, // part de pixels à 250 ou plus…
  papierBlanc: 240, // …sur une page dont la médiane reste sous ce seuil (sinon c’est le papier blanc, pas un reflet)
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
  const histogramme = new Uint32Array(256);
  let somme = 0;
  let brules = 0;
  for (let p = 0; p < width * height; p += 1) {
    const l = luminance(data, p * 4);
    gris[p] = l;
    somme += l;
    histogramme[Math.min(255, Math.round(l))] += 1;
    if (l >= 250) brules += 1;
  }
  const total = Math.max(1, width * height);
  let cumul = 0;
  let mediane = 255;
  for (let v = 0; v < 256; v += 1) {
    cumul += histogramme[v];
    if (cumul >= total / 2) { mediane = v; break; }
  }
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
    mediane,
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
  const pageBlanche = (mesures.mediane ?? 0) >= seuils.papierBlanc;
  if (mesures.reflet > seuils.reflet && !pageBlanche) problemes.push("reflet");
  return problemes;
}

// Tutoiement côté usager, vouvoiement côté intervenant.
const CONSEILS = {
  resolution: ["Image trop petite : rapproche-toi du document.", "Image trop petite : rapprochez-vous du document."],
  flou: ["Photo floue : tiens le téléphone immobile et laisse-le faire la mise au point.", "Photo floue : tenez le téléphone immobile et laissez-le faire la mise au point."],
  sombre: ["Photo trop sombre : va près d’une fenêtre ou allume une lampe.", "Photo trop sombre : allez près d’une fenêtre ou allumez une lampe."],
  reflet: ["Reflet ou zone trop claire : incline un peu le document ou éloigne-le de la lumière directe.", "Reflet ou zone trop claire : inclinez un peu le document ou éloignez-le de la lumière directe."],
};

/** Phrase courte : bonne photo, ou un conseil par problème. */
export function avisQualite(problemes, { vous = false } = {}) {
  if (!problemes?.length) return { ok: true, lignes: ["Photo nette et lisible."] };
  return { ok: false, lignes: problemes.map((code) => CONSEILS[code]?.[vous ? 1 : 0]).filter(Boolean) };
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

/**
 * Recadrage : écarte chaque coin du centre du document, d’une part de sa taille, sans sortir de la photo. */
export function elargir(coins, part, largeur, hauteur) {
  const points = [coins.topLeft, coins.topRight, coins.bottomRight, coins.bottomLeft];
  const cx = points.reduce((t, p) => t + p.x, 0) / 4;
  const cy = points.reduce((t, p) => t + p.y, 0) / 4;
  const borne = (v, max) => Math.min(max, Math.max(0, v));
  const pousser = (p) => ({ x: borne(p.x + (p.x - cx) * part * 2, largeur - 1), y: borne(p.y + (p.y - cy) * part * 2, hauteur - 1) });
  return { topLeft: pousser(coins.topLeft), topRight: pousser(coins.topRight), bottomRight: pousser(coins.bottomRight), bottomLeft: pousser(coins.bottomLeft) };
}
