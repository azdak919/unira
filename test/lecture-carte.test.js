import assert from "node:assert/strict";
import test from "node:test";
import { libelleExpiration, lireExpiration } from "../js/lecture-carte.js";

const AUJOURDHUI = "2026-12-13";

test("RAMQ : la date d’expiration au mois, pas la date de naissance", () => {
  assert.equal(lireExpiration("ASSURANCE MALADIE\nNAISSANCE 1985 03 12\nEXPIRATION 2032 04\n", "mois", AUJOURDHUI), "2032-04");
  // Lettres prises pour des chiffres : O → 0, l → 1.
  assert.equal(lireExpiration("EXP 2O32 O4", "mois", AUJOURDHUI), "2032-04");
  assert.equal(lireExpiration("EXP 2031 l1", "mois", AUJOURDHUI), "2031-11");
});

test("le mot EXP passe devant ; sinon la date la plus lointaine à venir", () => {
  assert.equal(lireExpiration("Délivré 2027 02 01  Exp. 2029 06", "mois", AUJOURDHUI), "2029-06");
  assert.equal(lireExpiration("2028-05-31  2027-01-02", "jour", AUJOURDHUI), "2028-05-31");
  assert.equal(lireExpiration("Expiration : 2027-01-15 Délivrance 2030-01-01", "jour", AUJOURDHUI), "2027-01-15");
});

test("rien de sûr : aucune date", () => {
  // Passée, trop lointaine, sans jour quand il en faut un, ou type sans expiration.
  assert.equal(lireExpiration("EXP 2025 04", "mois", AUJOURDHUI), "");
  assert.equal(lireExpiration("EXP 2099 04", "mois", AUJOURDHUI), "");
  assert.equal(lireExpiration("EXP 2032 04", "jour", AUJOURDHUI), "");
  assert.equal(lireExpiration("EXP 2032 04", "aucune", AUJOURDHUI), "");
  assert.equal(lireExpiration("", "mois", AUJOURDHUI), "");
  // Le mois en cours compte encore (valide jusqu’à la fin du mois).
  assert.equal(lireExpiration("EXP 2026 12", "mois", AUJOURDHUI), "2026-12");
  // Un numéro plus long n’est pas une date.
  assert.equal(lireExpiration("N° 120320412", "mois", AUJOURDHUI), "");
});

test("la date lue s’affiche avec le mois en lettres et en chiffres", () => {
  assert.equal(libelleExpiration("2032-04"), "avril 2032 (2032-04)");
  assert.equal(libelleExpiration("2028-05-31"), "31 mai 2028 (2028-05-31)");
  assert.equal(libelleExpiration("2028-13"), "");
});
