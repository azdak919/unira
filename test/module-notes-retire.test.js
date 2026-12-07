/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Le module Notes est retiré de l’interface ; les données déjà enregistrées restent. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { IDS_MODULES, MODULES_ACCES, MODULES_EQUIPE_SOINS, moduleConnu } from "../js/acces-modules.js";
import { demandesEnAttente, notificationsEquipe } from "../js/boite.js";
import { ONGLETS_PRINCIPAUX } from "../js/barre-mobile.js";
import { CHAMPS_SAISIE, cleDeFormulaire } from "../js/brouillons-saisie.js";
import { personnesInitiales, trouverPersonne } from "../js/store.js";

const l = (url) => readFileSync(new URL(url, import.meta.url), "utf8");

test("le module Notes n’apparaît plus dans la navigation ni la barre d’onglets", () => {
  const app = l("../js/app.js");
  const barre = l("../js/barre-mobile.js");
  assert.doesNotMatch(app, /\["notes", "Notes", "notes"\]/);
  assert.match(app, /const VUES_MEMBRE = \["accueil", "messages", "papiers", "agenda", "parcours", "acces"/);
  assert.match(app, /const VUES_INTERVENANT = \["tableau", "personnes", "formulaires", "support"/);
  assert.doesNotMatch(app, /function vueNotes\(/);
  assert.doesNotMatch(app, /htmlNotes/);
  assert.deepEqual(ONGLETS_PRINCIPAUX.membre, ["accueil", "courriel", "textos", "telephone"]);
  assert.deepEqual(ONGLETS_PRINCIPAUX.intervenant, ["tableau", "dossier", "agenda", "papiers"]);
  assert.doesNotMatch(barre, /Notes/);
  const page = l("../index.html");
  assert.doesNotMatch(page, /#\/membre\/notes|#\/intervenant\/notes/);
});

test("un ancien lien Notes renvoie à l’accueil ou aux usagers", () => {
  const app = l("../js/app.js");
  assert.match(
    app,
    /if \(vue === "notes"\) return \{ vue: role === "intervenant" \? "tableau" : "accueil", sous: null, id: null \};/,
  );
});

test("les cases d’accès n’offrent plus le module Notes", () => {
  assert.deepEqual(IDS_MODULES, ["courriel", "textos", "telephone", "coffre", "courrier", "agenda", "demarches"]);
  assert.equal(MODULES_ACCES.some((item) => item[0] === "notes"), false);
  assert.equal(MODULES_EQUIPE_SOINS.includes("notes"), false);
  assert.equal(moduleConnu("notes"), false);
});

test("les demandes et avis liés aux notes ne s’affichent plus, les données restent", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.ok(Array.isArray(mathieu.notes));
  assert.equal(mathieu.notes.some((note) => note.id === "note-rappel"), true);
  assert.equal(mathieu.demandesAcces.some((demande) => demande.id === "demande-note" && demande.statut === "en-attente"), true);
  assert.equal(demandesEnAttente(mathieu, "").some((demande) => demande.elementType === "note"), false);
  assert.equal(demandesEnAttente(mathieu, "").some((demande) => demande.elementType === "document"), true);
  assert.equal((mathieu.notificationsPartage || []).some((item) => item.elementType === "note" && !item.lu), true);
  assert.equal(notificationsEquipe(personnes).some((item) => item.elementType === "note"), false);
});

test("il n’y a ni écran, ni brouillon, ni route d’API pour les notes", () => {
  const ecrans = l("../js/ecrans.js");
  const css = l("../css/unira.css");
  const middleware = l("../functions/_middleware.js");
  const fonctions = l("../functions/_middleware.js") + l("../functions/lib/pages.js");
  assert.doesNotMatch(ecrans, /export function htmlNotes|notes-app|Nouvelle note/);
  assert.doesNotMatch(css, /\.notes-app|\.note-editeur|\.note-ligne/);
  assert.equal("note" in CHAMPS_SAISIE, false);
  assert.equal(cleDeFormulaire({ dataset: { action: "note" }, elements: { namedItem: () => ({ value: "n1" }) } }, "membre"), "");
  assert.doesNotMatch(middleware, /\/api\/notes|chemin === "\/notes"/);
  assert.doesNotMatch(fonctions, /\/api\/notes/);
  const schema = ["002_admin.sql", "003_compte.sql", "004_courriel.sql", "005_identite.sql", "006_cycle_vie.sql", "comptes.sql"]
    .map((nom) => l(`../schema/${nom}`))
    .join("\n");
  assert.doesNotMatch(schema, /CREATE TABLE[^;]*notes/i);
});

test("le courriel personnel de l’auteur n’apparaît pas dans les fichiers touchés", () => {
  for (const rel of [
    "../js/app.js",
    "../js/acces-modules.js",
    "../CHANTIERS.md",
    "../README.md",
    "../docs/efvp-brouillon.md",
    "../confidentialite/index.html",
    "../docs/juridique/politique-confidentialite.md",
  ]) {
    assert.doesNotMatch(l(rel), /charles@tison\.pro/i, rel);
  }
});
