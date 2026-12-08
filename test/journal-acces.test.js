// Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { PERSONNEL_PARTENAIRES } from "../js/acces-modules.js";
import {
  ACTIONS_JOURNAL,
  EMPREINTE_GENESE,
  ajouterEntree,
  detecterInhabituel,
  entreesJournal,
  intervenantsDuJournal,
  verifierJournal,
} from "../js/journal-acces.js";
import { sha256Hex } from "../js/sha256.js";
import {
  CLE_STOCKAGE,
  VERSION_STOCKAGE,
  changerAcces,
  consulterModule,
  enregistrerDemandeAcces,
  lirePersonnes,
  personnesInitiales,
  retirerModuleAcces,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-12-03", heure: "10:15" };
const gagnon = PERSONNEL_PARTENAIRES.find((m) => m.id === "ext-quai-gagnon");

function mathieu() {
  const personnes = personnesInitiales(scenario);
  return { personnes, personne: trouverPersonne(personnes, "mathieu") };
}

function copie(journal) {
  return JSON.parse(JSON.stringify(journal));
}

test("SHA-256 : même résultat que node:crypto, accents et texte long compris", () => {
  for (const texte of ["", "abc", "Élise Gagnon — Clinique du Quai", "é".repeat(1000), "x".repeat(55), "x".repeat(56), "x".repeat(64)]) {
    assert.equal(sha256Hex(texte), createHash("sha256").update(texte, "utf8").digest("hex"), texte.slice(0, 20));
  }
});

test("le journal de la démo est une chaîne intacte, du plus ancien au plus récent", () => {
  const { personne } = mathieu();
  const journal = personne.journalAcces;
  assert.ok(journal.length >= 30);
  assert.equal(journal[0].precedent, EMPREINTE_GENESE);
  assert.deepEqual(verifierJournal(journal), { ok: true, index: -1 });
  assert.deepEqual(verifierJournal(copie(journal)), { ok: true, index: -1 });
  for (let i = 1; i < journal.length; i += 1) assert.equal(journal[i].precedent, journal[i - 1].hash);
  const types = new Set(journal.map((e) => e.action));
  for (const action of ["consultation", "demande", "acceptation", "refus", "retrait"]) assert.ok(types.has(action), action);
});

test("altérer le journal est détecté : champ modifié, entrée retirée, insérée ou déplacée", () => {
  const { personne } = mathieu();
  const base = copie(personne.journalAcces);

  const modifie = copie(base);
  modifie[10].qui.nom = "Quelqu’un d’autre";
  assert.deepEqual(verifierJournal(modifie), { ok: false, index: 10 });

  const heure = copie(base);
  heure[5].heure = "03:00";
  assert.equal(verifierJournal(heure).ok, false);
  assert.equal(verifierJournal(heure).index, 5);

  const retire = copie(base);
  retire.splice(7, 1);
  assert.equal(verifierJournal(retire).ok, false);
  assert.equal(verifierJournal(retire).index, 7);

  const debut = copie(base);
  debut.shift();
  assert.equal(verifierJournal(debut).ok, false);

  const insere = copie(base);
  insere.splice(3, 0, { ...copie(base)[3], seq: 4 });
  assert.equal(verifierJournal(insere).ok, false);

  const deplace = copie(base);
  [deplace[4], deplace[5]] = [deplace[5], deplace[4]];
  assert.equal(verifierJournal(deplace).ok, false);

  // Recalculer l’empreinte d’une seule entrée ne suffit pas : la suivante la cite.
  const recalcule = copie(base);
  recalcule[12].module = "module-falsifie";
  const { hash, ...reste } = recalcule[12];
  recalcule[12].hash = sha256Hex(JSON.stringify([
    reste.seq, reste.date, reste.heure, reste.qui.id, reste.qui.nom, reste.qui.organisme, reste.qui.role,
    reste.par, reste.module, reste.objet, reste.action, reste.motif, reste.accesId,
    reste.nominatif, reste.inhabituel, reste.precedent,
  ]));
  assert.deepEqual(verifierJournal(recalcule), { ok: false, index: 13 });
});

test("les entrées sont figées et seul ajouterEntree écrit dans le journal", () => {
  const { personne } = mathieu();
  const derniere = personne.journalAcces.at(-1);
  assert.throws(() => { "use strict"; derniere.module = "notes"; }, TypeError);
  assert.throws(() => { "use strict"; derniere.qui.nom = "X"; }, TypeError);
  assert.equal(Object.isFrozen(derniere), true);
  assert.throws(() => ajouterEntree(personne, { action: "effacer", date: "2026-12-03", heure: "10:00", qui: {} }), /action de journal inconnue/);

  const interdits = /journalAcces\s*(=[^=]|\.(splice|pop|shift|unshift|sort|reverse|length\s*=)|\[[^\]]*\]\s*=[^=])|delete\s+[\w.]*journalAcces/;
  const sources = [...readdirSync(new URL("../js/", import.meta.url)), ...readdirSync(new URL("../functions/", import.meta.url), { recursive: true }).map((f) => `../functions/${f}`)]
    .filter((f) => f.endsWith(".js") || f.endsWith(".mjs"));
  for (const fichier of sources) {
    const chemin = fichier.startsWith("../") ? fichier : `js/${fichier}`;
    if (chemin === "js/journal-acces.js") continue;
    // Fichier généré (paquet classique intégré) : copie des sources déjà vérifiées.
    if (chemin === "../functions/lib/paquet-integre.js") continue;
    const source = readFileSync(new URL(`../${chemin.replace(/^\.\.\//, "")}`, import.meta.url), "utf8");
    const lignes = source.split("\n").filter((ligne) => interdits.test(ligne));
    // Seule la migration du stockage amorce un journal vide ou scellé ; aucune autre écriture.
    const permises = lignes.filter((ligne) => !/personne\.journalAcces = \[\];/.test(ligne));
    assert.deepEqual(permises, [], chemin);
  }
});

test("une consultation s’écrit pour chaque lecture, avec le nom de l’intervenant, et se range du plus récent au plus ancien", () => {
  const { personnes, personne } = mathieu();
  enregistrerDemandeAcces(personnes, "mathieu", {
    elements: ["courrier"], duree: "30", motif: "Suivi", organisme: "Clinique du Quai", contact: gagnon.nom,
    consentementDejaDonne: true, lieu: "Comptoir", date: moment.date, heure: "09:00",
  }, { date: moment.date, heure: "09:00" });
  const lu = consulterModule(personnes, "mathieu", "courrier", gagnon, moment);
  assert.equal(lu.entree.action, "consultation");
  assert.equal(lu.entree.qui.nom, "Élise Gagnon");
  assert.equal(lu.entree.date, "2026-12-03");
  assert.equal(lu.entree.heure, "10:15");
  assert.equal(consulterModule(personnes, "mathieu", "courrier", gagnon, { date: moment.date, heure: "10:17" }).entree, null, "relecture rapprochée");
  assert.ok(consulterModule(personnes, "mathieu", "courrier", gagnon, { date: moment.date, heure: "10:30" }).entree);
  const liste = entreesJournal(personne);
  for (let i = 1; i < liste.length; i += 1) {
    assert.ok(`${liste[i - 1].date}T${liste[i - 1].heure}` >= `${liste[i].date}T${liste[i].heure}`);
  }
  assert.equal(liste[0].heure, "10:30");
  assert.deepEqual(verifierJournal(personne.journalAcces), { ok: true, index: -1 });
});

test("demande, acceptation, refus et retrait s’écrivent, un module à la fois", () => {
  const { personnes, personne } = mathieu();
  const avant = personne.journalAcces.length;
  changerAcces(personnes, "mathieu", "acces-quai", "autoriser", moment);
  const apres = personne.journalAcces.slice(avant);
  assert.deepEqual(apres.map((e) => [e.action, e.module]), [["acceptation", "courrier"], ["acceptation", "agenda"]]);
  assert.ok(apres.every((e) => e.qui.nom === "Élise Gagnon" && e.qui.organisme === "Clinique du Quai" && e.par === "usager"));
  changerAcces(personnes, "mathieu", "acces-omh", "refuser", moment);
  assert.ok(personne.journalAcces.some((e) => e.action === "refus" && e.qui.nom === "Patrick Dubé"));
  retirerModuleAcces(personnes, "mathieu", "acces-quai", "agenda", moment);
  assert.ok(personne.journalAcces.some((e) => e.action === "retrait" && e.module === "agenda" && e.qui.nom === "Élise Gagnon"));
  changerAcces(personnes, "mathieu", "acces-quai", "retirer", moment);
  assert.ok(personne.journalAcces.some((e) => e.action === "retrait" && e.module === "courrier"));
  assert.deepEqual(verifierJournal(personne.journalAcces), { ok: true, index: -1 });
  for (const action of Object.keys(ACTIONS_JOURNAL)) assert.ok(ACTIONS_JOURNAL[action], action);
});

test("filtres : par intervenant, par module, ou les deux", () => {
  const { personne } = mathieu();
  const tous = entreesJournal(personne);
  const noms = intervenantsDuJournal(personne);
  assert.ok(noms.length >= 4);
  const lavoie = entreesJournal(personne, { intervenant: "Marc-André Lavoie" });
  assert.ok(lavoie.length >= 3);
  assert.ok(lavoie.every((e) => e.qui.nom === "Marc-André Lavoie"));
  const courrier = entreesJournal(personne, { module: "courrier" });
  assert.ok(courrier.length > 0 && courrier.length < tous.length);
  assert.ok(courrier.every((e) => e.module === "courrier"));
  const croise = entreesJournal(personne, { intervenant: "Marc-André Lavoie", module: "courrier" });
  assert.ok(croise.every((e) => e.module === "courrier" && e.qui.nom === "Marc-André Lavoie"));
  assert.equal(entreesJournal(personne, { intervenant: "Personne" }).length, 0);
});

test("accès inhabituels : hors des heures d’ouverture, ou par un intervenant absent de la demande", () => {
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "22:41", nominatif: true }), ["hors-heures"]);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "06:59", nominatif: true }), ["hors-heures"]);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "07:00", nominatif: true }), []);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "19:59", nominatif: true }), []);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "20:00", nominatif: true }), ["hors-heures"]);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "10:00", nominatif: false }), ["hors-demande"]);
  assert.deepEqual(detecterInhabituel({ action: "consultation", heure: "23:00", nominatif: false }), ["hors-heures", "hors-demande"]);
  assert.deepEqual(detecterInhabituel({ action: "acceptation", heure: "23:00", nominatif: null }), []);
  const { personne } = mathieu();
  const inhabituelles = personne.journalAcces.filter((e) => e.inhabituel);
  assert.ok(inhabituelles.length >= 3);
  assert.ok(inhabituelles.some((e) => e.inhabituel.includes("hors-heures")));
  assert.ok(inhabituelles.some((e) => e.inhabituel.includes("hors-demande")));
  assert.equal(personne.journalAcces.filter((e) => e.action !== "consultation").some((e) => e.inhabituel), false);
});

test("migration v15 → v16 : accès, demandes, journal, sans rien perdre", () => {
  assert.equal(VERSION_STOCKAGE, 16);
  const anciennes = structuredClone(scenario.personnes);
  const vieux = anciennes.find((p) => p.id === "mathieu");
  delete vieux.journalAcces;
  vieux.acces = [
    { id: "acces-ancien", organisme: "Clinique du Quai", contact: "Élise Gagnon", portee: "Courrier, rappels", elements: ["courrier", "papiers", "textos"], complet: false, statut: "actif", duree: "30 jours", dateFin: "2027-01-02", motifDemande: "Suivi" },
    { id: "acces-total", organisme: "Maison des Berges", contact: "Samira Nguyen", portee: "Accès complet", elements: ["courrier", "papiers", "agenda", "demarches", "messages", "notes", "textos"], complet: true, statut: "actif", duree: "1 an" },
    ...vieux.acces.filter((a) => a.equipeSoins),
  ];
  vieux.notes.push({ id: "note-gardee", date: scenario.aujourdhui, texte: "gardée" });
  for (const version of [14, 15]) {
    const memoire = new Map([[CLE_STOCKAGE, JSON.stringify({ version, ancre: scenario.aujourdhui, personnes: anciennes })]]);
    const stockage = { getItem: (cle) => memoire.get(cle) ?? null, setItem: (cle, v) => memoire.set(cle, v) };
    const lues = lirePersonnes(scenario, stockage);
    const m = trouverPersonne(lues, "mathieu");
    assert.ok(m.notes.some((n) => n.id === "note-gardee"), "la note est gardée");
    const ancien = m.acces.find((a) => a.id === "acces-ancien");
    assert.deepEqual(ancien.elements, ["coffre", "courrier"], "les cases deviennent des modules, sans lecture des textos");
    assert.equal(ancien.rappels, true);
    assert.equal(ancien.parEquipe, true);
    assert.equal(ancien.intervenantId, "ext-quai-gagnon");
    assert.equal(ancien.statut, "actif");
    assert.equal(ancien.dateFin, "2027-01-02");
    const total = m.acces.find((a) => a.id === "acces-total");
    assert.equal(total.elements.length, 7);
    assert.equal(total.elements.includes("notes"), false);
    assert.equal(total.complet, true);
    assert.ok(m.demandesAcces.every((d) => d.intervenant?.nom));
    assert.ok(m.journalAcces.length >= 30);
    assert.deepEqual(verifierJournal(m.journalAcces), { ok: true, index: -1 });
    assert.ok(lues.every((p) => Array.isArray(p.journalAcces)));
  }
});

test("un journal altéré dans le stockage reste altéré après relecture", () => {
  const { personnes, personne } = mathieu();
  const donnees = JSON.parse(JSON.stringify(personnes));
  const m = donnees.find((p) => p.id === "mathieu");
  m.journalAcces[3].qui.nom = "Falsifié";
  const memoire = new Map([[CLE_STOCKAGE, JSON.stringify({ version: VERSION_STOCKAGE, ancre: scenario.aujourdhui, personnes: donnees })]]);
  const stockage = { getItem: (cle) => memoire.get(cle) ?? null, setItem: (cle, v) => memoire.set(cle, v) };
  const lu = trouverPersonne(lirePersonnes(scenario, stockage), "mathieu");
  assert.equal(verifierJournal(lu.journalAcces).ok, false);
  assert.equal(verifierJournal(personne.journalAcces).ok, true);
});
