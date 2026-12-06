/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adresse de réponse (Reply-To) des courriels envoyés par Resend. */

import assert from "node:assert/strict";
import test from "node:test";

import { envoyerCourriel } from "../functions/lib/courriel.js";

const MESSAGE = { sujet: "Unira : essai", texte: "Bonjour", html: "<p>Bonjour</p>" };

async function corpsEnvoye(env) {
  let corps = null;
  const ok = await envoyerCourriel(env, async (_url, init) => {
    corps = JSON.parse(init.body);
    return new Response("{}", { status: 200 });
  }, ["intervenant@exemple.ca"], MESSAGE);
  assert.equal(ok, true);
  return corps;
}

test("Resend : les réponses vont à COURRIEL_REPONSE", async () => {
  const corps = await corpsEnvoye({ RESEND_API_KEY: "re_test", COURRIEL_EXPEDITEUR: "Unira <avis@unira.exemple>", COURRIEL_REPONSE: "responsable@exemple.ca" });
  assert.equal(corps.from, "Unira <avis@unira.exemple>");
  assert.equal(corps.reply_to, "responsable@exemple.ca");
});

test("Resend : sans adresse de réponse valide, aucun reply_to", async () => {
  assert.equal("reply_to" in await corpsEnvoye({ RESEND_API_KEY: "re_test" }), false);
  assert.equal("reply_to" in await corpsEnvoye({ RESEND_API_KEY: "re_test", COURRIEL_REPONSE: "pas une adresse" }), false);
});
