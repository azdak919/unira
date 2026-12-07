/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Confirmation du courriel (tous les types de compte sauf usager) et changement de courriel.
   Mécanisme libre et sans dépendance : jeton aléatoire de 256 bits, à usage unique, valable 24 h,
   dont seule l’empreinte HMAC (clé dérivée du poivre) est gardée en D1. Le lien porte le jeton dans
   le fragment (#), qui n’est jamais envoyé au serveur ni journalisé : la page de confirmation le
   transmet par POST, d’un clic. Renvois limités (3 par heure, 60 s entre deux).
   Sans service d’envoi configuré (mode démo), le lien est gardé pour la liste admin seulement. */

import { hmacHex, versBase64, versHex } from "./codec.js";
import { courrielValide, envoyerCourriel, fournisseurCourriel } from "./courriel.js";
import { etatLocal } from "./etat.js";
import { noterCompte } from "./journal-compte.js";
import { deriverDuPoivre } from "./mots-de-passe.js";
import { baseReliee, creerStockage } from "./stockage.js";

export const DUREE_LIEN_MS = 24 * 60 * 60 * 1000;
export const RENVOIS_PAR_HEURE = 3;
export const DELAI_RENVOI_MS = 60 * 1000;
export const CHEMIN_CONFIRMATION = "/confirmer-courriel";
// Réinitialisation de l’accès par l’administration : même jeton, page où choisir un nouveau mot de passe.
export const CHEMIN_REINITIALISATION = "/reinitialiser-acces";
// « oubli » : la personne demande elle-même un nouveau mot de passe ; sa double authentification reste.
// « comptoir » : code court remis en personne (compte sans courriel), lié au compte.
const GENRES = new Set(["inscription", "changement", "reinitialisation", "oubli", "comptoir"]);
const GENRES_MOT_DE_PASSE = new Set(["reinitialisation", "oubli", "comptoir"]);
export const CHEMIN_CODE_REINITIALISATION = "/connexion/code-reinitialisation";
// Ancienne adresse publique : redirigée vers CHEMIN_CODE_REINITIALISATION.
export const CHEMIN_CODE_COMPTOIR = "/connexion/code-comptoir";
// Sans 0/O, 1/I/L : un code dicté ou lu sur papier ne se confond pas.
const ALPHABET_CODE = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export const REQUETE_JETONS = `CREATE TABLE IF NOT EXISTS jetons_courriel (
  empreinte TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  adresse TEXT NOT NULL,
  genre TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL,
  utilise_le INTEGER,
  lien_demo TEXT
)`;
export const INDEX_JETONS = "CREATE INDEX IF NOT EXISTS idx_jetons_courriel ON jetons_courriel (compte_id, cree_le)";

const PREPARES = new WeakSet();

/** Tout compte qui n’arrive pas dans l’espace usager (intervenant, organisme…) et tout administrateur. */
export function confirmationRequise(compte) {
  if (!compte) return false;
  return Boolean(compte.admin) || (compte.role !== "membre" && compte.role !== "visiteur");
}

export function courrielConfirme(compte) {
  return Number.isFinite(compte?.courriel_confirme_le) && compte.courriel_confirme_le > 0;
}

/** « confirme », « non_confirme » ou « attente » (nouvelle adresse en attente de son lien). */
export function etatCourriel(compte) {
  if (compte?.courriel_attente) return "attente";
  return courrielConfirme(compte) ? "confirme" : "non_confirme";
}

export const LIBELLES_ETAT_COURRIEL = {
  confirme: "Confirmé",
  non_confirme: "Non confirmé",
  attente: "En attente de confirmation",
};

/** Masque une adresse pour l’avis à l’ancienne adresse : s•••@exemple.ca */
export function masquerCourriel(adresse) {
  const [local, domaine] = String(adresse ?? "").split("@");
  if (!local || !domaine) return "";
  return `${local.slice(0, 1)}•••@${domaine}`;
}

async function empreinteJeton(env, jeton) {
  const cle = versHex(await deriverDuPoivre(env, "jeton-courriel"));
  return hmacHex(cle, `jeton-courriel-v1:${String(jeton)}`);
}

function nouveauJeton() {
  return versBase64(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function formeJeton(jeton) {
  return /^[A-Za-z0-9_-]{43}$/.test(String(jeton ?? ""));
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    empreinte: String(ligne.empreinte),
    compte_id: String(ligne.compte_id),
    adresse: String(ligne.adresse),
    genre: String(ligne.genre),
    cree_le: Number(ligne.cree_le),
    expire_le: Number(ligne.expire_le),
    utilise_le: ligne.utilise_le == null ? null : Number(ligne.utilise_le),
    lien_demo: ligne.lien_demo == null ? "" : String(ligne.lien_demo),
  };
}

/* Jetons : D1 si reliée, sinon mémoire d’isolat (tests, développement). */
function depot(env) {
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    const assurer = async () => {
      if (PREPARES.has(db)) return;
      await db.prepare(REQUETE_JETONS).run();
      try { await db.prepare(INDEX_JETONS).run(); } catch { /* l’index accélère seulement */ }
      PREPARES.add(db);
    };
    return {
      async inserer(j) {
        await assurer();
        await db.prepare("INSERT INTO jetons_courriel (empreinte, compte_id, adresse, genre, cree_le, expire_le, utilise_le, lien_demo) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)")
          .bind(j.empreinte, j.compte_id, j.adresse, j.genre, j.cree_le, j.expire_le, j.lien_demo || null).run();
      },
      async recents(compteId, depuis) {
        await assurer();
        const r = await db.prepare("SELECT * FROM jetons_courriel WHERE compte_id = ? AND cree_le >= ? ORDER BY cree_le DESC").bind(compteId, depuis).all();
        return (r?.results ?? []).map(normaliser);
      },
      async invalider(compteId, quand) {
        await assurer();
        await db.prepare("UPDATE jetons_courriel SET expire_le = ?, lien_demo = NULL WHERE compte_id = ? AND utilise_le IS NULL AND expire_le > ?").bind(quand, compteId, quand).run();
      },
      async parEmpreinte(empreinte) {
        await assurer();
        return normaliser(await db.prepare("SELECT * FROM jetons_courriel WHERE empreinte = ?").bind(empreinte).first());
      },
      // Une seule requête : deux clics simultanés ne consomment pas deux fois le même jeton.
      async consommer(empreinte, quand) {
        await assurer();
        const r = await db.prepare("UPDATE jetons_courriel SET utilise_le = ?, lien_demo = NULL WHERE empreinte = ? AND utilise_le IS NULL AND expire_le > ?").bind(quand, empreinte, quand).run();
        return (r?.meta?.changes ?? 0) > 0;
      },
      async liensDemo(quand) {
        await assurer();
        const r = await db.prepare("SELECT * FROM jetons_courriel WHERE lien_demo IS NOT NULL AND utilise_le IS NULL AND expire_le > ? ORDER BY cree_le DESC").bind(quand).all();
        return (r?.results ?? []).map(normaliser);
      },
      async purger(avant) {
        await assurer();
        await db.prepare("DELETE FROM jetons_courriel WHERE expire_le < ?").bind(avant).run();
      },
    };
  }
  const etat = etatLocal(env);
  if (!etat.jetonsCourriel) etat.jetonsCourriel = new Map();
  const map = etat.jetonsCourriel;
  return {
    async inserer(j) { map.set(j.empreinte, { ...j, utilise_le: null }); },
    async recents(compteId, depuis) {
      return [...map.values()].filter((j) => j.compte_id === compteId && j.cree_le >= depuis).sort((a, b) => b.cree_le - a.cree_le).map(normaliser);
    },
    async invalider(compteId, quand) {
      for (const j of map.values()) if (j.compte_id === compteId && j.utilise_le == null && j.expire_le > quand) Object.assign(j, { expire_le: quand, lien_demo: null });
    },
    async parEmpreinte(empreinte) { return normaliser(map.get(empreinte)); },
    async consommer(empreinte, quand) {
      const j = map.get(empreinte);
      if (!j || j.utilise_le != null || j.expire_le <= quand) return false;
      Object.assign(j, { utilise_le: quand, lien_demo: null });
      return true;
    },
    async liensDemo(quand) {
      return [...map.values()].filter((j) => j.lien_demo && j.utilise_le == null && j.expire_le > quand).sort((a, b) => b.cree_le - a.cree_le).map(normaliser);
    },
    async purger(avant) { for (const [cle, j] of map) if (j.expire_le < avant) map.delete(cle); },
  };
}

function lienConfirmation(origine, jeton, genre = "inscription") {
  const chemin = GENRES_MOT_DE_PASSE.has(genre) ? CHEMIN_REINITIALISATION : CHEMIN_CONFIRMATION;
  return `${String(origine).replace(/\/$/, "")}${chemin}#${jeton}`;
}

export function messageOubli({ lien }) {
  const sujet = "Unira : choisir un nouveau mot de passe";
  const texte = `Bonjour,\n\nUn nouveau mot de passe a été demandé pour votre compte Unira. Ouvrez ce lien pour le choisir. Il est valable 24 heures et ne sert qu’une fois.\n\n${lien}\n\nVotre double authentification ne change pas : gardez votre application ou vos codes de secours.\n\nSi vous n’avez rien demandé, ignorez ce courriel : votre mot de passe actuel reste valide.\n`;
  const html = `<p>Bonjour,</p><p>Un nouveau mot de passe a été demandé pour votre compte Unira. Ouvrez ce lien pour le choisir. Il est valable 24 heures et ne sert qu’une fois.</p><p><a href="${lien}">Choisir un nouveau mot de passe</a></p><p>Votre double authentification ne change pas : gardez votre application ou vos codes de secours.</p><p>Si vous n’avez rien demandé, ignorez ce courriel : votre mot de passe actuel reste valide.</p>`;
  return { sujet, texte, html };
}

export function messageReinitialisation({ lien }) {
  const sujet = "Unira : choisissez un nouveau mot de passe";
  const texte = `Bonjour,

L’administration d’Unira a réinitialisé l’accès à votre compte. Ouvrez ce lien pour choisir un nouveau mot de passe. Il est valable 24 heures et ne sert qu’une fois.

${lien}

À la connexion suivante, vous configurerez de nouveau la double authentification.

Si vous n’avez rien demandé, ne faites rien et écrivez à l’administration : votre compte reste fermé tant que le lien n’est pas utilisé.
`;
  const html = `<p>Bonjour,</p><p>L’administration d’Unira a réinitialisé l’accès à votre compte. Ouvrez ce lien pour choisir un nouveau mot de passe. Il est valable 24 heures et ne sert qu’une fois.</p><p><a href="${lien}">Choisir un nouveau mot de passe</a></p><p>À la connexion suivante, vous configurerez de nouveau la double authentification.</p><p>Si vous n’avez rien demandé, ne faites rien et écrivez à l’administration : votre compte reste fermé tant que le lien n’est pas utilisé.</p>`;
  return { sujet, texte, html };
}

export function messageConfirmation({ lien, genre }) {
  const sujet = genre === "changement" ? "Unira : confirmez votre nouveau courriel" : "Unira : confirmez votre courriel";
  const texte = `Bonjour,\n\nPour confirmer cette adresse pour votre compte Unira, ouvrez ce lien. Il est valable 24 heures et ne sert qu’une fois.\n\n${lien}\n\nSi vous n’avez rien demandé, ignorez ce courriel.\n`;
  const html = `<p>Bonjour,</p><p>Pour confirmer cette adresse pour votre compte Unira, ouvrez ce lien. Il est valable 24 heures et ne sert qu’une fois.</p><p><a href="${lien}">Confirmer mon courriel</a></p><p>Si vous n’avez rien demandé, ignorez ce courriel.</p>`;
  return { sujet, texte, html };
}

export function messageAvisAncienne({ nouvelle, quand }) {
  const date = new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(quand));
  const masque = masquerCourriel(nouvelle);
  const sujet = "Unira : changement de courriel demandé";
  const texte = `Bonjour,\n\nLe ${date}, un changement du courriel de votre compte Unira vers ${masque} a été demandé. Votre adresse actuelle reste active tant que la nouvelle n’est pas confirmée.\n\nSi vous n’êtes pas à l’origine de cette demande, ouvrez Gérer votre compte, annulez-la et changez votre mot de passe.\n`;
  const html = `<p>Bonjour,</p><p>Le ${date}, un changement du courriel de votre compte Unira vers ${masque} a été demandé. Votre adresse actuelle reste active tant que la nouvelle n’est pas confirmée.</p><p>Si vous n’êtes pas à l’origine de cette demande, ouvrez Gérer votre compte, annulez-la et changez votre mot de passe.</p>`;
  return { sujet, texte, html };
}

/**
 * Limite des renvois : au plus 3 liens non utilisés par heure et par compte, et 60 s entre
 * deux liens vers la même adresse. Un lien déjà confirmé ne compte pas.
 */
export async function renvoiPermis(env, compteId, maintenant = Date.now(), adresse = null) {
  const recents = (await depot(env).recents(compteId, maintenant - 60 * 60 * 1000)).filter((j) => j.utilise_le == null);
  if (recents.length >= RENVOIS_PAR_HEURE) return false;
  const dernier = recents[0];
  if (dernier && maintenant - dernier.cree_le < DELAI_RENVOI_MS && (adresse == null || dernier.adresse === adresse)) return false;
  return true;
}

/**
 * Crée un lien (les précédents du compte deviennent caducs), l’envoie, consigne l’envoi.
 * genre : « inscription » (adresse actuelle) ou « changement » (nouvelle adresse).
 * Rend { ok, mode: "courriel" | "demo" } ou { ok: false, erreur: "limite" | "adresse" }.
 */
export async function emettreLien(env, { compte, genre = "inscription", adresse = compte?.identifiant, origine, effectuer = globalThis.fetch, maintenant = Date.now(), limiter = true }) {
  if (!compte || !courrielValide(adresse)) return { ok: false, erreur: "adresse" };
  const jetons = depot(env);
  if (limiter && !(await renvoiPermis(env, compte.id, maintenant, adresse))) return { ok: false, erreur: "limite" };
  await jetons.invalider(compte.id, maintenant);
  try { await jetons.purger(maintenant - 7 * 24 * 60 * 60 * 1000); } catch { /* ménage seulement */ }
  const jeton = nouveauJeton();
  const genreConnu = GENRES.has(genre) ? genre : "inscription";
  const lien = lienConfirmation(origine, jeton, genreConnu);
  let mode = "demo";
  if (fournisseurCourriel(env)) {
    const message = genreConnu === "reinitialisation" ? messageReinitialisation({ lien })
      : genreConnu === "oubli" ? messageOubli({ lien })
        : messageConfirmation({ lien, genre: genreConnu });
    const envoye = await envoyerCourriel(env, effectuer, [adresse], message);
    mode = envoye ? "courriel" : "echec";
  }
  await jetons.inserer({
    empreinte: await empreinteJeton(env, jeton),
    compte_id: compte.id,
    adresse,
    genre: genreConnu,
    cree_le: maintenant,
    expire_le: maintenant + DUREE_LIEN_MS,
    // Mode démo, ou envoi refusé par le service (domaine pas encore vérifié, quota) : le lien reste
    // lisible par l’administration, jamais par la personne. Envoyé : rien n’est gardé en clair.
    lien_demo: mode === "courriel" ? null : lien,
  });
  await noterCompte(env, compte.id, "courriel_lien_envoye", `${adresse}${mode === "echec" ? " (envoi refusé par le service)" : ""}`, maintenant);
  return { ok: true, mode };
}

/** Changement de courriel : la nouvelle adresse attend son lien ; l’ancienne reste active et reçoit un avis. */
export async function demanderChangement(env, { compte, nouvelle, origine, effectuer = globalThis.fetch, maintenant = Date.now() }) {
  if (!courrielValide(nouvelle)) return { ok: false, erreur: "adresse" };
  if (!(await renvoiPermis(env, compte.id, maintenant, nouvelle))) return { ok: false, erreur: "limite" };
  const stockage = creerStockage(env);
  await stockage.fixerCourrielAttente(compte.id, nouvelle);
  const resultat = await emettreLien(env, { compte, genre: "changement", adresse: nouvelle, origine, effectuer, maintenant, limiter: false });
  if (!resultat.ok) {
    await stockage.fixerCourrielAttente(compte.id, null);
    return resultat;
  }
  let avis = false;
  if (courrielValide(compte.identifiant) && fournisseurCourriel(env)) {
    avis = await envoyerCourriel(env, effectuer, [compte.identifiant], messageAvisAncienne({ nouvelle, quand: maintenant }));
  }
  await noterCompte(env, compte.id, "courriel_changement_demande", `${compte.identifiant} → ${nouvelle}${avis ? ", avis à l’ancienne adresse" : ""}`, maintenant);
  return { ok: true, mode: resultat.mode };
}

export async function annulerChangement(env, compte, maintenant = Date.now()) {
  if (!compte?.courriel_attente) return false;
  await creerStockage(env).fixerCourrielAttente(compte.id, null);
  await depot(env).invalider(compte.id, maintenant);
  await noterCompte(env, compte.id, "courriel_changement_annule", compte.courriel_attente, maintenant);
  return true;
}

/** Renvoyer le lien : nouvelle adresse en attente si elle existe, sinon l’adresse actuelle. */
export async function renvoyerLien(env, { compte, origine, effectuer, maintenant = Date.now() }) {
  if (compte.courriel_attente) {
    return emettreLien(env, { compte, genre: "changement", adresse: compte.courriel_attente, origine, effectuer, maintenant });
  }
  if (courrielConfirme(compte)) return { ok: false, erreur: "deja" };
  return emettreLien(env, { compte, genre: "inscription", origine, effectuer, maintenant });
}

/**
 * Lien cliqué. Rend { ok: true, genre, compte } ou { ok: false, erreur: "invalide" | "pris" }.
 * Le jeton est consommé avant tout effet : il ne sert qu’une fois.
 */
export async function confirmerLien(env, jeton, maintenant = Date.now()) {
  if (!formeJeton(jeton)) return { ok: false, erreur: "invalide" };
  const jetons = depot(env);
  const empreinte = await empreinteJeton(env, jeton);
  const ligne = await jetons.parEmpreinte(empreinte);
  if (!ligne || ligne.utilise_le != null || ligne.expire_le <= maintenant) return { ok: false, erreur: "invalide" };
  // Un lien de réinitialisation ne confirme pas un courriel : il ne sert que sur sa propre page.
  if (ligne.genre !== "inscription" && ligne.genre !== "changement") return { ok: false, erreur: "invalide" };
  const stockage = creerStockage(env);
  const compte = await stockage.parId(ligne.compte_id);
  if (!compte) return { ok: false, erreur: "invalide" };
  if (ligne.genre === "changement" && compte.courriel_attente !== ligne.adresse) return { ok: false, erreur: "invalide" };
  if (ligne.genre === "inscription" && compte.identifiant !== ligne.adresse) return { ok: false, erreur: "invalide" };
  if (ligne.genre === "changement") {
    const occupe = await stockage.parIdentifiant(ligne.adresse);
    if (occupe && occupe.id !== compte.id) return { ok: false, erreur: "pris" };
  }
  if (!(await jetons.consommer(empreinte, maintenant))) return { ok: false, erreur: "invalide" };
  if (ligne.genre === "changement") {
    try {
      if (!(await stockage.appliquerCourrielAttente(compte.id, ligne.adresse, maintenant))) return { ok: false, erreur: "invalide" };
    } catch (erreur) {
      if (erreur?.code === "UNIQUE" || /unique/i.test(String(erreur?.message || ""))) return { ok: false, erreur: "pris" };
      throw erreur;
    }
    await noterCompte(env, compte.id, "courriel_modifie", `${compte.identifiant} → ${ligne.adresse}, confirmé par le lien`, maintenant);
  } else {
    await stockage.confirmerCourriel(compte.id, ligne.adresse, maintenant);
    await noterCompte(env, compte.id, "courriel_confirme", ligne.adresse, maintenant);
  }
  return { ok: true, genre: ligne.genre, compte: await stockage.parId(compte.id) };
}

/**
 * Lien de réinitialisation : jeton valide, compte approuvé, même adresse. Le jeton est consommé
 * avant d’enregistrer le nouveau mot de passe (les sessions tombent par la version de session).
 * Rend { ok: true, compte } ou { ok: false, erreur: "invalide" }.
 */
export async function reinitialiserParLien(env, jeton, nouveau, maintenant = Date.now()) {
  if (!formeJeton(jeton)) return { ok: false, erreur: "invalide" };
  return appliquerReinitialisation(env, await empreinteJeton(env, jeton), nouveau, maintenant);
}

/** Code de réinitialisation : 8 caractères, 24 h, une seule fois, lié au compte (l’identifiant est demandé avec). */
export function normaliserCodeComptoir(texte) {
  const brut = String(texte ?? "").toUpperCase().replace(/[\s-]+/g, "");
  return /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/.test(brut) ? brut : "";
}

export async function emettreCodeComptoir(env, compte, maintenant = Date.now()) {
  const jetons = depot(env);
  await jetons.invalider(compte.id, maintenant);
  // Tirage sans biais : un octet au-delà du dernier multiple de 31 est rejeté.
  let code = "";
  while (code.length < 8) {
    for (const o of crypto.getRandomValues(new Uint8Array(16))) {
      if (o < 248 && code.length < 8) code += ALPHABET_CODE[o % ALPHABET_CODE.length];
    }
  }
  await jetons.inserer({
    empreinte: await empreinteJeton(env, `comptoir:${compte.id}:${code}`),
    compte_id: compte.id,
    adresse: compte.identifiant,
    genre: "comptoir",
    cree_le: maintenant,
    expire_le: maintenant + DUREE_LIEN_MS,
    lien_demo: null,
  });
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export async function reinitialiserParCode(env, { identifiant, code }, nouveau, maintenant = Date.now()) {
  const propre = normaliserCodeComptoir(code);
  if (!propre || !identifiant) return { ok: false, erreur: "invalide" };
  const compte = await creerStockage(env).parIdentifiant(identifiant);
  if (!compte) return { ok: false, erreur: "invalide" };
  return appliquerReinitialisation(env, await empreinteJeton(env, `comptoir:${compte.id}:${propre}`), nouveau, maintenant);
}

async function appliquerReinitialisation(env, empreinte, { sel, iterations, passe_hmac }, maintenant) {
  const jetons = depot(env);
  const ligne = await jetons.parEmpreinte(empreinte);
  if (!ligne || !GENRES_MOT_DE_PASSE.has(ligne.genre) || ligne.utilise_le != null || ligne.expire_le <= maintenant) return { ok: false, erreur: "invalide" };
  const stockage = creerStockage(env);
  const compte = await stockage.parId(ligne.compte_id);
  if (!compte || compte.statut !== "approuve" || compte.identifiant !== ligne.adresse) return { ok: false, erreur: "invalide" };
  if (!(await jetons.consommer(empreinte, maintenant))) return { ok: false, erreur: "invalide" };
  await stockage.changerMotDePasse(compte.id, { sel, iterations, passe_hmac });
  await noterCompte(env, compte.id, "mot_de_passe_modifie", ligne.genre === "oubli" ? "Par le lien « mot de passe oublié »" : ligne.genre === "comptoir" ? "Par le code de réinitialisation" : "Par le lien de réinitialisation", maintenant);
  return { ok: true, compte: await stockage.parId(compte.id) };
}

/**
 * Mot de passe oublié : la réponse ne dit jamais si le compte existe. Un lien part seulement à un
 * compte approuvé dont l’identifiant est un courriel (confirmé, sauf usager). Renvois limités.
 */
export async function demanderOubli(env, { adresse, origine, effectuer = globalThis.fetch, maintenant = Date.now() }) {
  if (!courrielValide(adresse)) return { ok: false };
  const compte = await creerStockage(env).parIdentifiant(adresse);
  if (!compte || compte.statut !== "approuve") return { ok: false };
  if (confirmationRequise(compte) && !courrielConfirme(compte)) return { ok: false };
  const resultat = await emettreLien(env, { compte, genre: "oubli", origine, effectuer, maintenant });
  return { ok: resultat.ok, mode: resultat.mode };
}

/** Mode démo : liens actifs par compte, pour la liste admin. */
export async function liensDemoParCompte(env, maintenant = Date.now()) {
  const sortie = new Map();
  try {
    for (const j of await depot(env).liensDemo(maintenant)) {
      if (!sortie.has(j.compte_id)) sortie.set(j.compte_id, { lien: j.lien_demo, adresse: j.adresse, expire_le: j.expire_le, genre: j.genre });
    }
  } catch {
    /* la liste reste utilisable sans les liens */
  }
  return sortie;
}
