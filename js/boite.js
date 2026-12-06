/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courriel, messagerie texte, notes, partage et jeton de pièce d’identité. */

import { qrcode } from "../vendor/qrcode/qrcode.js";
import { ajouterEntree } from "./journal-acces.js";
import {
  ajouterDocument,
  nouvelId,
  reglerPartageDocument,
  trouverPersonne,
} from "./store.js";

export const DUREE_JETON_MS = 5 * 60 * 1000;

export const TIERS = [
  ["proprietaire", "Propriétaire"],
  ["organisme", "Organisme partenaire"],
  ["aide-juridique", "Aide juridique"],
];

export function libelleTiers(id) {
  return TIERS.find(([cle]) => cle === id)?.[1] || "Tiers autorisé";
}

export function urlVisio(id) {
  const propre = String(id || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return `https://visio.unira.ca/rencontre-${propre || "rencontre"}`;
}

export function courrielNonLu(courriel) {
  return courriel?.dossier !== "envoyes" && courriel?.lu !== true && courriel?.corbeille !== true;
}

export function compterCanauxNonLus(personne) {
  const courriel = (personne?.courriels || []).filter(courrielNonLu).length;
  const textos = (personne?.conversations || []).filter((conversation) =>
    (conversation.messages || []).some((message) => message.de === "entrant" && message.lu === false),
  ).length;
  const telephone = (personne?.vocaux || []).filter((vocal) => vocal.lu === false).length;
  return { courriel, textos, telephone };
}

export function marquerVocalLu(personne, vocalId) {
  const vocal = (personne?.vocaux || []).find((item) => item.id === vocalId);
  if (vocal && vocal.lu === false) {
    vocal.lu = true;
    return true;
  }
  return false;
}

export function marquerVocauxLus(personne) {
  let change = false;
  for (const vocal of personne?.vocaux || []) {
    if (vocal.lu === false) {
      vocal.lu = true;
      change = true;
    }
  }
  return change;
}

// Dossiers de la personne : « perso:<id> » dans l’interface, pour ne jamais croiser un dossier fixe.
export const PREFIXE_DOSSIER_PERSO = "perso:";

export function estDossierPerso(dossier) {
  return String(dossier ?? "").startsWith(PREFIXE_DOSSIER_PERSO);
}

export function idDossierPerso(dossier) {
  return estDossierPerso(dossier) ? String(dossier).slice(PREFIXE_DOSSIER_PERSO.length) : "";
}

export function filtrerCourriels(courriels, dossier, recherche) {
  const question = String(recherche || "").trim().toLocaleLowerCase("fr");
  return [...(courriels || [])]
    .filter((courriel) => {
      if (dossier === "corbeille") return courriel.corbeille === true;
      if (courriel.corbeille === true) return false;
      if (estDossierPerso(dossier)) return courriel.classement === idDossierPerso(dossier);
      if (dossier === "nonlus") return courrielNonLu(courriel);
      // Un courriel classé dans un dossier quitte la réception (ou Envoyés).
      if (courriel.classement) return false;
      if (dossier === "envoyes") return courriel.dossier === "envoyes";
      return courriel.dossier !== "envoyes";
    })
    .filter((courriel) => {
      if (!question) return true;
      const tas = [courriel.auteurNom, courriel.objet, courriel.texte, courriel.expediteur, courriel.destinataire]
        .join(" ")
        .toLocaleLowerCase("fr");
      return tas.includes(question);
    })
    .sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

export function filCourriel(courriels, courriel) {
  if (!courriel) return [];
  const fil = courriel.fil || courriel.id;
  return [...(courriels || [])]
    .filter((item) => (item.fil || item.id) === fil)
    .sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
}

export function marquerCourrielLu(personnes, personneId, id) {
  const personne = trouverPersonne(personnes, personneId);
  const courriel = personne?.courriels?.find((item) => item.id === id);
  if (!courriel) return { ok: false, erreur: "introuvable" };
  if (courriel.lu === true) return { ok: true, change: false, courriel };
  courriel.lu = true;
  return { ok: true, change: true, courriel };
}

// Marquer comme non lu : pour y revenir plus tard. Un envoyé reste lu.
export function marquerCourrielNonLu(personnes, personneId, id) {
  const personne = trouverPersonne(personnes, personneId);
  const courriel = personne?.courriels?.find((item) => item.id === id);
  if (!courriel) return { ok: false, erreur: "introuvable" };
  if (courriel.dossier === "envoyes") return { ok: false, erreur: "envoye" };
  courriel.lu = false;
  return { ok: true, courriel };
}

// La corbeille ne détruit rien : le courriel garde sa place et peut être restauré.
export function placerCorbeille(personnes, personneId, id, dedans = true) {
  const personne = trouverPersonne(personnes, personneId);
  const courriel = personne?.courriels?.find((item) => item.id === id);
  if (!courriel) return { ok: false, erreur: "introuvable" };
  if (dedans) courriel.corbeille = true;
  else delete courriel.corbeille;
  return { ok: true, courriel };
}

// Brouillons : gardés à part des courriels, pour ne pas changer les compteurs partagés.
const CHAMPS_BROUILLON = ["destinataire", "objet", "texte", "fil", "enReponseA", "mode", "source"];

export function brouillonVide(champs) {
  return !["destinataire", "objet", "texte"].some((cle) => String(champs?.[cle] ?? "").trim());
}

export function enregistrerBrouillon(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!Array.isArray(personne.brouillons)) personne.brouillons = [];
  const id = String(champs?.id || "").trim();
  const existant = id ? personne.brouillons.find((item) => item.id === id) : null;
  if (brouillonVide(champs)) {
    if (existant) personne.brouillons = personne.brouillons.filter((item) => item.id !== id);
    return { ok: true, vide: true, brouillon: null };
  }
  const valeurs = {};
  for (const cle of CHAMPS_BROUILLON) valeurs[cle] = String(champs?.[cle] ?? "").slice(0, cle === "texte" ? 2000 : 400);
  if (existant && CHAMPS_BROUILLON.every((cle) => existant[cle] === valeurs[cle])) {
    return { ok: true, change: false, brouillon: existant };
  }
  const brouillon = existant || { id: nouvelId("brouillon") };
  Object.assign(brouillon, valeurs, { date: moment.date, heure: moment.heure });
  if (!existant) personne.brouillons.unshift(brouillon);
  return { ok: true, change: true, brouillon };
}

export function supprimerBrouillon(personnes, personneId, id) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne || !Array.isArray(personne.brouillons)) return { ok: false };
  const avant = personne.brouillons.length;
  personne.brouillons = personne.brouillons.filter((item) => item.id !== id);
  return { ok: personne.brouillons.length < avant };
}

export function assurerConversations(personne) {
  if (!personne) return [];
  if (Array.isArray(personne.conversations)) return personne.conversations;
  const messages = [];
  for (const alerte of personne.alertes || []) {
    messages.push({
      id: alerte.id,
      de: "entrant",
      texte: alerte.texte,
      date: alerte.date,
      heure: alerte.heure || "00:00",
    });
  }
  for (const rappel of personne.rappels || []) {
    for (const texto of rappel.textos || []) {
      messages.push({
        id: texto.id,
        de: "entrant",
        texte: texto.texte,
        date: texto.date,
        heure: texto.heure || "00:00",
      });
    }
  }
  messages.sort((a, b) => `${a.date}T${a.heure}`.localeCompare(`${b.date}T${b.heure}`));
  personne.conversations = messages.length
    ? [{ id: "conv-unira", nom: "Unira", messages }]
    : [];
  return personne.conversations;
}

export function dernierMessage(conversation) {
  return [...(conversation?.messages || [])].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`))[0] || null;
}

export function messagesNonLus(conversation) {
  return (conversation?.messages || []).filter((message) => message.de === "entrant" && message.lu === false).length;
}

export function preparerConversation(personnes, personneId, champs) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const conversations = assurerConversations(personne);
  const libelle = String(champs?.libelle ?? "").trim();
  let contactId = String(champs?.contactId ?? "").trim();
  const contacts = personne.contacts || [];
  if (contactId) {
    const contact = contacts.find((item) => item.id === contactId);
    if (!contact) return { ok: false, erreur: "contact" };
    const saisie = libelle.toLocaleLowerCase("fr");
    const nom = contact.nom.toLocaleLowerCase("fr");
    if (libelle && saisie !== nom && libelle !== contact.numero) contactId = "";
  }
  if (!contactId && libelle) {
    const contact = contacts.find((item) => item.nom.toLocaleLowerCase("fr") === libelle.toLocaleLowerCase("fr") || item.numero === libelle);
    if (contact) contactId = contact.id;
  }
  if (contactId) {
    const contact = contacts.find((item) => item.id === contactId);
    let conversation = conversations.find((item) => item.contactId === contactId)
      || conversations.find((item) => item.nom === contact.nom);
    if (conversation) {
      conversation.contactId = contactId;
      if (!conversation.numero) conversation.numero = contact.numero;
      if (!conversation.lien) conversation.lien = contact.lien;
      return { ok: true, personne, conversation, creee: false };
    }
    conversation = {
      id: nouvelId("conv"),
      nom: contact.nom,
      contactId,
      numero: contact.numero,
      lien: contact.lien,
      messages: [],
    };
    conversations.unshift(conversation);
    return { ok: true, personne, conversation, creee: true };
  }
  if (!libelle) return { ok: false, erreur: "destinataire" };
  const cle = libelle.toLocaleLowerCase("fr");
  const existante = conversations.find((item) => item.nom.toLocaleLowerCase("fr") === cle || item.numero === libelle);
  if (existante) return { ok: true, personne, conversation: existante, creee: false };
  const conversation = {
    id: nouvelId("conv"),
    nom: libelle.slice(0, 80),
    numero: /\d/.test(libelle) && libelle.length <= 20 ? libelle : "",
    lien: "",
    messages: [],
  };
  conversations.unshift(conversation);
  return { ok: true, personne, conversation, creee: true };
}

export function envoyerMessageTexte(personnes, personneId, conversationId, texte, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const corps = String(texte ?? "").trim();
  if (!corps) return { ok: false, erreur: "vide" };
  const conversation = assurerConversations(personne).find((item) => item.id === conversationId);
  if (!conversation) return { ok: false, erreur: "conversation" };
  const message = {
    id: nouvelId("texto"),
    de: "sortant",
    texte: corps.slice(0, 1000),
    date: moment.date,
    heure: moment.heure,
    lu: true,
  };
  conversation.messages.push(message);
  return { ok: true, personne, conversation, message };
}

export function marquerConversationLue(personnes, personneId, conversationId) {
  const personne = trouverPersonne(personnes, personneId);
  const conversation = assurerConversations(personne).find((item) => item.id === conversationId);
  if (!conversation) return { ok: false, erreur: "conversation" };
  let change = false;
  for (const message of conversation.messages) {
    if (message.de === "entrant" && message.lu === false) {
      message.lu = true;
      change = true;
    }
  }
  return { ok: true, change, conversation };
}

function assurerNotes(personne) {
  if (!Array.isArray(personne.notes)) personne.notes = [];
  return personne.notes;
}

export function notesPourRole(personne, role) {
  const notes = [...(personne?.notes || [])];
  const visibles = role === "intervenant"
    ? notes.filter((note) => note.auteur === "intervenant" || note.partageEquipe)
    : notes.filter((note) => note.auteur !== "intervenant");
  return visibles.sort((a, b) => Number(Boolean(b.epingle)) - Number(Boolean(a.epingle)) || `${b.modifie || ""}`.localeCompare(`${a.modifie || ""}`));
}

export function notesPrivees(personne) {
  return (personne?.notes || []).filter((note) => note.auteur !== "intervenant" && !note.partageEquipe);
}

export function ajouterNote(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const texte = String(champs.texte ?? "").trim();
  if (!texte) return { ok: false, erreur: "vide" };
  const note = {
    id: nouvelId("note"),
    titre: String(champs.titre ?? "").trim().slice(0, 120) || String(champs.categorie ?? "").split(",")[0].trim().slice(0, 120),
    texte: texte.slice(0, 4000),
    date: moment.date,
    heure: moment.heure,
    modifie: `${moment.date}T${moment.heure}`,
    categorie: String(champs.categorie ?? "").trim().slice(0, 160),
    epingle: false,
    auteur: champs.auteur === "intervenant" ? "intervenant" : "membre",
    partageEquipe: false,
    partageTiers: false,
    tiersType: "",
  };
  assurerNotes(personne).unshift(note);
  return { ok: true, personne, note };
}

function noteModifiable(note, auteur) {
  return note && note.auteur === (auteur === "intervenant" ? "intervenant" : "membre");
}

export function modifierNote(personnes, noteId, champs, moment, auteur) {
  for (const personne of personnes) {
    const note = (personne.notes || []).find((item) => item.id === noteId);
    if (!note) continue;
    if (!noteModifiable(note, auteur)) return { ok: false, erreur: "interdit", personne, note };
    const texte = String(champs.texte ?? note.texte).trim();
    if (!texte) return { ok: false, erreur: "vide", personne, note };
    note.titre = String(champs.titre ?? note.titre).trim().slice(0, 120);
    if (champs.categorie != null) note.categorie = String(champs.categorie).trim().slice(0, 160);
    note.texte = texte.slice(0, 4000);
    note.modifie = `${moment.date}T${moment.heure}`;
    note.date = moment.date;
    note.heure = moment.heure;
    return { ok: true, personne, note };
  }
  return { ok: false, erreur: "introuvable" };
}

export function supprimerNote(personnes, noteId, auteur) {
  for (const personne of personnes) {
    const note = (personne.notes || []).find((item) => item.id === noteId);
    if (!note) continue;
    if (!noteModifiable(note, auteur)) return { ok: false, erreur: "interdit" };
    personne.notes = personne.notes.filter((item) => item.id !== noteId);
    return { ok: true, personne };
  }
  return { ok: false, erreur: "introuvable" };
}

export function epinglerNote(personnes, noteId, epingle, auteur) {
  for (const personne of personnes) {
    const note = (personne.notes || []).find((item) => item.id === noteId);
    if (!note) continue;
    if (!noteModifiable(note, auteur)) return { ok: false, erreur: "interdit" };
    note.epingle = Boolean(epingle);
    return { ok: true, personne, note };
  }
  return { ok: false, erreur: "introuvable" };
}

export function trouverElement(personne, type, id) {
  if (!personne) return null;
  if (type === "note") return (personne.notes || []).find((item) => item.id === id) || null;
  if (type === "document") return (personne.documents || []).find((item) => item.id === id) || null;
  if (type === "rendez-vous") return (personne.rendezvous || []).find((item) => item.id === id) || null;
  return null;
}

export function titreElement(element, type) {
  if (!element) return "Élément";
  if (type === "note") return element.titre || "Note";
  if (type === "rendez-vous") return element.objet || "Rendez-vous";
  return element.nom || "Document";
}

export function estPartageEquipe(personne, element) {
  if (!element) return false;
  if (element.partageEquipe) return true;
  return Boolean(element.partage && personne?.consentements?.partage);
}

function notifierPartage(personne, type, element, moment) {
  if (!personne.notificationsPartage) personne.notificationsPartage = [];
  personne.notificationsPartage.unshift({
    id: nouvelId("notif"),
    elementType: type,
    elementId: element.id,
    titre: titreElement(element, type),
    date: moment.date,
    heure: moment.heure,
    lu: false,
  });
}

export function reglerPartageElement(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const type = champs.type;
  const element = trouverElement(personne, type, champs.id);
  if (!element) return { ok: false, erreur: "introuvable" };
  const actif = Boolean(champs.actif);
  if (champs.cible === "tiers") {
    element.partageTiers = actif;
    element.tiersType = actif
      ? (TIERS.some(([cle]) => cle === champs.tiersType) ? champs.tiersType : (element.tiersType || "organisme"))
      : "";
    return { ok: true, personne, element };
  }
  const etait = estPartageEquipe(personne, element);
  if (type === "document") {
    const resultat = reglerPartageDocument(personnes, element.id, actif);
    if (!resultat.ok) return resultat;
  }
  element.partageEquipe = actif;
  if (actif && !etait) notifierPartage(personne, type, element, moment);
  return { ok: true, personne, element, notifie: Boolean(actif && !etait) };
}

export function demandesEnAttente(personne, type) {
  return (personne?.demandesAcces || []).filter((demande) => demande.statut === "en-attente" && (!type || demande.elementType === type));
}

export function demandeEnAttente(personne, elementId, demandeur) {
  return (personne?.demandesAcces || []).find((demande) => demande.statut === "en-attente" && demande.elementId === elementId && (!demandeur || demande.demandeur === demandeur)) || null;
}

export function demanderAccesElement(personnes, personneId, champs, moment) {
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const element = trouverElement(personne, champs.type, champs.id);
  if (!element) return { ok: false, erreur: "introuvable" };
  const demandeur = champs.demandeur === "tiers" ? "tiers" : "equipe";
  if (demandeur === "equipe" && estPartageEquipe(personne, element)) return { ok: false, erreur: "deja" };
  if (demandeur === "tiers" && element.partageTiers) return { ok: false, erreur: "deja" };
  if (!personne.demandesAcces) personne.demandesAcces = [];
  const attente = demandeEnAttente(personne, element.id, demandeur);
  if (attente) return { ok: false, erreur: "attente", demande: attente };
  const demande = {
    id: nouvelId("demande"),
    elementType: champs.type,
    elementId: element.id,
    demandeur,
    tiersType: demandeur === "tiers" ? (champs.tiersType || "organisme") : "",
    statut: "en-attente",
    date: moment.date,
    heure: moment.heure,
  };
  if (champs.intervenant?.nom) {
    const { id = "", nom, organisme = "", role = "" } = champs.intervenant;
    demande.intervenant = { id, nom, organisme, role };
  }
  personne.demandesAcces.unshift(demande);
  journaliserDemandeElement(personne, demande, "demande", moment, "intervenant");
  return { ok: true, personne, demande };
}

const MODULE_DE_ELEMENT = { note: "notes", "rendez-vous": "agenda", document: "coffre" };

function journaliserDemandeElement(personne, demande, action, moment, par) {
  const qui = demande.intervenant || {};
  ajouterEntree(personne, {
    action,
    par,
    date: moment.date,
    heure: moment.heure || "00:00",
    qui: { id: qui.id || "", nom: qui.nom || "", organisme: qui.organisme || (demande.demandeur === "tiers" ? libelleTiers(demande.tiersType) : ""), role: qui.role || "" },
    module: MODULE_DE_ELEMENT[demande.elementType] || null,
    accesId: demande.id,
  });
}

export function repondreDemandeElement(personnes, demandeId, decision, moment) {
  for (const personne of personnes) {
    const demande = (personne.demandesAcces || []).find((item) => item.id === demandeId);
    if (!demande) continue;
    if (demande.statut !== "en-attente") return { ok: false, erreur: "deja", personne, demande };
    if (decision === "refuser") {
      demande.statut = "refusee";
      journaliserDemandeElement(personne, demande, "refus", moment, "usager");
      return { ok: true, personne, demande };
    }
    if (decision !== "accepter") return { ok: false, erreur: "decision" };
    const partage = reglerPartageElement(personnes, personne.id, {
      type: demande.elementType,
      id: demande.elementId,
      cible: demande.demandeur === "tiers" ? "tiers" : "equipe",
      actif: true,
      tiersType: demande.tiersType,
    }, moment);
    if (!partage.ok) return partage;
    demande.statut = "acceptee";
    journaliserDemandeElement(personne, demande, "acceptation", moment, "usager");
    return { ok: true, personne, demande };
  }
  return { ok: false, erreur: "introuvable" };
}

export function notificationsEquipe(personnes) {
  const liste = [];
  for (const personne of personnes) {
    for (const notification of personne.notificationsPartage || []) {
      if (!notification.lu) liste.push({ ...notification, personneId: personne.id });
    }
  }
  return liste.sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

export function marquerNotificationLue(personnes, notificationId) {
  for (const personne of personnes) {
    const notification = (personne.notificationsPartage || []).find((item) => item.id === notificationId);
    if (!notification) continue;
    notification.lu = true;
    return { ok: true, personne, notification };
  }
  return { ok: false, erreur: "introuvable" };
}

export function rendezVousPartages(personne) {
  return (personne?.rendezvous || []).filter((rdv) => estPartageEquipe(personne, rdv));
}

export function creerJetonIdentite(maintenant = Date.now()) {
  const octets = new Uint8Array(16);
  crypto.getRandomValues(octets);
  const jeton = [...octets].map((valeur) => valeur.toString(16).padStart(2, "0")).join("");
  return { jeton, cree: maintenant, expire: maintenant + DUREE_JETON_MS, utilise: false, detruit: null };
}

export function jetonValide(enregistrement, maintenant = Date.now()) {
  return Boolean(enregistrement && enregistrement.jeton && !enregistrement.utilise && maintenant < enregistrement.expire);
}

export function consommerJeton(enregistrement, maintenant = Date.now()) {
  if (!enregistrement) return { ok: false, erreur: "absent" };
  if (enregistrement.utilise) return { ok: false, erreur: "utilise" };
  if (maintenant >= enregistrement.expire) return { ok: false, erreur: "expire" };
  enregistrement.utilise = true;
  enregistrement.detruit = maintenant;
  enregistrement.jeton = "";
  return { ok: true };
}

export function texteDecompte(enregistrement, maintenant = Date.now()) {
  if (!jetonValide(enregistrement, maintenant)) return "00:00";
  const total = Math.ceil((enregistrement.expire - maintenant) / 1000);
  const minutes = Math.floor(total / 60);
  const secondes = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secondes).padStart(2, "0")}`;
}

export function chargeUtileJeton(jeton) {
  return `unira:identite:${jeton}`;
}

export function svgQr(texte) {
  const qr = qrcode(0, "M");
  qr.addData(String(texte));
  qr.make();
  const nombre = qr.getModuleCount();
  const cellules = [];
  for (let rangee = 0; rangee < nombre; rangee += 1) {
    for (let colonne = 0; colonne < nombre; colonne += 1) {
      if (qr.isDark(rangee, colonne)) cellules.push(`<rect x="${colonne}" y="${rangee}" width="1" height="1"/>`);
    }
  }
  return `<svg class="qr-code" viewBox="0 0 ${nombre} ${nombre}" role="img" aria-label="Code QR du jeton d’identité"><rect width="${nombre}" height="${nombre}" fill="#ffffff"/>${cellules.join("")}</svg>`;
}

export function ajouterPieceIdentite(personnes, personneId, champs, moment) {
  const resultat = ajouterDocument(personnes, personneId, {
    type: "permis",
    fichier: "piece-identite.jpg",
    partage: false,
    image: champs.recto || "",
  }, moment);
  if (!resultat.ok) return resultat;
  resultat.document.nom = "Pièce d’identité";
  resultat.document.verso = typeof champs.verso === "string" ? champs.verso : "";
  resultat.document.origine = "capture-qr";
  resultat.document.apercu = "Recto et verso. Jeton détruit après le transfert.";
  resultat.document.texte = "Transfert chiffré. Métadonnées retirées.";
  resultat.document.partageEquipe = false;
  resultat.document.partageTiers = false;
  resultat.document.tiersType = "";
  return resultat;
}
