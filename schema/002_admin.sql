-- Espace d’administration Unira.
-- Idempotent lorsque le Worker l’applique : CREATE TABLE IF NOT EXISTS,
-- et la colonne derniere_connexion_le n’est ajoutée que si elle manque.
-- La table comptes vient de schema/comptes.sql. Ce fichier ne la recrée pas.
-- Un second passage brut dans Wrangler peut signaler « duplicate column » :
-- les tables sont déjà en place, et le Worker ignore cette erreur.

CREATE TABLE IF NOT EXISTS liens_temporaires (
  id TEXT PRIMARY KEY,
  libelle TEXT,
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL,
  revoque_le INTEGER,
  utilisations INTEGER NOT NULL DEFAULT 0,
  derniere_utilisation_le INTEGER
);

CREATE INDEX IF NOT EXISTS idx_liens_expire ON liens_temporaires (expire_le);

CREATE TABLE IF NOT EXISTS journal_activite (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  categorie TEXT NOT NULL,
  evenement TEXT NOT NULL,
  sujet TEXT,
  detail TEXT
);

CREATE INDEX IF NOT EXISTS idx_journal_cree ON journal_activite (cree_le);

CREATE TABLE IF NOT EXISTS reglages_demo (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);

ALTER TABLE comptes ADD COLUMN derniere_connexion_le INTEGER;

CREATE TABLE IF NOT EXISTS signalements (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  genre TEXT NOT NULL,
  ecran TEXT,
  famille TEXT,
  types TEXT,
  precision TEXT,
  description TEXT
);

CREATE INDEX IF NOT EXISTS idx_signalements_cree ON signalements (cree_le);

-- Pièces d’un signalement : capture d’écran (base64, JPEG ou WebP), journal technique (JSON)
-- et, si un fournisseur de billets l’a reçu, son nom et la référence du billet.
CREATE TABLE IF NOT EXISTS signalements_pieces (
  id TEXT PRIMARY KEY,
  capture TEXT,
  capture_type TEXT,
  journal TEXT,
  fournisseur TEXT,
  reference TEXT
);

-- Auteur des actions d’administration (nom du compte administrateur, ou « Accès de secours »).
-- Le Worker vérifie la colonne avant de l’ajouter ; à la main, ne l’exécuter qu’une fois.
ALTER TABLE journal_activite ADD COLUMN auteur TEXT;

-- Suivi des signalements : NULL = à traiter ; date = traité (voir aussi 011_signalements_statut.sql).
-- Le Worker vérifie la colonne avant de l’ajouter ; à la main, ne l’exécuter qu’une fois.
ALTER TABLE signalements ADD COLUMN traite_le INTEGER;

-- Délais d’inactivité et facturation, par organisme. Réservés à l’administration Unira.
CREATE TABLE IF NOT EXISTS reglages_cycle (
  organisme TEXT PRIMARY KEY,
  rappel_jours INTEGER NOT NULL,
  desactivation_jours INTEGER NOT NULL,
  archivage_mois INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS diagnostics (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  code TEXT NOT NULL,
  type TEXT NOT NULL,
  fichier TEXT,
  message TEXT,
  navigateur TEXT,
  espace TEXT
);
CREATE INDEX IF NOT EXISTS diagnostics_cree_le ON diagnostics (cree_le);
