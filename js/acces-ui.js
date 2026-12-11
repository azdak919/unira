/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Écran Accès : une carte par intervenant nommé, des modules, et le journal des accès.
   Aucun texte explicatif : l’intervenant, l’organisme, les modules, la durée, une action. */

import { echapper, formaterAvecArticle, formaterJusqua, formaterMoment } from "./texte.js";
import { IDS_MODULES, MODULES_ACCES, etatEcheance, libelleEquipe, libelleModule, modulesDeAcces, symboleModule } from "./acces-modules.js";
import { ACTIONS_JOURNAL, HEURE_FERMETURE, HEURE_OUVERTURE, entreesJournal, intervenantsDuJournal, lireJournalBrut, verifierJournal } from "./journal-acces.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

export function qui(acces) {
  return acces.contact || acces.organisme || "Un organisme";
}

function enTete(nom, role, organisme) {
  const ligne = [role, organisme].filter(Boolean).join(", ");
  return `<h3>${echapper(nom)}</h3>${ligne ? `<p class="meta acces-organisme">${echapper(ligne)}</p>` : ""}`;
}

export function htmlModules(modules, icone, retrait = null) {
  const items = modules.map((id) => {
    const bouton = retrait
      ? `<button type="button" class="module-retrait" data-retirer-module="${echapper(id)}" data-acces-id="${echapper(retrait.accesId)}" data-personne="${echapper(retrait.personneId)}" aria-label="Retirer ${echapper(libelleModule(id))}">${icone("fermer")}</button>`
      : "";
    return `<li data-module="${echapper(id)}"><span class="module-icone">${icone(symboleModule(id))}</span><span class="module-libelle">${echapper(libelleModule(id))}</span>${bouton}</li>`;
  }).join("");
  return items ? `<ul class="modules-liste">${items}</ul>` : "";
}

export function dureeAcces(acces) {
  if (acces.statut === "actif") return acces.dateFin ? formaterJusqua(acces.dateFin).replace(/^./, (c) => c.toLocaleUpperCase("fr-CA")) : "";
  if (acces.statut === "en-attente" || acces.statut === "a-signer") return acces.duree || "";
  // Un seul format : « Jusqu’au mar. 30 nov. 2027 », « Expiré le sam. 21 nov. », « Terminé le … ».
  if (acces.dateFin) return `${acces.motif === "expire" ? "Expiré" : "Terminé"} ${formaterAvecArticle(acces.dateFin)}`;
  return "";
}

/** « Expire bientôt » dans les 30 derniers jours, « Expiré » ensuite. */
export function pastilleEcheance(acces, aujourdhui) {
  const etat = etatEcheance(acces, aujourdhui);
  if (etat === "expire") return `<span class="pill pill-expire" data-echeance="expire">Expiré</span>`;
  if (etat === "bientot") return `<span class="pill pill-recue" data-echeance="bientot">Expire bientôt</span>`;
  return "";
}

function ligneDuree(acces, aujourdhui, complement = "") {
  const texte = [dureeAcces(acces), complement].filter(Boolean).join(", ");
  const pastille = pastilleEcheance(acces, aujourdhui);
  return `<p class="meta acces-duree">${echapper(texte)}${pastille ? ` ${pastille}` : ""}</p>`;
}

function caseEquipe(acces, personneId, { modifiable }) {
  if (!acces.organisme || acces.equipeSoins) return "";
  return `<label class="ligne-choix ligne-equipe"><input type="checkbox" data-equipe-acces="${echapper(acces.id)}" data-personne="${echapper(personneId)}"${acces.parEquipe ? " checked" : ""}${modifiable ? "" : " disabled"}> <span>${echapper(libelleEquipe(acces.organisme))}</span></label>`;
}

function lienJournal(acces, icone) {
  const id = acces.intervenantId || acces.contact;
  if (!id) return "";
  return `<a class="btn lien-journal-acces" href="#/membre/acces/journal/${encodeURIComponent(id)}" aria-label="Journal de ${echapper(qui(acces))}">${icone("journal")}<span>Journal</span></a>`;
}

/** Carte de l’usager : demande à décider, accès en cours ou accès passé. */
export function htmlCarteAccesMembre(acces, personne, { icone, piece = "", aujourdhui = "" }) {
  const modules = modulesDeAcces(acces);
  const retirable = acces.statut === "actif" && !acces.equipeSoins && modules.length > 1;
  const base = `data-personne="${echapper(personne.id)}" data-acces-id="${echapper(acces.id)}"`;
  const equipe = caseEquipe(acces, personne.id, { modifiable: acces.statut === "en-attente" || acces.statut === "actif" });
  let actions = "";
  if (acces.statut === "a-signer") {
    actions = `<a class="btn primary acces-bouton" href="#/membre/acces/signer/${echapper(acces.id)}">Lire et signer</a><button type="button" class="btn acces-bouton" data-acces-action="refuser" ${base}>Refuser</button>`;
  } else if (acces.statut === "en-attente") {
    actions = `<button type="button" class="btn primary acces-bouton" data-acces-action="autoriser" ${base}>Accepter</button><button type="button" class="btn acces-bouton" data-acces-action="refuser" ${base}>Refuser</button>`;
  } else if (acces.statut === "actif") {
    const renouveler = etatEcheance(acces, aujourdhui) === "bientot"
      ? `<a class="btn primary acces-bouton" href="#/membre/acces/renouveler/${echapper(acces.id)}">Renouveler</a>`
      : "";
    actions = `${renouveler}<button type="button" class="btn acces-bouton" data-acces-action="retirer" ${base}>Tout retirer</button>`;
  } else {
    const action = etatEcheance(acces, aujourdhui) === "expire"
      ? ""
      : `<button type="button" class="btn btn-discret acces-bouton" data-acces-action="reactiver" ${base}>Redonner l’accès</button>`;
    return htmlCartePassee(acces, action);
  }
  const lien = acces.statut === "actif" ? lienJournal(acces, icone) : "";
  return `<article class="panel demande-carte acces-carte acces-carte-modules" id="acces-${echapper(acces.id)}" data-statut="${echapper(acces.statut)}">
    ${enTete(qui(acces), acces.intervenantRole, acces.organisme)}
    ${htmlModules(modules, icone, retirable ? { accesId: acces.id, personneId: personne.id } : null)}
    ${ligneDuree(acces, aujourdhui)}
    ${equipe}
    ${piece}
    ${actions || lien ? `<div class="actions">${actions}${lien}</div>` : ""}
  </article>`;
}

/** Demande sur un élément précis (hérité) : la carte reste la même, avec le module de l’élément. */
export function htmlCarteDemandeElement(demande, { icone, element = "" }) {
  const module = demande.elementType === "rendez-vous" ? "agenda" : "coffre";
  const intervenant = demande.intervenant || {};
  return `<article class="panel demande-carte acces-carte acces-carte-modules" data-demande="${echapper(demande.id)}">
    ${enTete(intervenant.nom || intervenant.organisme || "Ton équipe", intervenant.role, intervenant.nom ? intervenant.organisme : "")}
    ${element ? `<p class="demande-objet">${echapper(element)}</p>` : ""}
    ${htmlModules([module], icone)}
    <div class="actions">
      <button type="button" class="btn primary acces-bouton" data-reponse-demande="${echapper(demande.id)}" data-decision="accepter">Accepter</button>
      <button type="button" class="btn acces-bouton" data-reponse-demande="${echapper(demande.id)}" data-decision="refuser">Refuser</button>
    </div>
  </article>`;
}

/** Accès passé ou expiré : une ligne d’historique, sans la liste des modules. */
export function htmlCartePassee(acces, actions = "", modulesMontres = null) {
  const modules = (modulesMontres || modulesDeAcces(acces)).map((id) => libelleModule(id)).join(", ");
  const ligne = [modules, dureeAcces(acces)].filter(Boolean).join(" · ");
  return `<article class="panel acces-carte acces-carte-passee" id="acces-${echapper(acces.id)}" data-statut="${echapper(acces.statut)}">
    <div class="acces-passee-texte">${enTete(qui(acces), acces.intervenantRole, acces.organisme)}<p class="meta acces-duree">${echapper(ligne)}</p></div>
    ${actions ? `<div class="actions">${actions}</div>` : ""}
  </article>`;
}

/** Carte de l’intervenant, dans le bloc de l’usager : le demandeur, les modules, l’état. */
export function htmlCarteAccesIntervenant(acces, { icone, actions = "", aujourdhui = "" }) {
  if (acces.statut === "inactif") return htmlCartePassee(acces, actions);
  const modules = modulesDeAcces(acces);
  const equipe = acces.parEquipe && acces.organisme && !acces.equipeSoins ? `<p class="meta acces-equipe">Avec toute l’${echapper(libelleEquipe(acces.organisme).replace(/^É/, "é"))}</p>` : "";
  return `<article class="panel demande-carte acces-carte acces-carte-modules acces-carte-intervenant" id="acces-${echapper(acces.id)}" data-statut="${echapper(acces.statut)}">
    ${enTete(qui(acces), acces.intervenantRole, acces.organisme)}
    ${htmlModules(modules, icone)}
    ${ligneDuree(acces, aujourdhui)}
    ${equipe}
    ${actions ? `<div class="actions">${actions}</div>` : ""}
  </article>`;
}

function optionsFiltre(liste, courant, toutes) {
  return [`<option value="">${echapper(toutes)}</option>`, ...liste.map(([id, libelle]) => `<option value="${echapper(id)}"${id === courant ? " selected" : ""}>${echapper(libelle)}</option>`)].join("");
}

/** Pourquoi une consultation est marquée inhabituelle : dit en clair, dans la carte et au survol du triangle. */
export const RAISONS_INHABITUEL = {
  "hors-heures": `Consultation en dehors des heures habituelles (${HEURE_OUVERTURE}\u00a0h\u00a000 à ${HEURE_FERMETURE}\u00a0h\u00a000)`,
  "hors-demande": "Consultation par l’accès de toute l’équipe, sans accès à son nom",
};

export function htmlJournal(personne, { icone, intervenant = "", module = "" }) {
  const journal = lireJournalBrut(personne);
  const verif = verifierJournal(journal);
  const filtre = { intervenant, module };
  const entrees = entreesJournal(personne, filtre);
  const intervenants = intervenantsDuJournal(personne).map((item) => [item.id, item.nom || item.organisme]);
  const modules = MODULES_ACCES.map(([id, libelle]) => [id, libelle]);
  const lignes = entrees.map((entree) => {
    const inhabituel = entree.inhabituel ? entree.inhabituel.split(",") : [];
    const raisons = inhabituel.map((code) => RAISONS_INHABITUEL[code] || "Accès inhabituel");
    const marque = inhabituel.length
      ? `<span class="journal-alerte" role="img" aria-label="Accès inhabituel" title="${echapper(raisons.join(". "))}">${icone("alerte")}</span>`
      : "";
    const raisonTexte = raisons.length ? `<p class="journal-raison">Inhabituel : ${echapper(raisons.map((r, i) => (i ? r.charAt(0).toLocaleLowerCase("fr-CA") + r.slice(1) : r)).join(" ; "))}.</p>` : "";
    const symbole = entree.module ? symboleModule(entree.module) : "agenda";
    const moduleTexte = entree.module ? libelleModule(entree.module) : libelleEquipe(entree.qui.organisme);
    const complement = [entree.objet, entree.motif].filter(Boolean).join(", ");
    const identite = [entree.qui.role, entree.qui.organisme].filter(Boolean).join(", ");
    return `<li class="journal-ligne" data-action="${echapper(entree.action)}"${inhabituel.length ? ` data-inhabituel="${echapper(entree.inhabituel)}"` : ""}>
      <span class="journal-icone">${entree.module ? icone(symbole) : icone("personnes")}</span>
      <div class="journal-corps">
        <p class="journal-qui"><strong>${echapper(entree.qui.nom || entree.qui.organisme)}</strong>${marque}</p>
        ${identite ? `<p class="meta">${echapper(identite)}</p>` : ""}
        <p class="journal-quoi"><span>${echapper(moduleTexte)}</span> <span class="pill pill-journal">${echapper(ACTIONS_JOURNAL[entree.action])}</span></p>
        ${complement ? `<p class="meta">${echapper(complement)}</p>` : ""}
        ${raisonTexte}
      </div>
      <time class="journal-quand" datetime="${echapper(entree.date)}T${echapper(entree.heure)}">${echapper(formaterMoment(entree.date, entree.heure))}</time>
    </li>`;
  }).join("");
  const alerte = verif.ok ? "" : `<p class="alerte-journal" role="alert">${icone("alerte")}<span>Journal altéré</span></p>`;
  // Demi-écran : les filtres au-dessus de la liste ; avec la place, la liste en colonne de lecture et les filtres à côté.
  return `<div class="page-duo journal-page duo-dessus"><div class="duo-principal">${alerte}${lignes ? `<ol class="journal-liste">${lignes}</ol>` : `<p class="empty-state">Aucune entrée.</p>`}</div><div class="duo-secondaire"><form class="journal-filtres" data-journal-filtres ${SANS_GESTIONNAIRE}>
      <div class="field"><label for="journal-intervenant">Intervenant</label><select id="journal-intervenant" data-journal-filtre="intervenant" ${SANS_GESTIONNAIRE}>${optionsFiltre(intervenants, intervenant, "Tous")}</select></div>
      <div class="field"><label for="journal-module">Module</label><select id="journal-module" data-journal-filtre="module" ${SANS_GESTIONNAIRE}>${optionsFiltre(modules, module, "Tous")}</select></div>
    </form></div></div>`;
}

export { IDS_MODULES };

/** Historique des accès expirés déjà couverts par un accès actif : replié, discret, sans action. */
export function htmlHistoriqueAcces(entrees) {
  if (!entrees.length) return "";
  const lignes = entrees.map(({ acces }) => {
    const modules = modulesDeAcces(acces).map((id) => libelleModule(id)).join(", ");
    const ligne = [modules, dureeAcces(acces)].filter(Boolean).join(" · ");
    return `<li><strong>${echapper(qui(acces))}</strong> <span class="meta">${echapper(ligne)}</span></li>`;
  }).join("");
  return `<details class="replie historique-acces"><summary>Historique</summary><div class="replie-corps"><ul class="historique-acces-liste">${lignes}</ul></div></details>`;
}
