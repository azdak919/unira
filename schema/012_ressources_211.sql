-- Démo Unira — AGPL-3.0-or-later.
-- Répertoire du 211 (CIR Québec et régions) pour Ressources, avec l’autorisation du CIR.
-- Rempli chaque semaine par scripts/ressources-211/importer.mjs (flux « Répertoire du 211 »).
-- L’import recrée aussi ces tables au besoin : appliquer ce fichier est facultatif.
CREATE TABLE IF NOT EXISTS ressources_211 (
  num TEXT PRIMARY KEY,
  categorie TEXT NOT NULL,
  nom TEXT NOT NULL,
  donnees TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ressources_211_meta (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);
