-- Gérer votre compte : rôle d’administrateur, double authentification (TOTP) et journal d’activité du compte.
-- Idempotent lorsque le Worker l’applique (functions/lib/stockage.js ajoute les colonnes manquantes).
-- Un second passage brut dans Wrangler signale « duplicate column » : les colonnes sont déjà là, ignorer.
--
-- Promouvoir un compte administrateur (remplacer l’adresse ; aucune valeur secrète) :
--   npx wrangler d1 execute unira-comptes --remote --command \
--     "UPDATE comptes SET admin = 1 WHERE identifiant = 'adresse@exemple.ca' AND statut = 'approuve'"
-- Retirer le rôle :
--   npx wrangler d1 execute unira-comptes --remote --command \
--     "UPDATE comptes SET admin = 0 WHERE identifiant = 'adresse@exemple.ca'"

ALTER TABLE comptes ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comptes ADD COLUMN totp_secret TEXT;
ALTER TABLE comptes ADD COLUMN totp_actif INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comptes ADD COLUMN totp_dernier INTEGER;
ALTER TABLE comptes ADD COLUMN codes_secours TEXT;
ALTER TABLE comptes ADD COLUMN version_session INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS journal_compte (
  id TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL,
  cree_le INTEGER NOT NULL,
  evenement TEXT NOT NULL,
  detail TEXT,
  precedent TEXT,
  empreinte TEXT
);

CREATE INDEX IF NOT EXISTS idx_journal_compte ON journal_compte (compte_id, cree_le);
