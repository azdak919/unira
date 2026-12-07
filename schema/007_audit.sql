-- Journal d’audit de l’administration : qui a modifié quoi, quand, valeurs avant et après (JSON).
-- Le Worker crée la table au besoin (functions/lib/audit.js) ; ce fichier sert de référence et pour Wrangler.
-- Conservation : 12 mois, appliquée à chaque écriture.
-- Migration PostgreSQL : avant et apres en jsonb, cree_le en timestamptz.

CREATE TABLE IF NOT EXISTS audit_admin (
  id TEXT PRIMARY KEY,
  cree_le INTEGER NOT NULL,
  auteur TEXT NOT NULL,
  action TEXT NOT NULL,
  entite TEXT NOT NULL,
  entite_id TEXT,
  libelle TEXT,
  avant TEXT,
  apres TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_cree ON audit_admin (cree_le);
