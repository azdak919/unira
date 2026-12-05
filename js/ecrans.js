/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fragments d’interface : courriel, messagerie, notes, partage. */

import { echapper, extrait, formaterAdresse, formaterDateCourte, formaterDateLongue, formaterHeure, formaterMoment } from "./texte.js";
import { CHOIX, htmlCases } from "./choix.js";
import { LONGUEUR_NOM_DOSSIER, MAX_DOSSIERS_PERSO } from "./store.js";
import {
  TIERS,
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

export function htmlControlesPartage(personne, element, type) {
  if (!element) return "";
  const equipe = estPartageEquipe(personne, element);
  const tiers = Boolean(element.partageTiers);
  const options = TIERS.map(([id, libelle]) => `<option value="${echapper(id)}"${element.tiersType === id ? " selected" : ""}>${echapper(libelle)}</option>`).join("");
  const select = tiers
    ? `<select data-tiers-type data-element-type="${echapper(type)}" data-element-id="${echapper(element.id)}" aria-label="Tiers autorisé">${options}</select>`
    : "";
  return `<div class="partage-controles"><label class="ligne-choix"><input type="checkbox" data-partage-cible="equipe" data-element-type="${echapper(type)}" data-element-id="${echapper(element.id)}"${equipe ? " checked" : ""}> Partager avec mon équipe d’accompagnement</label><label class="ligne-choix"><input type="checkbox" data-partage-cible="tiers" data-element-type="${echapper(type)}" data-element-id="${echapper(element.id)}"${tiers ? " checked" : ""}> Tiers autorisé</label>${select}</div>`;
}

export function htmlDemandes(personne, type, etiquette = "Demande") {
  const demandes = demandesEnAttente(personne, type || "");
  if (!demandes.length) return "";
  const cartes = demandes.map((demande) => {
    const element = demande.elementType === "note"
      ? (personne.notes || []).find((note) => note.id === demande.elementId)
      : demande.elementType === "rendez-vous"
        ? (personne.rendezvous || []).find((rdv) => rdv.id === demande.elementId)
        : (personne.documents || []).find((document) => document.id === demande.elementId);
    const qui = demande.demandeur === "tiers" ? libelleTiers(demande.tiersType) : "Votre équipe";
    const pour = titreElement(element, demande.elementType);
    return `<article class="panel demande-carte">
      <p class="etiquette">${echapper(etiquette)}</p>
      <p class="demande-phrase"><strong>${echapper(qui)}</strong> demande à voir : <strong>${echapper(pour)}</strong></p>
      <p class="meta">Si vous acceptez, l’accès dure jusqu’à ce que vous le retiriez, dans Accès.</p>
      <div class="actions">
        <button type="button" class="btn primary acces-bouton" data-reponse-demande="${echapper(demande.id)}" data-decision="accepter">Accepter</button>
        <button type="button" class="btn acces-bouton" data-reponse-demande="${echapper(demande.id)}" data-decision="refuser">Refuser</button>
      </div>
    </article>`;
  }).join("");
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
  const point = nonLu ? `<span class="point-non-lu" aria-hidden="true"></span>` : "";
  return `<li><a class="courriel-ligne${nonLu ? " non-lu" : ""}${actif ? " active" : ""}" href="#/membre/messages/courriel/${echapper(courriel.id)}"${actif ? ` aria-current="page"` : ""}><span class="courriel-entete">${point}<span class="courriel-qui">${echapper(qui)}</span><span class="courriel-quand">${piece}${echapper(formaterDateCourte(courriel.date))}</span></span><span class="courriel-objet">${echapper(courriel.objet)}</span><span class="courriel-apercu">${echapper(extrait(courriel.apercu || courriel.texte, 120))}</span>${nonLu ? `<span class="sr-only">Non lu</span>` : ""}</a></li>`;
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

function champCourriel(libelle, valeur) {
  return `<p><span class="champ-libelle">${libelle}</span> <span class="champ-valeur">${valeur}</span></p>`;
}

// Ce que le formulaire affiche : un brouillon repris, une réponse, un transfert ou un nouveau courriel.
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
      texte: "",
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
      texte: `${entete}${courriel.texte || ""}`.slice(0, 2000),
      fil: "",
      enReponseA: "",
      brouillonId: "",
      enregistre: "",
    };
  }
  return { mode: "nouveau", source: "", destinataire: "", objet: "", texte: "", fil: "", enReponseA: "", brouillonId: "", enregistre: "" };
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
  return `<form class="courriel-composer" id="courriel-composer" data-action="courriel" novalidate autocomplete="off">
    <div class="composer-barre"><h2>${titres[valeurs.mode] || "Nouveau courriel"}</h2><div class="actions">${supprimer}<button class="btn" type="button" data-fermer-courriel>Fermer</button><button class="btn primary" type="submit">Envoyer</button></div></div>
    <p class="meta brouillon-etat" id="brouillon-etat" role="status">${echapper(etat)}</p>
    <input type="hidden" name="fil" value="${echapper(valeurs.fil)}">
    <input type="hidden" name="enReponseA" value="${echapper(valeurs.enReponseA)}">
    <input type="hidden" name="brouillon" value="${echapper(valeurs.brouillonId)}">
    <input type="hidden" name="mode" value="${echapper(valeurs.mode)}">
    <input type="hidden" name="source" value="${echapper(valeurs.source)}">
    <div class="field field-ligne"><label for="destinataire">À</label><input id="destinataire" name="destinataire" type="text" inputmode="email" value="${echapper(valeurs.destinataire)}" autocomplete="email" placeholder="adresse@exemple"></div>
    <div class="field field-ligne"><label for="objet">Objet</label><input id="objet" name="objet" value="${echapper(valeurs.objet)}" placeholder="Sujet du courriel"></div>
    <div class="field field-corps"><label class="sr-only" for="texte-courriel">Message</label><textarea id="texte-courriel" name="texte" maxlength="2000" placeholder="Écrire votre courriel">${echapper(valeurs.texte)}</textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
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
  const id = echapper(choisi.id);
  if (choisi.corbeille) {
    return `<button type="button" class="btn" data-restaurer-courriel="${id}">Restaurer</button>`;
  }
  const nonLu = choisi.dossier !== "envoyes"
    ? `<button type="button" class="btn" data-non-lu-courriel="${id}">Marquer non lu</button>`
    : "";
  return `<button type="button" class="btn primary" data-repondre-courriel="${id}">Répondre</button><button type="button" class="btn" data-transferer-courriel="${id}">Transférer</button>${nonLu}<button type="button" class="btn btn-retrait" data-supprimer-courriel="${id}">Supprimer</button>`;
}

// « Déplacer vers » : un menu et un bouton (pas de changement au simple choix, WCAG 3.2.2).
function formulaireDeplacer(personne, choisi) {
  const dossiers = personne.dossiersCourriel || [];
  if (choisi.corbeille || !dossiers.length) return "";
  const origine = choisi.dossier === "envoyes" ? "Envoyés" : "Boîte de réception";
  const options = [`<option value=""${choisi.classement ? "" : " selected"}>${origine}</option>`]
    .concat(dossiers.map((dossier) => `<option value="${echapper(dossier.id)}"${choisi.classement === dossier.id ? " selected" : ""}>${echapper(dossier.nom)}</option>`))
    .join("");
  return `<form class="deplacer-courriel" data-action="deplacer-courriel" novalidate><input type="hidden" name="courriel" value="${echapper(choisi.id)}"><label for="deplacer-cible">Déplacer vers</label><select id="deplacer-cible" name="cible">${options}</select><button class="btn" type="submit">Déplacer</button></form>`;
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
  return `<form class="dossier-form" data-action="${action}" novalidate autocomplete="off">
    <input type="hidden" name="dossier" value="${echapper(dossierId)}">
    <label for="nom-dossier">${titre}</label>
    <div class="dossier-form-ligne"><input id="nom-dossier" name="nom" maxlength="${LONGUEUR_NOM_DOSSIER}" value="${echapper(valeur)}" required><button class="btn primary" type="submit">${bouton}</button><button class="btn" type="button" data-annuler-dossier>Annuler</button></div>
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
  const dossier = etat.dossier || "reception";
  const courriels = personne.courriels || [];
  const choisi = courriels.find((courriel) => courriel.id === etat.id) || null;
  const lecture = Boolean(etat.composition || choisi);
  const dossiers = [
    ["reception", "Boîte de réception"],
    ["nonlus", "Non lus"],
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
  const vide = { brouillons: "Aucun brouillon.", corbeille: "La corbeille est vide.", envoyes: "Aucun courriel envoyé." }[dossier]
    || (estDossierPerso(dossier) ? "Ce dossier est vide. Ouvrez un courriel, puis choisissez « Déplacer vers »." : "Aucun courriel.");
  let panneau = `<p class="empty-state">Choisissez un courriel.</p>`;
  if (etat.composition) panneau = formulaireCourriel(personne, etat.composition, choisi);
  else if (etat.id && !choisi) panneau = `<p class="notice">Ce courriel n’est pas dans la démo.</p>`;
  else if (choisi) {
    const fil = filCourriel(courriels, choisi).filter((courriel) => courriel.id === choisi.id || !courriel.corbeille).map((courriel) => {
      const titre = courriel.id === choisi.id ? "h2" : "h3";
      const de = `<strong>${echapper(courriel.auteurNom)}</strong> ${formaterAdresse(courriel.expediteur)}`;
      const quand = formaterDateLongue(courriel.date, courriel.heure) || formaterMoment(courriel.date, courriel.heure);
      return `<article class="courriel-message" id="courriel-${echapper(courriel.id)}"><header class="entete-courriel"><${titre}><span class="champ-libelle">Objet</span> <span class="champ-valeur">${echapper(courriel.objet)}</span></${titre}>${champCourriel("De", de)}${champCourriel("À", formaterAdresse(courriel.destinataire))}${champCourriel("Date", `<time datetime="${echapper(courriel.date)}T${echapper(courriel.heure)}">${echapper(quand)}</time>`)}</header>${corpsCourriel(courriel.texte)}${piecesJointes(courriel.pieces)}</article>`;
    }).join("");
    const avisCorbeille = choisi.corbeille ? `<p class="notice">Ce courriel est dans la corbeille.</p>` : "";
    panneau = `<div class="courriel-fil"><div class="courriel-retour"><a href="#/membre/messages/courriel">Retour aux courriels</a><div class="actions courriel-actions">${actionsLecture(choisi)}</div>${formulaireDeplacer(personne, choisi)}</div>${avisCorbeille}${fil}</div>`;
  }
  return `<div class="courriel-app${lecture ? " est-lecture" : ""}">
    <div class="courriel-barre"><button type="button" class="btn primary" data-nouveau-courriel>Nouveau courriel</button><div class="courriel-filtres" role="group" aria-label="Dossiers">${boutons}${nouveauDossier}</div><p class="meta courriel-quota">${texteQuota(etat)}</p>${gestionDossier(personne, dossier, etat.gestion)}</div>
    <div class="courriel-corps">
      <div class="courriel-liste"><label class="sr-only" for="recherche-courriel">Rechercher un courriel</label><input id="recherche-courriel" type="search" value="${echapper(etat.recherche || "")}" placeholder="Rechercher un courriel"><ul aria-label="Courriels">${lignes || `<li><p class="empty-state">${vide}</p></li>`}</ul></div>
      <div class="courriel-lecture">${panneau}</div>
    </div>
  </div>`;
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
    ? `<a href="${echapper(message.lien.href)}">${echapper(message.lien.libelle || message.lien.href)}</a>`
    : "";
  const piece = message.piece?.fichier
    ? `<button type="button" class="btn" data-ouvrir-pdf="${echapper(message.piece.fichier)}" data-pdf-titre="${echapper(message.piece.nom)}">${TROMBONE}${echapper(message.piece.nom)}</button>`
    : "";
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

/** Nouveau message, petit écran : champ « À » à pastille, contacts en liste, saisie ancrée en bas. */
function formulaireNouveauMessageMateriel(contacts, contactId) {
  const choisi = (contacts || []).find((contact) => contact.id === contactId) || null;
  const lignes = (contacts || []).map((contact) => `<md-list-item type="button" class="tel-item msg-contact" data-choisir-contact="${echapper(contact.id)}" data-contact-nom="${echapper(contact.nom)}" data-recherche="${echapper(`${contact.nom} ${contact.lien || ""} ${contact.numero || ""}`.toLocaleLowerCase("fr"))}">
      <span slot="start">${avatarMsg(contact.nom)}</span>
      <div slot="headline" class="tel-nom">${echapper(contact.nom)}</div>
      <div slot="supporting-text">${echapper(contact.lien || contact.numero || "")}</div>
    </md-list-item>`).join("");
  return `<form class="nouveau-texte msg-materiel msg-nouveau" data-action="texto-nouveau" novalidate autocomplete="off">
    <div class="msg-a">
      <label class="msg-a-etiquette" for="dest-texte">À</label>
      <div class="msg-a-champ">
        <md-chip-set class="msg-pastilles" aria-label="Destinataire"${choisi ? "" : " hidden"}>${choisi ? `<md-input-chip class="msg-pastille" label="${echapper(choisi.nom)}" remove-only></md-input-chip>` : ""}</md-chip-set>
        <input id="dest-texte" name="destinataire" value="${echapper(choisi?.nom || "")}" maxlength="80" autocomplete="off" enterkeyhint="next" placeholder="Nom ou numéro"${choisi ? " hidden" : ""}>
        <input type="hidden" name="contact" id="contact-choisi" value="${echapper(choisi?.id || "")}">
      </div>
    </div>
    <md-list class="tel-md-liste msg-contacts" aria-label="Contacts"${choisi ? " hidden" : ""}>${lignes}</md-list>
    <div class="msg-saisie">
      <label class="sr-only" for="texte-nouveau">Message</label>
      <textarea id="texte-nouveau" name="texte" rows="1" maxlength="1000" enterkeyhint="enter" placeholder="Message texte"></textarea>
      ${boutonEnvoi()}
      <span class="field-error" id="erreur-texto-nouveau" hidden></span>
    </div>
  </form>`;
}

function formulaireNouveauMessage(contacts, contactId) {
  const choisi = (contacts || []).find((contact) => contact.id === contactId) || null;
  const puces = (contacts || []).map((contact) => `<button type="button" class="puce-contact" data-choisir-contact="${echapper(contact.id)}" data-contact-nom="${echapper(contact.nom)}" aria-pressed="${contact.id === contactId ? "true" : "false"}"><strong>${echapper(contact.nom)}</strong><small>${echapper(contact.lien || contact.numero || "")}</small></button>`).join("");
  return `<form class="nouveau-texte" data-action="texto-nouveau" novalidate autocomplete="off">
    <div class="composer-barre"><h2>Nouveau message</h2><div class="actions"><button class="btn" type="button" data-fermer-texto>Annuler</button><button class="btn primary" type="submit">Envoyer</button></div></div>
    <div class="field"><label for="dest-texte">À</label><input id="dest-texte" name="destinataire" value="${echapper(choisi?.nom || "")}" maxlength="80" autocomplete="off" placeholder="Nom, numéro ou contact"><input type="hidden" name="contact" id="contact-choisi" value="${echapper(choisi?.id || "")}"></div>
    <div class="pastilles-contacts" role="group" aria-label="Contacts">${puces}</div>
    <div class="field field-corps"><label for="texte-nouveau">Message</label><textarea id="texte-nouveau" name="texte" maxlength="1000" placeholder="Écrire un message"></textarea><span class="field-error" id="erreur-texto-nouveau" hidden></span></div>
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
      <form class="msg-materiel msg-saisie" data-action="texto" novalidate><input type="hidden" name="conversation" value="${echapper(active.id)}"><label class="sr-only" for="texte-message">Message</label><textarea id="texte-message" name="texte" rows="1" maxlength="1000" autocomplete="off" enterkeyhint="enter" placeholder="Message texte"></textarea>${boutonEnvoi()}<span class="field-error" id="erreur-texto" hidden></span></form>
    </div></div>`;
  }
  const lignes = conversations.map((conversation) => {
    const dernier = dernierMessage(conversation);
    const nonLus = messagesNonLus(conversation);
    const apercu = echapper(extrait(dernier?.texte || "", 140));
    const pastille = nonLus ? `<span class="msg-pastille-non-lu">${nonLus}<span class="sr-only"> non lu${nonLus > 1 ? "s" : ""}</span></span>` : "";
    return `<md-list-item type="link" href="#/membre/messages/textos/${echapper(conversation.id)}" class="tel-item msg-conversation-item${nonLus ? " non-lu" : ""}">
      <span slot="start">${avatarMsg(conversation.nom)}</span>
      <div slot="headline" class="tel-nom">${echapper(conversation.nom)}</div>
      <div slot="supporting-text" class="msg-apercu">${apercu}</div>
      <div slot="end" class="msg-droite"><time class="msg-quand">${dernier ? echapper(formaterDateCourte(dernier.date)) : ""}</time>${pastille}</div>
    </md-list-item>`;
  }).join("");
  const corps = lignes
    ? `<md-list class="tel-md-liste msg-liste" aria-label="Conversations">${lignes}</md-list>`
    : `<p class="empty-state">Aucun message.</p>`;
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
    const apercu = echapper(extrait(dernier?.texte || "", 110));
    const badge = nonLus ? `<span class="pastille-non-lu">${nonLus}<span class="sr-only"> non lu${nonLus > 1 ? "s" : ""}</span></span>` : "";
    return `<li><a class="conversation-ligne${conversation.id === active?.id ? " active" : ""}" href="#/membre/messages/textos/${echapper(conversation.id)}"${conversation.id === active?.id ? ` aria-current="true"` : ""}><span class="avatar" aria-hidden="true">${echapper(initiales(conversation.nom))}</span><span class="conversation-nom"><strong>${echapper(conversation.nom)}</strong><time>${dernier ? echapper(formaterDateCourte(dernier.date)) : ""}</time></span><span class="conversation-bas"><small class="conversation-apercu">${apercu}</small>${badge}</span></a></li>`;
  }).join("");
  if (typeof etat === "object" && etat?.mobile) return htmlMessagerieMateriel({ conversations, active, nouveau, contacts });
  let fil = `<p class="empty-state">Choisissez une conversation, ou écrivez un nouveau message.</p>`;
  if (nouveau) fil = formulaireNouveauMessage(contacts, nouveau.contactId || "");
  else if (active) {
    const tries = [...active.messages].sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
    const bulles = tries.map((message, index) => `${separateurDate(tries[index - 1], message)}${bulle(message)}`).join("");
    const detail = [active.lien, active.numero].filter(Boolean).join(" · ");
    fil = `<div class="fil-texte"><p class="courriel-retour"><a href="#/membre/messages/textos">Retour aux messages</a></p><header class="fil-entete"><h2>${echapper(active.nom)}</h2>${detail ? `<p class="meta">${echapper(detail)}</p>` : ""}</header><div class="bulles">${bulles}</div>
      <form class="saisie-texte" data-action="texto" novalidate><input type="hidden" name="conversation" value="${echapper(active.id)}"><label class="sr-only" for="texte-message">Message</label><textarea id="texte-message" name="texte" rows="2" maxlength="1000" autocomplete="off" placeholder="Écrire un message"></textarea><button class="btn primary" type="submit">Envoyer</button><span class="field-error" id="erreur-texto" hidden></span></form></div>`;
  }
  const ouvert = Boolean(active || nouveau);
  return `<div class="messagerie-cadre"><div class="messagerie-app${ouvert ? " est-lecture" : ""}"><div class="conversations-colonne"><div class="messagerie-outils"><button type="button" class="btn primary" data-nouveau-texto aria-pressed="${nouveau ? "true" : "false"}">Nouveau message</button></div><ul class="conversations" aria-label="Conversations">${lignes || `<li><p class="empty-state">Aucun message.</p></li>`}</ul></div><div class="fil-zone">${fil}</div></div></div>`;
}

const CONTEXTES_NOTE = {
  "note-rappel": "À apporter à la convocation de la Clinique du Quai.",
  "note-logement": "Dossier transmis à l’office. Aucune offre confirmée.",
  "note-suivi": "Rencontre à la Maison des Berges, bureau 2.",
};

function contexteNote(note) {
  const texte = note?.contexte || CONTEXTES_NOTE[note?.id] || "";
  if (!texte) return "";
  return `<p class="meta note-contexte">${echapper(texte)}</p>`;
}

export function htmlNotes({ personne, role, notes, privees, recherche, selection, brouillon, choixPersonne }) {
  const question = String(recherche || "").trim().toLocaleLowerCase("fr");
  const visibles = notes.filter((note) => {
    if (!question) return true;
    return `${note.titre} ${note.texte}`.toLocaleLowerCase("fr").includes(question);
  });
  const lignes = visibles.map((note) => `<li><button type="button" class="note-ligne${note.id === selection ? " active" : ""}" data-note="${echapper(note.id)}" aria-pressed="${note.id === selection ? "true" : "false"}"><strong>${echapper(note.titre || "Sans titre")}${note.epingle ? " · Épinglée" : ""}</strong><small>${echapper(formaterMoment(note.date, note.heure))}${note.categorie ? ` · ${echapper(note.categorie)}` : ""}</small><span>${echapper(extrait(note.texte, 80))}</span></button></li>`).join("");
  const caches = role === "intervenant"
    ? privees.map((note) => `<li class="note-privee"><span>Note privée · ${echapper(formaterMoment(note.date, note.heure))}</span><button type="button" class="btn" data-demander-acces="note" data-element-id="${echapper(note.id)}" data-personne="${echapper(personne.id)}">Demander l’accès</button></li>`).join("")
    : "";
  const note = notes.find((item) => item.id === selection) || null;
  const lectureSeule = role === "intervenant" && note && note.auteur !== "intervenant";
  const titre = brouillon ? "" : (note?.titre || "");
  const texte = brouillon ? "" : (note?.texte || "");
  const partage = role === "membre" && note && !brouillon ? htmlControlesPartage(personne, note, "note") : "";
  const badge = lectureSeule ? htmlBadgesPartage(personne, note) : "";
  const actions = lectureSeule || (!note && !brouillon)
    ? ""
    : `<div class="actions">${note && !brouillon ? `<button type="button" class="btn" data-epingler-note="${echapper(note.id)}" data-epingle="${note.epingle ? "non" : "oui"}">${note.epingle ? "Désépingler" : "Épingler"}</button><button type="button" class="btn" data-supprimer-note="${echapper(note.id)}">Supprimer</button>` : ""}<button class="btn primary" type="submit">Enregistrer</button></div>`;
  const editeur = lectureSeule
    ? `<article class="note-lecture"><h2>${echapper(note.titre || "Sans titre")}</h2>${badge}${contexteNote(note)}<p class="texte-libre">${echapper(note.texte)}</p><p class="meta">${echapper(formaterMoment(note.date, note.heure))}</p></article>`
    : `<form class="note-editeur" data-action="note" novalidate><input type="hidden" name="id" value="${brouillon ? "" : echapper(note?.id || "")}">${htmlCases({ nom: "categorie", legende: "Catégorie", options: CHOIX.notes })}${contexteNote(note)}<div class="field"><label for="note-titre">Titre <span class="meta">(facultatif)</span></label><input id="note-titre" name="titre" maxlength="120" value="${echapper(titre)}"></div><div class="field"><label for="note-texte">Texte</label><textarea id="note-texte" name="texte" maxlength="4000">${echapper(texte)}</textarea><span class="field-error" id="erreur-note" hidden></span></div>${partage}${actions}</form>`;
  return `<div class="notes-app"><div class="notes-liste">${choixPersonne || ""}<div class="notes-outils"><label class="sr-only" for="recherche-notes">Rechercher</label><input id="recherche-notes" type="search" value="${echapper(recherche || "")}" placeholder="Rechercher"><button type="button" class="btn primary" data-nouvelle-note>Nouvelle note</button></div><ul>${lignes}${caches || (!lignes ? `<li><p class="empty-state">Aucune note.</p></li>` : "")}</ul></div><div class="notes-detail">${note || brouillon ? editeur : `<p class="empty-state">Choisissez une note.</p>`}</div></div>`;
}

export function htmlPlanifier(role, personnesHtml) {
  const personne = role === "intervenant"
    ? `<div class="field"><label for="rdv-personne">Personne</label><select id="rdv-personne" name="personne">${personnesHtml}</select></div>`
    : "";
  return `<form class="panel" id="planifier-rencontre" data-action="rendezvous" novalidate>
    <h2>Planifier une rencontre</h2>
    ${personne}
    ${htmlCases({ nom: "categorie", legende: "Type de rencontre", options: CHOIX.rencontres, obligatoire: false })}
    <div class="field"><label for="rdv-objet">Titre <span class="meta">(facultatif si un type est coché)</span></label><input id="rdv-objet" name="objet" maxlength="120"></div>
    <div class="grille-formulaire">
      <div class="field"><label for="rdv-date">Date</label><input id="rdv-date" name="date" type="date"></div>
      <div class="field"><label for="rdv-heure">Heure</label><input id="rdv-heure" name="heure" type="time" value="10:00"></div>
      <div class="field"><label for="rdv-duree">Durée</label><select id="rdv-duree" name="duree"><option value="30">30 min</option><option value="60" selected>60 min</option><option value="90">90 min</option></select></div>
    </div>
    <div class="field"><label for="rdv-participant">Participant ou service</label><input id="rdv-participant" name="participant" maxlength="120"></div>
    <label class="ligne-choix"><input type="checkbox" name="visio"> Ajouter une rencontre vidéo</label>
    <span class="field-error" id="erreur-rdv" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Planifier une rencontre</button></div>
  </form>`;
}

export function htmlVisio(evenement) {
  if (!evenement?.visio) return "";
  const url = echapper(evenement.visio);
  return `<div class="actions visio-ligne"><button type="button" class="btn primary" data-rejoindre data-visio-url="${url}" data-visio-titre="${echapper(evenement.titre)}">Rejoindre la rencontre</button></div>`;
}

export function htmlIdentite(etat, maintenant) {
  if (!etat.ouvert) {
    return `<div class="actions"><button type="button" class="btn" data-ouvrir-identite>Ajouter une pièce d’identité (code QR)</button></div>`;
  }
  if (etat.etape === 1 || etat.etape === 2) {
    const face = etat.etape === 1 ? "Recto" : "Verso";
    const image = etat.etape === 1 ? etat.recto : etat.verso;
    return `<section class="identite-qr" id="identite"><h2>${face}</h2><div class="cadre-piece">${image ? `<img src="${image}" alt="Aperçu ${face}">` : `<span>${face}</span>`}</div><div class="field"><label class="btn choix-fichier-bouton" for="photo-identite">Choisir une image<input id="photo-identite" class="choix-fichier-input" type="file" accept="image/*"></label><button type="button" class="btn" data-specimen-identite="${face.toLowerCase()}">Utiliser l’image de démonstration</button></div><div class="actions"><button type="button" class="btn" data-identite-retour>Retour</button><button type="button" class="btn primary" data-identite-suite ${image ? "" : "disabled"}>Continuer</button></div></section>`;
  }
  if (etat.etape === 3) {
    return `<section class="identite-qr" id="identite"><h2>Transfert</h2><div class="identite-apercus"><img src="${etat.recto}" alt="Recto"><img src="${etat.verso}" alt="Verso"></div><div class="actions"><button type="button" class="btn" data-identite-retour>Retour</button><button type="button" class="btn primary" data-identite-confirmer>Confirmer le transfert</button></div></section>`;
  }
  const decompte = texteDecompte(etat.jeton, maintenant);
  const code = etat.jeton?.jeton ? svgQr(chargeUtileJeton(etat.jeton.jeton)) : "";
  return `<section class="identite-qr" id="identite"><h2>Ajouter une pièce d’identité (code QR)</h2><p class="decompte" data-decompte>${decompte}</p>${code}<ul class="garanties"><li>Aucune copie dans la galerie du téléphone</li><li>Retrait des métadonnées</li><li>Chiffrement avant transfert</li><li>Destruction immédiate du jeton</li></ul><div class="actions"><button type="button" class="btn" data-fermer-identite>Fermer</button><button type="button" class="btn primary" data-simuler-identite>Simuler la capture sur téléphone</button></div></section>`;
}
