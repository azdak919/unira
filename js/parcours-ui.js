/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Écrans du parcours : cartes par domaine, frise, questions tracées, sources de l’échelle.
   Aucune couleur ne porte seule une information : chaque stade est écrit en toutes lettres. */

import { deLOrganisme, echapper, formaterAvecArticle, formaterDateLongue, formaterMoment } from "./texte.js";
import { htmlSourcesParcours } from "./sources-mention.js";
import {
  DOMAINES,
  ECHELLE_RESSENTI,
  LONGUEURS,
  MODELES_QUESTIONS,
  STADES,
  TYPES_QUESTION,
  domaine,
  domainesSuivis,
  frise,
  historiqueDomaine,
  organismesPartageables,
  prochainesEtapes,
  propositionEnAttente,
  questionsEnAttente,
  questionsTraitees,
  stade,
  stadeActuel,
  texteSens,
} from "./parcours.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

const SENS = {
  debut: "Premier repère",
  avance: "Avance",
  recul: "Retour en arrière",
  pareil: "Même stade",
};

export const ROUTE_ECHELLE = "parcours/echelle";

function sansNumero(nom) {
  return echapper(nom);
}

/** Guillemets typographiques collés au mot par une espace insécable. */
function entreGuillemets(texte) {
  return `« ${echapper(texte)} »`;
}

/** Ligne de progression : cinq segments pleins jusqu’au stade, et le nom du stade à côté (pas seulement la couleur). */
export function htmlLigne(stadeId) {
  const n = Number(stadeId) || 0;
  const segments = STADES.map((item) => `<span class="parcours-segment${item.id <= n ? " atteint" : ""}${item.id === n ? " actuel" : ""}"></span>`).join("");
  return `<div class="parcours-ligne" data-stade="${n}" aria-hidden="true">${segments}</div>`;
}

function descriptionLigne(n) {
  if (!n) return "Aucun stade noté pour le moment.";
  const noms = STADES.map((item) => (item.id === n ? `${item.nom} (stade actuel)` : item.nom)).join(", ");
  return `Stades, du plus urgent au plus stable : ${noms}.`;
}

function qui(par) {
  if (!par) return "";
  return par.role === "membre" ? "vous" : par.nom;
}

function phraseValidation(entree, role) {
  const source = entree.source?.type;
  const auteur = entree.par || {};
  if (role === "membre") {
    if (source === "proposition") return `Proposé par ${auteur.nom}, accepté par vous`;
    if (source === "bilan") return `Fait avec ${auteur.nom}`;
    if (source === "reponse") return "À partir de votre réponse";
    return "Noté par vous";
  }
  if (source === "proposition") return `Proposé par ${auteur.nom}, accepté par ${entree.validePar}`;
  if (source === "bilan") return `Bilan avec ${auteur.nom}, validé par ${entree.validePar}`;
  if (source === "reponse") return `D’après une réponse de ${entree.validePar}`;
  return `Noté par ${entree.validePar}`;
}

function changementRecent(liste) {
  const derniere = liste[liste.length - 1];
  if (!derniere) return "";
  if (derniere.sens === "debut") return `<p class="meta parcours-depuis">Depuis ${echapper(formaterAvecArticle(derniere.date))}</p>`;
  const verbe = derniere.sens === "recul" ? "Retour depuis" : "Avant";
  return `<p class="meta parcours-depuis">Depuis ${echapper(formaterAvecArticle(derniere.date))} · ${verbe} ${entreGuillemets(stade(derniere.de).nom)}</p>`;
}

function radiosStades(nom, actuel, prefixe, avecSens = true) {
  return STADES.map((item) => `<label class="ligne-choix ligne-stade"><input type="radio" name="${nom}" value="${item.id}"${item.id === actuel ? " disabled" : ""}> <span><strong>${echapper(item.nom)}</strong>${item.id === actuel ? ` <span class="indice">(stade actuel)</span>` : ""}${avecSens ? `<span class="meta">${echapper(item.sens)}</span>` : ""}</span></label>`).join("")
    + `<input type="hidden" name="prefixe" value="${echapper(prefixe)}">`;
}

function formulaireStade(d, actuel, options) {
  const { role, personneId, prenom, enAttente } = options;
  const id = `stade-${role}-${d.id}`;
  if (role === "intervenant") {
    if (enAttente) return `<p class="parcours-attente"><span class="pill pill-recue">Proposition envoyée</span> <span class="meta">${echapper(prenom)} n’a pas encore répondu : ${entreGuillemets(stade(enAttente.proposition.vers).nom)}.</span></p>`;
    return `<details class="doc-details parcours-modifier">
      <summary>Proposer un changement</summary>
      <form class="parcours-form" data-action="parcours-proposer" novalidate ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="personne" value="${echapper(personneId)}">
        <input type="hidden" name="domaine" value="${echapper(d.id)}">
        <fieldset class="choix-groupe"><legend>Nouveau stade</legend><div class="choix-cases">${radiosStades("stade", actuel, id, false)}</div></fieldset>
        <div class="field"><label for="${id}-motif">Pourquoi <span class="indice">(${echapper(prenom)} le lira)</span></label><input id="${id}-motif" name="motif" maxlength="${LONGUEURS.contexte}" ${SANS_GESTIONNAIRE}></div>
        <p class="field-error" id="${id}-erreur" hidden></p>
        <div class="actions"><button type="submit" class="btn primary">Envoyer pour accord</button></div>
        <p class="meta">Rien ne change tant que ${echapper(prenom)} n’a pas dit oui.</p>
      </form>
    </details>`;
  }
  return `<details class="doc-details parcours-modifier">
    <summary>Mettre à jour</summary>
    <form class="parcours-form" data-action="parcours-placer" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="domaine" value="${echapper(d.id)}">
      <fieldset class="choix-groupe"><legend>Où en êtes-vous ?</legend><div class="choix-cases">${radiosStades("stade", actuel, id)}</div></fieldset>
      <div class="field"><label for="${id}-note"><span class="intitule">Un mot, si vous voulez <span class="aide">Facultatif</span></span></label><input id="${id}-note" name="note" maxlength="${LONGUEURS.note}" ${SANS_GESTIONNAIRE}></div>
      <p class="field-error" id="${id}-erreur" hidden></p>
      <div class="actions"><button type="submit" class="btn primary">Enregistrer</button></div>
    </form>
  </details>`;
}

export function htmlCarteDomaine(personne, d, options) {
  const { stade: n } = stadeActuel(personne, d.id);
  const liste = historiqueDomaine(personne, d.id);
  const s = stade(n);
  const enAttente = propositionEnAttente(personne, d.id);
  const etapes = prochainesEtapes(d.id, n).map((texte) => `<li>${echapper(texte)}</li>`).join("");
  const titreId = `domaine-${options.role}-${d.id}`;
  const attenteMembre = options.role === "membre" && enAttente
    ? `<p class="parcours-attente"><span class="pill pill-recue">Proposition à regarder</span> <a href="#question-${echapper(enAttente.id)}">Voir</a></p>`
    : "";
  return `<article class="panel parcours-carte" aria-labelledby="${titreId}" data-domaine="${echapper(d.id)}">
    <h3 id="${titreId}">${echapper(d.nom)}</h3>
    <p class="parcours-stade"><strong>${sansNumero(s.nom)}</strong></p>
    ${htmlLigne(n)}
    <p class="sr-only">${echapper(descriptionLigne(n))}</p>
    <p class="parcours-sens">${echapper(texteSens(s, options.role))}</p>
    ${changementRecent(liste)}
    ${d.note ? `<p class="meta parcours-note">${echapper(d.note)}</p>` : ""}
    <div class="parcours-etapes">
      <p class="etiquette">Prochaines étapes possibles</p>
      <ul>${etapes}</ul>
    </div>
    ${attenteMembre}
    ${formulaireStade(d, n, { ...options, enAttente })}
    ${htmlSourcesParcours(personne, d.id, {
      visible: options.mentionsSources !== false,
      cheminEchelle: options.role === "intervenant" ? "#/intervenant/parcours/echelle" : "#/membre/parcours/echelle",
    })}
  </article>`;
}

export function htmlLegende(role = "membre") {
  const items = STADES.map((item) => `<li><span class="parcours-legende-marque" data-stade="${item.id}" aria-hidden="true"></span><span><strong>${echapper(item.nom)}</strong> <span class="meta">${echapper(texteSens(item, role))}</span></span></li>`).join("");
  return `<details class="panel replie parcours-legende">
    <summary>Les cinq stades</summary>
    <div class="replie-corps">
      <ol class="parcours-legende-liste">${items}</ol>
      <p class="meta">Un stade décrit la situation du moment, pas la personne. Il peut avancer ou reculer : les deux font partie du chemin.</p>
    </div>
  </details>`;
}

export function htmlFrise(personne, options = {}) {
  const { role = "membre", limite = 8 } = options;
  const entrees = frise(personne);
  if (!entrees.length) return `<p class="empty-state">Aucun changement noté pour le moment.</p>`;
  const ligne = (entree) => {
    const d = domaine(entree.domaine);
    const passage = entree.sens === "debut"
      ? entreGuillemets(stade(entree.stade).nom)
      : `${entreGuillemets(stade(entree.de).nom)} → ${entreGuillemets(stade(entree.stade).nom)}`;
    return `<li class="frise-point" data-sens="${entree.sens}">
      <span class="frise-marque" aria-hidden="true"></span>
      <div class="frise-corps">
        <p class="frise-quand">${echapper(formaterDateLongue(entree.date))}</p>
        <p class="frise-quoi"><strong>${echapper(d?.nom || "")}</strong> · <span class="frise-sens">${SENS[entree.sens]}</span></p>
        <p class="frise-passage">${passage}</p>
        ${entree.note ? `<p class="frise-note">${echapper(entree.note)}</p>` : ""}
        <p class="meta">${echapper(phraseValidation(entree, role))}</p>
      </div>
    </li>`;
  };
  const visibles = entrees.slice(0, limite).map(ligne).join("");
  const reste = entrees.slice(limite);
  const suite = reste.length
    ? `<details class="replie frise-suite"><summary>${reste.length} changement${reste.length > 1 ? "s" : ""} plus ancien${reste.length > 1 ? "s" : ""}</summary><ol class="frise">${reste.map(ligne).join("")}</ol></details>`
    : "";
  return `<ol class="frise">${visibles}</ol>${suite}`;
}

function champsReponse(question) {
  const nom = `q-${question.id}`;
  if (question.type === "texte") {
    return `<div class="field"><label for="${nom}-texte">Votre réponse</label><input id="${nom}-texte" name="texte" maxlength="${LONGUEURS.texte}" ${SANS_GESTIONNAIRE}></div>`;
  }
  if (question.type === "echelle") {
    const points = question.options.map((option) => `<label class="echelle-point"><input type="radio" name="${nom}" value="${echapper(option.id)}"><span>${echapper(option.libelle)}</span></label>`).join("");
    return `<fieldset class="choix-groupe echelle-groupe"><legend class="sr-only">${echapper(question.titre)}</legend><div class="echelle-points">${points}</div></fieldset>`;
  }
  const genre = question.type === "multiple" ? "checkbox" : "radio";
  const cases = question.options.map((option) => `<label class="ligne-choix"><input type="${genre}" name="${nom}" value="${echapper(option.id)}" ${SANS_GESTIONNAIRE}> ${echapper(option.libelle)}</label>`).join("");
  const autre = question.autre
    ? `<label class="ligne-choix"><input type="${genre}" name="${nom}" value="autre" data-choix-autre="${nom}" ${SANS_GESTIONNAIRE}> Autre</label>`
    : "";
  const precision = question.autre
    ? `<div class="field choix-precision" data-precision-pour="${nom}" hidden><label for="${nom}-precision">Précision</label><input id="${nom}-precision" name="${nom}-precision" maxlength="${LONGUEURS.precision}" ${SANS_GESTIONNAIRE}></div>`
    : "";
  const consigne = question.type === "multiple" ? "Cochez tout ce qui s’applique." : "Un seul choix.";
  return `<fieldset class="choix-groupe" data-choix="${nom}"><legend class="sr-only">${echapper(question.titre)}</legend><p class="meta">${consigne}</p><div class="choix-cases">${cases}${autre}</div>${precision}</fieldset>`;
}

function enteteQuestion(question) {
  const d = domaine(question.domaine);
  const genre = question.type === "stade" ? "Proposition" : "Question";
  return `<p class="kicker parcours-de">${genre} de ${echapper(question.auteur?.nom || "l’équipe")} · ${echapper(question.auteur?.organisme || "")} · ${echapper(formaterMoment(question.date))}</p>
    ${d ? `<p class="parcours-domaine-etiquette">${echapper(d.nom)}</p>` : ""}`;
}

/** Une question ou une proposition dans les choix à faire de la personne. */
export function htmlQuestionMembre(question, personne) {
  const id = `question-${question.id}`;
  const erreur = `${id}-erreur`;
  if (question.type === "stade") {
    const p = question.proposition;
    const radios = STADES.filter((item) => item.id !== p.vers).map((item) => `<label class="ligne-choix"><input type="radio" name="stade" value="${item.id}"> ${echapper(item.nom)}</label>`).join("");
    return `<article class="panel parcours-question" id="${id}" aria-labelledby="${id}-titre">
      <form class="parcours-form" data-action="parcours-repondre" novalidate ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="question" value="${echapper(question.id)}">
        ${enteteQuestion(question)}
        <h3 id="${id}-titre">Passer à ${entreGuillemets(stade(p.vers).nom)} ?</h3>
        <p class="meta">Aujourd’hui : ${entreGuillemets(stade(stadeActuel(personne, p.domaine).stade).nom)}. ${entreGuillemets(stade(p.vers).nom)} veut dire : ${echapper(texteSens(stade(p.vers), "membre").charAt(0).toLocaleLowerCase("fr-CA") + texteSens(stade(p.vers), "membre").slice(1))}</p>
        ${question.contexte ? `<p class="parcours-contexte">${echapper(question.contexte)}</p>` : ""}
        <fieldset class="choix-groupe" data-choix="decision-${echapper(question.id)}"><legend class="sr-only">Votre réponse</legend><div class="choix-cases">
          <label class="ligne-choix"><input type="radio" name="decision" value="oui"> Oui, c’est juste</label>
          <label class="ligne-choix"><input type="radio" name="decision" value="autre" data-choix-autre="decision-${echapper(question.id)}"> Pas tout à fait</label>
          <label class="ligne-choix"><input type="radio" name="decision" value="non"> Non, pas pour le moment</label>
        </div>
        <div class="choix-precision" data-precision-pour="decision-${echapper(question.id)}" hidden><fieldset class="choix-groupe"><legend>Plutôt</legend><div class="choix-cases">${radios}</div></fieldset></div>
        </fieldset>
        <p class="field-error" id="${erreur}" hidden></p>
        <div class="actions"><button type="submit" class="btn primary">Envoyer ma réponse</button></div>
      </form>
    </article>`;
  }
  const majPossible = question.type === "unique" && question.domaine && question.options.some((option) => option.stade);
  const maj = majPossible
    ? `<label class="ligne-choix parcours-maj"><input type="checkbox" name="majParcours" value="1" checked> Mettre aussi à jour mon parcours (${echapper(domaine(question.domaine)?.nom || "")})</label>`
    : "";
  return `<article class="panel parcours-question" id="${id}" aria-labelledby="${id}-titre">
    <form class="parcours-form" data-action="parcours-repondre" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="question" value="${echapper(question.id)}">
      ${enteteQuestion(question)}
      <h3 id="${id}-titre">${echapper(question.titre)}</h3>
      ${question.contexte ? `<p class="parcours-contexte">${echapper(question.contexte)}</p>` : ""}
      ${champsReponse(question)}
      ${maj}
      <p class="field-error" id="${erreur}" hidden></p>
      <div class="actions">
        <button type="submit" class="btn primary">Envoyer ma réponse</button>
        <button type="button" class="btn btn-discret" data-parcours-decliner="${echapper(question.id)}">Je préfère ne pas répondre</button>
      </div>
    </form>
  </article>`;
}

/** Questions déjà traitées : la trace qui évite de rebâtir le dossier. */
export function htmlHistoriqueQuestions(personne, options = {}) {
  const { role = "membre", limite = 6 } = options;
  const liste = questionsTraitees(personne);
  if (!liste.length) return `<p class="empty-state">Aucune réponse pour le moment.</p>`;
  const ligne = (question) => {
    const d = domaine(question.domaine);
    const titre = question.type === "stade" ? `${d?.nom || ""} : « ${stade(question.proposition?.vers).nom} » ?` : question.titre;
    const sans = question.statut === "sans-reponse";
    // Une ligne courte : qui a posé la question, et quand. L’organisme seulement s’il n’est pas le nôtre.
    const organisme = role === "intervenant" && question.auteur?.organisme && question.auteur.organisme !== options.organisme
      ? `, ${deLOrganisme(question.auteur.organisme)}` : "";
    const auteur = `${question.auteur?.nom || "L’équipe"}${organisme}`;
    const libelles = Array.isArray(question.reponse?.libelles) && question.reponse.libelles.length > 1 ? question.reponse.libelles.join(" · ") : "";
    const texteReponse = sans ? (role === "membre" ? "Vous avez préféré ne pas répondre." : "A préféré ne pas répondre.") : (libelles || question.reponse?.texte || "");
    return `<li class="qr-ligne">
      <p class="qr-titre"><strong>${echapper(titre)}</strong></p>
      <p class="qr-reponse${sans ? " qr-sans" : ""}">${sans ? "" : `<span class="sr-only">Réponse : </span>`}${echapper(texteReponse)}</p>
      <p class="meta">${echapper(auteur)} · ${echapper(formaterMoment(question.reponse?.date || question.date))}</p>
    </li>`;
  };
  const visibles = liste.slice(0, limite).map(ligne).join("");
  const reste = liste.slice(limite);
  return `<ul class="qr-liste">${visibles}</ul>${reste.length ? `<details class="replie"><summary>${reste.length} plus ancienne${reste.length > 1 ? "s" : ""}</summary><ul class="qr-liste">${reste.map(ligne).join("")}</ul></details>` : ""}`;
}

export function htmlAttenteIntervenant(personne) {
  const liste = questionsEnAttente(personne);
  if (!liste.length) return "";
  const lignes = liste.map((question) => {
    const titre = question.type === "stade" ? `${domaine(question.domaine)?.nom} : « ${stade(question.proposition.vers).nom} » ?` : question.titre;
    return `<li><span><strong>${echapper(titre)}</strong><span class="meta">Envoyée ${echapper(formaterAvecArticle(question.date, question.heure))}</span></span><button type="button" class="btn btn-discret" data-parcours-retirer="${echapper(question.id)}" data-personne="${echapper(personne.id)}">Retirer</button></li>`;
  }).join("");
  return `<ul class="parcours-attentes">${lignes}</ul>`;
}

export function htmlComposer(personne) {
  const prenom = personne.prenom || "la personne";
  const modeles = MODELES_QUESTIONS.map((modele) => `<option value="${echapper(modele.id)}">${echapper(modele.nom)}</option>`).join("");
  const types = TYPES_QUESTION.map(([id, libelle], index) => `<label class="ligne-choix"><input type="radio" name="type" value="${id}"${index === 0 ? " checked" : ""}> ${echapper(libelle)}</label>`).join("");
  const domaines = domainesSuivis(personne).map((d) => `<option value="${echapper(d.id)}">${echapper(d.nom)}</option>`).join("");
  return `<form class="panel parcours-composer" id="parcours-composer" data-action="parcours-question" novalidate aria-labelledby="parcours-questions-titre" ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(personne.id)}">
    <div class="field"><label for="parcours-modele">Question</label><select id="parcours-modele" name="modele" ${SANS_GESTIONNAIRE}><option value="">Question libre</option>${modeles}</select></div>
    <div class="parcours-apercu" data-zone-apercu hidden>
      <p class="parcours-apercu-choix" data-apercu-choix></p>
      <button type="button" class="btn btn-discret" data-parcours-modifier>Modifier</button>
    </div>
    <div class="parcours-detail" data-zone-detail>
      <div class="field"><label for="parcours-titre" class="sr-only">Texte de la question</label><input id="parcours-titre" name="titre" maxlength="${LONGUEURS.titre}" placeholder="Votre question" aria-label="Texte de la question" required ${SANS_GESTIONNAIRE}></div>
      <fieldset class="choix-groupe parcours-types"><legend>Type de réponse</legend><div class="choix-cases choix-ligne">${types}</div></fieldset>
      <div class="field" data-zone-options><label for="parcours-options">Choix de réponse <span class="indice">(un par ligne)</span></label><textarea id="parcours-options" name="options" rows="5" ${SANS_GESTIONNAIRE}></textarea></div>
      <label class="ligne-choix" data-zone-autre><input type="checkbox" name="autre" value="1" checked> Ajouter « Autre » avec un champ pour préciser</label>
      <div class="grille-formulaire">
        <div class="field"><label for="parcours-domaine"><span class="intitule">Domaine du parcours <span class="aide">Facultatif</span></span></label><select id="parcours-domaine" name="domaine" ${SANS_GESTIONNAIRE}><option value="">Aucun</option>${domaines}</select></div>
        <div class="field"><label for="parcours-contexte">Pourquoi vous demandez <span class="indice">(${echapper(prenom)} le lira)</span></label><input id="parcours-contexte" name="contexte" maxlength="${LONGUEURS.contexte}" ${SANS_GESTIONNAIRE}></div>
      </div>
    </div>
    <p class="field-error" id="parcours-composer-erreur" hidden></p>
    <div class="actions"><button type="submit" class="btn primary">Envoyer à ${echapper(prenom)}</button></div>
  </form>`;
}

/** Remplit le formulaire à partir d’un modèle (côté navigateur). */
export function appliquerModele(form, modeleId) {
  const modele = MODELES_QUESTIONS.find((item) => item.id === modeleId);
  if (!form) return null;
  const champ = (nom) => form.elements.namedItem(nom);
  if (!modele) {
    champ("titre").value = "";
    champ("options").value = "";
    champ("contexte").value = "";
    champ("domaine").value = "";
    basculerTypeComposer(form);
    montrerDetailComposer(form, true);
    return null;
  }
  for (const radio of form.querySelectorAll("input[name=type]")) radio.checked = radio.value === modele.type;
  champ("titre").value = modele.titre;
  champ("options").value = modele.options.map(([libelle]) => libelle).join("\n");
  champ("contexte").value = modele.contexte;
  const select = champ("domaine");
  select.value = [...select.options].some((option) => option.value === modele.domaine) ? modele.domaine : "";
  champ("autre").checked = modele.autre;
  basculerTypeComposer(form);
  // Un modèle remplit tout : on montre ses choix ; le détail s’ouvre au besoin, avec « Modifier ».
  const apercu = form.querySelector("[data-apercu-choix]");
  if (apercu) apercu.textContent = modele.type === "texte" ? "Réponse libre" : modele.options.map(([libelle]) => libelle).join(" · ");
  montrerDetailComposer(form, false);
  return modele;
}

/** Montre le détail modifiable (question libre, ou « Modifier ») ou l’aperçu du modèle. */
export function montrerDetailComposer(form, detail) {
  const zone = form?.querySelector("[data-zone-detail]");
  const apercu = form?.querySelector("[data-zone-apercu]");
  if (zone) zone.hidden = !detail;
  if (apercu) apercu.hidden = detail;
}

export function basculerTypeComposer(form) {
  const type = form?.querySelector("input[name=type]:checked")?.value || "multiple";
  const options = form?.querySelector("[data-zone-options]");
  const autre = form?.querySelector("[data-zone-autre]");
  if (options) options.hidden = type === "texte";
  if (autre) autre.hidden = type !== "multiple" && type !== "unique";
  const zone = form?.elements.namedItem("options");
  if (type === "echelle" && zone && !zone.value.trim()) zone.value = ECHELLE_RESSENTI.join("\n");
  return type;
}

export function htmlPartage(personne) {
  const organismes = organismesPartageables(personne);
  const partage = personne.parcours?.partage || [];
  const lignes = organismes.map((nom) => `<label class="ligne-choix"><input type="checkbox" data-parcours-partage="${echapper(nom)}"${partage.includes(nom) ? " checked" : ""}> <span><strong>${echapper(nom)}</strong><span class="meta">Peut voir votre parcours et vous poser des questions.</span></span></label>`).join("");
  return `<section class="panel parcours-reglage" aria-labelledby="parcours-partage-titre">
    <h2 id="parcours-partage-titre">Qui voit mon parcours</h2>
    ${lignes ? `<div class="choix-cases">${lignes}</div>` : `<p class="meta">Aucun organisme n’a d’accès actif. Votre parcours reste à vous.</p>`}
    <p class="meta">Vous pouvez retirer un partage à tout moment. Ce qui a déjà été répondu reste dans votre dossier.</p>
  </section>`;
}

export function htmlDomainesSuivis(personne) {
  const suivis = (personne.parcours?.domainesSuivis) || domainesSuivis(personne).map((d) => d.id);
  const cases = DOMAINES.map((d) => `<label class="ligne-choix"><input type="checkbox" name="domaines" value="${echapper(d.id)}"${suivis.includes(d.id) ? " checked" : ""}> <span>${echapper(d.nom)}<span class="meta">${echapper(d.couvre)}</span></span></label>`).join("");
  return `<details class="panel replie parcours-reglage">
    <summary>Choisir les domaines suivis</summary>
    <form class="replie-corps parcours-form" data-action="parcours-domaines" novalidate ${SANS_GESTIONNAIRE}>
      <div class="choix-cases">${cases}</div>
      <p class="field-error" id="parcours-domaines-erreur" hidden></p>
      <div class="actions"><button type="submit" class="btn primary">Enregistrer</button></div>
      <p class="meta">Un domaine retiré n’apparaît plus, ni pour vous ni pour l’équipe. Son historique est gardé.</p>
    </form>
  </details>`;
}

export function htmlCartes(personne, options) {
  return `<div class="parcours-grille cartes-maconnerie">${domainesSuivis(personne).map((d) => htmlCarteDomaine(personne, d, options)).join("")}</div>`;
}

export function htmlPrincipes(lienEchelle) {
  return `<p class="parcours-principes">Pas de note ni de pourcentage : un mot par domaine, qui peut avancer ou reculer. Aucun domaine n’en débloque un autre. <a href="${lienEchelle}">Sur quoi repose cette échelle</a></p>`;
}

export const SOURCES = [
  {
    titre: "Outcomes Star et Homelessness Star",
    ref: "MacKeith, J. (2011). The development of the Outcomes Star: a participatory approach to assessment and outcome measurement. Housing, Care and Support, 14(3), 98-106.",
    lien: "https://doi.org/10.1108/14608791111199778",
    apport: "L’idée d’une carte par domaine, remplie avec la personne, et d’un chemin de changement en cinq étapes. Les libellés de l’Outcomes Star sont protégés : Unira ne les reprend pas.",
  },
  {
    titre: "Homelessness Star (Triangle Consulting)",
    ref: "Triangle Consulting Social Enterprise et London Housing Foundation. Homelessness Star : dix domaines et un parcours de changement en cinq étapes.",
    lien: "https://outcomesstar.com.au/getting-started/see-the-stars/homelessness-star/",
    apport: "La liste des domaines de vie en itinérance. Unira écarte le domaine « motivation », qui juge la personne plutôt que sa situation.",
  },
  {
    titre: "Une lecture critique de l’Outcomes Star",
    ref: "Johnson, G. et Pleace, N. (2016). How do we measure success in homelessness services? Critically assessing the rise of the Homelessness Outcomes Star. European Journal of Homelessness, 10(1), 31-51.",
    lien: "https://www.feantsa.org/files/Observatory/Journals/Volume-10/v10-1/10-1_article_2.pdf",
    apport: "Pourquoi Unira n’additionne jamais les domaines et ne calcule aucun score : l’outil sert à suivre une personne, pas à classer les gens ni les organismes.",
  },
  {
    titre: "Self-Sufficiency Matrix",
    ref: "Fassaert, T., Lauriks, S., van de Weerd, S. et coll. (2014). Psychometric properties of the Dutch version of the Self-Sufficiency Matrix (SSM-D). Community Mental Health Journal, 50(5), 583-590.",
    lien: "https://doi.org/10.1007/s10597-013-9683-6",
    apport: "Une échelle en cinq niveaux qui va de la crise à la stabilité, par domaine (logement, revenu, justice, santé, réseau…). Les stades d’Unira décrivent ainsi la situation, pas la volonté.",
  },
  {
    titre: "Modèle transthéorique du changement",
    ref: "Prochaska, J. O. et DiClemente, C. C. (1983). Stages and processes of self-change of smoking: toward an integrative model of change. Journal of Consulting and Clinical Psychology, 51(3), 390-395.",
    lien: "https://doi.org/10.1037/0022-006X.51.3.390",
    apport: "Le changement se fait par étapes, et les rechutes en font partie. D’où la frise qui montre les retours en arrière sans les traiter comme des échecs.",
  },
  {
    titre: "Le modèle transthéorique, repris pour la santé",
    ref: "Prochaska, J. O. et Velicer, W. F. (1997). The transtheoretical model of health behavior change. American Journal of Health Promotion, 12(1), 38-48.",
    lien: "https://doi.org/10.4278/0890-1171-12.1.38",
    apport: "L’étape de préparation, entre « y penser » et « agir » : c’est le stade « On s’organise ».",
  },
  {
    titre: "Logement d’abord",
    ref: "Tsemberis, S., Gulcur, L. et Nakae, M. (2004). Housing First, consumer choice, and harm reduction for homeless individuals with a dual diagnosis. American Journal of Public Health, 94(4), 651-656.",
    lien: "https://doi.org/10.2105/AJPH.94.4.651",
    apport: "Le logement sans condition préalable (traitement, sobriété). Dans Unira, aucun domaine n’est un prérequis, et le logement ne dépend de rien.",
  },
  {
    titre: "At Home/Chez Soi",
    ref: "Goering, P., Veldhuizen, S., Watson, A. et coll. (2014). Rapport final du projet pancanadien Chez Soi. Calgary : Commission de la santé mentale du Canada.",
    lien: "https://mentalhealthcommission.ca/resource/national-at-home-chez-soi-final-report/",
    apport: "Le plus grand essai de Logement d’abord au monde, dont Montréal : le logement rapide avec soutien fonctionne au Canada. C’est la base de la règle « le logement ne dépend de rien ».",
  },
];

export function htmlEchelle(retour, role = "membre") {
  const stades = STADES.map((item) => `<li><span class="parcours-legende-marque" data-stade="${item.id}" aria-hidden="true"></span><span><strong>${echapper(item.nom)}</strong> <span class="meta">${echapper(texteSens(item, role))}</span></span></li>`).join("");
  const domaines = DOMAINES.map((d) => `<li><strong>${echapper(d.nom)}</strong> <span class="meta">${echapper(d.couvre)}</span></li>`).join("");
  const sources = SOURCES.map((s) => `<li class="source"><p><strong>${echapper(s.titre)}</strong></p><p class="meta">${echapper(s.ref)} <a href="${echapper(s.lien)}" rel="noopener" target="_blank">Lire la source<span class="sr-only"> (nouvel onglet)</span></a></p><p>${echapper(s.apport)}</p></li>`).join("");
  return `<div class="parcours-echelle">
    <p class="lede">L’échelle du parcours est propre à Unira et publiée sous licence libre (AGPL-3.0 ou version ultérieure), comme le reste du code. Elle s’inspire de travaux reconnus, cités ci-dessous, sans en copier les libellés.</p>
    <section class="panel"><h2>Cinq stades, en mots simples</h2><ol class="parcours-legende-liste">${stades}</ol>
      <p class="meta">Un stade décrit la situation du moment, pas la personne. Il n’y a ni note ni pourcentage, et on n’additionne jamais les domaines.</p></section>
    <section class="panel"><h2>Quatre règles</h2><ul class="liste-claire">
      <li>Rien ne change sans la personne. Une proposition de l’équipe attend son accord dans ses choix à faire.</li>
      <li>Un retour en arrière n’est pas un échec. Il reste dans la frise, sans couleur d’alerte.</li>
      <li>Aucun domaine n’en débloque un autre. Le logement, en particulier, ne dépend de rien (Logement d’abord).</li>
      <li>La personne choisit les domaines suivis et qui voit son parcours. Justice et consommation ne sont suivis que si elle les ajoute.</li>
    </ul></section>
    <section class="panel"><h2>Dix domaines de vie</h2><ul class="liste-claire">${domaines}</ul></section>
    <section class="panel"><h2>Sources</h2><ul class="sources">${sources}</ul></section>
    <p class="fil"><a href="${retour}">Retour au parcours</a></p>
  </div>`;
}
