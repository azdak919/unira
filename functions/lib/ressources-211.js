/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Répertoire du 211 (CIR Québec et régions) pour Ressources.
   Rempli chaque semaine dans D1 par scripts/ressources-211/importer.mjs.
   Le navigateur ne parle jamais au 211 : il lit /api/ressources-211, derrière la connexion. */

import { baseReliee } from "./stockage.js";

const ENTETES = {
  "Content-Type": "application/json; charset=utf-8",
  // Comme le reste d’Unira derrière la connexion : rien ne reste dans le cache du téléphone.
  "Cache-Control": "no-store",
};

function reponse(corps, statut = 200) {
  return new Response(JSON.stringify(corps), { status: statut, headers: ENTETES });
}

const CHAMPS = ["id", "num", "nom", "categorie", "horaire", "telephone", "lieu", "acces", "avis", "public", "apporter", "frais", "secteurs", "maj", "url"];

function nettoyer(donnees) {
  const fiche = {};
  for (const cle of CHAMPS) fiche[cle] = typeof donnees?.[cle] === "string" ? donnees[cle] : "";
  fiche.categories = Array.isArray(donnees?.categories) ? donnees.categories.filter((c) => typeof c === "string" && c) : [];
  // Coordonnées lues par l’importateur : la carte s’ouvre sans chercher l’adresse (Photon refuse les appels de Cloudflare).
  const lat = Number(donnees?.lat);
  const lon = Number(donnees?.lon);
  if (donnees?.lat != null && donnees?.lon != null && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    fiche.lat = lat;
    fiche.lon = lon;
  }
  return fiche.nom && /^https:\/\/www\.211quebecregions\.ca\/record\/[A-Z0-9]+$/.test(fiche.url) ? fiche : null;
}

export async function lireRepertoire211(env) {
  if (!baseReliee(env)) return { disponible: false, ressources: [] };
  try {
    const { results } = await env.UNIRA_DB.prepare("SELECT donnees FROM ressources_211 ORDER BY categorie, nom").all();
    const meta = await env.UNIRA_DB.prepare("SELECT cle, valeur FROM ressources_211_meta").all();
    const infos = Object.fromEntries((meta.results || []).map((l) => [l.cle, l.valeur]));
    const ressources = [];
    for (const ligne of results || []) {
      try {
        const fiche = nettoyer(JSON.parse(ligne.donnees));
        if (fiche) ressources.push(fiche);
      } catch {
        // Une ligne illisible est sautée ; les autres s’affichent.
      }
    }
    return {
      disponible: ressources.length > 0,
      genere_le: infos.genere_le || "",
      attribution: infos.attribution || "",
      ressources,
    };
  } catch (erreur) {
    // Table pas encore créée : aucun import n’a eu lieu.
    if (/no such table/i.test(String(erreur?.message))) return { disponible: false, ressources: [] };
    throw erreur;
  }
}

export async function traiterRessources211(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return reponse({ erreur: "Méthode refusée." }, 405);
  try {
    return reponse(await lireRepertoire211(env));
  } catch {
    return reponse({ disponible: false, ressources: [], erreur: "Répertoire indisponible." }, 503);
  }
}
