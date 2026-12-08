import { test } from "node:test";
import assert from "node:assert/strict";
import { corpsSansSignature, signatureCourriel, valeursComposition } from "../js/ecrans.js";

const personne = { prenom: "Mathieu", nom: "Bérubé", courriel: "mathieu.berube.1@unira.ca", numero: "418 555-0142", courriels: [], brouillonsCourriel: [] };

test("signature par défaut : « -- » puis nom, courriel et téléphone, le minimum", () => {
  assert.equal(signatureCourriel(personne), "-- \nMathieu Bérubé\nmathieu.berube.1@unira.ca\n418 555-0142");
  assert.equal(signatureCourriel({ prenom: "Léa", nom: "Roy" }), "-- \nLéa Roy");
  assert.equal(signatureCourriel({}), "");
});

test("un nouveau courriel commence par deux lignes vides puis la signature ; la signature seule n’est pas un message", () => {
  const valeurs = valeursComposition(personne, { mode: "nouveau" }, null);
  assert.equal(valeurs.texte, `\n\n${signatureCourriel(personne)}`);
  assert.equal(corpsSansSignature(valeurs.texte, personne), "");
  assert.equal(corpsSansSignature(`Bonjour\n\n${signatureCourriel(personne)}`, personne), "Bonjour");
});

test("CSS : aucune liste de sélecteurs orpheline (une virgule suivie d’une ligne vide ou d’un commentaire)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /,\n\s*\n/);
  assert.doesNotMatch(css, /,\n\s*\/\*/);
});

test("signature modifiable : choisie, vide (pas de signature) ou par défaut", () => {
  assert.equal(signatureCourriel({ ...personne, signature: "Mathieu B." }), "-- \nMathieu B.");
  assert.equal(signatureCourriel({ ...personne, signature: "" }), "");
  assert.equal(signatureCourriel({ ...personne, signature: undefined }), signatureCourriel(personne));
});
