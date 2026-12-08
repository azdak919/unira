import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { EMPREINTE_SOURCES, PAQUET, SCENARIO, SECOURS } from "../functions/lib/paquet-integre.js";
import { integrerPaquet, politiqueApplication } from "../functions/_middleware.js";
import { empreinteSources } from "../scripts/paquet/empreinte.mjs";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");

test("le paquet classique est à jour par rapport aux sources", () => {
  assert.equal(EMPREINTE_SOURCES, empreinteSources());
});

test("le paquet classique est un script IIFE sans type=module ni import()", () => {
  assert.match(PAQUET, /^\s*\/\* Paquet classique Unira/);
  assert.match(PAQUET, /\(\(\)=>\{/);
  assert.doesNotMatch(PAQUET, /\bimport\s*\(/);
  assert.doesNotMatch(PAQUET, /\bexport\s*\{/);
  assert.doesNotMatch(PAQUET, /<\/script/i);
  assert.match(PAQUET, /empreinte-sources:/);
});

test("le scénario et le secours intégrés sont utilisables", () => {
  const scenario = JSON.parse(SCENARIO);
  assert.ok(Array.isArray(scenario.personnes) && scenario.personnes.length > 0);
  assert.match(SECOURS, /Votre espace n’a pas pu s’afficher/);
  assert.match(SECOURS, /\/api\/diagnostic/);
});

test("l’intégration remplace les repères de index.html", async () => {
  const page = integrerPaquet(lire("index.html"));
  assert.match(page, /data-unira="paquet"/);
  assert.match(page, /id="unira-scenario"/);
  assert.match(page, /data-unira="secours"/);
  assert.doesNotMatch(page, /type="module" src="js\/app\.js"/);
  assert.doesNotMatch(page, /src="\/js\/demarrage-secours\.js"/);
  const csp = await politiqueApplication(page);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /'sha256-/);
});

test("les versions classiques des bibliothèques optionnelles sont présentes", () => {
  for (const chemin of [
    "vendor/pdfjs/pdf-classique.js",
    "vendor/maplibre-gl/maplibre-classique.js",
    "vendor/material-web/material-web-classique.js",
    "vendor/altcha/altcha-classique.js",
  ]) {
    const texte = lire(chemin);
    assert.ok(texte.length > 1000, chemin);
    assert.doesNotMatch(texte, /\bexport\s*\{/);
  }
});
