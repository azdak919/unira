/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Pied de page copyleft, titulaire et courriel du projet. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

import { htmlConnexion, htmlMessage, htmlNip, htmlPiedLicence, MENTION_COPYLEFT } from "../functions/lib/pages.js";

const require = createRequire(import.meta.url);
const mention = /<span class="symbole-copyleft" aria-label="Copyleft">©<\/span>&nbsp;2026&nbsp;Charles Tison/;
const cssSymbole = /\.symbole-copyleft \{\s*display: inline-block;\s*transform: scaleX\(-1\);\s*\}/;

function echapper(texte) {
  return new RegExp(texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

test("le pied de page de l’interface affiche un © inversé et le nom du titulaire", () => {
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(index, /<meta name="author" content="Charles Tison">/);
  assert.equal(index.split("symbole-copyleft").length - 1, 2);
  assert.match(index, echapper(htmlPiedLicence({ barre: true })));
  assert.match(index, echapper(htmlPiedLicence()));
  assert.match(css, cssSymbole);
});

test("les pages de connexion portent le même pied et le même symbole", () => {
  for (const page of [htmlConnexion({}), htmlMessage({ titre: "Test", message: "Bonjour" }), htmlNip()]) {
    assert.match(page, /<meta name="author" content="Charles Tison">/);
    assert.match(page, mention);
    assert.match(page, cssSymbole);
    assert.match(page, echapper(htmlPiedLicence()));
  }
  assert.match(MENTION_COPYLEFT, mention);
});

test("la page des licences, le manifeste npm et le README portent le titulaire et le courriel", () => {
  const licences = readFileSync(new URL("../licences/index.html", import.meta.url), "utf8");
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const paquet = require("../package.json");
  assert.match(licences, /<meta name="author" content="Charles Tison">/);
  assert.match(licences, /<span class="symbole-copyleft" aria-label="Copyleft">©<\/span> 2026 Charles Tison/);
  assert.match(licences, cssSymbole);
  assert.match(licences, /mailto:charles@tison\.pro/);
  assert.doesNotMatch(licences, /azdak-qc@proton\.me/);
  assert.equal(paquet.author, "Charles Tison <charles@tison.pro>");
  assert.equal(paquet.license, "AGPL-3.0-or-later");
  assert.match(readme, /Droits d’auteur : Charles Tison, 2026/);
  assert.match(readme, /\[charles@tison\.pro\]\(mailto:charles@tison\.pro\)/);
});

test("Azdak et le courriel Proton ne restent que dans les adresses du compte GitHub", () => {
  const fichiers = [
    "../index.html",
    "../README.md",
    "../THIRD_PARTY.md",
    "../package.json",
    "../licences/index.html",
    "../functions/lib/pages.js",
    "../css/unira.css",
  ];
  for (const chemin of fichiers) {
    const texte = readFileSync(new URL(chemin, import.meta.url), "utf8");
    assert.doesNotMatch(texte, /azdak-qc@proton\.me/);
    const sansCompte = texte.replace(/azdak919/g, "");
    assert.doesNotMatch(sansCompte, /Azdak/i);
  }
});
