import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("un état de chargement s’affiche avant le premier rendu", () => {
  assert.match(page, /class="chargement" role="status" data-chargement>Chargement de votre espace…/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.chargement::before \{ animation: none; \}/);
});

test("sans JavaScript, les boutons inertes sont cachés et aucun nom n’est affiché", () => {
  assert.match(page, /<noscript><style>[\s\S]*#quitter-rapidement, #signaler-bogue \{ display: none !important; \}/);
  assert.doesNotMatch(page, /Mathieu Bérubé/);
  assert.match(page, /demandez de l’aide à un intervenant/);
});

test("l’erreur de lecture parle en mots simples, sans gestionnaire en ligne", () => {
  assert.match(app, /Votre espace n’a pas pu s’afficher/);
  assert.match(app, /<summary>Détail technique<\/summary>/);
  assert.doesNotMatch(app, /onclick=/);
});

test("les cibles tactiles restent d’au moins 44 px", () => {
  assert.match(css, /\.ligne-choix \{[^}]*min-height: 44px/);
  assert.match(css, /\.calendrier-jour \{[^}]*min-height: 2\.75rem/);
  assert.match(css, /h2 > a\.nom-lien,\nh3 > a\.nom-lien \{[^}]*min-height: 44px/);
  assert.doesNotMatch(css, /\.agenda-jour\.hors \{[^}]*opacity/);
});
