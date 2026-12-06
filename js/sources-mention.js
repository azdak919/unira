/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Affichage des mentions de sources : détails dépliable, ou icône seule
   quand les mentions sont masquées. Cible tactile d’au moins 44 px. */

import { echapper, formaterAvecArticle } from "./texte.js";
import { stade } from "./parcours.js";
import {
  lignesSourcesDocument,
  lignesSourcesParcours,
} from "./sources-affichage.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

const ICONE = `<svg class="sources-icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none"/></svg>`;

function entreGuillemets(texte) {
  return `«\u00A0${echapper(texte)}\u00A0»`;
}

function htmlLigneSource(ligne, cheminEchelle) {
  if (typeof ligne === "string") return `<li>${echapper(ligne)}</li>`;
  if (ligne.typ === "date") {
    const quand = formaterAvecArticle(ligne.date, ligne.heure);
    return `<li>Réception : ${echapper(quand)}.</li>`;
  }
  if (ligne.typ === "stade") {
    return `<li>Stade actuel : ${entreGuillemets(stade(ligne.stade).nom)}.</li>`;
  }
  if (ligne.typ === "valide") {
    return `<li>Validé par ${echapper(ligne.nom)} ${echapper(formaterAvecArticle(ligne.date, ligne.heure))}.</li>`;
  }
  if (ligne.typ === "reponse") {
    return `<li>D’après la réponse à ${entreGuillemets(ligne.titre)}.</li>`;
  }
  if (ligne.typ === "echelle") {
    const href = echapper(cheminEchelle || "#/membre/parcours/echelle");
    return `<li>Échelle Unira, en cinq stades, sans note ni pourcentage. <a href="${href}">Sur quoi repose cette échelle</a>.</li>`;
  }
  return "";
}

export function htmlMentionSources(lignes, { visible = true, id, cheminEchelle } = {}) {
  if (!lignes?.length) return "";
  const liste = lignes.map((ligne) => htmlLigneSource(ligne, cheminEchelle)).join("");
  const classe = visible ? "sources-mention" : "sources-mention sources-discrete";
  const etiquette = visible ? "Sources" : "Sources de cette information";
  const identifiant = id ? ` id="${echapper(id)}"` : "";
  return `<details class="${classe}"${identifiant}>
    <summary aria-label="${echapper(etiquette)}">${ICONE}<span class="sources-libelle">Sources</span></summary>
    <ul class="sources-lignes">${liste}</ul>
  </details>`;
}

export function htmlSourcesDocument(document, options = {}) {
  return htmlMentionSources(lignesSourcesDocument(document), {
    ...options,
    id: options.id || (document?.id ? `sources-doc-${document.id}` : undefined),
  });
}

export function htmlSourcesParcours(personne, domaineId, options = {}) {
  return htmlMentionSources(lignesSourcesParcours(personne, domaineId, options.questions), {
    visible: options.visible,
    cheminEchelle: options.cheminEchelle,
    id: options.id || `sources-parcours-${domaineId}`,
  });
}

export function htmlReglageSources(prefixe, prefs, aujourdHui) {
  const mode = prefs.choix || "auto";
  const id = (suffixe) => `${prefixe}-${suffixe}`;
  const coche = (valeur) => (mode === valeur ? " checked" : "");
  return `<fieldset class="sources-reglage">
    <legend>Mentions de sources</legend>
    <p class="meta">Pour les professionnelles et professionnels qui visitent la démo : d’où vient un document ou un stade. Sans choix de votre part, elles se masquent ${echapper(String(prefs.delaiJours))} jours après la première visite. Une icône d’information reste toujours là pour les lire.</p>
    <label class="ligne-choix"><input type="radio" name="${echapper(id("choix"))}" data-sources-choix="auto"${coche("auto")}> Automatique</label>
    <label class="ligne-choix"><input type="radio" name="${echapper(id("choix"))}" data-sources-choix="afficher"${coche("afficher")}> Toujours les afficher</label>
    <label class="ligne-choix"><input type="radio" name="${echapper(id("choix"))}" data-sources-choix="masquer"${coche("masquer")}> Les masquer</label>
    <div class="field">
      <label for="${echapper(id("delai"))}">Masquer après, en jours <span class="indice">(si automatique)</span></label>
      <input id="${echapper(id("delai"))}" data-sources-delai type="number" inputmode="numeric" min="1" max="3650" value="${echapper(String(prefs.delaiJours))}" ${SANS_GESTIONNAIRE}>
    </div>
    <div class="field">
      <label for="${echapper(id("simuler"))}">Simuler une première visite il y a, en jours</label>
      <div class="sources-simuler-ligne">
        <input id="${echapper(id("simuler"))}" data-sources-simuler-jours type="number" inputmode="numeric" min="0" max="3650" value="30" ${SANS_GESTIONNAIRE}>
        <button type="button" class="btn" data-sources-simuler>Appliquer</button>
      </div>
    </div>
  </fieldset>`;
}

export {
  lignesSourcesDocument,
  lignesSourcesParcours,
};
