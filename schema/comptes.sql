-- Comptes Unira : demandes soumises à l’approbation.
-- Statuts : en_attente, approuve, refuse, revoque.
-- Aucun mot de passe en clair : sel, itérations et HMAC seulement.

CREATE TABLE IF NOT EXISTS comptes (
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
);
