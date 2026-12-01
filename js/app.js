/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Infrastructure commune : courriel, documents, numéro, courrier, textos.
   Unira ne touche pas à l’argent. L’intervenante ne lit pas les courriels. */

import {
  dateLisible,
  echapper,
  formaterAdresse,
  momentLisible,
} from "./texte.js";
import {
  QUOTA_DESTINATAIRES,
  QUOTA_ENVOIS,
  ajouterCourriel,
  ajouterDocument,
  TYPES_DOCUMENT,
  apercuIntervenant,
  contenuDocumentVisible,
  depotVerrouille,
  effacerPersonnes,
  ecrirePersonnes,
  lirePersonnes,
  ajouterDemarche,
  ajouterRendezVous,
  basculerEtapeDemarche,
  changerAcces,
  classerAcces,
  confirmerRendezVous,
  demanderAccesEquipe,
  ajouterContact,
  ajouterLettre,
  confirmerRecuperation,
  contactsPourRole,
  dateRappelDomiciliation,
  enregistrerFiche,
  envoyerMiniListe,
  envoyerRappelTexto,
  enveloppesARetirer,
  etatAccesEquipe,
  evenementsAgenda,
  fichePourRole,
  lierOrganisme,
  preparerRecuperation,
  reglerProtection,
  reglerProcuration,
  retirerContact,
  marquerRemise,
  mentionNonPartage,
  momentDemo,
  noterConsultation,
  peutConfirmerRendezVous,
  personnesInitiales,
  reglerConsentement,
  reglerOriginaux,
  reglerPartageDocument,
  reporterRendezVous,
  preparerRenouvellement,
  passeFiltreDocument,
  passeFiltreBillet,
  billetVisiblePour,
  accesEquipeActif,
  repondreAccesEquipe,
  resumeCourriel,
  signalerPerte,
  SUJETS_BILLET,
  trouverBillet,
  trouverPersonne,
  billetsPersonne,
  changerStatutBillet,
  ouvrirBillet,
  repondreBillet,
} from "./store.js";
import { htmlAttestation, renduAttestation, renduSpecimen } from "./specimens.js";

const VUES_MEMBRE = ["accueil", "messages", "papiers", "agenda", "acces", "pres", "support"];
const VUES_INTERVENANT = ["tableau", "personnes", "agenda", "acces", "papiers", "pres", "support"];

const ICONES = {
  accueil: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
  courriel: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
  documents: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
  telephone: '<path d="M8 3h8v18H8z"/><path d="M11 18h2"/>',
  courrier: '<path d="M4 11.5 12 6l8 5.5"/><path d="M6 11v8h12v-8"/><path d="M6 15h12"/><path d="M18 8V4.5"/><path d="M18 4.5h3.5"/>',
  textos: '<path d="M5 6h14v9H8l-3 3z"/>',
  consentements: '<path d="m5 12 5 5L20 7"/>',
  tableau: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  personnes: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="9.5" cy="8" r="3"/>',
  demarches: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="m4 6 .8.8L6.5 5M4 12l.8.8L6.5 11M4 18l.8.8L6.5 17"/>',
  agenda: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  acces: '<circle cx="9" cy="14" r="3.2"/><path d="M11.4 12.2 20 4.5 18 7.5h-2.2L14.2 9"/>',
  perte: '<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16h.01"/>',
  pres: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.2"/>',
  messages: '<path d="M5 6h14v9H8l-3 3z"/>',
  papiers: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
  support: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.5 1-1.5 1.9V14"/><path d="M12 17h.01"/>',
};

const NAV = {
  membre: [
    ["accueil", "Accueil", "accueil"],
    ["messages", "Messages", "messages"],
    ["papiers", "Courrier et papiers", "papiers"],
    ["agenda", "Agenda", "agenda"],
    ["acces", "Accès", "acces"],
    ["pres", "Près d’ici", "pres"],
    ["support", "Support", "support"],
  ],
  intervenant: [
    ["tableau", "Tableau", "tableau"],
    ["personnes", "Personnes", "personnes"],
    ["agenda", "Agenda", "agenda"],
    ["acces", "Accès", "acces"],
    ["papiers", "Courrier et papiers", "papiers"],
    ["pres", "Près d’ici", "pres"],
    ["support", "Support", "support"],
  ],
};

const CLASSES = { courrier: "Courrier", piece: "Pièce officielle", autre: "Autre" };
const CATEGORIES = {
  identite: "Pièce d’identité",
  impots: "Impôts et revenus",
  sante: "Santé",
  logement: "Logement et aide",
};
const VALIDITES = { valide: "Valide", bientot: "Expire bientôt", expire: "Expiré" };
const STATUTS_DEMARCHE = {
  "a-faire": "À faire",
  "en-cours": "En cours",
  "en-attente": "En attente d’un organisme",
  termine: "Terminé",
};
const STATUTS_RDV = { confirme: "Confirmé", "a-confirmer": "À confirmer", reporte: "Reporté" };
let filtreDemarche = { personne: "", statut: "" };
let filtreBillet = "tous";
let filtreDocument = "tous";
let agenda = { personne: "" };
const ETATS_PLI = {
  numerise: "Numérisé et déposé",
  "non-ouvert": "Fermée, à remettre en main propre",
  "a-retirer": "À retirer au comptoir",
  "scelle-casier": "Enveloppe rigide, au casier",
  "en-transit": "En transit",
  remis: "Remis en main propre",
};
const ETAPES_PERTE = [
  "Signalement reçu",
  "Ligne suspendue et dépôt verrouillé sur l’appareil perdu",
  "Appareil de remplacement préparé, avec le même numéro",
  "Remis en main propre",
];

let scenario = null;
let personnes = [];
let garderFocusSelecteur = false;
let toastTimer = 0;

function formaterMoment(date, heure) {
  return momentLisible(date, heure, scenario?.aujourdhui || "");
}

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

function normaliserRoute(role, vue, reste) {
  if (vue === "rendezvous") return { vue: "agenda", sous: null, id: null };
  if (role === "membre") {
    if (vue === "courriel") return { vue: "messages", sous: "courriel", id: reste[0] || null };
    if (vue === "telephone") return { vue: "messages", sous: "telephone", id: null };
    if (vue === "textos") return { vue: "messages", sous: "textos", id: null };
    if (vue === "documents") return { vue: "papiers", sous: "documents", id: null };
    if (vue === "courrier") return { vue: "papiers", sous: "courrier", id: null };
    if (vue === "consentements") return { vue: "acces", sous: "consentements", id: null };
    if (vue === "messages") {
      const sous = ["courriel", "telephone", "textos"].includes(reste[0]) ? reste[0] : "courriel";
      return { vue, sous, id: sous === "courriel" ? reste[1] || null : null };
    }
    if (vue === "papiers") {
      const sous = ["documents", "courrier"].includes(reste[0]) ? reste[0] : "documents";
      return { vue, sous, id: null };
    }
    if (vue === "support") return { vue, sous: reste[0] || null, id: null };
    return { vue, sous: null, id: reste[0] || null };
  }
  if (vue === "demarches") return { vue: "personnes", sous: "demarches", id: null };
  if (vue === "courriel") return { vue: "papiers", sous: "courrier", id: null };
  if (vue === "documents") return { vue: "papiers", sous: "documents", id: null };
  if (vue === "courrier") return { vue: "papiers", sous: "courrier", id: null };
  if (vue === "perte") return { vue: "support", sous: "perte", id: null };
  if (vue === "personnes") {
    if (reste[0] === "demarches") return { vue, sous: "demarches", id: null };
    return { vue, sous: null, id: reste[0] || null };
  }
  if (vue === "papiers") {
    const sous = ["documents", "courrier"].includes(reste[0]) ? reste[0] : "courrier";
    return { vue, sous, id: null };
  }
  if (vue === "support") return { vue, sous: reste[0] || null, id: null };
  return { vue, sous: null, id: reste[0] || null };
}

function lireRoute() {
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const role = morceaux[0] === "intervenant" ? "intervenant" : "membre";
  const vueBrute = morceaux[1] || (role === "membre" ? "accueil" : "tableau");
  return { role, ...normaliserRoute(role, vueBrute, morceaux.slice(2)) };
}

function routeValide(route) {
  if (route.role === "membre") return VUES_MEMBRE.includes(route.vue);
  if (route.vue === "personnes") return true;
  return VUES_INTERVENANT.includes(route.vue);
}

function vueCorrespondante(roleCible, route) {
  if (route.vue === "agenda" || route.vue === "acces" || route.vue === "pres") return route.vue;
  if (route.vue === "support") {
    if (roleCible === "membre") {
      const visible = route.sous && billetVisiblePour(personnes, route.sous, "membre", scenario.membreDemo);
      return visible ? `support/${route.sous}` : "support";
    }
    if (route.sous && route.sous !== "perte") return `support/${route.sous}`;
    return "support";
  }
  if (route.vue === "papiers") return `papiers/${route.sous || (roleCible === "membre" ? "documents" : "courrier")}`;
  if (route.vue === "messages") {
    return roleCible === "intervenant" ? "tableau" : "messages/courriel";
  }
  if (roleCible === "intervenant") return "tableau";
  return "accueil";
}

function sousNav(libelle, onglets, actif) {
  const liens = onglets.map(([id, texte, href]) => `<a href="${href}"${id === actif ? ' aria-current="page"' : ""}>${echapper(texte)}</a>`).join("");
  return `<nav class="sous-nav" aria-label="${echapper(libelle)}">${liens}</nav>`;
}

function libelleClasse(classe) {
  return CLASSES[classe] || "Autre";
}

function journalDocument(document) {
  const lignes = Array.isArray(document.consultations) ? document.consultations : [];
  if (!lignes.length) return "";
  const items = lignes.map((entree) => `<li>${echapper(entree.qui)} l’a vu le ${echapper(formaterMoment(entree.date, entree.heure))}.</li>`).join("");
  return `<div class="journal-bloc"><h3 class="journal-titre">Qui l’a vu</h3><ul class="journal">${items}</ul></div>`;
}

function titreAcces(acces) {
  const equipe = acces.equipe ? ` · ${acces.equipe}` : "";
  const contact = acces.contact ? ` — ${acces.contact}` : "";
  return `${acces.organisme}${equipe}${contact}`;
}

function lignePeriodeAcces(acces) {
  if (acces.statut === "actif" && acces.dateActivation) return `Activé le ${formaterMoment(acces.dateActivation)}`;
  if (acces.statut === "en-attente" && acces.dateDemande) return `Demande envoyée le ${formaterMoment(acces.dateDemande)}`;
  if (acces.dateActivation && acces.dateFin) {
    const motif = acces.motifDetail ? ` · ${acces.motifDetail}` : "";
    return `Actif du ${formaterMoment(acces.dateActivation)} au ${formaterMoment(acces.dateFin)}${motif}`;
  }
  if (acces.motifDetail && acces.dateFin) return `${acces.motifDetail} le ${formaterMoment(acces.dateFin)}`;
  return acces.motifDetail || "";
}

function boutonsAcces(acces, personneId, role) {
  const base = `data-personne="${echapper(personneId)}" data-acces-id="${echapper(acces.id)}"`;
  if (role === "membre") {
    if (acces.statut === "actif") {
      return `<button type="button" class="btn acces-bouton" data-acces-action="retirer" ${base}>Retirer l’accès</button>`;
    }
    if (acces.statut === "en-attente") {
      return `<button type="button" class="btn primary acces-bouton" data-acces-action="autoriser" ${base}>Autoriser l’accès</button><button type="button" class="btn acces-bouton" data-acces-action="refuser" ${base}>Refuser</button>`;
    }
    return `<button type="button" class="btn primary acces-bouton" data-acces-action="reactiver" ${base}>Réactiver l’accès</button>`;
  }
  if (acces.statut === "en-attente") {
    return `<button type="button" class="btn acces-bouton" data-acces-action="annuler" ${base}>Annuler la demande</button>`;
  }
  if (acces.statut === "inactif") {
    const libelle = acces.dateActivation ? "Demander l’accès à nouveau" : "Demander l’accès";
    return `<button type="button" class="btn primary acces-bouton" data-acces-action="demander" ${base}>${libelle}</button>`;
  }
  return "";
}

function carteAcces(acces, personne, role) {
  const titre = role === "intervenant"
    ? `<a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a>`
    : echapper(titreAcces(acces));
  const actions = boutonsAcces(acces, personne.id, role);
  return `<article class="panel acces-carte"><h3>${titre}</h3><p class="meta">Portée : ${echapper(acces.portee)}</p><p class="meta">${echapper(lignePeriodeAcces(acces))}</p>${actions ? `<div class="actions">${actions}</div>` : ""}</article>`;
}

function sectionAcces(titre, cartes, vide) {
  return `<section class="section acces-section"><h2>${titre}</h2><div class="pile">${cartes || `<p class="empty-state">${vide}</p>`}</div></section>`;
}

function resumeAccesMembre(personne) {
  const comptes = classerAcces(personne);
  const actifs = comptes.actifs.length;
  const attente = comptes.attente.length;
  const phraseActifs = `${actifs} accès actif${actifs > 1 ? "s" : ""}`;
  const phraseAttente = `${attente} demande${attente > 1 ? "s" : ""} en attente`;
  return `<section class="acces-resume"><p><strong>${phraseActifs}</strong> · ${phraseAttente}</p><a class="btn primary" href="#/membre/acces">Gérer mes accès</a></section>`;
}

const PARTENAIRES = [
  ["Aide à l’habitation du Fleuve", "Habitation"],
  ["Clinique communautaire du Littoral", "Santé communautaire"],
];

function formulaireLier(personne) {
  const actifs = new Set(classerAcces(personne).actifs.map((acces) => acces.organisme));
  const options = PARTENAIRES.filter(([nom]) => !actifs.has(nom)).map(([nom]) => `<option value="${echapper(nom)}">${echapper(nom)}</option>`).join("");
  return `<details class="panel replie"><summary>Donner l’accès à un autre organisme</summary><form data-action="lier-organisme" novalidate>
    <p class="meta">L’accès s’ouvre tout de suite. Vous pouvez le retirer quand vous voulez.</p>
    <div class="field"><label for="lier-organisme">Organisme partenaire</label><select id="lier-organisme" name="organisme"><option value="">Choisir un organisme</option>${options}</select></div>
    <div class="field"><label for="lier-autre">Ou écrivez son nom</label><input id="lier-autre" name="autre" maxlength="120"></div>
    <div class="actions"><button class="btn primary" type="submit">Donner l’accès</button></div>
  </form></details>`;
}

function formulaireFiche(personne) {
  const fiche = personne.ficheVolontaire || {};
  return `<details class="panel replie"><summary>Ce que je veux que l’équipe sache</summary><form id="fiche-volontaire" data-action="fiche-volontaire">
    <p class="meta">Facultatif : votre langue, le meilleur moment pour vous joindre, vos besoins d’accessibilité.</p>
    <label class="ligne-choix"><input type="checkbox" name="partagee"${fiche.partagee ? " checked" : ""}> Partager cette note avec mon équipe</label>
    <div class="field"><label for="fiche-langue">Langue préférée</label><input id="fiche-langue" name="langue" maxlength="80" value="${echapper(fiche.langue || "")}"></div>
    <div class="field"><label for="fiche-joindre">Meilleur moment ou canal</label><input id="fiche-joindre" name="joindre" maxlength="160" value="${echapper(fiche.joindre || "")}"></div>
    <div class="field"><label for="fiche-acces">Accessibilité</label><textarea id="fiche-acces" name="accessibilite" maxlength="280">${echapper(fiche.accessibilite || "")}</textarea></div>
    <div class="field"><label for="fiche-demarches">Démarches déjà en cours</label><textarea id="fiche-demarches" name="demarches" maxlength="280">${echapper(fiche.demarches || "")}</textarea></div>
    <div class="actions"><button class="btn primary" type="submit">Enregistrer</button></div>
  </form></details>`;
}

function vueAccesMembre(personne) {
  const comptes = classerAcces(personne);
  const inactifs = comptes.inactifs.map((acces) => carteAcces(acces, personne, "membre")).join("");
  return `<p class="lede">Qui peut voir vos documents. Vous choisissez chaque document un à un, et vous pouvez retirer un accès à tout moment.</p>
    ${comptes.attente.length ? sectionAcces("Demandes à répondre", comptes.attente.map((acces) => carteAcces(acces, personne, "membre")).join(""), "") : ""}
    ${sectionAcces("Accès ouverts", comptes.actifs.map((acces) => carteAcces(acces, personne, "membre")).join(""), "Aucun organisme n’a accès en ce moment.")}
    <section class="section"><h2>Mes choix</h2>${vueConsentements(personne)}</section>
    ${formulaireFiche(personne)}
    ${formulaireLier(personne)}
    ${inactifs ? `<details class="panel replie"><summary>Accès passés</summary><div class="pile">${inactifs}</div></details>` : ""}`;
}

function pastilleAccesEquipe(personne) {
  const etat = etatAccesEquipe(personne);
  if (etat === "active") return `<p><span class="pill pill-repondue">Accès équipe d’accompagnement activé</span></p>`;
  if (etat === "en-attente") return `<p><span class="pill pill-recue">Demande en attente</span></p>`;
  return `<p><span class="pill pill-cours">Accès équipe d’accompagnement fermé</span></p>`;
}

function vueAccesIntervenant() {
  // L’intervenante ne voit que les accès de sa propre équipe. Ceux des autres organismes restent à la personne.
  const lignes = { actifs: [], attente: [], inactifs: [] };
  for (const personne of personnes) {
    const comptes = classerAcces(personne);
    const siens = (liste) => liste.filter((acces) => acces.equipeSoins);
    for (const acces of siens(comptes.actifs)) lignes.actifs.push(carteAcces(acces, personne, "intervenant"));
    for (const acces of siens(comptes.attente)) lignes.attente.push(carteAcces(acces, personne, "intervenant"));
    for (const acces of siens(comptes.inactifs)) lignes.inactifs.push(carteAcces(acces, personne, "intervenant"));
  }
  const sansDemande = personnes.filter((personne) => {
    const etat = etatAccesEquipe(personne);
    return etat !== "active" && etat !== "en-attente";
  });
  const choix = sansDemande.map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  const formulaire = sansDemande.length
    ? `<details class="panel replie"><summary>Demander l’accès pour une autre personne</summary><form data-action="demande-acces" novalidate><div class="field"><label for="demande-personne">Personne</label><select id="demande-personne" name="personne">${choix}</select></div><div class="actions"><button class="btn primary" type="submit">Demander l’accès</button></div></form></details>`
    : "";
  return `<p class="lede">Les personnes qui ont ouvert l’accès à votre équipe.</p>
    ${sectionAcces("Accès ouverts", lignes.actifs.join(""), "Aucun accès ouvert.")}
    ${lignes.attente.length ? sectionAcces("En attente de la personne", lignes.attente.join(""), "") : ""}
    ${lignes.inactifs.length ? sectionAcces("Accès fermés", lignes.inactifs.join(""), "") : ""}
    ${formulaire}`;
}

function sessionFermee() {
  try {
    return sessionStorage.getItem("unira-session-fermee") === "1";
  } catch {
    return false;
  }
}

function etapesPerte(perte) {
  const etape = perte?.etape ?? 0;
  const signale = etape >= 1;
  return `<ol class="etapes">${ETAPES_PERTE.map((libelle, index) => {
    const texte = `<span><strong>${index + 1}.</strong> ${echapper(libelle)}</span>`;
    if (!signale) return `<li>${texte}</li>`;
    const fait = etape >= index + 1;
    const pastille = fait
      ? `<span class="pill pill-repondue">Fait</span>`
      : `<span class="pill pill-recue">À faire</span>`;
    return `<li data-fait="${fait ? "oui" : "non"}">${texte}${pastille}</li>`;
  }).join("")}</ol>`;
}

function avisVerrou(personne) {
  if (!depotVerrouille(personne)) return "";
  return `<p class="notice">Le dépôt est verrouillé sur l’appareil perdu depuis le ${echapper(formaterMoment(personne.perte.date, personne.perte.heure))}. Le numéro reste le même.</p>`;
}

function carteAdresse(personne) {
  const lieu = echapper(personne.adresse).replace(/-/g, "\u2011");
  return `${nomComplet(personne)} — ${personne.code}<br>aux soins d’Unira<br>${lieu}`;
}

function prochainRendezVous(personne) {
  return (personne.rendezvous || [])
    .filter((rdv) => rdv.date >= scenario.aujourdhui)
    .sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`))[0];
}

function vueAccueil(personne) {
  const enveloppes = enveloppesARetirer(personne).length;
  const attente = classerAcces(personne).attente.length;
  const prochain = prochainRendezVous(personne);
  const phraseRdv = prochain
    ? `${prochain.objet}, le ${formaterMoment(prochain.date, prochain.heure)}`
    : "Aucun rendez-vous à venir";
  const lede = accesEquipeActif(personne)
    ? `${nomIntervenant()} vous accompagne. Choisissez par où commencer.`
    : "Choisissez par où commencer. Aucun organisme n’a d’accès actif en ce moment.";
  return `<p class="lede">${echapper(lede)}</p>
    <div class="cartes-action">
      <a class="carte-action" href="#/membre/papiers/courrier"><strong>Lire mon courrier</strong><small>${phraseEnveloppes(enveloppes)}</small></a>
      <a class="carte-action" href="#/membre/papiers/documents"><strong>Ouvrir mes papiers</strong><small>Pièces d’identité et lettres</small></a>
      <a class="carte-action" href="#/membre/messages/courriel"><strong>Voir mes messages</strong><small>Courriel, boîte vocale et textos</small></a>
      <a class="carte-action" href="#/membre/agenda"><strong>Mon prochain rendez-vous</strong><small>${echapper(phraseRdv)}</small></a>
      <a class="carte-action principal" href="#/membre/support"><strong>Demander de l’aide</strong><small>Écrire à l’équipe</small></a>
    </div>
    ${attente ? `<p class="notice"><a href="#/membre/acces">${attente} demande${attente > 1 ? "s" : ""} d’accès attend${attente > 1 ? "ent" : ""} votre réponse.</a></p>` : ""}
    <p class="meta">Votre numéro : <strong>${echapper(personne.numero)}</strong></p>
    ${avisVerrou(personne)}`;
}

function vueCourrielMembre(personne, id) {
  const quota = personne.courriels.filter((courriel) => courriel.dossier === "envoyes" && courriel.date === scenario.aujourdhui).length;
  if (id) {
    const courriel = personne.courriels.find((item) => item.id === id);
    if (!courriel) return `<p class="notice">Ce courriel n’est pas dans la démo.</p>`;
    return `<p class="fil"><a href="#/membre/messages/courriel">Tous les courriels</a></p>
      <article class="panel" id="courriel-${echapper(courriel.id)}">
        <h2>${echapper(courriel.objet)}</h2>
        <p class="meta">${echapper(courriel.auteurNom)} · ${formaterAdresse(courriel.expediteur)} · ${echapper(formaterMoment(courriel.date, courriel.heure))}</p>
        <p class="texte-libre">${echapper(courriel.texte)}</p>
      </article>
      ${courriel.dossier === "envoyes" || /^vocale@/.test(courriel.expediteur) ? "" : `<form class="panel" data-action="courriel" novalidate autocomplete="off">
        <h2>Répondre</h2>
        <input type="hidden" name="destinataire" value="${echapper(courriel.expediteur)}">
        <input type="hidden" name="objet" value="Re\u00a0: ${echapper(courriel.objet)}">
        <div class="field"><label for="texte-courriel">Votre réponse à ${echapper(courriel.auteurNom)}</label><textarea id="texte-courriel" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
        <div class="actions"><button class="btn primary" type="submit">Envoyer</button></div>
      </form>`}`;
  }
  const liste = [...personne.courriels].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
  const lignes = liste.map((courriel) => `<li><a href="#/membre/messages/courriel/${echapper(courriel.id)}"><strong class="nom-lien">${echapper(courriel.objet)}</strong><small>${courriel.dossier === "envoyes" ? "Envoyé" : "Reçu"} · ${echapper(courriel.auteurNom)} · ${echapper(formaterMoment(courriel.date, courriel.heure))}</small></a></li>`).join("");
  const reste = QUOTA_ENVOIS - quota;
  const avisQuota = reste <= 3
    ? `<p class="meta">${reste > 0 ? `Encore ${reste} envoi${reste > 1 ? "s" : ""} possible${reste > 1 ? "s" : ""} aujourd’hui.` : "Plus d’envoi possible aujourd’hui. Vous recevez encore vos courriels."}</p>`
    : "";
  return `<p class="lede">Cette boîte est à vous. ${echapper(nomIntervenant())} ne lit pas vos courriels.</p>
    <section class="section"><ul class="entity-list">${lignes || `<li><p class="empty-state">Aucun message pour le moment.</p></li>`}</ul></section>
    <details class="panel replie">
      <summary>Écrire un courriel</summary>
      ${avisQuota}
      <form data-action="courriel" novalidate autocomplete="off">
        <div class="field"><label for="destinataire">À</label><input id="destinataire" name="destinataire" type="email" autocomplete="off"></div>
        <div class="field"><label for="objet">Objet</label><input id="objet" name="objet"></div>
        <div class="field"><label for="texte-courriel">Votre message</label><textarea id="texte-courriel" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
        <div class="actions"><button class="btn primary" type="submit">Envoyer</button></div>
      </form>
    </details>`;
}

function periodeRendezVous(rdv, aujourdhui) {
  if (rdv.date < aujourdhui) return "passes";
  if (rdv.date === aujourdhui) return "aujourdhui";
  const limite = new Date(`${aujourdhui}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + 7);
  const iso = limite.toISOString().slice(0, 10);
  if (rdv.date <= iso) return "semaine";
  return "avenir";
}

function badgeValidite(document) {
  const cle = document.validite || "valide";
  if (cle === "valide") return "";
  const classe = cle === "expire" ? "pill pill-expire" : cle === "bientot" ? "pill pill-recue" : "pill pill-repondue";
  return `<span class="${classe}">${echapper(VALIDITES[cle] || "Valide")}</span>`;
}

function libelleVignette(document) {
  return {
    ramq: "Assurance maladie",
    saaq: "Permis de conduire",
    naissance: "État civil",
    federal: "Revenu Canada",
    revenu: "Revenu Québec",
    convocation: "Santé Québec",
    logement: "Logement",
  }[document.specimen] || document.nom;
}

function vignetteDocument(personne, document) {
  const categorie = document.categorie || "identite";
  return `<button type="button" class="vignette vignette-${echapper(categorie)}" data-voir="${echapper(document.id)}" aria-label="Ouvrir : ${echapper(document.nom)}">
    <span class="vignette-cadre">${renduSpecimen(document, personne)}</span>
  </button>`;
}

function controlePartage(personne, document) {
  const prenom = scenario.intervenant.prenom;
  if (!personne.consentements.partage) {
    return "";
  }
  const phrase = document.partage ? `Partagé avec ${prenom}.` : "Privé.";
  return `<p class="meta">${echapper(phrase)} <button type="button" class="lien-texte" data-partage-document="${echapper(document.id)}" data-partage="${document.partage ? "non" : "oui"}">${document.partage ? "Ne plus partager" : `Partager avec ${echapper(prenom)}`}</button></p>`;
}

function renouvellementPrepare(personne, document) {
  return (personne.demarches || []).some((demarche) => demarche.marque === `renouvellement:${document.id}`);
}

function boutonRenouvellement(personne, document) {
  if (document.validite !== "bientot" && document.validite !== "expire") return "";
  if (renouvellementPrepare(personne, document)) return `<p class="meta">Renouvellement déjà préparé.</p>`;
  return `<button type="button" class="btn" data-renouveler="${echapper(document.id)}">Préparer le renouvellement</button>`;
}

function carteDocument(personne, document) {
  const verrouille = depotVerrouille(personne);
  const renouveler = boutonRenouvellement(personne, document);
  const voir = verrouille
    ? `<p class="meta">Le dépôt est verrouillé. Le document reste fermé.</p>`
    : renouveler ? `<div class="actions">${renouveler}</div>` : "";
  const categorie = CATEGORIES[document.categorie] || libelleClasse(document.classe);
  return `<article class="panel doc-carte" id="document-${echapper(document.id)}">
    ${verrouille ? "" : vignetteDocument(personne, document)}
    <div>
      <h2>${echapper(document.nom)}</h2>
      <p class="meta">${echapper(document.organisme || categorie)}${document.expiration ? ` · expire le ${echapper(formaterMoment(document.expiration))}` : ""}</p>
      ${document.deposePar === "intervenant" ? `<p class="meta">Déposé par ${echapper(scenario.intervenant.prenom)}, ${echapper(scenario.organisme.nom)}</p>` : ""}
      ${badgeValidite(document) ? `<div class="doc-badges">${badgeValidite(document)}</div>` : ""}
      ${document.conservation || document.papier ? `<p class="meta">${echapper(document.conservation || document.papier)}</p>` : ""}
      ${voir}
      ${journalDocument(document)}
      ${controlePartage(personne, document)}
    </div>
  </article>`;
}

function optionsTypesDocument() {
  return [`<option value="">Choisir un type</option>`]
    .concat(TYPES_DOCUMENT.map((type) => `<option value="${echapper(type.id)}">${echapper(type.libelle)}</option>`))
    .join("");
}

function champFichier(id) {
  return `<div class="field">
    <span id="etiquette-${id}">Fichier</span>
    <div class="choix-fichier">
      <label class="btn choix-fichier-bouton">Choisir un fichier<input id="${id}" name="fichier" type="file" class="choix-fichier-input" aria-labelledby="etiquette-${id}"></label>
      <span data-nom-fichier>Aucun fichier choisi</span>
    </div>
  </div>`;
}

function formulaireDepot(role) {
  const membre = role === "membre";
  const action = membre ? "document" : "document-intervenant";
  const typeId = membre ? "type-document" : "type-document-intervenant";
  const precisionId = membre ? "precision-document" : "precision-document-intervenant";
  const erreurId = membre ? "erreur-document" : "erreur-document-intervenant";
  const fichierId = membre ? "fichier-membre" : "fichier-intervenant";
  const personnesOptions = personnes.filter((personne) => accesEquipeActif(personne)).map((personne) => `<option value="${echapper(personne.id)}"${personne.id === scenario.membreDemo ? " selected" : ""}>${echapper(nomComplet(personne))}</option>`).join("");
  const choixPersonne = membre
    ? ""
    : `<div class="field"><label for="depot-personne">Personne</label><select id="depot-personne" name="personne">${personnesOptions}</select></div>`;
  const partage = membre && membreDemo().consentements.partage
    ? `<label class="ligne-choix"><input type="checkbox" name="partage"> Partager avec ${echapper(scenario.intervenant.prenom)}</label>`
    : membre
      ? ""
      : `<p class="meta">Le document appartient à la personne. Elle le voit tout de suite.</p>`;
  return `<details class="panel replie" id="depot-document"><summary>${membre ? "Ajouter un document" : "Déposer un document pour une personne"}</summary>
    <form data-action="${action}" novalidate>
      ${choixPersonne}
      ${champFichier(fichierId)}
      <div class="field"><label for="${typeId}">Type de document</label><select id="${typeId}" name="type" data-type-document>${optionsTypesDocument()}</select></div>
      <div class="field" data-precision hidden>
        <label for="${precisionId}">Quel est ce document ?</label>
        <input id="${precisionId}" name="precision" maxlength="120" placeholder="Carte d’autobus, lettre d’employeur, jugement…">
      </div>
      <div class="field"><label for="expiration-${fichierId}">Date d’expiration <span class="meta">(facultatif)</span></label><input id="expiration-${fichierId}" name="expiration" type="date"></div>
      ${partage}
      <span class="field-error" id="${erreurId}" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Déposer le document</button></div>
    </form></details>`;
}

function barreFiltresDocuments() {
  const boutons = [
    ["tous", "Tous"],
    ["bientot", "À renouveler"],
  ];
  return `<div class="actions filtres-documents">${boutons.map(([id, libelle]) => `<button type="button" class="btn" data-filtre-document="${id}" aria-pressed="${filtreDocument === id ? "true" : "false"}">${libelle}</button>`).join("")}</div>`;
}

function vueDocumentsMembre(personne) {
  const visibles = personne.documents.filter((document) => passeFiltreDocument(document, filtreDocument));
  const cartes = visibles.map((document) => carteDocument(personne, document)).join("");
  return `${avisVerrou(personne)}
    <p class="lede">Vos documents vous appartiennent. Touchez un document pour l’ouvrir.</p>
    ${formulaireDepot("membre")}
    ${barreFiltresDocuments()}
    <section class="section"><div class="doc-grille">${cartes || `<p class="empty-state">Aucun document à renouveler.</p>`}</div></section>`;
}

function vueTelephone(personne) {
  const liste = personne.vocaux.length
    ? personne.vocaux.map((vocal) => `<article class="panel"><h2>${echapper(vocal.de)}</h2><p class="texte-libre">${echapper(vocal.texte)}</p><p class="meta">${echapper(vocal.duree)} · ${echapper(formaterMoment(vocal.date, vocal.heure))}</p></article>`).join("")
    : `<p class="empty-state">Aucun message vocal pour le moment.</p>`;
  const ligne = depotVerrouille(personne)
    ? `<p class="notice">La ligne est suspendue sur l’appareil perdu. Le numéro ${echapper(personne.numero)} reste le vôtre.</p>`
    : "";
  return `<article class="panel"><p class="etiquette">Votre numéro</p><p class="fait-valeur">${echapper(personne.numero)}</p><p class="meta">Vous écoutez vos messages depuis n’importe quel téléphone, même celui de l’accueil.</p></article>
    ${ligne}
    <section class="section"><h2>Boîte vocale</h2><div class="pile">${liste}</div></section>
    ${carnetContacts(personne)}`;
}

function phraseEnveloppes(nombre) {
  if (nombre === 0) return "Aucune enveloppe à retirer";
  if (nombre === 1) return "1 enveloppe à retirer";
  return `${nombre} enveloppes à retirer`;
}

function ligneTextoPli(pli, role) {
  if (!pli.texto) return "";
  if (pli.texto.envoye) return `Texto d’arrivée envoyé le ${formaterMoment(pli.texto.date, pli.texto.heure)}.`;
  if (role === "intervenant") return "Texto d’arrivée en attente de l’accord de la personne.";
  return "Texto d’arrivée en attente de votre accord pour les textos.";
}

function phrasePliIntervenant(pli) {
  if (pli.etat === "non-ouvert") return "Fermée, à remettre en main propre. Personne ne l’ouvre.";
  if (/votre|vos/.test(pli.detail || "")) return "Ouverte avec l’accord de la personne, numérisée et déposée dans ses documents.";
  const texto = ligneTextoPli(pli, "intervenant");
  const etat = ETATS_PLI[pli.etat] || pli.etat;
  return texto ? `${etat}. ${texto}` : `${etat}. ${pli.detail}`;
}

function panneauRecuperation(personne, role) {
  const relais = personne.relais || { organisme: "Lauberivière", confiance: "" };
  const rec = personne.recuperation;
  const etat = rec?.etat === "confirmee"
    ? `Récupération confirmée le ${formaterMoment(rec.date, rec.heure)}, avec ${rec.voie === "confiance" ? rec.confiance : rec.organisme}.`
    : rec
      ? `Récupération préparée sans téléphone ni courriel, avec ${rec.voie === "confiance" ? rec.confiance : rec.organisme}.`
      : "Le compte s’ouvre et se récupère sans téléphone ni courriel, avec un relais de confiance ou une personne désignée.";
  const actions = role === "membre"
    ? (rec ? "" : `<button type="button" class="btn primary" data-recuperation="relais">Préparer avec ${echapper(relais.organisme)}</button><button type="button" class="btn" data-recuperation="confiance">Préparer avec ${echapper(relais.confiance || "ma personne de confiance")}</button>`)
    : rec && rec.etat !== "confirmee"
      ? `<button type="button" class="btn primary" data-confirmer-recuperation="${echapper(personne.id)}">Confirmer la récupération accompagnée</button>`
      : "";
  const accompagnement = role === "membre"
    ? `Un intervenant de ${relais.organisme} peut vous accompagner sur place. ${relais.confiance || "Votre personne de confiance"} peut aussi être présente.`
    : `Un intervenant de ${relais.organisme} peut l’accompagner sur place. Sa personne de confiance peut aussi être présente.`;
  return `<section class="section" id="recuperation"><h2>Récupération sans appareil</h2><p>${echapper(etat)}</p><p class="meta">${echapper(accompagnement)}</p>${actions ? `<div class="actions">${actions}</div>` : ""}</section>`;
}

function carnetContacts(personne) {
  const contacts = contactsPourRole(personne, "membre");
  const cartes = contacts.map((contact) => `<article class="panel"><h3>${echapper(contact.nom)}</h3><p class="meta">${echapper(contact.lien)} · ${echapper(contact.numero)}</p><div class="actions"><button type="button" class="btn" data-appel="${echapper(contact.id)}">Appeler</button><button type="button" class="btn" data-texto-contact="${echapper(contact.id)}">Texto</button><button type="button" class="lien-texte" data-retirer-contact="${echapper(contact.id)}">Retirer du carnet</button></div></article>`).join("");
  return `<section class="section" id="contacts-utiles"><h2>Mes contacts utiles</h2><p class="meta">Ce carnet vous appartient. L’équipe ne voit pas ces numéros.</p><div class="pile">${cartes || `<p class="empty-state">Aucun contact pour le moment.</p>`}</div>
    <details class="panel replie"><summary>Ajouter un contact</summary>
    <form data-action="contact" novalidate>
      <div class="field"><label for="contact-nom">Nom</label><input id="contact-nom" name="nom" maxlength="80"></div>
      <div class="field"><label for="contact-lien">Lien</label><input id="contact-lien" name="lien" maxlength="80" placeholder="Proche, intervenant, ressource"></div>
      <div class="field"><label for="contact-numero">Numéro</label><input id="contact-numero" name="numero" maxlength="20"></div>
      <span class="field-error" id="erreur-contact" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Ajouter le contact</button></div>
    </form></details></section>`;
}

function blocProcuration(personne) {
  const procuration = personne.domiciliation?.procuration;
  if (procuration?.active) {
    return `<article class="panel"><h3>Procuration temporaire</h3><p>${echapper(procuration.nom)}, ${echapper(procuration.lien)}, peut récupérer le courrier jusqu’au ${echapper(formaterMoment(procuration.jusqua))}.</p><div class="actions"><button type="button" class="btn" data-revoquer-procuration>Mettre fin à la procuration</button></div></article>`;
  }
  return `<details class="panel replie"><summary>Laisser quelqu’un chercher mon courrier</summary><form data-action="procuration" novalidate>
    <p class="meta">Une personne proche peut récupérer votre courrier jusqu’à la date que vous choisissez.</p>
    <div class="field"><label for="procuration-nom">Nom</label><input id="procuration-nom" name="nom" maxlength="80"></div>
    <div class="field"><label for="procuration-lien">Lien</label><input id="procuration-lien" name="lien" maxlength="80" value="Proche"></div>
    <div class="field"><label for="procuration-date">Jusqu’au</label><input id="procuration-date" name="jusqua" type="date"></div>
    <span class="field-error" id="erreur-procuration" hidden></span>
    <div class="actions"><button class="btn primary" type="submit">Activer la procuration</button></div>
  </form></details>`;
}

function vueCourrierMembre(personne) {
  const nombre = enveloppesARetirer(personne).length;
  const rappel = dateRappelDomiciliation(personne.domiciliation?.echeance);
  const plis = personne.plis.map((pli) => `<article class="panel"><h3>${echapper(pli.description)}</h3><p class="meta">Arrivée le ${echapper(formaterMoment(pli.date))}</p><p class="texte-libre">${echapper(pli.detail || ETATS_PLI[pli.etat] || pli.etat)}</p></article>`).join("");
  const protection = personne.domiciliation?.protection ? " checked" : "";
  return `<section class="section"><h2>${phraseEnveloppes(nombre)}</h2><div class="pile">${plis || `<p class="empty-state">Aucune enveloppe pour le moment.</p>`}</div></section>
    <article class="panel"><p class="etiquette">Mon adresse pour le courrier</p><p class="texte-libre">${carteAdresse(personne)}</p><p class="meta">Elle ne révèle pas votre lieu de vie et reste la même si vous déménagez.${rappel ? ` À renouveler le ${echapper(formaterMoment(personne.domiciliation.echeance))}, on vous le rappellera.` : ""}</p>
    <label class="ligne-choix"><input type="checkbox" data-protection${protection}> Rappeler à l’équipe de garder mon lieu de vie confidentiel</label>
    <div class="actions"><button type="button" class="btn" data-attestation>Voir l’attestation d’adresse</button></div></article>
    ${blocProcuration(personne)}`;
}

function vueTextos(personne) {
  if (!personne.consentements.textos) {
    return `<p class="notice">Vous n’avez pas accepté les textos. Aucun rappel n’est envoyé.</p>`;
  }
  const rappels = personne.rappels.flatMap((rappel) => rappel.textos.map((texto) => `<article class="panel"><h2>${echapper(rappel.objet)}</h2><p class="texte-libre">${echapper(texto.texte)}</p><p class="meta">${echapper(texto.moment)} · ${echapper(formaterMoment(texto.date, texto.heure))} · ${texto.envoye ? "Envoyé" : "Prévu"}</p></article>`));
  const alertes = personne.alertes.map((alerte) => `<article class="panel"><h2>${echapper(alerte.objet || "Courrier reçu")}</h2><p class="texte-libre">${echapper(alerte.texte)}</p><p class="meta">${echapper(formaterMoment(alerte.date, alerte.heure))} · Envoyé</p></article>`);
  return `<p class="lede">Les textos ne contiennent pas le contenu de vos lettres. Ils disent seulement qu’il y a du courrier, ou qu’un rendez-vous approche.</p><div class="pile">${[...alertes, ...rappels].join("") || `<p class="empty-state">Aucun texto pour le moment.</p>`}</div>`;
}

function vueConsentements(personne) {
  const c = personne.consentements;
  const cases = [
    ["numerisation", "Numériser et classer mon courrier. Une personne peut vérifier si le classement est incertain."],
    ["textos", "Recevoir des textos de rappel, 48 h et 2 h avant un rendez-vous, et quand du courrier arrive."],
    ["sauvegarde", "Sauvegarder mes contacts pour remettre le téléphone en état si je le perds."],
    ["partage", `Permettre à ${scenario.intervenant.prenom} de voir les documents que je choisis, un à un.`],
    ["statistiques", "Compter des statistiques anonymes, sans mon nom, pour le bilan du projet."],
  ];
  const boutons = cases.map(([cle, libelle]) => `<label><input type="checkbox" data-consentement="${cle}"${c[cle] ? " checked" : ""}> ${echapper(libelle)}</label>`).join("");
  return `<p class="meta">Chaque choix compte tout de suite. Vous pouvez changer d’idée.</p>
    <form class="panel" id="qui-voit-quoi" data-action="consentements">
      <div class="choix">${boutons}</div>
      <fieldset>
        <legend>Courrier papier</legend>
        <label><input type="radio" name="ouvrir" value="oui" data-ouvrir="oui"${c.ouvrirCourrier ? " checked" : ""}> Unira peut ouvrir le courrier ordinaire pour le numériser.</label>
        <label><input type="radio" name="ouvrir" value="non" data-ouvrir="non"${c.ouvrirCourrier ? "" : " checked"}> Remettre mon courrier fermé, en main propre.</label>
      </fieldset>
      <fieldset>
        <legend>Originaux papier</legend>
        <label><input type="radio" name="originaux" value="destruction-30"${c.originaux === "destruction-30" ? " checked" : ""}> Garder 30 jours sous clé, puis détruire.</label>
        <label><input type="radio" name="originaux" value="casier"${c.originaux === "casier" ? " checked" : ""}> Garder les pièces officielles au casier jusqu’à ce que je les reprenne.</label>
      </fieldset>
    </form>`;
}

function vueTableau() {
  const aujourdhui = scenario.aujourdhui;
  const semaine = [];
  const expirations = [];
  for (const personne of personnes) {
    for (const rdv of personne.rendezvous || []) {
      const periode = periodeRendezVous(rdv, aujourdhui);
      if (periode === "aujourdhui" || periode === "semaine") semaine.push({ personne, rdv });
    }
    if (accesEquipeActif(personne)) {
      for (const document of personne.documents) {
        if (document.validite === "bientot" || document.validite === "expire") expirations.push({ personne, document });
      }
    }
  }
  semaine.sort((a, b) => `${a.rdv.date}T${a.rdv.heure}`.localeCompare(`${b.rdv.date}T${b.rdv.heure}`));
  const ligneRdv = semaine.map(({ personne, rdv }) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(formaterMoment(rdv.date, rdv.heure))} · ${echapper(nomComplet(personne))}</strong><small>${echapper(String(rdv.objet).replace(nomIntervenant(), "vous"))}${rdv.statut === "a-confirmer" ? " · à confirmer" : ""}</small></a></li>`).join("");
  const lignePiece = expirations.map(({ personne, document }) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(document.nom)} · ${echapper((VALIDITES[document.validite] || "").toLowerCase())}</small></a></li>`).join("");
  return `<section class="section"><h2>Demandes à traiter</h2>${listeBilletsTableau()}</section>
    <section class="section"><h2>Rendez-vous de la semaine</h2><ul class="entity-list">${ligneRdv || `<li><p class="empty-state">Aucun rendez-vous cette semaine.</p></li>`}</ul></section>
    ${lignePiece ? `<section class="section"><h2>Pièces à renouveler</h2><ul class="entity-list">${lignePiece}</ul></section>` : ""}`;
}

function resumePersonne(personne) {
  if (!accesEquipeActif(personne)) return etatAccesEquipe(personne) === "en-attente" ? "Demande d’accès envoyée" : "Accès fermé";
  const prochain = prochainRendezVous(personne);
  const enveloppes = enveloppesARetirer(personne).length;
  const morceaux = [];
  if (prochain) morceaux.push(`rendez-vous ${formaterMoment(prochain.date, prochain.heure)}`);
  if (enveloppes) morceaux.push(phraseEnveloppes(enveloppes).toLowerCase());
  return morceaux.length ? morceaux.join(" · ").replace(/^./, (lettre) => lettre.toUpperCase()) : "Rien à signaler";
}

function vuePersonnes() {
  const lignes = [...personnes].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr")).map((personne) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(resumePersonne(personne))}</small></a></li>`).join("");
  return `<ul class="entity-list">${lignes}</ul>`;
}

function vueFiche(personne) {
  const ouvert = accesEquipeActif(personne);
  const entete = `<p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>
    <p class="meta">${echapper(personne.numero)} · dossier ${echapper(personne.code)}</p>`;
  if (!ouvert) {
    const etat = etatAccesEquipe(personne);
    const action = etat === "en-attente"
      ? `<p class="meta">Votre demande d’accès attend sa réponse.</p>`
      : `<form data-action="demande-acces" novalidate><input type="hidden" name="personne" value="${echapper(personne.id)}"><div class="actions"><button class="btn primary" type="submit">Demander l’accès</button></div></form>`;
    return `${entete}<p class="notice">${echapper(personne.prenom)} n’a pas ouvert l’accès à votre équipe. Vous ne voyez ni ses documents ni son courrier.</p>${action}`;
  }
  const c = personne.consentements;
  const fiche = fichePourRole(personne, "intervenant");
  const prochain = prochainRendezVous(personne);
  const protection = personne.domiciliation?.protection
    ? `<p class="notice">Lieu de vie confidentiel : ne donnez que l’adresse de correspondance.</p>`
    : "";
  const note = fiche
    ? `<section class="section"><h2>Ce que ${echapper(personne.prenom)} veut que vous sachiez</h2><article class="panel"><p>${echapper([fiche.langue, fiche.joindre].filter(Boolean).join(". "))}</p>${fiche.accessibilite ? `<p class="texte-libre">${echapper(fiche.accessibilite)}</p>` : ""}</article></section>`
    : "";
  const docs = [...personne.documents].sort((a, b) => Number(contenuDocumentVisible(personne, b, "intervenant")) - Number(contenuDocumentVisible(personne, a, "intervenant"))).map((document) => {
    const visible = contenuDocumentVisible(personne, document, "intervenant");
    const action = visible
      ? `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Ouvrir</button>`
      : `<span class="meta">Privé</span>`;
    const quand = document.expiration
      ? `${document.validite === "expire" ? "Expiré le" : "Valide jusqu’au"} ${echapper(formaterMoment(document.expiration))}`
      : echapper(document.organisme || "");
    return `<li><div class="ligne-statique"><div><strong>${echapper(document.nom)}</strong><small>${quand}${document.validite === "bientot" ? " · <strong>à renouveler</strong>" : ""}</small></div>${action}</div></li>`;
  }).join("");
  const demarches = (personne.demarches || []).filter((demarche) => demarche.statut !== "termine").map((demarche) => {
    const cours = avancement(demarche);
    return `<li><a href="#/intervenant/personnes/demarches"><strong class="nom-lien">${echapper(demarche.titre)}</strong><small>${cours.faits} étape${cours.faits > 1 ? "s" : ""} sur ${cours.total}${demarche.echeance ? ` · avant le ${echapper(formaterMoment(demarche.echeance))}` : ""}</small></a></li>`;
  }).join("");
  const enveloppes = enveloppesARetirer(personne).length;
  const resume = resumeCourriel(personne);
  const perte = depotVerrouille(personne)
    ? `<section class="section"><h2>Appareil perdu</h2>${etapesPerte(personne.perte)}<div class="actions"><button type="button" class="btn primary" data-remise="${echapper(personne.id)}">Marquer l’appareil comme remis</button></div></section>`
    : `<p class="meta"><button type="button" class="lien-texte" data-perte="${echapper(personne.id)}">Signaler un appareil perdu ou volé</button></p>`;
  return `${entete}
    ${protection}
    ${avisVerrou(personne)}
    <ul class="coup-oeil-liste panel">
      <li>Prochain rendez-vous : ${prochain ? echapper(`${prochain.objet}, ${formaterMoment(prochain.date, prochain.heure)}`) : "aucun"}</li>
      <li>${phraseEnveloppes(enveloppes)}</li>
      <li>Textos : ${c.textos ? "acceptés" : "refusés"} · Courrier : ${c.ouvrirCourrier ? "peut être ouvert et numérisé" : "remis fermé"}</li>
      <li>Courriel : ${resume.recus} reçu${resume.recus > 1 ? "s" : ""}. Vous n’en voyez pas le contenu.</li>
    </ul>
    ${note}
    ${demarches ? `<section class="section"><h2>Démarches en cours</h2><ul class="entity-list">${demarches}</ul></section>` : ""}
    <section class="section"><h2>Documents</h2><ul class="entity-list">${docs || `<li><p class="empty-state">Aucun document.</p></li>`}</ul></section>
    ${perte}`;
}

function vueDocumentsIntervenant() {
  const cartes = [];
  for (const personne of personnes) {
    if (!accesEquipeActif(personne) || !personne.documents.length) continue;
    const lignes = personne.documents.map((document) => {
      const visible = contenuDocumentVisible(personne, document, "intervenant");
      const action = visible
        ? `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Ouvrir</button>`
        : `<span class="meta">Privé</span>`;
      return `<li><div class="ligne-statique"><div><strong>${echapper(document.nom)}</strong>${document.expiration ? `<small>Valide jusqu’au ${echapper(formaterMoment(document.expiration))}</small>` : ""}</div>${action}</div></li>`;
    }).join("");
    cartes.push(`<section class="section"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><ul class="entity-list">${lignes}</ul></section>`);
  }
  return `<p class="lede">Vous ouvrez seulement les documents que la personne a choisi de partager.</p>
    ${formulaireDepot("intervenant")}
    ${cartes.join("") || `<p class="empty-state">Aucun document partagé.</p>`}`;
}

function avancement(demarche) {
  const total = demarche.etapes?.length || 0;
  const faits = (demarche.etapes || []).filter((etape) => etape.fait).length;
  const largeur = total ? Math.round((faits / total) * 100) : 0;
  return { faits, total, largeur };
}

function piecesLiees(personne, demarche) {
  return (demarche.documents || []).map((id) => {
    const document = personne.documents.find((item) => item.id === id);
    if (!document) return "";
    if (contenuDocumentVisible(personne, document, "intervenant")) {
      return `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Ouvrir : ${echapper(document.nom)}</button>`;
    }
    const accord = document.genre === "m" ? "reste privé" : "reste privée";
    return `<p class="meta">${echapper(document.nom)} ${accord} chez ${echapper(personne.prenom)}.</p>`;
  }).join("");
}

function vueDemarches() {
  const optionsPersonnes = [`<option value="">Toutes les personnes</option>`].concat(personnes.map((personne) => `<option value="${echapper(personne.id)}"${filtreDemarche.personne === personne.id ? " selected" : ""}>${echapper(nomComplet(personne))}</option>`)).join("");
  const optionsStatuts = [`<option value="">En cours</option>`].concat(Object.entries(STATUTS_DEMARCHE).map(([cle, libelle]) => `<option value="${cle}"${filtreDemarche.statut === cle ? " selected" : ""}>${echapper(libelle)}</option>`)).join("");
  const cartes = [];
  for (const personne of personnes) {
    if (filtreDemarche.personne && personne.id !== filtreDemarche.personne) continue;
    for (const demarche of personne.demarches || []) {
      if (filtreDemarche.statut ? demarche.statut !== filtreDemarche.statut : demarche.statut === "termine") continue;
      const cours = avancement(demarche);
      const etapes = (demarche.etapes || []).map((etape) => `<label><input type="checkbox" data-etape="${echapper(etape.id)}" data-demarche="${echapper(demarche.id)}"${etape.fait ? " checked" : ""}> ${echapper(etape.libelle)}</label>`).join("");
      cartes.push(`<article class="panel"><h2>${echapper(demarche.titre)}</h2><p class="meta"><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a> · ${echapper(demarche.organisme)} · ${echapper(STATUTS_DEMARCHE[demarche.statut] || demarche.statut)}</p><p class="meta">${demarche.echeance ? `Échéance le ${echapper(formaterMoment(demarche.echeance))}` : "Sans échéance"} · ${cours.faits} étape${cours.faits > 1 ? "s" : ""} sur ${cours.total}</p><div class="jauge" role="meter" aria-valuemin="0" aria-valuemax="${cours.total}" aria-valuenow="${cours.faits}" aria-label="Avancement"><span style="width:${cours.largeur}%"></span></div><div class="demarche-etapes">${etapes}</div><div class="actions">${piecesLiees(personne, demarche)}</div></article>`);
    }
  }
  const choix = personnes.filter((personne) => accesEquipeActif(personne)).map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  return `<div class="filtre">
      <label>Personne<select id="filtre-personne">${optionsPersonnes}</select></label>
      <label>Statut<select id="filtre-statut">${optionsStatuts}</select></label>
    </div>
    <div class="pile">${cartes.join("") || `<p class="empty-state">Aucune démarche pour ce filtre.</p>`}</div>
    <details class="panel replie"><summary>Ajouter une démarche</summary><form data-action="demarche" novalidate>
      <div class="field"><label for="demarche-personne">Personne</label><select id="demarche-personne" name="personne">${choix}</select></div>
      <div class="field"><label for="demarche-titre">Titre</label><input id="demarche-titre" name="titre" maxlength="120"></div>
      <div class="field"><label for="demarche-organisme">Organisme</label><input id="demarche-organisme" name="organisme" maxlength="120"></div>
      <div class="field"><label for="demarche-echeance">Échéance</label><input id="demarche-echeance" name="echeance" type="date"></div>
      <span class="field-error" id="erreur-demarche" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Ajouter</button></div>
    </form></details>`;
}

function carteRendezVous(personne, rdv) {
  const lie = personne.documents.find((document) => document.id === rdv.documentId);
  const ouvert = Boolean(lie && contenuDocumentVisible(personne, lie, "intervenant"));
  const avenir = rdv.date >= scenario.aujourdhui;
  const boutons = [];
  if (avenir && peutConfirmerRendezVous(rdv)) boutons.push(`<button type="button" class="btn primary" data-confirmer-rdv="${echapper(rdv.id)}">Marquer confirmé</button>`);
  if (avenir && !rdv.rappelTexto?.envoye && personne.consentements.textos) boutons.push(`<button type="button" class="btn" data-texto-rdv="${echapper(rdv.id)}">Envoyer un rappel texto</button>`);
  if (ouvert) boutons.push(`<button type="button" class="btn" data-voir="${echapper(rdv.documentId)}" data-personne="${echapper(personne.id)}">Voir la convocation</button>`);
  if (avenir) boutons.push(`<button type="button" class="lien-texte" data-reporter-rdv="${echapper(rdv.id)}">Reporter d’une semaine</button>`);
  const objet = String(rdv.objet).replace(nomIntervenant(), "vous");
  const statut = rdv.statut === "a-confirmer" ? ` · <strong>à confirmer</strong>` : "";
  return `<article class="panel"><p class="etiquette">${echapper(formaterMoment(rdv.date, rdv.heure))}${statut}</p><h3><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a> · ${echapper(objet)}</h3><p class="meta">${echapper(rdv.lieu)}</p>${boutons.length ? `<div class="actions">${boutons.join("")}</div>` : ""}</article>`;
}

function vueRendezVous() {
  const groupes = [
    ["aujourdhui", "Aujourd’hui"],
    ["semaine", "Cette semaine"],
    ["avenir", "Plus tard"],
  ];
  const tous = [];
  for (const personne of personnesAgenda()) {
    for (const rdv of personne.rendezvous || []) tous.push({ personne, rdv, periode: periodeRendezVous(rdv, scenario.aujourdhui) });
  }
  const trier = (liste) => liste.sort((a, b) => `${a.rdv.date}T${a.rdv.heure}`.localeCompare(`${b.rdv.date}T${b.rdv.heure}`));
  const sections = groupes.map(([cle, titre]) => {
    const cartes = trier(tous.filter((item) => item.periode === cle));
    if (!cartes.length) return "";
    return `<section class="section"><h2>${titre}</h2><div class="pile">${cartes.map(({ personne, rdv }) => carteRendezVous(personne, rdv)).join("")}</div></section>`;
  }).join("");
  const passes = trier(tous.filter((item) => item.periode === "passes")).reverse();
  const choix = personnes.filter((personne) => accesEquipeActif(personne)).map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  return `${sections || `<p class="empty-state">Aucun rendez-vous à venir.</p>`}
    <details class="panel replie"><summary>Ajouter un rendez-vous</summary>
    <form data-action="rendezvous" novalidate>
      <div class="field"><label for="rdv-personne">Personne</label><select id="rdv-personne" name="personne">${choix}</select></div>
      <div class="field"><label for="rdv-objet">Objet</label><input id="rdv-objet" name="objet" maxlength="120"></div>
      <div class="field"><label for="rdv-date">Date</label><input id="rdv-date" name="date" type="date"></div>
      <div class="field"><label for="rdv-heure">Heure</label><input id="rdv-heure" name="heure" type="time"></div>
      <div class="field"><label for="rdv-lieu">Lieu</label><input id="rdv-lieu" name="lieu" maxlength="160"></div>
      <div class="field"><label for="rdv-organisme">Organisme <span class="meta">(facultatif)</span></label><input id="rdv-organisme" name="organisme" maxlength="120"></div>
      <span class="field-error" id="erreur-rdv" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Ajouter</button></div>
    </form></details>
    ${passes.length ? `<details class="panel replie"><summary>Rendez-vous passés</summary><div class="pile">${passes.map(({ personne, rdv }) => carteRendezVous(personne, rdv)).join("")}</div></details>` : ""}`;
}

function vueCourrierIntervenant() {
  const cartes = personnes.filter((personne) => accesEquipeActif(personne) && (personne.plis.length || personne.domiciliation)).map((personne) => {
    const nombre = enveloppesARetirer(personne).length;
    const procuration = personne.domiciliation?.procuration;
    const ligneProcuration = procuration?.active
      ? `<p>${echapper(procuration.nom)} (${echapper(procuration.lien)}) peut récupérer le courrier jusqu’au ${echapper(formaterMoment(procuration.jusqua))}.</p>`
      : "";
    const protection = personne.domiciliation?.protection
      ? `<p><span class="pill pill-recue">Lieu de vie confidentiel</span></p>`
      : "";
    const plis = personne.plis.map((pli) => `<p class="texte-libre"><strong>${echapper(pli.description)}</strong> — ${echapper(phrasePliIntervenant(pli))}</p>`).join("");
    return `<article class="panel"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><p class="fait-valeur">${phraseEnveloppes(nombre)}</p>${protection}${ligneProcuration}${plis}<div class="actions"><button type="button" class="lien-texte" data-lettre="${echapper(personne.id)}">Démo : faire arriver une lettre</button></div></article>`;
  }).join("");
  return `<p class="lede">Le courrier des personnes qui vous ont ouvert l’accès. Vous n’ouvrez pas les enveloppes.</p><div class="pile">${cartes || `<p class="empty-state">Aucun courrier à suivre.</p>`}</div>`;
}

function vuePerte() {
  const enCours = personnes.filter((personne) => depotVerrouille(personne) || (personne.recuperation && personne.recuperation.etat !== "confirmee"));
  const cartes = enCours.map((personne) => {
    const action = depotVerrouille(personne)
      ? `<div class="actions"><button type="button" class="btn primary" data-remise="${echapper(personne.id)}">Marquer l’appareil comme remis</button></div>`
      : "";
    return `<article class="panel"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><p class="meta">${echapper(personne.numero)}</p>${depotVerrouille(personne) ? etapesPerte(personne.perte) : ""}${action}${panneauRecuperation(personne, "intervenant")}</article>`;
  }).join("");
  return `<p class="lede">Objectif : un appareil remis en moins de 48 h, avec le même numéro. Pour signaler une perte, ouvrez la fiche de la personne.</p><div class="pile">${cartes || `<p class="empty-state">Aucun appareil perdu en ce moment.</p>`}</div>`;
}

function lierNumeros(texte) {
  return echapper(texte).replace(/\b(1[\s\u00a0]?800[\s\u00a0]?\d{3}-\d{4}|\d{3}[\s\u00a0]\d{3}-\d{4})\b/g, (numero) => `<a href="tel:${numero.replace(/\D/g, "")}">${numero}</a>`);
}

function carteRessource(ressource, choix) {
  const caseChoix = choix
    ? `<label class="ligne-choix"><input type="checkbox" name="ressource" value="${echapper(ressource.id)}"> Ajouter au texto</label>`
    : "";
  return `<article class="panel"><h3>${echapper(ressource.nom)}</h3><p><span class="pill pill-cours">${echapper(ressource.categorie)}</span></p><p>${lierNumeros(ressource.horaire)}</p><p>${lierNumeros(ressource.lieu)}</p><p class="meta">${lierNumeros(ressource.acces)}</p><p class="meta">Pour : ${echapper(ressource.public)}. À apporter : ${echapper(ressource.apporter)}</p>${caseChoix}</article>`;
}

function vuePres(role) {
  // Les lignes d’écoute ouvertes jour et nuit passent en premier.
  const ressources = [...(scenario.ressources || [])].sort((a, b) => Number(b.categorie === "Écoute") - Number(a.categorie === "Écoute"));
  const cartes = ressources.map((ressource) => carteRessource(ressource, role === "intervenant")).join("");
  const lien = `<p class="notice">Pour toute autre ressource dans la région, composez le <a href="tel:211">211</a> (<a href="https://www.211quebecregions.ca/" rel="noopener noreferrer">211 Capitale-Nationale</a>).</p>`;
  if (role === "membre") {
    return `<p class="lede">Une courte sélection à Québec : repas, répit, soins, aide juridique, logement. Les horaires changent.</p>${lien}<div class="pile">${cartes}</div>`;
  }
  const choix = personnes.filter((personne) => accesEquipeActif(personne) && personne.consentements.textos).map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  return `<form data-action="mini-liste" novalidate>
    <p class="lede">Cochez une à trois ressources, puis envoyez-les par texto à la personne.</p>
    ${lien}
    <div class="panel">
      <div class="field"><label for="liste-personne">Personne</label><select id="liste-personne" name="personne">${choix}</select></div>
      <span class="field-error" id="erreur-liste" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Envoyer par texto</button></div>
    </div>
    <div class="pile">${cartes}</div>
  </form>`;
}

function vueInconnue(role) {
  const href = role === "intervenant" ? "#/intervenant/tableau" : "#/membre/accueil";
  const libelle = role === "intervenant" ? "Retour au tableau de bord" : "Retour à l’accueil";
  return `<p class="notice">Cette page n’existe pas dans la démo.</p><p class="fil"><a href="${href}">${libelle}</a></p>`;
}

function personnesAgenda() {
  if (agenda.personne) return personnes.filter((personne) => personne.id === agenda.personne);
  return personnes;
}

function evenementsCourants(role) {
  const source = role === "membre" ? [membreDemo()] : personnesAgenda();
  return source.flatMap((personne) => evenementsAgenda(personne).map((evenement) => ({ ...evenement, personne })));
}

function ligneEvenementMembre(evenement) {
  const quand = formaterMoment(evenement.date, evenement.heure);
  const statut = evenement.type === "rendez-vous" && evenement.statut === "a-confirmer" ? " · à confirmer" : "";
  const lieu = evenement.lieu ? `<p>${echapper(evenement.lieu)}</p>` : "";
  const voir = evenement.documentId && evenement.type === "rendez-vous" && !depotVerrouille(evenement.personne)
    ? `<div class="actions"><button type="button" class="btn" data-voir="${echapper(evenement.documentId)}">Voir la convocation</button></div>`
    : "";
  return `<article class="panel"><p class="etiquette">${echapper(quand)}${statut}</p><h3>${echapper(evenement.titre)}</h3><p class="meta">${echapper(evenement.organisme)}</p>${lieu}${voir}</article>`;
}

function vueAgendaMembre() {
  const evenements = evenementsCourants("membre")
    .filter((evenement) => evenement.date >= scenario.aujourdhui)
    .sort((a, b) => `${a.date}T${a.heure || "99"}`.localeCompare(`${b.date}T${b.heure || "99"}`));
  const rdv = evenements.filter((evenement) => evenement.type === "rendez-vous");
  const echeances = evenements.filter((evenement) => evenement.type !== "rendez-vous");
  const textos = membreDemo().consentements.textos ? "Vous recevez un texto 2 jours et 2 heures avant." : "";
  return `<p class="lede">Vos prochains rendez-vous. ${textos}</p>
    <div class="pile">${rdv.map(ligneEvenementMembre).join("") || `<p class="empty-state">Aucun rendez-vous à venir.</p>`}</div>
    ${echeances.length ? `<section class="section"><h2>Dates à retenir</h2><ul class="entity-list">${echeances.map((evenement) => `<li><div class="ligne-statique"><div><strong>${echapper(evenement.titre.replace(/^Expiration · /, "Fin de validité : "))}</strong><small>${echapper(formaterMoment(evenement.date))}</small></div></div></li>`).join("")}</ul></section>` : ""}`;
}

function vueAgendaIntervenant() {
  const choix = [`<option value="">Toutes les personnes</option>`].concat(personnes.map((personne) => `<option value="${echapper(personne.id)}"${agenda.personne === personne.id ? " selected" : ""}>${echapper(nomComplet(personne))}</option>`)).join("");
  return `<div class="field filtre-agenda"><label for="filtre-agenda">Personne</label><select id="filtre-agenda">${choix}</select></div>
    ${vueRendezVous()}`;
}

const STATUTS_BILLET = { ouvert: "Ouvert", "en-cours": "En cours", regle: "Réglé" };

function nombreBilletsOuverts(role) {
  const source = role === "membre" ? [membreDemo()] : personnes;
  return source.reduce((total, personne) => total + billetsPersonne(personne).filter((billet) => billet.statut !== "regle").length, 0);
}

function listeBilletsTableau() {
  const lignes = [];
  for (const personne of personnes) {
    for (const billet of billetsPersonne(personne)) {
      if (billet.statut === "regle") continue;
      lignes.push({ personne, billet });
    }
  }
  lignes.sort((a, b) => Number(b.billet.urgent) - Number(a.billet.urgent) || `${b.billet.date}T${b.billet.heure}`.localeCompare(`${a.billet.date}T${a.billet.heure}`));
  if (!lignes.length) return `<p class="empty-state">Aucune demande à traiter.</p>`;
  return `<ul class="entity-list">${lignes.map(({ personne, billet }) => `<li><a href="#/intervenant/support/${echapper(billet.id)}"><strong class="nom-lien">${echapper(titreBillet(billet, "intervenant"))}</strong><small>${echapper(nomComplet(personne))} · ${echapper(STATUTS_BILLET[billet.statut])}${billet.urgent ? " · Urgent" : ""}</small></a></li>`).join("")}</ul>`;
}

function pastilleBillet(billet) {
  const classe = billet.statut === "regle" ? "pill-repondue" : billet.urgent ? "pill-expire" : billet.statut === "en-cours" ? "pill-recue" : "pill-cours";
  return `<span class="pill ${classe}">${echapper(STATUTS_BILLET[billet.statut] || billet.statut)}</span>${billet.urgent ? ` <span class="pill pill-expire">Urgent</span>` : ""}`;
}

function titreBillet(billet, role) {
  if (role !== "intervenant") return billet.titre;
  return {
    perte: "Appareil perdu ou volé",
    courrier: "Problème de courrier ou d’adresse",
    acces: "Question sur les accès ou les documents",
    aide: "Aide pour utiliser Unira",
    autre: "Autre demande",
  }[billet.sujet] || billet.titre;
}

function filBillet(billet, role) {
  const messages = billet.messages.map((message) => {
    const libelle = role === "intervenant"
      ? (message.de === "intervenant" ? "Équipe" : "La personne")
      : (message.de === "intervenant" ? nomIntervenant() : "Vous");
    return `<article class="panel"><p class="meta">${echapper(libelle)} · ${echapper(formaterMoment(message.date, message.heure))}</p><p class="texte-libre">${echapper(message.texte)}</p></article>`;
  }).join("");
  const actions = billet.statut === "regle"
    ? `<button type="button" class="btn" data-statut-billet="${echapper(billet.id)}" data-statut="ouvert">Rouvrir la demande</button>`
    : role === "membre" || billet.statut === "en-cours"
      ? `<button type="button" class="btn" data-statut-billet="${echapper(billet.id)}" data-statut="regle">C’est réglé</button>`
      : "";
  const prendre = role === "intervenant" && billet.statut === "ouvert"
    ? `<button type="button" class="btn primary" data-prendre-billet="${echapper(billet.id)}">Prendre en charge</button>`
    : "";
  return `<p class="fil"><a href="#/${role}/support">Toutes les demandes</a></p>
    <p>${pastilleBillet(billet)} <span class="meta">${echapper(formaterMoment(billet.date, billet.heure))}</span></p>
    <div class="pile">${messages}</div>
    ${prendre ? `<div class="actions">${prendre}</div>` : ""}
    <form class="panel" data-action="reponse-billet" novalidate>
      <input type="hidden" name="billet" value="${echapper(billet.id)}">
      <div class="field"><label for="reponse-billet">Votre message</label><textarea id="reponse-billet" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-reponse" hidden></span></div>
      <div class="actions"><button class="btn primary" type="submit">${role === "membre" ? "Ajouter un message" : "Répondre"}</button>${actions}</div>
    </form>
    ${billet.sujet === "perte" ? panneauRecuperation(trouverBillet(personnes, billet.id).personne, role) : ""}`;
}

function formulaireBillet(role) {
  const options = `<option value="">Choisir un sujet</option>${Object.entries(SUJETS_BILLET).map(([id, libelle]) => `<option value="${id}">${echapper(libelle)}</option>`).join("")}`;
  const personne = role === "intervenant"
    ? `<div class="field"><label for="billet-personne">Personne</label><select id="billet-personne" name="personne">${personnes.filter((item) => accesEquipeActif(item)).map((item) => `<option value="${echapper(item.id)}">${echapper(nomComplet(item))}</option>`).join("")}</select></div>`
    : "";
  const corps = `<form id="ouvrir-billet" data-action="billet" novalidate>
    ${personne}
    <div class="field"><label for="billet-sujet">Sujet</label><select id="billet-sujet" name="sujet">${options}</select></div>
    <div class="field"><label for="billet-texte">${role === "membre" ? "Expliquez ce qui bloque" : "Message"}</label><textarea id="billet-texte" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-billet" hidden></span></div>
    <div class="actions"><button class="btn primary" type="submit">Envoyer la demande</button></div>
  </form>`;
  if (role === "membre") return `<section class="panel"><h2>Nouvelle demande</h2>${corps}</section>`;
  return `<details class="panel replie"><summary>Ouvrir une demande pour une personne</summary>${corps}</details>`;
}

function listeBillets(role, source) {
  const filtre = role === "membre" ? "tous" : filtreBillet;
  const conserves = source.filter(({ billet }) => passeFiltreBillet(billet, filtre));
  const boutons = role === "intervenant"
    ? [["tous", "Tous"], ["ouverts", "Ouverts"], ["cours", "En cours"], ["regles", "Réglés"]]
    : null;
  const filtres = (boutons || []).map(([id, libelle]) => `<button type="button" class="btn" data-filtre-billet="${id}" aria-pressed="${filtre === id ? "true" : "false"}">${libelle}</button>`).join("");
  const cartes = conserves.map(({ personne, billet }) => {
    const qui = role === "intervenant" ? `<p><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></p>` : "";
    const prendre = role === "intervenant" && billet.statut === "ouvert"
      ? `<div class="actions"><button type="button" class="btn primary" data-prendre-billet="${echapper(billet.id)}">Prendre en charge</button></div>`
      : "";
    return `<article class="panel"><p>${pastilleBillet(billet)}</p><h3><a class="nom-lien" href="#/${role}/support/${echapper(billet.id)}">${echapper(titreBillet(billet, role))}</a></h3>${qui}<p class="meta">${echapper(formaterMoment(billet.date, billet.heure))}</p>${prendre}</article>`;
  }).join("");
  const titre = role === "membre" ? `<h2>Mes demandes</h2>` : "";
  return `<section class="section">${titre}${filtres ? `<div class="actions">${filtres}</div>` : ""}<div class="pile">${cartes || `<p class="empty-state">Aucune demande pour le moment.</p>`}</div></section>`;
}

function vueSupport(role) {
  const route = lireRoute();
  if (role === "intervenant" && route.sous === "perte") {
    return `${sousNav("Support", [["billets", "Demandes", "#/intervenant/support"], ["perte", "Perte ou vol", "#/intervenant/support/perte"]], "perte")}${vuePerte()}`;
  }
  if (route.sous && route.sous !== "perte") {
    const trouve = billetVisiblePour(personnes, route.sous, role, scenario.membreDemo);
    if (trouve) return filBillet(trouve.billet, role);
    if (role === "membre") {
      return `<p class="notice">Ce billet est introuvable.</p><p class="fil"><a href="#/membre/support">Retour à vos billets</a></p>`;
    }
  }
  const source = [];
  const gens = role === "membre" ? [membreDemo()] : personnes;
  for (const personne of gens) {
    for (const billet of billetsPersonne(personne)) source.push({ personne, billet });
  }
  const nav = role === "intervenant"
    ? sousNav("Support", [["billets", "Demandes", "#/intervenant/support"], ["perte", "Perte ou vol", "#/intervenant/support/perte"]], "billets")
    : "";
  const lede = role === "membre"
    ? `<p class="lede">Écrivez ce qui bloque. L’équipe vous répond ici.</p>`
    : "";
  return `${nav}${lede}${formulaireBillet(role)}${listeBillets(role, source)}`;
}

function vueMessages(personne, sous, id) {
  const onglets = [
    ["courriel", "Courriel", "#/membre/messages/courriel"],
    ["telephone", "Téléphone", "#/membre/messages/telephone"],
    ["textos", "Textos", "#/membre/messages/textos"],
  ];
  const corps = sous === "telephone" ? vueTelephone(personne) : sous === "textos" ? vueTextos(personne) : vueCourrielMembre(personne, id);
  return `${sousNav("Messages", onglets, sous || "courriel")}${corps}`;
}

function vuePapiers(role, sous) {
  const onglets = role === "membre"
    ? [["documents", "Mes documents", "#/membre/papiers/documents"], ["courrier", "Mon courrier", "#/membre/papiers/courrier"]]
    : [["courrier", "Courrier", "#/intervenant/papiers/courrier"], ["documents", "Documents", "#/intervenant/papiers/documents"]];
  const courant = sous || onglets[0][0];
  let corps = "";
  if (role === "membre") corps = courant === "courrier" ? vueCourrierMembre(membreDemo()) : vueDocumentsMembre(membreDemo());
  else if (courant === "documents") corps = vueDocumentsIntervenant();
  else corps = vueCourrierIntervenant();
  return `${sousNav("Courrier et papiers", onglets, courant)}${corps}`;
}

function vueSuivi(sous) {
  const onglets = [
    ["personnes", "Personnes", "#/intervenant/personnes"],
    ["demarches", "Démarches", "#/intervenant/personnes/demarches"],
  ];
  if (sous === "demarches") return `${sousNav("Personnes", onglets, "demarches")}${vueDemarches()}`;
  return `${sousNav("Personnes", onglets, "personnes")}${vuePersonnes()}`;
}

function titreDe(route) {
  if (!routeValide(route)) return "Page introuvable";
  if (route.role === "membre") {
    const personne = membreDemo();
    return {
      accueil: `Bonjour ${personne.prenom}`,
      messages: "Messages",
      papiers: "Courrier et papiers",
      agenda: "Agenda",
      acces: "Accès",
      pres: "Près d’ici",
      support: route.sous && billetVisiblePour(personnes, route.sous, "membre", membreDemo().id) ? titreBillet(billetVisiblePour(personnes, route.sous, "membre", membreDemo().id).billet, "membre") : "Support",
    }[route.vue];
  }
  if (route.vue === "personnes" && route.id) {
    const personne = trouverPersonne(personnes, route.id);
    return personne ? nomComplet(personne) : "Personne introuvable";
  }
  return {
    tableau: "Tableau de bord",
    personnes: route.sous === "demarches" ? "Démarches" : "Personnes",
    agenda: "Agenda",
    acces: "Accès",
    papiers: "Courrier et papiers",
    pres: "Près d’ici",
    support: route.sous === "perte" ? "Perte ou vol" : route.sous && trouverBillet(personnes, route.sous) ? titreBillet(trouverBillet(personnes, route.sous).billet, "intervenant") : "Support",
  }[route.vue];
}

function corpsDe(route) {
  if (!routeValide(route)) return vueInconnue(route.role);
  if (route.role === "membre") {
    const personne = membreDemo();
    if (route.vue === "accueil") return vueAccueil(personne);
    if (route.vue === "messages") return vueMessages(personne, route.sous, route.id);
    if (route.vue === "papiers") return vuePapiers("membre", route.sous);
    if (route.vue === "agenda") return vueAgendaMembre();
    if (route.vue === "acces") return vueAccesMembre(personne);
    if (route.vue === "pres") return vuePres("membre");
    if (route.vue === "support") return vueSupport("membre");
    return vueInconnue("membre");
  }
  if (route.vue === "tableau") return vueTableau();
  if (route.vue === "personnes") {
    if (route.sous === "demarches") return vueSuivi("demarches");
    if (!route.id) return vueSuivi("personnes");
    const personne = trouverPersonne(personnes, route.id);
    if (!personne) return `<p class="notice">Cette personne n’est pas dans la démo.</p><p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>`;
    return vueFiche(personne);
  }
  if (route.vue === "agenda") return vueAgendaIntervenant();
  if (route.vue === "acces") return vueAccesIntervenant();
  if (route.vue === "papiers") return vuePapiers("intervenant", route.sous);
  if (route.vue === "pres") return vuePres("intervenant");
  if (route.vue === "support") return vueSupport("intervenant");
  return vueInconnue("intervenant");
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
  bouton.textContent = sombre ? "Thème clair" : "Thème sombre";
}

function nombreDemandesAcces(role) {
  const source = role === "membre" ? [membreDemo()] : personnes;
  return source.reduce((total, personne) => total + classerAcces(personne).attente.length, 0);
}

function remplirNavigation(route) {
  const courant = routeValide(route) ? route.vue : "";
  const navigation = document.getElementById("admin-nav");
  navigation.innerHTML = NAV[route.role].map(([vue, libelle, symbole]) => {
    const actuel = vue === courant ? ' aria-current="page"' : "";
    const attente = route.role !== "membre"
      ? (vue === "support" ? nombreBilletsOuverts(route.role) : 0)
      : (vue === "acces" ? nombreDemandesAcces(route.role) : 0);
    const etiquette = vue === "support"
      ? ` demande${attente > 1 ? "s" : ""} ouverte${attente > 1 ? "s" : ""}`
      : ` demande${attente > 1 ? "s" : ""} en attente`;
    const badge = attente
      ? `<span class="nav-badge">${attente}<span class="sr-only">${etiquette}</span></span>`
      : "";
    return `<a href="#/${route.role}/${vue}"${actuel}>${icone(symbole)}${echapper(libelle)}${badge}</a>`;
  }).join("");
  const lienCourant = navigation.querySelector("[aria-current='page']");
  requestAnimationFrame(() => {
    if (lienCourant) calerMenu(navigation, lienCourant);
    indiceDefilement(navigation);
  });
  navigation.addEventListener("scroll", () => indiceDefilement(navigation), { passive: true });
}

function calerMenu(navigation, lien) {
  const marge = 16;
  const max = Math.max(0, navigation.scrollWidth - navigation.clientWidth);
  const cadre = navigation.getBoundingClientRect();
  const boite = lien.getBoundingClientRect();
  let scroll = navigation.scrollLeft;
  if (boite.left < cadre.left + marge) scroll -= cadre.left + marge - boite.left;
  else if (boite.right > cadre.right - marge) scroll += boite.right - (cadre.right - marge);
  navigation.scrollLeft = Math.min(max, Math.max(0, scroll));
  masquerOngletCoupe(navigation, lien, max);
}

function masquerOngletCoupe(navigation, lien, max) {
  for (let essai = 0; essai < 8; essai += 1) {
    const cadre = navigation.getBoundingClientRect();
    const coupe = [...navigation.querySelectorAll("a")].find((candidat) => {
      if (candidat === lien) return false;
      const place = candidat.getBoundingClientRect();
      return place.left < cadre.left - 0.5 && place.right > cadre.left + 0.5;
    });
    if (!coupe) return;
    const place = coupe.getBoundingClientRect();
    const delta = place.right - cadre.left + 6;
    const prochain = navigation.scrollLeft + delta;
    if (prochain > max + 1) return;
    const actif = lien.getBoundingClientRect();
    if (actif.left - delta < cadre.left - 1) return;
    if (actif.right - delta > cadre.right - 1) return;
    navigation.scrollLeft = prochain;
  }
}

function indiceDefilement(navigation) {
  const cadre = navigation.getBoundingClientRect();
  const liens = [...navigation.querySelectorAll("a")];
  const premier = liens[0]?.getBoundingClientRect();
  const dernier = liens.at(-1)?.getBoundingClientRect();
  const partiel = liens.find((lien) => {
    const place = lien.getBoundingClientRect();
    return place.left < cadre.right - 8 && place.right > cadre.right + 4;
  });
  const resteADroite = Boolean(dernier && dernier.right > cadre.right + 4);
  const coupe = partiel
    ? Math.ceil(cadre.right - partiel.getBoundingClientRect().left)
    : (resteADroite ? 16 : 0);
  navigation.style.setProperty("--coupe-droite", `${coupe}px`);
  navigation.classList.toggle("defile-gauche", Boolean(premier && premier.right < cadre.left - 2));
  navigation.classList.toggle("defile-droite", resteADroite);
}

function toast(texte) {
  const zone = document.getElementById("toast");
  zone.textContent = texte;
  zone.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => zone.classList.remove("visible"), 4200);
}

function figerDates(html) {
  // Les dates ISO venues des données deviennent lisibles. Les spécimens gardent leur format.
  return html.replace(/>([^<]*)</g, (morceau, texte) => {
    if (!/\d{4}-\d{2}-\d{2}/.test(texte)) return morceau;
    return `>${texte.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (iso) => dateLisible(iso, scenario?.aujourdhui || ""))}<`;
  });
}

function reduitMouvement() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function nomConsultante() {
  return nomIntervenant();
}

function majOutils() {
  const leger = document.documentElement.classList.contains("leger");
  const bouton = document.getElementById("alleger");
  if (!bouton) return;
  bouton.textContent = leger ? "Affichage complet" : "Alléger l’affichage";
  bouton.setAttribute("aria-pressed", leger ? "true" : "false");
}

function afficherSortie() {
  document.body.dataset.vue = "fermee";
  const titreEl = document.getElementById("titre");
  titreEl.textContent = "Session fermée";
  titreEl.classList.remove("titre-accueil", "titre-comme-menu");
  document.title = "Session fermée — Unira";
  document.getElementById("marque-laterale").textContent = "";
  document.getElementById("marque-mobile").textContent = "";
  document.getElementById("admin-nav").innerHTML = "";
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) bouton.disabled = true;
  document.getElementById("admin-main").innerHTML = `<div class="panel"><h2>Vous avez quitté</h2><p>Rien de personnel n’est affiché. Les données de la démo restent dans ce navigateur jusqu’au retour au début.</p><div class="actions"><button type="button" class="btn primary" id="reprendre">Reprendre</button></div></div>`;
  majOutils();
  titreEl.focus({ preventScroll: true });
}

function afficher(options = {}) {
  document.getElementById("apercu")?.close();
  majOutils();
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) bouton.disabled = false;
  if (sessionFermee()) {
    afficherSortie();
    return;
  }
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
  document.getElementById("admin-main").innerHTML = figerDates(corpsDe(route));
  const focus = options.focus || (route.sous === "consentements" ? "qui-voit-quoi" : "");
  if (focus && !garderFocusSelecteur) {
    const cible = document.getElementById(focus);
    if (cible) {
      cible.tabIndex = -1;
      cible.focus({ preventScroll: true });
      if (focus === "titre") window.scrollTo({ top: 0, behavior: reduitMouvement() ? "auto" : "smooth" });
      else cible.scrollIntoView({ block: "center", behavior: reduitMouvement() ? "auto" : "smooth" });
    }
  }
  garderFocusSelecteur = false;
}

function sauvegarder() {
  ecrirePersonnes(personnes, localStorage);
}

function montrerErreur(form, message) {
  const zone = form.querySelector(".field-error");
  const champ = form.querySelector("textarea, input:not([type=hidden]), select");
  if (zone) {
    zone.hidden = false;
    zone.setAttribute("role", "alert");
    zone.textContent = message;
  }
  if (champ) {
    champ.setAttribute("aria-invalid", "true");
    if (zone?.id) champ.setAttribute("aria-describedby", zone.id);
    champ.focus();
  }
}

function basculer(role) {
  const route = lireRoute();
  if (route.role === role && routeValide(route)) return;
  const chemin = vueCorrespondante(role, route);
  const cible = `#/${role}/${chemin}`;
  if (location.hash !== cible) location.hash = cible;
  afficher({ focus: garderFocusSelecteur ? null : "titre" });
}

function messageErreurCourriel(erreur) {
  if (erreur === "adresse") return "Indiquez une adresse de courriel.";
  if (erreur === "destinataires") return `Maximum ${QUOTA_DESTINATAIRES} destinataires.`;
  if (erreur === "quota") return "Maximum atteint pour aujourd’hui. Vous pouvez encore recevoir des courriels.";
  return "Écrivez un objet et un message.";
}

async function deconnecter() {
  try {
    const reponse = await fetch("/deconnexion", { method: "POST", redirect: "manual" });
    if (reponse.status === 404 || reponse.status === 405 || reponse.status === 501) {
      toast("La déconnexion serveur n’est pas active dans cette copie locale.");
      return;
    }
    location.assign("/connexion");
  } catch {
    toast("La déconnexion serveur n’est pas active dans cette copie locale.");
  }
}

function onClic(event) {
  const radio = event.target.closest("[data-basculer]");
  if (radio) {
    if (sessionFermee()) return;
    basculer(radio.dataset.basculer);
    return;
  }
  if (event.target.closest("#quitter")) {
    cacherEcran();
    return;
  }
  if (event.target.closest("#reprendre")) {
    reprendreEcran();
    return;
  }
  if (event.target.closest("#imprimer-attestation")) {
    window.print();
    return;
  }
  const filtreDoc = event.target.closest("[data-filtre-document]");
  if (filtreDoc) {
    filtreDocument = filtreDoc.dataset.filtreDocument;
    afficher();
    return;
  }
  const filtreTicket = event.target.closest("[data-filtre-billet]");
  if (filtreTicket) {
    filtreBillet = filtreTicket.dataset.filtreBillet;
    afficher();
    return;
  }
  const renouveler = event.target.closest("[data-renouveler]");
  if (renouveler) {
    const resultat = preparerRenouvellement(personnes, scenario.membreDemo, renouveler.dataset.renouveler, momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "deja") {
      toast("Le renouvellement est déjà préparé.");
      return;
    }
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: `document-${renouveler.dataset.renouveler}` });
    toast("Renouvellement préparé : démarche, rendez-vous et rappel texto.");
    return;
  }
  if (event.target.closest("#alleger")) {
    const leger = !document.documentElement.classList.contains("leger");
    document.documentElement.classList.toggle("leger", leger);
    try { localStorage.setItem("unira-leger", leger ? "1" : "0"); } catch { /* l’affichage change pour cette visite */ }
    majOutils();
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
    const boite = document.getElementById("boite-revenir");
    boite.returnValue = "";
    boite.showModal();
    return;
  }
  if (event.target.closest("#deconnecter")) {
    deconnecter();
    return;
  }
  if (event.target.closest("[data-fermer-apercu]")) {
    document.getElementById("apercu").close();
    return;
  }
  if (event.target.closest("[data-zoom]")) {
    document.getElementById("apercu-corps").classList.toggle("agrandi");
    return;
  }
  const acces = event.target.closest("[data-acces-action]");
  if (acces) {
    const moment = momentDemo(scenario);
    const personneId = acces.dataset.personne || scenario.membreDemo;
    const action = acces.dataset.accesAction;
    const personne = trouverPersonne(personnes, personneId);
    const detail = action === "retirer"
      ? `Retiré par ${personne?.prenom || "la personne"}`
      : action === "refuser" ? "Refusé" : "";
    const resultat = changerAcces(personnes, personneId, acces.dataset.accesId, action, moment, detail);
    if (!resultat.ok && resultat.erreur === "deja") toast("L’accès est déjà activé.");
    else if (!resultat.ok && resultat.erreur === "attente") toast("La demande est déjà en attente.");
    else if (resultat.ok) {
      sauvegarder();
      afficher();
      const textes = {
        demander: "Demande envoyée. Elle apparaît des deux côtés.",
        autoriser: "Accès autorisé. Il est maintenant actif.",
        reactiver: "Accès réactivé.",
        refuser: "Demande refusée. Elle passe dans les accès inactifs.",
        retirer: "Accès retiré. Il passe dans les accès inactifs.",
        annuler: "Demande annulée.",
      };
      toast(textes[action] || "Accès mis à jour.");
    }
    return;
  }
  const voir = event.target.closest("[data-voir]");
  if (voir) {
    ouvrirApercu(voir.dataset.personne || scenario.membreDemo, voir.dataset.voir);
    return;
  }
  const confirmer = event.target.closest("[data-confirmer-rdv]");
  if (confirmer) {
    const resultat = confirmerRendezVous(personnes, confirmer.dataset.confirmerRdv);
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Rendez-vous confirmé.");
    return;
  }
  const reporter = event.target.closest("[data-reporter-rdv]");
  if (reporter) {
    const resultat = reporterRendezVous(personnes, reporter.dataset.reporterRdv, scenario.aujourdhui);
    if (!resultat.ok) {
      if (resultat.erreur === "passe") toast("Ce rendez-vous est déjà passé.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Rendez-vous reporté d’une semaine.");
    return;
  }
  const texto = event.target.closest("[data-texto-rdv]");
  if (texto) {
    const resultat = envoyerRappelTexto(personnes, texto.dataset.textoRdv, momentDemo(scenario));
    if (!resultat.ok) {
      toast("Cette personne n’a pas accepté les textos.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Rappel ajouté aux textos de la personne.");
    return;
  }
  const partageBtn = event.target.closest("[data-partage-document]");
  if (partageBtn) {
    const resultat = reglerPartageDocument(personnes, partageBtn.dataset.partageDocument, partageBtn.dataset.partage === "oui");
    if (!resultat.ok) {
      toast("Le partage est fermé dans Accès.");
      return;
    }
    sauvegarder();
    afficher({ focus: `document-${resultat.document.id}` });
    toast(resultat.document.partage ? `${scenario.intervenant.prenom} peut voir ce document.` : "Partage retiré.");
    return;
  }
  const recuperation = event.target.closest("[data-recuperation]");
  if (recuperation) {
    const resultat = preparerRecuperation(personnes, scenario.membreDemo, recuperation.dataset.recuperation, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "recuperation" });
    toast(resultat.personne.recuperation.voie === "confiance"
      ? "Récupération préparée avec votre personne de confiance."
      : "Récupération préparée avec le relais de confiance.");
    return;
  }
  const confirmerRecup = event.target.closest("[data-confirmer-recuperation]");
  if (confirmerRecup) {
    const resultat = confirmerRecuperation(personnes, confirmerRecup.dataset.confirmerRecuperation, momentDemo(scenario));
    if (!resultat.ok) {
      toast("Préparez d’abord la récupération avec la personne.");
      return;
    }
    sauvegarder();
    afficher({ focus: "recuperation" });
    toast("Récupération accompagnée confirmée.");
    return;
  }
  const appel = event.target.closest("[data-appel]");
  if (appel) {
    const contact = contactsPourRole(membreDemo(), "membre").find((item) => item.id === appel.dataset.appel);
    if (contact) toast(`Appel simulé vers ${contact.nom}.`);
    return;
  }
  const textoContact = event.target.closest("[data-texto-contact]");
  if (textoContact) {
    const contact = contactsPourRole(membreDemo(), "membre").find((item) => item.id === textoContact.dataset.textoContact);
    if (contact) toast(`Texto simulé vers ${contact.nom}.`);
    return;
  }
  const retirerContactBtn = event.target.closest("[data-retirer-contact]");
  if (retirerContactBtn) {
    const resultat = retirerContact(personnes, scenario.membreDemo, retirerContactBtn.dataset.retirerContact);
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "contacts-utiles" });
    toast("Contact retiré de votre carnet.");
    return;
  }
  if (event.target.closest("[data-revoquer-procuration]")) {
    const actuel = membreDemo().domiciliation?.procuration || {};
    const resultat = reglerProcuration(personnes, scenario.membreDemo, { ...actuel, active: false });
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Procuration révoquée.");
    return;
  }
  const lettre = event.target.closest("[data-lettre]");
  if (lettre) {
    const resultat = ajouterLettre(personnes, lettre.dataset.lettre, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast(resultat.texto ? "Lettre arrivée. Le texto est parti." : "Lettre arrivée. La personne n’a pas accepté les textos.");
    return;
  }
  const prendreBillet = event.target.closest("[data-prendre-billet]");
  if (prendreBillet) {
    const resultat = changerStatutBillet(personnes, prendreBillet.dataset.prendreBillet, "en-cours");
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Demande prise en charge.");
    return;
  }
  const statutBillet = event.target.closest("[data-statut-billet]");
  if (statutBillet) {
    const resultat = changerStatutBillet(personnes, statutBillet.dataset.statutBillet, statutBillet.dataset.statut);
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Demande mise à jour.");
    return;
  }
  if (event.target.closest("[data-attestation]")) {
    ouvrirAttestation(scenario.membreDemo);
    return;
  }
  if (event.target.closest("#telecharger-attestation")) {
    telechargerAttestation(membreDemo());
    return;
  }
  const perteBtn = event.target.closest("[data-perte]");
  if (perteBtn) {
    const boite = document.getElementById("boite-perte");
    const personne = trouverPersonne(personnes, perteBtn.dataset.perte);
    boite.dataset.personne = perteBtn.dataset.perte;
    document.getElementById("boite-perte-titre").textContent = `Signaler l’appareil de ${personne?.prenom || "la personne"} comme perdu\u00a0?`;
    boite.returnValue = "";
    boite.showModal();
    return;
  }
  const remiseBtn = event.target.closest("[data-remise]");
  if (remiseBtn) {
    const resultat = marquerRemise(personnes, remiseBtn.dataset.remise, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "titre" });
    toast(`Appareil remis à ${resultat.personne.prenom}. Le dépôt est rouvert.`);
  }
}

function onChangement(event) {
  if (event.target.matches("input[type=file]")) {
    const nom = event.target.files?.[0]?.name;
    const zone = event.target.closest(".choix-fichier")?.querySelector("[data-nom-fichier]");
    if (zone) zone.textContent = nom || "Aucun fichier choisi";
    return;
  }
  if (event.target.matches("[data-type-document]")) {
    const bloc = event.target.form?.querySelector("[data-precision]");
    if (bloc) bloc.hidden = event.target.value !== "autre";
    return;
  }
  const caseConsentement = event.target.closest("[data-consentement]");
  if (caseConsentement) {
    reglerConsentement(personnes, scenario.membreDemo, caseConsentement.dataset.consentement, caseConsentement.checked);
    sauvegarder();
    afficher();
    toast("Consentement mis à jour.");
    return;
  }
  if (event.target.matches("[data-ouvrir]")) {
    reglerConsentement(personnes, scenario.membreDemo, "ouvrirCourrier", event.target.value === "oui");
    sauvegarder();
    afficher();
    toast("Choix sur le courrier mis à jour.");
    return;
  }
  if (event.target.name === "originaux") {
    reglerOriginaux(personnes, scenario.membreDemo, event.target.value);
    sauvegarder();
    toast("Choix sur les originaux mis à jour.");
    return;
  }
  if (event.target.matches("[data-protection]")) {
    reglerProtection(personnes, scenario.membreDemo, event.target.checked);
    sauvegarder();
    afficher();
    toast(event.target.checked ? "Mode protection activé." : "Mode protection retiré.");
    return;
  }
  if (event.target.id === "filtre-agenda") {
    agenda.personne = event.target.value;
    afficher();
    return;
  }
  if (event.target.id === "filtre-personne" || event.target.id === "filtre-statut") {
    filtreDemarche = {
      personne: document.getElementById("filtre-personne")?.value || "",
      statut: document.getElementById("filtre-statut")?.value || "",
    };
    afficher();
    return;
  }
  const etape = event.target.closest("[data-etape]");
  if (etape) {
    const resultat = basculerEtapeDemarche(personnes, etape.dataset.demarche, etape.dataset.etape);
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
  }
}

function lireImage(fichier) {
  return new Promise((resolve) => {
    if (!fichier || !String(fichier.type).startsWith("image/") || fichier.size > 450000) {
      resolve("");
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(typeof lecteur.result === "string" ? lecteur.result : "");
    lecteur.onerror = () => resolve("");
    lecteur.readAsDataURL(fichier);
  });
}

async function deposerDocument(form, donnees, moment) {
  const fichier = form.querySelector("input[type=file]")?.files?.[0];
  const intervenant = form.dataset.action === "document-intervenant";
  const personneId = intervenant ? String(donnees.get("personne") || "") : scenario.membreDemo;
  const image = await lireImage(fichier);
  const resultat = ajouterDocument(personnes, personneId, {
    type: donnees.get("type"),
    precision: donnees.get("precision"),
    fichier: fichier?.name || "",
    image,
    partage: donnees.get("partage") === "on",
    deposePar: intervenant ? "intervenant" : "membre",
    expiration: donnees.get("expiration"),
  }, moment);
  if (!resultat.ok) {
    const messages = {
      type: "Choisissez un type de document.",
      precision: "Précisez ce que c’est.",
      fichier: "Choisissez un fichier.",
      vide: "Choisissez un type de document et un fichier.",
      consentement: "Le partage est fermé dans Accès.",
    };
    montrerErreur(form, messages[resultat.erreur] || "Le document n’a pas pu être déposé.");
    return;
  }
  sauvegarder();
  if (intervenant) {
    afficher();
    toast(`Document déposé dans la banque de ${resultat.personne.prenom}.`);
    return;
  }
  afficher({ focus: `document-${resultat.document.id}` });
  toast(resultat.document.partage ? "Document déposé et partagé." : "Document déposé. Il n’est pas partagé.");
}

function onEnvoyer(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.action) return;
  event.preventDefault();
  const donnees = new FormData(form);
  const moment = momentDemo(scenario);
  if (form.dataset.action === "courriel") {
    const resultat = ajouterCourriel(personnes, scenario.membreDemo, {
      destinataire: donnees.get("destinataire"),
      objet: donnees.get("objet"),
      texte: donnees.get("texte"),
    }, moment);
    if (!resultat.ok) {
      montrerErreur(form, messageErreurCourriel(resultat.erreur));
      return;
    }
    sauvegarder();
    toast("Courriel envoyé. Il reste dans votre boîte.");
    const ancre = `#/membre/messages/courriel/${resultat.courriel.id}`;
    if (location.hash === ancre) afficher({ focus: `courriel-${resultat.courriel.id}` });
    else location.hash = ancre;
    return;
  }
  if (form.dataset.action === "document" || form.dataset.action === "document-intervenant") {
    deposerDocument(form, donnees, moment);
    return;
  }
  if (form.dataset.action === "demarche") {
    const resultat = ajouterDemarche(personnes, String(donnees.get("personne") || ""), {
      titre: donnees.get("titre"),
      organisme: donnees.get("organisme"),
      echeance: donnees.get("echeance"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez un titre pour la démarche.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Démarche ajoutée dans ce navigateur.");
    return;
  }
  if (form.dataset.action === "demande-acces") {
    const resultat = demanderAccesEquipe(personnes, String(donnees.get("personne") || ""), momentDemo(scenario), {
      organisme: scenario.organisme.nom,
      contact: nomIntervenant(),
    });
    if (!resultat.ok && resultat.erreur === "deja") toast("L’accès est déjà activé.");
    else if (!resultat.ok && resultat.erreur === "attente") toast("La demande est déjà en attente.");
    else if (resultat.ok) {
      sauvegarder();
      afficher();
      toast("Demande envoyée. Elle apparaît des deux côtés.");
    }
    return;
  }
  if (form.dataset.action === "rendezvous") {
    const resultat = ajouterRendezVous(personnes, String(donnees.get("personne") || ""), {
      objet: donnees.get("objet"),
      organisme: donnees.get("organisme"),
      date: donnees.get("date"),
      heure: donnees.get("heure"),
      lieu: donnees.get("lieu"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez l’objet, la date et l’heure.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Rendez-vous ajouté. Il apparaît aussi chez la personne.");
    return;
  }
  if (form.dataset.action === "lier-organisme") {
    const choisi = String(donnees.get("organisme") || "").trim();
    const autre = String(donnees.get("autre") || "").trim();
    const organisme = autre || choisi;
    const equipe = PARTENAIRES.find(([nom]) => nom === organisme)?.[1] || "";
    if (!organisme) {
      toast("Choisissez ou écrivez un organisme.");
      return;
    }
    const resultat = lierOrganisme(personnes, scenario.membreDemo, { organisme, equipe }, momentDemo(scenario));
    if (!resultat.ok) {
      toast("Cet organisme a déjà un accès actif.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Organisme lié. L’accès est actif.");
    return;
  }
  if (form.dataset.action === "fiche-volontaire") {
    const resultat = enregistrerFiche(personnes, scenario.membreDemo, {
      partagee: donnees.get("partagee") === "on",
      langue: donnees.get("langue"),
      joindre: donnees.get("joindre"),
      accessibilite: donnees.get("accessibilite"),
      demarches: donnees.get("demarches"),
    });
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast(resultat.fiche.partagee ? "Note enregistrée et partagée avec votre équipe." : "Note enregistrée. Elle reste chez vous.");
    return;
  }
  if (form.dataset.action === "contact") {
    const resultat = ajouterContact(personnes, scenario.membreDemo, {
      nom: donnees.get("nom"),
      lien: donnees.get("lien"),
      numero: donnees.get("numero"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez un nom et un numéro.");
      return;
    }
    sauvegarder();
    afficher({ focus: "contacts-utiles" });
    toast("Contact ajouté à votre carnet.");
    return;
  }
  if (form.dataset.action === "procuration") {
    const resultat = reglerProcuration(personnes, scenario.membreDemo, {
      active: true,
      nom: donnees.get("nom"),
      lien: donnees.get("lien"),
      jusqua: donnees.get("jusqua"),
    });
    if (!resultat.ok) {
      montrerErreur(form, "Indiquez le nom et la date de fin.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Procuration activée.");
    return;
  }
  if (form.dataset.action === "billet") {
    const route = lireRoute();
    const personneId = route.role === "intervenant" ? String(donnees.get("personne") || "") : scenario.membreDemo;
    const resultat = ouvrirBillet(personnes, personneId, {
      sujet: donnees.get("sujet"),
      texte: donnees.get("texte"),
      de: route.role === "intervenant" ? "intervenant" : "membre",
    }, momentDemo(scenario));
    if (!resultat.ok) {
      montrerErreur(form, resultat.erreur === "sujet" ? "Choisissez un sujet." : resultat.erreur === "personne" ? "Choisissez une personne." : "Écrivez votre message.");
      return;
    }
    sauvegarder();
    location.hash = `#/${route.role}/support/${resultat.billet.id}`;
    toast(resultat.billet.sujet === "perte" ? "Demande envoyée. La récupération sans appareil est prête." : "Demande envoyée.");
    return;
  }
  if (form.dataset.action === "reponse-billet") {
    const route = lireRoute();
    const resultat = repondreBillet(personnes, String(donnees.get("billet") || ""), donnees.get("texte"), momentDemo(scenario), route.role);
    if (!resultat.ok) {
      montrerErreur(form, "Écrivez un message.");
      return;
    }
    sauvegarder();
    afficher();
    toast("Message envoyé.");
    return;
  }
  if (form.dataset.action === "mini-liste") {
    const ids = donnees.getAll("ressource");
    const resultat = envoyerMiniListe(personnes, String(donnees.get("personne") || ""), ids, scenario.ressources || [], momentDemo(scenario));
    if (!resultat.ok && resultat.erreur === "nombre") {
      montrerErreur(form, "Cochez une, deux ou trois ressources.");
      return;
    }
    if (!resultat.ok && resultat.erreur === "textos") {
      montrerErreur(form, "Cette personne n’a pas accepté les textos.");
      return;
    }
    if (!resultat.ok) return;
    sauvegarder();
    afficher();
    toast("Mini-liste envoyée par texto.");
  }
}

function ouvrirApercu(personneId, documentId) {
  const personne = trouverPersonne(personnes, personneId);
  const fiche = personne?.documents.find((item) => item.id === documentId);
  if (!personne || !fiche) return;
  const route = lireRoute();
  if (depotVerrouille(personne)) {
    toast("Le dépôt est verrouillé.");
    return;
  }
  if (route.role === "intervenant" && !contenuDocumentVisible(personne, fiche, "intervenant")) {
    toast("Ce document n’est pas partagé.");
    return;
  }
  if (route.role === "intervenant") {
    const note = noterConsultation(personnes, personne.id, fiche.id, momentDemo(scenario), nomConsultante());
    if (note.ajoute) sauvegarder();
  }
  const boite = document.getElementById("apercu");
  document.getElementById("apercu-titre").textContent = fiche.nom;
  document.getElementById("telecharger-attestation").hidden = true;
  document.getElementById("imprimer-attestation").hidden = true;
  const corps = document.getElementById("apercu-corps");
  corps.classList.remove("agrandi");
  corps.innerHTML = renduSpecimen(fiche, personne);
  if (!boite.open) boite.showModal();
}

function ouvrirAttestation(personneId) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return;
  const boite = document.getElementById("apercu");
  document.getElementById("apercu-titre").textContent = "Attestation";
  document.getElementById("telecharger-attestation").hidden = false;
  document.getElementById("imprimer-attestation").hidden = false;
  const corps = document.getElementById("apercu-corps");
  corps.classList.remove("agrandi");
  corps.innerHTML = renduAttestation(personne, scenario.aujourdhui);
  if (!boite.open) boite.showModal();
}

function telechargerAttestation(personne) {
  const page = htmlAttestation(personne, scenario.aujourdhui);
  const lien = document.createElement("a");
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  lien.href = url;
  lien.download = "attestation-domiciliation-specimen.html";
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast("Spécimen téléchargé dans ce navigateur.");
}

function cacherEcran() {
  try { sessionStorage.setItem("unira-session-fermee", "1"); } catch { /* la sortie visuelle continue */ }
  afficher();
}

function reprendreEcran() {
  try { sessionStorage.removeItem("unira-session-fermee"); } catch { /* on reprend quand même */ }
  afficher({ focus: "titre" });
}

function onEchap(event) {
  if (event.key !== "Escape" || sessionFermee()) return;
  if (document.querySelector("dialog[open]")) return;
  event.preventDefault();
  cacherEcran();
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
  document.body.addEventListener("change", onChangement);
  document.body.addEventListener("submit", onEnvoyer);
  document.addEventListener("keydown", onEchap);
  document.querySelector(".vue-switch").addEventListener("keydown", onToucheSelecteur);
  document.getElementById("boite-revenir").addEventListener("close", (event) => {
    if (event.target.returnValue !== "ok") return;
    effacerPersonnes(localStorage);
    personnes = personnesInitiales(scenario);
    agenda = { personne: "" };
    afficher({ focus: "titre" });
    toast("Données de départ rétablies.");
  });
  document.getElementById("boite-perte").addEventListener("close", (event) => {
    if (event.target.returnValue !== "ok") return;
    const resultat = signalerPerte(personnes, event.target.dataset.personne, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "titre" });
    toast(`Perte signalée pour ${resultat.personne.prenom}. La ligne est suspendue. Le numéro ne change pas.`);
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
