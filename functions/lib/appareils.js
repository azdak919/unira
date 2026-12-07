/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Appareils enregistrés des comptes (NIP), côté serveur.

   Un appareil enregistré a un jeton secret de 256 bits, gardé dans son cookie (HttpOnly) ; le serveur ne
   garde que l’empreinte SHA-256 du jeton. Le NIP est vérifié avec ce secret propre à l’appareil :
   HMAC(HMAC(secret du serveur, jeton), NIP). Une base copiée ne permet donc pas de deviner un NIP,
   et un cookie volé non plus : les essais (5 au plus) sont comptés ici, pas dans le cookie.
   Un appareil révoqué ne revient jamais : le code de vérification est de nouveau demandé.

   Le journal des appareils est en ajout seulement (chaîné par empreinte ; des déclencheurs SQL
   refusent toute modification et toute suppression avant la fin de la conservation).
   Aucun renseignement d’usager n’y entre : un identifiant de compte d’intervenant, un appareil, un événement.
   Migration : tables appareils et journal_appareils telles quelles dans PostgreSQL. */

import { etatLocal } from "./etat.js";
import { identique, sha256Hex, versHex, depuisHex } from "./codec.js";
import { baseReliee } from "./stockage.js";
import { courrielValide, envoyerCourriel, fournisseurCourriel } from "./courriel.js";

export const ESSAIS_NIP_APPAREIL_MAX = 5;
export const DUREE_APPAREIL_MS = 30 * 24 * 60 * 60 * 1000;
// Conservation du journal : 12 mois, comme le journal d’audit de l’administration.
export const CONSERVATION_JOURNAL_APPAREILS_MS = 365 * 24 * 60 * 60 * 1000;
export const JOURNAL_APPAREILS_PAR_PAGE = 50;
// Un appareil révoqué ou expiré reste visible 30 jours, puis il est supprimé (son journal reste 12 mois).
export const GRACE_APPAREIL_MS = 30 * 24 * 60 * 60 * 1000;
export const GENESE = "0".repeat(64);

export const EVENEMENTS_APPAREIL = {
  appareil_enregistre: "Appareil enregistré",
  appareil_revoque: "Appareil révoqué",
  connexion_nip: "Connexion par NIP",
  double_facteur_demande: "Code de vérification demandé",
  nip_refuse: "NIP refusé",
  nip_bloque: "NIP bloqué : appareil révoqué",
  avis_envoye: "Avis de nouvel appareil envoyé",
};

export const REQUETE_APPAREILS = `CREATE TABLE IF NOT EXISTS appareils (
  id TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  organisme TEXT,
  espace TEXT NOT NULL DEFAULT 'intervenant',
  nom TEXT NOT NULL,
  type TEXT NOT NULL,
  navigateur TEXT NOT NULL,
  ville TEXT,
  jeton_hash TEXT NOT NULL,
  nip_verif TEXT NOT NULL,
  essais INTEGER NOT NULL DEFAULT 0,
  version_session INTEGER NOT NULL DEFAULT 0,
  nip_actif INTEGER NOT NULL DEFAULT 1,
  cree_le INTEGER NOT NULL,
  derniere_utilisation INTEGER,
  expire_le INTEGER NOT NULL,
  revoque_le INTEGER,
  revoque_par TEXT
)`;
export const INDEX_APPAREILS = "CREATE INDEX IF NOT EXISTS idx_appareils_compte ON appareils (compte_id, cree_le)";

export const REQUETE_JOURNAL_APPAREILS = `CREATE TABLE IF NOT EXISTS journal_appareils (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  evenement TEXT NOT NULL,
  appareil_id TEXT,
  compte_id TEXT,
  organisme TEXT,
  acteur TEXT,
  detail TEXT,
  precedent TEXT NOT NULL,
  empreinte TEXT NOT NULL
)`;
export const INDEX_JOURNAL_APPAREILS = "CREATE INDEX IF NOT EXISTS idx_journal_appareils ON journal_appareils (cree_le)";
// Pas de modification ; pas de suppression avant la fin de la conservation (la purge reste possible).
export const DECLENCHEURS_JOURNAL_APPAREILS = [
  `CREATE TRIGGER IF NOT EXISTS journal_appareils_pas_de_modification BEFORE UPDATE ON journal_appareils
   BEGIN SELECT RAISE(ABORT, 'journal_appareils : modification refusée'); END`,
  `CREATE TRIGGER IF NOT EXISTS journal_appareils_pas_de_suppression BEFORE DELETE ON journal_appareils
   WHEN OLD.cree_le > CAST(strftime('%s','now') AS INTEGER) * 1000 - ${CONSERVATION_JOURNAL_APPAREILS_MS}
   BEGIN SELECT RAISE(ABORT, 'journal_appareils : suppression refusée avant la fin de la conservation'); END`,
];

const PREPARES = new WeakSet();

async function assurer(db) {
  if (PREPARES.has(db)) return;
  await db.prepare(REQUETE_APPAREILS).run();
  await db.prepare(REQUETE_JOURNAL_APPAREILS).run();
  for (const requete of [INDEX_APPAREILS, INDEX_JOURNAL_APPAREILS, ...DECLENCHEURS_JOURNAL_APPAREILS]) {
    try {
      await db.prepare(requete).run();
    } catch {
      // Index et déclencheurs : leur absence ne bloque pas la connexion ; la migration Wrangler les pose.
    }
  }
  PREPARES.add(db);
}

function propre(valeur, max) {
  return [...String(valeur ?? "").replace(/[\u0000-\u001f]/g, "").trim()].slice(0, max).join("");
}

function octets(texte) {
  return new TextEncoder().encode(texte);
}

async function hmacHexAvec(cleBrute, texte) {
  const cle = await crypto.subtle.importKey("raw", cleBrute, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return versHex(new Uint8Array(await crypto.subtle.sign("HMAC", cle, octets(texte))));
}

/** Secret propre à l’appareil : dérivé du secret du serveur et du jeton de l’appareil. */
async function verificateurNip(cleServeur, jeton, id, nip) {
  const cleAppareil = depuisHex(await hmacHexAvec(cleServeur, `appareil-v2.${jeton}`));
  return hmacHexAvec(cleAppareil, `nip-v2.${id}.${nip}`);
}

export function formeJetonAppareil(valeur) {
  return typeof valeur === "string" && /^[A-Za-z0-9_-]{40,60}$/.test(valeur);
}

export function formeIdAppareil(valeur) {
  return typeof valeur === "string" && /^[A-Za-z0-9_-]{16,40}$/.test(valeur);
}

function aleatoireB64(taille) {
  const o = crypto.getRandomValues(new Uint8Array(taille));
  let s = "";
  for (const x of o) s += String.fromCharCode(x);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/* ---------- Description de l’appareil (sans service externe) ---------- */

export function decrireAppareil(userAgent = "") {
  const ua = String(userAgent);
  let type = "Ordinateur";
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) type = "Tablette";
  else if (/iPhone|Android.*Mobile|Mobile/i.test(ua)) type = "Téléphone";
  let navigateur = "Navigateur inconnu";
  if (/Edg\//.test(ua)) navigateur = "Edge";
  else if (/OPR\/|Opera/.test(ua)) navigateur = "Opera";
  else if (/Firefox\/|FxiOS/.test(ua)) navigateur = "Firefox";
  else if (/Chrome\/|CriOS/.test(ua)) navigateur = "Chrome";
  else if (/Safari\//.test(ua)) navigateur = "Safari";
  let systeme = "";
  if (/Android/i.test(ua)) systeme = "Android";
  else if (/iPhone|iPad|iPod/.test(ua)) systeme = "iOS";
  else if (/Windows/.test(ua)) systeme = "Windows";
  else if (/Mac OS X|Macintosh/.test(ua)) systeme = "macOS";
  else if (/Linux/.test(ua)) systeme = "Linux";
  const nom = `${type}${systeme ? ` ${systeme}` : ""}, ${navigateur}`;
  return { type, navigateur, systeme, nom };
}

/** Ville approximative fournie par Cloudflare avec la requête (request.cf) : aucun service externe. */
export function villeApproximative(request) {
  const cf = request?.cf;
  const ville = propre(cf?.city, 60);
  if (!ville) return "";
  const region = propre(cf?.region, 40);
  return region ? `${ville}, ${region}` : ville;
}

export function formaterQuebec(quand) {
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(quand));
}

/* ---------- Stockage : D1 si la base est reliée, sinon mémoire (démo et tests) ---------- */

function colonnesAppareil(l) {
  return {
    id: String(l.id),
    compte_id: String(l.compte_id),
    organisme: l.organisme ? String(l.organisme) : "",
    espace: l.espace === "membre" ? "membre" : "intervenant",
    nom: String(l.nom),
    type: String(l.type),
    navigateur: String(l.navigateur),
    ville: l.ville ? String(l.ville) : "",
    jeton_hash: String(l.jeton_hash),
    nip_verif: String(l.nip_verif),
    essais: Number(l.essais) || 0,
    version_session: Number(l.version_session) || 0,
    nip_actif: Number(l.nip_actif) === 0 ? 0 : 1,
    cree_le: Number(l.cree_le),
    derniere_utilisation: l.derniere_utilisation == null ? null : Number(l.derniere_utilisation),
    expire_le: Number(l.expire_le),
    revoque_le: l.revoque_le == null ? null : Number(l.revoque_le),
    revoque_par: l.revoque_par ? String(l.revoque_par) : "",
  };
}

async function lireUn(env, id) {
  if (!formeIdAppareil(id)) return null;
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    const l = await db.prepare("SELECT * FROM appareils WHERE id = ?").bind(id).first();
    return l ? colonnesAppareil(l) : null;
  }
  const r = etatLocal(env).appareils.get(id);
  return r ? { ...r } : null;
}

async function ecrire(env, appareil, champs) {
  const noms = Object.keys(champs);
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    await db.prepare(`UPDATE appareils SET ${noms.map((n) => `${n} = ?`).join(", ")} WHERE id = ?`)
      .bind(...noms.map((n) => champs[n]), appareil.id).run();
    return;
  }
  const r = etatLocal(env).appareils.get(appareil.id);
  if (r) Object.assign(r, champs);
}

/* ---------- Journal en ajout seulement ---------- */

export async function noterAppareil(env, evenement, { appareil = null, compteId = "", organisme = "", acteur = "", detail = "", maintenant = Date.now() } = {}) {
  if (!EVENEMENTS_APPAREIL[evenement]) return;
  const entree = {
    id: crypto.randomUUID(),
    cree_le: maintenant,
    evenement,
    appareil_id: appareil?.id || "",
    compte_id: String(compteId || appareil?.compte_id || ""),
    organisme: propre(organisme || appareil?.organisme || "", 120),
    acteur: propre(acteur, 80),
    detail: propre(detail, 160),
  };
  const calcul = (precedent) => sha256Hex(JSON.stringify([precedent, entree.id, entree.cree_le, entree.evenement, entree.appareil_id, entree.compte_id, entree.acteur, entree.detail]));
  try {
    if (baseReliee(env)) {
      const db = env.UNIRA_DB;
      await assurer(db);
      const dernier = await db.prepare("SELECT empreinte FROM journal_appareils ORDER BY rowid DESC LIMIT 1").first();
      const precedent = dernier?.empreinte || GENESE;
      const empreinte = await calcul(precedent);
      await db.prepare("INSERT INTO journal_appareils (id, cree_le, evenement, appareil_id, compte_id, organisme, acteur, detail, precedent, empreinte) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(entree.id, entree.cree_le, entree.evenement, entree.appareil_id, entree.compte_id, entree.organisme, entree.acteur, entree.detail, precedent, empreinte).run();
      return;
    }
    const liste = etatLocal(env).journalAppareils;
    const precedent = liste.length ? liste[liste.length - 1].empreinte : GENESE;
    liste.push(Object.freeze({ ...entree, precedent, empreinte: await calcul(precedent) }));
  } catch {
    // Le journal ne bloque jamais la connexion de la personne.
  }
}

function filtreJournal(filtres = {}) {
  const conditions = [];
  const valeurs = [];
  if (filtres.evenement && EVENEMENTS_APPAREIL[filtres.evenement]) { conditions.push("evenement = ?"); valeurs.push(filtres.evenement); }
  if (filtres.compte) { conditions.push("compte_id = ?"); valeurs.push(String(filtres.compte)); }
  if (filtres.appareil) { conditions.push("appareil_id = ?"); valeurs.push(String(filtres.appareil)); }
  if (filtres.organisme) { conditions.push("organisme = ?"); valeurs.push(String(filtres.organisme)); }
  if (Number.isFinite(filtres.depuis)) { conditions.push("cree_le >= ?"); valeurs.push(filtres.depuis); }
  if (Number.isFinite(filtres.jusqua)) { conditions.push("cree_le <= ?"); valeurs.push(filtres.jusqua); }
  return { conditions, valeurs };
}

/** Lecture du journal, du plus récent au plus ancien. `organisme` borne ce que voit un organisme. */
export async function lireJournalAppareils(env, filtres = {}, { limite = JOURNAL_APPAREILS_PAR_PAGE, decalage = 0 } = {}) {
  const { conditions, valeurs } = filtreJournal(filtres);
  try {
    if (baseReliee(env)) {
      const db = env.UNIRA_DB;
      await assurer(db);
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const r = await db.prepare(`SELECT id, cree_le, evenement, appareil_id, compte_id, organisme, acteur, detail FROM journal_appareils ${where} ORDER BY cree_le DESC, id DESC LIMIT ? OFFSET ?`)
        .bind(...valeurs, limite, decalage).all();
      return (r?.results ?? []).map((l) => ({ ...l, cree_le: Number(l.cree_le) }));
    }
    const ok = (l) => (!filtres.evenement || l.evenement === filtres.evenement)
      && (!filtres.compte || l.compte_id === String(filtres.compte))
      && (!filtres.appareil || l.appareil_id === String(filtres.appareil))
      && (!filtres.organisme || l.organisme === String(filtres.organisme))
      && (!Number.isFinite(filtres.depuis) || l.cree_le >= filtres.depuis)
      && (!Number.isFinite(filtres.jusqua) || l.cree_le <= filtres.jusqua);
    return etatLocal(env).journalAppareils.filter(ok).slice().reverse().slice(decalage, decalage + limite)
      .map(({ id, cree_le, evenement, appareil_id, compte_id, organisme, acteur, detail }) => ({ id, cree_le, evenement, appareil_id, compte_id, organisme, acteur, detail }));
  } catch {
    return [];
  }
}

/** Efface les entrées du journal plus vieilles que la conservation (12 mois) et les appareils révoqués ou expirés depuis 30 jours. */
export async function purgerJournalAppareils(env, maintenant = Date.now()) {
  const limite = maintenant - CONSERVATION_JOURNAL_APPAREILS_MS;
  try {
    if (baseReliee(env)) {
      const db = env.UNIRA_DB;
      await assurer(db);
      await db.prepare("DELETE FROM journal_appareils WHERE cree_le < ?").bind(limite).run();
      await db.prepare("DELETE FROM appareils WHERE COALESCE(revoque_le, expire_le) < ?").bind(maintenant - GRACE_APPAREIL_MS).run();
      return;
    }
    const liste = etatLocal(env).journalAppareils;
    const gardees = liste.filter((l) => l.cree_le >= limite);
    liste.length = 0;
    liste.push(...gardees);
    const appareils = etatLocal(env).appareils;
    for (const [id, a] of appareils) if ((a.revoque_le ?? a.expire_le) < maintenant - GRACE_APPAREIL_MS) appareils.delete(id);
  } catch {
    // La purge reprend à la prochaine écriture.
  }
}

const guillemets = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
// Une cellule qui commence par = + - @ serait lue comme une formule : on la neutralise.
const cellule = (v) => guillemets(/^[=+\-@\t\r]/.test(String(v ?? "")) ? `'${v}` : v);

/** Export CSV du journal pour un audit : mêmes colonnes que l’écran, dates en heure du Québec. */
export function csvJournalAppareils(entrees, noms = new Map()) {
  const lignes = [["Date (heure du Québec)", "Événement", "Appareil", "Compte", "Nom du compte", "Organisme", "Acteur", "Détail"].map(guillemets).join(",")];
  for (const e of entrees) {
    lignes.push([formaterQuebec(e.cree_le), EVENEMENTS_APPAREIL[e.evenement] || e.evenement, e.appareil_id, e.compte_id, noms.get(e.compte_id) || "", e.organisme, e.acteur, e.detail].map(cellule).join(","));
  }
  return `\ufeff${lignes.join("\r\n")}\r\n`;
}

/* ---------- Appareils ---------- */

/** Enregistre un appareil après un code de vérification valide. Renvoie l’appareil et le jeton à poser dans le cookie. */
export async function creerAppareil(env, { cleServeur, compte, espace, nip, userAgent = "", ville = "", maintenant = Date.now() }) {
  const id = aleatoireB64(16);
  const jeton = aleatoireB64(32);
  const decrit = decrireAppareil(userAgent);
  const ligne = colonnesAppareil({
    id,
    compte_id: compte.id,
    organisme: compte.organisme || "",
    espace,
    nom: decrit.nom,
    type: decrit.type,
    navigateur: decrit.navigateur,
    ville,
    jeton_hash: await sha256Hex(`jeton-appareil.${jeton}`),
    nip_verif: await verificateurNip(cleServeur, jeton, id, nip),
    essais: 0,
    version_session: compte.version_session || 0,
    nip_actif: 1,
    cree_le: maintenant,
    derniere_utilisation: maintenant,
    expire_le: maintenant + DUREE_APPAREIL_MS,
    revoque_le: null,
    revoque_par: "",
  });
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    await db.prepare("INSERT INTO appareils (id, compte_id, organisme, espace, nom, type, navigateur, ville, jeton_hash, nip_verif, essais, version_session, nip_actif, cree_le, derniere_utilisation, expire_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?)")
      .bind(ligne.id, ligne.compte_id, ligne.organisme, ligne.espace, ligne.nom, ligne.type, ligne.navigateur, ligne.ville, ligne.jeton_hash, ligne.nip_verif, ligne.version_session, ligne.cree_le, ligne.derniere_utilisation, ligne.expire_le).run();
  } else {
    etatLocal(env).appareils.set(id, ligne);
  }
  await noterAppareil(env, "appareil_enregistre", { appareil: ligne, acteur: compte.id, detail: `${ligne.nom}${ville ? `, ${ville}` : ""}`, maintenant });
  // Conservation : le ménage se fait ici, à chaque nouvel appareil, sans tâche planifiée.
  await purgerJournalAppareils(env, maintenant);
  return { appareil: ligne, jeton };
}

export function valeurCookieAppareil(appareil, jeton) {
  return `v2.${appareil.id}.${jeton}`;
}

export function lireValeurCookieAppareil(valeur) {
  const m = /^v2\.([A-Za-z0-9_-]{16,40})\.([A-Za-z0-9_-]{40,60})$/.exec(String(valeur ?? ""));
  return m ? { id: m[1], jeton: m[2] } : null;
}

/** L’appareil de ce cookie, s’il existe, n’est ni révoqué ni échu et que le jeton correspond. Sinon null. */
export async function appareilDuJeton(env, { id, jeton }, maintenant = Date.now()) {
  if (!formeIdAppareil(id) || !formeJetonAppareil(jeton)) return null;
  const appareil = await lireUn(env, id);
  if (!appareil || appareil.revoque_le || appareil.expire_le <= maintenant || !appareil.nip_actif) return null;
  const attendu = await sha256Hex(`jeton-appareil.${jeton}`);
  if (!identique(octets(attendu), octets(appareil.jeton_hash))) return null;
  return appareil;
}

/** Vérifie le NIP avec le secret de l’appareil. Compte les essais ici ; au 5e échec, l’appareil est révoqué. */
export async function verifierNipAppareil(env, { cleServeur, appareil, jeton, nip, maintenant = Date.now() }) {
  const attendu = await verificateurNip(cleServeur, jeton, appareil.id, String(nip ?? ""));
  const bon = /^[0-9]{6}$/.test(String(nip ?? "")) && identique(octets(attendu), octets(appareil.nip_verif));
  if (bon) {
    await ecrire(env, appareil, { essais: 0, derniere_utilisation: maintenant });
    return { ok: true, restants: ESSAIS_NIP_APPAREIL_MAX };
  }
  const essais = appareil.essais + 1;
  if (essais >= ESSAIS_NIP_APPAREIL_MAX) {
    await ecrire(env, appareil, { essais, nip_actif: 0, revoque_le: maintenant, revoque_par: "système" });
    await noterAppareil(env, "nip_bloque", { appareil, acteur: "système", detail: `${ESSAIS_NIP_APPAREIL_MAX} NIP refusés`, maintenant });
    return { ok: false, bloque: true, restants: 0 };
  }
  await ecrire(env, appareil, { essais });
  await noterAppareil(env, "nip_refuse", { appareil, acteur: appareil.compte_id, detail: `${ESSAIS_NIP_APPAREIL_MAX - essais} essai${ESSAIS_NIP_APPAREIL_MAX - essais > 1 ? "s" : ""} restant${ESSAIS_NIP_APPAREIL_MAX - essais > 1 ? "s" : ""}`, maintenant });
  return { ok: false, bloque: false, restants: ESSAIS_NIP_APPAREIL_MAX - essais };
}

/** Révoque un appareil (idempotent). `par` : le compte de la personne ou de l’administrateur qui le fait. */
export async function revoquerAppareil(env, id, par, { motif = "", maintenant = Date.now() } = {}) {
  const appareil = await lireUn(env, id);
  if (!appareil) return false;
  if (appareil.revoque_le) return true;
  await ecrire(env, appareil, { nip_actif: 0, revoque_le: maintenant, revoque_par: propre(par, 80) });
  await noterAppareil(env, "appareil_revoque", { appareil, acteur: par, detail: motif, maintenant });
  return true;
}

export async function lireAppareil(env, id) {
  return lireUn(env, id);
}

/** Registre : les appareils d’un compte, ou d’un organisme (seulement les siens), ou tous (administration). */
export async function listerAppareils(env, { compte = "", organisme = "", tous = false } = {}) {
  if (!compte && !organisme && !tous) return [];
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    const conditions = [];
    const valeurs = [];
    if (compte) { conditions.push("compte_id = ?"); valeurs.push(compte); }
    if (organisme) { conditions.push("organisme = ?"); valeurs.push(organisme); }
    const r = await db.prepare(`SELECT * FROM appareils ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""} ORDER BY cree_le DESC LIMIT 500`).bind(...valeurs).all();
    return (r?.results ?? []).map(colonnesAppareil);
  }
  return [...etatLocal(env).appareils.values()]
    .filter((a) => (!compte || a.compte_id === compte) && (!organisme || a.organisme === organisme))
    .sort((x, y) => y.cree_le - x.cree_le).map((a) => ({ ...a }));
}

export function etatAppareil(appareil, maintenant = Date.now()) {
  if (appareil.revoque_le) return "revoque";
  if (appareil.expire_le <= maintenant) return "expire";
  return "actif";
}

/** Le NIP compte comme second facteur seulement pour un intervenant (pas un administrateur) sur un appareil enregistré valide. */
export function nipRemplaceCode(compte, appareil) {
  if (!compte || !appareil || compte.admin) return false;
  if ((compte.version_session || 0) !== (appareil.version_session || 0)) return false;
  if (compte.role !== "intervenant" && compte.role !== "organisme") return false;
  return !appareil.revoque_le && appareil.nip_actif === 1 && appareil.compte_id === compte.id;
}

/* ---------- Avis de nouvel appareil ---------- */

const echapperHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Le lien « Ce n’était pas moi » mène à la page des appareils, après connexion : il ne révoque rien tout seul. */
export function messageNouvelAppareil({ appareil, quand, origine }) {
  const lien = `${String(origine).replace(/\/$/, "")}/compte/appareils?nouveau=${encodeURIComponent(appareil.id)}`;
  const lignes = [
    `Appareil : ${String(appareil.nom).split(", ")[0]}`,
    `Navigateur : ${appareil.navigateur}`,
    `Date et heure : ${formaterQuebec(quand)} (heure du Québec)`,
    ...(appareil.ville ? [`Lieu approximatif : ${appareil.ville}`] : []),
  ];
  const sujet = "Unira : un nouvel appareil a été enregistré sur votre compte";
  const texte = `Bonjour,\n\nUn appareil vient d’être enregistré pour ouvrir Unira avec un NIP.\n\n${lignes.join("\n")}\n\nSi c’est bien vous, il n’y a rien à faire.\nSi ce n’était pas vous, connectez-vous puis révoquez l’appareil (le lien demande votre mot de passe et votre code) :\n${lien}\n`;
  const html = `<p>Bonjour,</p><p>Un appareil vient d’être enregistré pour ouvrir Unira avec un NIP.</p><ul>${lignes.map((l) => `<li>${echapperHtml(l)}</li>`).join("")}</ul><p>Si c’est bien vous, il n’y a rien à faire.</p><p><a href="${echapperHtml(lien)}">Ce n’était pas moi</a><br><small>Le lien vous demande de vous connecter avant de révoquer l’appareil.</small></p>`;
  return { sujet, texte, html };
}

/** Avis « nouvel appareil ». Dans la démo (réglage AVIS_APPAREIL_REEL absent), l’avis va dans la boîte de démo,
 *  consultable par l’administration, et jamais à une vraie adresse. */
export async function avertirNouvelAppareil(env, effectuer, { compte, appareil, origine, maintenant = Date.now() }) {
  const message = messageNouvelAppareil({ appareil, quand: maintenant, origine });
  const reel = String(env?.AVIS_APPAREIL_REEL ?? "") === "1";
  let envoye = false;
  if (reel && courrielValide(compte?.identifiant) && fournisseurCourriel(env)) {
    envoye = await envoyerCourriel(env, effectuer || globalThis.fetch, [compte.identifiant], message).catch(() => false);
  }
  if (!envoye) {
    const boite = etatLocal(env).avisAppareils;
    boite.push({ cree_le: maintenant, compte_id: compte.id, appareil_id: appareil.id, sujet: message.sujet, texte: message.texte });
    if (boite.length > 50) boite.splice(0, boite.length - 50);
  }
  await noterAppareil(env, "avis_envoye", { appareil, acteur: "système", detail: envoye ? "courriel" : "boîte de démo", maintenant });
  return { envoye, message };
}

/** Vérifie la chaîne d’empreintes du journal (détecte une entrée retirée ou changée). Renvoie { ok, entrees, rompueA }. */
export async function verifierChaineJournalAppareils(env) {
  let lignes;
  if (baseReliee(env)) {
    const db = env.UNIRA_DB;
    await assurer(db);
    lignes = (await db.prepare("SELECT * FROM journal_appareils ORDER BY rowid").all())?.results ?? [];
  } else {
    lignes = etatLocal(env).journalAppareils;
  }
  let precedent = null;
  for (const [i, e] of lignes.entries()) {
    const attendu = await sha256Hex(JSON.stringify([e.precedent, e.id, Number(e.cree_le), e.evenement, e.appareil_id || "", e.compte_id || "", e.acteur || "", e.detail || ""]));
    if (attendu !== e.empreinte) return { ok: false, entrees: lignes.length, rompueA: i };
    // Après une purge, la première entrée gardée ouvre la chaîne : on ne la compare à rien.
    if (precedent !== null && e.precedent !== precedent) return { ok: false, entrees: lignes.length, rompueA: i };
    precedent = e.empreinte;
  }
  return { ok: true, entrees: lignes.length, rompueA: -1 };
}
