-- Appareils enregistrés (NIP) et journal des appareils, en ajout seulement.
-- Forfait gratuit de D1 : deux tables, trois index/déclencheurs, aucune autre ressource.
-- Aucun renseignement d'usager : seulement des identifiants de compte d'intervenant, d'appareil et d'événement.
-- Reprise telle quelle dans PostgreSQL (types INTEGER -> BIGINT ; les déclencheurs deviennent des règles).

CREATE TABLE IF NOT EXISTS appareils (
  id TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  organisme TEXT,
  espace TEXT NOT NULL DEFAULT 'intervenant',
  nom TEXT NOT NULL,
  type TEXT NOT NULL,
  navigateur TEXT NOT NULL,
  ville TEXT,
  jeton_hash TEXT NOT NULL,       -- SHA-256 du jeton secret gardé dans le cookie de l'appareil
  nip_verif TEXT NOT NULL,        -- HMAC(HMAC(secret du serveur, jeton), NIP) : propre à l'appareil
  essais INTEGER NOT NULL DEFAULT 0,
  version_session INTEGER NOT NULL DEFAULT 0,
  nip_actif INTEGER NOT NULL DEFAULT 1,
  cree_le INTEGER NOT NULL,
  derniere_utilisation INTEGER,
  expire_le INTEGER NOT NULL,
  revoque_le INTEGER,
  revoque_par TEXT
);
CREATE INDEX IF NOT EXISTS idx_appareils_compte ON appareils (compte_id, cree_le);

CREATE TABLE IF NOT EXISTS journal_appareils (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  evenement TEXT NOT NULL,
  appareil_id TEXT,
  compte_id TEXT,
  organisme TEXT,
  acteur TEXT,
  detail TEXT,
  precedent TEXT NOT NULL,        -- empreinte de l'entrée précédente (chaîne)
  empreinte TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_journal_appareils ON journal_appareils (cree_le);

CREATE TRIGGER IF NOT EXISTS journal_appareils_pas_de_modification BEFORE UPDATE ON journal_appareils
BEGIN SELECT RAISE(ABORT, 'journal_appareils : modification refusée'); END;

-- Conservation : 12 mois (365 jours). La suppression n'est possible qu'après ce délai.
CREATE TRIGGER IF NOT EXISTS journal_appareils_pas_de_suppression BEFORE DELETE ON journal_appareils
WHEN OLD.cree_le > CAST(strftime('%s','now') AS INTEGER) * 1000 - 31536000000
BEGIN SELECT RAISE(ABORT, 'journal_appareils : suppression refusée avant la fin de la conservation'); END;
