/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Formulaires de consentement : dépôt d’un document déjà signé,
   envoi d’un formulaire à signer, écran de signature. */

import { htmlAccesCouverts, htmlCases, htmlEquipeOrganisme } from "./choix.js";
import { texteConsentement } from "./pdf-consentement.js";
import { echapper, formaterDateLongue } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

export const MODES_CONSENTEMENT = [
  ["personne", "En personne, maintenant", "La personne lit et signe sur cet écran, au doigt ou à la souris."],
  ["en-ligne", "En ligne, dans son espace", "Le formulaire prérempli l’attend dans son espace. Elle le lit, puis signe ou refuse."],
  ["document", "Document déjà signé", "Vous déposez le PDF ou la photo du formulaire papier."],
  ["deja", "Déjà donné de vive voix", "Vous notez où et quand la personne a consenti."],
];

export const BOUTONS_CONSENTEMENT = {
  personne: "Passer à la signature",
  "en-ligne": "Envoyer le formulaire à signer",
  document: "Déposer le document",
  deja: "Enregistrer le consentement",
};

/** Menu Durée : composant Material Web. Les valeurs sont des nombres de jours, un an au plus. */
export function htmlSelectDuree({ id = "consentement-duree", durees, defaut }) {
  const options = durees.map(([valeur, libelle]) => (
    `<md-select-option value="${echapper(valeur)}"${valeur === defaut ? " selected" : ""}><div slot="headline">${echapper(libelle)}</div></md-select-option>`
  )).join("");
  return `<md-outlined-select id="${echapper(id)}" name="duree" label="Durée" class="select-duree" value="${echapper(defaut)}" data-select-duree>${options}</md-outlined-select>`;
}

export function htmlRecueilConsentement({ personneId, date, heure = "", durees, dureeDefaut = "90", motifs, organisme = "", icone = null, reglages = null, renouvelle = null }) {
  // Un renouvellement exige une nouvelle signature : pas de « déjà donné de vive voix ».
  const permis = MODES_CONSENTEMENT.filter(([id]) => !(renouvelle && id === "deja"));
  const modes = permis.map(([id, libelle, aide], indice) => `<label class="ligne-choix mode-consentement" for="mode-${id}">
          <input type="radio" name="mode" id="mode-${id}" value="${id}"${indice === 0 ? " checked" : ""} data-mode-consentement>
          <span><strong>${echapper(libelle)}</strong><br><span class="meta">${echapper(aide)}</span></span>
        </label>`).join("");
  return `<div class="recueil-consentement" id="recueil-consentement">
    <form class="recueil-carte" id="form-consentement" data-action="consentement" novalidate ${SANS_GESTIONNAIRE}>
      <h2 id="recueil-titre">Demander un consentement</h2>
      <input type="hidden" name="personne" value="${echapper(personneId)}">
      ${renouvelle ? `<input type="hidden" name="renouvelle" value="${echapper(renouvelle.accesId)}">` : ""}
      ${htmlAccesCouverts({ nom: "acces", legende: "Modules", icone, reglages })}
      ${organisme ? htmlEquipeOrganisme({ organisme }) : ""}
      <div class="field field-duree">
        ${htmlSelectDuree({ durees, defaut: dureeDefaut })}
      </div>
      ${htmlCases({ nom: "motif", legende: "Motif", options: motifs })}
      <fieldset class="choix-groupe modes-consentement">
        <legend>Comment la personne consent</legend>
        ${modes}
      </fieldset>
      <div class="champs-consentement" data-mode-panneau="document" hidden>
        <div class="field">
          <label for="depot-nom">Nom du document</label>
          <input id="depot-nom" name="nom" maxlength="120" ${SANS_GESTIONNAIRE}>
        </div>
        <div class="field">
          <span id="etiquette-fichier-consentement">Fichier PDF ou image</span>
          <div class="choix-fichier">
            <label class="btn choix-fichier-bouton">Choisir un fichier
              <input id="fichier-consentement" name="fichier" type="file" class="choix-fichier-input" accept="application/pdf,image/*" aria-labelledby="etiquette-fichier-consentement">
            </label>
            <span data-nom-fichier>Aucun fichier choisi</span>
          </div>
          <p class="meta">Gardé dans ce navigateur. Rien n’est envoyé ailleurs.</p>
        </div>
        <div id="apercu-depot" class="apercu-depot" hidden></div>
      </div>
      <div class="champs-consentement" data-mode-panneau="document deja" hidden>
        <div class="champs-moment">
          <div class="field">
            <label for="consentement-date">Date</label>
            <input id="consentement-date" name="date" type="text" inputmode="numeric" maxlength="10" value="${echapper(date)}" placeholder="aaaa-mm-jj" ${SANS_GESTIONNAIRE}>
          </div>
          <div class="field">
            <label for="consentement-heure">Heure</label>
            <input id="consentement-heure" name="heure" type="text" inputmode="numeric" maxlength="5" value="${echapper(heure)}" placeholder="hh:mm" ${SANS_GESTIONNAIRE}>
          </div>
        </div>
        <div class="field">
          <label for="consentement-lieu">Lieu</label>
          <input id="consentement-lieu" name="lieu" maxlength="160" placeholder="Comptoir, salle, adresse" ${SANS_GESTIONNAIRE}>
        </div>
        <div class="field">
          <label for="consentement-note"><span class="intitule">Note <span class="aide">Facultatif</span></span></label>
          <input id="consentement-note" name="note" maxlength="400" ${SANS_GESTIONNAIRE}>
        </div>
      </div>
      <span class="field-error" id="erreur-consentement-unifie" hidden></span>
      <div class="actions"><button class="btn primary" type="submit" id="consentement-envoyer">${BOUTONS_CONSENTEMENT.personne}</button></div>
    </form>
  </div>`;
}

export function basculerModeConsentement(form, mode) {
  if (!form) return;
  for (const panneau of form.querySelectorAll("[data-mode-panneau]")) {
    panneau.hidden = !panneau.getAttribute("data-mode-panneau").split(" ").includes(mode);
  }
  const bouton = form.querySelector("#consentement-envoyer");
  if (bouton) bouton.textContent = BOUTONS_CONSENTEMENT[mode] || BOUTONS_CONSENTEMENT.personne;
}

function paragraphes(texte) {
  return String(texte)
    .split(/\n{2,}/)
    .map((bloc) => bloc.trim())
    .filter(Boolean)
    .map((bloc) => `<p>${echapper(bloc).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function htmlEcranSignature({ acces, personneNom, personneId = "", surPlace = false, titreDansEntete = false, renouvellement = false }) {
  const texte = texteConsentement({
    personne: personneNom,
    organisme: acces.organisme,
    intervenant: acces.contact,
    acces: acces.portee,
    complet: Boolean(acces.complet),
    precision: acces.precision || "",
    duree: acces.duree,
    motif: acces.motifDemande,
    equipe: acces.parEquipe === true,
  });
  return `<article class="panel ecran-signature" id="ecran-signature" aria-label="Lire et signer">
    ${surPlace
      ? `<p class="notice">Signature en personne. Remettez l’écran à ${echapper(personneNom)} : elle lit, puis signe elle-même.</p>`
      : `<p class="fil"><a href="#/membre/acces">Retour aux accès</a></p>`}
    <h2 id="ecran-signature-titre"${titreDansEntete ? ' class="titre-deja-en-tete"' : ""}>Lire et signer</h2>
    <div class="texte-consentement">${paragraphes(texte)}</div>
    <form id="form-signature" data-action="signer-consentement" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="acces" value="${echapper(acces.id)}">
      ${surPlace ? `<input type="hidden" name="personne" value="${echapper(personneId)}"><input type="hidden" name="sur-place" value="1">` : ""}
      <fieldset class="signature-bloc">
        <legend id="etiquette-canevas">Signature au doigt ou à la souris</legend>
        <div class="canevas-cadre">
          <canvas id="canevas-signature" class="canevas-signature" aria-labelledby="etiquette-canevas"></canvas>
        </div>
        <div class="actions"><button type="button" class="btn" id="effacer-signature">Effacer</button></div>
      </fieldset>
      <fieldset class="signature-clavier">
        <legend>Ou signer au clavier</legend>
        <p class="meta">Si le tracé ne vous convient pas, écrivez votre nom et confirmez-le. C’est une signature explicite.</p>
        <div class="field">
          <label for="signature-nom">Votre nom, en toutes lettres</label>
          <input id="signature-nom" name="nom" maxlength="80" ${SANS_GESTIONNAIRE}>
        </div>
        <label class="ligne-choix" for="signature-confirme">
          <input type="checkbox" id="signature-confirme" name="confirme">
          <span>Je confirme que ce nom est ma signature</span>
        </label>
      </fieldset>
      <p class="meta" id="signature-aide">Tracez votre signature, ou confirmez votre nom, pour continuer.</p>
      <span class="field-error" id="erreur-signature" hidden></span>
      <div class="actions"><button class="btn primary" type="submit" id="signer-accorder" disabled>${renouvellement ? "Signer et renouveler l’accès" : "Signer et accorder l’accès"}</button>${surPlace ? `<button type="button" class="btn" data-annuler-sur-place="${echapper(acces.id)}" data-personne="${echapper(personneId)}">Annuler, la personne ne signe pas</button>` : ""}</div>
    </form>
  </article>`;
}

export function htmlPieceSignee(acces, document, personneId) {
  if (!document) return "";
  const empreinte = acces.empreinte || document.empreinte || "";
  const moment = acces.consentement?.date
    ? formaterDateLongue(acces.consentement.date, acces.consentement.heure)
    : "";
  const horodatage = moment ? `<p>Horodaté le ${echapper(moment)}.</p>` : "";
  const empreinteHtml = empreinte
    ? `<p class="empreinte-ligne"><span class="meta">Empreinte SHA-256</span><span class="empreinte">${echapper(empreinte)}</span></p>`
    : "";
  const image = document.image
    ? `<img class="apercu-consentement" alt="Aperçu du document déposé" src="${document.image}">`
    : "";
  const attribut = String(document.mime || "").startsWith("image/") ? "data-image-document" : "data-pdf-document";
  return `<div class="piece-consentement">
    <p><strong>${echapper(document.nom)}</strong></p>
    ${horodatage}
    ${empreinteHtml}
    ${image}
    <div class="actions">
      <button type="button" class="btn" ${attribut}="${echapper(document.id)}" data-personne="${echapper(personneId)}" data-pdf-titre="${echapper(document.nom)}">Ouvrir</button>
      <button type="button" class="btn" data-telecharger-document="${echapper(document.id)}" data-personne="${echapper(personneId)}">Télécharger</button>
    </div>
  </div>`;
}
