-- Billets de support : prénom et nom de famille en deux colonnes (la colonne nom garde « Prénom Nom »),
-- et le moyen de contact (téléphone, courriel ou autre) séparé de la valeur.
-- Idempotent lorsque le Worker l’applique (functions/lib/billets-support.js ajoute les colonnes manquantes).
-- Un second passage brut dans Wrangler signale « duplicate column » : les colonnes sont déjà là, ignorer.

ALTER TABLE billets_support ADD COLUMN prenom TEXT;
ALTER TABLE billets_support ADD COLUMN nom_famille TEXT;
ALTER TABLE billets_support ADD COLUMN moyen TEXT;
