/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Chaque message vocal laisse aussi un texto dans le fil de l’appelant :
   transcription et lien vers ce message dans la boîte vocale. */

import { texteTranscription } from "./boite-vocale.js";
import { extrait, typographie } from "./texte.js";
import { formaterNumeroNA, hrefBoiteVocale, memeNumero } from "./telephone.js";

export const GENRE_VOCAL = "vocal";
export const LIBELLE_ECOUTER = "Écouter";

export function idTextoVocal(vocalId) {
  return `texto-${vocalId}`;
}

/** Titre du fil : le nom du contact, ou le numéro s’il est inconnu. */
export function nomFilVocal(vocal) {
  if (!vocal) return "";
  if (vocal.de && vocal.de !== "Numéro inconnu") return vocal.de;
  return vocal.numero ? formaterNumeroNA(vocal.numero) : "Numéro inconnu";
}

export function libelleMessageVocal(duree) {
  const temps = String(duree || "").trim();
  return typographie(temps ? `Message vocal, ${temps}` : "Message vocal");
}

export function hrefTexteVocal(vocalId) {
  return hrefBoiteVocale(vocalId);
}

export function messageDepuisVocal(vocal) {
  return {
    id: idTextoVocal(vocal.id),
    de: "entrant",
    genre: GENRE_VOCAL,
    vocalId: vocal.id,
    texte: String(vocal.texte || ""),
    duree: vocal.duree || "",
    date: vocal.date,
    heure: vocal.heure,
    lu: vocal.lu !== false,
    lien: { href: hrefTexteVocal(vocal.id), libelle: LIBELLE_ECOUTER },
  };
}

export function apercuTexto(message, max = 140) {
  if (message?.genre === GENRE_VOCAL) {
    const corps = texteTranscription(message.texte).replace(/ \(incertain\)/g, "");
    const brut = `${libelleMessageVocal(message.duree).replace(/\u00a0/g, " ")}. ${corps}`.trim();
    return typographie(extrait(brut, max));
  }
  return extrait(message?.texte || "", max);
}

function messageVocalDe(conversations, vocalId) {
  for (const conversation of conversations || []) {
    const message = (conversation.messages || []).find((item) => item.vocalId === vocalId || item.id === idTextoVocal(vocalId));
    if (message) return { conversation, message };
  }
  return null;
}

function memeInterlocuteur(conversation, vocal) {
  if (vocal.numero && conversation.numero && memeNumero(conversation.numero, vocal.numero)) return true;
  const nom = nomFilVocal(vocal);
  return Boolean(nom && conversation.nom === nom);
}

function assurerConversationPourVocal(conversations, vocal) {
  const existante = conversations.find((item) => memeInterlocuteur(item, vocal));
  if (existante) {
    if (vocal.numero && !existante.numero) existante.numero = vocal.numero;
    return existante;
  }
  const conversation = {
    id: `conv-${vocal.id}`,
    nom: nomFilVocal(vocal),
    numero: vocal.numero || "",
    lien: "",
    messages: [],
  };
  conversations.unshift(conversation);
  return conversation;
}

/** Ajoute le texto manquant pour chaque message vocal, sans doublon. */
export function assurerTextosVocaux(personne) {
  if (!personne) return personne;
  if (!Array.isArray(personne.conversations)) personne.conversations = [];
  for (const vocal of personne.vocaux || []) {
    if (!vocal?.id) continue;
    if (messageVocalDe(personne.conversations, vocal.id)) continue;
    const conversation = assurerConversationPourVocal(personne.conversations, vocal);
    if (!Array.isArray(conversation.messages)) conversation.messages = [];
    conversation.messages.push(messageDepuisVocal(vocal));
  }
  return personne;
}
