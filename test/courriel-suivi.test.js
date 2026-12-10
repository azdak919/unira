import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evenementsAgenda, suivreCourriel } from "../js/store.js";
import { filtrerCourriels } from "../js/boite.js";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const personnes = () => [{
  id: "u1",
  courriels: [
    { id: "c1", dossier: "reception", objet: "Rendez-vous au CLSC", auteurNom: "CLSC", date: "2026-12-09", heure: "09:00" },
    { id: "c2", dossier: "reception", objet: "Autre", auteurNom: "Banque", date: "2026-12-08", heure: "09:00", corbeille: true },
  ],
}];

test("suivi d’un courriel : une date AAAA-MM-JJ, retirable ; date invalide refusée", () => {
  const liste = personnes();
  assert.equal(suivreCourriel(liste, "u1", "c1", "2026-12-14").ok, true);
  assert.deepEqual(liste[0].courriels[0].suivi, { date: "2026-12-14" });
  assert.equal(suivreCourriel(liste, "u1", "c1", "14 déc.").erreur, "date");
  assert.equal(suivreCourriel(liste, "u1", "inconnu", "2026-12-14").erreur, "introuvable");
  const retrait = suivreCourriel(liste, "u1", "c1", "");
  assert.equal(retrait.retire, true);
  assert.equal(liste[0].courriels[0].suivi, undefined);
});

test("suivi d’un courriel : une échéance dans l’agenda, qui ramène au courriel ; rien pour la corbeille", () => {
  const liste = personnes();
  suivreCourriel(liste, "u1", "c1", "2026-12-14");
  suivreCourriel(liste, "u1", "c2", "2026-12-15");
  const suivis = evenementsAgenda(liste[0]).filter((evenement) => evenement.courrielId);
  assert.equal(suivis.length, 1);
  assert.equal(suivis[0].type, "echeance");
  assert.equal(suivis[0].date, "2026-12-14");
  assert.equal(suivis[0].courrielId, "c1");
  assert.match(suivis[0].titre, /Suivi du courriel · Rendez-vous au CLSC/);
});

test("dossier « À suivre » : les courriels avec un drapeau, hors corbeille", () => {
  const liste = personnes();
  suivreCourriel(liste, "u1", "c1", "2026-12-14");
  suivreCourriel(liste, "u1", "c2", "2026-12-15");
  assert.deepEqual(filtrerCourriels(liste[0].courriels, "suivis", "").map((c) => c.id), ["c1"]);
  assert.match(lire("js/ecrans.js"), /\["suivis", "À suivre"\]/);
});

test("suivi d’un courriel : privé à l’usager, l’intervenant ne le voit jamais dans l’agenda", () => {
  const app = lire("js/app.js");
  const visibles = app.slice(app.indexOf("function evenementsVisibles("), app.indexOf("function vueAgenda("));
  assert.match(visibles, /if \(evenement\.courrielId\) return false;/);
  assert.match(app, /evenement\.courrielId && role === "membre"/);
});
