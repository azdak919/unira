/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Comptes dans D1 quand UNIRA_DB est relié, sinon dans une mémoire d’isolat. */

import { etatLocal } from "./etat.js";

export const REQUETE_CREATION = `CREATE TABLE IF NOT EXISTS comptes (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  identifiant TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  motif TEXT,
  sel TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  passe_hmac TEXT NOT NULL,
  statut TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  decide_le INTEGER,
  derniere_connexion_le INTEGER
)`;

const SCHEMAS = new WeakMap();
const SANS_COLONNE = new WeakMap();

export function baseReliee(env) {
  return typeof env?.UNIRA_DB?.prepare === "function";
}

function normaliser(ligne) {
  if (!ligne) return null;
  return {
    id: String(ligne.id),
    nom: String(ligne.nom),
    prenom: ligne.prenom == null ? "" : String(ligne.prenom),
    nom_famille: ligne.nom_famille == null ? "" : String(ligne.nom_famille),
    date_naissance: ligne.date_naissance == null ? "" : String(ligne.date_naissance),
    identifiant: String(ligne.identifiant),
    role: String(ligne.role),
    motif: ligne.motif == null ? "" : String(ligne.motif),
    sel: String(ligne.sel),
    iterations: Number(ligne.iterations),
    passe_hmac: String(ligne.passe_hmac),
    statut: String(ligne.statut),
    cree_le: Number(ligne.cree_le),
    decide_le: ligne.decide_le == null || ligne.decide_le === "" ? null : Number(ligne.decide_le),
    derniere_connexion_le: ligne.derniere_connexion_le == null || ligne.derniere_connexion_le === ""
      ? null
      : Number(ligne.derniere_connexion_le),
    admin: Number(ligne.admin) === 1 ? 1 : 0,
    totp_secret: ligne.totp_secret == null ? "" : String(ligne.totp_secret),
    totp_actif: Number(ligne.totp_actif) === 1 ? 1 : 0,
    totp_dernier: ligne.totp_dernier == null || ligne.totp_dernier === "" ? null : Number(ligne.totp_dernier),
    codes_secours: ligne.codes_secours == null ? "" : String(ligne.codes_secours),
    version_session: Number.isInteger(Number(ligne.version_session)) ? Number(ligne.version_session) : 0,
    courriel_confirme_le: ligne.courriel_confirme_le == null || ligne.courriel_confirme_le === "" ? null : Number(ligne.courriel_confirme_le),
    courriel_attente: ligne.courriel_attente == null ? "" : String(ligne.courriel_attente),
    rappel_inactivite_le: ligne.rappel_inactivite_le == null || ligne.rappel_inactivite_le === "" ? null : Number(ligne.rappel_inactivite_le),
  };
}

// Colonnes ajoutées après la création de la table : rôle d’administrateur, double authentification,
// version de session (invalide les autres sessions à chaque changement sensible).
export const COLONNES_COMPTE = [
  ["derniere_connexion_le", "INTEGER"],
  ["admin", "INTEGER NOT NULL DEFAULT 0"],
  ["totp_secret", "TEXT"],
  ["totp_actif", "INTEGER NOT NULL DEFAULT 0"],
  ["totp_dernier", "INTEGER"],
  ["codes_secours", "TEXT"],
  ["version_session", "INTEGER NOT NULL DEFAULT 0"],
  // Confirmation du courriel (tous sauf usager) et nouvelle adresse en attente de son lien.
  ["courriel_confirme_le", "INTEGER"],
  ["courriel_attente", "TEXT"],
  // Prénom et nom de famille séparés (nom garde « Prénom Nom » pour l’affichage).
  ["prenom", "TEXT"],
  ["nom_famille", "TEXT"],
  // Date de naissance de l’usager, « AAAA-MM-JJ » (vide pour les intervenants).
  ["date_naissance", "TEXT"],
  // Cycle de vie : date du dernier rappel avant la désactivation pour inactivité.
  ["rappel_inactivite_le", "INTEGER"],
];

export const REQUETE_JOURNAL_COMPTE = `CREATE TABLE IF NOT EXISTS journal_compte (
  id TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  evenement TEXT NOT NULL,
  detail TEXT,
  precedent TEXT,
  empreinte TEXT
)`;
export const INDEX_JOURNAL_COMPTE = "CREATE INDEX IF NOT EXISTS idx_journal_compte ON journal_compte (compte_id, cree_le)";

/* Recherche de comptes pour l’administration : critères validés, tri sur liste blanche. */
export const TRIS_COMPTES = {
  recent: ["cree_le", "DESC"],
  ancien: ["cree_le", "ASC"],
  nom: ["nom", "ASC"],
  connexion: ["derniere_connexion_le", "DESC"],
  inactif: ["derniere_connexion_le", "ASC"],
};
export const COMPTES_PAR_PAGE = 25;

export function criteresComptes(params) {
  const lire = (cle) => String(params?.get?.(cle) ?? "").trim();
  const choix = (valeur, permis) => (permis.includes(valeur) ? valeur : "");
  return {
    q: lire("q").slice(0, 80),
    statut: choix(lire("statut"), ["en_attente", "approuve", "refuse", "revoque"]),
    role: choix(lire("role"), ["membre", "visiteur", "intervenant", "organisme"]),
    admin: choix(lire("admin"), ["oui", "non"]),
    dfa: choix(lire("dfa"), ["oui", "non"]),
    tri: TRIS_COMPTES[lire("tri")] ? lire("tri") : "recent",
    page: Math.max(1, Math.min(10_000, Number.parseInt(lire("page"), 10) || 1)),
  };
}

function correspondCriteres(compte, c, exclureAttente) {
  if (exclureAttente && compte.statut === "en_attente") return false;
  if (c.statut && compte.statut !== c.statut) return false;
  if (c.role && compte.role !== c.role) return false;
  if (c.admin && Boolean(compte.admin) !== (c.admin === "oui")) return false;
  if (c.dfa && Boolean(compte.totp_actif) !== (c.dfa === "oui")) return false;
  if (c.q) {
    const cherche = c.q.toLocaleLowerCase("fr-CA");
    if (!`${compte.nom} ${compte.identifiant} ${compte.motif}`.toLocaleLowerCase("fr-CA").includes(cherche)) return false;
  }
  return true;
}

function comparer(tri) {
  const [colonne, sens] = TRIS_COMPTES[tri];
  const facteur = sens === "ASC" ? 1 : -1;
  return (a, b) => {
    const va = a[colonne];
    const vb = b[colonne];
    // Jamais connecté : toujours en dernier.
    if (va == null && vb != null) return 1;
    if (vb == null && va != null) return -1;
    const ecart = typeof va === "string" ? va.localeCompare(vb, "fr-CA") : (va ?? 0) - (vb ?? 0);
    return ecart * facteur || String(a.id).localeCompare(String(b.id));
  };
}

function messageErreur(erreur) {
  return String(erreur?.message || erreur || "");
}

function stockageMemoire(map, etat = {}) {
  return {
    async parIdentifiant(identifiant) {
      for (const ligne of map.values()) {
        if (ligne.identifiant === identifiant) return normaliser(ligne);
      }
      return null;
    },
    async parId(id) {
      return normaliser(map.get(id));
    },
    async inserer(compte) {
      if ([...map.values()].some((ligne) => ligne.identifiant === compte.identifiant)) {
        const erreur = new Error("identifiant déjà présent");
        erreur.code = "UNIQUE";
        throw erreur;
      }
      map.set(compte.id, {
        ...compte,
        motif: compte.motif || null,
        decide_le: compte.decide_le ?? null,
        derniere_connexion_le: compte.derniere_connexion_le ?? null,
      });
    },
    async decider(id, statut, decideLe) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.statut = statut;
      ligne.decide_le = decideLe;
    },
    async changerRole(id, role, decideLe) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.role = role;
      ligne.decide_le = decideLe;
    },
    async noterConnexion(id, quand) {
      const ligne = map.get(id);
      if (!ligne) return;
      ligne.derniere_connexion_le = quand;
    },
    async noterRappel(id, quand) {
      const ligne = map.get(id);
      if (!ligne) return false;
      ligne.rappel_inactivite_le = quand;
      return true;
    },
    async rouvrir(compte) {
      const ligne = map.get(compte.id);
      if (!ligne) return;
      Object.assign(ligne, {
        nom: compte.nom,
        prenom: compte.prenom ?? null,
        nom_famille: compte.nom_famille ?? null,
        date_naissance: compte.date_naissance || null,
        role: compte.role,
        motif: compte.motif || null,
        sel: compte.sel,
        iterations: compte.iterations,
        passe_hmac: compte.passe_hmac,
        statut: "en_attente",
        cree_le: compte.cree_le,
        decide_le: null,
        courriel_confirme_le: null,
        courriel_attente: null,
      });
    },
    async lister() {
      return [...map.values()].map(normaliser).sort((a, b) => b.cree_le - a.cree_le);
    },
    async chercher(c, { exclureAttente = false, parPage = COMPTES_PAR_PAGE } = {}) {
      const tous = [...map.values()].map(normaliser).filter((compte) => correspondCriteres(compte, c, exclureAttente)).sort(comparer(c.tri));
      return { comptes: tous.slice((c.page - 1) * parPage, c.page * parPage), total: tous.length };
    },
    async changerNom(id, { prenom, nom_famille }) {
      const ligne = map.get(id);
      if (!ligne) return false;
      Object.assign(ligne, { prenom, nom_famille, nom: `${prenom} ${nom_famille}` });
      return true;
    },
    async changerIdentifiant(id, identifiant) {
      const ligne = map.get(id);
      if (!ligne) return false;
      if ([...map.values()].some((autre) => autre.id !== id && autre.identifiant === identifiant)) {
        const erreur = new Error("identifiant déjà présent");
        erreur.code = "UNIQUE";
        throw erreur;
      }
      ligne.identifiant = identifiant;
      ligne.version_session = (ligne.version_session || 0) + 1;
      return true;
    },
    async changerMotDePasse(id, { sel, iterations, passe_hmac }) {
      const ligne = map.get(id);
      if (!ligne) return false;
      Object.assign(ligne, { sel, iterations, passe_hmac });
      ligne.version_session = (ligne.version_session || 0) + 1;
      return true;
    },
    async fixerAdmin(id, valeur) {
      const ligne = map.get(id);
      if (!ligne) return false;
      ligne.admin = valeur ? 1 : 0;
      return true;
    },
    async activerTotp(id, { totp_secret, codes_secours, compteur }) {
      const ligne = map.get(id);
      if (!ligne) return false;
      Object.assign(ligne, { totp_secret, codes_secours, totp_actif: 1, totp_dernier: compteur ?? null });
      return true;
    },
    async remplacerCodesSecours(id, codes_secours) {
      const ligne = map.get(id);
      if (!ligne) return false;
      ligne.codes_secours = codes_secours;
      return true;
    },
    async desactiverTotp(id) {
      const ligne = map.get(id);
      if (!ligne) return false;
      Object.assign(ligne, { totp_secret: null, totp_actif: 0, totp_dernier: null, codes_secours: null });
      return true;
    },
    // Vrai seulement si le compteur est plus récent que le dernier accepté : un code ne sert qu’une fois.
    async noterTotp(id, compteur) {
      const ligne = map.get(id);
      if (!ligne) return false;
      if (ligne.totp_dernier != null && Number(ligne.totp_dernier) >= compteur) return false;
      ligne.totp_dernier = compteur;
      return true;
    },
    // Rend le nombre de codes restants, ou null si le code n’existe plus.
    async consommerCodeSecours(id, empreinte) {
      const ligne = map.get(id);
      if (!ligne) return null;
      let liste = [];
      try { liste = JSON.parse(ligne.codes_secours || "[]"); } catch { liste = []; }
      if (!liste.includes(empreinte)) return null;
      liste = liste.filter((valeur) => valeur !== empreinte);
      ligne.codes_secours = JSON.stringify(liste);
      return liste.length;
    },
    async compterAdmins() {
      return [...map.values()].filter((ligne) => Number(ligne.admin) === 1).length;
    },
    // Suppression définitive : le compte, ses jetons de courriel et son journal personnel.
    async supprimer(id) {
      const ligne = map.get(id);
      if (!ligne) return false;
      map.delete(id);
      etat.journalComptes?.delete(id);
      for (const [cle, jeton] of etat.jetonsCourriel || []) if (jeton.compte_id === id) etat.jetonsCourriel.delete(cle);
      return true;
    },
    async confirmerCourriel(id, adresse, quand) {
      const ligne = map.get(id);
      if (!ligne || ligne.identifiant !== adresse) return false;
      ligne.courriel_confirme_le = quand;
      return true;
    },
    async fixerCourrielAttente(id, adresse) {
      const ligne = map.get(id);
      if (!ligne) return false;
      ligne.courriel_attente = adresse || null;
      return true;
    },
    // Nouvelle adresse confirmée : elle remplace l’identifiant, déjà confirmée, et les autres sessions tombent.
    async appliquerCourrielAttente(id, adresse, quand) {
      const ligne = map.get(id);
      if (!ligne || ligne.courriel_attente !== adresse) return false;
      if ([...map.values()].some((autre) => autre.id !== id && autre.identifiant === adresse)) {
        const erreur = new Error("identifiant déjà présent");
        erreur.code = "UNIQUE";
        throw erreur;
      }
      Object.assign(ligne, { identifiant: adresse, courriel_attente: null, courriel_confirme_le: quand });
      ligne.version_session = (ligne.version_session || 0) + 1;
      return true;
    },
  };
}

async function ajouterColonnes(db) {
  const info = await db.prepare("PRAGMA table_info(comptes)").all();
  const presentes = new Set((info?.results ?? []).map((ligne) => ligne?.name));
  for (const [nom, definition] of COLONNES_COMPTE) {
    if (presentes.has(nom)) continue;
    try {
      await db.prepare(`ALTER TABLE comptes ADD COLUMN ${nom} ${definition}`).run();
    } catch (erreur) {
      if (!/duplicate column/i.test(messageErreur(erreur))) throw erreur;
    }
  }
}

function stockageD1(db) {
  async function assurer() {
    let promesse = SCHEMAS.get(db);
    if (!promesse) {
      promesse = (async () => {
        await db.prepare(REQUETE_CREATION).run();
        await ajouterColonnes(db);
        await db.prepare(REQUETE_JOURNAL_COMPTE).run();
        try {
          await db.prepare(INDEX_JOURNAL_COMPTE).run();
        } catch {
          // L’index accélère la lecture ; son absence ne bloque rien.
        }
      })().catch((erreur) => {
        SCHEMAS.delete(db);
        throw erreur;
      });
      SCHEMAS.set(db, promesse);
    }
    await promesse;
  }

  const colonnes = "id, nom, identifiant, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le";
  const colonnesLecture = `${colonnes}, derniere_connexion_le, admin, totp_secret, totp_actif, totp_dernier, codes_secours, version_session, courriel_confirme_le, courriel_attente, prenom, nom_famille, date_naissance, rappel_inactivite_le`;

  async function lire(suite, params, plusieurs) {
    await assurer();
    const executer = async (avecColonne) => {
      const liste = avecColonne ? colonnesLecture : colonnes;
      const requete = db.prepare(`SELECT ${liste} FROM comptes ${suite}`);
      const lie = params.length ? requete.bind(...params) : requete;
      return plusieurs ? lie.all() : lie.first();
    };
    const rendre = (brut) => (plusieurs
      ? (brut?.results ?? []).map(normaliser)
      : normaliser(brut));
    if (SANS_COLONNE.get(db)) return rendre(await executer(false));
    try {
      return rendre(await executer(true));
    } catch (erreur) {
      if (!/no such column/i.test(messageErreur(erreur))) throw erreur;
      try {
        await db.prepare("ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER").run();
      } catch (alteration) {
        if (!/duplicate column/i.test(messageErreur(alteration))) SANS_COLONNE.set(db, true);
      }
      if (SANS_COLONNE.get(db)) return rendre(await executer(false));
      return rendre(await executer(true));
    }
  }

  return {
    async parIdentifiant(identifiant) {
      return lire("WHERE identifiant = ?", [identifiant], false);
    },
    async parId(id) {
      return lire("WHERE id = ?", [id], false);
    },
    async inserer(compte) {
      await assurer();
      await db.prepare(
        `INSERT INTO comptes (${colonnes}, prenom, nom_famille, date_naissance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        compte.id,
        compte.nom,
        compte.identifiant,
        compte.role,
        compte.motif || null,
        compte.sel,
        compte.iterations,
        compte.passe_hmac,
        compte.statut,
        compte.cree_le,
        compte.decide_le ?? null,
        compte.prenom ?? null,
        compte.nom_famille ?? null,
        compte.date_naissance || null,
      ).run();
    },
    async decider(id, statut, decideLe) {
      await assurer();
      await db.prepare("UPDATE comptes SET statut = ?, decide_le = ? WHERE id = ?").bind(statut, decideLe, id).run();
    },
    async changerRole(id, role, decideLe) {
      await assurer();
      await db.prepare("UPDATE comptes SET role = ?, decide_le = ? WHERE id = ?").bind(role, decideLe, id).run();
    },
    async noterConnexion(id, quand) {
      await assurer();
      try {
        await db.prepare("UPDATE comptes SET derniere_connexion_le = ? WHERE id = ?").bind(quand, id).run();
      } catch (erreur) {
        if (!/no such column/i.test(messageErreur(erreur))) return;
        try {
          await db.prepare("ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER").run();
          await db.prepare("UPDATE comptes SET derniere_connexion_le = ? WHERE id = ?").bind(quand, id).run();
        } catch {
          // La connexion reste valable même si l’horodatage ne peut pas être écrit.
        }
      }
    },
    async rouvrir(compte) {
      await assurer();
      await db.prepare(
        "UPDATE comptes SET nom = ?, prenom = ?, nom_famille = ?, date_naissance = ?, role = ?, motif = ?, sel = ?, iterations = ?, passe_hmac = ?, statut = ?, cree_le = ?, decide_le = ?, courriel_confirme_le = NULL, courriel_attente = NULL WHERE id = ?",
      ).bind(
        compte.nom,
        compte.prenom ?? null,
        compte.nom_famille ?? null,
        compte.date_naissance || null,
        compte.role,
        compte.motif || null,
        compte.sel,
        compte.iterations,
        compte.passe_hmac,
        "en_attente",
        compte.cree_le,
        null,
        compte.id,
      ).run();
    },
    async lister() {
      return lire("ORDER BY cree_le DESC", [], true);
    },
    async chercher(c, { exclureAttente = false, parPage = COMPTES_PAR_PAGE } = {}) {
      const where = [];
      const params = [];
      if (exclureAttente) where.push("statut <> 'en_attente'");
      if (c.statut) { where.push("statut = ?"); params.push(c.statut); }
      if (c.role) { where.push("role = ?"); params.push(c.role); }
      if (c.admin) where.push(c.admin === "oui" ? "admin = 1" : "COALESCE(admin, 0) = 0");
      if (c.dfa) where.push(c.dfa === "oui" ? "totp_actif = 1" : "COALESCE(totp_actif, 0) = 0");
      if (c.q) {
        const motif = `%${c.q.toLowerCase().replace(/[\\%_]/g, (x) => `\\${x}`)}%`;
        where.push("(LOWER(nom) LIKE ? ESCAPE '\\' OR LOWER(identifiant) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(motif, '')) LIKE ? ESCAPE '\\')");
        params.push(motif, motif, motif);
      }
      const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
      const [colonne, sens] = TRIS_COMPTES[c.tri] || TRIS_COMPTES.recent;
      // Liste blanche : colonne et sens viennent de TRIS_COMPTES, jamais de la requête.
      const ordre = `ORDER BY ${colonne} IS NULL, ${colonne === "nom" ? "nom COLLATE NOCASE" : colonne} ${sens}, id`;
      await assurer();
      const total = await db.prepare(`SELECT COUNT(*) AS n FROM comptes ${clause}`).bind(...params).first();
      const comptes = await lire(`${clause} ${ordre} LIMIT ? OFFSET ?`, [...params, parPage, (c.page - 1) * parPage], true);
      return { comptes, total: Number(total?.n ?? 0) };
    },
    async changerNom(id, { prenom, nom_famille }) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET prenom = ?, nom_famille = ?, nom = ? WHERE id = ?").bind(prenom, nom_famille, `${prenom} ${nom_famille}`, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async changerIdentifiant(id, identifiant) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET identifiant = ?, version_session = version_session + 1 WHERE id = ?").bind(identifiant, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async changerMotDePasse(id, { sel, iterations, passe_hmac }) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET sel = ?, iterations = ?, passe_hmac = ?, version_session = version_session + 1 WHERE id = ?")
        .bind(sel, iterations, passe_hmac, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async fixerAdmin(id, valeur) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET admin = ? WHERE id = ?").bind(valeur ? 1 : 0, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async activerTotp(id, { totp_secret, codes_secours, compteur }) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET totp_secret = ?, codes_secours = ?, totp_actif = 1, totp_dernier = ? WHERE id = ?")
        .bind(totp_secret, codes_secours, compteur ?? null, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async remplacerCodesSecours(id, codes_secours) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET codes_secours = ? WHERE id = ?").bind(codes_secours, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async desactiverTotp(id) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET totp_secret = NULL, totp_actif = 0, totp_dernier = NULL, codes_secours = NULL WHERE id = ?").bind(id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    // Une seule requête : le compteur ne peut qu’avancer, donc un code ne sert qu’une fois, même en parallèle.
    async noterTotp(id, compteur) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET totp_dernier = ? WHERE id = ? AND (totp_dernier IS NULL OR totp_dernier < ?)")
        .bind(compteur, id, compteur).run();
      return (r?.meta?.changes ?? 0) > 0;
    },
    async consommerCodeSecours(id, empreinte) {
      await assurer();
      for (let essai = 0; essai < 3; essai += 1) {
        const ligne = await db.prepare("SELECT codes_secours FROM comptes WHERE id = ?").bind(id).first();
        let liste = [];
        try { liste = JSON.parse(ligne?.codes_secours || "[]"); } catch { liste = []; }
        if (!liste.includes(empreinte)) return null;
        const avant = ligne.codes_secours;
        const apres = JSON.stringify(liste.filter((valeur) => valeur !== empreinte));
        // Comparaison avant écriture : deux utilisations simultanées du même code ne passent pas toutes les deux.
        const r = await db.prepare("UPDATE comptes SET codes_secours = ? WHERE id = ? AND codes_secours = ?").bind(apres, id, avant).run();
        if ((r?.meta?.changes ?? 0) > 0) return JSON.parse(apres).length;
      }
      return null;
    },
    async supprimer(id) {
      await assurer();
      // Tables annexes d’abord ; l’une peut ne pas exister encore (aucun lien jamais émis).
      for (const table of ["jetons_courriel", "journal_compte"]) {
        try { await db.prepare(`DELETE FROM ${table} WHERE compte_id = ?`).bind(id).run(); } catch { /* table absente */ }
      }
      const r = await db.prepare("DELETE FROM comptes WHERE id = ?").bind(id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async noterRappel(id, quand) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET rappel_inactivite_le = ? WHERE id = ?").bind(quand, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async compterAdmins() {
      await assurer();
      const ligne = await db.prepare("SELECT COUNT(*) AS n FROM comptes WHERE admin = 1").first();
      return Number(ligne?.n ?? 0);
    },
    async confirmerCourriel(id, adresse, quand) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET courriel_confirme_le = ? WHERE id = ? AND identifiant = ?").bind(quand, id, adresse).run();
      return (r?.meta?.changes ?? 0) > 0;
    },
    async fixerCourrielAttente(id, adresse) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET courriel_attente = ? WHERE id = ?").bind(adresse || null, id).run();
      return (r?.meta?.changes ?? 1) > 0;
    },
    async appliquerCourrielAttente(id, adresse, quand) {
      await assurer();
      const r = await db.prepare("UPDATE comptes SET identifiant = ?, courriel_attente = NULL, courriel_confirme_le = ?, version_session = version_session + 1 WHERE id = ? AND courriel_attente = ?")
        .bind(adresse, quand, id, adresse).run();
      return (r?.meta?.changes ?? 0) > 0;
    },
  };
}

export function creerStockage(env) {
  if (baseReliee(env)) return stockageD1(env.UNIRA_DB);
  return stockageMemoire(etatLocal(env).comptes, etatLocal(env));
}
