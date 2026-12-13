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

/*
 * Capture en direct : un conseil à la fois, pendant que la caméra vise. `coins` : les quatre coins
 * détectés (ou null), en pixels de la vidéo ; `mesures` : mesurerQualite() sur la zone du document ;
 * `stable` : nombre d’images de suite où les coins n’ont presque pas bougé. Prêt quand tout est bon
 * et stable assez longtemps : la photo se prend toute seule.
 */
export const DIRECT = {
  partMin: 0.2, // le document couvre au moins 20 % de l’image…
  bord: 0.02, // …sans toucher le bord (2 %) : il faut un espace autour
  bouge: 0.03, // déplacement des coins toléré entre deux images, en part de la diagonale (carte tenue à la main)
  stableMin: 6, // images stables de suite (environ une seconde à 150 ms)
};

export function aireQuad(coins) {
  const p = [coins.topLeft, coins.topRight, coins.bottomRight, coins.bottomLeft];
  let a = 0;
  for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; a += p[i].x * p[j].y - p[j].x * p[i].y; }
  return Math.abs(a) / 2;
}

/** Le plus grand déplacement d’un coin entre deux détections, en part de la diagonale de l’image. */
export function deplacement(avant, apres, largeur, hauteur) {
  if (!avant || !apres) return Infinity;
  const diag = Math.hypot(largeur, hauteur);
  return Math.max(...["topLeft", "topRight", "bottomRight", "bottomLeft"].map((k) => Math.hypot(avant[k].x - apres[k].x, avant[k].y - apres[k].y))) / diag;
}

const CONSEILS_DIRECT = {
  chercher: ["Place le document dans le cadre.", "Placez le document dans le cadre."],
  rapprocher: ["Rapproche-toi du document.", "Rapprochez-vous du document."],
  reculer: ["Recule un peu : garde un espace autour.", "Reculez un peu : gardez un espace autour."],
  sombre: ["Plus de lumière, s’il te plaît.", "Plus de lumière, s’il vous plaît."],
  reflet: ["Reflet : incline un peu le document.", "Reflet : inclinez un peu le document."],
  flou: ["Tiens le téléphone immobile.", "Tenez le téléphone immobile."],
  tenir: ["Ne bouge plus…", "Ne bougez plus…"],
  pret: ["Parfait !", "Parfait !"],
};

export function conseilDirect({ coins, largeur, hauteur, mesures = null, stable = 0 }, { vous = false, seuils = SEUILS_QUALITE, direct = DIRECT } = {}) {
  const dire = (code, pret = false) => ({ code, texte: CONSEILS_DIRECT[code][vous ? 1 : 0], pret });
  if (!coins) return dire("chercher");
  const part = aireQuad(coins) / Math.max(1, largeur * hauteur);
  if (part < direct.partMin) return dire("rapprocher");
  const marge = direct.bord * Math.min(largeur, hauteur);
  const points = [coins.topLeft, coins.topRight, coins.bottomRight, coins.bottomLeft];
  if (points.some((p) => p.x < marge || p.y < marge || p.x > largeur - marge || p.y > hauteur - marge)) return dire("reculer");
  if (mesures) {
    if (mesures.luminosite < seuils.sombre) return dire("sombre");
    if (mesures.reflet > seuils.reflet && mesures.mediane < seuils.papierBlanc) return dire("reflet");
    if (mesures.nettete < seuils.nettete) return dire("flou");
  }
  if (stable < direct.stableMin) return dire("tenir");
  return dire("pret", true);
}

/**
 * Un quadrilatère qui ressemble à une feuille ou une carte vue en perspective : convexe, angles entre
 * 55° et 125°, côtés opposés de longueurs comparables. Écarte les « documents » faits de lignes de
 * clavier, d’une main ou d’un coin de table, qui faisaient sauter le cadre.
 */
export function quadPlausible(coins) {
  if (!coins) return false;
  const p = [coins.topLeft, coins.topRight, coins.bottomRight, coins.bottomLeft];
  if (p.some((q) => !Number.isFinite(q?.x) || !Number.isFinite(q?.y))) return false;
  let signe = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = p[(i + 3) % 4], b = p[i], c = p[(i + 1) % 4];
    const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y };
    const croix = u.x * v.y - u.y * v.x;
    if (!croix) return false;
    if (signe && Math.sign(croix) !== signe) return false;
    signe = Math.sign(croix);
    const angle = Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))))) * 180 / Math.PI;
    if (angle < 55 || angle > 125) return false;
  }
  const cote = (i) => Math.hypot(p[i].x - p[(i + 1) % 4].x, p[i].y - p[(i + 1) % 4].y);
  const rapport = (a, b) => Math.min(a, b) / Math.max(a, b);
  return rapport(cote(0), cote(2)) >= 0.6 && rapport(cote(1), cote(3)) >= 0.6;
}

/** Moyenne de quelques détections : le cadre affiché ne tremble plus. */
export function lisser(historique) {
  const cles = ["topLeft", "topRight", "bottomRight", "bottomLeft"];
  if (!historique.length) return null;
  return Object.fromEntries(cles.map((k) => [k, {
    x: historique.reduce((t, c) => t + c[k].x, 0) / historique.length,
    y: historique.reduce((t, c) => t + c[k].y, 0) / historique.length,
  }]));
}

/**
 * Un conseil lisible : il ne remplace l’affiché que s’il dure depuis `tenir` ms et que l’affiché est
 * resté au moins `lire` ms (essai réel : le texte changeait à chaque image, illisible). `etat` :
 * { affiche, depuis, candidat, candidatDepuis } ; retourne le nouvel état.
 */
// Les textes des conseils, pour afficher celui qui est retenu (stabiliserConseil) plutôt que le dernier vu.
conseilDirect.textes = CONSEILS_DIRECT;

export function stabiliserConseil(etat, code, maintenant, { tenir = 700, lire = 1500 } = {}) {
  const e = { ...etat };
  if (!e.affiche) return { affiche: code, depuis: maintenant, candidat: code, candidatDepuis: maintenant };
  if (code !== e.candidat) { e.candidat = code; e.candidatDepuis = maintenant; }
  if (code !== e.affiche && maintenant - e.candidatDepuis >= tenir && maintenant - e.depuis >= lire) {
    e.affiche = code;
    e.depuis = maintenant;
  }
  return e;
}

/** Allongement d’un quadrilatère : moyenne des grands côtés sur moyenne des petits (1 = carré). */
export function allongement(coins) {
  const p = [coins.topLeft, coins.topRight, coins.bottomRight, coins.bottomLeft];
  const cote = (i) => Math.hypot(p[i].x - p[(i + 1) % 4].x, p[i].y - p[(i + 1) % 4].y);
  const a = (cote(0) + cote(2)) / 2, b = (cote(1) + cote(3)) / 2;
  return Math.max(a, b) / Math.max(1, Math.min(a, b));
}

/**
 * Parmi plusieurs détections, le document entier : la plus grande forme plausible, pas trop
 * allongée. Essai réel : sur une carte RAMQ, la détection la plus « sûre » était la zone de
 * signature du verso (un rectangle encadré, très allongé) au lieu de la carte.
 */
export const ALLONGEMENT_MAX = 2.2; // une carte fait 1,59 ; une page 1,29 à 1,41 ; la zone de signature 3,5
export function choisirDocument(detections) {
  let meilleur = null;
  for (const d of detections) {
    if (!d?.success || !d.corners || (d.confidence ?? 0) < 0.4) continue;
    if (!quadPlausible(d.corners) || allongement(d.corners) > ALLONGEMENT_MAX) continue;
    if (!meilleur || aireQuad(d.corners) > aireQuad(meilleur.corners)) meilleur = d;
  }
  return meilleur;
}
