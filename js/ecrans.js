/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fragments d’interface : courriel, messagerie, partage. */

import { echapper, extrait, formaterAdresse, formaterDateCourte, formaterDateLongue, formaterHeure, formaterMoment, htmlEtiquetteConfiance, typographierHtml } from "./texte.js";
import { htmlTranscription } from "./boite-vocale.js";
import { GENRE_VOCAL, apercuTexto, libelleMessageVocal } from "./vocal-textos.js";
import { CHOIX, htmlCases } from "./choix.js";
import { htmlCarteDemandeElement } from "./acces-ui.js";
import { LONGUEUR_NOM_DOSSIER, MAX_DOSSIERS_PERSO } from "./store.js";
import {
  chargeUtileJeton,
  courrielNonLu,
  demandesEnAttente,
  dernierMessage,
  estPartageEquipe,
  estDossierPerso,
  filCourriel,
  filtrerCourriels,
  idDossierPerso,
  PREFIXE_DOSSIER_PERSO,
  libelleTiers,
  messagesNonLus,
  svgQr,
  texteDecompte,
  titreElement,
} from "./boite.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { htmlChampsLieu } from "./lieu.js";
import { htmlChampDate, htmlChampFin, htmlChampHeure } from "./champ-date.js";
import { decalerJours } from "./agenda-vues.js";
import { MODES_RENCONTRE, modeRencontre } from "./lieu-texte.js";

// Icônes de la messagerie (petit écran), au même trait que le reste d’Unira.
const ICONES_MSG = {
  crayon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="m14.5 6.5 3 3"/>',
  envoyer: '<path d="M4 4.5 20.5 12 4 19.5l2.5-7.5z"/><path d="M6.5 12H13"/>',
  utilisateur: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
};
function iconeMsg(nom, attrs = "") {
  return `<svg${attrs} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES_MSG[nom]}</svg>`;
}

const TROMBONE = `<svg class="icone-piece" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8 13 6.2-6.2a2.8 2.8 0 0 1 4 4L9.2 19.8a4 4 0 0 1-5.6-5.6L12 5.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

export function htmlBadgesPartage(personne, element) {
  const equipe = estPartageEquipe(personne, element);
  const tiers = Boolean(element?.partageTiers);
  const badges = [];
  if (equipe) badges.push(`<span class="pill pill-repondue">Partagé avec l’équipe d’accompagnement</span>`);
  if (tiers) badges.push(`<span class="pill pill-recue">Tiers autorisé · ${echapper(libelleTiers(element.tiersType))}</span>`);
  if (!equipe && !tiers) badges.push(`<span class="pill pill-cours">Privé</span>`);
  return badges.join("");
}

// Une seule case sur la pièce : l’équipe. La personne de confiance se règle dans Accès.
export function htmlControlesPartage(personne, element, type) {
  if (!element) return "";
  const equipe = estPartageEquipe(personne, element);
  const tiers = element.partageTiers
    ? `<p class="meta">Aussi visible par une personne de confiance. Ça se change dans <a href="#/membre/acces">Accès</a>.</p>`
    : "";
  return `<div class="partage-controles"><label class="ligne-choix"><input type="checkbox" data-partage-cible="equipe" data-element-type="${echapper(type)}" data-element-id="${echapper(element.id)}"${equipe ? " checked" : ""}> Visible par ton équipe</label>${tiers}</div>`;
}

export function htmlDemandes(personne, type, icone) {
  const demandes = demandesEnAttente(personne, type || "");
  if (!demandes.length) return "";
  // La carte nomme la pièce ou le rendez-vous demandé : on ne répond pas à l’aveugle.
  const element = (demande) => demande.elementType === "rendez-vous"
    ? (personne.rendezvous || []).find((rdv) => rdv.id === demande.elementId)?.titre
    : (personne.documents || []).find((document) => document.id === demande.elementId)?.nom;
  const cartes = demandes.map((demande) => htmlCarteDemandeElement(demande, { icone, element: element(demande) || "" })).join("");
  return `<div class="pile demandes-acces">${cartes}</div>`;
}

export function htmlNotifications(liste, nomDe) {
  if (!liste.length) return "";
  const lignes = liste.map((notification) => `<li><span>Partage · ${echapper(nomDe(notification.personneId))} · ${echapper(notification.titre)}</span><button type="button" class="btn" data-notification-vue="${echapper(notification.id)}">Vu</button></li>`).join("");
  return `<ul class="notifications-partage">${lignes}</ul>`;
}

function ligneCourriel(courriel, actif) {
  const nonLu = courrielNonLu(courriel);
  const qui = courriel.dossier === "envoyes" ? courriel.destinataire : courriel.auteurNom;
  const piece = courriel.pieces?.length ? TROMBONE : "";
  const drapeau = courriel.suivi?.date ? `<span class="courriel-drapeau" title="${echapper(texteSuivi(courriel))}">${symbole("drapeauPlein")}<span class="sr-only">${echapper(texteSuivi(courriel))}</span></span>` : "";
  const point = nonLu ? `<span class="point-non-lu" aria-hidden="true"></span>` : "";
  // Glisser un courriel sur un dossier le range (à la souris ; « Déplacer vers » reste pour le clavier).
  const glisser = courriel.corbeille ? "" : ` draggable="true" data-courriel-glisser="${echapper(courriel.id)}"`;
  return `<li><a class="courriel-ligne${nonLu ? " non-lu" : ""}${actif ? " active" : ""}" href="#/membre/messages/courriel/${echapper(courriel.id)}"${actif ? ` aria-current="page"` : ""}${glisser}><span class="courriel-entete">${point}<span class="courriel-qui">${echapper(qui)}</span><span class="courriel-quand">${drapeau}${piece}${echapper(formaterDateCourte(courriel.date))}</span></span><span class="courriel-objet">${echapper(courriel.objet)}</span><span class="courriel-apercu">${echapper(extrait(courriel.apercu || courriel.texte, 120))}</span>${nonLu ? `<span class="sr-only">Non lu</span>` : ""}</a></li>`;
}

function piecesJointes(pieces) {
  if (!pieces?.length) return "";
  const boutons = pieces.map((piece) => `<button type="button" class="btn" data-ouvrir-pdf="${echapper(piece.fichier)}" data-pdf-titre="${echapper(piece.nom)}">${TROMBONE}${echapper(piece.nom)}</button>`).join("");
  const libelle = pieces.length > 1 ? "Pièces jointes" : "Pièce jointe";
  return `<div class="pieces-jointes"><p class="meta">${libelle}</p>${boutons}</div>`;
}

function corpsCourriel(texte) {
  const blocs = String(texte ?? "").split(/\n{2,}/).map((bloc) => bloc.trim()).filter(Boolean);
  if (!blocs.length) return "";
  return `<div class="corps-courriel">${blocs.map((bloc) => `<p>${echapper(bloc).replace(/\n/g, "<br>")}</p>`).join("")}</div>`;
}

// Message automatisé d’Unira : un bouton mène à l’écran de renouvellement.
function lienCourriel(courriel) {
  const lien = courriel?.lien;
  if (!lien?.href || !/^#\//.test(lien.href)) return "";
  return `<p class="corps-courriel-action"><a class="btn primary" href="${echapper(lien.href)}">${echapper(lien.libelle || "Ouvrir")}</a></p>`;
}

function champCourriel(libelle, valeur) {
  return `<p><span class="champ-libelle">${libelle}</span> <span class="champ-valeur">${valeur}</span></p>`;
}

// Ce que le formulaire affiche : un brouillon repris, une réponse, un transfert ou un nouveau courriel.
/**
 * Signature par défaut : le séparateur d’usage « -- » (tiret, tiret, espace), puis le nom,
 * l’adresse Unira et le numéro. Le minimum, en texte brut, que les logiciels de courriel reconnaissent.
 */
// Le HTML retire le premier saut de ligne d’un <textarea> : on en ajoute un, pour que le corps garde
// ses lignes vides du début (le curseur attend au-dessus de la signature).
const SAUT_TEXTAREA = "\n";

export function signatureParDefaut(personne) {
  const nom = [personne?.prenom, personne?.nom].filter(Boolean).join(" ");
  return [nom, personne?.courriel, personne?.numero].filter(Boolean).join("\n");
}

/** La signature choisie (Signature du courriel), sinon celle par défaut ; vide = pas de signature. */
export function signatureCourriel(personne) {
  const corps = typeof personne?.signature === "string" ? personne.signature.trim() : signatureParDefaut(personne);
  return corps ? `-- \n${corps}` : "";
}

function fenetreSignature(personne) {
  const valeur = typeof personne?.signature === "string" ? personne.signature : signatureParDefaut(personne);
  return `<dialog class="fenetre-modale" id="signature-fenetre" aria-labelledby="signature-titre">
    <div class="fenetre-modale-entete"><button type="button" class="btn btn-icone" data-fermer-dialogue aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
    <form class="parcours-form" data-action="signature-courriel" novalidate ${SANS_GESTIONNAIRE}>
      <h2 id="signature-titre">Signature</h2>
      <p class="meta" id="signature-aide">Ajoutée sous tes courriels, après « -- ». Laisse vide pour ne pas signer.</p>
      <div class="field"><label class="sr-only" for="signature-texte">Signature</label><textarea id="signature-texte" name="signature" rows="4" maxlength="300" aria-describedby="signature-aide" ${SANS_GESTIONNAIRE}>${echapper(valeur)}</textarea></div>
      <div class="actions"><button type="button" class="btn btn-discret" data-signature-defaut>Revenir à la signature par défaut</button><button type="submit" class="btn primary">Enregistrer</button></div>
    </form>
  </dialog>`;
}

// Suivi d’un courriel : une date où y revenir (drapeau). La date va aussi dans l’agenda, comme échéance.
function fenetreSuivi(choisi, aujourdhui) {
  if (!choisi || choisi.corbeille) return "";
  const valeur = choisi.suivi?.date || decalerJours(aujourdhui || new Date().toISOString().slice(0, 10), 1);
  const retirer = choisi.suivi?.date ? `<button type="submit" class="btn btn-retrait" name="retirer" value="1">Retirer le suivi</button>` : "";
  return `<dialog class="fenetre-modale" id="suivi-fenetre" aria-labelledby="suivi-titre">
    <div class="fenetre-modale-entete"><button type="button" class="btn btn-icone" data-fermer-dialogue aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
    <form class="parcours-form" data-action="suivre-courriel" novalidate ${SANS_GESTIONNAIRE}>
      <h2 id="suivi-titre">Suivre ce courriel</h2>
      <p class="meta" id="suivi-aide">Un drapeau marque le courriel, et la date s’ajoute à ton agenda comme échéance.</p>
      <input type="hidden" name="courriel" value="${echapper(choisi.id)}">
      ${htmlChampDate({ id: "suivi-date", nom: "date", valeur, aujourdhui, min: aujourdhui, libelle: "Y revenir le" })}
      <p class="field-error" id="suivi-erreur" hidden></p>
      <div class="actions">${retirer}<button type="submit" class="btn primary">Enregistrer</button></div>
    </form>
  </dialog>`;
}

function texteSuivi(courriel) {
  return courriel?.suivi?.date ? `À suivre le ${formaterMoment(courriel.suivi.date)}` : "";
}

function avecSignature(texte, personne) {
  const signature = signatureCourriel(personne);
  return signature ? `${texte}\n\n${signature}` : texte;
}

/** Un corps qui ne contient que la signature (ou rien) est vide : rien à envoyer. */
export function corpsSansSignature(texte, personne) {
  const brut = String(texte || "");
  const signature = signatureCourriel(personne);
  const sans = signature && brut.includes(signature) ? brut.replace(signature, "") : brut;
  return sans.trim();
}

export function valeursComposition(personne, composition, courriel) {
  const brouillon = composition?.brouillonId
    ? (personne.brouillons || []).find((item) => item.id === composition.brouillonId) || null
    : null;
  if (brouillon) {
    return {
      mode: brouillon.mode || "nouveau",
      source: brouillon.source || "",
      destinataire: brouillon.destinataire || "",
      objet: brouillon.objet || "",
      texte: brouillon.texte || "",
      fil: brouillon.fil || "",
      enReponseA: brouillon.enReponseA || "",
      brouillonId: brouillon.id,
      enregistre: brouillon.heure ? formaterHeure(brouillon.heure) : "",
    };
  }
  const mode = composition?.mode || "nouveau";
  if (mode === "reponse" && courriel) {
    return {
      mode,
      source: courriel.id,
      destinataire: courriel.dossier === "envoyes" ? courriel.destinataire : courriel.expediteur,
      objet: /^re\s*:/i.test(courriel.objet || "") ? courriel.objet : `Re : ${courriel.objet || ""}`,
      texte: avecSignature("", personne),
      fil: courriel.fil || courriel.id,
      enReponseA: courriel.id,
      brouillonId: "",
      enregistre: "",
    };
  }
  if (mode === "transfert" && courriel) {
    const entete = [
      "",
      "",
      "---------- Message transféré ----------",
      `De : ${courriel.auteurNom} <${courriel.expediteur}>`,
      `Date : ${formaterDateLongue(courriel.date, courriel.heure)}`,
      `Objet : ${courriel.objet}`,
      `À : ${courriel.destinataire}`,
      "",
    ].join("\n");
    return {
      mode,
      source: courriel.id,
      destinataire: "",
      objet: `Tr : ${courriel.objet || ""}`,
      texte: `${avecSignature("", personne)}${entete}${courriel.texte || ""}`.slice(0, 2000),
      fil: "",
      enReponseA: "",
      brouillonId: "",
      enregistre: "",
    };
  }
  return { mode: "nouveau", source: "", destinataire: "", objet: "", texte: avecSignature("", personne), fil: "", enReponseA: "", brouillonId: "", enregistre: "" };
}

function formulaireCourriel(personne, composition, courriel) {
  const valeurs = valeursComposition(personne, composition, courriel);
  const titres = { reponse: "Répondre", transfert: "Transférer", nouveau: "Nouveau courriel" };
  const source = valeurs.source ? (personne.courriels || []).find((item) => item.id === valeurs.source) : null;
  const origine = valeurs.mode === "reponse" && source
    ? `<details class="origine-courriel"><summary>Message d’origine</summary><p class="meta">${echapper(source.auteurNom)} · ${echapper(formaterDateLongue(source.date, source.heure))}</p>${corpsCourriel(source.texte)}</details>`
    : "";
  const etat = valeurs.enregistre ? `Brouillon enregistré à ${valeurs.enregistre}` : "Enregistré automatiquement en brouillon";
  const supprimer = valeurs.brouillonId
    ? `<button class="btn btn-retrait" type="button" data-supprimer-brouillon="${echapper(valeurs.brouillonId)}">Supprimer le brouillon</button>`
    : "";
  return `<form class="courriel-composer" id="courriel-composer" data-action="courriel" novalidate ${SANS_GESTIONNAIRE}>
    <div class="composer-barre"><h2>${titres[valeurs.mode] || "Nouveau courriel"}</h2><div class="actions">${supprimer}<button class="btn" type="button" data-fermer-courriel>Fermer</button><button class="btn primary" type="submit">Envoyer</button></div></div>
    <p class="meta brouillon-etat" id="brouillon-etat" role="status">${echapper(etat)}</p>
    <input type="hidden" name="fil" value="${echapper(valeurs.fil)}">
    <input type="hidden" name="enReponseA" value="${echapper(valeurs.enReponseA)}">
    <input type="hidden" name="brouillon" value="${echapper(valeurs.brouillonId)}">
    <input type="hidden" name="mode" value="${echapper(valeurs.mode)}">
    <input type="hidden" name="source" value="${echapper(valeurs.source)}">
    <div class="field field-ligne"><label for="destinataire">À</label><input id="destinataire" name="destinataire" type="text" inputmode="email" value="${echapper(valeurs.destinataire)}" placeholder="adresse@exemple" ${SANS_GESTIONNAIRE}></div>
    <div class="field field-ligne"><label for="objet">Objet</label><input id="objet" name="objet" value="${echapper(valeurs.objet)}" placeholder="Sujet du courriel" ${SANS_GESTIONNAIRE}></div>
    <div class="field field-corps"><label class="sr-only" for="texte-courriel">Message</label><textarea id="texte-courriel" name="texte" maxlength="2000" placeholder="Écris ton courriel" ${SANS_GESTIONNAIRE}>${SAUT_TEXTAREA}${echapper(valeurs.texte)}</textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
    ${origine}
  </form>`;
}

function compteDossier(personne, id) {
  const courriels = personne.courriels || [];
  if (id === "brouillons") return (personne.brouillons || []).length;
  return filtrerCourriels(courriels, id, "").length;
}

function ligneBrouillon(brouillon, actif) {
  const qui = brouillon.destinataire || "(sans destinataire)";
  const objet = brouillon.objet || "(sans objet)";
  return `<li><button type="button" class="courriel-ligne ligne-brouillon${actif ? " active" : ""}" data-ouvrir-brouillon="${echapper(brouillon.id)}"${actif ? ` aria-current="true"` : ""}><span class="courriel-entete"><span class="etiquette-brouillon">Brouillon</span><span class="courriel-qui">${echapper(qui)}</span><span class="courriel-quand">${echapper(formaterDateCourte(brouillon.date))}</span></span><span class="courriel-objet">${echapper(objet)}</span><span class="courriel-apercu">${echapper(extrait(brouillon.texte || "", 120))}</span></button></li>`;
}

function filtreBrouillons(brouillons, recherche) {
  const question = String(recherche || "").trim().toLocaleLowerCase("fr");
  return [...(brouillons || [])]
    .filter((item) => !question || [item.destinataire, item.objet, item.texte].join(" ").toLocaleLowerCase("fr").includes(question))
    .sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

function actionsLecture(choisi) {
  const suivre = choisi.corbeille ? "" : `<button type="button" class="btn btn-avec-icone${choisi.suivi?.date ? " suivi-actif" : ""}" data-ouvrir-dialogue="suivi-fenetre" aria-haspopup="dialog">${symbole(choisi.suivi?.date ? "drapeauPlein" : "drapeau")}${choisi.suivi?.date ? "Modifier le suivi" : "Suivre"}</button>`;
  const id = echapper(choisi.id);
  if (choisi.corbeille) {
    return `<button type="button" class="btn" data-restaurer-courriel="${id}">Restaurer</button>`;
  }
  const nonLu = choisi.dossier !== "envoyes"
    ? `<button type="button" class="btn" data-non-lu-courriel="${id}">Marquer non lu</button>`
    : "";
  return `<button type="button" class="btn primary" data-repondre-courriel="${id}">Répondre</button><button type="button" class="btn" data-transferer-courriel="${id}">Transférer</button>${suivre}${nonLu}<button type="button" class="btn btn-retrait" data-supprimer-courriel="${id}">Supprimer</button>`;
}

// « Déplacer vers » : un menu et un bouton (pas de changement au simple choix, WCAG 3.2.2).
function formulaireDeplacer(personne, choisi) {
  const dossiers = personne.dossiersCourriel || [];
  if (choisi.corbeille) return "";
  // Aucun dossier encore : le chemin pour en créer un reste visible, à toute largeur.
  if (!dossiers.length) return `<p class="deplacer-courriel"><button type="button" class="btn" data-ranger-nouveau-dossier="${echapper(choisi.id)}">Ranger dans un nouveau dossier</button></p>`;
  const origine = choisi.dossier === "envoyes" ? "Envoyés" : "Boîte de réception";
  const options = [`<option value=""${choisi.classement ? "" : " selected"}>${origine}</option>`]
    .concat(dossiers.map((dossier) => `<option value="${echapper(dossier.id)}"${choisi.classement === dossier.id ? " selected" : ""}>${echapper(dossier.nom)}</option>`))
    .join("");
  return `<form class="deplacer-courriel" data-action="deplacer-courriel" novalidate ${SANS_GESTIONNAIRE}><input type="hidden" name="courriel" value="${echapper(choisi.id)}"><label for="deplacer-cible">Déplacer vers</label><select id="deplacer-cible" name="cible" ${SANS_GESTIONNAIRE}>${options}</select><button class="btn" type="submit">Déplacer</button></form>`;
}

const MESSAGES_DOSSIER = {
  "nom-vide": "Donnez un nom au dossier.",
  "nom-reserve": "Ce nom est déjà celui d’un dossier d’Unira. Choisissez-en un autre.",
  "nom-doublon": "Un dossier porte déjà ce nom.",
  "trop-dossiers": "Vous avez atteint le maximum de dossiers.",
};

export function messageErreurDossier(erreur) {
  return MESSAGES_DOSSIER[erreur] || "Le dossier n’a pas pu être enregistré.";
}

function formulaireNomDossier({ action, titre, valeur = "", dossierId = "", bouton }) {
  return `<form class="dossier-form" data-action="${action}" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="dossier" value="${echapper(dossierId)}">
    <label for="nom-dossier">${titre}</label>
    <div class="dossier-form-ligne"><input id="nom-dossier" name="nom" maxlength="${LONGUEUR_NOM_DOSSIER}" value="${echapper(valeur)}" required ${SANS_GESTIONNAIRE}><button class="btn primary" type="submit">${bouton}</button><button class="btn" type="button" data-annuler-dossier>Annuler</button></div>
    <span class="field-error" id="erreur-dossier" hidden></span>
  </form>`;
}

function gestionDossier(personne, dossier, gestion) {
  if (gestion?.type === "nouveau") {
    return formulaireNomDossier({ action: "creer-dossier", titre: "Nom du nouveau dossier", bouton: "Créer" });
  }
  if (!estDossierPerso(dossier)) return "";
  const perso = (personne.dossiersCourriel || []).find((item) => item.id === idDossierPerso(dossier));
  if (!perso) return "";
  if (gestion?.type === "renommer") {
    return formulaireNomDossier({ action: "renommer-dossier", titre: "Nouveau nom du dossier", valeur: perso.nom, dossierId: perso.id, bouton: "Renommer" });
  }
  const id = echapper(perso.id);
  if (gestion?.type === "supprimer") {
    const n = (personne.courriels || []).filter((courriel) => courriel.classement === perso.id).length;
    const suite = n ? `${n === 1 ? "Le courriel qu’il contient retournera" : `Les ${n} courriels qu’il contient retourneront`} dans la boîte de réception ou dans Envoyés.` : "Il est vide.";
    return `<div class="dossier-gestion" role="group" aria-labelledby="dossier-supprimer-titre"><p id="dossier-supprimer-titre"><strong>Supprimer le dossier « ${echapper(perso.nom)} » ?</strong> ${suite} Aucun courriel n’est effacé.</p><div class="actions"><button type="button" class="btn btn-retrait" data-confirmer-supprimer-dossier="${id}">Supprimer le dossier</button><button type="button" class="btn" data-annuler-dossier>Annuler</button></div></div>`;
  }
  return `<div class="dossier-gestion"><p class="dossier-nom">${echapper(perso.nom)}</p><div class="actions"><button type="button" class="btn" data-renommer-dossier="${id}">Renommer</button><button type="button" class="btn btn-retrait" data-supprimer-dossier="${id}">Supprimer le dossier</button></div></div>`;
}

function texteQuota(etat) {
  const n = Number(etat.quota) || 0;
  if (n >= etat.plafondFerme) return `Envois aujourd’hui : ${n}. Limite du jour atteinte ; les envois reprennent demain.`;
  if (n >= etat.plafond) return `Envois aujourd’hui : ${n}. Au-delà de ${etat.plafond}, chaque envoi est confirmé.`;
  return `Envois aujourd’hui : ${n} sur ${etat.plafond}`;
}

export function htmlCourriel(personne, etat) {
  if (etat.mobile) return htmlCourrielMateriel(personne, etat);
  const dossier = etat.dossier || "reception";
  const courriels = personne.courriels || [];
  const choisi = courriels.find((courriel) => courriel.id === etat.id) || null;
  const lecture = Boolean(etat.composition || choisi);
  const dossiers = [
    ["reception", "Boîte de réception"],
    ["nonlus", "Non lus"],
    ["suivis", "À suivre"],
    ["brouillons", "Brouillons"],
    ["envoyes", "Envoyés"],
    ["corbeille", "Corbeille"],
  ];
  for (const perso of personne.dossiersCourriel || []) dossiers.push([`${PREFIXE_DOSSIER_PERSO}${perso.id}`, perso.nom, true]);
  const boutons = dossiers.map(([id, libelle, perso]) => `<button type="button" class="filtre-pilule${perso ? " pilule-perso" : ""}" data-dossier-courriel="${echapper(id)}" aria-pressed="${dossier === id ? "true" : "false"}"><span class="pilule-texte">${echapper(libelle)}</span> <span class="compte-dossier">${compteDossier(personne, id)}</span></button>`).join("");
  const plein = (personne.dossiersCourriel || []).length >= MAX_DOSSIERS_PERSO;
  const nouveauDossier = plein ? "" : `<button type="button" class="filtre-pilule pilule-ajout" data-nouveau-dossier aria-expanded="${etat.gestion?.type === "nouveau" ? "true" : "false"}"><span class="pilule-texte">+ Nouveau dossier</span></button>`;
  const lignes = dossier === "brouillons"
    ? filtreBrouillons(personne.brouillons, etat.recherche).map((item) => ligneBrouillon(item, item.id === etat.composition?.brouillonId)).join("")
    : filtrerCourriels(courriels, dossier, etat.recherche).map((courriel) => ligneCourriel(courriel, courriel.id === choisi?.id && !etat.composition)).join("");
  const vide = { brouillons: "Aucun brouillon.", corbeille: "La corbeille est vide.", envoyes: "Rien d’envoyé pour l’instant." }[dossier]
    || (estDossierPerso(dossier) ? "Ce dossier est vide." : "Rien de nouveau pour l’instant.");
  let panneau = `<p class="empty-state">Choisis un courriel.</p>`;
  if (etat.composition) panneau = formulaireCourriel(personne, etat.composition, choisi);
  else if (etat.id && !choisi) panneau = `<p class="notice">Ce courriel n’est pas dans la démo.</p>`;
  else if (choisi) {
    const fil = filCourriel(courriels, choisi).filter((courriel) => courriel.id === choisi.id || !courriel.corbeille).map((courriel) => {
      const titre = courriel.id === choisi.id ? "h2" : "h3";
      const de = `<strong>${echapper(courriel.auteurNom)}</strong> ${formaterAdresse(courriel.expediteur)}`;
      const quand = formaterDateLongue(courriel.date, courriel.heure) || formaterMoment(courriel.date, courriel.heure);
      return `<article class="courriel-message" id="courriel-${echapper(courriel.id)}"><header class="entete-courriel"><${titre}><span class="champ-libelle">Objet</span> <span class="champ-valeur">${echapper(courriel.objet)}</span></${titre}>${champCourriel("De", de)}${champCourriel("À", formaterAdresse(courriel.destinataire))}${champCourriel("Date", `<time datetime="${echapper(courriel.date)}T${echapper(courriel.heure)}">${echapper(quand)}</time>`)}${courriel.envoiAutomatique ? `<p class="meta envoi-automatique">Envoyé automatiquement en ton nom (confirmation de rendez-vous).</p>` : ""}</header>${corpsCourriel(courriel.texte)}${lienCourriel(courriel)}${piecesJointes(courriel.pieces)}</article>`;
    }).join("");
    const avisCorbeille = choisi.corbeille ? `<p class="notice">Ce courriel est dans la corbeille.</p>` : "";
    const avisSuivi = !choisi.corbeille && choisi.suivi?.date ? `<p class="meta courriel-suivi">${symbole("drapeauPlein")}${echapper(texteSuivi(choisi))}</p>` : "";
    panneau = `<div class="courriel-fil"><div class="courriel-retour"><a href="#/membre/messages/courriel">Retour aux courriels</a><div class="actions courriel-actions">${actionsLecture(choisi)}</div>${formulaireDeplacer(personne, choisi)}</div>${avisCorbeille}${avisSuivi}${fil}</div>${fenetreSuivi(choisi, etat.aujourdhui)}`;
  }
  // Demi-écran et tablette : les dossiers passent dans un tiroir (☰ dans la recherche), comme au téléphone.
  // Grand écran (≥ 75 rem) : la même barre reste une colonne à gauche. Un seul code, un popover natif.
  const nomDossier = dossiers.find(([id]) => id === dossier)?.[1] || "Boîte de réception";
  return `<div class="courriel-app${lecture ? " est-lecture" : ""}">
    <div class="courriel-barre" id="courriel-dossiers" popover${etat.gestion ? " data-garder-ouvert" : ""}><button type="button" class="btn primary" data-nouveau-courriel>Nouveau courriel</button><div class="courriel-filtres" role="group" aria-label="Dossiers">${boutons}${nouveauDossier}</div><p class="meta courriel-quota">${texteQuota(etat)}</p><button type="button" class="btn btn-discret courriel-signature" data-ouvrir-dialogue="signature-fenetre" aria-haspopup="dialog">Signature</button>${gestionDossier(personne, dossier, etat.gestion)}</div>${fenetreSignature(personne)}
    <div class="courriel-corps">
      <div class="courriel-liste"><div class="courriel-recherche"><button type="button" class="courriel-menu" popovertarget="courriel-dossiers" aria-label="Ouvrir les dossiers" title="Dossiers">${symbole("menu")}</button><label class="sr-only" for="recherche-courriel">Rechercher un courriel</label><input id="recherche-courriel" type="search" value="${echapper(etat.recherche || "")}" placeholder="Rechercher" ${SANS_GESTIONNAIRE}><button type="button" class="courriel-ecrire" data-nouveau-courriel aria-label="Écrire un courriel" title="Écrire un courriel">${symbole("crayon")}</button></div><p class="courriel-dossier-titre">${echapper(nomDossier)}</p><ul aria-label="Courriels">${lignes || `<li><p class="empty-state">${vide}</p></li>`}</ul></div>
      <div class="courriel-lecture">${panneau}</div>
    </div>
  </div>`;
}

/* ---------- Courriel, petit écran (composants Material Web) ----------
   Liste à plat avec barre de recherche et tiroir des dossiers, lecture avec actions en icônes,
   rédaction en plein écran. Icônes : Material Symbols (Outlined, graisse 400, Apache-2.0). */
const SYMBOLES_COURRIEL = {
  menu: "M120-240v-60h720v60H120Zm0-210v-60h720v60H120Zm0-210v-60h720v60H120Z",
  recherche: "M796-121 533-384q-30 26-70 40.5T378-329q-108 0-183-75t-75-181q0-106 75-181t182-75q106 0 180.5 75T632-585q0 43-14 83t-42 75l264 262-44 44ZM377-389q81 0 138-57.5T572-585q0-81-57-138.5T377-781q-82 0-139.5 57.5T180-585q0 81 57.5 138.5T377-389Z",
  crayon: "M180-180h44l472-471-44-44-472 471v44Zm-60 60v-128l575-574q8-8 19-12.5t23-4.5q11 0 22 4.5t20 12.5l44 44q9 9 13 20t4 22q0 11-4.5 22.5T823-694L248-120H120Zm659-617-41-41 41 41Zm-105 64-22-22 44 44-22-22Z",
  corbeille: "M261-120q-24.75 0-42.37-17.63Q201-155.25 201-180v-570h-41v-60h188v-30h264v30h188v60h-41v570q0 24-18 42t-42 18H261Zm438-630H261v570h438v-570ZM367-266h60v-399h-60v399Zm166 0h60v-399h-60v399ZM261-750v570-570Z",
  nonLu: "M140-160q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h434q-3 15-4 30t1 30H145l335 218 151-98q10 9 21 16.67 11 7.68 23 13.33L480-462 140-685v465h680v-360q16.79-4.78 31.4-13.39Q866-602 880-613v393q0 24-18 42t-42 18H140Zm0-580v520-520Zm542 57.88q-32-32.12-32-78T682.12-838q32.12-32 78-32T838-837.88q32 32.12 32 78T837.88-682q-32.12 32-78 32T682-682.12Z",
  deplacer: "m526-410-75 75 42 42 147-147-147-147-42 42 75 75H320v60h206ZM140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z",
  repondre: "M780-200v-156q0-60-39-99t-99-39H236l163 163-43 43-236-236 236-236 43 43-163 163h406q85 0 141.5 56.5T840-356v156h-60Z",
  transferer: "m644-288-43-43 193-193-193-193 43-43 236 236-236 236ZM81-200v-156q0-85 56.5-141.5T279-554h305L421-717l43-43 236 236-236 236-43-43 163-163H279q-60 0-99 39t-39 99v156H81Z",
  envoyer: "M120-160v-640l760 320-760 320Zm60-93 544-227-544-230v168l242 62-242 60v167Zm0 0v-457 457Z",
  plus: "M479.86-160Q460-160 446-174.14t-14-34Q432-228 446.14-242t34-14Q500-256 514-241.86t14 34Q528-188 513.86-174t-34 14Zm0-272Q460-432 446-446.14t-14-34Q432-500 446.14-514t34-14Q500-528 514-513.86t14 34Q528-460 513.86-446t-34 14Zm0-272Q460-704 446-718.14t-14-34Q432-772 446.14-786t34-14Q500-800 514-785.86t14 34Q528-732 513.86-718t-34 14Z",
  deplier: "M480-360 280-559h400L480-360Z",
  piece: "M728-326q0 103-72.18 174.5-72.17 71.5-175 71.5Q378-80 305.5-151.5T233-326v-380q0-72.5 51.5-123.25T408-880q72 0 123.5 50.75T583-706v360q0 42-30 72t-72.5 30q-42.5 0-72.5-29.67-30-29.68-30-72.33v-370h60v370q0 17 12.5 29.5t30.64 12.5q18.14 0 30-12.5T523-346v-360q0-48-33.5-81t-81.71-33q-48.21 0-81.5 33.06T293-706v380q0 78 54.97 132T481-140q77.92 0 132.46-54Q668-248 668-326v-390h60v390Z",
  boite: "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-136H634q-26 40-67.5 61.5T480-233q-45 0-86.5-21.5T326-316H180v136Zm374-136.5q33-23.5 56-59.5h170v-404H180v404h170q23 36 56.25 59.5 33.24 23.5 74 23.5Q521-293 554-316.5ZM180-180h600-600Z",
  brouillon: "M220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h361l219 219v521q0 24-18 42t-42 18H220Zm331-554v-186H220v680h520v-494H551ZM220-820v186-186 680-680Z",
  envoyes: "M120-160v-640l760 320-760 320Zm60-93 544-227-544-230v168l242 62-242 60v167Zm0 0v-457 457Z",
  dossier: "M140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z",
  nouveauDossier: "M550-320h60v-90h90v-60h-90v-90h-60v90h-90v60h90v90ZM140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z",
  fermer: "m249-207-42-42 231-231-231-231 42-42 231 231 231-231 42 42-231 231 231 231-42 42-231-231-231 231Z",
  restaurer: "M450-339h60v-196l80 85 43-43-153-154-153 154 43 43 80-85v196ZM261-120q-24 0-42-18t-18-42v-570h-41v-60h188v-30h264v30h188v60h-41v570q0 24-18 42t-42 18H261Zm438-630H261v570h438v-570Zm-438 0v570-570Z",
  drapeau: "M200-120v-680h343l19 86h238v370H544l-19-85H260v309h-60Zm300-452Zm95 168h145v-250H511l-19-86H260v251h270l19 85Z",
  drapeauPlein: "M200-120v-680h343l19 86h238v370H544l-19-85H260v309h-60Z",
  coche: "M378-246 154-470l43-43 181 181 384-384 43 43-427 427Z",
};
function symbole(nom, attrs = "") {
  return `<svg${attrs} viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false"><path d="${SYMBOLES_COURRIEL[nom]}"/></svg>`;
}

function boutonIcone(nom, libelle, attrs = "", classe = "cm-icone") {
  return `<md-icon-button type="button" class="${classe}" aria-label="${echapper(libelle)}" title="${echapper(libelle)}"${attrs ? ` ${attrs}` : ""}>${symbole(nom)}</md-icon-button>`;
}

const ICONES_DOSSIER = { reception: "boite", nonlus: "nonLu", suivis: "drapeau", brouillons: "brouillon", envoyes: "envoyes", corbeille: "corbeille" };

function dossiersCourriel(personne) {
  const liste = [
    ["reception", "Boîte de réception"],
    ["nonlus", "Non lus"],
    ["suivis", "À suivre"],
    ["brouillons", "Brouillons"],
    ["envoyes", "Envoyés"],
    ["corbeille", "Corbeille"],
  ];
  for (const perso of personne.dossiersCourriel || []) liste.push([`${PREFIXE_DOSSIER_PERSO}${perso.id}`, perso.nom, true]);
  return liste;
}

function tiroirDossiers(personne, dossier, etat) {
  const lignes = dossiersCourriel(personne).map(([id, libelle, perso]) => {
    const actif = dossier === id;
    return `<md-list-item type="button" class="cm-dossier${actif ? " actif" : ""}" data-dossier-courriel="${echapper(id)}">
      <span slot="start" class="cm-dossier-icone">${symbole(perso ? "dossier" : ICONES_DOSSIER[id])}</span>
      <div slot="headline" class="cm-dossier-nom">${echapper(libelle)}${actif ? `<span class="sr-only"> (dossier actuel)</span>` : ""}</div>
      <span slot="end" class="cm-compte">${compteDossier(personne, id)}</span>
    </md-list-item>`;
  }).join("");
  const plein = (personne.dossiersCourriel || []).length >= MAX_DOSSIERS_PERSO;
  const nouveau = plein ? "" : `<md-divider></md-divider><md-list-item type="button" class="cm-dossier cm-dossier-nouveau" data-nouveau-dossier>
      <span slot="start" class="cm-dossier-icone">${symbole("nouveauDossier")}</span>
      <div slot="headline" class="cm-dossier-nom">Nouveau dossier</div>
    </md-list-item>`;
  return `<dialog class="cm-tiroir" id="tiroir-dossiers" aria-label="Dossiers">
    <div class="cm-tiroir-corps"><md-list class="cm-dossiers" aria-label="Dossiers">${lignes}${nouveau}</md-list></div>
  </dialog>`;
}

function ligneCourrielMateriel(courriel) {
  const nonLu = courrielNonLu(courriel);
  const envoye = courriel.dossier === "envoyes";
  const qui = envoye ? courriel.destinataire : courriel.auteurNom;
  const piece = courriel.pieces?.length ? `<span class="cm-piece" role="img" aria-label="Pièce jointe">${symbole("piece")}</span>` : "";
  const drapeau = courriel.suivi?.date ? `<span class="cm-drapeau" role="img" aria-label="${echapper(texteSuivi(courriel))}">${symbole("drapeauPlein")}</span>` : "";
  return `<md-list-item type="link" href="#/membre/messages/courriel/${echapper(courriel.id)}" class="cm-ligne${nonLu ? " non-lu" : ""}">
    <span slot="start">${avatarMsg(qui)}</span>
    <div slot="headline" class="cm-nom">${envoye ? `À : ` : ""}${echapper(qui)}${nonLu ? `<span class="sr-only"> (non lu)</span>` : ""}</div>
    <div slot="supporting-text" class="cm-resume"><span class="cm-objet-ligne">${echapper(courriel.objet || "(sans objet)")}</span><span class="cm-extrait">${echapper(extrait(courriel.texte || "", 90))}</span></div>
    <div slot="end" class="cm-droite"><time class="cm-quand" datetime="${echapper(courriel.date)}">${echapper(formaterDateCourte(courriel.date))}</time>${drapeau}${piece}</div>
  </md-list-item>`;
}

function ligneBrouillonMateriel(brouillon) {
  const qui = brouillon.destinataire || "(sans destinataire)";
  return `<md-list-item type="button" class="cm-ligne cm-ligne-brouillon" data-ouvrir-brouillon="${echapper(brouillon.id)}">
    <span slot="start">${avatarMsg(brouillon.destinataire || "")}</span>
    <div slot="headline" class="cm-nom"><span class="cm-brouillon-etiquette">Brouillon</span> ${echapper(qui)}</div>
    <div slot="supporting-text" class="cm-resume"><span class="cm-objet-ligne">${echapper(brouillon.objet || "(sans objet)")}</span><span class="cm-extrait">${echapper(extrait(brouillon.texte || "", 90))}</span></div>
    <div slot="end" class="cm-droite"><time class="cm-quand" datetime="${echapper(brouillon.date)}">${echapper(formaterDateCourte(brouillon.date))}</time></div>
  </md-list-item>`;
}

function enteteListeMateriel(personne, dossier, etat, libelle) {
  const perso = estDossierPerso(dossier) ? (personne.dossiersCourriel || []).find((item) => item.id === idDossierPerso(dossier)) : null;
  const menu = perso
    ? `<div class="cm-menu-ancre">${boutonIcone("plus", "Actions du dossier", 'id="cm-dossier-plus" data-ouvrir-menu="cm-dossier-menu"')}
        <md-menu id="cm-dossier-menu" class="cm-menu" anchor="cm-dossier-plus" positioning="popover" menu-corner="start-end" anchor-corner="end-end">
          <md-menu-item data-renommer-dossier="${echapper(perso.id)}"><div slot="headline">Renommer</div></md-menu-item>
          <md-menu-item data-supprimer-dossier="${echapper(perso.id)}"><div slot="headline">Supprimer le dossier</div></md-menu-item>
        </md-menu></div>`
    : "";
  const gestion = etat.gestion ? gestionDossier(personne, dossier, etat.gestion) : "";
  return `<div class="cm-dossier-titre"><h2>${echapper(libelle)}</h2>${menu}</div>${gestion}`;
}

function listeCourrielMateriel(personne, etat) {
  const dossier = etat.dossier || "reception";
  const courriels = personne.courriels || [];
  const libelle = dossiersCourriel(personne).find(([id]) => id === dossier)?.[1] || "Boîte de réception";
  const lignes = dossier === "brouillons"
    ? filtreBrouillons(personne.brouillons, etat.recherche).map(ligneBrouillonMateriel).join("")
    : filtrerCourriels(courriels, dossier, etat.recherche).map(ligneCourrielMateriel).join("");
  const vide = { brouillons: "Aucun brouillon.", corbeille: "La corbeille est vide.", envoyes: "Rien d’envoyé pour l’instant." }[dossier]
    || (estDossierPerso(dossier) ? "Ce dossier est vide." : "Rien de nouveau pour l’instant.");
  return `<div class="courriel-materiel" data-vue="liste">
    <div class="cm-recherche">
      ${boutonIcone("menu", "Ouvrir les dossiers", 'data-ouvrir-tiroir aria-haspopup="dialog"', "cm-icone cm-menu-bouton")}
      <label class="sr-only" for="recherche-courriel">Rechercher un courriel</label>
      <input id="recherche-courriel" type="search" value="${echapper(etat.recherche || "")}" placeholder="Rechercher un courriel" enterkeyhint="search" ${SANS_GESTIONNAIRE}>
    </div>
    ${enteteListeMateriel(personne, dossier, etat, libelle)}
    ${lignes ? `<md-list class="cm-liste" aria-label="${echapper(libelle)}">${lignes}</md-list>` : `<p class="empty-state">${vide}</p>`}
    <div class="tel-fin" aria-hidden="true"></div>
    <md-fab class="msg-bouton-nouveau cm-ecrire" data-libelle="Écrire" variant="primary" label="Écrire" aria-label="Écrire un courriel" data-nouveau-courriel>${symbole("crayon", ' slot="icon"')}</md-fab>
    ${tiroirDossiers(personne, dossier, etat)}
  </div>`;
}

function piecesMateriel(pieces) {
  if (!pieces?.length) return "";
  return `<div class="cm-pieces">${pieces.map((piece) => `<md-outlined-button class="cm-piece-bouton" data-ouvrir-pdf="${echapper(piece.fichier)}" data-pdf-titre="${echapper(piece.nom)}">${symbole("piece", ' slot="icon"')}${echapper(piece.nom)}</md-outlined-button>`).join("")}</div>`;
}

function messageMateriel(personne, courriel) {
  const envoye = courriel.dossier === "envoyes";
  const propre = String(personne.courriel || "").toLocaleLowerCase("fr");
  const moi = propre && String(courriel.destinataire || "").toLocaleLowerCase("fr") === propre;
  const a = moi ? "moi" : echapper(courriel.destinataire || "");
  const quand = formaterDateLongue(courriel.date, courriel.heure) || formaterMoment(courriel.date, courriel.heure);
  return `<article class="cm-message" id="courriel-${echapper(courriel.id)}">
    <header class="cm-expediteur">
      ${avatarMsg(courriel.auteurNom)}
      <div class="cm-expediteur-texte">
        <p class="cm-expediteur-ligne"><strong class="cm-expediteur-nom">${echapper(courriel.auteurNom)}</strong><time class="cm-expediteur-date" datetime="${echapper(courriel.date)}T${echapper(courriel.heure)}">${echapper(formaterDateCourte(courriel.date))}</time></p>
        <details class="cm-details"><summary><span>à ${a}</span>${symbole("deplier")}</summary>
          <dl class="cm-adresses">
            <dt>De</dt><dd>${echapper(courriel.auteurNom)} ${formaterAdresse(courriel.expediteur)}</dd>
            <dt>À</dt><dd>${formaterAdresse(courriel.destinataire)}</dd>
            <dt>Date</dt><dd>${echapper(quand)}</dd>
          </dl>
        </details>
      </div>
    </header>
    ${courriel.envoiAutomatique ? `<p class="meta envoi-automatique">Envoyé automatiquement en ton nom (confirmation de rendez-vous).</p>` : ""}${corpsCourriel(courriel.texte)}${lienCourriel(courriel)}${piecesMateriel(courriel.pieces)}
  </article>`;
}

function feuilleDeplacer(personne, choisi) {
  const dossiers = personne.dossiersCourriel || [];
  if (choisi.corbeille || !dossiers.length) return "";
  const origine = choisi.dossier === "envoyes" ? "Envoyés" : "Boîte de réception";
  const option = (id, libelle, actif, icone) => `<md-list-item type="button" class="cm-dossier${actif ? " actif" : ""}" data-deplacer-vers="${echapper(id)}" data-courriel="${echapper(choisi.id)}">
      <span slot="start" class="cm-dossier-icone">${symbole(icone)}</span>
      <div slot="headline" class="cm-dossier-nom">${echapper(libelle)}${actif ? `<span class="sr-only"> (dossier actuel)</span>` : ""}</div>
      ${actif ? `<span slot="end" class="cm-dossier-icone">${symbole("coche")}</span>` : ""}
    </md-list-item>`;
  const lignes = option("", origine, !choisi.classement, choisi.dossier === "envoyes" ? "envoyes" : "boite")
    + dossiers.map((dossier) => option(dossier.id, dossier.nom, choisi.classement === dossier.id, "dossier")).join("");
  return `<dialog class="cm-feuille" id="feuille-deplacer" aria-labelledby="feuille-deplacer-titre">
    <div class="cm-feuille-poignee" aria-hidden="true"></div>
    <h2 class="cm-feuille-titre" id="feuille-deplacer-titre">Déplacer vers</h2>
    <div class="cm-feuille-corps"><md-list aria-label="Dossiers">${lignes}</md-list></div>
  </dialog>`;
}

function lectureCourrielMateriel(personne, etat, choisi) {
  const courriels = personne.courriels || [];
  const id = echapper(choisi.id);
  const fil = filCourriel(courriels, choisi).filter((courriel) => courriel.id === choisi.id || !courriel.corbeille);
  const actions = choisi.corbeille
    ? boutonIcone("restaurer", "Restaurer", `data-restaurer-courriel="${id}"`)
    : [
      boutonIcone("corbeille", "Supprimer", `data-supprimer-courriel="${id}"`),
      boutonIcone(choisi.suivi?.date ? "drapeauPlein" : "drapeau", choisi.suivi?.date ? "Modifier le suivi" : "Suivre ce courriel", `data-ouvrir-dialogue="suivi-fenetre" aria-haspopup="dialog"`, `cm-icone${choisi.suivi?.date ? " suivi-actif" : ""}`),
      choisi.dossier !== "envoyes" ? boutonIcone("nonLu", "Marquer non lu", `data-non-lu-courriel="${id}"`) : "",
      (personne.dossiersCourriel || []).length ? boutonIcone("deplacer", "Déplacer vers un dossier", `data-ouvrir-deplacer aria-haspopup="dialog"`) : "",
    ].join("");
  const bas = choisi.corbeille ? "" : `<div class="cm-bas">
    <md-filled-button class="cm-repondre" data-repondre-courriel="${id}">${symbole("repondre", ' slot="icon"')}Répondre</md-filled-button>
    <md-outlined-button class="cm-transferer" data-transferer-courriel="${id}">${symbole("transferer", ' slot="icon"')}Transférer</md-outlined-button>
  </div>`;
  return `<div class="courriel-materiel" data-vue="lecture">
    <div class="cm-barre" role="toolbar" aria-label="Actions du courriel"><div class="cm-barre-actions">${actions}</div></div>
    <div class="cm-fil">
      ${choisi.corbeille ? `<p class="notice">Ce courriel est dans la corbeille.</p>` : ""}
      <h2 class="cm-objet">${echapper(choisi.objet || "(sans objet)")}</h2>
      ${!choisi.corbeille && choisi.suivi?.date ? `<p class="meta courriel-suivi">${symbole("drapeauPlein")}${echapper(texteSuivi(choisi))}</p>` : ""}
      ${fil.map((courriel) => messageMateriel(personne, courriel)).join("")}
    </div>
    ${bas}
    ${feuilleDeplacer(personne, choisi)}
    ${fenetreSuivi(choisi, etat.aujourdhui)}
  </div>`;
}

function redactionCourrielMateriel(personne, etat, choisi) {
  const valeurs = valeursComposition(personne, etat.composition, choisi);
  const source = valeurs.source ? (personne.courriels || []).find((item) => item.id === valeurs.source) : null;
  const origine = valeurs.mode === "reponse" && source
    ? `<details class="origine-courriel cm-origine"><summary>Message d’origine</summary><p class="meta">${echapper(source.auteurNom)} · ${echapper(formaterDateLongue(source.date, source.heure))}</p>${corpsCourriel(source.texte)}</details>`
    : "";
  const statut = valeurs.enregistre ? "Brouillon enregistré" : "";
  return `<div class="courriel-materiel" data-vue="redaction">
  <form class="courriel-composer courriel-redaction" id="courriel-composer" data-action="courriel" novalidate ${SANS_GESTIONNAIRE}>
    <div class="cm-barre cm-barre-redaction">
      <div class="cm-statuts"><p class="cm-statut" id="brouillon-etat" role="status">${statut}</p><p class="cm-quota">${echapper(texteQuota(etat))}</p></div>
      <div class="cm-barre-actions">
        <md-filled-icon-button class="cm-envoyer" type="submit" aria-label="Envoyer" title="Envoyer">${symbole("envoyer")}</md-filled-icon-button>
        <div class="cm-menu-ancre">${boutonIcone("plus", "Plus d’actions", 'id="cm-plus-bouton" data-ouvrir-menu="cm-plus"')}
          <md-menu id="cm-plus" class="cm-menu" anchor="cm-plus-bouton" positioning="popover" menu-corner="start-end" anchor-corner="end-end">
            <md-menu-item data-enregistrer-brouillon><div slot="headline">Enregistrer le brouillon</div></md-menu-item>
            <md-menu-item data-supprimer-brouillon-materiel><div slot="headline">Supprimer le brouillon</div></md-menu-item>
          </md-menu>
        </div>
      </div>
    </div>
    <input type="hidden" name="fil" value="${echapper(valeurs.fil)}">
    <input type="hidden" name="enReponseA" value="${echapper(valeurs.enReponseA)}">
    <input type="hidden" name="brouillon" value="${echapper(valeurs.brouillonId)}">
    <input type="hidden" name="mode" value="${echapper(valeurs.mode)}">
    <input type="hidden" name="source" value="${echapper(valeurs.source)}">
    <div class="cm-champ"><label for="destinataire">À</label><input id="destinataire" name="destinataire" type="text" inputmode="email" value="${echapper(valeurs.destinataire)}" enterkeyhint="next" ${SANS_GESTIONNAIRE}></div>
    <div class="cm-champ"><label class="sr-only" for="objet">Objet</label><input id="objet" name="objet" value="${echapper(valeurs.objet)}" placeholder="Objet" enterkeyhint="next" ${SANS_GESTIONNAIRE}></div>
    ${origine}
    <div class="cm-corps"><label class="sr-only" for="texte-courriel">Message</label><textarea id="texte-courriel" name="texte" maxlength="2000" placeholder="Écris ton courriel" ${SANS_GESTIONNAIRE}>${SAUT_TEXTAREA}${echapper(valeurs.texte)}</textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
  </form></div>`;
}

function htmlCourrielMateriel(personne, etat) {
  const courriels = personne.courriels || [];
  const choisi = courriels.find((courriel) => courriel.id === etat.id) || null;
  if (etat.composition) return redactionCourrielMateriel(personne, etat, choisi);
  if (etat.id && !choisi) return `<div class="courriel-materiel" data-vue="lecture"><div class="cm-fil"><p class="notice">Ce courriel n’est pas dans la démo.</p></div></div>`;
  if (choisi) return lectureCourrielMateriel(personne, etat, choisi);
  return listeCourrielMateriel(personne, etat);
}

function separateurDate(precedent, message) {
  if (precedent?.date === message.date) return "";
  return `<p class="separateur-date">${echapper(formaterDateLongue(message.date))}</p>`;
}

function initiales(nom) {
  const mots = String(nom ?? "").split(/\s+/).filter(Boolean);
  const lettres = `${mots[0]?.[0] || ""}${mots.length > 1 ? mots.at(-1)[0] : ""}`;
  return lettres.toLocaleUpperCase("fr");
}

function bulle(message) {
  const lien = message.lien?.href
    ? `<a href="${echapper(message.lien.href)}"${message.genre === GENRE_VOCAL ? ' class="bulle-vocale-ecouter"' : ""}>${echapper(message.lien.libelle || message.lien.href)}</a>`
    : "";
  const piece = message.piece?.fichier
    ? `<button type="button" class="btn" data-ouvrir-pdf="${echapper(message.piece.fichier)}" data-pdf-titre="${echapper(message.piece.nom)}">${TROMBONE}${echapper(message.piece.nom)}</button>`
    : "";
  if (message.genre === GENRE_VOCAL) {
    const duree = echapper(libelleMessageVocal(message.duree));
    const transcription = typographierHtml(htmlTranscription(message.texte));
    const vocal = message.vocalId ? ` data-vocal-texto="${echapper(message.vocalId)}"` : "";
    return `<div class="bulle ${message.de === "sortant" ? "sortante" : "entrante"} bulle-vocale"${vocal}><p class="bulle-vocale-duree">${duree}</p><p class="texte-libre">${transcription}</p>${lien}${piece}<time>${echapper(formaterHeure(message.heure))}</time></div>`;
  }
  const texte = echapper(message.texte).replace(/\n/g, "<br>");
  return `<div class="bulle ${message.de === "sortant" ? "sortante" : "entrante"}"><p>${texte}</p>${lien}${piece}<time>${echapper(formaterHeure(message.heure))}</time></div>`;
}

function boutonEnvoi(actif = false) {
  return `<md-filled-icon-button class="msg-envoyer" type="submit" aria-label="Envoyer"${actif ? "" : " disabled"}>${iconeMsg("envoyer")}</md-filled-icon-button>`;
}

function avatarMsg(nom) {
  const lettres = initiales(nom);
  return `<span class="tel-avatar" aria-hidden="true">${lettres ? echapper(lettres) : iconeMsg("utilisateur")}</span>`;
}


function estConversationConfiance(item, contacts = []) {
  if (item?.confiance) return true;
  if (item?.contactId) return (contacts || []).some((contact) => contact.id === item.contactId && contact.confiance);
  return false;
}
/** Nouveau message, petit écran : champ « À » à pastille, contacts en liste, saisie ancrée en bas. */
function formulaireNouveauMessageMateriel(contacts, contactId) {
  const choisi = (contacts || []).find((contact) => contact.id === contactId) || null;
  const lignes = (contacts || []).map((contact) => `<md-list-item type="button" class="tel-item msg-contact" data-choisir-contact="${echapper(contact.id)}" data-contact-nom="${echapper(contact.nom)}" data-recherche="${echapper(`${contact.nom} ${contact.lien || ""} ${contact.numero || ""}`.toLocaleLowerCase("fr"))}">
      <span slot="start">${avatarMsg(contact.nom)}</span>
      <div slot="headline" class="tel-nom">${echapper(contact.nom)}</div>
      <div slot="supporting-text">${contact.confiance ? htmlEtiquetteConfiance() : echapper(contact.lien || contact.numero || "")}${contact.confiance && contact.numero ? ` ${echapper(contact.numero)}` : ""}</div>
    </md-list-item>`).join("");
  return `<form class="nouveau-texte msg-materiel msg-nouveau" data-action="texto-nouveau" novalidate ${SANS_GESTIONNAIRE}>
    <div class="msg-a">
      <label class="msg-a-etiquette" for="dest-texte">À</label>
      <div class="msg-a-champ">
        <md-chip-set class="msg-pastilles" aria-label="Destinataire"${choisi ? "" : " hidden"}>${choisi ? `<md-input-chip class="msg-pastille" label="${echapper(choisi.nom)}" remove-only></md-input-chip>` : ""}</md-chip-set>
        <input id="dest-texte" name="destinataire" value="${echapper(choisi?.nom || "")}" maxlength="80" enterkeyhint="next" placeholder="Nom ou numéro"${choisi ? " hidden" : ""} ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="contact" id="contact-choisi" value="${echapper(choisi?.id || "")}">
      </div>
    </div>
    <md-list class="tel-md-liste msg-contacts" aria-label="Contacts"${choisi ? " hidden" : ""}>${lignes}</md-list>
    <div class="msg-saisie">
      <label class="sr-only" for="texte-nouveau">Message</label>
      <textarea id="texte-nouveau" name="texte" rows="1" maxlength="1000" enterkeyhint="enter" placeholder="Message texte" ${SANS_GESTIONNAIRE}></textarea>
      ${boutonEnvoi()}
      <span class="field-error" id="erreur-texto-nouveau" hidden></span>
    </div>
  </form>`;
}

function formulaireNouveauMessage(contacts, contactId) {
  const choisi = (contacts || []).find((contact) => contact.id === contactId) || null;
  const puces = (contacts || []).map((contact) => `<button type="button" class="puce-contact" data-choisir-contact="${echapper(contact.id)}" data-contact-nom="${echapper(contact.nom)}" aria-pressed="${contact.id === contactId ? "true" : "false"}"><strong>${echapper(contact.nom)}</strong><small>${contact.confiance ? "Personne de confiance" : echapper(contact.lien || contact.numero || "")}</small></button>`).join("");
  return `<form class="nouveau-texte" data-action="texto-nouveau" novalidate ${SANS_GESTIONNAIRE}>
    <div class="composer-barre"><h2>Nouveau message</h2><div class="actions"><button class="btn" type="button" data-fermer-texto>Annuler</button><button class="btn primary" type="submit">Envoyer</button></div></div>
    <div class="field"><label for="dest-texte">À</label><input id="dest-texte" name="destinataire" value="${echapper(choisi?.nom || "")}" maxlength="80" placeholder="Nom, numéro ou contact" ${SANS_GESTIONNAIRE}><input type="hidden" name="contact" id="contact-choisi" value="${echapper(choisi?.id || "")}"></div>
    <div class="pastilles-contacts" role="group" aria-label="Contacts">${puces}</div>
    <div class="field field-corps"><label for="texte-nouveau">Message</label><textarea id="texte-nouveau" name="texte" maxlength="1000" placeholder="Écrire un message" ${SANS_GESTIONNAIRE}></textarea><span class="field-error" id="erreur-texto-nouveau" hidden></span></div>
  </form>`;
}

/** Séparateur de jour et bulles, groupées quand le même interlocuteur écrit plusieurs fois de suite. */
function bullesMateriel(messages) {
  return messages.map((message, index) => {
    const precedent = messages[index - 1];
    const suivant = messages[index + 1];
    const memeJour = (autre) => autre && autre.date === message.date && autre.de === message.de;
    const classes = `${memeJour(precedent) ? " suite" : ""}${memeJour(suivant) ? " avant-suite" : ""}`;
    return `${separateurDate(precedent, message)}${bulle(message).replace('class="bulle ', `class="bulle${classes} `)}`;
  }).join("");
}

/** Messages, petit écran : liste à plat, bouton « Nouveau » flottant, saisie ancrée en bas (voir css/unira.css). */
function htmlMessagerieMateriel({ conversations, active, nouveau, contacts }) {
  if (nouveau) return `<div class="messagerie-cadre messagerie-materiel" data-vue="nouveau">${formulaireNouveauMessageMateriel(contacts, nouveau.contactId || "")}</div>`;
  if (active) {
    const tries = [...active.messages].sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
    return `<div class="messagerie-cadre messagerie-materiel" data-vue="fil"><div class="fil-texte msg-fil">
      <h2 class="sr-only">${echapper(active.nom)}</h2>
      <div class="bulles">${bullesMateriel(tries)}</div>
      <form class="msg-materiel msg-saisie" data-action="texto" novalidate ${SANS_GESTIONNAIRE}><input type="hidden" name="conversation" value="${echapper(active.id)}"><label class="sr-only" for="texte-message">Message</label><textarea id="texte-message" name="texte" rows="1" maxlength="1000" enterkeyhint="enter" placeholder="Message texte" ${SANS_GESTIONNAIRE}></textarea>${boutonEnvoi()}<span class="field-error" id="erreur-texto" hidden></span></form>
    </div></div>`;
  }
  const lignes = conversations.map((conversation) => {
    const dernier = dernierMessage(conversation);
    const nonLus = messagesNonLus(conversation);
    const apercu = echapper(apercuTexto(dernier, 140));
    const pastille = nonLus ? `<span class="msg-pastille-non-lu">${nonLus}<span class="sr-only"> non lu${nonLus > 1 ? "s" : ""}</span></span>` : "";
    const confiance = estConversationConfiance(conversation, contacts);
    return `<md-list-item type="link" href="#/membre/messages/textos/${echapper(conversation.id)}" class="tel-item msg-conversation-item${nonLus ? " non-lu" : ""}">
      <span slot="start">${avatarMsg(conversation.nom)}</span>
      <div slot="headline" class="tel-nom">${echapper(conversation.nom)}${confiance ? ` ${htmlEtiquetteConfiance()}` : ""}</div>
      <div slot="supporting-text" class="msg-apercu">${apercu}</div>
      <div slot="end" class="msg-droite"><time class="msg-quand">${dernier ? echapper(formaterDateCourte(dernier.date)) : ""}</time>${pastille}</div>
    </md-list-item>`;
  }).join("");
  const corps = lignes
    ? `<md-list class="tel-md-liste msg-liste" aria-label="Conversations">${lignes}</md-list>`
    : `<p class="empty-state">Pas encore de message.</p>`;
  return `<div class="messagerie-cadre messagerie-materiel" data-vue="liste">${corps}<div class="tel-fin" aria-hidden="true"></div>
    <md-fab class="msg-bouton-nouveau" data-libelle="Nouveau" variant="primary" label="Nouveau" aria-label="Nouveau message" data-nouveau-texto>${iconeMsg("crayon", ' slot="icon"')}</md-fab></div>`;
}

export function htmlMessagerie(personne, etat) {
  const conversationId = typeof etat === "string" ? etat : etat?.id || null;
  const nouveau = typeof etat === "object" && etat ? etat.nouveau : null;
  const contacts = (typeof etat === "object" && etat?.contacts) || personne.contacts || [];
  const conversations = [...(personne.conversations || [])].sort((a, b) => {
    const gauche = dernierMessage(b);
    const droite = dernierMessage(a);
    return `${gauche?.date || ""}T${gauche?.heure || ""}`.localeCompare(`${droite?.date || ""}T${droite?.heure || ""}`);
  });
  const active = nouveau ? null : conversations.find((conversation) => conversation.id === conversationId) || null;
  const lignes = conversations.map((conversation) => {
    const dernier = dernierMessage(conversation);
    const nonLus = messagesNonLus(conversation);
    const apercu = echapper(apercuTexto(dernier, 110));
    const badge = nonLus ? `<span class="pastille-non-lu">${nonLus}<span class="sr-only"> non lu${nonLus > 1 ? "s" : ""}</span></span>` : "";
    const confiance = estConversationConfiance(conversation, contacts);
    return `<li><a class="conversation-ligne${conversation.id === active?.id ? " active" : ""}" href="#/membre/messages/textos/${echapper(conversation.id)}"${conversation.id === active?.id ? ` aria-current="true"` : ""}><span class="avatar" aria-hidden="true">${echapper(initiales(conversation.nom))}</span><span class="conversation-nom"><strong>${echapper(conversation.nom)}</strong>${confiance ? htmlEtiquetteConfiance() : ""}<time>${dernier ? echapper(formaterDateCourte(dernier.date)) : ""}</time></span><span class="conversation-bas"><small class="conversation-apercu">${apercu}</small>${badge}</span></a></li>`;
  }).join("");
  if (typeof etat === "object" && etat?.mobile) return htmlMessagerieMateriel({ conversations, active, nouveau, contacts });
  let fil = `<p class="empty-state">Choisissez une conversation.</p>`;
  if (nouveau) fil = formulaireNouveauMessage(contacts, nouveau.contactId || "");
  else if (active) {
    const tries = [...active.messages].sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
    const bulles = tries.map((message, index) => `${separateurDate(tries[index - 1], message)}${bulle(message)}`).join("");
    const confiance = estConversationConfiance(active, contacts);
    const detail = [confiance ? "Personne de confiance" : active.lien, active.numero].filter(Boolean).join(" · ");
    fil = `<div class="fil-texte"><p class="courriel-retour"><a href="#/membre/messages/textos">Retour aux messages</a></p><header class="fil-entete"><h2>${echapper(active.nom)}</h2>${detail ? `<p class="meta">${confiance ? htmlEtiquetteConfiance() + (active.numero ? ` · ${echapper(active.numero)}` : "") : echapper(detail)}</p>` : ""}</header><div class="bulles">${bulles}</div>
      <form class="saisie-texte" data-action="texto" novalidate ${SANS_GESTIONNAIRE}><input type="hidden" name="conversation" value="${echapper(active.id)}"><label class="sr-only" for="texte-message">Message</label><textarea id="texte-message" name="texte" rows="2" maxlength="1000" placeholder="Écrire un message" ${SANS_GESTIONNAIRE}></textarea><button class="btn primary" type="submit">Envoyer</button><span class="field-error" id="erreur-texto" hidden></span></form></div>`;
  }
  const ouvert = Boolean(active || nouveau);
  return `<div class="messagerie-cadre"><div class="messagerie-app${ouvert ? " est-lecture" : ""}"><div class="conversations-colonne"><div class="messagerie-outils"><button type="button" class="btn primary" data-nouveau-texto aria-pressed="${nouveau ? "true" : "false"}">Nouveau message</button></div><ul class="conversations" aria-label="Conversations">${lignes || `<li><p class="empty-state">Aucun message.</p></li>`}</ul></div><div class="fil-zone">${fil}</div></div></div>`;
}

const ICONES_PLANIFIER = {
  quand: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  qui: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="8" r="3"/><path d="M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3 3 0 0 1 0 5.6"/>',
  ou: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.25"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  type: '<path d="M4 7h16M4 12h10M4 17h7"/>',
};

function lignePlanifier(icone, contenu, classe = "") {
  return `<div class="planif-ligne${classe ? ` ${classe}` : ""}"><svg class="planif-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES_PLANIFIER[icone]}</svg><div class="planif-contenu">${contenu}</div></div>`;
}

/**
 * Planifier une rencontre, à la Google Agenda : le titre d’abord, puis une ligne par question
 * (quand, quel type, avec qui, où, comment), chacune avec son icône. Le jour choisi dans
 * l’agenda est déjà rempli ; la fin se choisit avec sa durée, « 11 h 00 (1 h) ».
 */
export function htmlPlanifier(role, personneId = "", { fenetre = false, jour = "", aujourdhui = "" } = {}) {
  // Côté intervenant, le rendez-vous vise toujours l’usager du dossier ouvert.
  const personne = role === "intervenant"
    ? `<input type="hidden" name="personne" value="${String(personneId).replace(/[^\w-]/g, "")}">`
    : "";
  const types = `<fieldset class="choix-groupe planif-types" data-choix="categorie">
      <legend class="planif-legende">Type <span class="aide">Facultatif</span></legend>
      <div class="choix-cases puces-choix">${[...CHOIX.rencontres, ["autre", "Autre"]].map(([id, libelle]) => `<label class="puce-choix"><input type="radio" name="categorie" value="${echapper(id)}"${id === "autre" ? ` data-choix-autre="categorie"` : ""} ${SANS_GESTIONNAIRE}><span>${echapper(libelle)}</span></label>`).join("")}</div>
      <div class="field choix-precision" data-precision-pour="categorie" hidden>
        <label for="categorie-precision">Précision</label>
        <input id="categorie-precision" name="categorie-precision" maxlength="160" ${SANS_GESTIONNAIRE}>
      </div>
    </fieldset>`;
  const mode = role === "intervenant"
    ? `<fieldset class="choix-groupe" data-mode-rencontre-choix>
        <legend class="sr-only">Mode de rencontre</legend>
        <div class="choix-cases puces-choix">${MODES_RENCONTRE.map(([id, libelle], i) => `<label class="puce-choix"><input type="radio" name="mode" value="${id}"${i === 0 ? " checked" : ""} ${SANS_GESTIONNAIRE}><span>${echapper(libelle)}</span></label>`).join("")}</div>
      </fieldset>`
    : `<label class="ligne-choix"><input type="checkbox" name="visio"> Ajouter une rencontre vidéo</label>`;
  // Dans la fenêtre de l’agenda, le titre est celui de la fenêtre.
  return `<form class="${fenetre ? "planifier-fenetre" : "panel"} planifier" id="planifier-rencontre" data-action="rendezvous" novalidate ${SANS_GESTIONNAIRE}>
    ${fenetre ? "" : "<h2>Planifier une rencontre</h2>"}
    ${personne}
    <div class="field planif-titre"><label for="rdv-objet" class="sr-only">Titre (obligatoire)</label><input id="rdv-objet" name="objet" maxlength="120" placeholder="Ajouter un titre" required aria-required="true" aria-describedby="erreur-rdv" ${SANS_GESTIONNAIRE}></div>
    ${lignePlanifier("type", types)}
    ${lignePlanifier("quand", `<div class="planif-quand">
      ${htmlChampDate({ id: "rdv-date", nom: "date", valeur: jour || aujourdhui, aujourdhui, libelle: "Date" })}
      ${htmlChampHeure({ id: "rdv-heure", valeur: "10:00", libelle: "Début", fin: "rdv-duree" })}
      ${htmlChampFin({ id: "rdv-duree", debut: "10:00", duree: 60, libelle: "Fin" })}
    </div>`)}
    ${lignePlanifier("qui", `<div class="field"><label for="rdv-participant" class="sr-only">Participant ou service</label><input id="rdv-participant" name="participant" maxlength="120" placeholder="Ajouter un participant ou un service" ${SANS_GESTIONNAIRE}></div>`)}
    ${lignePlanifier("ou", htmlChampsLieu({ prefixe: "rdv-lieu", compact: true }))}
    ${lignePlanifier("video", mode)}
    <span class="field-error" id="erreur-rdv" hidden></span>
    <div class="actions">${fenetre ? `<button class="btn" type="button" data-fermer-agenda>Annuler</button>` : ""}<button class="btn primary" type="submit">Enregistrer</button></div>
  </form>`;
}

export function htmlVisio(evenement) {
  if (!evenement?.visio) return "";
  const mode = modeRencontre(evenement);
  if (mode === "personne") return "";
  const url = echapper(evenement.visio);
  // Virtuel : « Rejoindre la rencontre » est l’action principale. Mixte : action secondaire.
  if (mode === "mixte") {
    return `<div class="actions visio-ligne"><button type="button" class="btn" data-rejoindre data-visio-url="${url}" data-visio-titre="${echapper(evenement.titre)}">Je ne peux pas me déplacer : rejoindre en virtuel</button></div>`;
  }
  return `<div class="actions visio-ligne"><button type="button" class="btn primary" data-rejoindre data-visio-url="${url}" data-visio-titre="${echapper(evenement.titre)}">Rejoindre la rencontre</button></div>`;
}

function htmlAvisQualite(avis) {
  if (!avis) return "";
  const classe = avis.ok ? "qualite-photo qualite-ok" : "qualite-photo qualite-a-reprendre";
  return `<ul class="${classe}" aria-live="polite">${avis.lignes.map((ligne) => `<li>${echapper(ligne)}</li>`).join("")}</ul>`;
}

/**
 * Numériser un document avec son téléphone (code QR, jeton à usage unique).
 * Étapes : 0 code, 1 recto ou première page, 2 verso facultatif, 3 transfert.
 * Le résultat sert de fichier au formulaire « Ajouter un document ».
 */
export function htmlIdentite(etat, maintenant) {
  if (!etat.ouvert) return "";
  if (etat.etape === 1 || etat.etape === 2) {
    const recto = etat.etape === 1;
    const face = recto ? "Recto ou première page" : "Verso ou deuxième page";
    const cle = recto ? "recto" : "verso";
    const image = recto ? etat.recto : etat.verso;
    const avis = etat.qualite?.[cle] || null;
    const passer = recto ? "" : `<button type="button" class="btn" data-identite-sans-verso>Terminer sans verso</button>`;
    // Déjà sur le téléphone : l’appareil photo s’ouvre directement, sans code QR.
    const prendre = etat.direct ? (image ? "Reprendre la photo" : "Prendre la photo") : (image ? "Reprendre la photo" : "Choisir une image");
    const capture = etat.direct ? ` capture="environment"` : "";
    return `<section class="identite-qr" id="identite"><h3>${face}${recto ? "" : ` <span class="facultatif">Facultatif</span>`}</h3><div class="cadre-piece">${image ? `<img src="${image}" alt="Aperçu : ${face}">` : `<span>${face}</span>`}</div>${htmlAvisQualite(avis)}<div class="field"><label class="btn choix-fichier-bouton" for="photo-identite">${prendre}<input id="photo-identite" class="choix-fichier-input" type="file" accept="image/*"${capture}></label><button type="button" class="btn" data-specimen-identite="${cle}">Utiliser l’image de démonstration</button></div><div class="actions"><button type="button" class="btn" data-identite-retour>Retour</button>${passer}<button type="button" class="btn primary" data-identite-suite ${image ? "" : "disabled"}>Continuer</button></div></section>`;
  }
  if (etat.etape === 3) {
    // Chaque photo avec son propre avis, sous son nom : sinon « floue » et « nette » côte à côte se contredisent.
    // Sous chaque photo venue du téléphone : la reprendre avec le téléphone, cette face seulement.
    const reprise = (cle) => (!etat.direct && etat.adresse ? `<button type="button" class="btn btn-lien" data-identite-telephone="${cle}">Reprendre avec ${etat.vous ? "votre" : "mon"} téléphone</button>` : "");
    const face = (image, nom, avis, cle) => `<figure class="identite-face"><img src="${image}" alt="${nom}"><figcaption>${nom}</figcaption>${htmlAvisQualite(avis)}${reprise(cle)}</figure>`;
    const ajoutVerso = !etat.verso && !etat.direct && etat.adresse ? `<p><button type="button" class="btn btn-lien" data-identite-telephone="verso">Ajouter le verso avec ${etat.vous ? "votre" : "mon"} téléphone</button></p>` : "";
    const apercus = `${face(etat.recto, etat.verso ? "Recto" : "Photo", etat.qualite?.recto, "recto")}${etat.verso ? face(etat.verso, "Verso", etat.qualite?.verso, "verso") : ""}`;
    const avis = "";
    return `<section class="identite-qr" id="identite"><h3>${etat.direct ? "Vérifier" : "Transfert"}</h3><div class="identite-apercus">${apercus}</div>${ajoutVerso}${avis}<div class="actions"><button type="button" class="btn" data-identite-retour>Retour</button><button type="button" class="btn primary" data-identite-confirmer>${etat.direct ? "Utiliser ces photos" : "Confirmer le transfert"}</button></div></section>`;
  }
  const decompte = texteDecompte(etat.jeton, maintenant);
  // Avec le relais : un vrai lien vers /numeriser. Sans serveur (copie locale) : le jeton seul, et « Simuler ».
  // data-adresse : le même lien que le code (rien de plus que ce qui est déjà affiché), pour les tests.
  // Pendant la réservation (ou le renouvellement) : un espace réservé, pas un code de démonstration
  // qui ne mènerait nulle part. Le code jeton seul ne sert qu’à une copie locale, sans serveur.
  const code = etat.adresse && etat.relaisEtat === "pret"
    ? `<div class="qr-relais" data-adresse="${echapper(etat.adresse)}">${svgQr(etat.adresse)}</div>`
    : etat.relaisEtat === "absent" && etat.jeton?.jeton
      ? svgQr(chargeUtileJeton(etat.jeton.jeton))
      : `<div class="qr-attente" role="status">Préparation du code…</div>`;
  const titreCode = etat.reprendre ? `Reprendre le ${etat.reprendre} avec ${etat.vous ? "votre" : "mon"} téléphone` : "Scanner avec mon téléphone";
  const boutonsCode = etat.reprendre
    ? `<button type="button" class="btn" data-identite-retour>Retour</button>`
    : `<button type="button" class="btn" data-fermer-identite>Fermer</button><button type="button" class="btn primary" data-simuler-identite>Simuler la capture sur téléphone</button>`;
  return `<section class="identite-qr" id="identite"><h3>${titreCode}</h3><p class="meta">${etat.vous ? "Scannez ce code avec l’appareil photo de votre téléphone : une page Unira s’ouvre pour prendre la photo." : "Scanne ce code avec l’appareil photo de ton téléphone : une page Unira s’ouvre pour prendre la photo."}</p><p class="decompte" data-decompte>${decompte}</p><p class="meta">${etat.vous ? "Une fois le code scanné, vous avez 10 minutes pour envoyer la photo. Le code affiché se renouvelle tout seul." : "Une fois le code scanné, tu as 10 minutes pour envoyer la photo. Le code affiché se renouvelle tout seul."}</p>${code}<ul class="garanties"><li>Chiffrée sur le téléphone, déchiffrée seulement ici</li><li>Métadonnées retirées (lieu, modèle, date)</li><li>Effacée du serveur dès réception, au plus 10 minutes</li><li>Code à usage unique</li></ul><div class="actions">${boutonsCode}</div></section>`;
}
