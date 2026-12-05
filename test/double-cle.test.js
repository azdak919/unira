import assert from "node:assert/strict";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { personnesInitiales, poserDeuxiemeCle, poserPremiereCle, preparerRecuperation, trouverPersonne } from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const personnel = scenario.personnel;

function prete() {
  const personnes = personnesInitiales(scenario);
  preparerRecuperation(personnes, "mathieu", "relais", moment);
  return personnes;
}

test("la récupération exige deux personnes : la première clé seule ne suffit pas", () => {
  const personnes = prete();
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-julie", code: "482913" }, moment, personnel).erreur, "etat");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel).ok, true);
  const rec = trouverPersonne(personnes, "mathieu").recuperation;
  assert.equal(rec.etat, "premiere-cle");
  assert.equal(rec.premiereCle.nom, "Samira Nguyen");
});

test("le collègue doit entrer son propre code, et ne peut pas être la même personne", () => {
  const personnes = prete();
  poserPremiereCle(personnes, "mathieu", "Julie Tremblay", moment, personnel);
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-julie", code: "482913" }, moment, personnel).erreur, "meme-personne");
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-marc", code: "482913" }, moment, personnel).erreur, "code");
  const ok = poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-marc", code: "730 551", organisme: "Maison des Berges" }, moment, personnel);
  assert.equal(ok.ok, true);
  const rec = ok.personne.recuperation;
  assert.equal(rec.etat, "confirmee");
  assert.equal(rec.deuxiemeCle.nom, "Marc-André Lavoie");
  const journal = ok.personne.accesEquipe.journal.map((entree) => entree.action).join("\n");
  assert.match(journal, /première clé posée par Julie Tremblay/);
  assert.match(journal, /code refusé pour Marc-André Lavoie/);
  assert.match(journal, /confirmée à deux clés : Julie Tremblay et Marc-André Lavoie/);
});

test("un collègue d’un autre organisme ne peut pas poser la deuxième clé", () => {
  const personnes = prete();
  poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel);
  const autres = personnel.map((employe) => (employe.id === "col-julie" ? { ...employe, organisme: "CLSC de la Haute-Ville" } : employe));
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-julie", code: "482913", organisme: "Maison des Berges" }, moment, autres).erreur, "organisme");
});
