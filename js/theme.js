/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Choix de thème : explicite s’il est enregistré, sinon le système. */

export const COULEUR_THEME_CLAIR = "#fffcfd";
export const COULEUR_THEME_SOMBRE = "#1a1418";

export function themeEnregistre(valeur) {
  return valeur === "sombre" || valeur === "clair";
}

export function themeSombre({ enregistre, prefereSombre }) {
  if (enregistre === "sombre") return true;
  if (enregistre === "clair") return false;
  return Boolean(prefereSombre);
}

export function libelleTheme(sombre) {
  return sombre ? "Activer le thème clair" : "Activer le thème sombre";
}

export function couleurNavigateur(sombre) {
  return sombre ? COULEUR_THEME_SOMBRE : COULEUR_THEME_CLAIR;
}
