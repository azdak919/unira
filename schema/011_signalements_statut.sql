-- Démo Unira — AGPL-3.0-or-later.
-- Suivi des signalements : NULL = à traiter ; date (ms) = marqué traité par l’administration.
-- Appliqué aussi à la volée par functions/lib/migration-admin.js.
ALTER TABLE signalements ADD COLUMN traite_le INTEGER;
