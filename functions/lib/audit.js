/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Journal d’audit de l’administration : qui a modifié quoi, quand, avec les valeurs avant et après.
   Seuls les champs modifiés sont gardés. Jamais de mot de passe, de secret ni de jeton.
   Conservation : 12 mois. Un compte supprimé perd son nom et son courriel ici aussi.
   Migration : table audit_admin telle quelle dans PostgreSQL (avant et apres en jsonb). */

import { etatLocal } from "./etat.js";
import { masquerSecrets } from "./journal.js";
import { modeStockageAdmin } from "./migration-admin.js";

export const CONSERVATION_AUDIT_MS = 365 * 24 * 60 * 60 * 1000;
export const AUDIT_PAR_PAGE = 25;
export const VALEUR_EFFACEE = "(compte supprimé)";

export const ACTIONS_AUDIT = {
  modifier_compte: "Compte modifié",
  approuver: "Compte approuvé",
  refuser: "Demande refusée",
  revoquer: "Compte révoqué",
  reactiver: "Compte réactivé",
  reapprouver: "Compte réactivé",
  role: "Rôle modifié",
  donner_admin: "Rôle d’administrateur accordé",
  retirer_admin: "Rôle d’administrateur retiré",
  reinitialiser_acces: "Accès réinitialisé",
  reinitialiser_comptoir: "Accès réinitialisé (code de comptoir)",
  supprimer_compte: "Compte supprimé",
  creer_lien: "Lien temporaire créé",
  revoquer_lien: "Lien temporaire révoqué",
  enregistrer_reglages: "Réglages modifiés",
  reinitialiser_reglages: "Réglages rétablis",
  supprimer_signalement: "Signalement supprimé",
  traiter_signalement: "Signalement marqué traité",
  rouvrir_signalement: "Signalement remis à traiter",
  purger_liens: "Liens anciens purgés",
  enregistrer_cycle: "Délais d’inactivité modifiés",
  desactivation_inactivite: "Désactivé faute d’utilisation",
  suppression_automatique: "Supprimé par le cycle de vie",
};

export const ENTITES_AUDIT = { compte: "Compte", lien: "Lien temporaire", reglages: "Réglages", signalement: "Signalement" };

// Libellés des champs suivis, pour l’affichage et l’export.
export const CHAMPS_AUDIT = {
  nom: "Nom",
  identifiant: "Identifiant",
  role: "Rôle",
  statut: "Statut",
  admin: "Administrateur",
  double_authentification: "Double authentification",
  courriel_confirme: "Courriel confirmé",
  courriel_en_attente: "Nouveau courriel à confirmer",
  acces: "Accès",
  libelle: "Libellé",
  expiration: "Expiration",
  etat: "État",
  description: "Description",
  bandeau_actif: "Bandeau affiché",
  bandeau_texte: "Texte du bandeau",
  inscriptions_ouvertes: "Demandes de compte ouvertes",
  module_messagerie: "Module Messagerie",
  module_documents: "Module Documents",
  module_demandes: "Module Demandes",
  module_formulaires: "Module Formulaires",
  supprimes: "Éléments supprimés",
  rappel_jours: "Rappel (jours)",
  desactivation_jours: "Désactivation (jours)",
  archivage_mois: "Suppression (mois)",
};

export const REQUETE_AUDIT = `CREATE TABLE IF NOT EXISTS audit_admin (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  auteur TEXT NOT NULL,
  action TEXT NOT NULL,
  entite TEXT NOT NULL,
  entite_id TEXT,
  libelle TEXT,
  avant TEXT,
  apres TEXT
)`;
export const INDEX_AUDIT = "CREATE INDEX IF NOT EXISTS idx_audit_cree ON audit_admin (cree_le)";

/** Ne garde que les champs qui changent. Retourne null si rien ne change. */
export function difference(avant, apres) {
  const a = avant || {};
  const b = apres || {};
  const cles = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((cle) => JSON.stringify(a[cle]) !== JSON.stringify(b[cle]));
  if (!cles.length) return null;
  const garder = (objet) => (objet ? Object.fromEntries(cles.filter((cle) => cle in objet).map((cle) => [cle, objet[cle]])) : null);
  return { avant: garder(avant), apres: garder(apres) };
}

function texte(valeur, max) {
  return [...String(valeur ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim()].slice(0, max).join("");
}

function normaliser(ligne) {
  const lire = (brut) => {
    if (brut == null || brut === "") return null;
    try { return JSON.parse(brut); } catch { return null; }
  };
  return {
    id: String(ligne.id),
    cree_le: Number(ligne.cree_le),
    auteur: String(ligne.auteur ?? ""),
    action: String(ligne.action ?? ""),
    entite: String(ligne.entite ?? ""),
    entite_id: ligne.entite_id == null ? "" : String(ligne.entite_id),
    libelle: ligne.libelle == null ? "" : String(ligne.libelle),
    avant: typeof ligne.avant === "string" || ligne.avant == null ? lire(ligne.avant) : ligne.avant,
    apres: typeof ligne.apres === "string" || ligne.apres == null ? lire(ligne.apres) : ligne.apres,
  };
}

function filtrer(liste, f) {
  return liste.filter((l) => (!f.auteur || l.auteur === f.auteur)
    && (!f.action || l.action === f.action)
    && (!f.entite || l.entite === f.entite)
    && (!f.du || l.cree_le >= f.du)
    && (!f.au || l.cree_le < f.au));
}

function auditMemoire(liste) {
  return {
    async ajouter(ligne, limite) {
      liste.push(ligne);
      for (let i = liste.length - 1; i >= 0; i -= 1) if (liste[i].cree_le < limite) liste.splice(i, 1);
    },
    async lister(f, decalage, nombre) {
      const tries = filtrer(liste, f).sort((a, b) => b.cree_le - a.cree_le || b.id.localeCompare(a.id));
      return { lignes: tries.slice(decalage, decalage + nombre).map(normaliser), total: tries.length };
    },
    async auteurs() {
      return [...new Set(liste.map((l) => l.auteur))].sort((a, b) => a.localeCompare(b, "fr-CA"));
    },
    async parEntite(entiteId) {
      return liste.filter((l) => l.entite_id === entiteId);
    },
    async remplacer(id, avant, apres, libelle) {
      const ligne = liste.find((l) => l.id === id);
      if (ligne) Object.assign(ligne, { avant, apres, libelle });
    },
  };
}

function auditD1(db) {
  let pret = null;
  const assurer = () => {
    pret ||= (async () => {
      await db.prepare(REQUETE_AUDIT).run();
      try { await db.prepare(INDEX_AUDIT).run(); } catch { /* l’index accélère seulement */ }
    })().catch((erreur) => { pret = null; throw erreur; });
    return pret;
  };
  const clauses = (f) => {
    const morceaux = [];
    const params = [];
    if (f.auteur) { morceaux.push("auteur = ?"); params.push(f.auteur); }
    if (f.action) { morceaux.push("action = ?"); params.push(f.action); }
    if (f.entite) { morceaux.push("entite = ?"); params.push(f.entite); }
    if (f.du) { morceaux.push("cree_le >= ?"); params.push(f.du); }
    if (f.au) { morceaux.push("cree_le < ?"); params.push(f.au); }
    return { where: morceaux.length ? `WHERE ${morceaux.join(" AND ")}` : "", params };
  };
  return {
    async ajouter(ligne, limite) {
      await assurer();
      await db.prepare("INSERT INTO audit_admin (id, cree_le, auteur, action, entite, entite_id, libelle, avant, apres) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(ligne.id, ligne.cree_le, ligne.auteur, ligne.action, ligne.entite, ligne.entite_id || null, ligne.libelle || null, ligne.avant, ligne.apres).run();
      await db.prepare("DELETE FROM audit_admin WHERE cree_le < ?").bind(limite).run();
    },
    async lister(f, decalage, nombre) {
      await assurer();
      const { where, params } = clauses(f);
      const total = await db.prepare(`SELECT COUNT(*) AS n FROM audit_admin ${where}`).bind(...params).first();
      const lignes = await db.prepare(`SELECT id, cree_le, auteur, action, entite, entite_id, libelle, avant, apres FROM audit_admin ${where} ORDER BY cree_le DESC, id DESC LIMIT ? OFFSET ?`)
        .bind(...params, nombre, decalage).all();
      return { lignes: (lignes?.results ?? []).map(normaliser), total: Number(total?.n ?? 0) };
    },
    async auteurs() {
      await assurer();
      const r = await db.prepare("SELECT DISTINCT auteur FROM audit_admin ORDER BY auteur").all();
      return (r?.results ?? []).map((l) => String(l.auteur));
    },
    async parEntite(entiteId) {
      await assurer();
      const r = await db.prepare("SELECT id, avant, apres, libelle FROM audit_admin WHERE entite_id = ?").bind(entiteId).all();
      return r?.results ?? [];
    },
    async remplacer(id, avant, apres, libelle) {
      await db.prepare("UPDATE audit_admin SET avant = ?, apres = ?, libelle = ? WHERE id = ?").bind(avant, apres, libelle, id).run();
    },
  };
}

async function depot(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return auditD1(env.UNIRA_DB);
  const etat = etatLocal(env);
  etat.audit ||= [];
  return auditMemoire(etat.audit);
}

/** Enregistre une modification. Ne bloque jamais l’action : une erreur d’écriture est ignorée. */
export async function noterAudit(env, { auteur, action, entite, entiteId = "", libelle = "", avant = null, apres = null }, maintenant = Date.now()) {
  if (!ACTIONS_AUDIT[action] || !ENTITES_AUDIT[entite]) return false;
  const ecart = avant || apres ? difference(avant, apres) : null;
  // Réinitialisation : rien de visible ne change, mais le geste compte.
  const changements = ecart || (action.startsWith("reinitialiser") ? { avant: null, apres: { acces: "réinitialisé" } } : null);
  if (!changements) return false;
  const serialiser = (objet) => (objet ? masquerSecrets(JSON.stringify(objet), env) : null);
  try {
    await (await depot(env)).ajouter({
      id: crypto.randomUUID(),
      cree_le: maintenant,
      auteur: texte(auteur, 120) || "Inconnu",
      action,
      entite,
      entite_id: texte(entiteId, 80),
      libelle: masquerSecrets(texte(libelle, 160), env),
      avant: serialiser(changements.avant),
      apres: serialiser(changements.apres),
    }, maintenant - CONSERVATION_AUDIT_MS);
    return true;
  } catch {
    return false;
  }
}

/** Filtres reçus dans l’adresse, validés. Dates « AAAA-MM-JJ », heure de Montréal approximée en UTC−5. */
export function filtresAudit(params, auteursConnus = []) {
  const date = (valeur) => (/^\d{4}-\d{2}-\d{2}$/.test(String(valeur ?? "")) ? Date.parse(`${valeur}T05:00:00Z`) : 0);
  const auteur = String(params.get("auteur") ?? "");
  const action = String(params.get("action") ?? "");
  const entite = String(params.get("entite") ?? "");
  const du = date(params.get("du"));
  const auBrut = date(params.get("au"));
  const page = Math.max(1, Math.min(10_000, Number.parseInt(params.get("page") ?? "1", 10) || 1));
  return {
    auteur: auteursConnus.includes(auteur) ? auteur : "",
    action: ACTIONS_AUDIT[action] ? action : "",
    entite: ENTITES_AUDIT[entite] ? entite : "",
    du: du || 0,
    au: auBrut ? auBrut + 24 * 60 * 60 * 1000 : 0,
    duTexte: du ? String(params.get("du")) : "",
    auTexte: auBrut ? String(params.get("au")) : "",
    page,
  };
}

/** Une page d’audit : { lignes, total, page, pages, auteurs }, ou { erreur: true }. */
export async function lireAudit(env, params, { tout = false } = {}) {
  try {
    const stock = await depot(env);
    const auteurs = await stock.auteurs();
    const f = filtresAudit(params, auteurs);
    const nombre = tout ? 10_000 : AUDIT_PAR_PAGE;
    const premier = await stock.lister(f, tout ? 0 : (f.page - 1) * nombre, nombre);
    const pages = Math.max(1, Math.ceil(premier.total / AUDIT_PAR_PAGE));
    if (!tout && f.page > pages) {
      f.page = pages;
      return { ...(await stock.lister(f, (pages - 1) * nombre, nombre)), page: pages, pages, auteurs, filtres: f };
    }
    return { ...premier, page: f.page, pages, auteurs, filtres: f };
  } catch {
    return { erreur: true, lignes: [], total: 0, page: 1, pages: 1, auteurs: [], filtres: filtresAudit(new URLSearchParams()) };
  }
}

/** Compte supprimé : son nom et son courriel disparaissent aussi de l’audit. */
export async function effacerCompteAudit(env, compte) {
  const valeurs = [compte.nom, compte.identifiant, compte.courriel_attente].map((v) => String(v ?? "").trim()).filter((v) => v.length >= 3);
  try {
    const stock = await depot(env);
    for (const ligne of await stock.parEntite(String(compte.id))) {
      const nettoyer = (brut) => {
        if (brut == null) return null;
        let s = typeof brut === "string" ? brut : JSON.stringify(brut);
        for (const v of valeurs) s = s.split(JSON.stringify(v).slice(1, -1)).join(VALEUR_EFFACEE);
        return s;
      };
      await stock.remplacer(ligne.id, nettoyer(ligne.avant), nettoyer(ligne.apres), VALEUR_EFFACEE);
    }
  } catch {
    // L’audit ne doit jamais bloquer la suppression.
  }
}

function celluleCsv(valeur) {
  let s = String(valeur ?? "");
  // Pas de formule exécutée à l’ouverture dans un tableur.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function decrireValeur(cle, valeur) {
  if (valeur === true) return "oui";
  if (valeur === false) return "non";
  if (valeur == null || valeur === "") return "—";
  // « 2026-12-18 02:42 UTC » (expiration d’un lien) : lu à l’heure de Montréal, comme le reste de la page.
  const utc = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC$/.exec(String(valeur));
  if (utc) {
    return new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" })
      .format(new Date(`${utc[1]}T${utc[2]}:00Z`));
  }
  return String(valeur);
}

export function lignesChangements(ligne) {
  const cles = [...new Set([...Object.keys(ligne.avant || {}), ...Object.keys(ligne.apres || {})])];
  return cles.map((cle) => ({
    champ: CHAMPS_AUDIT[cle] || cle,
    avant: ligne.avant ? decrireValeur(cle, ligne.avant[cle]) : "—",
    apres: ligne.apres ? decrireValeur(cle, ligne.apres[cle]) : "—",
  }));
}

export function auditEnCsv(lignes) {
  const date = new Intl.DateTimeFormat("fr-CA", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Toronto" });
  const entete = ["Date", "Auteur", "Action", "Élément", "Identifiant interne", "Champ", "Avant", "Après"];
  const sortie = [entete.map(celluleCsv).join(",")];
  for (const ligne of lignes) {
    const changements = lignesChangements(ligne);
    for (const c of changements.length ? changements : [{ champ: "", avant: "", apres: "" }]) {
      sortie.push([
        date.format(new Date(ligne.cree_le)), ligne.auteur, ACTIONS_AUDIT[ligne.action] || ligne.action,
        `${ENTITES_AUDIT[ligne.entite] || ligne.entite}${ligne.libelle ? ` : ${ligne.libelle}` : ""}`, ligne.entite_id, c.champ, c.avant, c.apres,
      ].map(celluleCsv).join(","));
    }
  }
  return `﻿${sortie.join("\r\n")}\r\n`;
}
