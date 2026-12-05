/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Rôles des comptes. L’espace affiché reste usager ou intervenant. */

export const ROLES_ASSIGNABLES = ["visiteur", "intervenant", "organisme"];

export function espaceDuRole(role) {
  if (role === "intervenant" || role === "organisme") return "intervenant";
  if (role === "membre" || role === "visiteur") return "membre";
  return "";
}

export function libelleRole(role) {
  if (role === "intervenant") return "Intervenant";
  if (role === "organisme") return "Organisme";
  if (role === "visiteur") return "Visiteur";
  if (role === "membre") return "Usager";
  return "Rôle inconnu";
}

export function roleAutorise(role, actuel) {
  if (ROLES_ASSIGNABLES.includes(role)) return true;
  return role === "membre" && actuel === "membre";
}
