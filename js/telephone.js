/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Page Téléphone : une application de téléphone, sur le modèle des motifs que les gens connaissent déjà
   (onglets Récents, Contacts et Boîte vocale ; clavier de numérotation ; bouton d’appel vert),
   dessinée avec l’identité d’Unira et ses propres icônes.
   - Les onglets sont segmentés en haut de la page : la barre du bas appartient à la navigation
     d’Unira (Accueil, Courriel, Textos, Téléphone), deux barres du bas se disputeraient le pouce.
   - Petit écran : un bouton « Clavier » flottant ouvre le clavier. Grand écran : le clavier reste à droite.
   - Les numéros s’affichent au format nord-américain : 418 555-0142. */

import { echapper, formaterHeure, htmlEtiquetteConfiance, typographierHtml } from "./texte.js";
import { initialesAppel } from "./appel.js";
import { segmenteHtml } from "./segments.js";
import { htmlTranscription, texteTranscription } from "./boite-vocale.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { htmlPiedAssistant, htmlQuestions } from "./assistant.js";
import { ETIQUETTES_AVEC_ORGANISME, ETIQUETTES_CONTACT } from "./etiquettes-contact.js";

export const ROUTE_TELEPHONE = "#/membre/messages/telephone";
export const ONGLETS_TELEPHONE = ["recents", "contacts", "messagerie"];
// Segment de route (après « telephone/ ») → écran. « boite-vocale » est l’ancien nom, gardé pour les liens existants.
const SEGMENTS = { contacts: "contacts", "boite-vocale": "messagerie", messagerie: "messagerie", numero: "numero", clavier: "clavier" };

/** Segments de route reconnus pour la page Téléphone (le reste mène aux Récents). */
export function segmentTelephoneValide(segment) {
  return Object.hasOwn(SEGMENTS, segment) ? segment : null;
}

/** Suite de route après « telephone/contacts/ » : nouveau, identifiant, ou identifiant/modifier. */
function parserSuiteContact(suite) {
  const reste = Array.isArray(suite) ? suite.filter((partie) => partie !== undefined && partie !== null && partie !== "") : [];
  if (!reste.length) return { contactMode: "", contactId: "" };
  if (reste[0] === "nouveau") return { contactMode: "nouveau", contactId: "" };
  let id = String(reste[0]);
  try { id = decodeURIComponent(id); } catch { /* identifiant tel quel */ }
  return { contactMode: reste[1] === "modifier" ? "modifier" : "fiche", contactId: id };
}

/** Écran à afficher d’après le segment de route et, pour un contact, la suite du chemin. */
export function etatTelephone(segment, suite = []) {
  const base = SEGMENTS[segment] || "recents";
  const { contactMode, contactId } = base === "contacts" ? parserSuiteContact(suite) : { contactMode: "", contactId: "" };
  const ecran = contactMode === "nouveau" ? "contact-nouveau"
    : contactMode === "modifier" ? "contact-modifier"
    : contactMode === "fiche" ? "contact-fiche"
    : base;
  return {
    ecran,
    onglet: ONGLETS_TELEPHONE.includes(base) ? base : "recents",
    clavier: base === "clavier",
    numero: base === "numero",
    contactMode,
    contactId,
  };
}

export function hrefTelephone(ecran) {
  return ecran === "recents" ? ROUTE_TELEPHONE : `${ROUTE_TELEPHONE}/${ecran === "messagerie" ? "boite-vocale" : ecran}`;
}

/** Lien vers la création, la fiche ou le formulaire de modification d’un contact. */
export function hrefContact(idOuNouveau, modifier = false) {
  if (idOuNouveau === "nouveau") return `${ROUTE_TELEPHONE}/contacts/nouveau`;
  const id = encodeURIComponent(String(idOuNouveau || ""));
  return modifier ? `${ROUTE_TELEPHONE}/contacts/${id}/modifier` : `${ROUTE_TELEPHONE}/contacts/${id}`;
}

/** Lien profond vers un message précis de la boîte vocale. */
export function hrefBoiteVocale(vocalId) {
  const base = hrefTelephone("messagerie");
  const id = String(vocalId || "").trim();
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

/* ---------- Numéros ---------- */

/** Ne garde que ce qu’un clavier de téléphone produit : chiffres, *, # et un + au début. */
export function nettoyerNumero(brut) {
  const texte = String(brut ?? "");
  const plus = texte.trimStart().startsWith("+") ? "+" : "";
  return plus + texte.replace(/[^\d*#]/g, "");
}

export function chiffresNumero(brut) {
  return String(brut ?? "").replace(/\D/g, "");
}

/** Format nord-américain, progressif pendant la saisie : 418 · 418 5 · 418 555 · 418 555-0142 · 1 418 555-0142.
    Les codes de service (*69, #31#) et les numéros internationaux (+33…) restent tels quels. */
export function formaterNumeroNA(brut) {
  const propre = nettoyerNumero(brut);
  if (!propre || /[*#+]/.test(propre)) return propre;
  const indicatif = propre.startsWith("1") && propre.length > 1 ? "1 " : "";
  const chiffres = indicatif ? propre.slice(1) : propre;
  if (chiffres.length > 10) return `${indicatif}${chiffres.slice(0, 3)} ${chiffres.slice(3, 6)}-${chiffres.slice(6)}`;
  if (chiffres.length <= 3) return `${indicatif}${chiffres}`;
  if (chiffres.length <= 6) return `${indicatif}${chiffres.slice(0, 3)} ${chiffres.slice(3)}`;
  return `${indicatif}${chiffres.slice(0, 3)} ${chiffres.slice(3, 6)}-${chiffres.slice(6)}`;
}

/** Deux numéros désignent la même ligne quand leurs chiffres sont les mêmes (1 devant ou non). */
export function memeNumero(a, b) {
  const nettoyer = (valeur) => {
    const chiffres = chiffresNumero(valeur);
    return chiffres.length === 11 && chiffres.startsWith("1") ? chiffres.slice(1) : chiffres;
  };
  const x = nettoyer(a);
  return x.length > 0 && x === nettoyer(b);
}

/** Lettres sous les chiffres, comme sur tous les claviers de téléphone. */
export const TOUCHES_CLAVIER = [
  { touche: "1", lettres: "" },
  { touche: "2", lettres: "ABC" },
  { touche: "3", lettres: "DEF" },
  { touche: "4", lettres: "GHI" },
  { touche: "5", lettres: "JKL" },
  { touche: "6", lettres: "MNO" },
  { touche: "7", lettres: "PQRS" },
  { touche: "8", lettres: "TUV" },
  { touche: "9", lettres: "WXYZ" },
  { touche: "*", lettres: "" },
  { touche: "0", lettres: "" },
  { touche: "#", lettres: "" },
];

const CHIFFRE_T9 = Object.fromEntries(
  TOUCHES_CLAVIER.flatMap(({ touche, lettres }) => [...lettres.toLowerCase()].map((lettre) => [lettre, touche])),
);

/** Convertit un nom ou un libellé en chiffres du clavier (T9), accents retirés. */
export function chiffresT9(texte) {
  return String(texte ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/[a-z]/g, (lettre) => CHIFFRE_T9[lettre] || "");
}

/** La saisie correspond au numéro ou aux lettres T9 du nom. Sans saisie, tout convient. */
export function correspondT9(entree, saisie) {
  const tape = chiffresNumero(saisie);
  if (!tape) return true;
  const numero = chiffresNumero(entree?.numero);
  const nom = chiffresT9(entree?.nom);
  return numero.includes(tape) || nom.includes(tape);
}

/** Suggestions d’appel : récents d’abord, puis contacts, puis intervenants, sans doublon de numéro. */
export function suggeresTelephone({ contacts = [], recents = [], intervenants = [] } = {}) {
  const liste = [];
  const vus = new Set();
  const cleDe = (numero) => {
    const cle = chiffresNumero(numero);
    return cle.length === 11 && cle.startsWith("1") ? cle.slice(1) : cle;
  };
  const connus = new Map((contacts || []).map((contact) => [cleDe(contact.numero), contact]).filter(([cle]) => cle));
  const ajouter = (item, recent = false) => {
    const numero = String(item?.numero || "").trim();
    if (!numero) return;
    const normalise = cleDe(numero);
    if (!normalise || vus.has(normalise)) return;
    vus.add(normalise);
    const connu = connus.get(normalise);
    const confiance = Boolean(item.confiance || connu?.confiance);
    liste.push({
      id: item.id || connu?.id || `num-${normalise}`,
      nom: String((confiance && connu?.nom) || item.nom || connu?.nom || formaterNumeroNA(numero)).trim() || formaterNumeroNA(numero),
      lien: confiance ? "" : String(item.lien || connu?.lien || [item.role, item.organisme].filter(Boolean).join(", ")).trim(),
      numero,
      confiance,
      recent,
    });
  };
  for (const appel of recents) ajouter(appel, true);
  for (const contact of contacts) ajouter(contact);
  for (const intervenant of intervenants) ajouter(intervenant);
  return liste;
}

function htmlSuggeres(suggeres, { suspendu = false } = {}) {
  const bloque = suspendu ? " disabled" : "";
  const lignes = (suggeres || []).map((item) => {
    const nom = echapper(item.nom);
    const numero = echapper(item.numero);
    const numeroFormate = formaterNumeroNA(item.numero);
    const titreEstNumero = memeNumero(item.nom, item.numero);
    const lien = item.confiance
      ? htmlEtiquetteConfiance()
      : (item.lien && item.lien !== item.nom
        ? `<span class="tel-suggere-lien">${echapper(item.lien)}</span>`
        : (titreEstNumero && item.recent ? `<span class="tel-suggere-lien">Appel récent</span>` : ""));
    const numeroHtml = titreEstNumero ? "" : `<span class="tel-numero-ligne">${echapper(numeroFormate)}</span>`;
    return `<md-list-item type="button" class="tel-suggere${item.confiance ? " tel-suggere-confiance" : ""}" data-composer-numero="${echapper(item.numero)}" data-appel-nom="${nom}" data-nom="${nom}" data-lien="${echapper(item.lien || "")}" data-numero="${numero}">
      <span slot="start">${avatar(item.nom)}</span>
      <div slot="headline" class="tel-nom">${nom}</div>
      <div slot="supporting-text" class="tel-suggere-detail">${lien}${numeroHtml}</div>
      <md-icon-button slot="end" class="tel-suggere-appel" data-composer-numero="${echapper(item.numero)}" data-appel-nom="${nom}" aria-label="Appeler ${nom}"${bloque}>${iconeTelephone("appeler")}</md-icon-button>
    </md-list-item>`;
  }).join("");
  return `<section class="tel-suggeres">
    <h2 class="tel-suggeres-titre" id="tel-suggeres-titre"${lignes ? "" : " hidden"}>Suggérés</h2>
    <md-list class="tel-suggeres-liste" aria-labelledby="tel-suggeres-titre">${lignes}</md-list>
  </section>`;
}

/* ---------- Durées ---------- */

/** « 0 min 34 » → 34 ; « 6 min » → 360 ; « 1 min 05 » → 65. Sinon 0. */
export function dureeEnSecondes(texte) {
  const trouve = /^\s*(\d+)\s*min(?:\s*(\d+))?\s*(?:s)?\s*$/i.exec(String(texte || ""));
  if (!trouve) return 0;
  return Number(trouve[1]) * 60 + Number(trouve[2] || 0);
}

/** 34 → « 0:34 » ; 125 → « 2:05 ». */
export function formaterMinuteur(secondes) {
  const total = Math.max(0, Math.floor(Number(secondes) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/* ---------- Icônes ---------- */

const ICONES = {
  // Combiné : le même dessin que Raccrocher, tourné.
  appeler: '<path fill="currentColor" stroke="none" transform="rotate(-135 12 12.5)" d="M1.5 13.2C7.6 7.6 16.4 7.6 22.5 13.2c.5.5.5 1.2 0 1.7l-2.2 2.2c-.4.4-1.1.5-1.6.2l-2.6-1.6c-.4-.3-.7-.8-.6-1.3l.2-1.6c-2.4-.9-5-.9-7.4 0l.2 1.6c.1.5-.2 1-.6 1.3l-2.6 1.6c-.5.3-1.2.2-1.6-.2L1.5 14.9c-.5-.5-.5-1.2 0-1.7z"/>',
  recents: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  contacts: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  messagerie: '<circle cx="6.5" cy="12" r="3.5"/><circle cx="17.5" cy="12" r="3.5"/><path d="M6.5 15.5h11"/>',
  clavier: '<circle cx="6" cy="5" r="1.4"/><circle cx="12" cy="5" r="1.4"/><circle cx="18" cy="5" r="1.4"/><circle cx="6" cy="11" r="1.4"/><circle cx="12" cy="11" r="1.4"/><circle cx="18" cy="11" r="1.4"/><circle cx="6" cy="17" r="1.4"/><circle cx="12" cy="17" r="1.4"/><circle cx="18" cy="17" r="1.4"/><circle cx="12" cy="22" r="1.4"/>',
  effacer: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="m12.5 9.5 5 5M17.5 9.5l-5 5"/>',
  masquer: '<path d="m6 9 6 6 6-6"/>',
  entrant: '<path d="M17 7 7 17M7 8v9h9"/>',
  sortant: '<path d="M7 17 17 7M8 7h9v9"/>',
  manque: '<path d="M15 9 6 18M6 9v9h9"/><path d="m16 3.5 4.5 4.5M20.5 3.5 16 8"/>',
  lecture: '<path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  texto: '<path d="M5 6h14v9H8l-3 3z"/>',
  corbeille: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
  casque: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z"/>',
  precedent: '<path d="M15 5l-7 7 7 7"/>',
  "ajouter-contact": '<circle cx="9" cy="8" r="3.5"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M17 7v6M14 10h6"/>',
  menu: '<circle cx="12" cy="5.5" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.8" fill="currentColor" stroke="none"/>',
};

export function iconeTelephone(nom, classe = "") {
  const rempli = nom === "appeler" || nom === "lecture" || nom === "menu";
  return `<svg${classe ? ` class="${classe}"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${rempli ? 0 : 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES[nom]}</svg>`;
}

function avatar(nom) {
  const initiales = initialesAppel(nom);
  return `<span class="tel-avatar" aria-hidden="true">${initiales ? echapper(initiales) : iconeTelephone("contacts")}</span>`;
}

/* ---------- Récents ---------- */

const SENS = {
  manque: { libelle: "Manqué", icone: "manque", classe: " tel-manque" },
  entrant: { libelle: "Entrant", icone: "entrant", classe: "" },
  sortant: { libelle: "Sortant", icone: "sortant", classe: "" },
};

/** Les appels groupés par jour, du plus récent au plus ancien. */
export function grouperParJour(appels) {
  const tries = [...(appels || [])].sort((a, b) => `${b.date}T${b.heure || ""}`.localeCompare(`${a.date}T${a.heure || ""}`));
  const groupes = [];
  for (const appel of tries) {
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.date === appel.date) dernier.appels.push(appel);
    else groupes.push({ date: appel.date, appels: [appel] });
  }
  return groupes;
}

export function htmlRecents(appels, { libelleJour = (date) => date, mobile = false } = {}) {
  if (!Array.isArray(appels) || !appels.length) {
    return `<p class="empty-state">Aucun appel pour l’instant. Appuie sur Clavier pour appeler.</p>`;
  }
  return grouperParJour(appels).map((groupe) => {
    const lignes = groupe.appels.map((appel) => {
      const sens = SENS[appel.sens] || SENS.sortant;
      const nom = String(appel.nom || appel.numero || "");
      const confiance = Boolean(appel.confiance);
      const organisme = !confiance && appel.organisme && appel.organisme !== nom ? appel.organisme : "";
      const etiquette = confiance ? htmlEtiquetteConfiance() : (organisme ? `<span class="tel-organisme">${echapper(organisme)}</span>` : "");
      const numerique = /^[\d\s+*#()-]+$/.test(nom);
      const nomAppel = numerique ? "" : nom;
      // Le numéro, sous le nom, quand le nom n’est pas déjà le numéro.
      const numeroSousNom = !numerique && appel.numero ? `<${mobile ? "span" : "p"} class="tel-detail tel-numero-ligne">${echapper(formaterNumeroNA(appel.numero))}</${mobile ? "span" : "p"}>` : "";
      const nomAffiche = numerique ? formaterNumeroNA(nom) : nom;
      const quand = `<span class="tel-sens">${iconeTelephone(sens.icone, "tel-sens-icone")}<span>${sens.libelle}</span></span>${appel.heure ? `<span class="tel-bloc">${echapper(formaterHeure(appel.heure))}</span>` : ""}${appel.duree ? `<span class="tel-bloc">${echapper(appel.duree)}</span>` : ""}`;
      if (mobile) {
        return `<md-list-item class="tel-item tel-recent${sens.classe}">
          <span slot="start">${avatar(nomAppel)}</span>
          <div slot="headline" class="tel-nom">${echapper(nomAffiche)}</div>
          <div slot="supporting-text">${numeroSousNom}<span class="tel-quand">${quand}</span>${etiquette}</div>
          <md-filled-tonal-icon-button slot="end" class="tel-appeler-rond" data-composer-numero="${echapper(appel.numero)}" data-appel-nom="${echapper(nomAppel)}" aria-label="Rappeler ${echapper(nomAffiche)}">${iconeTelephone("appeler")}</md-filled-tonal-icon-button>
        </md-list-item>`;
      }
      return `<li class="tel-ligne tel-recent${sens.classe}">
        ${avatar(nomAppel)}
        <div class="tel-texte">
          <p class="tel-nom">${echapper(nomAffiche)}</p>
          ${numeroSousNom}
          <p class="tel-detail tel-quand">${quand}</p>
          ${etiquette ? `<p class="tel-detail">${etiquette}</p>` : ""}
        </div>
        <button type="button" class="tel-rond" data-composer-numero="${echapper(appel.numero)}" data-appel-nom="${echapper(nomAppel)}" aria-label="Rappeler ${echapper(nomAffiche)}">${iconeTelephone("appeler")}</button>
      </li>`;
    }).join("");
    const titre = echapper(libelleJour(groupe.date));
    return mobile
      ? `<section class="tel-jour" aria-label="${titre}"><h3 class="tel-jour-titre">${titre}</h3><md-list class="tel-md-liste">${lignes}</md-list></section>`
      : `<section class="tel-jour" aria-label="${titre}"><h3 class="tel-jour-titre">${titre}</h3><ul class="tel-liste">${lignes}</ul></section>`;
  }).join("");
}

/* ---------- Contacts ---------- */

function partiesNomContact(nom) {
  const texte = String(nom || "").trim();
  if (!texte) return { prenom: "", nomFamille: "" };
  const espace = texte.indexOf(" ");
  if (espace === -1) return { prenom: texte, nomFamille: "" };
  return { prenom: texte.slice(0, espace), nomFamille: texte.slice(espace + 1) };
}

function htmlCreerContact({ mobile = false } = {}) {
  if (mobile) {
    return `<md-list-item type="link" class="tel-item tel-creer" href="${hrefContact("nouveau")}">
      <span slot="start" class="tel-avatar tel-avatar-creer" aria-hidden="true">${iconeTelephone("ajouter-contact")}</span>
      <div slot="headline" class="tel-nom">Créer un contact</div>
    </md-list-item>`;
  }
  return `<li class="tel-ligne tel-creer"><a class="tel-creer-lien" href="${hrefContact("nouveau")}"><span class="tel-avatar tel-avatar-creer" aria-hidden="true">${iconeTelephone("ajouter-contact")}</span><span class="tel-nom">Créer un contact</span></a></li>`;
}

export function htmlContacts(contacts, { mobile = false, actif = "" } = {}) {
  const tries = [...(contacts || [])].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr-CA"));
  const lignesMobile = tries.map((contact) => `<md-list-item type="button" class="tel-item tel-contact${contact.confiance ? " tel-contact-confiance" : ""}" data-ouvrir-contact="${echapper(contact.id)}" aria-label="${echapper(contact.nom)}">
      <span slot="start">${avatar(contact.nom)}</span>
      <div slot="headline" class="tel-nom">${echapper(contact.nom)}</div>
      <div slot="supporting-text">${contact.confiance ? htmlEtiquetteConfiance() : (contact.lien && contact.lien !== contact.nom ? `<span class="tel-organisme">${echapper(contact.lien)}</span>` : "")}${contact.numero ? `<span class="tel-numero-ligne">${echapper(formaterNumeroNA(contact.numero))}</span>` : (contact.courriel ? `<span class="tel-numero-ligne">${echapper(contact.courriel)}</span>` : "")}</div>
      <div slot="end" class="tel-boutons">
        <md-icon-button class="tel-texto-rond" data-texto-contact="${echapper(contact.id)}" aria-label="Écrire un texto à ${echapper(contact.nom)}">${iconeTelephone("texto")}</md-icon-button>
        <md-filled-tonal-icon-button class="tel-appeler-rond" data-appel="${echapper(contact.id)}" aria-label="Appeler ${echapper(contact.nom)}">${iconeTelephone("appeler")}</md-filled-tonal-icon-button>
      </div>
    </md-list-item>`).join("");
  const lignes = mobile ? lignesMobile : tries.map((contact) => `<li class="tel-ligne tel-contact${contact.confiance ? " tel-contact-confiance" : ""}${contact.id === actif ? " tel-contact-actif" : ""}">
      <a class="tel-contact-lien" href="${hrefContact(contact.id)}"${contact.id === actif ? ` aria-current="true"` : ""}>
        ${avatar(contact.nom)}
        <div class="tel-texte">
          <p class="tel-nom">${echapper(contact.nom)}</p>
          ${contact.confiance ? `<p class="tel-detail">${htmlEtiquetteConfiance()}</p>` : (contact.lien && contact.lien !== contact.nom ? `<p class="tel-detail tel-organisme">${echapper(contact.lien)}</p>` : "")}
          ${contact.numero ? `<p class="tel-detail tel-numero-ligne">${echapper(formaterNumeroNA(contact.numero))}</p>` : (contact.courriel ? `<p class="tel-detail tel-numero-ligne">${echapper(contact.courriel)}</p>` : "")}
        </div>
      </a>
      <div class="tel-boutons">
        <button type="button" class="tel-rond tel-rond-discret" data-texto-contact="${echapper(contact.id)}" aria-label="Écrire un texto à ${echapper(contact.nom)}">${iconeTelephone("texto")}</button>
        <button type="button" class="tel-rond" data-appel="${echapper(contact.id)}" aria-label="Appeler ${echapper(contact.nom)}">${iconeTelephone("appeler")}</button>
      </div>
    </li>`).join("");
  const creer = htmlCreerContact({ mobile });
  const vide = tries.length ? "" : `<p class="empty-state">Ton carnet est vide pour l’instant.</p>`;
  return mobile
    ? `<md-list class="tel-md-liste">${creer}${lignes}</md-list>${vide}`
    : `<ul class="tel-liste">${creer}${lignes}</ul>${vide}`;
}

/** Formulaire d’un contact : un assistant, une question à la fois, actions groupées en bas (Annuler, puis le bouton principal). */
export function htmlFormulaireContact(contact = null, { mobile = false } = {}) {
  const edition = Boolean(contact?.id);
  const parties = partiesNomContact(contact?.nom);
  const retour = edition ? hrefContact(contact.id) : hrefTelephone("contacts");
  const action = edition ? "modifier-contact" : "contact";
  const champ = (id, nom, etiquette, valeur, extra = "") => `<div class="field"><label for="contact-${id}">${etiquette}</label><input id="contact-${id}" name="${nom}" maxlength="${nom === "courriel" ? 120 : nom === "numero" ? 20 : 80}" value="${echapper(valeur)}"${extra} ${SANS_GESTIONNAIRE}></div>`;
  const questions = htmlQuestions("contact", [
    { id: "nomContact", question: "Comment s’appelle cette personne ?", mode: "unique", options: [],
      corps: `${champ("prenom", "prenom", "Prénom", parties.prenom)}${champ("nom", "nomFamille", "Nom", parties.nomFamille)}` },
    { id: "joindre", question: "Comment la joindre ?", mode: "unique", options: [],
      corps: `${champ("numero", "numero", "Téléphone", contact?.numero || "", ' inputmode="tel"')}${champ("courriel", "courriel", "Courriel", contact?.courriel || "", ' inputmode="email"')}` },
    { id: "etiquette", question: "Qui est cette personne pour toi ?", mode: "unique", options: ETIQUETTES_CONTACT, valeur: contact?.etiquette || "",
      autre: { nom: "organisme", etiquette: "Quel organisme ?", valeur: contact?.organisme || "", max: 60, valeurs: ETIQUETTES_AVEC_ORGANISME } },
    { id: "confiance", question: "Est-ce une personne de confiance ?", mode: "unique", valeur: contact?.confiance ? "oui" : "non",
      options: [["oui", "Oui"], ["non", "Non"]] },
  ]);
  return `<form class="tel-contact-form${mobile ? " tel-contact-form-materiel" : ""}" data-assistant data-action="${action}" novalidate ${SANS_GESTIONNAIRE}>
    ${edition ? `<input type="hidden" name="id" value="${echapper(contact.id)}">` : ""}
    <h2 class="titre-deja-en-tete">${edition ? "Modifier le contact" : "Créer un contact"}</h2>
    <div class="tel-form-champs">${questions}<span class="field-error" id="erreur-contact" hidden></span></div>
    ${htmlPiedAssistant({ retour })}
  </form>`;
}

/** Fiche d’un contact, carte compacte centrée : avatar, nom et étiquette en haut, numéro, deux actions
 *  libellées « Appeler » (principale) et « Texto ». « Modifier » discret ; « Supprimer » dans le menu « … », avec confirmation. */
export function htmlFicheContact(contact, { mobile = false, confirmerSuppression = false } = {}) {
  if (!contact) {
    return `<div class="tel-fiche"><p class="empty-state">Contact introuvable.</p><a class="btn" href="${hrefTelephone("contacts")}">Contacts</a></div>`;
  }
  const id = echapper(contact.id);
  const menu = mobile
    ? `<div class="tel-fiche-menu cm-menu-ancre">
        <md-icon-button id="contact-menu-bouton" data-ouvrir-menu="contact-menu" aria-label="Plus d’actions">${iconeTelephone("menu")}</md-icon-button>
        <md-menu id="contact-menu" class="cm-menu" anchor="contact-menu-bouton" positioning="popover" menu-corner="start-end" anchor-corner="end-end">
          <md-menu-item data-demander-supprimer-contact="${id}"><div slot="headline">Supprimer</div></md-menu-item>
        </md-menu>
      </div>`
    : `<details class="tel-fiche-menu">
        <summary class="btn btn-icone" aria-label="Plus d’actions" title="Plus d’actions">${iconeTelephone("menu")}</summary>
        <div class="tel-fiche-menu-liste"><button type="button" class="reglage" data-demander-supprimer-contact="${id}">Supprimer</button></div>
      </details>`;
  const confirmation = confirmerSuppression
    ? `<div class="tel-confirm" role="group" aria-labelledby="supprimer-contact-titre">
        <p id="supprimer-contact-titre"><strong>Supprimer ${echapper(contact.nom)}&nbsp;?</strong></p>
        <div class="actions"><button type="button" class="btn" data-annuler-supprimer-contact>Annuler</button><button type="button" class="btn btn-retrait" data-retirer-contact="${id}">Supprimer</button></div>
      </div>`
    : "";
  const appeler = contact.numero
    ? `<button type="button" class="btn primary btn-avec-icone tel-fiche-action" data-appel="${id}">${iconeTelephone("appeler")}<span>Appeler</span></button>`
    : "";
  const texto = `<button type="button" class="btn btn-avec-icone tel-fiche-action" data-texto-contact="${id}">${iconeTelephone("texto")}<span>Texto</span></button>`;
  const lien = contact.confiance ? htmlEtiquetteConfiance() : (contact.lien && contact.lien !== contact.nom ? echapper(contact.lien) : "");
  return `<div class="tel-fiche tel-fiche-carte${mobile ? " tel-fiche-materiel" : ""}">
    <p class="fil tel-fiche-retour"><a href="${hrefTelephone("contacts")}">Contacts</a></p>
    <article class="tel-fiche-bloc" aria-labelledby="contact-fiche-nom">
      <div class="tel-fiche-haut">
        ${menu}
        ${avatar(contact.nom)}
        <h2 class="tel-fiche-nom" id="contact-fiche-nom">${echapper(contact.nom)}</h2>
        ${lien ? `<p class="tel-detail tel-fiche-etiquette">${lien}</p>` : ""}
      </div>
      ${contact.numero ? `<p class="tel-fiche-numero tel-numero-ligne">${echapper(formaterNumeroNA(contact.numero))}</p>` : ""}
      ${contact.courriel ? `<p class="tel-detail">${echapper(contact.courriel)}</p>` : ""}
      <div class="tel-fiche-boutons">${appeler}${texto}</div>
      <a class="tel-fiche-modifier" href="${hrefContact(contact.id, true)}">Modifier</a>
      ${confirmation}
    </article>
  </div>`;
}

/* ---------- Boîte vocale ---------- */

function trierVocaux(vocaux) {
  return [...(vocaux || [])].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

export function htmlMessagerieVocale(vocaux, { formaterMoment = (date, heure) => `${date} ${heure}`, mobile = false, vocalOuvert = "" } = {}) {
  const liste = trierVocaux(vocaux);
  const cible = vocalOuvert && liste.some((vocal) => vocal.id === vocalOuvert) ? vocalOuvert : "";
  const lignes = liste.map((vocal, index) => {
    const nouveau = vocal.lu === false;
    const secondes = dureeEnSecondes(vocal.duree);
    const inconnu = vocal.de === "Numéro inconnu";
    const nom = inconnu && vocal.numero ? formaterNumeroNA(vocal.numero) : vocal.de;
    const ouvert = cible ? vocal.id === cible : index === 0;
    const classeCible = cible && vocal.id === cible ? " tel-vocal-cible" : "";
    if (mobile) return ligneVocaleMobile(vocal, { nom, inconnu, nouveau, secondes, moment: formaterMoment(vocal.date, vocal.heure), ouvert, classeCible });
    const appeler = vocal.numero
      ? `<button type="button" class="btn btn-avec-icone" data-composer-numero="${echapper(vocal.numero)}" data-appel-nom="${echapper(inconnu ? "" : vocal.de)}" aria-label="Rappeler ${echapper(nom)}">${iconeTelephone("appeler")}<span>Rappeler</span></button>`
      : "";
    return `<li class="tel-vocal${nouveau ? " tel-vocal-nouveau" : ""}${classeCible}" data-vocal="${echapper(vocal.id)}">
      <div class="tel-ligne">
        ${avatar(inconnu ? "" : vocal.de)}
        <div class="tel-texte">
          <p class="tel-nom">${echapper(nom)}${nouveau ? ` <span class="pastille-nouveau">Nouveau</span>` : ""}</p>
          ${vocal.numero && !inconnu ? `<p class="tel-detail tel-numero-ligne">${echapper(formaterNumeroNA(vocal.numero))}</p>` : ""}
          <p class="tel-detail">${echapper(formaterMoment(vocal.date, vocal.heure))}</p>
        </div>
        <button type="button" class="tel-rond tel-lecture" data-lire-vocal="${echapper(vocal.id)}" data-duree="${secondes}" aria-pressed="false" aria-label="Écouter le message de ${echapper(nom)}, ${echapper(vocal.duree)}">${iconeTelephone("lecture", "tel-icone-lecture")}${iconeTelephone("pause", "tel-icone-pause")}</button>
      </div>
      <div class="tel-lecteur">
        <progress class="tel-progression" max="${secondes || 1}" value="0" aria-label="Avancement du message"></progress>
        <p class="tel-temps" aria-hidden="true"><span data-vocal-temps>0:00</span><span>${echapper(formaterMinuteur(secondes))}</span></p>
      </div>
      <div class="vocal-transcription">
        <p class="etiquette">Transcription automatique</p>
        <p class="texte-libre" aria-hidden="true">${htmlTranscription(vocal.texte)}</p>
        <p class="sr-only">${echapper(texteTranscription(vocal.texte))}</p>
      </div>
      <div class="actions">${appeler}<button type="button" class="btn btn-avec-icone" data-supprimer-vocal="${echapper(vocal.id)}" aria-label="Supprimer le message de ${echapper(nom)}">${iconeTelephone("corbeille")}<span>Supprimer</span></button></div>
    </li>`;
  }).join("");
  const corps = lignes
    ? (mobile ? `<div class="tel-vocaux tel-vocaux-md">${lignes}</div>` : `<ul class="tel-vocaux">${lignes}</ul>`)
    : `<p class="empty-state">Pas de message vocal pour l’instant.</p>`;
  return corps;
}

/** Une ligne de la boîte vocale, petit écran : la ligne se déplie sur le lecteur et la transcription. */
function ligneVocaleMobile(vocal, { nom, inconnu, nouveau, secondes, moment, ouvert, classeCible = "" }) {
  const id = echapper(vocal.id);
  const appeler = vocal.numero
    ? `<md-filled-tonal-icon-button class="tel-appeler-rond" data-composer-numero="${echapper(vocal.numero)}" data-appel-nom="${echapper(inconnu ? "" : vocal.de)}" aria-label="Rappeler ${echapper(nom)}">${iconeTelephone("appeler")}</md-filled-tonal-icon-button>`
    : "";
  return `<div class="tel-vocal${nouveau ? " tel-vocal-nouveau" : ""}${classeCible}" data-vocal="${id}">
    <div class="tel-vocal-ligne">
      <md-list class="tel-md-liste"><md-list-item type="button" class="tel-item tel-vocal-entete" data-deplier-vocal="${id}" data-ouvert="${ouvert ? "true" : "false"}" aria-expanded="${ouvert ? "true" : "false"}" aria-controls="vocal-corps-${id}">
        <span slot="start">${avatar(inconnu ? "" : vocal.de)}</span>
        ${nouveau ? `<span slot="overline" class="tel-nouveau">Nouveau</span>` : ""}
        <div slot="headline" class="tel-nom">${echapper(nom)}</div>
        <div slot="supporting-text"><span class="tel-organisme">${echapper(moment)}</span></div>
      </md-list-item></md-list>
      ${appeler}
    </div>
    <div class="tel-vocal-corps" id="vocal-corps-${id}"${ouvert ? "" : " hidden"}>
      <div class="tel-lecteur-ligne">
        <md-filled-icon-button class="tel-lecture" toggle data-lire-vocal="${id}" data-duree="${secondes}" aria-pressed="false" aria-label="Écouter le message de ${echapper(nom)}, ${echapper(vocal.duree)}">${iconeTelephone("lecture", "tel-icone-lecture")}${iconeTelephone("pause", "tel-icone-pause")}</md-filled-icon-button>
        <div class="tel-lecteur">
          <md-linear-progress class="tel-progression" max="${secondes || 1}" value="0" aria-label="Avancement du message"></md-linear-progress>
          <p class="tel-temps" aria-hidden="true"><span data-vocal-temps>0:00</span><span>${echapper(formaterMinuteur(secondes))}</span></p>
        </div>
        <md-icon-button class="tel-supprimer-rond" data-supprimer-vocal="${id}" aria-label="Supprimer le message de ${echapper(nom)}">${iconeTelephone("corbeille")}</md-icon-button>
      </div>
      <div class="vocal-transcription">
        <p class="etiquette">Transcription automatique</p>
        <p class="texte-libre" aria-hidden="true">${htmlTranscription(vocal.texte)}</p>
        <p class="sr-only">${echapper(texteTranscription(vocal.texte))}</p>
      </div>
    </div>
  </div>`;
}

/* ---------- Clavier ---------- */

export function htmlClavierTelephone({ numero = "", suspendu = false, mobile = false, suggeres = [] } = {}) {
  const bloque = suspendu ? " disabled" : "";
  const touches = TOUCHES_CLAVIER.map(({ touche, lettres }) => {
    if (touche === "1") {
      return `<button type="button" class="tel-touche" data-touche="1" ${bloque}><span class="sr-only">1, boîte vocale</span><span class="tel-touche-chiffre" aria-hidden="true">1</span><svg class="tel-touche-lettres" viewBox="0 0 24 12" aria-hidden="true"><circle cx="6" cy="6" r="4"/><circle cx="18" cy="6" r="4"/><path d="M6 10h12"/></svg></button>`;
    }
    const libelle = lettres ? `${touche}, ${lettres.split("").join(" ")}` : touche === "*" ? "Étoile" : touche === "#" ? "Dièse" : mobile && touche === "0" ? "0, plus, appui long pour le plus" : touche;
    const plus = mobile && touche === "0" ? `<span class="tel-touche-plus" aria-hidden="true">+</span>` : "";
    const lettresHtml = lettres ? `<span class="tel-touche-lettres" aria-hidden="true">${lettres}</span>` : plus;
    return `<button type="button" class="tel-touche" data-touche="${echapper(touche)}"${bloque}><span class="sr-only">${echapper(libelle)}</span><span class="tel-touche-chiffre" aria-hidden="true">${echapper(touche)}</span>${lettresHtml}</button>`;
  }).join("");
  if (mobile) {
    // Petit écran : suggestions en haut, pavé en pilules dans un panneau ancré en bas, bouton « Appeler » allongé.
    const vide = !nettoyerNumero(numero);
    const pave = touches.replaceAll("</button>", `<md-ripple></md-ripple></button>`);
    const effacerBloque = suspendu || vide ? " disabled" : "";
    return `<section class="composeur tel-clavier tel-clavier-materiel" id="composeur" aria-labelledby="clavier-titre">
    <h2 class="sr-only" id="clavier-titre">Clavier</h2>
    ${htmlSuggeres(suggeres, { suspendu })}
    <div class="tel-pave">
      <div class="tel-affichage">
        <label class="sr-only" for="numero-compose">Numéro à appeler</label>
        <input id="numero-compose" class="tel-champ" inputmode="none" autocapitalize="off" spellcheck="false" maxlength="24" value="${echapper(formaterNumeroNA(numero))}"${bloque} ${SANS_GESTIONNAIRE}>
        <md-icon-button class="tel-effacer${vide ? " tel-effacer-vide" : ""}" data-effacer-touche aria-label="Effacer le dernier chiffre"${vide ? ' aria-hidden="true"' : ""}${effacerBloque}>${iconeTelephone("effacer")}</md-icon-button>
      </div>
      <p class="sr-only" id="numero-annonce" role="status"></p>
      <div class="tel-touches" role="group" aria-label="Clavier téléphonique">${pave}</div>
      <div class="tel-appel-zone"><md-filled-button class="tel-appel-pilule" data-appeler-numero${bloque}>${iconeTelephone("appeler", "").replace("<svg", '<svg slot="icon"')}<span>Appeler</span></md-filled-button></div>
    </div>
  </section>`;
  }
  return `<section class="composeur tel-clavier" id="composeur" aria-labelledby="clavier-titre">
    <h2 class="sr-only" id="clavier-titre">Clavier</h2>
    <div class="tel-affichage">
      <a class="tel-rond tel-rond-discret tel-masquer" href="${ROUTE_TELEPHONE}" aria-label="Masquer le clavier">${iconeTelephone("masquer")}</a>
      <label class="sr-only" for="numero-compose">Numéro à appeler</label>
      <input id="numero-compose" class="tel-champ" inputmode="none" autocapitalize="off" spellcheck="false" maxlength="24" placeholder="Entrez un numéro" value="${echapper(formaterNumeroNA(numero))}"${bloque} ${SANS_GESTIONNAIRE}>
      <button type="button" class="tel-rond tel-rond-discret tel-effacer" data-effacer-touche aria-label="Effacer le dernier chiffre"${bloque}>${iconeTelephone("effacer")}</button>
    </div>
    <p class="sr-only" id="numero-annonce" role="status"></p>
    <div class="tel-touches" role="group" aria-label="Clavier téléphonique">${touches}</div>
    <button type="button" class="tel-appeler" data-appeler-numero${bloque}>${iconeTelephone("appeler")}<span>Appeler</span></button>
  </section>`;
}

/* ---------- Mon numéro ---------- */

export function htmlMonNumero({ numero = "", suspendu = false, recuperation = "" } = {}) {
  const suspension = suspendu
    ? `<p class="notice">La ligne est suspendue sur l’appareil perdu. Le numéro ${echapper(formaterNumeroNA(numero))} reste le vôtre.</p>`
    : "";
  return `<div class="tel-mon-numero">
    <a class="btn btn-avec-icone tel-retour" href="${ROUTE_TELEPHONE}">${iconeTelephone("precedent")}<span>Retour au téléphone</span></a>
    <section class="panel numero-carte" aria-label="Mon numéro">
      <h2 class="etiquette" id="mon-numero-titre">Mon numéro</h2>
      <p class="fait-valeur" aria-label="Mon numéro, ${echapper(formaterNumeroNA(numero))}">${echapper(formaterNumeroNA(numero))}</p>
      <div class="actions"><button type="button" class="btn" data-tester-audio>Tester l’audio</button></div>
    </section>
    ${suspension}
    ${recuperation}
  </div>`;
}

/* ---------- Retrouver mon accès ---------- */

/** Deux choix, sans liste de noms : un·e intervenant·e, ou la personne de confiance. */
export function htmlChoixRecuperation({ confiance = "" } = {}) {
  return `<div class="actions actions-recuperation"><button type="button" class="btn primary" data-recuperation="intervenant">Avec un·e intervenant·e</button><button type="button" class="btn" data-recuperation="confiance">Avec ma personne de confiance</button></div>`;
}

/* ---------- Page ---------- */

export function ongletsTelephone({ nonLus = 0 } = {}) {
  return [
    { id: "recents", texte: "Récents", href: hrefTelephone("recents"), icone: iconeTelephone("recents") },
    { id: "contacts", texte: "Contacts", href: hrefTelephone("contacts"), icone: iconeTelephone("contacts") },
    { id: "messagerie", texte: "Boîte vocale", href: hrefTelephone("messagerie"), icone: iconeTelephone("messagerie"), compteur: nonLus, compteurLibelle: nonLus > 1 ? "messages non lus" : "message non lu" },
  ];
}

/** Onglets primaires Material (texte et icône, indicateur souligné, pleine largeur). */
function ongletsMateriel({ nonLus = 0, actif = "recents" } = {}) {
  const onglets = ongletsTelephone({ nonLus }).map((onglet) => {
    const pastille = onglet.compteur > 0
      ? `<span class="tel-pastille">${onglet.compteur}<span class="sr-only"> ${echapper(onglet.compteurLibelle)}</span></span>`
      : "";
    return `<md-primary-tab id="onglet-panneau-telephone-${onglet.id}" class="tel-onglet" data-href="${echapper(onglet.href)}" aria-controls="panneau-telephone"${onglet.id === actif ? " active" : ""}>
      <span slot="icon" class="tel-onglet-icone">${onglet.icone}${pastille}</span>${echapper(onglet.texte)}
    </md-primary-tab>`;
  }).join("");
  return `<md-tabs class="tel-onglets" aria-label="Téléphone" auto-activate>${onglets}</md-tabs>`;
}

export function htmlPageTelephone({ segment = null, suite = [], numero = "", suspendu = false, nonLus = 0, recents = "", contacts = "", messagerie = "", monNumero = "", clavier = "", fiche = "", formulaire = "", mobile = false } = {}) {
  const etat = etatTelephone(segment, suite);
  // « Mon numéro » : seul sur téléphone ; avec la place, à droite de la liste, comme un contact ouvert.
  if (etat.numero && mobile) return typographierHtml(`<div class="telephone-app" data-ecran="numero">${monNumero}</div>`);
  // Téléphone : la fiche ou le formulaire prend tout l’écran. Avec la place : la liste des contacts
  // reste à gauche, la fiche (ou le formulaire) prend la place du clavier, à droite.
  if (etat.contactMode && mobile) {
    return typographierHtml(`<div class="telephone-app telephone-materiel" data-ecran="${etat.ecran}">${etat.contactMode === "fiche" ? fiche : formulaire}</div>`);
  }
  const cote = etat.numero ? `<div class="tel-cote">${monNumero}</div>`
    : etat.contactMode ? `<div class="tel-cote">${etat.contactMode === "fiche" ? fiche : formulaire}</div>` : clavier;
  const panneaux = { recents, contacts, messagerie };
  const suspension = suspendu
    ? `<p class="notice">La ligne est suspendue sur l’appareil perdu. Le numéro ${echapper(formaterNumeroNA(numero))} reste le vôtre.</p>`
    : "";
  if (mobile) {
    // Petit écran : numéro dans l’en-tête, onglets Material, liste à plat, bouton Clavier étendu qui se réduit.
    // Le bouton est centré : les boutons d’appel sont au bord droit, la lecture au bord gauche.
    return typographierHtml(`<div class="telephone-app telephone-materiel" data-ecran="${etat.onglet}" data-clavier="${etat.clavier ? "ouvert" : "ferme"}">
    ${suspension}
    <div class="telephone-corps">
      <div class="telephone-principal">
        ${ongletsMateriel({ nonLus, actif: etat.onglet })}
        <div id="panneau-telephone" class="tel-panneau" role="tabpanel" aria-labelledby="onglet-panneau-telephone-${etat.onglet}" tabindex="0">${panneaux[etat.onglet]}<div class="tel-fin" aria-hidden="true"></div></div>
      </div>
      ${clavier}
    </div>
    <md-fab class="tel-bouton-clavier" variant="primary" label="Clavier" aria-label="Clavier" data-href="${ROUTE_TELEPHONE}/clavier">${iconeTelephone("clavier").replace("<svg", '<svg slot="icon"')}</md-fab>
  </div>`);
  }
  const onglets = segmenteHtml({ libelle: "Téléphone", onglets: ongletsTelephone({ nonLus }), actif: etat.onglet, panneauId: "panneau-telephone", variante: "canaux" });
  return typographierHtml(`<div class="telephone-app" data-ecran="${etat.numero ? "numero" : etat.contactMode ? etat.ecran : etat.onglet}" data-clavier="${etat.clavier ? "ouvert" : "ferme"}">
    ${suspension}
    <div class="telephone-corps">
      <div class="telephone-principal">
        <div class="tel-chips"><a class="tel-chip-numero" href="${ROUTE_TELEPHONE}/numero"><span class="tel-chip-icone">${iconeTelephone("info")}</span><span class="tel-chip-texte">Mon numéro</span><span class="tel-numero-ligne">${echapper(formaterNumeroNA(numero))}</span></a><button type="button" class="tel-chip-numero tel-chip-audio" data-tester-audio data-etat-audio="inconnu" aria-describedby="tel-audio-aide"><span class="tel-chip-icone">${iconeTelephone("casque")}</span><span class="tel-chip-texte" data-etat-audio-texte>Tester l’audio</span></button><span class="sr-only" id="tel-audio-aide">Vérifie le micro et le casque avant d’appeler.</span></div>
        ${onglets}
        <div id="panneau-telephone" class="segmente-panneau tel-panneau" role="tabpanel" aria-labelledby="onglet-panneau-telephone-${etat.onglet}" tabindex="0">${panneaux[etat.onglet]}</div>
      </div>
      ${cote}
    </div>
    <div class="tel-fab-zone"><a class="tel-fab" href="${ROUTE_TELEPHONE}/clavier">${iconeTelephone("clavier")}<span>Clavier</span></a></div>
  </div>`);
}
