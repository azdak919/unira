import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { htmlBadgesPartage, htmlVisio } from "../js/ecrans.js";

const lire = (chemin) => readFileSync(new URL(chemin, import.meta.url), "utf8");
const app = lire("../js/app.js");
const css = lire("../css/unira.css");
const index = lire("../index.html");

test("le pied de la barre latérale range les outils de démo dans une fenêtre Material opaque", () => {
  assert.doesNotMatch(index, /Les changements restent dans ce navigateur/);
  // « Affichage et démo » : un bouton de l’en-tête, comme les autres, qui ouvre une fenêtre par-dessus ; plus rien dans la barre de gauche.
  assert.match(index, /<div class="outils">\s*<button type="button" class="btn btn-icone btn-demo" id="outils-demo-fenetre-ouvrir" data-feuille-ouvrir="outils-demo-fenetre"[^>]*aria-label="Affichage et démo"[^>]*><svg/);
  assert.match(index, /<\/header>\s*<md-dialog class="feuille-materiel" id="outils-demo-fenetre"/);
  assert.doesNotMatch(index.slice(index.indexOf('<aside class="admin-sidebar"'), index.indexOf("</aside>")), /outils-demo|Affichage et démo/);
  assert.match(index, /data-compte-relais="#outils-demo-fenetre-ouvrir"><div slot="headline">Affichage et démo/);
  assert.doesNotMatch(index, /id="alleger"|Alléger l’affichage|unira-leger/);
  assert.match(index, /id="revenir"/);
});

test("tout repli ressemble à un bouton, avec un chevron", () => {
  assert.match(css, /details\.replie > summary::after/);
  assert.match(css, /details\.replie > summary,[\s\S]*?border: 1px solid var\(--input\)/);
});

test("l’agenda s’ouvre en liste, le mois reste en colonnes, la planification s’ouvre par-dessus la page", () => {
  assert.match(app, /mode: "liste", fenetre: null/);
  assert.match(app, /class="agenda-colonnes"/);
  assert.match(css, /\.agenda-colonnes \{ grid-template-columns:/);
  assert.doesNotMatch(app, /id="planifier-replie"/);
  assert.match(app, /ouvrirFenetreAgenda\(\{ type: "planifier"/);
  assert.match(index, /<dialog id="agenda-fenetre" class="agenda-fenetre" aria-labelledby="agenda-fenetre-titre">/);
  assert.doesNotMatch(app, /Rien dans cette période/);
});

test("la visioconférence n’affiche plus l’adresse brute, seulement le bouton", () => {
  const html = htmlVisio({ visio: "https://visio.exemple/r", titre: "Rencontre" });
  assert.match(html, /Rejoindre la rencontre/);
  assert.doesNotMatch(html, />https:\/\/visio\.exemple\/r</);
});

test("le badge de partage ne dit pas « mon équipe » côté intervenant", () => {
  const html = htmlBadgesPartage({ consentements: { partage: true }, acces: [] }, { partageEquipe: true });
  assert.doesNotMatch(html, /mon équipe/);
});

test("un rendez-vous confirmé est une pastille d’état, pas un faux bouton", () => {
  const carte = app.slice(app.indexOf("function carteEvenement("), app.indexOf("function grilleAgenda("));
  assert.doesNotMatch(carte, /<span class="pill pill-repondue">Confirmé<\/span>/);
  assert.match(carte, /agenda-detail-entete/);
});

test("le nom dans « Appels récents » garde une taille normale", () => {
  assert.match(css, /\.appel-identite \.appel-nom \{/);
  assert.doesNotMatch(css, /^\.appel-nom \{ margin: 0; font-size: clamp/m);
});

test("un filtre actif se voit", () => {
  assert.match(css, /\.btn\[aria-pressed="true"\] \{ background: var\(--accent\)/);
});

test("la récupération d’accès n’a pas de titre répété sous son repli", () => {
  assert.match(app, /panneauRecuperation\(personne, "intervenant", \{ sansTitre: true \}\)/);
});
