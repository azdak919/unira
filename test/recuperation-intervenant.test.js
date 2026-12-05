import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  accesValide,
  changerAcces,
  intervenantsActifs,
  organismeRelais,
  personnelActifOrganisme,
  personnesInitiales,
  poserDeuxiemeCle,
  poserPremiereCle,
  preparerRecuperation,
  quitterOrganisme,
  recuperationValide,
  trouverPersonne,
  validateursRecuperation,
} from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

function dossier() {
  const personnes = personnesInitiales(scenario);
  const personne = trouverPersonne(personnes, "mathieu");
  return { personnes, personne, personnel: structuredClone(scenario.personnel) };
}

const noms = (liste) => liste.map((employe) => employe.nom);

test("la liste ne contient que les intervenants actifs au dossier, avec nom et organisme", () => {
  const { personne, personnel } = dossier();
  const liste = intervenantsActifs(personne, personnel, moment.date);
  assert.deepEqual(noms(liste), ["Samira Nguyen", "Julie Tremblay", "Marc-André Lavoie"]);
  assert.ok(liste.every((employe) => employe.organisme === "Maison des Berges"));
  // Le CLSC a un accès actif mais aucun employé au registre : personne à lister.
  assert.equal(liste.some((employe) => employe.organisme === "CLSC de la Haute-Ville"), false);
  // Lauberivière n’a pas d’accès au dossier : son personnel n’est pas un intervenant.
  assert.equal(liste.some((employe) => employe.organisme === "Lauberivière"), false);
});

test("un accès expiré ou non renouvelé exclut l’intervenant", () => {
  const { personne, personnel } = dossier();
  const equipe = personne.acces.find((acces) => acces.organisme === "Maison des Berges");
  equipe.dateFin = "2026-12-04";
  assert.equal(accesValide(equipe, "2026-12-04"), true);
  assert.equal(intervenantsActifs(personne, personnel, "2026-12-04").length, 3);
  assert.equal(accesValide(equipe, "2026-12-05"), false);
  assert.deepEqual(intervenantsActifs(personne, personnel, "2026-12-05"), []);
  // Sans date fiable, un accès à échéance ne passe pas.
  assert.equal(accesValide(equipe, ""), false);
  // Retiré, en attente ou refusé : exclu aussi.
  equipe.dateFin = null;
  assert.equal(intervenantsActifs(personne, personnel, moment.date).length, 3);
  assert.equal(changerAcces([personne], "mathieu", equipe.id, "retirer", moment).ok, true);
  assert.deepEqual(intervenantsActifs(personne, personnel, moment.date), []);
  assert.equal(changerAcces([personne], "mathieu", equipe.id, "demander", moment).ok, true);
  assert.deepEqual(intervenantsActifs(personne, personnel, moment.date), []);
});

test("un employé parti est exclu, un employé en poste revient avec la mise à jour du registre", () => {
  const { personne, personnel } = dossier();
  assert.equal(noms(intervenantsActifs(personne, personnel, moment.date)).includes("Hugo Bélanger"), false);
  personnel.find((employe) => employe.id === "col-julie").actif = false;
  assert.deepEqual(noms(intervenantsActifs(personne, personnel, moment.date)), ["Samira Nguyen", "Marc-André Lavoie"]);
  personnel.find((employe) => employe.id === "col-hugo").actif = true;
  assert.equal(noms(intervenantsActifs(personne, personnel, moment.date)).includes("Hugo Bélanger"), true);
  // Un champ « actif » absent ou flou ne vaut pas « en poste ».
  personnel.find((employe) => employe.id === "col-marc").actif = "oui";
  assert.equal(noms(intervenantsActifs(personne, personnel, moment.date)).includes("Marc-André Lavoie"), false);
  assert.deepEqual(intervenantsActifs(personne, undefined, moment.date), []);
});

test("sans intervenant actif, il reste l’organisme du dossier : son personnel actif", () => {
  const { personnes, personne, personnel } = dossier();
  assert.equal(organismeRelais(personne), "Lauberivière");
  quitterOrganisme(personnes, "mathieu", "Maison des Berges", moment, "Retiré par Mathieu");
  assert.deepEqual(intervenantsActifs(personne, personnel, moment.date), []);
  assert.deepEqual(noms(personnelActifOrganisme(personne, personnel)), ["Camille Ouellet", "Simon Dufour"]);
  assert.deepEqual(noms(validateursRecuperation(personne, personnel, moment.date)), ["Camille Ouellet", "Simon Dufour"]);
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "samira" }).erreur, "intervenant");
  const prete = preparerRecuperation(personnes, "mathieu", "relais", moment, { personnel });
  assert.equal(prete.ok, true);
  assert.equal(prete.personne.recuperation.organisme, "Lauberivière");
  // Le personnel de l’organisme part à son tour : plus personne, la voie se ferme.
  for (const employe of personnel) if (employe.organisme === "Lauberivière") employe.actif = false;
  assert.equal(preparerRecuperation(personnes, "mathieu", "relais", moment, { personnel }).erreur, "personnel");
});

test("l’organisme vient des données, pas du code", () => {
  const { personne } = dossier();
  personne.relais.organisme = "Accueil Bon-Pasteur";
  assert.equal(organismeRelais(personne), "Accueil Bon-Pasteur");
  const personnel = [{ id: "bp1", nom: "Léa Roy", role: "Intervenante", organisme: "Accueil Bon-Pasteur", actif: true }];
  assert.deepEqual(noms(personnelActifOrganisme(personne, personnel)), ["Léa Roy"]);
  delete personne.relais;
  assert.equal(organismeRelais(personne), "Maison des Berges");
  assert.doesNotMatch(readFileSync(new URL("../js/store.js", import.meta.url), "utf8"), /Lauberivière/);
  assert.doesNotMatch(app, /Lauberivière/);
});

test("préparer avec un intervenant exige un intervenant actif de la liste", () => {
  const { personnes, personne, personnel } = dossier();
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "col-hugo" }).erreur, "intervenant");
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "lau-camille" }).erreur, "intervenant");
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel }).erreur, "intervenant");
  assert.equal(preparerRecuperation(personnes, "mathieu", "intervenant", moment, { intervenant: "samira" }).erreur, "intervenant");
  const ok = preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "col-julie" });
  assert.equal(ok.ok, true);
  assert.deepEqual(personne.recuperation.intervenant, { id: "col-julie", nom: "Julie Tremblay", role: "Coordonnatrice", organisme: "Maison des Berges" });
  assert.equal(personne.recuperation.voie, "intervenant");
  assert.equal("confiance" in personne.recuperation, false);
  // « personne de confiance » n’est plus une voie de récupération.
  assert.equal(preparerRecuperation(personnes, "mathieu", "confiance", moment, { personnel }).erreur, "voie");
});

test("l’intervenant choisi qui part disparaît : la récupération n’est plus valide", () => {
  const { personnes, personne, personnel } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "col-marc" });
  assert.equal(recuperationValide(personne, personnel, moment.date).intervenant.id, "col-marc");
  personnel.find((employe) => employe.id === "col-marc").actif = false;
  assert.equal(recuperationValide(personne, personnel, moment.date), null);
  assert.equal(poserPremiereCle(personnes, "mathieu", "Marc-André Lavoie", moment, personnel).erreur, "inactif");
});

test("serveur : seule une personne active peut poser la première clé", () => {
  const { personnes, personne, personnel } = dossier();
  preparerRecuperation(personnes, "mathieu", "relais", moment, { personnel });
  assert.equal(poserPremiereCle(personnes, "mathieu", "Hugo Bélanger", moment, personnel).erreur, "inactif");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Quelqu’un d’autre", moment, personnel).erreur, "inactif");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment).erreur, "inactif");
  assert.equal(personne.recuperation.etat, "prete");
  // Personnel actif de l’organisme : admis.
  assert.equal(poserPremiereCle(personnes, "mathieu", "Camille Ouellet", moment, personnel).ok, true);
  assert.equal(personne.recuperation.premiereCle.organisme, "Lauberivière");
});

test("serveur : un accès expiré retire le droit de poser une clé", () => {
  const { personnes, personne, personnel } = dossier();
  preparerRecuperation(personnes, "mathieu", "relais", moment, { personnel });
  const equipe = personne.acces.find((acces) => acces.organisme === "Maison des Berges");
  equipe.dateFin = "2026-12-01";
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel).erreur, "inactif");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Simon Dufour", moment, personnel).ok, true);
});

test("serveur : l’intervenant choisi pose la première clé, pas un autre", () => {
  const { personnes, personnel } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "col-julie" });
  assert.equal(poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel).erreur, "choisi");
  assert.equal(poserPremiereCle(personnes, "mathieu", "Julie Tremblay", moment, personnel).ok, true);
});

test("serveur : la deuxième clé vient d’un collègue actif du même organisme, avec son propre code", () => {
  const { personnes, personne, personnel } = dossier();
  preparerRecuperation(personnes, "mathieu", "intervenant", moment, { personnel, intervenant: "samira" });
  poserPremiereCle(personnes, "mathieu", "Samira Nguyen", moment, personnel);
  const champs = (collegue, code) => ({ collegue, code });
  // Parti : refusé, même avec le bon code.
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("col-hugo", "204968"), moment, personnel).erreur, "inactif");
  // Autre organisme : refusé, même actif.
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("lau-camille", "390178"), moment, personnel).erreur, "organisme");
  // Un collègue qui a quitté entre-temps dans le registre.
  const sansJulie = personnel.map((employe) => (employe.id === "col-julie" ? { ...employe, actif: false } : employe));
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("col-julie", "482913"), moment, sansJulie).erreur, "inactif");
  // Registre absent : rien n’est admis.
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("col-julie", "482913"), moment).erreur, "collegue");
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("col-julie", "000000"), moment, personnel).erreur, "code");
  assert.equal(poserDeuxiemeCle(personnes, "mathieu", champs("col-julie", "482 913"), moment, personnel).ok, true);
  assert.equal(personne.recuperation.etat, "confirmee");
});

test("l’interface propose « Avec un intervenant », pas la personne de confiance, et n’invente pas de liste", () => {
  assert.match(app, /Avec un intervenant/);
  assert.match(app, /intervenantsActifs\(personne, personnel, moment\.date\)/);
  assert.match(app, /data-recuperation="intervenant" data-intervenant=/);
  const panneau = app.slice(app.indexOf("function panneauRecuperation"), app.indexOf("function blocProcuration"));
  assert.doesNotMatch(panneau, /confiance/i);
  assert.doesNotMatch(app, /data-recuperation="confiance"/);
  assert.doesNotMatch(app, /COLLEGUES_DEMO/);
});
