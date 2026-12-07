/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Accès expirés : un accès déjà couvert par un accès actif de la même personne et du même organisme va dans
   l’historique ; s’il ne reste qu’une partie des modules, seule cette partie est montrée. */
import assert from "node:assert/strict";
import test from "node:test";

import { repartirExpires } from "../js/store.js";

const actif = (extra) => ({ id: "a", statut: "actif", organisme: "Maison des Berges", intervenantId: "col-samira", contact: "Samira Nguyen", ...extra });
const expire = (extra) => ({ id: "e", statut: "inactif", motif: "expire", organisme: "Maison des Berges", intervenantId: "col-samira", contact: "Samira Nguyen", ...extra });

test("couvert : l’accès expiré dont tous les modules sont actifs va dans l’historique", () => {
  const r = repartirExpires({ acces: [actif({ equipeSoins: true }), expire({ elements: ["courrier"] })] });
  assert.equal(r.expires.length, 0);
  assert.equal(r.historique.length, 1);
  assert.equal(r.historique[0].couverture, "couvert");
});

test("partiellement couvert : seuls les modules non couverts restent, et la demande ne vise qu’eux", () => {
  const r = repartirExpires({ acces: [actif({ elements: ["agenda"] }), expire({ elements: ["agenda", "courrier", "coffre"] })] });
  assert.equal(r.historique.length, 0);
  assert.equal(r.expires.length, 1);
  assert.equal(r.expires[0].couverture, "partiel");
  assert.deepEqual(r.expires[0].modules, ["coffre", "courrier"]);
  assert.deepEqual(r.expires[0].aDemander, ["coffre", "courrier"]);
});

test("non couvert : autre organisme ou autre intervenant, l’accès expiré reste dans « Expirés »", () => {
  const autreOrg = repartirExpires({ acces: [actif({ equipeSoins: true }), expire({ organisme: "CLSC", elements: ["courrier"] })] });
  assert.equal(autreOrg.expires.length, 1);
  assert.equal(autreOrg.expires[0].couverture, "aucun");
  const autrePersonne = repartirExpires({ acces: [actif({ equipeSoins: true }), expire({ intervenantId: "col-marc", contact: "Marc", elements: ["courrier"] })] });
  assert.equal(autrePersonne.expires.length, 1);
  const sansActif = repartirExpires({ acces: [expire({ elements: ["courrier"] })] });
  assert.equal(sansActif.expires.length, 1);
});

test("un module déjà demandé (en attente) n’est pas redemandé", () => {
  const r = repartirExpires({ acces: [{ id: "d", statut: "en-attente", organisme: "Maison des Berges", intervenantId: "col-samira", elements: ["courrier"] }, expire({ elements: ["courrier"] })] });
  assert.equal(r.expires.length, 1);
  assert.deepEqual(r.expires[0].aDemander, []);
});
