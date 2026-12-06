-- Confirmation du courriel (tous les comptes sauf usager) et changement de courriel par lien.
-- Idempotent lorsque le Worker l’applique (functions/lib/stockage.js ajoute les colonnes manquantes,
-- functions/lib/confirmation-courriel.js crée la table des jetons).
-- Un second passage brut dans Wrangler signale « duplicate column » : les colonnes sont déjà là, ignorer.
--
-- courriel_confirme_le : date (ms) de la confirmation de l’adresse actuelle, NULL si non confirmée.
-- courriel_attente     : nouvelle adresse en attente de son lien ; l’ancienne reste active d’ici là.
-- jetons_courriel      : empreinte HMAC du jeton seulement (jamais le jeton), usage unique, 24 h.
--                        lien_demo n’est rempli qu’en mode démo (aucun fournisseur d’envoi configuré).

ALTER TABLE comptes ADD COLUMN courriel_confirme_le INTEGER;
ALTER TABLE comptes ADD COLUMN courriel_attente TEXT;

CREATE TABLE IF NOT EXISTS jetons_courriel (
  empreinte TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  adresse TEXT NOT NULL,
  genre TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL,
  utilise_le INTEGER,
  lien_demo TEXT
);

CREATE INDEX IF NOT EXISTS idx_jetons_courriel ON jetons_courriel (compte_id, cree_le);
