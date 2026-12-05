/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courriel sur petit écran : le balisage Material ne sert que sur petit écran ; le bureau ne change pas.
   Les mesures dans un navigateur sont dans e2e/courriel.mjs (travail « courriel » de la CI). */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { htmlCourriel } from "../js/ecrans.js";
import { personnesInitiales, trouverPersonne } from "../js/store.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const ci = readFileSync(new URL("../.github/workflows/verification.yml", import.meta.url), "utf8");
const entree = readFileSync(new URL("../vendor/material-web/entree.js", import.meta.url), "utf8");

const personne = () => trouverPersonne(personnesInitiales(scenario), scenario.membreDemo);
const base = { dossier: "reception", recherche: "", quota: 0, plafond: 15, plafondFerme: 20 };

test("bureau : sans l’indicateur petit écran, le balisage reste celui d’avant", () => {
  const html = htmlCourriel(personne(), { ...base, id: "courriel-rdv" });
  assert.match(html, /courriel-app est-lecture/);
  assert.match(html, /Retour aux courriels/);
  assert.doesNotMatch(html, /md-fab|md-list-item|courriel-materiel/);
});

test("petit écran, liste : recherche, tiroir, bouton « Écrire », sans gros bouton ni quota", () => {
  const html = htmlCourriel(personne(), { ...base, id: null, mobile: true });
  assert.match(html, /<md-fab class="msg-bouton-nouveau cm-ecrire"[^>]*label="Écrire"/);
  assert.match(html, /id="recherche-courriel"/);
  assert.match(html, /<dialog class="cm-tiroir"/);
  assert.doesNotMatch(html, /Nouveau courriel<\/button>|Envois aujourd/);
});

test("petit écran, lecture : un seul retour, actions en icônes avec libellé, Répondre au bas", () => {
  const html = htmlCourriel(personne(), { ...base, id: "courriel-rdv", mobile: true });
  assert.doesNotMatch(html, /Retour aux courriels/);
  for (const libelle of ["Supprimer", "Marquer non lu"]) assert.match(html, new RegExp(`<md-icon-button type="button" class="cm-icone" aria-label="${libelle}" title="${libelle}"`));
  assert.match(html, /<div class="cm-bas">[\s\S]*cm-repondre[\s\S]*cm-transferer/);
  assert.match(html, /<h2 class="cm-objet">/);
  assert.doesNotMatch(html, /champ-libelle/);
});

test("petit écran, rédaction : Envoyer en icône, menu ⋮, quota en petit, sans Fermer ni phrase fixe", () => {
  const html = htmlCourriel(personne(), { ...base, id: null, mobile: true, composition: { mode: "nouveau" } });
  assert.match(html, /<md-filled-icon-button class="cm-envoyer" type="submit" aria-label="Envoyer"/);
  assert.match(html, /data-enregistrer-brouillon[\s\S]*data-supprimer-brouillon-materiel/);
  assert.match(html, /class="cm-quota">Envois aujourd’hui/);
  assert.doesNotMatch(html, /data-fermer-courriel|Enregistré automatiquement/);
});

test("le CSS suit la hauteur dynamique, et la CI lance le parcours « courriel »", () => {
  assert.match(css, /Courriel, petit écran/);
  assert.match(css, /\.cm-tiroir \{[^}]*height: 100dvh/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(ci, /node e2e\/courriel\.mjs/);
  for (const composant of ["menu/menu.js", "menu/menu-item.js", "button/filled-button.js"]) assert.ok(entree.includes(composant), composant);
});
