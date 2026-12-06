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
