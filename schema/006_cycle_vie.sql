-- Cycle de vie des comptes : date du dernier rappel envoyé avant la désactivation pour inactivité.
-- Idempotent lorsque le Worker l’applique (functions/lib/stockage.js ajoute les colonnes manquantes).
-- Un second passage brut dans Wrangler signale « duplicate column » : la colonne est déjà là, ignorer.

ALTER TABLE comptes ADD COLUMN rappel_inactivite_le INTEGER;
