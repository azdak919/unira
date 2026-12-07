/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Envoi d’un courriel d’avis au propriétaire quand une demande de compte arrive.
   Gratuit : Cloudflare Email Service (API REST, adresses de destination vérifiées du compte,
   offert sur le forfait Workers Free) ou, à défaut, Resend (gratuit, son adresse d’essai n’écrit
   qu’au titulaire du compte). La liaison `send_email` n’existe pas pour Pages Functions : l’API REST la remplace.
   Aucune donnée sensible : nom, type de compte et lien vers /admin. */

import { libelleRole } from "./roles.js";

const MOTIF_COURRIEL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const MAX_DESTINATAIRES = 5;

const reglage = (env, cle) => String(env?.[cle] ?? "").trim();

export function courrielValide(texte) {
  const valeur = String(texte ?? "").trim();
  return valeur.length <= 254 && MOTIF_COURRIEL.test(valeur);
}

/* Destinataires : les comptes administrateurs approuvés dont l’identifiant est un courriel (la
   destination suit donc un changement de courriel), sinon la variable ADMIN_COURRIEL. */
export async function destinatairesAdmin(env, stockage) {
  const adresses = [];
  try {
    for (const compte of await stockage.lister()) {
      if (Number(compte.admin) === 1 && compte.statut === "approuve" && courrielValide(compte.identifiant)) {
        adresses.push(compte.identifiant);
      }
    }
  } catch {
    /* le repli ci-dessous prend le relais */
  }
  if (!adresses.length) {
    for (const brut of reglage(env, "ADMIN_COURRIEL").split(/[\s,;]+/)) {
      if (courrielValide(brut)) adresses.push(brut);
    }
  }
  return [...new Set(adresses.map((adresse) => adresse.toLowerCase()))].slice(0, MAX_DESTINATAIRES);
}

const nettoyer = (texte) => String(texte ?? "").replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
const echapperHtml = (texte) => String(texte).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function messageDemande({ nom, role, lien }) {
  const nomPropre = nettoyer(nom);
  const type = libelleRole(role);
  const sujet = "Unira : nouvelle demande de compte";
  const texte = `Nom : ${nomPropre}\nType de compte : ${type}\n\n${lien}\n`;
  const html = `<p>Nom : ${echapperHtml(nomPropre)}<br>Type de compte : ${echapperHtml(type)}</p><p><a href="${echapperHtml(lien)}">${echapperHtml(lien)}</a></p>`;
  return { sujet, texte, html };
}

/* Retourne le fournisseur configuré, ou null. Les secrets ne sortent jamais de l’environnement. */
export function fournisseurCourriel(env) {
  const jeton = reglage(env, "CF_EMAIL_API_TOKEN");
  const compte = reglage(env, "CF_ACCOUNT_ID");
  const expediteur = reglage(env, "COURRIEL_EXPEDITEUR");
  if (jeton && compte && courrielValide(expediteur)) {
    return { type: "cloudflare", jeton, compte, expediteur };
  }
  const cleResend = reglage(env, "RESEND_API_KEY");
  if (cleResend) {
    // Adresse de réponse (Reply-To) : on peut répondre aux avis, et la réponse arrive à une boîte surveillée.
    const reponse = reglage(env, "COURRIEL_REPONSE");
    return {
      type: "resend",
      jeton: cleResend,
      expediteur: expediteur || "Unira <onboarding@resend.dev>",
      ...(courrielValide(reponse) ? { reponse } : {}),
    };
  }
  return null;
}

export async function envoyerCourriel(env, effectuer, destinataires, message) {
  const fournisseur = fournisseurCourriel(env);
  if (!fournisseur || !destinataires.length) return false;
  const requete = fournisseur.type === "cloudflare"
    ? {
        url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(fournisseur.compte)}/email/sending/send`,
        corps: { to: destinataires, from: fournisseur.expediteur, subject: message.sujet, text: message.texte, html: message.html },
      }
    : {
        url: "https://api.resend.com/emails",
        corps: {
          to: destinataires,
          from: fournisseur.expediteur,
          ...(fournisseur.reponse ? { reply_to: fournisseur.reponse } : {}),
          subject: message.sujet,
          text: message.texte,
          html: message.html,
        },
      };
  try {
    const reponse = await effectuer(requete.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${fournisseur.jeton}`, "Content-Type": "application/json" },
      body: JSON.stringify(requete.corps),
    });
    return Boolean(reponse?.ok);
  } catch {
    return false;
  }
}

const dateLisible = (quand) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(quand));

/* Compte approuvé : la personne apprend qu’elle peut se connecter. */
export function messageApprobation({ lien }) {
  const sujet = "Unira : votre compte est approuvé";
  const texte = `Bonjour,\n\nVotre compte Unira est approuvé. Vous pouvez vous connecter :\n\n${lien}\n\nSi vous n’avez pas demandé de compte, écrivez-nous en répondant à ce courriel.\n`;
  const html = `<p>Bonjour,</p><p>Votre compte Unira est approuvé. Vous pouvez vous connecter.</p><p><a href="${echapperHtml(lien)}">Se connecter à Unira</a></p><p>Si vous n’avez pas demandé de compte, écrivez-nous en répondant à ce courriel.</p>`;
  return { sujet, texte, html };
}

/* Avis de sécurité : un changement sensible a eu lieu sur le compte (jamais de lien, jamais de secret). */
export const AVIS_SECURITE = {
  mot_de_passe: "Le mot de passe de votre compte Unira a été changé.",
  double_facteur: "La double authentification de votre compte Unira a été désactivée.",
  reinitialisation: "L’administration d’Unira a réinitialisé l’accès à votre compte : le mot de passe et la double authentification sont à refaire.",
};

export function messageAvisSecurite({ quoi, quand }) {
  const phrase = AVIS_SECURITE[quoi] || AVIS_SECURITE.mot_de_passe;
  const sujet = "Unira : avis de sécurité sur votre compte";
  const texte = `Bonjour,\n\n${phrase}\nDate : ${dateLisible(quand)}.\n\nSi c’est bien vous, il n’y a rien à faire. Sinon, répondez à ce courriel tout de suite : l’administration fermera l’accès et vous aidera à le reprendre.\n`;
  const html = `<p>Bonjour,</p><p>${echapperHtml(phrase)}<br>Date : ${echapperHtml(dateLisible(quand))}.</p><p>Si c’est bien vous, il n’y a rien à faire. Sinon, répondez à ce courriel tout de suite : l’administration fermera l’accès et vous aidera à le reprendre.</p>`;
  return { sujet, texte, html };
}

/** Envoie l’avis si le compte a un courriel et qu’un service d’envoi est branché. Ne bloque jamais l’action. */
export async function avertirCompte(env, effectuer, compte, quoi, quand = Date.now()) {
  try {
    if (!compte || !courrielValide(compte.identifiant) || !fournisseurCourriel(env)) return false;
    return await envoyerCourriel(env, effectuer || globalThis.fetch, [compte.identifiant], messageAvisSecurite({ quoi, quand }));
  } catch {
    return false;
  }
}

export const SITUATIONS_AIDE = {
  courriel: "Je ne me souviens plus de mon courriel ou de mon identifiant",
  telephone: "Je n’ai plus mon téléphone ni mes codes de secours",
  autre: "Autre problème pour me connecter",
};

/* Demande d’aide pour retrouver l’accès : à l’administration, qui vérifie l’identité avant d’agir. */
export function messageAideAcces({ nom, prenom, nom_famille, moyen, joindre, situation, precision, lien }) {
  const sujet = "Unira : demande d’aide pour se connecter";
  const libelleMoyen = { telephone: "Téléphone", courriel: "Courriel", autre: "Autre" }[moyen] || "";
  const contact = [libelleMoyen, nettoyer(joindre)].filter(Boolean).join(" · ");
  const lignes = [`Prénom : ${nettoyer(prenom || "")}`, `Nom de famille : ${nettoyer(nom_famille || "")}`, `Pour joindre la personne : ${contact}`, `Situation : ${SITUATIONS_AIDE[situation] || SITUATIONS_AIDE.autre}`];
  if (precision) lignes.push(`Précision : ${nettoyer(precision)}`);
  const texte = `${lignes.join("\n")}\n\nVérifiez l’identité avant d’agir (rappel au numéro connu, en personne). Puis, dans l’administration, « Réinitialiser l’accès » sur le bon compte :\n${lien}\n`;
  const html = `<p>${lignes.map(echapperHtml).join("<br>")}</p><p>Vérifiez l’identité avant d’agir (rappel au numéro connu, en personne). Puis, dans l’administration, « Réinitialiser l’accès » sur le bon compte.</p><p><a href="${echapperHtml(lien)}">${echapperHtml(lien)}</a></p>`;
  return { sujet, texte, html };
}

/* Rappel avant la désactivation pour inactivité : un seul geste suffit, se connecter. */
export function messageRappelInactivite({ lien, date }) {
  const sujet = "Unira : votre compte sera désactivé faute d’utilisation";
  const texte = `Bonjour,\n\nVous ne vous êtes pas connecté à Unira depuis longtemps. Sans connexion d’ici le ${date}, votre compte sera désactivé, puis supprimé un an plus tard.\n\nPour le garder, connectez-vous simplement :\n${lien}\n\nSi vous n’en avez plus besoin, il n’y a rien à faire.\n`;
  const html = `<p>Bonjour,</p><p>Vous ne vous êtes pas connecté à Unira depuis longtemps. Sans connexion d’ici le ${echapperHtml(date)}, votre compte sera désactivé, puis supprimé un an plus tard.</p><p>Pour le garder, connectez-vous simplement : <a href="${echapperHtml(lien)}">Se connecter à Unira</a></p><p>Si vous n’en avez plus besoin, il n’y a rien à faire.</p>`;
  return { sujet, texte, html };
}
