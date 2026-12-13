-- Démo Unira — AGPL-3.0-or-later.
-- Relais de numérisation (functions/lib/numerisation.js) : chiffré de bout en bout, 10 minutes au plus.
-- Le serveur ne garde que l’empreinte du jeton et le chiffré. La fonction crée aussi la table au besoin.
CREATE TABLE IF NOT EXISTS numerisations (
  id TEXT PRIMARY KEY,
  expire INTEGER NOT NULL,
  donnees TEXT
);
