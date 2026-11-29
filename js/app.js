/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Deux écrans, un seul scénario : la personne membre et l’intervenante
   lisent les mêmes demandes, messages et rendez-vous. */

import {
  echapper,
  extrait,
  formaterArgent,
  formaterMoment,
  formaterMontantSigne,
} from "./texte.js";
import {
  ajouterDemande,
  ajouterMessage,
  ajouterNote,
  changerEtatDemande,
  choixEpargne,
  demandesOuvertes,
  effacerPersonnes,
  ecrirePersonnes,
  lirePersonnes,
  mettreDeCote,
  momentDemo,
  objectifsEnCours,
  personnesInitiales,
  peutVoir,
  rendezVousAVenir,
  rendezVousPasses,
  trouverPersonne,
} from "./store.js";

const VUES_MEMBRE = ["accueil", "carte", "operations", "epargne", "aide", "rendez-vous", "messages"];
const VUES_INTERVENANT = ["tableau", "personnes", "demandes", "rendez-vous", "notes", "messages"];

const ICONES = {
  accueil: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
  carte: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
  operations: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  epargne: '<path d="M4 9h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>',
  aide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.8.3-1.2.8-1.2 1.6V14M12 17h.01"/>',
  rdv: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  messages: '<path d="M5 6h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/>',
  tableau: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  personnes: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="9.5" cy="8" r="3"/><path d="M20 20v-1.5a3 3 0 0 0-2.2-2.9M16.2 5.1a3 3 0 0 1 0 5.5"/>',
  notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h5M8 13h8M8 17h5"/>',
};

const NAV = {
  membre: [
    ["accueil", "Accueil", "accueil"],
    ["carte", "Ma carte", "carte"],
    ["operations", "Mes opérations", "operations"],
    ["epargne", "Mon épargne", "epargne"],
    ["aide", "Aide", "aide"],
    ["rendez-vous", "Rendez-vous", "rdv"],
    ["messages", "Messages", "messages"],
  ],
  intervenant: [
    ["tableau", "Tableau de bord", "tableau"],
    ["personnes", "Personnes", "personnes"],
    ["demandes", "Demandes", "aide"],
    ["rendez-vous", "Rendez-vous", "rdv"],
    ["notes", "Notes", "notes"],
    ["messages", "Messages", "messages"],
  ],
};

let scenario = null;
let personnes = [];
let garderFocusSelecteur = false;
let toastTimer = 0;

function icone(nom) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nom]}</svg>`;
}

function nomComplet(personne) {
  return `${personne.prenom} ${personne.nom}`;
}

function nomIntervenant() {
  return `${scenario.intervenant.prenom} ${scenario.intervenant.nom}`;
}

function membreDemo() {
  return trouverPersonne(personnes, scenario.membreDemo);
}

function lireRoute() {
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const role = morceaux[0] === "intervenant" ? "intervenant" : "membre";
  const vue = morceaux[1] || (role === "membre" ? "accueil" : "tableau");
  const id = morceaux[2] || null;
  return { role, vue, id };
}

function routeValide(route) {
  if (route.role === "membre") return VUES_MEMBRE.includes(route.vue);
  if (route.vue === "personnes") return true;
  return VUES_INTERVENANT.includes(route.vue);
}

function vueCorrespondante(roleCible, route) {
  if (roleCible === "intervenant") {
    if (route.vue === "aide") return "demandes";
    if (route.vue === "messages") return `messages/${scenario.membreDemo}`;
    if (route.vue === "rendez-vous") return "rendez-vous";
    if (route.vue === "carte" || route.vue === "operations" || route.vue === "epargne") {
      return `personnes/${scenario.membreDemo}`;
    }
    return "tableau";
  }
  if (route.vue === "demandes") return "aide";
  if (route.vue === "messages") return "messages";
  if (route.vue === "rendez-vous") return "rendez-vous";
  return "accueil";
}

function etiquetteDemande(etat, cote) {
  if (cote === "membre") {
    return {
      recue: "Envoyée",
      "en-cours": `${scenario.intervenant.prenom} s’en occupe`,
      repondue: "Répondue",
    }[etat];
  }
  return { recue: "À prendre", "en-cours": "En cours", repondue: "Répondue" }[etat];
}

function classePill(etat) {
  return { recue: "pill-recue", "en-cours": "pill-cours", repondue: "pill-repondue" }[etat] || "pill-recue";
}

function actionSuivante(etat) {
  if (etat === "recue") return { etat: "en-cours", libelle: "Je m’en occupe" };
  if (etat === "en-cours") return { etat: "repondue", libelle: "Marquer comme répondue" };
  return null;
}

function phrasePartage(morceaux) {
  if (morceaux.length <= 1) return morceaux[0] || "";
  return `${morceaux.slice(0, -1).join(", ")} et ${morceaux.at(-1)}`;
}

function avisConsentement(personne, cote) {
  const consentement = personne.consentement;
  const rien = !consentement || !consentement.date || (!consentement.solde && !consentement.operations && !consentement.epargne);
  if (rien) {
    const texte = cote === "membre"
      ? `Vous n’avez pas encore accepté de partager votre solde avec ${scenario.intervenant.prenom}.`
      : `${nomComplet(personne)} n’a pas accepté de partager son solde, ses opérations ou son épargne. Ces montants restent cachés.`;
    return `<p class="notice notice-consent">${echapper(texte)}</p>`;
  }
  const morceaux = [];
  if (consentement.solde) morceaux.push(cote === "membre" ? "votre solde" : "son solde");
  if (consentement.operations) morceaux.push(cote === "membre" ? "vos opérations" : "ses opérations");
  if (consentement.epargne) morceaux.push(cote === "membre" ? "votre épargne" : "son épargne");
  const liste = phrasePartage(morceaux);
  const texte = cote === "membre"
    ? `Le ${consentement.date}, vous avez accepté que ${scenario.intervenant.prenom} voie ${liste}.`
    : `Consentement du ${consentement.date}. ${personne.prenom} accepte que vous voyiez ${liste}.`;
  return `<p class="notice notice-consent">${echapper(texte)}</p>`;
}

function carteVisuelle(personne) {
  return `<div class="carte-unira">
    <div>
      <p class="mot-unira">Unira</p>
      <p class="carte-type">Carte d’accompagnement</p>
    </div>
    <p class="carte-numero">•••• •••• •••• ${echapper(personne.carte)}</p>
    <p class="carte-nom">${echapper(nomComplet(personne))}</p>
  </div>`;
}

function listeOperations(operations) {
  if (!operations.length) return `<p class="empty-state">Aucune opération pour le moment.</p>`;
  return `<ul class="entity-list">${operations.map((operation) => {
    const entree = operation.montant > 0;
    return `<li><div class="ligne-statique"><div><strong>${echapper(operation.libelle)}</strong><small>${echapper(formaterMoment(operation.date, operation.heure))} · ${entree ? "Entrée" : "Sortie"}</small></div><span class="montant ${entree ? "montant-entree" : "montant-sortie"}">${echapper(formaterMontantSigne(operation.montant))}</span></div></li>`;
  }).join("")}</ul>`;
}

function blocObjectif(personne, objectif, interactif) {
  const reste = Math.max(0, Math.round((objectif.cible - objectif.misDeCote) * 100) / 100);
  const ratio = objectif.cible > 0 ? (objectif.misDeCote / objectif.cible) * 100 : 0;
  const largeur = Math.max(0, Math.min(100, ratio)).toFixed(2);
  const phrase = `${formaterArgent(objectif.misDeCote)} mis de côté sur ${formaterArgent(objectif.cible)}.${reste > 0 ? ` Il reste ${formaterArgent(reste)}.` : ""}`;
  let suite = "";
  if (interactif) {
    const choix = choixEpargne(personne, objectif);
    if (choix.etat === "atteint") suite = `<p class="meta">Objectif atteint.</p>`;
    else if (choix.etat === "insuffisant") suite = `<p class="meta">Il n’y a pas assez d’argent sur la carte pour le moment.</p>`;
    else {
      suite = `<div class="actions">${choix.choix.map((centimes) => {
        const montant = formaterArgent(centimes / 100, centimes % 100 !== 0);
        return `<button type="button" class="btn primary" data-epargne="${echapper(objectif.id)}" data-centimes="${centimes}">${echapper(`Mettre ${montant} de côté`)}</button>`;
      }).join("")}</div>`;
    }
  }
  return `<article class="panel objectif" id="objectif-${echapper(objectif.id)}">
    <h3>${echapper(objectif.libelle)}</h3>
    <div class="jauge" aria-hidden="true"><span style="width:${largeur}%"></span></div>
    <p class="meta">${echapper(phrase)}</p>
    ${suite}
  </article>`;
}

function articleDemande(personne, demande, montrerPersonne, avecAction) {
  const cote = montrerPersonne ? "intervenant" : "membre";
  const titre = montrerPersonne
    ? `<h3><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h3>`
    : "";
  const action = avecAction ? actionSuivante(demande.etat) : null;
  const bouton = action
    ? `<div class="actions"><button type="button" class="btn primary" data-etat-demande="${echapper(demande.id)}" data-etat="${echapper(action.etat)}">${echapper(action.libelle)}</button></div>`
    : "";
  return `<article class="panel" id="demande-${echapper(demande.id)}" data-demande="${echapper(demande.id)}">
    <div class="demande-entete">${titre}<span class="pill ${classePill(demande.etat)}">${echapper(etiquetteDemande(demande.etat, cote))}</span></div>
    <p class="texte-libre">${echapper(demande.texte)}</p>
    <p class="meta">${echapper(formaterMoment(demande.date, demande.heure))}</p>
    ${bouton}
  </article>`;
}

function articleRendezVous(personne, rdv, montrerPersonne) {
  const titre = montrerPersonne
    ? `<h3><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h3>`
    : `<p class="objet">${echapper(rdv.objet)}</p>`;
  const objet = montrerPersonne ? `<p class="texte-libre">${echapper(rdv.objet)}</p>` : "";
  const avec = montrerPersonne ? "" : `<p class="meta">Avec ${echapper(nomIntervenant())}</p>`;
  return `<article class="panel"><div class="rdv-entete">${titre}</div>${objet}<p class="meta">${echapper(formaterMoment(rdv.date, rdv.heure))} · ${echapper(rdv.lieu)}</p>${avec}</article>`;
}

function filMessages(personne, role) {
  if (!personne.messages.length) return `<p class="empty-state">Aucun message pour le moment.</p>`;
  return `<div class="fils">${personne.messages.map((message) => {
    const moi = (role === "membre" && message.de === "membre") || (role === "intervenant" && message.de === "intervenant");
    const qui = moi ? "Vous" : (message.de === "membre" ? nomComplet(personne) : nomIntervenant());
    return `<article class="bulle${moi ? " moi" : ""}" id="message-${echapper(message.id)}"><p class="qui">${echapper(qui)}</p><p class="texte-libre">${echapper(message.texte)}</p><p class="meta">${echapper(formaterMoment(message.date, message.heure))}</p></article>`;
  }).join("")}</div>`;
}

function formulaireMessage(personneId) {
  return `<form data-action="message" data-personne="${echapper(personneId)}" novalidate autocomplete="off">
    <div class="field">
      <label for="texte-message">Votre message</label>
      <textarea id="texte-message" name="texte" maxlength="500"></textarea>
      <span class="field-error" id="erreur-message" hidden></span>
    </div>
    <div class="actions"><button class="btn primary" type="submit">Envoyer</button></div>
  </form>`;
}

function formulaireNote(personneId) {
  const choix = personneId
    ? ""
    : `<div class="field"><label for="personne-note">Personne</label><select id="personne-note" name="personne">${personnes.map((personne) => `<option value="${echapper(personne.id)}"${personne.id === scenario.membreDemo ? " selected" : ""}>${echapper(nomComplet(personne))}</option>`).join("")}</select></div>`;
  return `<form class="panel" data-action="note"${personneId ? ` data-personne="${echapper(personneId)}"` : ""} novalidate autocomplete="off">
    ${choix}
    <div class="field">
      <label for="texte-note">Écrire une note</label>
      <textarea id="texte-note" name="texte" maxlength="500"></textarea>
      <p class="meta">La personne ne voit pas ces notes.</p>
      <span class="field-error" id="erreur-note" hidden></span>
    </div>
    <div class="actions"><button class="btn primary" type="submit">Enregistrer la note</button></div>
  </form>`;
}

function resumePersonne(personne) {
  const ouverte = personne.demandes.some((demande) => demande.etat !== "repondue");
  const aVenir = personne.rendezVous.find((rdv) => rdv.date >= scenario.aujourdhui);
  const morceaux = [];
  if (ouverte) morceaux.push("Demande à prendre");
  if (!peutVoir(personne, "solde")) morceaux.push("partage du solde pas encore accepté");
  if (aVenir) morceaux.push(`rendez-vous le ${aVenir.date}`);
  if (morceaux.length) return morceaux.join(" · ");
  const passe = personne.rendezVous.find((rdv) => rdv.date < scenario.aujourdhui);
  if (passe) return `Dernière rencontre le ${passe.date}`;
  return "Aucun rendez-vous prévu";
}

function personnesTriees() {
  return [...personnes].sort((a, b) => {
    const ouverteA = a.demandes.some((demande) => demande.etat !== "repondue") ? 0 : 1;
    const ouverteB = b.demandes.some((demande) => demande.etat !== "repondue") ? 0 : 1;
    if (ouverteA !== ouverteB) return ouverteA - ouverteB;
    return nomComplet(a).localeCompare(nomComplet(b), "fr");
  });
}

function piedSolde(personne) {
  const operation = personne.operations[0];
  if (!operation) {
    return `<div class="solde-pied"><p class="meta">Mis à jour le ${echapper(scenario.aujourdhui)}.</p></div>`;
  }
  return `<div class="solde-pied"><p class="solde-suite">Dernière opération\u00a0: ${echapper(operation.libelle)}, ${echapper(formaterMontantSigne(operation.montant))}.</p><p class="meta">Le ${echapper(formaterMoment(operation.date, operation.heure))}.</p></div>`;
}

function vueAccueil(personne) {
  const ouvertes = personne.demandes.filter((demande) => demande.etat !== "repondue");
  const demandes = (ouvertes.length ? ouvertes : personne.demandes.slice(0, 1))
    .map((demande) => articleDemande(personne, demande, false, false))
    .join("");
  const prochain = personne.rendezVous.find((rdv) => rdv.date >= scenario.aujourdhui);
  const blocRdv = prochain
    ? articleRendezVous(personne, prochain, false)
    : `<p class="empty-state">Aucun rendez-vous à venir.</p>`;
  return `<p class="lede">${echapper(nomIntervenant())}, votre intervenante, vous accompagne à la ${echapper(scenario.organisme.nom)}.</p>
    <div class="accueil-haut">
      <section class="panel" id="solde">
        <div>
          <p class="solde-legende">Solde de la carte</p>
          <p class="solde-montant">${echapper(formaterArgent(personne.solde))}</p>
        </div>
        ${piedSolde(personne)}
      </section>
      ${carteVisuelle(personne)}
    </div>
    <section class="section"><h2>${ouvertes.length > 1 ? "Vos demandes" : "Votre demande"}</h2><div class="pile">${demandes || `<p class="empty-state">Aucune demande pour le moment.</p>`}</div></section>
    <section class="section"><h2>Prochain rendez-vous</h2>${blocRdv}</section>
    ${avisConsentement(personne, "membre")}`;
}

function vueCarte(personne) {
  const etat = personne.carteActive ? "Votre carte est active." : "Votre carte n’est pas active.";
  return `<div class="pile">${carteVisuelle(personne)}<p>${etat}</p><p>Cette carte est inventée. Elle ne se branche à aucune banque.</p></div>`;
}

function vueOperations(personne) {
  return listeOperations(personne.operations);
}

function vueEpargne(personne) {
  const blocs = personne.objectifs.map((objectif) => blocObjectif(personne, objectif, true)).join("");
  return `<p class="lede">Vous choisissez un montant. Il quitte le solde et s’ajoute à l’objectif.</p><div class="pile">${blocs}</div>`;
}

function vueAide(personne) {
  const liste = personne.demandes.map((demande) => articleDemande(personne, demande, false, false)).join("");
  return `<p class="lede">Écrivez ce dont vous avez besoin. ${echapper(nomIntervenant())} reçoit votre demande.</p>
    <form class="panel" data-action="demande" novalidate autocomplete="off">
      <div class="field">
        <label for="texte-demande">De quoi avez-vous besoin&nbsp;?</label>
        <textarea id="texte-demande" name="texte" maxlength="500" placeholder="Le loyer, l’autobus, la nourriture…"></textarea>
        <span class="field-error" id="erreur-demande" hidden></span>
      </div>
      <div class="actions"><button class="btn primary" type="submit">Envoyer ma demande</button></div>
    </form>
    <section class="section"><h2>Vos demandes</h2><div class="pile">${liste || `<p class="empty-state">Aucune demande pour le moment.</p>`}</div></section>`;
}

function vueRendezVousMembre(personne) {
  const aVenir = personne.rendezVous.filter((rdv) => rdv.date >= scenario.aujourdhui);
  const passes = personne.rendezVous.filter((rdv) => rdv.date < scenario.aujourdhui);
  const blocVenir = aVenir.length
    ? `<div class="pile">${aVenir.map((rdv) => articleRendezVous(personne, rdv, false)).join("")}</div>`
    : `<p class="empty-state">Aucun rendez-vous à venir.</p>`;
  const blocPasse = passes.length
    ? `<section class="section"><h2>Déjà passés</h2><div class="pile">${passes.map((rdv) => articleRendezVous(personne, rdv, false)).join("")}</div></section>`
    : "";
  return `${blocVenir}${blocPasse}`;
}

function vueMessagesMembre(personne) {
  return `${filMessages(personne, "membre")}${formulaireMessage(personne.id)}`;
}

function vueTableau() {
  const ouvertes = demandesOuvertes(personnes);
  const prochains = rendezVousAVenir(personnes, scenario.aujourdhui);
  const stats = [
    [personnes.length, "Personnes accompagnées"],
    [ouvertes.length, "Demandes ouvertes"],
    [prochains.length, "Rendez-vous à venir"],
    [objectifsEnCours(personnes), "Objectifs en cours"],
  ];
  const blocDemandes = ouvertes.length
    ? ouvertes.map(({ personne, demande }) => articleDemande(personne, demande, true, true)).join("")
    : `<p class="empty-state">Aucune demande ouverte.</p>`;
  const blocRdv = prochains.length
    ? prochains.map(({ personne, rdv }) => articleRendezVous(personne, rdv, true)).join("")
    : `<p class="empty-state">Aucun rendez-vous à venir.</p>`;
  return `<p class="kicker">${echapper(scenario.organisme.nom)} · ${echapper(scenario.organisme.ville)}</p>
    <div class="stats">${stats.map(([nombre, libelle]) => `<article><p class="stat-nombre">${nombre}</p><p>${echapper(libelle)}</p></article>`).join("")}</div>
    <section class="section"><h2 class="sr-only">Demandes ouvertes</h2><div class="pile">${blocDemandes}</div></section>
    <section class="section"><h2>Prochains rendez-vous</h2><div class="pile">${blocRdv}</div></section>`;
}

function vuePersonnes() {
  return `<ul class="entity-list">${personnesTriees().map((personne) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(resumePersonne(personne))}</small></a></li>`).join("")}</ul>`;
}

function blocCache(titre, texte) {
  return `<section class="section"><h2>${titre}</h2><p class="notice">${echapper(texte)}</p></section>`;
}

function vueFiche(personne) {
  const detailCarte = personne.carteActive
    ? `Carte active · 4 derniers chiffres ${personne.carte}`
    : "La carte n’est pas active.";
  const solde = peutVoir(personne, "solde")
    ? `<section class="section" id="solde"><h2>Solde</h2><p class="solde-montant">${echapper(formaterArgent(personne.solde))}</p><p class="meta">${echapper(detailCarte)}</p></section>`
    : blocCache("Solde", "Le solde reste caché.");
  const epargne = peutVoir(personne, "epargne")
    ? `<section class="section"><h2>Épargne</h2><div class="pile">${personne.objectifs.length ? personne.objectifs.map((objectif) => blocObjectif(personne, objectif, false)).join("") : `<p class="empty-state">Aucun objectif.</p>`}</div></section>`
    : blocCache("Épargne", "L’épargne reste cachée.");
  const operations = peutVoir(personne, "operations")
    ? `<section class="section"><h2>Opérations</h2>${listeOperations(personne.operations)}</section>`
    : blocCache("Opérations", "Les opérations restent cachées.");
  const argent = peutVoir(personne, "solde") || peutVoir(personne, "epargne") || peutVoir(personne, "operations")
    ? `${solde}${epargne}${operations}`
    : "";
  const demandes = personne.demandes.length
    ? personne.demandes.map((demande) => articleDemande(personne, demande, false, true)).join("")
    : `<p class="empty-state">Aucune demande.</p>`;
  const rendezVous = personne.rendezVous.length
    ? personne.rendezVous.map((rdv) => articleRendezVous(personne, rdv, false)).join("")
    : `<p class="empty-state">Aucun rendez-vous.</p>`;
  const notes = personne.notes.length
    ? personne.notes.map((note) => `<article class="panel" id="note-${echapper(note.id)}"><p class="texte-libre">${echapper(note.texte)}</p><p class="meta">${echapper(formaterMoment(note.date, note.heure))}</p></article>`).join("")
    : `<p class="empty-state">Aucune note.</p>`;
  return `<p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>
    <p class="kicker">Personne accompagnée · ${echapper(scenario.organisme.nom)}</p>
    ${avisConsentement(personne, "intervenant")}
    ${argent}
    <section class="section"><h2>Demandes</h2><div class="pile">${demandes}</div></section>
    <section class="section"><h2>Rendez-vous</h2><div class="pile">${rendezVous}</div></section>
    <section class="section"><h2>Notes d’accompagnement</h2><div class="pile">${notes}</div>${formulaireNote(personne.id)}</section>`;
}

function vueDemandes() {
  const ouvertes = demandesOuvertes(personnes);
  const repondues = [];
  for (const personne of personnes) {
    for (const demande of personne.demandes) {
      if (demande.etat === "repondue") repondues.push({ personne, demande });
    }
  }
  repondues.sort((a, b) => `${b.demande.date}T${b.demande.heure}`.localeCompare(`${a.demande.date}T${a.demande.heure}`));
  const blocOuvertes = ouvertes.length
    ? ouvertes.map(({ personne, demande }) => articleDemande(personne, demande, true, true)).join("")
    : `<p class="empty-state">Aucune demande ouverte.</p>`;
  const blocRepondues = repondues.length
    ? `<section class="section"><h2>Déjà répondues</h2><div class="pile">${repondues.map(({ personne, demande }) => articleDemande(personne, demande, true, false)).join("")}</div></section>`
    : "";
  return `<div class="pile">${blocOuvertes}</div>${blocRepondues}`;
}

function vueRendezVousIntervenant() {
  const aVenir = rendezVousAVenir(personnes, scenario.aujourdhui);
  const passes = rendezVousPasses(personnes, scenario.aujourdhui);
  return `<section class="section"><h2>À venir</h2><div class="pile">${aVenir.length ? aVenir.map(({ personne, rdv }) => articleRendezVous(personne, rdv, true)).join("") : `<p class="empty-state">Aucun rendez-vous à venir.</p>`}</div></section>
    <section class="section"><h2>Déjà passés</h2><div class="pile">${passes.length ? passes.map(({ personne, rdv }) => articleRendezVous(personne, rdv, true)).join("") : `<p class="empty-state">Aucun rendez-vous passé.</p>`}</div></section>`;
}

function vueNotes() {
  const liste = [];
  for (const personne of personnes) {
    for (const note of personne.notes) liste.push({ personne, note });
  }
  liste.sort((a, b) => `${b.note.date}T${b.note.heure}`.localeCompare(`${a.note.date}T${a.note.heure}`));
  const blocs = liste.length
    ? liste.map(({ personne, note }) => `<article class="panel" id="note-${echapper(note.id)}"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><p class="texte-libre">${echapper(note.texte)}</p><p class="meta">${echapper(formaterMoment(note.date, note.heure))}</p></article>`).join("")
    : `<p class="empty-state">Aucune note pour le moment.</p>`;
  return `${formulaireNote(null)}<section class="section"><div class="pile">${blocs}</div></section>`;
}

function vueMessagesIntervenant(id) {
  if (!id) {
    const lignes = personnesTriees().map((personne) => {
      const dernier = personne.messages[personne.messages.length - 1];
      const detail = dernier
        ? `${extrait(dernier.texte)} · ${formaterMoment(dernier.date, dernier.heure)}`
        : "Aucun message";
      return `<li><a href="#/intervenant/messages/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(detail)}</small></a></li>`;
    }).join("");
    return `<ul class="entity-list">${lignes}</ul>`;
  }
  const personne = trouverPersonne(personnes, id);
  if (!personne) {
    return `<p class="notice">Cette personne n’est pas dans la démo.</p><p class="fil"><a href="#/intervenant/messages">Toutes les conversations</a></p>`;
  }
  return `<p class="fil"><a href="#/intervenant/messages">Toutes les conversations</a></p>
    ${filMessages(personne, "intervenant")}
    ${formulaireMessage(personne.id)}`;
}

function vueInconnue(role) {
  const href = role === "intervenant" ? "#/intervenant/tableau" : "#/membre/accueil";
  const libelle = role === "intervenant" ? "Retour au tableau de bord" : "Retour à l’accueil";
  return `<p class="notice">Cette page n’existe pas dans la démo.</p><p class="fil"><a href="${href}">${libelle}</a></p>`;
}

function titreDe(route) {
  if (!routeValide(route)) return "Page introuvable";
  if (route.role === "membre") {
    const personne = membreDemo();
    return {
      accueil: `Bonjour ${personne.prenom}`,
      carte: "Ma carte",
      operations: "Mes opérations",
      epargne: "Mon épargne",
      aide: "Demander de l’aide",
      "rendez-vous": "Mes rendez-vous",
      messages: `Messages avec ${scenario.intervenant.prenom}`,
    }[route.vue];
  }
  if (route.vue === "personnes" && route.id) {
    const personne = trouverPersonne(personnes, route.id);
    return personne ? nomComplet(personne) : "Personne introuvable";
  }
  if (route.vue === "messages" && route.id) {
    const personne = trouverPersonne(personnes, route.id);
    return personne ? `Messages avec ${personne.prenom}` : "Messages";
  }
  return {
    tableau: "Tableau de bord",
    personnes: "Personnes accompagnées",
    demandes: "Demandes",
    "rendez-vous": "Rendez-vous",
    notes: "Notes d’accompagnement",
    messages: "Messages",
  }[route.vue];
}

function corpsDe(route) {
  if (!routeValide(route)) return vueInconnue(route.role);
  if (route.role === "membre") {
    const personne = membreDemo();
    if (route.vue === "accueil") return vueAccueil(personne);
    if (route.vue === "carte") return vueCarte(personne);
    if (route.vue === "operations") return vueOperations(personne);
    if (route.vue === "epargne") return vueEpargne(personne);
    if (route.vue === "aide") return vueAide(personne);
    if (route.vue === "rendez-vous") return vueRendezVousMembre(personne);
    return vueMessagesMembre(personne);
  }
  if (route.vue === "tableau") return vueTableau();
  if (route.vue === "personnes") {
    if (!route.id) return vuePersonnes();
    const personne = trouverPersonne(personnes, route.id);
    if (!personne) return `<p class="notice">Cette personne n’est pas dans la démo.</p><p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>`;
    return vueFiche(personne);
  }
  if (route.vue === "demandes") return vueDemandes();
  if (route.vue === "rendez-vous") return vueRendezVousIntervenant();
  if (route.vue === "notes") return vueNotes();
  return vueMessagesIntervenant(route.id);
}

function majSelecteur(role) {
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) {
    const actif = bouton.dataset.basculer === role;
    bouton.setAttribute("aria-checked", actif ? "true" : "false");
    bouton.tabIndex = actif ? 0 : -1;
  }
}

function majTheme() {
  const sombre = document.documentElement.classList.contains("dark");
  const bouton = document.getElementById("theme");
  bouton.setAttribute("aria-pressed", sombre ? "true" : "false");
  bouton.setAttribute("aria-label", sombre ? "Activer le thème clair" : "Activer le thème sombre");
}

function remplirNavigation(route) {
  const courant = routeValide(route) ? route.vue : "";
  const navigation = document.getElementById("admin-nav");
  navigation.innerHTML = NAV[route.role].map(([vue, libelle, symbole]) => {
    const actuel = vue === courant ? ' aria-current="page"' : "";
    return `<a href="#/${route.role}/${vue}"${actuel}>${icone(symbole)}${echapper(libelle)}</a>`;
  }).join("");
  const lienCourant = navigation.querySelector("[aria-current='page']");
  if (lienCourant && navigation.scrollWidth > navigation.clientWidth) {
    navigation.scrollLeft = Math.max(0, lienCourant.offsetLeft - 16);
  }
}

function toast(texte) {
  const zone = document.getElementById("toast");
  zone.textContent = texte;
  zone.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => zone.classList.remove("visible"), 4200);
}

function reduitMouvement() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function afficher(options = {}) {
  const route = lireRoute();
  const titre = titreDe(route);
  document.body.dataset.vue = route.role;
  const titreEl = document.getElementById("titre");
  titreEl.textContent = titre;
  titreEl.classList.toggle("titre-accueil", route.role === "membre" && route.vue === "accueil");
  const libelleMenu = NAV[route.role].find(([vue]) => vue === route.vue)?.[1];
  titreEl.classList.toggle("titre-comme-menu", libelleMenu === titre);
  document.title = `${titre} — Unira`;
  const marque = route.role === "membre" ? nomComplet(membreDemo()) : nomIntervenant();
  document.getElementById("marque-laterale").textContent = marque;
  document.getElementById("marque-mobile").textContent = marque;
  majSelecteur(route.role);
  remplirNavigation(route);
  document.getElementById("admin-main").innerHTML = corpsDe(route);
  if (options.focus && !garderFocusSelecteur) {
    const cible = document.getElementById(options.focus);
    if (cible) {
      cible.tabIndex = -1;
      cible.focus({ preventScroll: true });
      if (options.focus === "titre") {
        window.scrollTo({ top: 0, behavior: reduitMouvement() ? "auto" : "smooth" });
      } else {
        cible.scrollIntoView({ block: "center", behavior: reduitMouvement() ? "auto" : "smooth" });
      }
    }
  }
  garderFocusSelecteur = false;
}

function sauvegarder() {
  ecrirePersonnes(personnes, localStorage);
}

function montrerErreur(form, message) {
  const zone = form.querySelector(".field-error");
  const champ = form.querySelector("textarea");
  zone.hidden = false;
  zone.textContent = message;
  champ.setAttribute("aria-invalid", "true");
  champ.setAttribute("aria-describedby", zone.id);
  champ.focus();
}

function basculer(role) {
  const route = lireRoute();
  if (route.role === role && routeValide(route)) return;
  const chemin = vueCorrespondante(role, route);
  const cible = `#/${role}/${chemin}`;
  if (location.hash === cible) afficher({ focus: garderFocusSelecteur ? null : "titre" });
  else location.hash = cible;
}

function onClic(event) {
  const radio = event.target.closest("[data-basculer]");
  if (radio) {
    basculer(radio.dataset.basculer);
    return;
  }
  if (event.target.closest("#theme")) {
    const sombre = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", sombre);
    localStorage.setItem("unira-theme", sombre ? "sombre" : "clair");
    majTheme();
    return;
  }
  if (event.target.closest("#revenir")) {
    document.getElementById("boite-revenir").showModal();
    return;
  }
  const etatBtn = event.target.closest("[data-etat-demande]");
  if (etatBtn) {
    const resultat = changerEtatDemande(personnes, etatBtn.dataset.etatDemande, etatBtn.dataset.etat);
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: `demande-${resultat.demande.id}` });
    toast(`Demande mise à jour. ${resultat.personne.prenom} verra le nouvel état.`);
    return;
  }
  const epargneBtn = event.target.closest("[data-epargne]");
  if (epargneBtn) {
    const centimes = Number(epargneBtn.dataset.centimes);
    const resultat = mettreDeCote(
      personnes,
      scenario.membreDemo,
      epargneBtn.dataset.epargne,
      centimes / 100,
      momentDemo(scenario),
    );
    if (!resultat.ok) {
      toast("Il n’y a pas assez d’argent sur la carte.");
      return;
    }
    sauvegarder();
    afficher({ focus: `objectif-${epargneBtn.dataset.epargne}` });
    toast(`${formaterArgent(centimes / 100, centimes % 100 !== 0)} mis de côté. Le solde a baissé d’autant.`);
  }
}

function onEnvoyer(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.action) return;
  event.preventDefault();
  const texte = new FormData(form).get("texte");
  const moment = momentDemo(scenario);
  if (form.dataset.action === "demande") {
    const resultat = ajouterDemande(personnes, scenario.membreDemo, texte, moment);
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez quelques mots avant d’envoyer.");
      return;
    }
    sauvegarder();
    afficher({ focus: `demande-${resultat.demande.id}` });
    toast(`Demande envoyée. ${scenario.intervenant.prenom} la voit dans ses demandes.`);
    return;
  }
  if (form.dataset.action === "message") {
    const de = lireRoute().role === "membre" ? "membre" : "intervenant";
    const resultat = ajouterMessage(personnes, form.dataset.personne, de, texte, moment);
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez un message avant d’envoyer.");
      return;
    }
    sauvegarder();
    afficher({ focus: `message-${resultat.message.id}` });
    toast("Message envoyé.");
    return;
  }
  if (form.dataset.action === "note") {
    const personneId = form.dataset.personne || new FormData(form).get("personne");
    const resultat = ajouterNote(personnes, personneId, texte, moment);
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez la note avant de l’enregistrer.");
      return;
    }
    const personne = trouverPersonne(personnes, personneId);
    sauvegarder();
    afficher({ focus: `note-${resultat.note.id}` });
    toast(`Note enregistrée. ${personne.prenom} ne la voit pas.`);
  }
}

function onToucheSelecteur(event) {
  const touches = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"];
  if (!touches.includes(event.key)) return;
  const boutons = [...document.querySelectorAll(".vue-switch [data-basculer]")];
  const index = boutons.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const sens = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const cible = boutons[(index + sens + boutons.length) % boutons.length];
  garderFocusSelecteur = true;
  basculer(cible.dataset.basculer);
  cible.focus();
}

function afficherErreurLecture() {
  document.getElementById("titre").textContent = "Démo Unira";
  document.title = "Démo Unira";
  document.getElementById("admin-main").innerHTML = `<div class="panel lecture-impossible"><h2>La démo n’a pas pu lire les données.</h2><p>Ouvrez-la avec un petit serveur, puis allez à l’adresse affichée. Par exemple&nbsp;: <code>python3 -m http.server 8765</code></p></div>`;
}

function demarrer() {
  if (!/^#\/(membre|intervenant)\//.test(location.hash)) {
    history.replaceState(null, "", "#/membre/accueil");
  }
  majTheme();
  document.body.addEventListener("click", onClic);
  document.body.addEventListener("submit", onEnvoyer);
  document.querySelector(".vue-switch").addEventListener("keydown", onToucheSelecteur);
  document.getElementById("boite-revenir").addEventListener("close", (event) => {
    if (event.target.returnValue !== "ok") return;
    effacerPersonnes(localStorage);
    personnes = personnesInitiales(scenario);
    afficher({ focus: "titre" });
    toast("Données de départ rétablies.");
  });
  window.addEventListener("hashchange", () => afficher({ focus: "titre" }));
  afficher();
}

try {
  const reponseScenario = await fetch(new URL("../data/scenario.json", import.meta.url));
  if (!reponseScenario.ok) throw new Error("lecture");
  scenario = await reponseScenario.json();
  personnes = lirePersonnes(scenario, localStorage);
  demarrer();
} catch {
  afficherErreurLecture();
}
