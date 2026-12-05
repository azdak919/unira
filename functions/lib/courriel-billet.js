/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adaptateur par courriel : envoie le signalement (sujet, description, capture et journal
   en pièces jointes) à la boîte FreeScout. FreeScout crée alors le billet tout seul, à
   partir du courriel reçu (IMAP), sans le module payant « API & Webhooks ».
   Chemin gratuit sur le forfait Cloudflare : rattachement send_email (Pages Functions)
   vers une adresse de destination vérifiée dans Email Routing. L’envoi vers n’importe
   quelle adresse exigerait le forfait payant ; ce n’est pas utilisé ici.
   S’active si le rattachement COURRIEL (ou EMAIL) existe, avec FREESCOUT_BOITE_COURRIEL
   (boîte FreeScout, adresse vérifiée) et FREESCOUT_EXPEDITEUR (adresse sur le domaine
   où le routage de courriel est actif). */

import { journalEnTexte } from "../../js/nettoyage-journal.js";
import { sujetBillet, texteBillet } from "./freescout.js";

export const NOM_COURRIEL = "courriel";
const COURRIEL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function liaisonEnvoi(env) {
  for (const nom of ["COURRIEL", "EMAIL"]) {
    const liaison = env?.[nom];
    if (liaison && typeof liaison.send === "function") return liaison;
  }
  return null;
}

// Retourne { liaison, boite, expediteur } ou null si l’adaptateur n’est pas configuré.
export function configCourrielBillet(env) {
  const liaison = liaisonEnvoi(env);
  const boite = String(env?.FREESCOUT_BOITE_COURRIEL ?? "").trim();
  const expediteur = String(env?.FREESCOUT_EXPEDITEUR ?? "").trim();
  if (!liaison || !COURRIEL_OK.test(boite) || !COURRIEL_OK.test(expediteur)) return null;
  return { liaison, boite, expediteur };
}

export function texteBilletBrut({ entree, journal, capture }) {
  const lignes = [
    "Signalement de problème depuis la démo Unira.",
    "",
    `Écran : ${entree.ecran || "—"}`,
    `Type : ${entree.types || "—"}`,
  ];
  if (entree.precision) lignes.push(`Précision : ${entree.precision}`);
  lignes.push(`Capture jointe : ${capture ? "oui (contenus privés brouillés dans le navigateur)" : "non"}`);
  if (entree.description) lignes.push("", entree.description);
  if (journal) lignes.push("", "Journal technique (aucun contenu personnel)", journalEnTexte(journal));
  return lignes.join("\n");
}

function piecesJointes({ capture, journal }) {
  const pieces = [];
  if (capture) {
    pieces.push({
      content: capture.base64,
      filename: capture.type === "image/webp" ? "capture.webp" : "capture.jpg",
      type: capture.type,
      disposition: "attachment",
    });
  }
  if (journal) {
    pieces.push({
      content: journalEnTexte(journal),
      filename: "journal.txt",
      type: "text/plain",
      disposition: "attachment",
    });
  }
  return pieces;
}

// Envoie le billet par courriel. Lève une erreur sans secret si l’envoi échoue.
export async function envoyerParCourriel(env, billet) {
  const config = configCourrielBillet(env);
  if (!config) throw new Error("Envoi par courriel non configuré");
  const pieces = piecesJointes(billet);
  const message = {
    to: config.boite,
    from: { email: config.expediteur, name: "Unira" },
    subject: sujetBillet(billet.entree),
    text: texteBilletBrut(billet),
    html: texteBillet(billet),
  };
  if (pieces.length) message.attachments = pieces;
  const resultat = await config.liaison.send(message);
  const reference = String(resultat?.messageId ?? "").replace(/[^0-9A-Za-z._:@-]/g, "").slice(0, 80);
  return { fournisseur: NOM_COURRIEL, reference };
}
