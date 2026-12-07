-- Billets de support ouverts sans session (dernier recours pour l’accès au compte).
-- Idempotent lorsque le Worker l’applique (functions/lib/billets-support.js crée la table au besoin).

CREATE TABLE IF NOT EXISTS billets_support (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  nom TEXT NOT NULL,
  naissance TEXT NOT NULL,
  joindre TEXT,
  message TEXT NOT NULL,
  compte_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_billets_support ON billets_support (cree_le);
