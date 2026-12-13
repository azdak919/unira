/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Limitation de débit légère. L’adresse n’est pas conservée : seule une empreinte
   sert de clé, dans le cache HTTP ou, à défaut, dans la mémoire de l’isolat. */

import { hmacHex } from "./codec.js";
import { etatLocal } from "./etat.js";

const REGLES = {
  demande: { max: 5, fenetre: 60 * 60 },
  connexion: { max: 10, fenetre: 15 * 60 },
  // NIP : 5 essais par téléphone (compteur du cookie), et au plus 10 par adresse en 15 minutes.
  nip: { max: 10, fenetre: 15 * 60 },
  admin: { max: 10, fenetre: 15 * 60 },
  // Signalements de bogue : 10 par quart d’heure et par adresse (chacun peut porter une image).
  signalement: { max: 10, fenetre: 15 * 60 },
  // Par compte, quelle que soit l’adresse IP : un attaquant qui change d’IP ne peut pas
  // essayer sans fin le même identifiant. Seuls les échecs comptent.
  compte: { max: 8, fenetre: 15 * 60 },
  // NIP de l’application : refus comptés par appareil (identifiant signé du cookie), même si le cookie est rejoué.
  "nip-appareil": { max: 5, fenetre: 60 * 60 },
  // Code de double authentification : 6 refus par quart d’heure, par adresse et par compte.
  code: { max: 6, fenetre: 15 * 60 },
  // Clé de double authentification demandée à l’inscription ou aux réglages.
  amorce: { max: 20, fenetre: 60 * 60 },
  // Vérification du code à 6 chiffres pendant la demande de compte : 10 refus par quart d’heure.
  verification: { max: 10, fenetre: 15 * 60 },
  // Diagnostic de démarrage : au plus 20 envois par quart d’heure et par adresse.
  diagnostic: { max: 20, fenetre: 15 * 60 },
  // Page de confirmation du courriel : essais de jetons par adresse.
  lien: { max: 20, fenetre: 15 * 60 },
  // Mot de passe oublié et demande d’aide : peu de demandes par heure et par adresse.
  oubli: { max: 5, fenetre: 60 * 60 },
  aide: { max: 3, fenetre: 60 * 60 },
  // Code de réinitialisation émis par un intervenant : peu d’émissions par heure et par compte.
  reinit: { max: 5, fenetre: 60 * 60 },
  // Billet de support sans session : même rythme que la demande d’aide.
  support: { max: 3, fenetre: 60 * 60 },
  // Recherche de lieux (mandataire vers Photon, relais Nominatim sur Entrée) : 40 par minute et par adresse, la frappe est déjà espacée.
  lieux: { max: 40, fenetre: 60 },
  // Numérisation par le téléphone, page sans session : dépôts sous un jeton, 20 par quart d’heure et par adresse.
  numerisation: { max: 20, fenetre: 15 * 60 },
};

function cacheParDefaut() {
  try {
    if (typeof caches === "undefined" || !caches?.default) return null;
    return caches.default;
  } catch {
    return null;
  }
}

async function empreinteClient(env, request, sujet = null) {
  const ip = String(request.headers.get("CF-Connecting-IP") ?? "");
  const secret = String(env?.SESSION_SECRET ?? "").trim() || String(env?.DEMO_PASS ?? "");
  const cle = sujet == null ? `limite:${ip}` : `compte:${String(sujet).trim().toLocaleLowerCase("fr").slice(0, 200)}`;
  const mac = await hmacHex(secret || "unira-limite-v1", cle);
  return mac.slice(0, 32);
}

function lireMemoire(env, id, fenetreMs, incrementer) {
  const map = etatLocal(env).limites;
  const maintenant = Date.now();
  if (map.size > 2000) {
    for (const [cle, entree] of map) {
      if (maintenant - entree.debut >= entree.fenetreMs) map.delete(cle);
    }
  }
  let entree = map.get(id);
  if (!entree || maintenant - entree.debut >= fenetreMs) {
    entree = { n: 0, debut: maintenant, fenetreMs };
  }
  if (incrementer) entree.n += 1;
  map.set(id, entree);
  return entree.n;
}

async function lireCache(request, id, fenetreS, incrementer) {
  const cache = cacheParDefaut();
  if (!cache) return null;
  const origine = new URL(request.url).origin;
  const req = new Request(`${origine}/__unira_limite/${id}`, { method: "GET" });
  const maintenant = Date.now();
  let n = 0;
  let debut = maintenant;
  const existant = await cache.match(req);
  if (existant) {
    const data = await existant.json();
    if (data && Number.isFinite(data.n) && Number.isFinite(data.debut) && maintenant - data.debut < fenetreS * 1000) {
      n = data.n;
      debut = data.debut;
    }
  }
  if (incrementer) n += 1;
  if (incrementer) {
    await cache.put(req, new Response(JSON.stringify({ n, debut }), {
      headers: {
        "Cache-Control": `public, max-age=${fenetreS}`,
        "Content-Type": "application/json",
      },
    }));
  }
  return n;
}

async function compteur(env, request, categorie, incrementer, sujet = null) {
  const regle = REGLES[categorie];
  const id = `${categorie}:${await empreinteClient(env, request, sujet)}`;
  try {
    const n = await lireCache(request, id, regle.fenetre, incrementer);
    if (n != null) return n;
  } catch {
    // Le cache HTTP n’est pas disponible : la mémoire suffit pour cet isolat.
  }
  return lireMemoire(env, id, regle.fenetre * 1000, incrementer);
}

export function creerLimiteur(env) {
  return {
    async sature(categorie, request) {
      const n = await compteur(env, request, categorie, false);
      return n >= REGLES[categorie].max;
    },
    async noter(categorie, request) {
      await compteur(env, request, categorie, true);
    },
    // Même limite, comptée par identifiant (l’identifiant n’est gardé qu’en empreinte HMAC).
    async saturePour(categorie, request, sujet) {
      const n = await compteur(env, request, categorie, false, sujet);
      return n >= REGLES[categorie].max;
    },
    async noterPour(categorie, request, sujet) {
      await compteur(env, request, categorie, true, sujet);
    },
  };
}

export function creerAntiRejeu(env, origine = "") {
  const base = String(origine || "").replace(/\/+$/, "") || "https://rejeu.unira.interne";
  return {
    async dejaVu(cle, dureeMs = 5 * 60 * 1000) {
      if (!/^[0-9a-f]{32,128}$/i.test(String(cle ?? ""))) return true;
      const cache = cacheParDefaut();
      if (cache) {
        try {
          const req = new Request(`${base}/__unira_rejeu/${cle}`, { method: "GET" });
          const existant = await cache.match(req);
          if (existant) return true;
          await cache.put(req, new Response("1", {
            headers: { "Cache-Control": `public, max-age=${Math.ceil(dureeMs / 1000)}` },
          }));
          return false;
        } catch {
          // Repli mémoire ci-dessous.
        }
      }
      const map = etatLocal(env).rejeux;
      const maintenant = Date.now();
      if (map.size > 2000) {
        for (const [id, echeance] of map) {
          if (echeance <= maintenant) map.delete(id);
        }
      }
      const echeance = map.get(cle);
      if (echeance && echeance > maintenant) return true;
      map.set(cle, maintenant + dureeMs);
      return false;
    },
  };
}
