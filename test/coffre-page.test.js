/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Coffre-fort : ce qui est à faire d’abord, puis les documents rangés par sorte, une ligne chacun,
   avec un seul état (pas « Échéance » + « Expire bientôt » + la date). */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");

test("le coffre montre À faire, puis Mes documents groupés par sorte", () => {
  const vue = app.slice(app.indexOf("function vueDocumentsMembre"), app.indexOf("function clavierTelephone"));
  assert.ok(vue.indexOf("À faire") < vue.indexOf("Mes documents"));
  assert.match(vue, /Object\.entries\(CATEGORIES\)/);
  assert.match(vue, /document\.validite === "bientot" \|\| document\.validite === "expire"/);
  assert.doesNotMatch(vue, /Le coffre se referme dès que vous quittez cette page\./);
  assert.doesNotMatch(vue, /Ces documents restent privés/);
  assert.doesNotMatch(vue, /barreFiltresDocuments/);
});

test("une ligne de document : un seul état, une seule action pour ouvrir, le partage visible", () => {
  const ligne = app.slice(app.indexOf("function etatDocument"), app.indexOf("function ligneARenouveler"));
  assert.match(ligne, /Expiré \$\{quand\}/);
  assert.match(ligne, /Expire \$\{quand\}/);
  assert.match(ligne, /data-voir="\$\{echapper\(document\.id\)\}">Voir</);
  assert.match(ligne, /<summary>Historique<\/summary>/);
  // Partager se voit sans ouvrir de repli ; la vignette n’est plus un deuxième bouton.
  assert.match(ligne, /\$\{controlePartage\(personne, document\)\}\n\s*<details class="doc-details">/);
  const vignette = app.slice(app.indexOf("function vignetteDocument"), app.indexOf("function controlePartage"));
  assert.doesNotMatch(vignette, /<button|data-voir/);
  assert.match(app, /toast\(event\.target\.checked \? \(equipe \? "Ton équipe peut le voir\." : "Une personne de confiance peut le voir\."\) : "Partage retiré\."\);/);
  assert.doesNotMatch(app, /<span class="pill pill-recue">Échéance<\/span>/);
});

test("une demande de partage nomme l’intervenant et le module, sans phrase explicative", async () => {
  const { htmlCarteDemandeElement } = await import("../js/acces-ui.js");
  const html = htmlCarteDemandeElement({
    id: "demande-essai",
    elementType: "document",
    intervenant: { nom: "Isabelle Tardif", organisme: "Aide juridique de Québec", role: "Avocate" },
  }, { icone: (nom) => `<svg data-icone="${nom}"></svg>` });
  assert.match(html, /<h3>Isabelle Tardif<\/h3>/);
  assert.match(html, /Avocate, Aide juridique de Québec/);
  assert.match(html, /Coffre-fort/);
  assert.match(html, /data-reponse-demande="demande-essai" data-decision="accepter"/);
  assert.doesNotMatch(html, /Si vous acceptez|demande à voir/);
  assert.match(ecrans, /htmlCarteDemandeElement/);
  // La pièce demandée est nommée (sans phrase), pour ne pas accepter à l’aveugle.
  const nommee = htmlCarteDemandeElement({ id: "d2", elementType: "document", intervenant: { nom: "Isabelle Tardif" } }, { icone: () => "", element: "Constat d’infraction" });
  assert.match(nommee, /<p class="demande-objet">Constat d’infraction<\/p>/);
  assert.doesNotMatch(html, /demande-objet/);
});

test("le coffre ouvert s’annonce dans la page, sans recouvrir les actions", () => {
  const papiers = app.slice(app.indexOf("function vuePapiers"), app.indexOf("function titreMobileTextos"));
  assert.match(papiers, /class="notice coffre-statut" role="status"/);
  assert.match(papiers, /Coffre-fort ouvert\. Il se referme dès que \$\{role === "membre" \? "tu en sors" : "vous en sortez"\}\./);
  assert.match(papiers, /avisCoffre\}\$\{corps/);
  const ouverture = app.slice(app.indexOf('form.dataset.action === "coffre"'), app.indexOf('form.dataset.action === "procuration"'));
  assert.doesNotMatch(ouverture, /toast\(/);
});
