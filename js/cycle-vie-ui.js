/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Gabarits du cycle de vie d’un compte : pastille d’état, étape « Personne de confiance »
   de l’inscription, zone Compte du dossier, réglages de l’organisme et courriel d’avis.
   Aucun texte explicatif : des états, des dates et des actions. */

import { echapper, formaterDateLongue } from "./texte.js";
import { BORNES_CYCLE, ETATS_CYCLE, MOTIFS_PAUSE } from "./cycle-vie.js";
import { CHAMP_NOM_FAMILLE, CHAMP_PRENOM, SANS_GESTIONNAIRE } from "./gestionnaires.js";

const CLASSES_ETAT = { actif: "pill-repondue", pause: "pill-recue", desactive: "pill-expire", archive: "pill-cours" };

export function pastilleCycle(etat = "actif") {
  const cle = ETATS_CYCLE[etat] ? etat : "actif";
  return `<span class="pill ${CLASSES_ETAT[cle]} pastille-cycle" data-etat-cycle="${cle}">${ETATS_CYCLE[cle]}</span>`;
}

function date(iso) {
  return iso ? echapper(formaterDateLongue(iso)) : "—";
}

function partiesConfiance(relais = {}) {
  if (relais.confiancePrenom || relais.confianceNom) {
    return {
      prenom: relais.confiancePrenom || "",
      nom: relais.confianceNom || "",
      telephone: relais.confianceTelephone || "",
      courriel: relais.confianceCourriel || "",
    };
  }
  const morceaux = String(relais.confiance || "").trim().split(/\s+/).filter(Boolean);
  const joindre = String(relais.confianceJoindre || "").trim();
  const courriel = joindre.includes("@") ? joindre : "";
  return {
    prenom: morceaux[0] || "",
    nom: morceaux.slice(1).join(" "),
    telephone: courriel ? "" : joindre,
    courriel,
  };
}

function champsConfiance(prefixe, { prenom = "", nom = "", telephone = "", courriel = "" } = {}) {
  return `<div class="field"><label for="${prefixe}-prenom">Prénom</label><input id="${prefixe}-prenom" name="prenom" maxlength="50" value="${echapper(prenom)}" ${CHAMP_PRENOM}></div>
    <div class="field"><label for="${prefixe}-nom">Nom</label><input id="${prefixe}-nom" name="nomFamille" maxlength="50" value="${echapper(nom)}" ${CHAMP_NOM_FAMILLE}></div>
    <div class="field"><label for="${prefixe}-telephone">Téléphone</label><input id="${prefixe}-telephone" name="telephone" maxlength="20" inputmode="tel" value="${echapper(telephone)}" ${SANS_GESTIONNAIRE}></div>
    <div class="field"><label for="${prefixe}-courriel">Courriel</label><input id="${prefixe}-courriel" name="courriel" maxlength="120" inputmode="email" value="${echapper(courriel)}" ${SANS_GESTIONNAIRE}></div>`;
}

/** Inscription, étape 2 : la personne de confiance, qu’on peut passer. */
export function htmlEtapeConfiance({ personneId }) {
  return `<form class="panel etape-confiance" id="etape-confiance" data-action="personne-confiance" data-inscription="1" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(personneId)}">
    <p class="kicker">Inscription · 2 sur 2</p>
    <h2 id="confiance-titre">Personne de confiance</h2>
    <div class="grille-identite">${champsConfiance("confiance")}</div>
    <span class="field-error" id="erreur-confiance" hidden></span>
    <div class="actions actions-etape">
      <button type="button" class="btn" data-confiance-plus-tard="${echapper(personneId)}">Plus tard</button>
      <button class="btn primary" type="submit">Enregistrer</button>
    </div>
  </form>`;
}

function formConfiance(personne) {
  const relais = personne.relais || {};
  return `<form class="sous-form" data-action="personne-confiance" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(personne.id)}">
    <div class="grille-identite">${champsConfiance(`confiance-${personne.id}`, partiesConfiance(relais))}</div>
    <span class="field-error" id="erreur-confiance-${echapper(personne.id)}" hidden></span>
    <div class="actions"><button type="button" class="btn" data-compte-fermer>Annuler</button>${relais.confiance ? `<button type="button" class="btn" data-retirer-confiance="${echapper(personne.id)}">Retirer</button>` : ""}<button class="btn primary" type="submit">Enregistrer</button></div>
  </form>`;
}

function formPause(personne, aujourdhui) {
  const motifs = Object.entries(MOTIFS_PAUSE).map(([cle, libelle]) => `<option value="${cle}">${libelle}</option>`).join("");
  return `<form class="sous-form" data-action="pause-compte" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(personne.id)}">
    <div class="grille-identite">
      <div class="field"><label for="pause-motif-${echapper(personne.id)}"><span class="intitule">Motif <span class="aide">Facultatif</span></span></label><select id="pause-motif-${echapper(personne.id)}" name="motif" ${SANS_GESTIONNAIRE}><option value="">—</option>${motifs}</select></div>
      <div class="field"><label for="pause-fin-${echapper(personne.id)}"><span class="intitule">Fin prévue <span class="aide">Facultatif</span></span></label><input id="pause-fin-${echapper(personne.id)}" name="finPrevue" type="date" min="${echapper(aujourdhui)}" ${SANS_GESTIONNAIRE}></div>
    </div>
    <span class="field-error" id="erreur-pause-${echapper(personne.id)}" hidden></span>
    <div class="actions"><button type="button" class="btn" data-compte-fermer>Annuler</button><button class="btn primary" type="submit">Mettre en pause</button></div>
  </form>`;
}

function formRestaurerArchive(personne, coordination) {
  const options = coordination.map((membre) => `<option value="${echapper(membre.id)}">${echapper(membre.nom)}</option>`).join("");
  return `<form class="sous-form" data-action="restaurer-compte" novalidate ${SANS_GESTIONNAIRE}>
    <input type="hidden" name="personne" value="${echapper(personne.id)}">
    <div class="grille-identite">
      <div class="field"><label for="restaurer-coordination-${echapper(personne.id)}">Coordination</label><select id="restaurer-coordination-${echapper(personne.id)}" name="coordination" ${SANS_GESTIONNAIRE}>${options}</select></div>
      <div class="field"><label for="restaurer-code-${echapper(personne.id)}">Code</label><input id="restaurer-code-${echapper(personne.id)}" name="code" type="password" inputmode="numeric" maxlength="12" ${SANS_GESTIONNAIRE}></div>
    </div>
    <p class="meta demo-note">Démo : ${coordination.map((membre) => `code de ${echapper(membre.nom)} ${echapper(membre.code)}`).join(", ")}.</p>
    <span class="field-error" id="erreur-restaurer-${echapper(personne.id)}" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Restaurer</button></div>
  </form>`;
}

function ligneServices(cycle) {
  if (cycle.etat === "desactive") return `<li>Numéro, textos et courriel suspendus</li><li>Restauration possible jusqu’au ${date(cycle.dateArchivage)}</li>`;
  if (cycle.etat === "archive") return `<li>Lecture seule</li><li>Facturation arrêtée le ${date(cycle.finFacturation)}</li><li>Numéro en réserve</li>`;
  if (cycle.etat === "pause") {
    const motif = MOTIFS_PAUSE[cycle.pause?.motif] || "";
    const fin = cycle.pause?.finPrevue ? `jusqu’au ${date(cycle.pause.finPrevue)}` : "";
    return `<li>${[motif, fin].filter(Boolean).join(", ") || `Depuis le ${date(cycle.pause?.depuis)}`}</li>`;
  }
  if (cycle.rappel) return `<li>Désactivation prévue le ${date(cycle.dateDesactivation)}</li>`;
  return "";
}

/**
 * Zone « Compte » du dossier. etat : { etat, derniereActivite, derniereConnexion, dateDesactivation,
 * dateArchivage, rappel, pause, finFacturation }.
 */
export function htmlZoneCompte({ personne, etat, ouvert = "", peutAgir = true, coordination = [] }) {
  const relais = personne.relais || {};
  const confiance = relais.confiance
    ? `<span>${echapper(relais.confiance)}</span><span class="compte-discret">${echapper(relais.confianceJoindre || "")}</span>`
    : `<span class="compte-discret">Aucune</span>`;
  const modifiable = etat.etat !== "archive";
  const boutonConfiance = modifiable && peutAgir && ouvert !== "confiance"
    ? `<button type="button" class="btn btn-petit" data-compte-ouvrir="confiance">${relais.confiance ? "Changer" : "Ajouter"}</button>` : "";
  let actions = "";
  if (peutAgir && !ouvert) {
    if (etat.etat === "actif") actions = `<button type="button" class="btn" data-compte-ouvrir="pause">Mettre en pause</button>`;
    if (etat.etat === "pause") actions = `<button type="button" class="btn" data-reprendre-compte="${echapper(personne.id)}">Reprendre</button>`;
    if (etat.etat === "desactive") actions = `<button type="button" class="btn primary" data-restaurer-compte="${echapper(personne.id)}">Restaurer</button>`;
  }
  const sousForm = ouvert === "confiance" ? formConfiance(personne)
    : ouvert === "pause" ? formPause(personne, etat.aujourdhui)
      : etat.etat === "archive" && peutAgir ? formRestaurerArchive(personne, coordination) : "";
  const services = ligneServices(etat);
  const journal = (personne.cycleVie?.journal || []).slice(0, 12).map((entree) => `<li><span class="meta">${date(entree.date)}</span> ${echapper(libelleJournal(entree))}</li>`).join("");
  const avis = (personne.cycleVie?.avis || []).map((item) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}/avis/${echapper(item.id)}">${echapper(item.objet)}</a><span class="meta"> · ${date(item.date)}</span></li>`).join("");
  return `<section class="zone-usager zone-compte" id="zone-compte" data-etat-cycle="${echapper(etat.etat)}" aria-labelledby="zone-compte-titre">
    <div class="compte-tete"><h2 id="zone-compte-titre">Compte</h2>${pastilleCycle(etat.etat)}</div>
    <dl class="compte-faits">
      <div><dt>Dernière connexion</dt><dd>${date(etat.derniereConnexion)}</dd></div>
      <div><dt>Dernière activité</dt><dd>${date(etat.derniereActivite)}</dd></div>
      <div><dt>Personne de confiance</dt><dd>${confiance} ${boutonConfiance}</dd></div>
    </dl>
    ${services ? `<ul class="liste-claire compte-services">${services}</ul>` : ""}
    ${sousForm}
    ${actions ? `<div class="actions">${actions}</div>` : ""}
    ${avis ? `<details class="replie"><summary>Avis envoyés (${(personne.cycleVie?.avis || []).length})</summary><div class="replie-corps"><ul class="liste-claire liste-avis">${avis}</ul></div></details>` : ""}
    ${journal ? `<details class="replie"><summary>Journal du compte</summary><div class="replie-corps"><ul class="journal">${journal}</ul></div></details>` : ""}
  </section>`;
}

const LIBELLES_JOURNAL = {
  rappel: "Rappel envoyé à l’équipe",
  pause: "Mis en pause",
  reprise: "Pause levée",
  desactivation: "Désactivé",
  archivage: "Archivé",
  restauration: "Restauré",
};

export function libelleJournal(entree) {
  const base = LIBELLES_JOURNAL[entree.type] || entree.type;
  const qui = entree.par && entree.par !== "Unira" ? ` par ${entree.par}` : "";
  return `${base}${qui}${entree.detail ? ` · ${entree.detail}` : ""}`;
}

export function htmlReglagesCycle({ organisme, reglages, facturables, total }) {
  const champ = (nom, libelle, unite) => {
    const [min, max] = BORNES_CYCLE[nom];
    return `<div class="field"><label for="cycle-${nom}">${libelle} <span class="meta">(${unite})</span></label><input id="cycle-${nom}" name="${nom}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${echapper(reglages[nom])}" ${SANS_GESTIONNAIRE}></div>`;
  };
  return `<details class="replie reglages-cycle" id="reglages-cycle"><summary>Inactivité des comptes · ${echapper(organisme)}</summary><div class="replie-corps">
    <form class="sous-form" data-action="reglages-cycle" novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="organisme" value="${echapper(organisme)}">
      <div class="grille-identite grille-reglages">
        ${champ("desactivationJours", "Désactivation après", "jours sans activité")}
        ${champ("rappelJours", "Rappel à l’équipe", "jours avant")}
        ${champ("archivageMois", "Archivage après", "mois désactivé")}
      </div>
      <div class="actions"><button class="btn primary" type="submit">Enregistrer</button></div>
    </form>
    <p class="compte-facturation">Comptes facturés : <strong>${facturables}</strong> sur ${total}</p>
  </div></details>`;
}

/** Le courriel d’avis tel que l’équipe le reçoit. */
export function htmlAvis(avis) {
  const a = (avis.a || []).map((item) => `<span class="avis-dest" title="${echapper(item.courriel)}">${echapper(item.nom)}</span>`).join(", ");
  const corps = String(avis.corps || "").split("\n\n").map((bloc) => `<p>${echapper(bloc).replace(/\n/g, "<br>")}</p>`).join("");
  return `<article class="panel avis-courriel" aria-labelledby="avis-objet">
    <h2 id="avis-objet">${echapper(avis.objet)}</h2>
    <dl class="avis-entete">
      <div><dt>De</dt><dd title="${echapper(avis.de)}">Unira</dd></div>
      <div><dt>À</dt><dd>${a}</dd></div>
      <div><dt>Date</dt><dd>${date(avis.date)}</dd></div>
    </dl>
    <div class="avis-corps">${corps}</div>
  </article>`;
}

/** Espace usager d’un compte désactivé ou archivé : la connexion ne mène qu’à la récupération. */
export function htmlCompteSuspendu(etat, choix) {
  return `<section class="section compte-suspendu" id="compte-suspendu">${pastilleCycle(etat)}<h2>${etat === "archive" ? "Compte archivé" : "Compte désactivé"}</h2>${choix}</section>`;
}
