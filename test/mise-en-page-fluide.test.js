/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Demi-écran et fenêtres étroites : la plateforme s’ajuste à la place qu’elle a. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("de 48 à 75 rem, la barre latérale devient un rail d’icônes à libellés courts", () => {
  const rail = css.slice(css.indexOf("@media (min-width: 48rem) and (min-height: 32rem) and (max-width: 74.99rem) {\n  .admin-app {"));
  assert.match(rail, /grid-template-columns: 5\.5rem minmax\(0, 1fr\);/);
  assert.match(rail, /\.admin-nav \.nav-libelle \{ display: none; \}/);
  assert.match(rail, /\.admin-nav \.nav-court \{ display: block;/);
  assert.match(app, /<span class="nav-libelle">\$\{echapper\(libelle\)\}<\/span><span class="nav-court">\$\{echapper\(court\)\}<\/span>/);
  assert.match(app, /title="\$\{echapper\(libelle\)\}"/);
  assert.match(index, /id="outils-demo-fenetre-ouvrir"[^>]*aria-label="Affichage et démo"/);
  assert.match(index, /<p class="pied-licence"><span class="nav-libelle">Logiciel libre · <\/span><a href="\/licences\/">AGPL-3\.0<\/a>/);
});

test("l’en-tête passe à la ligne au lieu d’écraser le titre", () => {
  assert.match(css, /\.admin-header \{\s*display: flex;\s*flex-wrap: wrap;/);
  assert.match(css, /#titre \{\s*flex: 1 1 14rem;\s*min-width: min\(14rem, 100%\);/);
});

test("l’accueil et le calendrier se règlent sur la largeur du contenu (requêtes de conteneur)", () => {
  assert.match(css, /#admin-main \{ container: contenu \/ inline-size; \}/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.accueil-grille/);
  assert.doesNotMatch(css, /accueil-actions/);
  assert.match(css, /@container \(max-width: 28rem\) \{\s*\.calendrier-apercu \.calendrier-entete \{ flex-wrap: wrap; \}/);
});

test("Ressources : deux colonnes de ressources quand le contenu est assez large", () => {
  // Maçonnerie : les cartes s’emboîtent dans la colonne la plus courte, une colonne au téléphone.
  assert.match(readFileSync(new URL("../js/repertoire-211.js", import.meta.url), "utf8"), /class="pile pres-liste cartes-maconnerie"/);
  assert.match(css, /\.cartes-maconnerie \{/);
});

test("Usagers : deux colonnes de fiches quand le contenu est assez large", () => {
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.grille-usagers \{/);
  assert.match(css, /\.grille-usagers \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("le dossier intervenant est une grille dense pleine largeur, le recueil se déplie", () => {
  assert.match(css, /#admin-main:has\(\.espace-usager\),\s*#admin-main:has\(\.entree-usagers\) \{[^}]*width:\s*100%/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.zones-usager \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); \}/);
  assert.match(css, /\.zone-compte,\s*\.zone-acces,\s*\.zone-conformite \{ grid-column: 1 \/ -1; \}/);
  assert.match(css, /\.compte-faits dd \{[^}]*flex-wrap:\s*nowrap/);
  const vue = app.slice(app.indexOf("function vueEspaceUsager"), app.indexOf("function resumePersonne"));
  const ordre = ["zoneCompte", "zoneAFaire", "zoneRendezVous", "zoneAcces"].map((nom) => vue.indexOf(nom));
  assert.ok(ordre.every((i, n) => i >= 0 && (n === 0 || i > ordre[n - 1])), String(ordre));
  assert.match(app, /data-recueil-ouvrir/);
  assert.match(app, /htmlRecueilConsentement/);
  assert.match(app, /recueil-panneau/);
  assert.doesNotMatch(vue, /zoneSuivi/);
});

test("Accès : deux colonnes de cartes quand le contenu est assez large", () => {
  assert.match(app, /class="pile acces-liste cartes-maconnerie"/);
  assert.match(css, /@container contenu \(min-width: 46rem\) \{\s*\.acces-liste \{/);
  assert.match(css, /\.acces-liste \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("la fiche aligne les faits du compte et ne les étire pas à la carte voisine", () => {
  assert.match(css, /\.compte-faits \{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
  assert.match(css, /\.compte-faits > div \{ display: contents; \}/);
  assert.match(css, /\.compte-faits dd \{[^}]*font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.zones-usager \{[^}]*align-items:\s*start/);
});

test("demi-écran d’abord : une colonne de lecture, puis une colonne d’appoint quand le contenu atteint 68 rem", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(css, /\.page-duo \{ display: grid; gap: 1\.5rem; max-width: var\(--largeur-lecture\); min-width: 0; \}/);
  assert.match(css, /@container contenu \(min-width: 68rem\) \{\s*\.page-duo \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(18rem, 30rem\);/);
  assert.match(css, /@container contenu \(min-width: 68rem\) \{\s*\.flux-duo \{/);
  for (const page of ["courrier-page", "coffre-page", "acces-page", "perte-page", "courrier-intervenant", "agenda-liste-page"]) {
    // Une classe d’appoint peut suivre (ex. « coffre-page duo-dessus »).
    assert.match(app, new RegExp(`pageDuo\\("${page}[ "]`), page);
  }
  assert.match(app, /<div class="formulaires-page flux-duo">/);
  // Les cinq stades tiennent sur une ligne en demi-écran.
  assert.match(css, /@container contenu \(min-width: 40rem\) \{\s*\.parcours-legende-ligne \{ grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/);
});

test("courriel en demi-écran : les dossiers dans un tiroir (☰), comme au téléphone ; colonne de gauche au-delà de 75 rem", () => {
  const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");
  assert.match(ecrans, /<div class="courriel-barre" id="courriel-dossiers" popover/);
  assert.match(ecrans, /class="courriel-menu" popovertarget="courriel-dossiers" aria-label="Ouvrir les dossiers"/);
  assert.match(ecrans, /class="courriel-ecrire" data-nouveau-courriel aria-label="Écrire un courriel"/);
  assert.match(css, /@media \(max-width: 74\.99rem\) \{\s*\.courriel-app \.courriel-barre\[popover\]:not\(:popover-open\) \{ display: none; \}/);
  assert.match(css, /\.courriel-menu, \.courriel-ecrire, \.courriel-dossier-titre \{ display: none; \}/);
});
