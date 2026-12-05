/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Le thème clair ou sombre se choisit aussi sur la page de connexion. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { htmlConnexion, htmlMessage } from "../functions/lib/pages.js";

const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };
const script = readFileSync(new URL("../js/theme-connexion.js", import.meta.url), "utf8");

test("la connexion a un bouton clair/sombre et charge le script de thème tôt", () => {
  for (const page of [htmlConnexion({}), htmlMessage({ titre: "Test", message: "Bonjour" })]) {
    assert.match(page, /<script src="\/js\/theme-connexion\.js"><\/script>[\s\S]*<style>/);
    assert.match(page, /<div class="entete-carte">[\s\S]*<button type="button" class="bouton-theme" id="theme-connexion" aria-pressed="false" aria-label="Activer le thème sombre"/);
    assert.match(page, /<main class="carte[^"]*">[\s\S]*id="theme-connexion"/);
    assert.doesNotMatch(page, /<header class="entete-page">/);
    assert.match(page, /html\.dark \{[\s\S]*--background: #1a1418;/);
    assert.match(page, /@media \(prefers-color-scheme: dark\) \{\s*html:not\(\.clair\) \{[\s\S]*--background: #1a1418;/);
    assert.doesNotMatch(page, /<script>(?!<\/script>)/);
  }
});

test("le script de thème est servi sans session et partage la clé de l’espace", async () => {
  const request = new Request("https://unira.exemple/js/theme-connexion.js");
  let suivi = false;
  const reponse = await onRequest({ request, env, next: async () => { suivi = true; return new Response("ok"); } });
  assert.equal(suivi, true);
  assert.equal(reponse.status, 200);
  assert.match(script, /var CLE = "unira-theme";/);
  assert.match(script, /classList\.toggle\("clair", choix === "clair"\)/);
});
