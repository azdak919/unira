-- Demande de compte : prénom et nom de famille en deux colonnes (la colonne nom garde « Prénom Nom »).
-- Idempotent lorsque le Worker l’applique (functions/lib/stockage.js ajoute les colonnes manquantes).
-- Un second passage brut dans Wrangler signale « duplicate column » : les colonnes sont déjà là, ignorer.

ALTER TABLE comptes ADD COLUMN prenom TEXT;
ALTER TABLE comptes ADD COLUMN nom_famille TEXT;
