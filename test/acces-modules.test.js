// Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  IDS_MODULES,
  MODULES_ACCES,
  PERSONNEL_PARTENAIRES,
  depuisAnciensElements,
  libelleEquipe,
  membresOrganisme,
  normaliserModules,
  phraseModules,
} from "../js/acces-modules.js";
import {
  changerAcces,
  consulterModule,
  enregistrerDemandeAcces,
  moduleOuvert,
  personnesInitiales,
  reglerEquipeAcces,
  retirerModuleAcces,
  trouverPersonne,
} from "../js/store.js";
import { entreesJournal } from "../js/journal-acces.js";

const moment = { date: "2026-12-03", heure: "10:15" };
const QUAI = "Clinique du Quai";
const gagnon = PERSONNEL_PARTENAIRES.find((m) => m.id === "ext-quai-gagnon");
const beaulieu = PERSONNEL_PARTENAIRES.find((m) => m.id === "ext-quai-beaulieu");
const dube = PERSONNEL_PARTENAIRES.find((m) => m.id === "ext-omh-dube");

function dossier() {
  const personnes = personnesInitiales(scenario);
  return { personnes, mathieu: trouverPersonne(personnes, "mathieu") };
}

function accorder(personnes, champs = {}) {
  const resultat = enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["courrier", "coffre"],
    duree: "30",
    motif: "Suivi",
    organisme: QUAI,
    contact: gagnon.nom,
    consentementDejaDonne: true,
    lieu: "Comptoir",
    date: moment.date,
    heure: moment.heure,
    ...champs,
  }, moment);
  assert.equal(resultat.ok, true);
  return resultat.acces;
}

test("les modules sont ceux de la navigation du site, dans l’ordre", () => {
  assert.deepEqual(IDS_MODULES, ["courriel", "textos", "telephone", "coffre", "courrier", "agenda", "demarches", "notes"]);
  assert.equal(MODULES_ACCES.find(([id]) => id === "telephone")[1], "Téléphone et boîte vocale");
  assert.equal(phraseModules(IDS_MODULES), "Accès complet");
  assert.equal(phraseModules(["agenda", "courrier"]), "Courrier, Agenda");
  assert.deepEqual(normaliserModules(["papiers", "messages", "inconnu", "agenda"]), ["courriel", "textos", "coffre", "agenda"]);
  assert.deepEqual(depuisAnciensElements(["textos", "courrier"]), { elements: ["courrier"], rappels: true });
});

test("le libellé de l’équipe suit le nom de l’organisme", () => {
  assert.equal(libelleEquipe("Clinique du Quai"), "Équipe de Clinique du Quai");
  assert.equal(libelleEquipe("Aide juridique de Québec"), "Équipe d’Aide juridique de Québec");
  assert.equal(libelleEquipe("Office municipal d’habitation de Québec"), "Équipe d’Office municipal d’habitation de Québec");
  assert.equal(libelleEquipe("Maison des Berges"), "Équipe de Maison des Berges");
});

test("la démo donne un intervenant nommé à chaque accès, et des modules seulement", () => {
  const { mathieu } = dossier();
  for (const acces of mathieu.acces) {
    assert.ok(acces.contact, acces.id);
    assert.ok(acces.organisme, acces.id);
    assert.equal(typeof acces.parEquipe, "boolean");
    if (!acces.equipeSoins) for (const module of acces.elements) assert.ok(IDS_MODULES.includes(module), `${acces.id} ${module}`);
  }
  for (const demande of mathieu.demandesAcces) assert.ok(demande.intervenant?.nom && demande.intervenant?.organisme, demande.id);
});

test("le moteur n’ouvre que les modules accordés, à l’équipe de l’organisme", () => {
  const { personnes, mathieu } = dossier();
  accorder(personnes);
  for (const membre of [gagnon, beaulieu]) {
    assert.equal(moduleOuvert(mathieu, "courrier", membre, moment.date), true, membre.nom);
    assert.equal(moduleOuvert(mathieu, "coffre", membre, moment.date), true, membre.nom);
    for (const ferme of ["courriel", "textos", "telephone", "notes", "demarches"]) {
      assert.equal(moduleOuvert(mathieu, ferme, membre, moment.date), false, `${membre.nom} ${ferme}`);
    }
  }
});

test("un autre organisme, ou un employé parti, ne voit rien", () => {
  const { personnes, mathieu } = dossier();
  accorder(personnes);
  assert.equal(moduleOuvert(mathieu, "courrier", dube, moment.date), false);
  const parti = { ...gagnon, emploi: { actif: false } };
  assert.equal(moduleOuvert(mathieu, "courrier", parti, moment.date), true, "la liste du personnel fait foi");
  const inconnu = { id: "ext-quai-fantome", nom: "Personne Inconnue", organisme: QUAI, role: "" };
  assert.equal(moduleOuvert(mathieu, "courrier", inconnu, moment.date), false);
});

test("sans l’équipe, seul l’intervenant nommé voit les modules", () => {
  const { personnes, mathieu } = dossier();
  accorder(personnes, { parEquipe: false });
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, moment.date), true);
  assert.equal(moduleOuvert(mathieu, "courrier", beaulieu, moment.date), false);
});

test("l’équipe est cochée par défaut, et la personne la change ou la retire plus tard", () => {
  const { personnes, mathieu } = dossier();
  const acces = accorder(personnes);
  assert.equal(acces.parEquipe, true);
  const limite = reglerEquipeAcces(personnes, "mathieu", acces.id, false, moment);
  assert.equal(limite.ok, true);
  assert.equal(moduleOuvert(mathieu, "courrier", beaulieu, moment.date), false);
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, moment.date), true);
  reglerEquipeAcces(personnes, "mathieu", acces.id, true, moment);
  assert.equal(moduleOuvert(mathieu, "courrier", beaulieu, moment.date), true);
  assert.equal(reglerEquipeAcces(personnes, "mathieu", acces.id, true, moment).change, false);
  assert.equal(entreesJournal(mathieu).filter((e) => e.action === "equipe").length, 2);
});

test("une demande en attente s’accepte avec ou sans l’équipe", () => {
  for (const equipe of [true, false]) {
    const { personnes, mathieu } = dossier();
    const attente = mathieu.acces.find((a) => a.id === "acces-quai");
    assert.equal(attente.statut, "en-attente");
    assert.equal(attente.parEquipe, true);
    assert.equal(moduleOuvert(mathieu, "agenda", beaulieu, moment.date), false);
    const resultat = changerAcces(personnes, "mathieu", "acces-quai", "autoriser", moment, "", { parEquipe: equipe });
    assert.equal(resultat.ok, true);
    assert.equal(resultat.acces.parEquipe, equipe);
    assert.equal(moduleOuvert(mathieu, "agenda", gagnon, moment.date), true);
    assert.equal(moduleOuvert(mathieu, "agenda", beaulieu, moment.date), equipe);
    assert.equal(moduleOuvert(mathieu, "notes", gagnon, moment.date), false);
  }
});

test("le retrait d’un module garde les autres, le dernier retire l’accès entier", () => {
  const { personnes, mathieu } = dossier();
  const acces = accorder(personnes);
  const un = retirerModuleAcces(personnes, "mathieu", acces.id, "coffre", moment);
  assert.equal(un.ok, true);
  assert.deepEqual(un.acces.elements, ["courrier"]);
  assert.equal(moduleOuvert(mathieu, "coffre", gagnon, moment.date), false);
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, moment.date), true);
  const dernier = retirerModuleAcces(personnes, "mathieu", acces.id, "courrier", moment);
  assert.equal(dernier.acces.statut, "inactif");
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, moment.date), false);
  assert.equal(retirerModuleAcces(personnes, "mathieu", acces.id, "courrier", moment).ok, false);
});

test("un accès échu n’ouvre plus rien", () => {
  const { personnes, mathieu } = dossier();
  const acces = accorder(personnes);
  assert.equal(acces.dateFin, "2027-01-02");
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, "2027-01-02"), true);
  assert.equal(moduleOuvert(mathieu, "courrier", gagnon, "2027-01-03"), false);
});

test("l’accès d’équipe d’accompagnement (hérité) couvre ses modules à tous les membres", () => {
  const { mathieu } = dossier();
  const samira = { id: "col-samira", nom: "Samira Nguyen", organisme: "Maison des Berges", role: "" };
  const lien = mathieu.acces.find((a) => a.equipeSoins);
  assert.equal(lien.statut, "actif");
  for (const module of ["courrier", "coffre", "agenda", "demarches", "notes"]) {
    assert.equal(moduleOuvert(mathieu, module, samira, moment.date), true, module);
  }
  assert.equal(moduleOuvert(mathieu, "telephone", samira, moment.date), false);
});

test("consulter un module : refusé sans accès, sinon inscrit au nom de celui qui consulte", () => {
  const { personnes, mathieu } = dossier();
  accorder(personnes);
  const refus = consulterModule(personnes, "mathieu", "notes", gagnon, moment);
  assert.equal(refus.ok, false);
  assert.equal(refus.erreur, "module");
  const avant = mathieu.journalAcces.length;
  const lu = consulterModule(personnes, "mathieu", "courrier", beaulieu, moment);
  assert.equal(lu.ok, true);
  assert.equal(mathieu.journalAcces.length, avant + 1);
  assert.equal(lu.entree.qui.nom, "Luc Beaulieu");
  assert.equal(lu.entree.qui.organisme, QUAI);
  assert.equal(lu.entree.qui.role, "Secrétaire médical");
  assert.equal(lu.entree.module, "courrier");
  assert.equal(lu.entree.nominatif, false);
  assert.match(lu.entree.inhabituel, /hors-demande/);
  const nomme = consulterModule(personnes, "mathieu", "courrier", gagnon, { date: moment.date, heure: "11:00" });
  assert.equal(nomme.entree.nominatif, true);
  assert.equal(nomme.entree.inhabituel, "");
});

test("les écrans ne montrent que les modules accordés (la navigation de l’intervenant passe par le moteur)", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  for (const garde of ["autorise(personne, \"courrier\")", "autorise(personne, \"coffre\")", "autorise(personne, \"notes\")", "autorise(personne, \"agenda\")", "autorise(personne, \"demarches\")", "autorise(personne, \"courriel\")", "autorise(personne, \"textos\")", "autorise(personne, \"telephone\")"]) {
    assert.ok(app.includes(garde), garde);
  }
  assert.ok(membresOrganisme(QUAI, PERSONNEL_PARTENAIRES).length >= 2);
});
