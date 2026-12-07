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
  assert.match(index, /<div class="outils-demo">\s*<button type="button" class="outils-demo-bouton" id="outils-demo-fenetre-ouvrir" data-feuille-ouvrir="outils-demo-fenetre"[^>]*title="Affichage et démo">.*<span class="nav-libelle">Affichage et démo<\/span><span class="nav-court">Démo<\/span><\/button>\s*<md-dialog class="feuille-materiel" id="outils-demo-fenetre"/);
  assert.doesNotMatch(index, /id="alleger"|Alléger l’affichage|unira-leger/);
  assert.match(index, /id="revenir"/);
});

test("tout repli ressemble à un bouton, avec un chevron", () => {
  assert.match(css, /details\.replie > summary::after/);
  assert.match(css, /details\.replie > summary,[\s\S]*?border: 1px solid var\(--input\)/);
});

test("l’agenda se lit en colonnes et la planification est repliée", () => {
  assert.match(app, /class="agenda-colonnes"/);
  assert.match(app, /<details class="panel replie" id="planifier-replie"><summary>Planifier une rencontre<\/summary>/);
  assert.match(css, /\.agenda-colonnes \{ grid-template-columns:/);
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
  const carte = app.slice(app.indexOf("function carteRendezVous"), app.indexOf("function vueRendezVous"));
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
