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
  peutRetablirAcces,
  preparerRecuperation,
  retablirAcces,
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

test("seuls les intervenants actifs au dossier figurent parmi les candidats pour rétablir l’accès", () => {
  const { personne } = dossier();
  const liste = intervenantsActifs(personne, AUJOURDHUI);
  assert.deepEqual(new Set(liste.map((item) => item.nom)), new Set(["Samira Nguyen", "Marc-André Lavoie"]));
  assert.ok(liste.every((item) => item.organisme === "Maison des Berges" && item.id));
});

test("la coordonnatrice, au personnel mais non désignée au dossier, n’est pas une intervenante active", () => {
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

test("un seul intervenant actif rétablit l’accès en un clic, inscrit au journal", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(peutRetablirAcces(personne, "Samira Nguyen", AUJOURDHUI), true);
  assert.equal(retablirAcces(personnes, "mathieu", "Samira Nguyen", moment).ok, true);
  assert.equal(personne.recuperation.etat, "confirmee");
  assert.equal(personne.recuperation.par.nom, "Samira Nguyen");
  assert.match(personne.accesEquipe.journal.map((entree) => entree.action).join("\n"), /Accès rétabli par Samira Nguyen, identité vérifiée en personne/);
  assert.equal(retablirAcces(personnes, "mathieu", "Samira Nguyen", moment).erreur, "etat");
});

test("sans demande préparée, rien n’est rétabli", () => {
  const { personnes } = dossier();
  trouverPersonne(personnes, "mathieu").recuperation = null;
  assert.equal(retablirAcces(personnes, "mathieu", "Samira Nguyen", moment).erreur, "etat");
});

test("un intervenant dont l’accès est expiré, ou un employé parti, est refusé", () => {
  const { personnes } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(retablirAcces(personnes, "mathieu", "Camille Bouchard", moment).erreur, "inactif");
  assert.equal(retablirAcces(personnes, "mathieu", "Étienne Roy", moment).erreur, "inactif");
  const personnel = equipePersonnel();
  personnel.find((membre) => membre.id === "col-marc").emploi = { actif: false };
  assert.equal(retablirAcces(personnes, "mathieu", "Marc-André Lavoie", moment, personnel).erreur, "inactif");
});

test("sans intervenant actif, le personnel actif de l’organisme peut rétablir l’accès", () => {
  const { personnes, personne } = dossier();
  accesEquipeSoins(personne).intervenants = [];
  assert.deepEqual(intervenantsActifs(personne, AUJOURDHUI), []);
  assert.ok(personnelActif(personne).some((item) => item.nom === "Julie Tremblay"));
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(peutRetablirAcces(personne, "Julie Tremblay", AUJOURDHUI), true);
  assert.equal(retablirAcces(personnes, "mathieu", "Julie Tremblay", moment).ok, true);
});

test("tant qu’il reste un intervenant actif, un membre du personnel non désigné ne peut pas rétablir l’accès", () => {
  const { personnes, personne } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(peutRetablirAcces(personne, "Julie Tremblay", AUJOURDHUI), false);
  assert.equal(retablirAcces(personnes, "mathieu", "Julie Tremblay", moment).erreur, "inactif");
});

test("le mécanisme à deux employés n’existe plus, ni dans le code ni dans l’écran", async () => {
  const store = await import("../js/store.js");
  for (const nom of ["poserPremiereCle", "poserDeuxiemeCle", "peutPoserPremiereCle", "peutValiderRecuperation", "confirmerRecuperation"]) {
    assert.equal(nom in store, false, nom);
  }
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /double clé|deux clés|deuxième clé|première clé|Clé 1|Clé 2|deuxieme-cle|premiere-cle/i);
  assert.match(app, /data-retablir-acces=/);
  assert.match(app, />Rétablir l’accès</);
});

test("l’écran usager n’affiche aucun nom, ni de bouton d’organisme, et garde deux choix", () => {
  const html = htmlChoixRecuperation();
  assert.match(html, /data-recuperation="intervenant">Avec un·e intervenant·e<\/button>/);
  assert.match(html, /data-recuperation="confiance">Avec ma personne de confiance<\/button>/);
  assert.equal((html.match(/<button/g) || []).length, 2);
  assert.equal((html.match(/btn primary/g) || []).length, 1);
  assert.doesNotMatch(html, /Samira|Marc-André|Julie|Camille|Étienne|Maison des Berges|Lauberivière|choix-intervenants|data-intervenant=/);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /C’est prêt\. Vous pouvez aller voir un·e intervenant·e\./);
  assert.doesNotMatch(app, /Passez avec \$\{/);
  // Le titre « En attente de réponse » appartient au parcours, pas à la récupération.
  assert.doesNotMatch(app, /En attente de \$\{/);
});

test("le bouton de la personne de confiance est toujours présent", () => {
  assert.match(htmlChoixRecuperation(), /data-recuperation="confiance">Avec ma personne de confiance<\/button>/);
});

test("préparer une récupération n’enregistre plus d’intervenant nommé par l’usager", () => {
  const { personnes, personne } = dossier();
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment).ok, true);
  assert.equal(personne.recuperation.voie, "intervenant");
  assert.equal(personne.recuperation.intervenant, undefined);
  assert.equal(preparerRecuperation(personnes, "mathieu", "confiance", moment).ok, true);
  assert.equal(personne.recuperation.voie, "confiance");
});

test("le nom de l’organisme vient de relais.organisme", () => {
  const { personnes, personne } = dossier();
  assert.equal(organismeRelais(personne), "Maison des Berges");
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(personne.recuperation.organisme, "Maison des Berges");
  personne.relais = { organisme: "Lauberivière", confiance: "" };
  preparerRecuperation(personnes, "mathieu", "intervenant", moment);
  assert.equal(organismeRelais(personne), "Lauberivière");
  assert.equal(personne.recuperation.organisme, "Lauberivière");
});
