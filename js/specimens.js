/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Maquettes fictives. Aucun logo officiel ni armoiries. */

import { echapper, formaterMoment } from "./texte.js";

const SILHOUETTE = `<svg class="silhouette" viewBox="0 0 80 104" aria-hidden="true"><rect width="80" height="104" fill="#e7e1da"/><circle cx="40" cy="36" r="16" fill="#8d837a"/><path d="M14 104c3-24 14-36 26-36s23 12 26 36" fill="#8d837a"/></svg>`;

function bandeau() {
  return `<p class="specimen-bandeau">SPÉCIMEN — DONNÉES FICTIVES</p>`;
}

function ligne(libelle, valeur) {
  return `<p class="specimen-ligne"><span>${echapper(libelle)}</span><strong>${echapper(valeur)}</strong></p>`;
}

function carte(document, personne, extra) {
  return `<article class="specimen specimen-carte">
    ${bandeau()}
    <header class="specimen-entete">
      <p class="specimen-org">${echapper(document.organisme)}</p>
      <p class="specimen-type">${echapper(document.nom)}</p>
    </header>
    <div class="specimen-carte-corps">
      ${SILHOUETTE}
      <div>
        <p class="specimen-nom">${echapper(personne.prenom)} ${echapper(personne.nom)}</p>
        ${extra}
        <p class="specimen-note">${echapper(document.conservation || "")}</p>
      </div>
    </div>
  </article>`;
}

function lettre(document, personne, paragraphes) {
  return `<article class="specimen specimen-lettre">
    ${bandeau()}
    <header class="specimen-entete">
      <p class="specimen-org">${echapper(document.organisme)}</p>
      ${document.service ? `<p class="specimen-service">${echapper(document.service)}</p>` : ""}
      <p class="specimen-type">${echapper(document.nom)}</p>
    </header>
    <p class="specimen-date">${echapper(formaterMoment(document.date))}</p>
    <p>À l’attention de ${echapper(personne.prenom)} ${echapper(personne.nom)}<br>${echapper(personne.code)}, aux soins d’Unira</p>
    ${paragraphes.map((texte) => `<p>${echapper(texte)}</p>`).join("")}
    <p class="specimen-note">Ce document est une maquette. Il ne prouve rien et ne remplace aucun original.</p>
  </article>`;
}

export function renduAttestation(personne, aujourdhui) {
  return `<article class="specimen specimen-lettre">
    ${bandeau()}
    <header class="specimen-entete">
      <p class="specimen-org">Unira</p>
      <p class="specimen-type">Attestation de domiciliation</p>
    </header>
    <p class="specimen-date">${echapper(formaterMoment(aujourdhui))}</p>
    <p>${echapper(personne.prenom)} ${echapper(personne.nom)} reçoit son courrier à l’adresse suivante.</p>
    ${ligne("Code", personne.code)}
    <p><span>Adresse</span><br><strong>${echapper(personne.adresse)}</strong></p>
    <p>Cette adresse de correspondance a l’apparence d’une adresse civique. Elle ne révèle pas le lieu de vie.</p>
    <p>Maquette destinée à une demande auprès de la Régie de l’assurance maladie, de la Société de l’assurance automobile, de l’aide sociale ou d’une institution financière.</p>
    <p class="specimen-note">Ce document est une maquette. Il ne prouve rien et ne remplace aucun original.</p>
  </article>`;
}

export function renduSpecimen(document, personne) {
  const expiration = document.expiration ? formaterMoment(document.expiration) : "";
  switch (document.specimen) {
    case "ramq":
      return carte(document, personne, `
        ${ligne("Numéro", document.numeroFictif)}
        ${ligne("Sexe", "M")}
        ${ligne("Expiration", expiration)}`);
    case "saaq":
      return carte(document, personne, `
        ${ligne("Numéro", document.numeroFictif)}
        ${ligne("Catégorie", document.detail || "5")}
        ${ligne("Expiration", expiration)}`);
    case "naissance":
      return lettre(document, personne, [
        `Numéro d’inscription fictif : ${document.numeroFictif}.`,
        `Personne désignée : ${personne.prenom} ${personne.nom}. Sexe : M. Lieu déclaré : Cap-aux-Bouleaux.`,
        "Les noms des parents ne figurent pas sur cette maquette.",
      ]);
    case "federal":
      return lettre(document, personne, [
        `Référence fictive : ${document.numeroFictif}.`,
        "Cette lettre confirme seulement qu’un dossier fictif existe. Le numéro affiché est 000-000-000.",
        "Unira ne transmet pas ce document à un autre organisme.",
      ]);
    case "revenu":
      return lettre(document, personne, [
        `Référence fictive : ${document.numeroFictif}. Année d’imposition : 2025.`,
        "Sommaire : avis reçu, à classer avec la déclaration. Aucun montant n’est encaissé par Unira.",
        document.detail || "La lettre reste dans le dépôt de la personne.",
      ]);
    case "convocation":
      return lettre(document, personne, [
        `Rendez-vous le ${formaterMoment(document.dateRdv, document.heureRdv)}.`,
        document.detail || "Apporter cette convocation et une pièce d’identité.",
        `Lieu : ${document.lieu || "Clinique du Quai, local 12, Québec"}.`,
      ]);
    case "logement":
      return lettre(document, personne, [
        `Dossier fictif : ${document.numeroFictif}.`,
        document.detail || "La demande de logement est reçue. Aucune offre n’est confirmée.",
        "Cette lettre ne donne pas d’adresse de logement.",
      ]);
    default:
      return lettre(document, personne, [
        document.texte || "Fichier déposé dans ce navigateur. Rien n’a été envoyé.",
      ]);
  }
}
