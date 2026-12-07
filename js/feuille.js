/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fenêtre Material Web (md-dialog) : sur grand écran une fenêtre au centre,
   sur téléphone une feuille qui monte du bas. Une seule composante pour tout
   ce qui se déplie au-dessus d’une grille ou d’une carte.
   Titre, contenu, Annuler et Enregistrer ; Échap ferme, le focus reste dans la
   fenêtre, puis revient au bouton qui l’a ouverte. */

import { echapper } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

/**
 * @param {object} options
 * @param {string} options.id identifiant de la fenêtre ; le bouton d’ouverture a pour id `${id}-ouvrir`
 * @param {string} options.titre titre visible (le nom du domaine, par exemple)
 * @param {string} options.ouvrir libellé du bouton qui ouvre la fenêtre
 * @param {string} options.corps contenu du formulaire (déjà échappé)
 * @param {string} [options.action] valeur de data-action du formulaire ; sans elle, pas de formulaire
 * @param {string} [options.valider] libellé du bouton principal
 * @param {string} [options.annuler] libellé du bouton secondaire
 * @param {string} [options.classe] classes ajoutées au bouton d’ouverture
 * @param {boolean} [options.assistant] une question à la fois : Précédent, Suivant, puis le bouton principal à la dernière (voir assistant.js)
 */
export function htmlFeuille({ id, titre, ouvrir, corps, action = "", valider = "Enregistrer", annuler = "Annuler", classe = "btn btn-feuille", assistant = false }) {
  const i = echapper(id);
  const ouvrirBouton = `<button type="button" class="${echapper(classe)}" id="${i}-ouvrir" data-feuille-ouvrir="${i}" aria-haspopup="dialog">${echapper(ouvrir)}</button>`;
  const contenu = action
    ? `<form slot="content" class="feuille-formulaire parcours-form" id="${i}-formulaire" data-action="${echapper(action)}" novalidate ${SANS_GESTIONNAIRE}>${corps}</form>`
    : `<div slot="content" class="feuille-formulaire">${corps}</div>`;
  const boutons = action && assistant
    ? `<md-text-button type="button" data-feuille-fermer>${echapper(annuler)}</md-text-button><md-text-button type="button" data-assistant-precedent hidden>Précédent</md-text-button><md-filled-button type="button" data-assistant-suivant>Suivant</md-filled-button><md-filled-button type="submit" form="${i}-formulaire" data-assistant-fin hidden>${echapper(valider)}</md-filled-button>`
    : action
    ? `<md-text-button type="button" data-feuille-fermer>${echapper(annuler)}</md-text-button><md-filled-button type="submit" form="${i}-formulaire">${echapper(valider)}</md-filled-button>`
    : `<md-text-button type="button" data-feuille-fermer>${echapper(annuler)}</md-text-button>`;
  return `${ouvrirBouton}<md-dialog class="feuille-materiel${assistant ? " feuille-assistant" : ""}" id="${i}" aria-labelledby="${i}-titre"${assistant ? " data-assistant" : ""}>
    <div slot="headline" id="${i}-titre">${echapper(titre)}</div>
    ${contenu}
    <div slot="actions">${boutons}</div>
  </md-dialog>`;
}

/** Ouvre la fenêtre : on attend que le composant soit prêt. */
export async function ouvrirFeuille(doc, id, charger) {
  const fenetre = doc.getElementById(id);
  if (!fenetre) return false;
  if (!fenetre.show) {
    const charge = charger ? await charger() : false;
    if (!charge && !fenetre.show) return false;
    await doc.defaultView.customElements.whenDefined("md-dialog");
  }
  if (!fenetre.isConnected) return false;
  fenetre.show();
  return true;
}

export function fermerFeuille(fenetre) {
  if (fenetre?.open) fenetre.close();
}

/**
 * Branche l’ouverture, la fermeture et le retour du focus pour toutes les fenêtres de la page.
 * `charger` charge le module Material Web ; `echec` est appelé s’il ne se charge pas.
 */
export function brancherFeuilles(doc, { charger, echec } = {}) {
  doc.addEventListener("click", (event) => {
    const ouvrir = event.target.closest?.("[data-feuille-ouvrir]");
    if (ouvrir) {
      event.preventDefault();
      // Ouvrir une feuille depuis une autre : la première se ferme, pour ne jamais en empiler deux.
      const parent = ouvrir.closest("md-dialog, dialog.feuille");
      if (parent && parent.id !== ouvrir.dataset.feuilleOuvrir) fermerFeuille(parent);
      ouvrirFeuille(doc, ouvrir.dataset.feuilleOuvrir, charger).then((ok) => { if (!ok) echec?.(); });
      return;
    }
    // Un clic sur le fond (le voile) ferme la fenêtre : la cible est alors la fenêtre elle-même.
    if (event.target?.matches?.("md-dialog.feuille-materiel")) { fermerFeuille(event.target); return; }
    const fermer = event.target.closest?.("[data-feuille-fermer]");
    if (fermer) fermerFeuille(fermer.closest("md-dialog"));
  });
  // « closed » ne remonte pas : on l’écoute à la capture. Le focus revient au bouton d’ouverture.
  doc.addEventListener("closed", (event) => {
    const fenetre = event.target;
    if (!fenetre?.matches?.("md-dialog.feuille-materiel")) return;
    const bouton = doc.getElementById(`${fenetre.id}-ouvrir`);
    if (bouton?.isConnected && (doc.activeElement === doc.body || fenetre.contains(doc.activeElement) || !doc.activeElement)) bouton.focus();
  }, true);
}
