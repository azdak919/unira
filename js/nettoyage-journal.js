/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Nettoyage du journal technique d’un signalement. Fonctions pures, sans DOM :
   le navigateur s’en sert avant l’envoi, le serveur les refait à la réception.
   Rien de personnel ne doit rester : courriels, numéros, adresses, jetons, identifiants. */

export const MAX_ENTREES = 100;
export const MAX_MESSAGE = 300;
export const MAX_JOURNAL_OCTETS = 24 * 1024;

const TYPES_ENTREE = new Set(["console.warn", "console.error", "erreur", "promesse", "requete"]);

const MOTIFS = [
  // Jetons et secrets d’abord : un secret peut ressembler à un numéro.
  [/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{4,}/g, "(jeton)"],
  [/\bBearer\s+[\w.~+/=-]{8,}/gi, "Bearer (jeton)"],
  [/\b(jeton|token|cle|clé|key|secret|passe|password|motdepasse|mot_de_passe|code|nip|pin|session|sid|auth)(\s*[=:]\s*)[^\s&;,"')]+/gi, "$1$2(omis)"],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "(id)"],
  [/\b[0-9a-f]{16,}\b/gi, "(jeton)"],
  [/\b[A-Za-z0-9_-]{28,}\b/g, "(jeton)"],
  // Courriels.
  [/[^\s@<>()[\]",;:]+@[^\s@<>()[\]",;:]+\.[A-Za-z]{2,}/g, "(courriel)"],
  // Numéro d’assurance sociale (9 chiffres groupés par 3), puis téléphones nord-américains.
  [/\b\d{3}[ -]\d{3}[ -]\d{3}\b/g, "(numéro)"],
  [/(^|[^\d])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g, "$1(téléphone)"],
  // Code postal canadien.
  [/\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/gi, "(code postal)"],
  // Adresse civique : « 1234, rue Saint-Jean », « 56 av. des Pins ».
  [/\b\d{1,5}[A-Za-z]?[, ]+(?:rue|avenue|av\.?|boulevard|boul\.?|chemin|ch\.?|rang|route|place|côte|cote|montée|montee|impasse|allée|allee|croissant|terrasse)\b[^,;\n]{0,40}/gi, "(adresse)"],
];

// Toute suite de 6 chiffres ou plus (numéro de dossier, de carte, de compte).
// À part : dans un texte d’écran, on garde les dates et les heures.
const MOTIF_NUMEROS = [/\b\d(?:[ -]?\d){5,}\b/g, "(numéro)"];

const SEGMENTS_CONNUS = new Set([
  "courriel", "telephone", "textos", "boite-vocale", "documents", "courrier", "formulaires",
  "consentements", "signer", "nouvelle", "perte", "demarches", "messages", "papiers",
]);

// Retire les données personnelles d’un texte, sans toucher aux espaces ni à la longueur permise.
export function retirerDonneesPersonnelles(texte, { numeros = true } = {}) {
  let propre = String(texte ?? "");
  for (const [motif, remplacement] of MOTIFS) propre = propre.replace(motif, remplacement);
  if (numeros) propre = propre.replace(MOTIF_NUMEROS[0], MOTIF_NUMEROS[1]);
  return propre;
}

export function nettoyerTexte(valeur, max = MAX_MESSAGE) {
  let texte = String(valeur ?? "").replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  texte = texte.replace(/\bhttps?:\/\/[^\s"'<>)]+/gi, (url) => `${cheminSansParametres(url)}`);
  texte = retirerDonneesPersonnelles(texte);
  return [...texte].slice(0, max).join("");
}

function ressembleAUnIdentifiant(segment) {
  return /\d/.test(segment) || /^[0-9a-f]{8,}$/i.test(segment) || segment.length > 24;
}

// Chemin d’une adresse, sans origine, sans paramètres ni ancre ; les segments qui
// ressemblent à un identifiant deviennent « :id ».
export function cheminSansParametres(adresse) {
  let chemin = String(adresse ?? "");
  try {
    chemin = new URL(chemin, "https://unira.invalid").pathname;
  } catch {
    chemin = chemin.split(/[?#]/)[0];
  }
  const segments = chemin.split("/").map((segment) => {
    if (!segment) return segment;
    let lisible = segment;
    try { lisible = decodeURIComponent(segment); } catch { /* segment tel quel */ }
    return ressembleAUnIdentifiant(lisible) || /[@\s]/.test(lisible) ? ":id" : lisible;
  });
  return segments.join("/").slice(0, 120) || "/";
}

// « #/intervenant/personnes/p-12 » devient « /intervenant/personnes/:id ».
// Le rôle et la vue sont des mots du programme ; le reste n’est gardé que s’il est connu.
export function routeSansIdentifiants(hash) {
  const morceaux = String(hash ?? "").replace(/^#\/?/, "").split("?")[0].split("/").filter(Boolean);
  if (!morceaux.length) return "/";
  const sortie = morceaux.map((morceau, index) => {
    const mot = morceau.toLocaleLowerCase("fr");
    if (index === 0) return mot === "intervenant" ? "intervenant" : "membre";
    if (index === 1) return /^[a-z-]{2,24}$/.test(mot) ? mot : ":id";
    return SEGMENTS_CONNUS.has(mot) ? mot : ":id";
  });
  return `/${sortie.slice(0, 5).join("/")}`;
}

export function creerTampon(max = MAX_ENTREES) {
  const entrees = [];
  return {
    ajouter(entree) {
      entrees.push(entree);
      if (entrees.length > max) entrees.splice(0, entrees.length - max);
    },
    lire() {
      return entrees.map((entree) => ({ ...entree }));
    },
    get taille() {
      return entrees.length;
    },
  };
}

function texteCourt(valeur, max) {
  return nettoyerTexte(valeur, max);
}

// Heure ISO 8601 (« 2026-12-05T10:00:01.234Z ») ou rien : jamais un texte libre.
function horodatage(valeur) {
  const texte = String(valeur ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(texte) ? texte : "";
}

function nombreOuNul(valeur, min, max) {
  const n = Number(valeur);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
}

function nettoyerEntree(entree) {
  if (!entree || typeof entree !== "object") return null;
  const type = TYPES_ENTREE.has(entree.type) ? entree.type : "";
  if (!type) return null;
  const propre = { t: horodatage(entree.t), type };
  if (type === "requete") {
    propre.methode = texteCourt(entree.methode, 8).toUpperCase().replace(/[^A-Z]/g, "") || "GET";
    propre.chemin = cheminSansParametres(entree.chemin);
    propre.statut = nombreOuNul(entree.statut, 0, 999) ?? 0;
  } else {
    propre.message = texteCourt(entree.message, MAX_MESSAGE);
    if (entree.source) propre.source = cheminSansParametres(entree.source);
    const ligne = nombreOuNul(entree.ligne, 0, 10_000_000);
    if (ligne != null) propre.ligne = ligne;
  }
  return propre;
}

// Remet le journal reçu dans sa forme connue, champ par champ, et le nettoie.
// Retourne null s’il n’y a rien d’utilisable.
export function nettoyerJournal(brut) {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const c = brut.contexte && typeof brut.contexte === "object" ? brut.contexte : {};
  const a = brut.app && typeof brut.app === "object" ? brut.app : {};
  const entrees = (Array.isArray(brut.entrees) ? brut.entrees : [])
    .slice(-MAX_ENTREES)
    .map(nettoyerEntree)
    .filter(Boolean);
  const ratio = Number(c.ratio_pixels);
  const theme = c.theme === "sombre" ? "sombre" : c.theme === "clair" ? "clair" : "";
  const journal = {
    version: 1,
    app: {
      version: texteCourt(a.version, 40),
      commit: /^[0-9a-f]{7,40}$/i.test(String(a.commit ?? "")) ? String(a.commit).toLowerCase() : "",
    },
    contexte: {
      heure: horodatage(c.heure),
      route: routeSansIdentifiants(c.route),
      ecran: texteCourt(c.ecran, 80),
      navigateur: texteCourt(c.navigateur, 120),
      systeme: texteCourt(c.systeme, 60),
      taille_ecran: texteCourt(c.taille_ecran, 20),
      taille_fenetre: texteCourt(c.taille_fenetre, 20),
      ratio_pixels: ratio > 0 && ratio <= 20 ? Math.round(ratio * 100) / 100 : null,
      theme,
      langue: texteCourt(c.langue, 20),
      en_ligne: typeof c.en_ligne === "boolean" ? c.en_ligne : null,
      application_installee: typeof c.application_installee === "boolean" ? c.application_installee : null,
    },
    entrees,
  };
  const taille = JSON.stringify(journal).length;
  if (taille > MAX_JOURNAL_OCTETS) {
    while (journal.entrees.length && JSON.stringify(journal).length > MAX_JOURNAL_OCTETS) journal.entrees.shift();
  }
  return journal;
}


export const FUSEAU_AFFICHAGE = "America/Toronto";

// Heure stockée en UTC ; affichage en heure de Montréal, sans le suffixe Z.
export function formaterHeureAffichee(valeur, { fuseau = FUSEAU_AFFICHAGE, court = false } = {}) {
  const texte = String(valeur ?? "").trim();
  const date = new Date(texte);
  if (!texte || Number.isNaN(date.getTime())) return "";
  const parties = new Intl.DateTimeFormat("fr-CA", {
    timeZone: fuseau,
    year: "numeric",
    month: court ? "short" : "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parties.find((p) => p.type === type)?.value ?? "";
  const jour = String(Number(get("day")));
  const mois = get("month");
  const annee = get("year");
  const horaire = `${Number(get("hour"))} h ${get("minute")} min ${get("second")} s`;
  if (court) return `${jour} ${mois} ${annee}, ${horaire}`;
  return `${jour} ${mois} ${annee} à ${horaire} (heure de Montréal)`;
}

export function journalAUnContexte(journal) {
  if (!journal || typeof journal !== "object") return false;
  if (journal.app && (journal.app.version || journal.app.commit)) return true;
  const c = journal.contexte;
  return Boolean(c && typeof c === "object" && Object.keys(c).length);
}

export function texteContexteJournal(journal) {
  if (!journalAUnContexte(journal)) return "";
  const c = journal.contexte || {};
  return [
    `Application : ${journal.app?.version || "?"}${journal.app?.commit ? ` (${journal.app.commit})` : ""}`,
    `Heure : ${formaterHeureAffichee(c.heure) || "?"}`,
    `Écran : ${c.ecran || "?"} · route ${c.route || "/"}`,
    `Navigateur : ${c.navigateur || "?"}${c.systeme ? ` · ${c.systeme}` : ""}`,
    `Taille : écran ${c.taille_ecran || "?"}, fenêtre ${c.taille_fenetre || "?"}${c.ratio_pixels ? ` ×${c.ratio_pixels}` : ""}`,
    `Thème : ${c.theme || "?"} · langue ${c.langue || "?"} · ${c.en_ligne === false ? "hors ligne" : "en ligne"}${c.application_installee ? " · application installée" : ""}`,
  ].join("\n");
}

export function texteEntreesJournal(journal) {
  const liste = Array.isArray(journal?.entrees) ? journal.entrees : [];
  const lignes = [liste.length === 0 ? "Entrées : aucune" : `Entrées : ${liste.length}`];
  for (const e of liste) {
    const quand = formaterHeureAffichee(e.t, { court: true }) || "?";
    if (e.type === "requete") lignes.push(`${quand} ${e.methode} ${e.chemin} → ${e.statut || "échec réseau"}`);
    else lignes.push(`${quand} [${e.type}] ${e.message}${e.source ? ` (${e.source}${e.ligne != null ? `:${e.ligne}` : ""})` : ""}`);
  }
  return lignes.join("\n");
}

export function journalEnTexte(journal) {
  if (!journal) return "";
  return [texteContexteJournal(journal), texteEntreesJournal(journal)].filter(Boolean).join("\n\n");
}
