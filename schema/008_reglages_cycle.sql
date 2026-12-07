-- Délais d’inactivité et facturation, par organisme.
-- Réservés à l’administration Unira. Idempotent (CREATE IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS reglages_cycle (
  organisme TEXT PRIMARY KEY,
  rappel_jours INTEGER NOT NULL,
  desactivation_jours INTEGER NOT NULL,
  archivage_mois INTEGER NOT NULL
);
