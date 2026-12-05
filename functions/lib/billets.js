/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Billets de signalement de bogue : validation de la capture et du journal, puis envoi à un
   « fournisseur de billets » interchangeable. Par défaut, courriel vers la boîte FreeScout (gratuit, forfait Cloudflare).
   L’API REST de FreeScout reste une option si ses secrets existent. Sinon (et si l’envoi
   échoue), le repli de la démo : l’espace d’administration. */

import { nettoyerJournal } from "../../js/nettoyage-journal.js";
import { envoyerVersFreeScout, configFreeScout, NOM_FREESCOUT } from "./freescout.js";
import { envoyerParCourriel, configCourrielBillet, NOM_COURRIEL } from "./courriel-billet.js";
import { conserverSignalement, preparerSignalement } from "./signalements.js";

export const CORPS_OCTETS_MAX = 640 * 1024;
export const CAPTURE_OCTETS_MAX = 300 * 1024;
export const FOURNISSEUR_DEMO = "demo";

// Décode une capture « data:image/jpeg;base64,… » et vérifie qu’il s’agit bien d’une image
// JPEG ou WebP de taille permise. Retourne { type, base64, octets } ou null.
export function validerCapture(dataUrl) {
  const m = /^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl ?? ""));
  if (!m) return null;
  const [, type, base64] = m;
  if (base64.length % 4 !== 0) return null;
  const octets = Math.floor(base64.length * 3 / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  if (octets < 100 || octets > CAPTURE_OCTETS_MAX) return null;
  let entete;
  try {
    entete = atob(base64.slice(0, 24));
  } catch {
    return null;
  }
  const jpeg = entete.startsWith("\xff\xd8\xff");
  const webp = entete.startsWith("RIFF") && entete.slice(8, 12) === "WEBP";
  if (type === "image/jpeg" ? !jpeg : !webp) return null;
  return { type, base64, octets };
}

function commitDeploye(env) {
  const commit = String(env?.CF_PAGES_COMMIT_SHA ?? "").trim();
  return /^[0-9a-f]{7,40}$/i.test(commit) ? commit.slice(0, 12).toLowerCase() : "";
}

// Fournisseur actif, ou null (repli de la démo).
export function choisirFournisseur(env) {
  if (configFreeScout(env)) {
    return { nom: NOM_FREESCOUT, envoyer: (billet, options) => envoyerVersFreeScout(env, billet, options) };
  }
  if (configCourrielBillet(env)) {
    return { nom: NOM_COURRIEL, envoyer: (billet) => envoyerParCourriel(env, billet) };
  }
  return null;
}

// Reçoit les champs bruts d’un signalement. Retourne { ok, fournisseur } ou { ok:false, erreur }.
export async function traiterBillet(env, champs, { maintenant = Date.now(), fetchImpl = fetch } = {}) {
  const entree = preparerSignalement(env, champs, maintenant);
  if (!entree) return { ok: false, erreur: "incomplet" };
  const capture = validerCapture(champs?.capture);
  const journal = nettoyerJournal(champs?.journal);
  if (journal) journal.app.commit = commitDeploye(env);
  const billet = { entree, capture, journal };

  const fournisseur = choisirFournisseur(env);
  if (fournisseur) {
    try {
      const { reference } = await fournisseur.envoyer(billet, { fetchImpl });
      // Ici ne reste que le texte du signalement et la référence du billet : pas d’image, pas de journal.
      await conserverSignalement(env, entree, { fournisseur: fournisseur.nom, reference });
      return { ok: true, fournisseur: fournisseur.nom, reference };
    } catch {
      // Le fournisseur ne répond pas ou refuse : rien ne se perd, le billet va dans l’espace d’administration.
    }
  }
  const resultat = await conserverSignalement(env, entree, { capture, journal });
  if (!resultat.ok) return { ok: false, erreur: "stockage" };
  return { ok: true, fournisseur: FOURNISSEUR_DEMO, repli: Boolean(fournisseur) };
}
