/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Infrastructure commune : courriel, documents, numéro, courrier, textos.
   Unira ne touche pas à l’argent. L’intervenante ne lit pas les courriels. */

import {
  echapper,
  formaterAdresse,
  formaterMoment,
} from "./texte.js";
import {
  QUOTA_DESTINATAIRES,
  QUOTA_ENVOIS,
  ajouterCourriel,
  ajouterDocument,
  apercuIntervenant,
  contenuDocumentVisible,
  depotVerrouille,
  effacerPersonnes,
  ecrirePersonnes,
  lirePersonnes,
  ajouterDemarche,
  ajouterRendezVous,
  basculerEtapeDemarche,
  confirmerRendezVous,
  demanderAccesEquipe,
  envoyerRappelTexto,
  etatAccesEquipe,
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
  repondreAccesEquipe,
  resumeCourriel,
  signalerPerte,
  trouverPersonne,
} from "./store.js";
import { renduSpecimen } from "./specimens.js";

const VUES_MEMBRE = ["accueil", "courriel", "documents", "telephone", "courrier", "textos", "consentements"];
const VUES_INTERVENANT = ["tableau", "personnes", "demarches", "rendezvous", "courriel", "documents", "courrier", "perte"];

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
  rendezvous: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  perte: '<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16h.01"/>',
};

const NAV = {
  membre: [
    ["accueil", "Accueil", "accueil"],
    ["courriel", "Courriel", "courriel"],
    ["documents", "Documents", "documents"],
    ["telephone", "Téléphone", "telephone"],
    ["courrier", "Courrier", "courrier"],
    ["textos", "Textos", "textos"],
    ["consentements", "Consentements", "consentements"],
  ],
  intervenant: [
    ["tableau", "Tableau de bord", "tableau"],
    ["personnes", "Personnes", "personnes"],
    ["demarches", "Démarches", "demarches"],
    ["rendezvous", "Rendez-vous", "rendezvous"],
    ["courriel", "Courriel", "courriel"],
    ["documents", "Documents", "documents"],
    ["courrier", "Courrier", "courrier"],
    ["perte", "Perte ou vol", "perte"],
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
const ETATS_PLI = {
  numerise: "Numérisé et déposé",
  "non-ouvert": "Fermé, à remettre en main propre",
  "scelle-casier": "Enveloppe rigide, non ouverte",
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
    if (route.vue === "courriel") return "courriel";
    if (route.vue === "documents") return "documents";
    if (route.vue === "courrier") return "courrier";
    if (route.vue === "telephone" || route.vue === "consentements") return `personnes/${scenario.membreDemo}`;
    if (route.vue === "textos") return "tableau";
    return "tableau";
  }
  if (route.vue === "courriel") return "courriel";
  if (route.vue === "documents") return "documents";
  if (route.vue === "courrier") return "courrier";
  if (route.vue === "perte") return "telephone";
  if (route.vue === "personnes" || route.vue === "demarches" || route.vue === "rendezvous") return "accueil";
  return "accueil";
}

function libelleClasse(classe) {
  return CLASSES[classe] || "Autre";
}

function journalDocument(document) {
  const lignes = Array.isArray(document.consultations) ? document.consultations : [];
  if (!lignes.length && !document.partage) {
    return `<div class="journal-bloc"><p class="meta">Pas de journal : ce document n’est pas ouvert.</p></div>`;
  }
  if (!lignes.length) return `<div class="journal-bloc"><p class="meta">Personne d’autre n’a vu ce document.</p></div>`;
  const items = lignes.map((entree) => `<li>${echapper(entree.qui)} l’a vu le ${echapper(formaterMoment(entree.date, entree.heure))}.</li>`).join("");
  return `<div class="journal-bloc"><h3 class="journal-titre">Qui l’a vu</h3><ul class="journal">${items}</ul></div>`;
}

function journalAcces(personne) {
  const lignes = (personne.accesEquipe?.journal || []).slice(0, 3);
  if (!lignes.length) return "";
  return `<ul class="journal">${lignes.map((entree) => `<li>${echapper(formaterMoment(entree.date, entree.heure))} · ${echapper(entree.action)}</li>`).join("")}</ul>`;
}

function carteAccesMembre(personne) {
  const etat = etatAccesEquipe(personne);
  const equipe = `${scenario.organisme.nom} · équipe de soins`;
  const attente = etat === "en-attente"
    ? `<div class="acces-attente"><p><strong>Demande en attente.</strong> ${echapper(nomIntervenant())} demande l’accès pour l’équipe de soins.</p><div class="actions"><button type="button" class="btn primary acces-bouton" data-acces="donner">Autoriser l’équipe de soins</button><button type="button" class="btn" data-acces="refuser">Refuser</button></div></div>`
    : "";
  const pastille = etat === "active"
    ? `<span class="pill pill-repondue">Accès activé — ${echapper(equipe)}</span>`
    : etat === "en-attente"
      ? `<span class="pill pill-recue">Demande en attente</span>`
      : `<span class="pill pill-cours">Accès désactivé — personne n’a accès</span>`;
  const bouton = etat === "active"
    ? `<button type="button" class="btn acces-bouton" data-acces="retirer">Retirer l’accès immédiatement</button>`
    : etat === "en-attente"
      ? ""
      : `<button type="button" class="btn primary acces-bouton" data-acces="donner">Donner accès à mon équipe de soins</button>`;
  const retire = (personne.accesEquipe?.journal || [])[0]?.action === "Accès retiré par la personne"
    ? `<p class="meta">Dernière action : accès retiré par vous.</p>`
    : "";
  return `<section class="acces-equipe" id="acces-equipe"><h2>Accès de mon équipe de soins</h2>${attente}<p>${pastille}</p>${retire}<div class="actions">${bouton}</div>${journalAcces(personne)}<p class="meta">Chaque document reste choisi un à un. Retirer l’accès ferme tout de suite ce que l’équipe pouvait voir.</p></section>`;
}

function bandeauAccesIntervenant(personne) {
  const etat = etatAccesEquipe(personne);
  const dernier = personne.accesEquipe?.journal?.[0];
  const retire = etat === "desactive" && dernier?.action === "Accès retiré par la personne"
    ? `<p class="meta">Accès retiré par la personne.</p>`
    : "";
  if (etat === "active") {
    return `<div class="acces-equipe acces-compact"><p><span class="pill pill-repondue">Accès équipe de soins activé</span></p><p class="meta">${echapper(nomComplet(personne))} · ${echapper(scenario.organisme.nom)}</p></div>`;
  }
  if (etat === "en-attente") {
    return `<div class="acces-equipe acces-compact"><p><span class="pill pill-recue">Demande envoyée — en attente</span></p><p class="meta">${echapper(nomComplet(personne))}. La personne n’a pas encore répondu.</p></div>`;
  }
  return `<div class="acces-equipe acces-compact"><p><span class="pill pill-cours">Accès désactivé</span></p>${retire}<div class="actions"><button type="button" class="btn primary acces-bouton" data-acces="demander" data-personne="${echapper(personne.id)}">Demander l’accès à la personne</button></div></div>`;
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

function vueAccueil(personne) {
  const recus = personne.courriels.filter((courriel) => courriel.dossier === "recus");
  const dernier = [...personne.courriels].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`))[0];
  const prochain = personne.rappels[0];
  const rappel = prochain
    ? `${prochain.objet}, le ${formaterMoment(prochain.dateRdv, prochain.heureRdv)}.`
    : "Aucun rappel prévu.";
  const phraseCourriel = dernier
    ? `${recus.length} reçu${recus.length > 1 ? "s" : ""}. Dernier message\u00a0: ${dernier.objet}.`
    : "Aucun courriel pour le moment.";
  return `<p class="lede">${echapper(nomIntervenant())}, de la ${echapper(scenario.organisme.nom)}, vous accompagne. Unira vous prête un numéro, une adresse et un courriel stables.</p>
    ${carteAccesMembre(personne)}
    <div class="faits">
      <article class="panel fait"><p class="etiquette">Numéro</p><p class="fait-valeur">${echapper(personne.numero)}</p></article>
      <article class="panel fait"><p class="etiquette">Courriel</p><p class="fait-valeur">${formaterAdresse(personne.courriel)}</p></article>
      <article class="panel fait"><p class="etiquette">Adresse de correspondance</p><p class="fait-valeur">${echapper(personne.code)}</p><p class="meta">Ce n’est pas un logement.</p></article>
    </div>
    ${avisVerrou(personne)}
    <section class="section"><h2>Courriel</h2><p>${echapper(phraseCourriel)}</p></section>
    <section class="section"><h2>Prochains rendez-vous</h2>${listeRendezVousMembre(personne)}</section>
    <section class="section"><h2>Prochain rappel</h2><p>${echapper(rappel)}</p></section>
    <p class="notice">Une carte prépayée pourrait s’ajouter plus tard, seulement avec un émetteur réglementé. Unira ne touche pas à votre argent.</p>`;
}

function vueCourrielMembre(personne, id) {
  const quota = personne.courriels.filter((courriel) => courriel.dossier === "envoyes" && courriel.date === scenario.aujourdhui).length;
  if (id) {
    const courriel = personne.courriels.find((item) => item.id === id);
    if (!courriel) return `<p class="notice">Ce courriel n’est pas dans la démo.</p>`;
    return `<p class="fil"><a href="#/membre/courriel">Tous les courriels</a></p>
      <article class="panel" id="courriel-${echapper(courriel.id)}">
        <h2>${echapper(courriel.objet)}</h2>
        <p class="meta">${echapper(courriel.auteurNom)} · ${formaterAdresse(courriel.expediteur)} · ${echapper(formaterMoment(courriel.date, courriel.heure))}</p>
        <p class="texte-libre">${echapper(courriel.texte)}</p>
      </article>
      <form class="panel" data-action="courriel" novalidate autocomplete="off">
        <div class="field"><label for="destinataire">À</label><input id="destinataire" name="destinataire" value="${echapper(courriel.expediteur)}" autocomplete="off"></div>
        <div class="field"><label for="objet">Objet</label><input id="objet" name="objet" value="Re\u00a0: ${echapper(courriel.objet)}"></div>
        <div class="field"><label for="texte-courriel">Votre message</label><textarea id="texte-courriel" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
        <div class="actions"><button class="btn primary" type="submit">Envoyer</button></div>
      </form>`;
  }
  const liste = [...personne.courriels].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
  const lignes = liste.map((courriel) => `<li><a href="#/membre/courriel/${echapper(courriel.id)}"><strong class="nom-lien">${echapper(courriel.objet)}</strong><small>${courriel.dossier === "envoyes" ? "Envoyé" : "Reçu"} · ${echapper(courriel.auteurNom)} · ${echapper(formaterMoment(courriel.date, courriel.heure))}</small></a></li>`).join("");
  return `<p class="lede">Cette boîte est à vous. ${echapper(nomIntervenant())} ne lit pas vos courriels.</p>
    <p class="meta">Aujourd’hui, ${quota} envoi${quota > 1 ? "s" : ""} sur ${QUOTA_ENVOIS}. Au plus ${QUOTA_DESTINATAIRES} destinataires. Vous pouvez encore recevoir des messages.</p>
    <form class="panel" data-action="courriel" novalidate autocomplete="off">
      <div class="field"><label for="destinataire">À</label><input id="destinataire" name="destinataire" autocomplete="off"></div>
      <div class="field"><label for="objet">Objet</label><input id="objet" name="objet"></div>
      <div class="field"><label for="texte-courriel">Votre message</label><textarea id="texte-courriel" name="texte" maxlength="2000"></textarea><span class="field-error" id="erreur-courriel" hidden></span></div>
      <div class="actions"><button class="btn primary" type="submit">Envoyer</button></div>
    </form>
    <section class="section"><h2>Messages</h2><ul class="entity-list">${lignes || `<li><p class="empty-state">Aucun message pour le moment.</p></li>`}</ul></section>`;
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

function listeRendezVousMembre(personne) {
  const aVenir = (personne.rendezvous || [])
    .filter((rdv) => rdv.date >= scenario.aujourdhui && rdv.statut !== "reporte")
    .sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  if (!aVenir.length) return `<p class="empty-state">Aucun rendez-vous à venir.</p>`;
  return `<div class="pile">${aVenir.map((rdv) => `<article class="panel"><h3>${echapper(rdv.objet)}</h3><p>${echapper(rdv.organisme)}${rdv.service ? ` · ${echapper(rdv.service)}` : ""}</p><p class="meta">${echapper(formaterMoment(rdv.date, rdv.heure))} · ${echapper(rdv.lieu)} · ${echapper(STATUTS_RDV[rdv.statut] || rdv.statut)}</p></article>`).join("")}</div>`;
}

function badgeValidite(document) {
  const cle = document.validite || "valide";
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

function vignetteDocument(document) {
  const categorie = document.categorie || "identite";
  return `<button type="button" class="vignette vignette-${echapper(categorie)}" data-voir="${echapper(document.id)}" aria-label="Voir le spécimen : ${echapper(document.nom)}">
    <span class="vignette-org">${echapper(libelleVignette(document))}</span>
    <span class="vignette-sceau">Spécimen</span>
  </button>`;
}

function controlePartage(personne, document) {
  const prenom = scenario.intervenant.prenom;
  if (!personne.consentements.partage) {
    return `<p class="meta">Le partage est fermé dans vos consentements. Vous pouvez le rouvrir quand vous voulez.</p>`;
  }
  const phrase = document.partage
    ? `Partagé avec ${prenom}. Vous pouvez le retirer à tout moment.`
    : "Pas partagé. Vous choisissez, document par document.";
  return `<p class="meta">${echapper(phrase)}</p><div class="actions"><button type="button" class="btn" data-partage-document="${echapper(document.id)}" data-partage="${document.partage ? "non" : "oui"}">${document.partage ? "Retirer le partage" : `Montrer à ${echapper(prenom)}`}</button></div>`;
}

function carteDocument(personne, document) {
  const verrouille = depotVerrouille(personne);
  const voir = verrouille
    ? `<p class="meta">Le dépôt est verrouillé. Le spécimen reste fermé.</p>`
    : `<div class="actions"><button type="button" class="btn" data-voir="${echapper(document.id)}">Voir le spécimen</button></div>`;
  const categorie = CATEGORIES[document.categorie] || libelleClasse(document.classe);
  return `<article class="panel doc-carte" id="document-${echapper(document.id)}">
    ${verrouille ? "" : vignetteDocument(document)}
    <div>
      <h2>${echapper(document.nom)}</h2>
      <p class="meta">${echapper(categorie)}${document.organisme ? ` · ${echapper(document.organisme)}` : ""}</p>
      <div class="doc-badges">${badgeValidite(document)}<span class="pill pill-cours">${echapper(document.conservation || document.papier || "Original à confirmer")}</span></div>
      ${voir}
      ${journalDocument(document)}
      ${controlePartage(personne, document)}
    </div>
  </article>`;
}

function vueDocumentsMembre(personne) {
  const cartes = personne.documents.map((document) => carteDocument(personne, document)).join("");
  const partagePossible = personne.consentements.partage
    ? `<label class="ligne-choix"><input type="checkbox" name="partage"> Montrer ce document à ${echapper(scenario.intervenant.prenom)}</label>`
    : `<p class="meta">Pour montrer un document, acceptez d’abord le partage dans Consentements.</p>`;
  return `${avisVerrou(personne)}
    <p class="lede">Vos documents vous appartiennent. Le courrier numérisé arrive ici. Un fichier choisi reste dans ce navigateur\u00a0: il n’est pas envoyé.</p>
    <section class="section"><div class="doc-grille">${cartes || `<p class="empty-state">Aucun document pour le moment. Vous pourrez en déposer un plus bas, si vous en avez un.</p>`}</div></section>
    <form class="panel" data-action="document" novalidate>
      <div class="field">
        <span id="etiquette-fichier">Fichier</span>
        <div class="choix-fichier">
          <label class="btn choix-fichier-bouton">Choisir un fichier<input id="fichier" name="fichier" type="file" class="choix-fichier-input" aria-labelledby="etiquette-fichier"></label>
          <span id="nom-fichier">Aucun fichier choisi</span>
        </div>
      </div>
      <div class="field"><label for="classe">Classement</label><select id="classe" name="classe"><option value="">Choisir un classement</option><option value="courrier">Courrier</option><option value="piece">Pièce officielle</option><option value="autre">Autre</option></select></div>
      ${partagePossible}
      <span class="field-error" id="erreur-document" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Déposer</button></div>
    </form>`;
}

function vueTelephone(personne) {
  const liste = personne.vocaux.length
    ? personne.vocaux.map((vocal) => `<article class="panel"><h2>${echapper(vocal.de)}</h2><p class="texte-libre">${echapper(vocal.texte)}</p><p class="meta">${echapper(vocal.duree)} · ${echapper(formaterMoment(vocal.date, vocal.heure))}</p></article>`).join("")
    : `<p class="empty-state">Aucun message vocal pour le moment.</p>`;
  const ligne = depotVerrouille(personne)
    ? `<p class="notice">La ligne est suspendue sur l’appareil perdu. Le numéro ${echapper(personne.numero)} reste le vôtre.</p>`
    : "";
  return `<article class="panel"><p class="etiquette">Votre numéro</p><p class="fait-valeur">${echapper(personne.numero)}</p><p class="meta">Il fonctionne depuis n’importe quel téléphone, même celui de l’accueil. Le message d’accueil est votre voix. Votre NIP n’est pas affiché.</p></article>
    ${ligne}
    <section class="section"><h2>Boîte vocale</h2><div class="pile">${liste}</div></section>`;
}

function vueCourrierMembre(personne) {
  const plis = personne.plis.map((pli) => `<article class="panel"><h2>${echapper(pli.description)}</h2><p class="meta">${echapper(formaterMoment(pli.date))} · ${echapper(ETATS_PLI[pli.etat] || pli.etat)}</p><p class="texte-libre">${echapper(pli.detail)}</p></article>`).join("");
  const suite = personne.consentements.ouvrirCourrier
    ? "Les prochains plis ordinaires peuvent être ouverts et numérisés, avec votre accord."
    : "Les prochains plis vous seront remis fermés, en main propre.";
  return `<article class="panel"><p class="etiquette">Adresse de correspondance</p><p class="texte-libre">${carteAdresse(personne)}</p><p class="meta">Ce n’est pas une adresse de logement. Elle reste la même si vous déménagez.</p></article>
    <p class="lede">${echapper(suite)} L’ouverture est faite par une personne désignée au courrier, pas par ${echapper(scenario.intervenant.prenom)}.</p>
    <section class="section"><h2>Plis</h2><div class="pile">${plis || `<p class="empty-state">Aucun pli pour le moment.</p>`}</div></section>`;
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
  return `<p class="lede">Chaque choix est séparé. Vous pouvez changer d’idée. Vos documents restent à vous. Rien n’est gardé hors du Québec dans cette démo.</p>
    ${carteAccesMembre(personne)}
    <form class="panel" data-action="consentements">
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
      <p class="meta">Les enveloppes rigides ne sont pas ouvertes. Les pièces officielles ne sont pas détruites sans vous avertir. Aucun colis volumineux n’est accepté.</p>
    </form>`;
}

function vueTableau() {
  const aujourdhui = scenario.aujourdhui;
  const semaine = [];
  const expirations = [];
  let demarchesOuvertes = 0;
  let plisASuivre = 0;
  for (const personne of personnes) {
    for (const rdv of personne.rendezvous || []) {
      const periode = periodeRendezVous(rdv, aujourdhui);
      if (periode === "aujourdhui" || periode === "semaine") semaine.push({ personne, rdv });
    }
    for (const document of personne.documents) {
      if (document.validite === "bientot" || document.validite === "expire") expirations.push({ personne, document });
    }
    demarchesOuvertes += (personne.demarches || []).filter((demarche) => demarche.statut !== "termine").length;
    plisASuivre += personne.plis.filter((pli) => pli.etat !== "numerise" && pli.etat !== "remis").length;
  }
  semaine.sort((a, b) => `${a.rdv.date}T${a.rdv.heure}`.localeCompare(`${b.rdv.date}T${b.rdv.heure}`));
  const stats = [
    [personnes.length, "Personnes accompagnées"],
    [semaine.length, "Rendez-vous de la semaine"],
    [expirations.length, "Pièces à renouveler"],
    [demarchesOuvertes, "Démarches ouvertes"],
  ];
  const ligneRdv = semaine.map(({ personne, rdv }) => `<li><a href="#/intervenant/rendezvous"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(rdv.objet)} · ${echapper(formaterMoment(rdv.date, rdv.heure))} · ${echapper(STATUTS_RDV[rdv.statut] || rdv.statut)}</small></a></li>`).join("");
  const lignePiece = expirations.map(({ personne, document }) => `<li><div class="ligne-statique"><div><strong>${echapper(nomComplet(personne))}</strong><small>${echapper(document.nom)} · ${echapper(VALIDITES[document.validite] || "")}${document.partage ? "" : ` · ${mentionNonPartage(document)}`}</small></div></div></li>`).join("");
  return `<p class="kicker">${echapper(scenario.organisme.nom)} · ${echapper(scenario.organisme.ville)}</p>
    <p class="lede">Unira prête le numéro, l’adresse, le courriel et le dépôt. Vous suivez les démarches et les rendez-vous. Vous ne lisez pas les courriels.</p>
    <div class="stats">${stats.map(([nombre, libelle]) => `<article><p class="stat-nombre">${nombre}</p><p>${echapper(libelle)}</p></article>`).join("")}</div>
    <section class="section"><h2>Cette semaine</h2><ul class="entity-list">${ligneRdv || `<li><p class="empty-state">Rien cette semaine.</p></li>`}</ul></section>
    <section class="section"><h2>Pièces qui expirent</h2><ul class="entity-list">${lignePiece || `<li><p class="empty-state">Aucune pièce à renouveler.</p></li>`}</ul></section>
    <section class="section"><h2>Accès de l’équipe de soins</h2><div class="pile">${personnes.map((personne) => bandeauAccesIntervenant(personne)).join("")}</div></section>
    <p class="meta">${plisASuivre} pli${plisASuivre > 1 ? "s" : ""} encore fermé${plisASuivre > 1 ? "s" : ""} ou au casier. ${demarchesOuvertes} démarche${demarchesOuvertes > 1 ? "s" : ""} encore ouverte${demarchesOuvertes > 1 ? "s" : ""}.</p>`;
}

function resumePersonne(personne) {
  const resume = resumeCourriel(personne);
  if (!personne.consentements.ouvrirCourrier) return "Courrier fermé, remis en main propre";
  if (personne.consentements.partage) return `Courriel actif · dernier message le ${resume.dernier || "—"}`;
  return "Documents non partagés";
}

function vuePersonnes() {
  const lignes = [...personnes].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr")).map((personne) => `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${echapper(personne.code)} · ${echapper(resumePersonne(personne))}</small></a></li>`).join("");
  return `<ul class="entity-list">${lignes}</ul>`;
}

function vueFiche(personne) {
  const c = personne.consentements;
  const resume = resumeCourriel(personne);
  const docs = personne.documents.map((document) => `<article class="panel"><h3>${echapper(document.nom)}</h3><p class="texte-libre">${echapper(apercuIntervenant(personne, document))}</p></article>`).join("");
  const plis = personne.plis.map((pli) => `<li><div class="ligne-statique"><div><strong>${echapper(pli.description)}</strong><small>${echapper(formaterMoment(pli.date))} · ${echapper(ETATS_PLI[pli.etat] || pli.etat)}</small></div></div></li>`).join("");
  const actionPerte = depotVerrouille(personne)
    ? `<button type="button" class="btn primary" data-remise="${echapper(personne.id)}">Marquer l’appareil comme remis</button>`
    : `<button type="button" class="btn primary" data-perte="${echapper(personne.id)}">Signaler une perte ou un vol</button>`;
  return `<p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>
    <p class="kicker">Personne accompagnée · ${echapper(scenario.organisme.nom)}</p>
    ${bandeauAccesIntervenant(personne)}
    <div class="faits">
      <article class="panel"><p class="etiquette">Numéro</p><p class="fait-valeur">${echapper(personne.numero)}</p></article>
      <article class="panel"><p class="etiquette">Courriel</p><p class="fait-valeur">${formaterAdresse(personne.courriel)}</p><p class="meta">${resume.recus} reçu${resume.recus > 1 ? "s" : ""}, ${resume.envoyes} envoyé${resume.envoyes > 1 ? "s" : ""}. Contenu inaccessible.</p></article>
      <article class="panel"><p class="etiquette">Code</p><p class="fait-valeur">${echapper(personne.code)}</p></article>
    </div>
    <section class="section"><h2>Consentements</h2>
      <p>Numérisation\u00a0: ${c.numerisation ? "oui" : "non"}. Textos\u00a0: ${c.textos ? "oui" : "non"}. Partage de documents\u00a0: ${c.partage ? "oui" : "non"}. Ouverture du courrier\u00a0: ${c.ouvrirCourrier ? "oui" : "remettre fermé"}. Sauvegarde des contacts\u00a0: ${c.sauvegarde ? "oui" : "non"}.</p>
      <p class="meta">La personne peut retirer chaque choix. Vous ne le modifiez pas à sa place.</p>
    </section>
    ${avisVerrou(personne)}
    <section class="section"><h2>Documents</h2><div class="pile">${docs || `<p class="empty-state">Aucun document.</p>`}</div></section>
    <section class="section"><h2>Courrier</h2><ul class="entity-list">${plis || `<li><p class="empty-state">Aucun pli.</p></li>`}</ul></section>
    <section class="section"><h2>Perte ou vol</h2>${etapesPerte(personne.perte)}<div class="actions">${personne.perte?.etape === 4 ? `<p class="meta">Dernière remise le ${echapper(formaterMoment(personne.perte.date, personne.perte.heure))}.</p>` : actionPerte}</div><p class="meta">Dans cette démo, aucune ligne réelle n’est coupée. Le code de récupération n’est pas affiché.</p></section>`;
}

function vueCourrielIntervenant() {
  const lignes = personnes.map((personne) => {
    const resume = resumeCourriel(personne);
    return `<li><a href="#/intervenant/personnes/${echapper(personne.id)}"><strong class="nom-lien">${echapper(nomComplet(personne))}</strong><small>${resume.recus} reçu${resume.recus > 1 ? "s" : ""}, ${resume.envoyes} envoyé${resume.envoyes > 1 ? "s" : ""}${resume.dernier ? ` · dernier le ${echapper(resume.dernier)}` : ""}</small></a></li>`;
  }).join("");
  return `<p class="lede">Les courriels et les messages vocaux appartiennent à la personne. Vous voyez qu’ils existent, pas leur contenu.</p><ul class="entity-list">${lignes}</ul>`;
}

function vueDocumentsIntervenant() {
  const cartes = [];
  for (const personne of personnes) {
    if (!personne.documents.length) continue;
    const corps = personne.documents.map((document) => {
      const ouvert = contenuDocumentVisible(personne, document, "intervenant");
      const action = ouvert
        ? `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Voir le spécimen</button>`
        : "";
      return `<div class="texte-libre"><strong>${echapper(document.nom)}</strong> — ${echapper(apercuIntervenant(personne, document))} ${action}</div>`;
    }).join("");
    cartes.push(`<article class="panel">${bandeauAccesIntervenant(personne)}<h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2>${corps}</article>`);
  }
  return `<p class="lede">Le spécimen s’ouvre seulement si la personne a accepté le partage et a choisi ce document. Sinon, vous voyez le type, pas le contenu.</p><div class="pile">${cartes.join("") || `<p class="empty-state">Aucun document.</p>`}</div>`;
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
      return `<button type="button" class="btn" data-voir="${echapper(document.id)}" data-personne="${echapper(personne.id)}">Voir ${echapper(document.nom)}</button>`;
    }
    return `<p class="meta">${echapper(document.nom)} reste privée chez ${echapper(personne.prenom)}.</p>`;
  }).join("");
}

function vueDemarches() {
  const optionsPersonnes = [`<option value="">Toutes les personnes</option>`].concat(personnes.map((personne) => `<option value="${echapper(personne.id)}"${filtreDemarche.personne === personne.id ? " selected" : ""}>${echapper(nomComplet(personne))}</option>`)).join("");
  const optionsStatuts = [`<option value="">Tous les statuts</option>`].concat(Object.entries(STATUTS_DEMARCHE).map(([cle, libelle]) => `<option value="${cle}"${filtreDemarche.statut === cle ? " selected" : ""}>${echapper(libelle)}</option>`)).join("");
  const cartes = [];
  for (const personne of personnes) {
    if (filtreDemarche.personne && personne.id !== filtreDemarche.personne) continue;
    for (const demarche of personne.demarches || []) {
      if (filtreDemarche.statut && demarche.statut !== filtreDemarche.statut) continue;
      const cours = avancement(demarche);
      const etapes = (demarche.etapes || []).map((etape) => `<label><input type="checkbox" data-etape="${echapper(etape.id)}" data-demarche="${echapper(demarche.id)}"${etape.fait ? " checked" : ""}> ${echapper(etape.libelle)}</label>`).join("");
      cartes.push(`<article class="panel"><h2>${echapper(demarche.titre)}</h2><p class="meta"><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a> · ${echapper(demarche.organisme)} · ${echapper(STATUTS_DEMARCHE[demarche.statut] || demarche.statut)}</p><p class="meta">${demarche.echeance ? `Échéance le ${echapper(formaterMoment(demarche.echeance))}` : "Sans échéance"} · ${cours.faits} étape${cours.faits > 1 ? "s" : ""} sur ${cours.total}</p><div class="jauge" role="meter" aria-valuemin="0" aria-valuemax="${cours.total}" aria-valuenow="${cours.faits}" aria-label="Avancement"><span style="width:${cours.largeur}%"></span></div><div class="demarche-etapes">${etapes}</div><div class="actions">${piecesLiees(personne, demarche)}</div></article>`);
    }
  }
  const choix = personnes.map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  return `<p class="lede">Le plan d’accompagnement reste administratif : pièces, courrier, rendez-vous. Ce n’est pas un dossier clinique.</p>
    <div class="filtre">
      <label>Personne<select id="filtre-personne">${optionsPersonnes}</select></label>
      <label>Statut<select id="filtre-statut">${optionsStatuts}</select></label>
    </div>
    <div class="pile">${cartes.join("") || `<p class="empty-state">Aucune démarche pour ce filtre.</p>`}</div>
    <form class="panel" data-action="demarche" novalidate>
      <h2>Ajouter une démarche</h2>
      <div class="field"><label for="demarche-personne">Personne</label><select id="demarche-personne" name="personne">${choix}</select></div>
      <div class="field"><label for="demarche-titre">Titre</label><input id="demarche-titre" name="titre" maxlength="120"></div>
      <div class="field"><label for="demarche-organisme">Organisme</label><input id="demarche-organisme" name="organisme" maxlength="120"></div>
      <div class="field"><label for="demarche-echeance">Échéance</label><input id="demarche-echeance" name="echeance" type="date"></div>
      <span class="field-error" id="erreur-demarche" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Ajouter</button></div>
    </form>`;
}

function carteRendezVous(personne, rdv) {
  const lie = personne.documents.find((document) => document.id === rdv.documentId);
  const ouvert = Boolean(lie && contenuDocumentVisible(personne, lie, "intervenant"));
  const lien = ouvert
    ? `<button type="button" class="btn" data-voir="${echapper(rdv.documentId)}" data-personne="${echapper(personne.id)}">Voir la convocation</button>`
    : rdv.documentId ? `<p class="meta">La convocation reste privée.</p>` : "";
  const texto = rdv.rappelTexto?.envoye
    ? `<p class="meta">${echapper(rdv.rappelTexto.libelle)}</p>`
    : `<button type="button" class="btn" data-texto-rdv="${echapper(rdv.id)}">Envoyer le rappel texto</button>`;
  const confirmation = peutConfirmerRendezVous(rdv)
    ? `<button type="button" class="btn" data-confirmer-rdv="${echapper(rdv.id)}">Marquer confirmé</button>`
    : `<span class="pill pill-repondue">Confirmé</span>`;
  return `<article class="panel"><h3>${echapper(rdv.objet)}</h3><p><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a> · ${echapper(rdv.organisme)}${rdv.service ? ` · ${echapper(rdv.service)}` : ""}</p><p class="meta">${echapper(formaterMoment(rdv.date, rdv.heure))} · ${echapper(rdv.lieu)} · ${echapper(STATUTS_RDV[rdv.statut] || rdv.statut)}</p><p class="meta">${echapper(rdv.rappelVocal?.libelle || "")}</p><div class="actions">${texto}${confirmation}<button type="button" class="btn" data-reporter-rdv="${echapper(rdv.id)}">Reporter d’une semaine</button>${lien}</div></article>`;
}

function vueRendezVous() {
  const groupes = [
    ["aujourdhui", "Aujourd’hui"],
    ["semaine", "Cette semaine"],
    ["avenir", "À venir"],
    ["passes", "Passés"],
  ];
  const tous = [];
  for (const personne of personnes) {
    for (const rdv of personne.rendezvous || []) tous.push({ personne, rdv, periode: periodeRendezVous(rdv, scenario.aujourdhui) });
  }
  const sections = groupes.map(([cle, titre]) => {
    const cartes = tous.filter((item) => item.periode === cle).sort((a, b) => `${a.rdv.date}T${a.rdv.heure}`.localeCompare(`${b.rdv.date}T${b.rdv.heure}`));
    return `<section class="rdv-groupe"><h2>${titre}</h2><div class="pile">${cartes.map(({ personne, rdv }) => carteRendezVous(personne, rdv)).join("") || `<p class="empty-state">Rien dans cette période.</p>`}</div></section>`;
  }).join("");
  const choix = personnes.map((personne) => `<option value="${echapper(personne.id)}">${echapper(nomComplet(personne))}</option>`).join("");
  return `<p class="lede">Les rendez-vous relient une convocation, un rappel texto et la boîte vocale. Le texto ajouté ici apparaît dans les textos de la personne.</p>
    ${sections}
    <form class="panel" data-action="rendezvous" novalidate>
      <h2>Ajouter un rendez-vous</h2>
      <div class="field"><label for="rdv-personne">Personne</label><select id="rdv-personne" name="personne">${choix}</select></div>
      <div class="field"><label for="rdv-objet">Objet</label><input id="rdv-objet" name="objet" maxlength="120"></div>
      <div class="field"><label for="rdv-organisme">Organisme</label><input id="rdv-organisme" name="organisme" maxlength="120"></div>
      <div class="field"><label for="rdv-date">Date</label><input id="rdv-date" name="date" type="date"></div>
      <div class="field"><label for="rdv-heure">Heure</label><input id="rdv-heure" name="heure" type="time" value="14:30"></div>
      <div class="field"><label for="rdv-lieu">Lieu</label><input id="rdv-lieu" name="lieu" maxlength="160"></div>
      <span class="field-error" id="erreur-rdv" hidden></span>
      <div class="actions"><button class="btn primary" type="submit">Ajouter</button></div>
    </form>`;
}

function vueCourrierIntervenant() {
  const cartes = personnes.filter((personne) => personne.plis.length).map((personne) => {
    const plis = personne.plis.map((pli) => `<p class="texte-libre"><strong>${echapper(pli.description)}</strong> — ${echapper(ETATS_PLI[pli.etat] || pli.etat)}. ${echapper(pli.detail)}</p>`).join("");
    return `<article class="panel"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><p class="meta">${echapper(personne.code)} · aux soins d’Unira</p>${plis}</article>`;
  }).join("");
  return `<p class="lede">L’adresse est une adresse de correspondance. Les enveloppes rigides ne sont pas ouvertes. Vous n’êtes pas la personne désignée au courrier.</p><div class="pile">${cartes}</div>`;
}

function vuePerte() {
  const cartes = personnes.map((personne) => {
    const action = personne.perte?.etape === 4
      ? `<p class="meta">Remis le ${echapper(formaterMoment(personne.perte.date, personne.perte.heure))}.</p>`
      : depotVerrouille(personne)
        ? `<button type="button" class="btn primary" data-remise="${echapper(personne.id)}">Marquer l’appareil comme remis</button>`
        : `<button type="button" class="btn primary" data-perte="${echapper(personne.id)}">Signaler une perte ou un vol</button>`;
    return `<article class="panel"><h2><a class="nom-lien" href="#/intervenant/personnes/${echapper(personne.id)}">${echapper(nomComplet(personne))}</a></h2><p class="meta">${echapper(personne.numero)}</p>${etapesPerte(personne.perte)}<div class="actions">${action}</div></article>`;
  }).join("");
  return `<p class="lede">Objectif\u00a0: moins de 48 h. Le signalement suspend la ligne et verrouille le dépôt sur l’appareil perdu. Le numéro ne change pas. La remise se fait en main propre.</p><div class="pile">${cartes}</div>`;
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
      courriel: "Courriel",
      documents: "Documents",
      telephone: "Téléphone",
      courrier: "Courrier",
      textos: "Textos",
      consentements: "Consentements",
    }[route.vue];
  }
  if (route.vue === "personnes" && route.id) {
    const personne = trouverPersonne(personnes, route.id);
    return personne ? nomComplet(personne) : "Personne introuvable";
  }
  return {
    tableau: "Tableau de bord",
    personnes: "Personnes accompagnées",
    courriel: "Courriel",
    documents: "Documents",
    courrier: "Courrier",
    demarches: "Démarches",
    rendezvous: "Rendez-vous",
    perte: "Perte ou vol",
  }[route.vue];
}

function corpsDe(route) {
  if (!routeValide(route)) return vueInconnue(route.role);
  if (route.role === "membre") {
    const personne = membreDemo();
    if (route.vue === "accueil") return vueAccueil(personne);
    if (route.vue === "courriel") return vueCourrielMembre(personne, route.id);
    if (route.vue === "documents") return vueDocumentsMembre(personne);
    if (route.vue === "telephone") return vueTelephone(personne);
    if (route.vue === "courrier") return vueCourrierMembre(personne);
    if (route.vue === "textos") return vueTextos(personne);
    return vueConsentements(personne);
  }
  if (route.vue === "tableau") return vueTableau();
  if (route.vue === "personnes") {
    if (!route.id) return vuePersonnes();
    const personne = trouverPersonne(personnes, route.id);
    if (!personne) return `<p class="notice">Cette personne n’est pas dans la démo.</p><p class="fil"><a href="#/intervenant/personnes">Toutes les personnes</a></p>`;
    return vueFiche(personne);
  }
  if (route.vue === "demarches") return vueDemarches();
  if (route.vue === "rendezvous") return vueRendezVous();
  if (route.vue === "courriel") return vueCourrielIntervenant();
  if (route.vue === "documents") return vueDocumentsIntervenant();
  if (route.vue === "courrier") return vueCourrierIntervenant();
  return vuePerte();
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
  return html.replace(/>([^<]*)</g, (morceau, texte) => {
    if (!/\d{4}[-\u2011]\d{2}[-\u2011]\d{2}/.test(texte)) return morceau;
    const protege = texte.replace(
      /(\d{4})[-\u2011](\d{2})[-\u2011](\d{2})/g,
      '<span class="date">$1\u2011$2\u2011$3</span>',
    );
    return `>${protege}<`;
  });
}

function reduitMouvement() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function nomConsultante() {
  return `${scenario.intervenant.prenom} ${scenario.intervenant.nom}`;
}

function journaliserVues(route) {
  if (!scenario || route.role !== "intervenant") return;
  const cibles = route.vue === "documents"
    ? personnes
    : route.vue === "personnes" && route.id
      ? [trouverPersonne(personnes, route.id)].filter(Boolean)
      : [];
  const moment = momentDemo(scenario);
  const qui = nomConsultante();
  let change = false;
  for (const personne of cibles) {
    for (const document of personne.documents) {
      const resultat = noterConsultation(personnes, personne.id, document.id, moment, qui);
      if (resultat.ajoute) change = true;
    }
  }
  if (change) sauvegarder();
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
  majOutils();
  for (const bouton of document.querySelectorAll(".vue-switch [data-basculer]")) bouton.disabled = false;
  if (sessionFermee()) {
    afficherSortie();
    return;
  }
  const route = lireRoute();
  journaliserVues(route);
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
  if (options.focus && !garderFocusSelecteur) {
    const cible = document.getElementById(options.focus);
    if (cible) {
      cible.tabIndex = -1;
      cible.focus({ preventScroll: true });
      if (options.focus === "titre") window.scrollTo({ top: 0, behavior: reduitMouvement() ? "auto" : "smooth" });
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
  const champ = form.querySelector("textarea, input");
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
  if (location.hash === cible) afficher({ focus: garderFocusSelecteur ? null : "titre" });
  else location.hash = cible;
}

function messageErreurCourriel(erreur) {
  if (erreur === "adresse") return "Indiquez une adresse de courriel.";
  if (erreur === "destinataires") return `Maximum ${QUOTA_DESTINATAIRES} destinataires.`;
  if (erreur === "quota") return "Maximum atteint pour aujourd’hui. Vous pouvez encore recevoir des courriels.";
  return "Écrivez un objet et un message.";
}

function onClic(event) {
  const radio = event.target.closest("[data-basculer]");
  if (radio) {
    if (sessionFermee()) return;
    basculer(radio.dataset.basculer);
    return;
  }
  if (event.target.closest("#quitter")) {
    try { sessionStorage.setItem("unira-session-fermee", "1"); } catch { /* la sortie visuelle continue */ }
    if (location.hash === "#/ferme") afficher();
    else location.hash = "#/ferme";
    return;
  }
  if (event.target.closest("#reprendre")) {
    try { sessionStorage.removeItem("unira-session-fermee"); } catch { /* on reprend quand même */ }
    const cible = "#/membre/accueil";
    if (location.hash === cible) afficher({ focus: "titre" });
    else location.hash = cible;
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
    document.getElementById("boite-revenir").showModal();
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
  const acces = event.target.closest("[data-acces]");
  if (acces) {
    const moment = momentDemo(scenario);
    const personneId = acces.dataset.personne || scenario.membreDemo;
    const decision = acces.dataset.acces;
    const resultat = decision === "demander"
      ? demanderAccesEquipe(personnes, personneId, moment)
      : repondreAccesEquipe(personnes, personneId, decision, moment);
    if (!resultat.ok && resultat.erreur === "deja") toast("L’accès est déjà activé.");
    else if (!resultat.ok && resultat.erreur === "attente") toast("La demande est déjà en attente.");
    else if (resultat.ok) {
      sauvegarder();
      afficher();
      const textes = {
        demander: "Demande envoyée. Elle apparaît chez la personne.",
        donner: "Accès donné à l’équipe de soins.",
        refuser: "Demande refusée.",
        retirer: "Accès retiré. L’équipe ne voit plus les documents.",
      };
      toast(textes[decision]);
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
    const resultat = reporterRendezVous(personnes, reporter.dataset.reporterRdv);
    if (!resultat.ok) return;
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
      toast("Le partage est fermé dans les consentements.");
      return;
    }
    sauvegarder();
    afficher({ focus: `document-${resultat.document.id}` });
    toast(resultat.document.partage ? `${scenario.intervenant.prenom} peut voir ce document.` : "Partage retiré.");
    return;
  }
  const perteBtn = event.target.closest("[data-perte]");
  if (perteBtn) {
    const resultat = signalerPerte(personnes, perteBtn.dataset.perte, momentDemo(scenario));
    if (!resultat.ok) return;
    sauvegarder();
    afficher({ focus: "titre" });
    toast(`Perte signalée pour ${resultat.personne.prenom}. La ligne est suspendue. Le numéro ne change pas.`);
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
  if (event.target.id === "fichier") {
    const nom = event.target.files?.[0]?.name;
    const zone = document.getElementById("nom-fichier");
    if (zone) zone.textContent = nom || "Aucun fichier choisi";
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
    const ancre = `#/membre/courriel/${resultat.courriel.id}`;
    if (location.hash === ancre) afficher({ focus: `courriel-${resultat.courriel.id}` });
    else location.hash = ancre;
    return;
  }
  if (form.dataset.action === "document") {
    const fichier = form.querySelector("input[type=file]")?.files?.[0];
    const classe = String(donnees.get("classe") || "");
    if (!["courrier", "piece", "autre"].includes(classe)) {
      const zone = form.querySelector(".field-error");
      const select = form.querySelector("select");
      if (zone) {
        zone.hidden = false;
        zone.setAttribute("role", "alert");
        zone.textContent = "Choisissez un classement.";
      }
      if (select) {
        select.setAttribute("aria-invalid", "true");
        select.focus();
      }
      return;
    }
    const resultat = ajouterDocument(personnes, scenario.membreDemo, {
      nom: fichier?.name || "",
      classe,
      partage: donnees.get("partage") === "on",
    }, moment);
    if (!resultat.ok) {
      const message = resultat.erreur === "consentement"
        ? "Acceptez d’abord le partage dans Consentements."
        : "Choisissez un fichier à déposer. Vous pourrez revenir plus tard si vous ne l’avez pas sous la main.";
      montrerErreur(form, message);
      return;
    }
    sauvegarder();
    afficher({ focus: `document-${resultat.document.id}` });
    toast(resultat.document.partage ? "Document déposé et partagé." : "Document déposé. Il n’est pas partagé.");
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
  const corps = document.getElementById("apercu-corps");
  corps.classList.remove("agrandi");
  corps.innerHTML = renduSpecimen(fiche, personne);
  if (!boite.open) boite.showModal();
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
