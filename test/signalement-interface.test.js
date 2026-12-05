import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const index = lire("index.html");
const app = lire("js/app.js");

test("la fenêtre de signalement montre l’aperçu, la case à décocher et le journal repliable", () => {
  const dialogue = index.slice(index.indexOf('id="signalement"'), index.indexOf("<!-- Tester l’audio"));
  assert.match(dialogue, /id="signalement-joindre-capture"/);
  assert.match(dialogue, /Joindre la capture de l’écran/);
  assert.match(dialogue, /<img id="signalement-capture-img"[^>]*alt="[^"]+"/);
  assert.match(dialogue, /<details class="signalement-journal">[\s\S]*Voir le journal technique[\s\S]*id="signalement-journal-texte"/);
  assert.match(dialogue, /brouillés avant l’envoi/);
  assert.match(dialogue, /Le journal ne contient rien de personnel/);
  assert.match(index, /href="css\/signalement\.css"/);
});

test("le journal écoute dès le premier import, et la capture précède l’ouverture de la fenêtre", () => {
  const premier = app.split("\n").find((ligne) => ligne.startsWith("import"));
  assert.equal(premier, 'import "./journal-bogue-demarrage.js";');
  assert.match(app, /ouvrirSignalement\(\{ titre: titreEcranNeutre\(titreDe\(route\), route\), noms: nomsPourCapture\(\) \}\)/);
  const ui = lire("js/signalement-ui.js");
  assert.ok(ui.indexOf("await prendreCapture") < ui.indexOf("showModal()"));
  assert.match(app, /piecesJointes\(\)/);
  assert.match(app, /getElementById\("signalement"\)\?\.addEventListener\("close", \(\) => oublierSignalement\(\)\)/);
});

test("la capture n’utilise ni partage d’écran ni service externe", () => {
  const capture = lire("js/capture-ecran.js");
  assert.doesNotMatch(capture, /getDisplayMedia|mediaDevices/);
  assert.doesNotMatch(lire("js/signalement-ui.js"), /getDisplayMedia|mediaDevices/);
  assert.match(capture, /vendor\/modern-screenshot\/modern-screenshot\.mjs/);
  assert.doesNotMatch(capture, /https?:\/\//);
});

test("la bibliothèque de capture est fournie avec sa licence, déclarée partout", () => {
  assert.ok(existsSync(new URL("../vendor/modern-screenshot/modern-screenshot.mjs", import.meta.url)));
  assert.match(lire("vendor/modern-screenshot/LICENSE"), /MIT License/);
  assert.match(lire("THIRD_PARTY.md"), /modern-screenshot.*MIT/);
  assert.match(lire("licences/index.html"), /modern-screenshot.*MIT/s);
  // Pas de Worker : la politique worker-src 'self' interdirait un blob.
  assert.doesNotMatch(lire("js/capture-ecran.js"), /workerUrl/);
});

test("le titre d’écran envoyé et l’en-tête n’ont aucun nom de personne", () => {
  const ui = lire("js/signalement-ui.js");
  assert.match(ui, /Accueil/);
  assert.doesNotMatch(app, /ecran: titreDe\(/);
});

test("les zones sensibles de l’interface portent data-prive", () => {
  assert.match(app, /<small data-prive>/);
  assert.match(app, /<p class="meta" data-prive>/);
});
