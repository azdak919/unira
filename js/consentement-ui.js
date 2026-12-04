/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Formulaires de consentement : dépôt d’un document déjà signé,
   envoi d’un formulaire à signer, écran de signature. */

import { htmlAccesCouverts, htmlCases } from "./choix.js";
import { texteConsentement } from "./pdf-consentement.js";
import { echapper, formaterDateLongue } from "./texte.js";

function casesAcces(nom) {
  return htmlAccesCouverts({ nom, legende: "Accès couverts par ce consentement" });
}

export function htmlRecueilConsentement({ personneId, date, durees, motifs }) {
  const dureeOptions = durees.map(([id, libelle]) => (
    `<option value="${echapper(id)}"${id === "retrait" ? " selected" : ""}>${echapper(libelle)}</option>`
  )).join("");
  return `<div class="recueil-consentement" id="recueil-consentement">
    <h2 id="recueil-titre">Recueillir un consentement</h2>
    <p class="meta">Deux façons, en plus de la demande d’accès et d’un consentement déjà donné. La personne peut tout retirer en tout temps.</p>
    <div class="recueil-grille">
      <form class="recueil-carte" id="form-depot-consentement" data-action="depot-consentement" novalidate>
        <h3>Déposer un document de consentement signé</h3>
        <p class="meta">PDF ou photo, gardés dans ce navigateur. Rien n’est envoyé ailleurs.</p>
        <input type="hidden" name="personne" value="${echapper(personneId)}">
        <div class="field">
          <label for="depot-nom">Nom du document</label>
          <input id="depot-nom" name="nom" maxlength="120" autocomplete="off">
        </div>
        <div class="field">
          <span id="etiquette-fichier-consentement">Fichier PDF ou image</span>
          <div class="choix-fichier">
            <label class="btn choix-fichier-bouton">Choisir un fichier
              <input id="fichier-consentement" name="fichier" type="file" class="choix-fichier-input" accept="application/pdf,image/*" aria-labelledby="etiquette-fichier-consentement">
            </label>
            <span data-nom-fichier>Aucun fichier choisi</span>
          </div>
        </div>
        <div id="apercu-depot" class="apercu-depot" hidden></div>
        ${casesAcces("depot-acces")}
        <div class="field">
          <label for="depot-duree">Durée</label>
          <select id="depot-duree" name="duree">${dureeOptions}</select>
        </div>
        <div class="champs-moment">
          <div class="field">
            <label for="depot-date">Date</label>
            <input id="depot-date" name="date" type="text" inputmode="numeric" maxlength="10" value="${echapper(date)}" placeholder="aaaa-mm-jj" autocomplete="off">
          </div>
          <div class="field">
            <label for="depot-lieu">Lieu</label>
            <input id="depot-lieu" name="lieu" maxlength="160" autocomplete="off" placeholder="Comptoir, salle, adresse">
          </div>
        </div>
        <div class="field">
          <label for="depot-note">Note <span class="meta">(facultatif)</span></label>
          <input id="depot-note" name="note" maxlength="400" autocomplete="off">
        </div>
        <span class="field-error" id="erreur-depot-consentement" hidden></span>
        <div class="actions"><button class="btn primary" type="submit">Déposer le document</button></div>
      </form>
      <form class="recueil-carte" id="form-envoi-consentement" data-action="envoi-consentement" novalidate>
        <h3>Envoyer un formulaire de consentement à signer</h3>
        <p class="meta">Le formulaire prérempli apparaît dans l’espace de la personne. Elle le lit, puis elle signe.</p>
        <input type="hidden" name="personne" value="${echapper(personneId)}">
        ${casesAcces("envoi-acces")}
        <div class="field">
          <label for="envoi-duree">Durée</label>
          <select id="envoi-duree" name="duree">${dureeOptions}</select>
        </div>
        ${htmlCases({ nom: "envoi-motif", legende: "Motif", options: motifs })}
        <span class="field-error" id="erreur-envoi-consentement" hidden></span>
        <div class="actions"><button class="btn primary" type="submit">Envoyer le formulaire à signer</button></div>
      </form>
    </div>
  </div>`;
}

function paragraphes(texte) {
  return String(texte)
    .split(/\n{2,}/)
    .map((bloc) => bloc.trim())
    .filter(Boolean)
    .map((bloc) => `<p>${echapper(bloc).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function htmlEcranSignature({ acces, personneNom }) {
  const texte = texteConsentement({
    personne: personneNom,
    organisme: acces.organisme,
    intervenant: acces.contact,
    acces: acces.portee,
    complet: Boolean(acces.complet),
    precision: acces.precision || "",
    duree: acces.duree,
    motif: acces.motifDemande,
  });
  return `<article class="panel ecran-signature" id="ecran-signature">
    <p class="fil"><a href="#/membre/acces">Retour aux accès</a></p>
    <h2>Lire et signer</h2>
    <div class="texte-consentement">${paragraphes(texte)}</div>
    <form id="form-signature" data-action="signer-consentement" novalidate>
      <input type="hidden" name="acces" value="${echapper(acces.id)}">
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
          <input id="signature-nom" name="nom" maxlength="80" autocomplete="name">
        </div>
        <label class="ligne-choix" for="signature-confirme">
          <input type="checkbox" id="signature-confirme" name="confirme">
          <span>Je confirme que ce nom est ma signature</span>
        </label>
      </fieldset>
      <p class="meta" id="signature-aide">Tracez votre signature, ou confirmez votre nom, pour continuer.</p>
      <span class="field-error" id="erreur-signature" hidden></span>
      <div class="actions"><button class="btn primary" type="submit" id="signer-accorder" disabled>Signer et accorder l’accès</button></div>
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
