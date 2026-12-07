-- Lien entre un compte intervenant (ou organisme) et le dossier d’un usager.
-- Idempotent lorsque le Worker l’applique (functions/lib/liens-dossier.js crée la table au besoin).

CREATE TABLE IF NOT EXISTS liens_dossier (
  intervenant_id TEXT NOT NULL,
  usager_id TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  PRIMARY KEY (intervenant_id, usager_id)
);
