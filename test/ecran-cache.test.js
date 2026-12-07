/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Cacher l’écran » cache l’écran sans fermer la session : l’écran caché n’emploie aucun mot de fermeture. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const debut = app.indexOf("function afficherSortie()");
const corps = app.slice(debut, app.indexOf("\n}\n", debut));

test("l’écran caché a un titre neutre, aucun texte explicatif et un seul bouton « Afficher »", () => {
  assert.ok(debut > 0);
  assert.doesNotMatch(corps, /Session fermée|Vous avez quitté|Rien de personnel|Reprendre</);
  assert.match(corps, /titreEl\.textContent = "Écran caché"/);
  assert.match(corps, /id="reprendre">Afficher<\/button>/);
  assert.equal((corps.match(/<button/g) || []).length, 1);
  assert.doesNotMatch(corps, /<p>/);
});

test("la vraie déconnexion (« Quitter rapidement ») garde son propre écran de sortie", () => {
  const sortie = readFileSync(new URL("../js/sortie-rapide.js", import.meta.url), "utf8");
  assert.match(sortie, /quitte|quitté/i);
});
