import assert from "node:assert/strict";
import test from "node:test";
import { facesDocument, TYPES_DOCUMENT, typeDocument } from "../js/types-document.js";
import { TYPES_DOCUMENT as DU_STORE } from "../js/store.js";

test("store.js et la page du téléphone partagent la même liste de types", () => {
  assert.equal(DU_STORE, TYPES_DOCUMENT);
  assert.equal(typeDocument("ramq")?.expiration, "mois");
  assert.equal(typeDocument("inconnu"), null);
});

test("le téléphone nomme les faces selon le document", () => {
  // Une carte : recto et verso.
  assert.deepEqual(facesDocument("ramq"), { document: "Carte d’assurance maladie (RAMQ)", recto: "Recto", verso: "Verso", sansVerso: "Envoyer sans verso" });
  assert.equal(facesDocument("permis").verso, "Verso");
  // Une lettre : des pages, la deuxième facultative.
  assert.deepEqual(facesDocument("logement"), { document: "Bail ou lettre de logement", recto: "Première page", verso: "Deuxième page", sansVerso: "Envoyer une seule page" });
  // « Autre » : pas de nom générique affiché ; type inconnu (ancien lien) : les deux libellés.
  assert.equal(facesDocument("autre").document, "");
  assert.equal(facesDocument("").recto, "Recto ou première page");
});
