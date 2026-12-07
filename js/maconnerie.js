/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Grille de cartes en maçonnerie : les cartes s’emboîtent sans trou.
   L’ordre du DOM (de gauche à droite, puis le rang suivant) reste celui du clavier et du lecteur d’écran. */

export const MAX_COLONNES_MACONNERIE = 3;

/** Nombre de colonnes pour une largeur donnée : 1 sur un téléphone, 2 ou 3 ensuite. */
export function nombreColonnesMaconnerie(largeur, { min = 352, gouttiere = 16, max = MAX_COLONNES_MACONNERIE } = {}) {
  const l = Math.max(0, Number(largeur) || 0);
  const m = Math.max(1, Number(min) || 1);
  const g = Math.max(0, Number(gouttiere) || 0);
  const plafond = Math.max(1, Math.trunc(Number(max) || MAX_COLONNES_MACONNERIE));
  const n = Math.floor((l + g) / (m + g));
  return Math.max(1, Math.min(plafond, n || 1));
}

/**
 * Place les cartes dans la colonne la plus courte, dans l’ordre reçu (ordre de lecture).
 * Une carte `pleine` prend toute la largeur et décale les colonnes sous elle.
 */
export function positionsMaconnerie(tailles, { colonnes, gouttiere, largeurColonne }) {
  const n = Math.max(1, Math.trunc(Number(colonnes) || 1));
  const g = Math.max(0, Number(gouttiere) || 0);
  const w = Math.max(0, Number(largeurColonne) || 0);
  const hauteurs = Array(n).fill(0);
  const positions = [];
  for (const item of tailles) {
    const h = Math.max(0, Number(item?.hauteur) || 0);
    if (item?.pleine || n === 1) {
      const top = Math.max(0, ...hauteurs);
      positions.push({ top, left: 0, width: n === 1 ? w : w * n + g * (n - 1) });
      const bas = top + h + g;
      hauteurs.fill(bas);
      continue;
    }
    const col = hauteurs.indexOf(Math.min(...hauteurs));
    positions.push({ top: hauteurs[col], left: col * (w + g), width: w });
    hauteurs[col] += h + g;
  }
  const plusHaut = Math.max(0, ...hauteurs);
  return { positions, hauteur: plusHaut > 0 ? Math.max(0, plusHaut - g) : 0 };
}

function remEnPx(valeur, rem = 16) {
  const texte = String(valeur || "").trim();
  if (texte.endsWith("rem")) return (parseFloat(texte) || 0) * rem;
  if (texte.endsWith("px")) return parseFloat(texte) || 0;
  const n = parseFloat(texte);
  return Number.isFinite(n) ? n : 0;
}

export function mesurerGrille(grille, { rem = 16 } = {}) {
  const styles = getComputedStyle(grille);
  const min = remEnPx(styles.getPropertyValue("--maconnerie-min") || "22rem", rem) || 22 * rem;
  const gouttiere = remEnPx(styles.columnGap || styles.gap, rem) || 16;
  const largeur = grille.clientWidth;
  const colonnes = nombreColonnesMaconnerie(largeur, { min, gouttiere });
  const largeurColonne = colonnes === 1 ? largeur : (largeur - gouttiere * (colonnes - 1)) / colonnes;
  return { colonnes, gouttiere, largeurColonne, largeur, min };
}

function estPleine(item) {
  return item.classList.contains("demarche-carte-edition")
    || item.getAttribute("data-edition") === "oui"
    || item.classList.contains("maconnerie-pleine")
    || item.classList.contains("empty-state");
}

function enfantsCartes(grille) {
  return [...grille.children].filter((el) => el.nodeType === 1);
}

function reinitialiser(grille) {
  grille.classList.remove("maconnerie-placee");
  grille.style.removeProperty("height");
  for (const item of enfantsCartes(grille)) {
    item.style.removeProperty("position");
    item.style.removeProperty("top");
    item.style.removeProperty("left");
    item.style.removeProperty("inset-inline-start");
    item.style.removeProperty("width");
  }
}

let placement = 0;

export function rangerGrille(grille) {
  if (!grille || !grille.isConnected || placement) return;
  placement += 1;
  try {
    reinitialiser(grille);
    const items = enfantsCartes(grille);
    if (!items.length) return;
    const mesures = mesurerGrille(grille);
    if (mesures.colonnes <= 1) return;
    // D’abord la largeur finale, pour mesurer la hauteur après le retour à la ligne.
    grille.classList.add("maconnerie-placee");
    const largeurPleine = mesures.largeurColonne * mesures.colonnes + mesures.gouttiere * (mesures.colonnes - 1);
    for (const item of items) {
      item.style.width = `${estPleine(item) ? largeurPleine : mesures.largeurColonne}px`;
    }
    const tailles = items.map((item) => ({ hauteur: item.offsetHeight, pleine: estPleine(item) }));
    const { positions, hauteur } = positionsMaconnerie(tailles, mesures);
    grille.style.height = `${hauteur}px`;
    items.forEach((item, index) => {
      const place = positions[index];
      item.style.position = "absolute";
      item.style.top = `${place.top}px`;
      item.style.insetInlineStart = `${place.left}px`;
      item.style.width = `${place.width}px`;
    });
  } finally {
    requestAnimationFrame(() => { placement = Math.max(0, placement - 1); });
  }
}

export function rangerMaconnerie(racine = document) {
  const liste = racine.querySelectorAll?.(".cartes-maconnerie") || [];
  for (const grille of liste) rangerGrille(grille);
}

export function placerMaconnerie(racine = document) {
  rangerMaconnerie(racine);
  observerGrillesMaconnerie(racine);
  const elements = [...(racine.querySelectorAll?.(".cartes-maconnerie md-checkbox, .cartes-maconnerie md-outlined-select, .cartes-maconnerie md-icon-button") || [])];
  const pret = Promise.all(elements.map((el) => el.updateComplete).filter(Boolean));
  const suite = () => rangerMaconnerie(racine);
  pret.then(() => { requestAnimationFrame(suite); });
  requestAnimationFrame(() => requestAnimationFrame(suite));
  if (typeof document !== "undefined" && document.fonts?.ready) document.fonts.ready.then(suite);
}

let observateur = null;

export function surveillerMaconnerie() {
  if (observateur || typeof ResizeObserver !== "function") return;
  observateur = new ResizeObserver((entrees) => {
    if (placement) return;
    const grilles = new Set();
    for (const entree of entrees) {
      const cible = entree.target;
      const grille = cible.classList?.contains("cartes-maconnerie")
        ? cible
        : cible.closest?.(".cartes-maconnerie");
      if (grille) grilles.add(grille);
    }
    for (const grille of grilles) rangerGrille(grille);
  });
  observerGrillesMaconnerie(document);
}

export function observerGrillesMaconnerie(racine = document) {
  if (!observateur) {
    if (typeof ResizeObserver !== "function") return;
    surveillerMaconnerie();
  }
  if (!observateur) return;
  for (const grille of racine.querySelectorAll?.(".cartes-maconnerie") || []) {
    observateur.observe(grille);
    // Une carte qui grandit (un volet qui s’ouvre) repousse les cartes du dessous.
    for (const carte of grille.children) observateur.observe(carte);
  }
}
