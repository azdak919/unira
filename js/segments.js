/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sélecteur segmenté : onglets accessibles, routage par ancre. */

import { echapper } from "./texte.js";

export function prochainIndexOnglet(index, longueur, touche) {
  if (longueur <= 0) return 0;
  if (touche === "Home") return 0;
  if (touche === "End") return longueur - 1;
  if (touche === "ArrowRight") return (index + 1) % longueur;
  if (touche === "ArrowLeft") return (index - 1 + longueur) % longueur;
  return index;
}

function idOnglet(panneauId, id) {
  return `onglet-${panneauId}-${id}`;
}

export function segmenteHtml({ libelle, onglets, actif, panneauId, variante }) {
  const liste = Array.isArray(onglets) ? onglets : [];
  const courant = liste.some((onglet) => onglet.id === actif) ? actif : liste[0]?.id;
  const classe = variante === "canaux" ? " segmente-canaux" : "";
  const liens = liste.map((onglet) => {
    const selectionne = onglet.id === courant;
    const icone = onglet.icone
      ? `<span class="segmente-icone">${onglet.icone}${pastille(onglet)}</span>`
      : pastille(onglet);
    const libelleVisible = `<span class="segmente-libelle">${echapper(onglet.texte)}</span>`;
    return `<a id="${echapper(idOnglet(panneauId, onglet.id))}" class="segmente-onglet" role="tab" href="${echapper(onglet.href)}" aria-selected="${selectionne ? "true" : "false"}" aria-controls="${echapper(panneauId)}" tabindex="${selectionne ? "0" : "-1"}">${icone}${libelleVisible}</a>`;
  }).join("");
  return `<div class="segmente${classe}"><div class="segmente-piste" role="tablist" aria-label="${echapper(libelle)}" style="--onglets: ${liste.length}">${liens}</div></div>`;
}

function pastille(onglet) {
  const nombre = Number(onglet.compteur) || 0;
  if (nombre <= 0) return "";
  const phrase = onglet.compteurLibelle || "non lus";
  return `<span class="segmente-badge">${nombre}<span class="sr-only"> ${echapper(phrase)}</span></span>`;
}

export function blocSegments(options, corps) {
  const liste = Array.isArray(options.onglets) ? options.onglets : [];
  const courant = liste.some((onglet) => onglet.id === options.actif) ? options.actif : liste[0]?.id;
  return `${segmenteHtml({ ...options, actif: courant })}<div id="${echapper(options.panneauId)}" class="segmente-panneau" role="tabpanel" aria-labelledby="${echapper(idOnglet(options.panneauId, courant))}" tabindex="0">${corps}</div>`;
}
