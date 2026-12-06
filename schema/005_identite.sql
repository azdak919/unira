-- Demande de compte : prénom et nom de famille en deux colonnes (la colonne nom garde « Prénom Nom »),
-- et date de naissance de l’usager (« AAAA-MM-JJ », vide pour les intervenants).
-- Idempotent lorsque le Worker l’applique (functions/lib/stockage.js ajoute les colonnes manquantes).
-- Un second passage brut dans Wrangler signale « duplicate column » : les colonnes sont déjà là, ignorer.

ALTER TABLE comptes ADD COLUMN prenom TEXT;
ALTER TABLE comptes ADD COLUMN nom_famille TEXT;
ALTER TABLE comptes ADD COLUMN date_naissance TEXT;
