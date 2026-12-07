/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Le coffre-fort redemande le mot de passe à chaque entrée. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { coffreResteOuvert, htmlCoffreVerrouille, MOT_DE_PASSE_DEMO } from "../js/coffre.js";

test("le coffre ne reste ouvert que dans Courrier et documents › Coffre-fort, du côté qui l’a ouvert", () => {
  assert.equal(coffreResteOuvert({ role: "membre", vue: "papiers", sous: "documents" }, "membre"), true);
  assert.equal(coffreResteOuvert({ role: "membre", vue: "papiers", sous: null }, "membre"), true);
  assert.equal(coffreResteOuvert({ role: "membre", vue: "papiers", sous: "courrier" }, "membre"), false);
  assert.equal(coffreResteOuvert({ role: "membre", vue: "accueil" }, "membre"), false);
  assert.equal(coffreResteOuvert({ role: "intervenant", vue: "papiers", sous: "documents" }, "membre"), false);
  assert.equal(coffreResteOuvert({ role: "intervenant", vue: "papiers", sous: "documents" }, "intervenant"), true);
  assert.equal(coffreResteOuvert({ role: "intervenant", vue: "papiers", sous: null }, "intervenant"), false);
  assert.equal(coffreResteOuvert(null), false);
});

test("le coffre verrouillé dit seulement quoi faire, des deux côtés", () => {
  for (const role of ["membre", "intervenant"]) {
    const html = htmlCoffreVerrouille(role);
    assert.match(html, role === "membre" ? /Entre ton mot de passe pour ouvrir le coffre\./ : /Entrez votre mot de passe pour ouvrir le coffre\./);
    assert.doesNotMatch(html, /protégé/);
  }
});

test("l’écran verrouillé demande le mot de passe, fictif et déjà inscrit", () => {
  const html = htmlCoffreVerrouille();
  assert.match(html, /<h2 id="coffre-titre">Coffre-fort verrouillé<\/h2>/);
  assert.match(html, /data-action="coffre"/);
  const champ = html.match(/<input[^>]*id="coffre-mot"[^>]*>/)?.[0] || "";
  assert.match(champ, new RegExp(`type="password" value="${MOT_DE_PASSE_DEMO}"`));
  assert.match(champ, /autocomplete="off"/);
  assert.match(champ, /data-bwignore="true"/);
  assert.match(html, /Démo : un mot de passe fictif est déjà inscrit\./);
  assert.match(html, />Ouvrir le coffre</);
});

test("l’application verrouille le coffre par défaut, à la sortie et quand on cache l’écran", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /let coffreOuvert = "";/);
  assert.match(app, /courant === "documents" && coffreOuvert !== role\) corps = htmlCoffreVerrouille\(role\)/);
  assert.match(app, /if \(!coffreResteOuvert\(route, coffreOuvert\)\) coffreOuvert = "";/);
  assert.match(app, /function cacherEcran\(\) \{\s*coffreOuvert = "";/);
  assert.match(app, /form\.dataset\.action === "coffre"/);
});
