import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { htmlChoixRecuperation } from "../js/telephone.js";
import {
  COLLEGUES_DEMO,
  accesEquipeSoins,
  intervenantsActifs,
  organismeRelais,
  personnelActif,
  personnesInitiales,
  peutValiderRecuperation,
  poserDeuxiemeCle,
  poserPremiereCle,
  preparerRecuperation,
  recuperationAvec,
  trouverPersonne,
} from "../js/store.js";

const AUJOURDHUI = scenario.aujourdhui;
const moment = { date: AUJOURDHUI, heure: "10:15" };

function dossier() {
  const personnes = personnesInitiales(scenario);
  return { personnes, personne: trouverPersonne(personnes, "mathieu") };
}

function equipePersonnel() {
  return structuredClone(COLLEGUES_DEMO);
}

test("la liste ne contient que les intervenants actifs au dossier, avec nom et organisme", () => {
  const { personne } = dossier();
  const liste = intervenantsActifs(personne, AUJOURDHUI);
  assert.deepEqual(new Set(liste.map((item) => item.nom)), new Set(["Samira Nguyen", "Marc-André Lavoie"]));
  assert.ok(liste.every((item) => item.organisme === "Maison des Berges" && item.id));
});

test("la coordonnatrice, au personnel mais non désignée au dossier, n’est pas dans la liste", () => {
  const { personne } = dossier();
  assert.equal(intervenantsActifs(personne, AUJOURDHUI).some((item) => item.nom === "Julie Tremblay"), false);
  assert.equal(personnelActif(personne).some((item) => item.nom === "Julie Tremblay"), true);
});

test("un accès expiré exclut l’intervenant, le jour de la fin compris", () => {
  const { personne } = dossier();
  assert.equal(intervenantsActifs(personne, AUJOURDHUI).some((item) => item.id === "col-camille"), false);
  const equipe = accesEquipeSoins(personne);
  const marc = equipe.intervenants.find((item) => item.id === "col-marc");
  marc.dateFin = AUJOURDHUI;
  assert.equal(intervenantsActifs(personne, AUJOURDHUI).some((item) => item.id === "col-marc"), true);
  assert.equal(intervenantsActifs(personne, "2026-12-04").some((item) => item.id === "col-marc"), false);
});

test("un accès non renouvelé, ou l’accès de l’organisme retiré, vide la liste", () => {
  const { personne } = dossier();
  accesEquipeSoins(personne).statut = "inactif";
  assert.deepEqual(intervenantsActifs(personne, AUJOURDHUI), []);
  const autre = dossier().personne;
  accesEquipeSoins(autre).dateFin = "2026-12-01";
  assert.deepEqual(intervenantsActifs(autre, AUJOURDHUI), []);
});

test("un employé parti est exclu, même si son accès n’a pas de fin", () => {
  const { personne } = dossier();
  const etienne = accesEquipeSoins(personne).intervenants.find((item) => item.id === "col-etienne");
  assert.equal(etienne.dateFin, null);
  assert.equal(intervenantsActifs(personne, AUJOURDHUI).some((item) => item.id === "col-etienne"), false);
  const personnel = equipePersonnel();
  personnel.find((membre) => membre.id === "col-samira").emploi = { actif: false };
  assert.equal(intervenantsActifs(personne, AUJOURDHUI, personnel).some((item) => item.id === "col-samira"), false);
  assert.equal(intervenantsActifs(personne, AUJOURDHUI, personnel).some((item) => item.id === "col-marc"), true);
});

test("sans intervenant actif, il reste l’organisme : son personnel actif valide, le bouton Avec un intervenant disparaît", () => {
  const { personnes, personne } = dossier();
  accesEquipeSoins(personne).intervenants = [];
  assert.deepEqual(intervenantsActifs(personne, AUJOURDHUI), []);
  assert.ok(personnelActif(personne).length >= 3);
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-samira" }).erreur, "intervenant");
  assert.equal(preparerRecuperation(personnes, "mathieu", "relais", moment).ok, true);
  assert.equal(recuperationAvec(personne, AUJOURDHUI), "Maison des Berges");
  const html = htmlChoixRecuperation({ intervenants: [], organisme: "Maison des Berges" });
  assert.doesNotMatch(html, /Avec un intervenant/);
  assert.match(html, /class="btn primary" data-recuperation="relais">Avec Maison des Berges/);
  assert.equal((html.match(/<button/g) || []).length, 2);
});

test("le bouton de la personne de confiance est toujours présent, avec ou sans intervenant", () => {
  const intervenants = intervenantsActifs(dossier().personne, AUJOURDHUI);
  for (const liste of [[], intervenants]) {
    for (const ouverte of [false, true]) {
      const html = htmlChoixRecuperation({ intervenants: liste, listeOuverte: ouverte, organisme: "Maison des Berges" });
      assert.match(html, /data-recuperation="confiance">Avec ma personne de confiance<\/button>/);
    }
  }
});

test("avec des intervenants : au plus trois choix, une seule action principale, la liste s’ouvre au toucher", () => {
  const intervenants = intervenantsActifs(dossier().personne, AUJOURDHUI);
  const ferme = htmlChoixRecuperation({ intervenants, organisme: "Maison des Berges" });
  assert.equal((ferme.match(/<button/g) || []).length, 3);
  assert.equal((ferme.match(/btn primary/g) || []).length, 1);
  assert.match(ferme, /data-recuperation="liste-intervenants" aria-expanded="false">Avec un intervenant/);
  assert.doesNotMatch(ferme, /data-intervenant=/);
  const ouvert = htmlChoixRecuperation({ intervenants, listeOuverte: true, organisme: "Maison des Berges" });
  assert.match(ouvert, /aria-expanded="true"/);
  assert.match(ouvert, /Samira Nguyen<\/span><span class="choix-intervenant-organisme">Maison des Berges/);
  assert.match(ouvert, /Marc-André Lavoie/);
  assert.doesNotMatch(ouvert, /Étienne|Camille/);
  assert.equal((ouvert.match(/data-recuperation="intervenant"/g) || []).length, intervenants.length);
});

test("on ne peut choisir qu’un intervenant actif : un parti, un expiré ou un inconnu est refusé", () => {
  const { personnes, personne } = dossier();
  for (const id of ["col-etienne", "col-camille", "col-julie", "inconnu", undefined]) {
    assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: id }).erreur, "intervenant", String(id));
  }
  const ok = preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-marc" });
  assert.equal(ok.ok, true);
  assert.deepEqual(personne.recuperation.intervenant, { id: "col-marc", nom: "Marc-André Lavoie", organisme: "Maison des Berges" });
  assert.equal(recuperationAvec(personne, AUJOURDHUI), "Marc-André Lavoie");
});

test("si l’intervenant choisi part ensuite, la récupération passe par l’organisme", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-marc" });
  const personnel = equipePersonnel();
  personnel.find((membre) => membre.id === "col-marc").emploi = { actif: false };
  assert.equal(recuperationAvec(personne, AUJOURDHUI, personnel), "Maison des Berges");
});

test("seul le personnel actif peut poser la première clé", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "relais", moment);
  assert.equal(poserPremiereCle(personnes, "mathieu", "Étienne Roy", moment).erreur, "inactif");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Quelqu’un d’autre", moment).erreur, "inactif");
  assert.equal(personne.recuperation.etat, "prete");
  assert.match(personne.accesEquipe.journal[0].action, /clé refusée, Quelqu’un d’autre/);
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment).ok, true);
});

test("la première clé d’un intervenant qui vient de partir est refusée", () => {
  const { personnes } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-marc" });
  const personnel = equipePersonnel();
  personnel.find((membre) => membre.id === "col-marc").emploi = { actif: false };
  assert.equal(poserPremiereCle(personnes, "mathieu", "Marc-André Lavoie", moment, personnel).erreur, "inactif");
  assert.equal(peutValiderRecuperation(dossier().personne, "Marc-André Lavoie"), true);
});

test("la deuxième clé d’un employé parti est refusée, même avec le bon code", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "relais", moment);
  poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment);
  const etienne = COLLEGUES_DEMO.find((membre) => membre.id === "col-etienne");
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-etienne", code: etienne.code }, moment).erreur, "inactif");
  assert.equal(personne.recuperation.etat, "premiere-cle");
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-julie", code: "482913" }, moment).ok, true);
});

test("les deux clés valident aussi sans intervenant désigné : le personnel actif de l’organisme suffit", () => {
  const { personnes, personne } = dossier();
  accesEquipeSoins(personne).intervenants = [];
  preparerRecuperation(personnes, "mathieu", "relais", moment);
  assert.equal(poserPremiereCle(personnes, "mathieu", "Julie Tremblay", moment).ok, true);
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", { collegue: "col-marc", code: "730551" }, moment).ok, true);
  assert.equal(personne.recuperation.etat, "confirmee");
});

test("le nom de l’organisme vient de relais.organisme, sinon de l’accès d’accompagnement", () => {
  const { personnes, personne } = dossier();
  assert.equal(organismeRelais(personne), "Maison des Berges");
  assert.equal(preparerRecuperation(personnes, "mathieu", "relais", moment).ok, true);
  assert.equal(personne.recuperation.organisme, "Maison des Berges");
  personne.relais = { organisme: "Lauberivière", confiance: "" };
  assert.equal(organismeRelais(personne), "Lauberivière");
  assert.equal(preparerRecuperation(personnes, "mathieu", "relais", moment).ok, true);
  assert.equal(personne.recuperation.organisme, "Lauberivière");
  delete personne.relais;
  assert.equal(organismeRelais(personne), "Maison des Berges");
});

test("si un intervenant est choisi, c’est lui qui pose la première clé", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-marc" });
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment).erreur, "choisi");
  assert.equal(personne.recuperation.etat, "prete");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Marc-André Lavoie", moment).ok, true);
});

test("si l’intervenant choisi part, un autre membre actif du personnel peut poser la première clé", () => {
  const { personnes } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "col-marc" });
  const personnel = equipePersonnel();
  personnel.find((membre) => membre.id === "col-marc").emploi = { actif: false };
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel).ok, true);
});

test("le raccourci de confirmation à une seule clé n’existe plus", async () => {
  const store = await import("../js/store.js");
  assert.equal("confirmerRecuperation" in store, false);
});

test("côté intervenant, le texte En attente remplace le bouton Clé 1 si une autre personne a été choisie", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /En attente de \$\{echapper\(attendu\)\}/);
  assert.match(app, /choisiEncore && rec\.intervenant\?\.nom !== nomIntervenant\(\)/);
});
