/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adaptateur FreeScout (https://freescout.net, AGPL-3.0) : crée une conversation par signalement,
   avec la capture et le journal en pièces jointes.
   S’active seulement si les trois secrets existent : FREESCOUT_URL, FREESCOUT_API_KEY et
   FREESCOUT_MAILBOX_ID. Facultatif : FREESCOUT_CUSTOMER_EMAIL (adresse du « client » qui porte
   les signalements). L’API REST demande le module « API & Webhooks » de FreeScout.
   Documentation : https://api-docs.freescout.net/ — POST /api/conversations. */

import { journalEnTexte } from "../../js/nettoyage-journal.js";

export const NOM_FREESCOUT = "freescout";
const DELAI_MS = 8000;
const COURRIEL_CLIENT_DEFAUT = "signalements@unira.invalid";

function echapperHtml(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function versBase64(texte) {
  const octets = new TextEncoder().encode(texte);
  let binaire = "";
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

// Retourne { url, cle, boite, courrielClient } ou null si l’adaptateur n’est pas configuré.
export function configFreeScout(env) {
  const brut = String(env?.FREESCOUT_URL ?? "").trim();
  const cle = String(env?.FREESCOUT_API_KEY ?? "").trim();
  const boite = Number(String(env?.FREESCOUT_MAILBOX_ID ?? "").trim());
  if (!brut || !cle || !Number.isInteger(boite) || boite <= 0) return null;
  let url;
  try {
    url = new URL(brut);
  } catch {
    return null;
  }
  // La clé d’API ne voyage jamais en clair : https obligatoire (sauf boucle locale, pour les essais).
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
  const courriel = String(env?.FREESCOUT_CUSTOMER_EMAIL ?? "").trim();
  return {
    url: `${url.origin}${url.pathname.replace(/\/+$/, "")}`,
    cle,
    boite,
    courrielClient: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(courriel) ? courriel : COURRIEL_CLIENT_DEFAUT,
  };
}

export function sujetBillet(entree) {
  const resume = entree.types || entree.precision || "Problème";
  return `[Unira] ${resume} — ${entree.ecran || "écran inconnu"}`.slice(0, 200);
}

export function texteBillet({ entree, journal, capture }) {
  const lignes = [
    `<p><strong>Signalement de problème</strong> depuis la démo Unira.</p>`,
    `<ul>`,
    `<li>Écran : ${echapperHtml(entree.ecran || "—")}</li>`,
    `<li>Type : ${echapperHtml(entree.types || "—")}</li>`,
    entree.precision ? `<li>Précision : ${echapperHtml(entree.precision)}</li>` : "",
    `<li>Capture jointe : ${capture ? "oui (contenus privés brouillés dans le navigateur)" : "non"}</li>`,
    `</ul>`,
    entree.description ? `<p>${echapperHtml(entree.description).replace(/\n/g, "<br>")}</p>` : "",
  ];
  if (journal) lignes.push(`<p><strong>Journal technique</strong> (aucun contenu personnel)</p><pre>${echapperHtml(journalEnTexte(journal))}</pre>`);
  return lignes.filter(Boolean).join("\n");
}

export function corpsConversation(config, billet) {
  const { entree, capture, journal } = billet;
  const pieces = [];
  if (capture) {
    pieces.push({
      fileName: capture.type === "image/webp" ? "capture.webp" : "capture.jpg",
      mimeType: capture.type,
      data: capture.base64,
    });
  }
  if (journal) {
    pieces.push({ fileName: "journal.txt", mimeType: "text/plain", data: versBase64(journalEnTexte(journal)) });
    pieces.push({ fileName: "journal.json", mimeType: "application/json", data: versBase64(JSON.stringify(journal, null, 2)) });
  }
  const client = { email: config.courrielClient, firstName: "Unira", lastName: "Signalement" };
  const fil = { type: "customer", text: texteBillet(billet), customer: { email: config.courrielClient } };
  if (pieces.length) fil.attachments = pieces;
  return {
    type: "email",
    mailboxId: config.boite,
    subject: sujetBillet(entree),
    customer: client,
    threads: [fil],
    imported: false,
    status: "active",
    createdAt: new Date(entree.cree_le).toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
}

// Envoie le billet. Lève une erreur sans secret si FreeScout refuse ou ne répond pas.
export async function envoyerVersFreeScout(env, billet, { fetchImpl = fetch } = {}) {
  const config = configFreeScout(env);
  if (!config) throw new Error("FreeScout non configuré");
  const controle = new AbortController();
  const minuterie = setTimeout(() => controle.abort(), DELAI_MS);
  let reponse;
  try {
    reponse = await fetchImpl(`${config.url}/api/conversations`, {
      method: "POST",
      headers: {
        "X-FreeScout-API-Key": config.cle,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(corpsConversation(config, billet)),
      signal: controle.signal,
      redirect: "error",
    });
  } finally {
    clearTimeout(minuterie);
  }
  if (!reponse || reponse.status !== 201) {
    throw new Error(`FreeScout a répondu ${reponse?.status ?? "rien"}`);
  }
  const reference = String(reponse.headers?.get?.("Resource-ID") ?? "").replace(/[^0-9A-Za-z_-]/g, "").slice(0, 40);
  return { fournisseur: NOM_FREESCOUT, reference };
}
