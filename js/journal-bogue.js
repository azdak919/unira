/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal technique d’un signalement de bogue. Il garde en mémoire (jamais sur disque)
   les ~100 dernières alertes et erreurs du navigateur, les erreurs non capturées,
   les rejets de promesses et les requêtes échouées. Aucun contenu personnel :
   les messages sont nettoyés dès l’entrée, et le chemin d’une requête n’a ni paramètres
   ni identifiants. Le journal ne part qu’avec un signalement envoyé par l’usager. */

import { MAX_ENTREES, cheminSansParametres, creerTampon, nettoyerJournal, nettoyerTexte, routeSansIdentifiants } from "./nettoyage-journal.js";
import { VERSION_APP } from "./version.js";

const tampon = creerTampon(MAX_ENTREES);
let installe = false;

function maintenantIso() {
  return new Date().toISOString();
}

function texteArgument(arg) {
  if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
  if (typeof arg === "string") return arg;
  if (typeof arg === "number" || typeof arg === "boolean" || arg == null) return String(arg);
  // Un objet peut contenir des données de la personne : on n’en garde que le genre.
  return Array.isArray(arg) ? "[liste]" : "[objet]";
}

export function noterConsole(niveau, args) {
  const message = nettoyerTexte(Array.from(args || []).map(texteArgument).join(" "));
  tampon.ajouter({ t: maintenantIso(), type: niveau === "error" ? "console.error" : "console.warn", message });
}

export function noterErreur(evenement) {
  const erreur = evenement?.error;
  const message = nettoyerTexte(erreur ? `${erreur.name}: ${erreur.message}` : evenement?.message || "Erreur inconnue");
  tampon.ajouter({
    t: maintenantIso(),
    type: "erreur",
    message,
    source: evenement?.filename ? cheminSansParametres(evenement.filename) : "",
    ligne: Number.isFinite(evenement?.lineno) ? evenement.lineno : null,
  });
}

export function noterRejet(evenement) {
  const raison = evenement?.reason;
  const message = nettoyerTexte(raison instanceof Error ? `${raison.name}: ${raison.message}` : texteArgument(raison));
  tampon.ajouter({ t: maintenantIso(), type: "promesse", message });
}

export function noterRequete(methode, adresse, statut) {
  tampon.ajouter({
    t: maintenantIso(),
    type: "requete",
    methode: String(methode || "GET").toUpperCase(),
    chemin: cheminSansParametres(adresse),
    statut: Number(statut) || 0,
  });
}

export function installerJournalBogue(fenetre = window) {
  if (installe) return;
  installe = true;
  for (const niveau of ["warn", "error"]) {
    const original = fenetre.console?.[niveau];
    if (typeof original !== "function") continue;
    fenetre.console[niveau] = function journaliser(...args) {
      try { noterConsole(niveau, args); } catch { /* le journal ne doit jamais gêner */ }
      return original.apply(this, args);
    };
  }
  fenetre.addEventListener("error", (evenement) => {
    // Les erreurs de chargement d’une ressource n’ont pas de message : on les saute.
    if (evenement?.target && evenement.target !== fenetre) return;
    try { noterErreur(evenement); } catch { /* idem */ }
  });
  fenetre.addEventListener("unhandledrejection", (evenement) => {
    try { noterRejet(evenement); } catch { /* idem */ }
  });
  const fetchOriginal = fenetre.fetch;
  if (typeof fetchOriginal === "function") {
    fenetre.fetch = function fetchJournalise(entree, options) {
      const methode = options?.method || (typeof entree === "object" && entree?.method) || "GET";
      const adresse = typeof entree === "string" ? entree : entree?.url || String(entree);
      return fetchOriginal.call(this, entree, options).then(
        (reponse) => {
          if (!reponse.ok) {
            try { noterRequete(methode, adresse, reponse.status); } catch { /* idem */ }
          }
          return reponse;
        },
        (erreur) => {
          try { noterRequete(methode, adresse, 0); } catch { /* idem */ }
          throw erreur;
        },
      );
    };
  }
}

function systeme(navigateur) {
  const ua = String(navigateur?.userAgent || "");
  if (/Android/i.test(ua)) return "Android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "";
}

function nomNavigateur(navigateur) {
  const ua = String(navigateur?.userAgent || "");
  const m = /(Edg|OPR|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/.exec(ua);
  if (!m) return "Navigateur inconnu";
  const noms = { Edg: "Edge", OPR: "Opera", Firefox: "Firefox", FxiOS: "Firefox", CriOS: "Chrome", Chrome: "Chrome" };
  if (m[1] === "Version") return /Safari/.test(ua) ? `Safari ${m[2]}` : `Navigateur ${m[2]}`;
  return `${noms[m[1]]} ${m[2]}`;
}

export function contexteTechnique({ fenetre = window, ecran = "" } = {}) {
  const doc = fenetre.document;
  const sombre = Boolean(doc?.documentElement?.classList?.contains("dark"));
  return {
    heure: maintenantIso(),
    route: routeSansIdentifiants(fenetre.location?.hash || ""),
    ecran,
    navigateur: nomNavigateur(fenetre.navigator),
    systeme: systeme(fenetre.navigator),
    taille_ecran: `${fenetre.screen?.width ?? "?"}x${fenetre.screen?.height ?? "?"}`,
    taille_fenetre: `${fenetre.innerWidth}x${fenetre.innerHeight}`,
    ratio_pixels: fenetre.devicePixelRatio || 1,
    theme: sombre ? "sombre" : "clair",
    langue: fenetre.navigator?.language || "",
    en_ligne: fenetre.navigator?.onLine !== false,
    application_installee: Boolean(fenetre.matchMedia?.("(display-mode: standalone)")?.matches),
  };
}

// Journal prêt à envoyer : déjà nettoyé, et le serveur le nettoiera encore.
export function composerJournal({ fenetre = window, ecran = "" } = {}) {
  return nettoyerJournal({
    app: { version: VERSION_APP },
    contexte: contexteTechnique({ fenetre, ecran }),
    entrees: tampon.lire(),
  });
}
