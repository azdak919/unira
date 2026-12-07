/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courriel, textos, téléphone et agenda : pleine hauteur, sans défilement de page. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");
const scenario = readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8");

test("sur ordinateur, les vues à panneaux remplissent la hauteur sous l’en-tête", () => {
  const messages = css.slice(css.indexOf("@media (min-width: 48rem) {\n  html:has(body[data-ecran=\"messages\"])"));
  assert.match(messages, /html:has\(body\[data-ecran="messages"\]\),\s*body\[data-ecran="messages"\] \{ overflow: hidden; height: 100dvh; \}/);
  assert.match(messages, /body\[data-ecran="messages"\] \.admin-cadre \{ overflow: hidden; \}/);
  assert.match(messages, /body\[data-ecran="messages"\] \.admin-app \{/);
  assert.match(messages, /height: 100%;/);
  assert.match(messages, /align-content: stretch;/);
  assert.match(messages, /grid-template-rows: auto auto minmax\(0, 1fr\);/);
  assert.match(messages, /:is\(\.courriel-app, \.messagerie-cadre, \.telephone-app\) \{/);
  assert.match(messages, /min-height: 0;/);
  assert.match(messages, /height: 100%;/);
  assert.match(messages, /:is\(\.conversations, \.courriel-liste, \.cm-liste\) \{\s*contain: paint;/);

  const agenda = css.slice(css.indexOf("@media (min-width: 64rem) {\n  html:has(body[data-ecran=\"agenda\"])"));
  assert.match(agenda, /body\[data-ecran="agenda"\] \.admin-cadre \{ overflow: hidden; \}/);
  assert.match(agenda, /grid-template-rows: auto auto minmax\(0, 1fr\);/);
  assert.match(agenda, /\.agenda-colonnes \{/);
  assert.match(agenda, /height: 100%;/);
  assert.match(agenda, /\.agenda-col-avenir \.entity-list \{/);
  assert.match(agenda, /overflow: auto;/);
  assert.match(agenda, /\.agenda-col-detail \{/);
  assert.match(agenda, /position: static;/);
});

test("aucune hauteur de panneau n’est calculée par un décalage en rem sur 100dvh", () => {
  assert.doesNotMatch(css, /100dvh - 19rem/);
  assert.doesNotMatch(css, /100dvh - 18\.5rem/);
  assert.doesNotMatch(css, /min\(34rem, calc\(100dvh - 14rem/);
});

test("le panneau vide centre le message, sans boîte pointillée", () => {
  assert.match(css, /:is\(\.courriel-lecture, \.fil-zone\):has\(> \.empty-state:only-child\) \{/);
  assert.match(css, /justify-content: center;/);
  assert.match(css, /:is\(\.courriel-lecture, \.fil-zone\) > \.empty-state:only-child \{/);
  assert.match(css, /border: 0;/);
  assert.match(ecrans, /Choisissez une conversation\./);
  assert.doesNotMatch(ecrans, /Choisissez une conversation, ou écrivez un nouveau message\./);
});

test("la donnée de démo du courrier à récupérer ne parle plus d’un comptoir", () => {
  assert.match(scenario, /Récupération du courrier à la Maison des Berges/);
  assert.doesNotMatch(scenario, /Récupération du courrier au comptoir/);
  assert.doesNotMatch(scenario, /Comptoir postal/);
  assert.doesNotMatch(scenario, /attend au comptoir/);
  assert.doesNotMatch(scenario, /Nouveau courrier au comptoir/);
  assert.match(scenario, /comptoir alimentaire/);
  assert.match(scenario, /"id": "rdv-comptoir"/);
});
