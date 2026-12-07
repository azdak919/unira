/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Mes préférences » : des choix, une question à la fois, « Autre » seulement avec un champ court,
   et jamais de numéro ni de courriel demandé. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { htmlQuestions } from "../js/assistant.js";
import { htmlFeuille } from "../js/feuille.js";
import { OPTIONS_FICHE, enregistrerFiche, ficheNormalisee } from "../js/store.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("la fiche ramène une ancienne note en texte libre à des choix connus", () => {
  const fiche = ficheNormalisee({ partagee: true, langue: "Créole", joindre: "Le matin, par texto", accessibilite: "Je me déplace avec une canne.", demarches: "Logement" });
  assert.equal(fiche.langue, "autre");
  assert.equal(fiche.langueAutre, "Créole");
  assert.deepEqual(fiche.accessibilite, []);
  assert.deepEqual(fiche.demarches, []);
  assert.ok(!("joindre" in fiche) && !("moment" in fiche) && !("canal" in fiche));
  assert.equal(ficheNormalisee({ langue: "Français" }).langue, "francais");
});

test("une valeur par champ : moment et moyen de contact ne se mélangent pas", () => {
  const personnes = [{ id: "p", ficheVolontaire: {} }];
  const { fiche } = enregistrerFiche(personnes, "p", { moments: ["matin", "soir", "minuit"], accessibilite: ["vue", "inconnu"], accessibiliteAutre: "x".repeat(200), demarchesAutre: "ignoré" });
  assert.deepEqual(fiche.moments, ["matin", "soir"]);
  assert.deepEqual(fiche.accessibilite, ["vue"]);
  assert.equal(fiche.accessibiliteAutre, "", "le champ Autre est vidé quand « Autre » n’est pas choisi");
  const avecAutre = enregistrerFiche(personnes, "p", { accessibilite: ["autre"], accessibiliteAutre: "x".repeat(200) }).fiche;
  assert.equal(avecAutre.accessibiliteAutre.length, 40);
});

test("les choix ne demandent jamais un numéro ni un courriel", () => {
  const libelles = Object.values(OPTIONS_FICHE).flat().map(([, libelle]) => libelle).join(" | ");
  assert.doesNotMatch(libelles, /numéro|téléphone portable|adresse courriel/i);
  assert.ok(!OPTIONS_FICHE.canaux.some(([id]) => id === "autre"), "pas d’« Autre » pour joindre : il demanderait un numéro");
});

test("l’assistant pose une question à la fois, en choix, avec un champ Autre masqué", () => {
  const html = htmlQuestions("t", [
    { id: "a", question: "Quoi ?", mode: "multiple", options: [["x", "X"], ["autre", "Autre"]], valeur: ["x"], autre: { nom: "aAutre", etiquette: "Quoi d’autre ?" } },
    { id: "b", question: "Et ?", mode: "unique", options: [["oui", "Oui"], ["non", "Non"]], valeur: "non" },
  ]);
  assert.equal((html.match(/<fieldset class="assistant-etape"/g) || []).length, 2);
  assert.equal((html.match(/<fieldset class="assistant-etape" data-question="1" hidden>/g) || []).length, 1, "seule la première question est visible");
  assert.match(html, /Question 1 sur 2/);
  assert.match(html, /data-autre-champ hidden/);
  assert.match(html, /maxlength="40"/);
  assert.doesNotMatch(html, /<textarea/);
  assert.match(html, /<input type="radio" name="b" value="non" checked[^>]*>/);
});

test("la fenêtre de l’assistant a un seul bouton principal visible à la fois", () => {
  const html = htmlFeuille({ id: "p", titre: "T", ouvrir: "Ouvrir", corps: "", action: "fiche-volontaire", assistant: true });
  assert.match(html, /data-assistant-suivant>Suivant</);
  assert.match(html, /<md-filled-button type="submit" form="p-formulaire" data-assistant-fin hidden>/);
  assert.match(html, /data-assistant-precedent hidden>Précédent</);
});

test("Mes préférences remplace les champs libres de la fiche", () => {
  assert.doesNotMatch(app, /name="canal"|id="fiche-|Meilleur moment|>Canal</);
  assert.match(app, /Dans quelle langue préfères-tu qu’on te parle/);
  assert.match(app, /Quand est-ce le plus facile de te joindre/);
  assert.match(app, /Comment préfères-tu qu’on te joigne/);
});
