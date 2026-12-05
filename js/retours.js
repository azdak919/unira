/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal local des signalements et des précisions « Autre ». */

export const CLE_RETOURS = "unira-retours";

export function lireRetours(stockage) {
  try {
    const liste = JSON.parse(stockage?.getItem(CLE_RETOURS) || "[]");
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

export function memoriserRetour(stockage, entree) {
  const liste = lireRetours(stockage);
  liste.unshift(entree);
  try { stockage?.setItem(CLE_RETOURS, JSON.stringify(liste.slice(0, 80))); } catch { /* le repli réseau suffit */ }
  return liste.slice(0, 80);
}

export async function transmettreRetour(envoyer, chemin, entree) {
  try {
    const reponse = await envoyer(chemin, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entree),
    });
    return Boolean(reponse?.ok);
  } catch {
    return false;
  }
}
