/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Cycle de vie d’un compte : seuils, pause, activité de l’équipe, repli de récupération,
   destinataires des avis, facturation, restauration et migration du stockage. */

import assert from "node:assert/strict";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  REGLAGES_CYCLE_DEFAUT,
  comptesFacturables,
  composerAvis,
  cycleInitial,
  etapeCycleVie,
  normaliserReglages,
  noterActionEquipe,
  noterConnexion,
  plusJours,
  plusMois,
  transitionsAFaire,
} from "../js/cycle-vie.js";
import {
  COLLEGUES_DEMO,
  CLE_STOCKAGE,
  VERSION_STOCKAGE,
  accesEquipeSoins,
  ajouterUsager,
  equipeActiveAuDossier,
  evaluerCycleVie,
  lirePersonnes,
  mettreEnPause,
  ordreRepliRecuperation,
  personnesInitiales,
  peutPoserPremiereCle,
  poserDeuxiemeCle,
  poserPremiereCle,
  preparerRecuperation,
  ajouterContact,
  reglerPersonneConfiance,
  retirerPersonneConfiance,
  synchroniserContactConfiance,
  reprendreCompte,
  restaurerCompte,
  trouverPersonne,
} from "../js/store.js";
import { htmlChoixRecuperation } from "../js/telephone.js";
import { htmlEtapeConfiance, htmlZoneCompte } from "../js/cycle-vie-ui.js";

const J0 = "2026-01-10";
const moment = (date, heure = "09:00") => ({ date, heure });

function compte(champs = {}) {
  return { id: "x", prenom: "Line", nom: "Gagné", rendezvous: [], notes: [], cycleVie: { ...cycleInitial(J0), ...champs } };
}

function nouvelUsager(date = J0, creePar = "col-samira") {
  const personnes = personnesInitiales(scenario);
  const { personne } = ajouterUsager(personnes, { prenom: "Line", nom: "Gagné", organisme: "Maison des Berges", creePar, date });
  return { personnes, personne };
}

test("délais par défaut : rappel 30 jours avant, désactivation à 180 jours, archivage 12 mois après", () => {
  assert.deepEqual({ ...REGLAGES_CYCLE_DEFAUT }, { rappelJours: 30, desactivationJours: 180, archivageMois: 12 });
  const c = compte();
  assert.equal(etapeCycleVie(c, plusJours(J0, 149)).etape, "actif");
  assert.equal(etapeCycleVie(c, plusJours(J0, 150)).etape, "rappel");
  assert.equal(etapeCycleVie(c, plusJours(J0, 179)).etape, "rappel");
  assert.equal(etapeCycleVie(c, plusJours(J0, 180)).etape, "desactive");
  const desactivation = plusJours(J0, 180);
  assert.equal(etapeCycleVie(c, plusMois(desactivation, 12)).etape, "archive");
  assert.equal(etapeCycleVie(c, plusJours(plusMois(desactivation, 12), -1)).etape, "desactive");
});

test("les délais se règlent par organisme, dans des bornes", () => {
  const r = normaliserReglages({ rappelJours: 14, desactivationJours: 90, archivageMois: 6 });
  assert.deepEqual(r, { rappelJours: 14, desactivationJours: 90, archivageMois: 6 });
  assert.equal(etapeCycleVie(compte(), plusJours(J0, 90), r).etape, "desactive");
  assert.deepEqual(normaliserReglages({ rappelJours: 1000, desactivationJours: 2, archivageMois: "x" }), { rappelJours: 59, desactivationJours: 60, archivageMois: 12 });
});

test("toute connexion, action de l’équipe ou rendez-vous passé remet le compteur à zéro", () => {
  const c = compte();
  const j170 = plusJours(J0, 170);
  assert.equal(etapeCycleVie(c, j170).etape, "rappel");
  noterActionEquipe(c, "col-marc", moment(j170));
  assert.equal(etapeCycleVie(c, j170).etape, "actif");
  assert.equal(etapeCycleVie(c, plusJours(j170, 179)).etape, "rappel");
  assert.ok(c.cycleVie.intervenus.includes("col-marc"));

  const d = compte();
  d.rendezvous.push({ date: plusJours(J0, 100) });
  assert.equal(etapeCycleVie(d, plusJours(J0, 200)).etape, "actif", "un rendez-vous passé compte");
  const e = compte();
  e.rendezvous.push({ date: plusJours(J0, 400) });
  assert.equal(etapeCycleVie(e, plusJours(J0, 200)).etape, "desactive", "un rendez-vous futur ne compte pas");

  const f = compte();
  noterConnexion(f, moment(plusJours(J0, 170)));
  assert.equal(etapeCycleVie(f, plusJours(J0, 200)).etape, "actif");
});

test("la pause gèle le décompte, ne suspend pas le numéro et se lève à la date prévue", () => {
  const { personnes, personne } = nouvelUsager();
  const r = mettreEnPause(personnes, personne.id, "col-samira", { motif: "detention", finPrevue: "2027-06-01" }, moment(plusJours(J0, 20)));
  assert.equal(r.ok, true);
  assert.equal(personne.cycleVie.etat, "pause");
  assert.equal(personne.cycleVie.services.numero, "actif");
  assert.equal(etapeCycleVie(personne, "2027-05-31").etape, "pause");
  assert.deepEqual(transitionsAFaire(personne, "2027-05-31"), []);
  const transitions = transitionsAFaire(personne, "2027-06-02");
  assert.deepEqual(transitions.map((t) => t.type), ["reprise"]);
  evaluerCycleVie(personnes, moment("2027-06-02"));
  assert.equal(personne.cycleVie.etat, "actif");
  assert.equal(personne.cycleVie.repriseLe, "2027-06-01");
  // Le décompte repart de la reprise, pas de la dernière connexion.
  assert.equal(etapeCycleVie(personne, plusJours("2027-06-01", 149)).etape, "actif");
});

test("la pause se lève d’un geste ou à la première connexion ; seule l’équipe active la pose", () => {
  const { personnes, personne } = nouvelUsager();
  assert.equal(mettreEnPause(personnes, personne.id, "col-etienne", {}, moment(J0)).erreur, "inactif");
  assert.equal(mettreEnPause(personnes, personne.id, "col-samira", { finPrevue: J0 }, moment(J0)).erreur, "date");
  assert.equal(mettreEnPause(personnes, personne.id, "col-samira", {}, moment(J0)).ok, true);
  assert.equal(reprendreCompte(personnes, personne.id, "col-marc", moment("2026-02-01")).ok, true);
  assert.equal(personne.cycleVie.etat, "actif");
  mettreEnPause(personnes, personne.id, "col-samira", { motif: "hospitalisation" }, moment("2026-02-02"));
  noterConnexion(personne, moment("2026-09-01"));
  assert.equal(personne.cycleVie.etat, "actif");
  assert.equal(personne.cycleVie.journal[0].detail, "première connexion");
});

test("désactivation : sessions révoquées, services suspendus, données chiffrées, connexion bloquée", () => {
  const { personnes, personne } = nouvelUsager();
  const date = plusJours(J0, 181);
  evaluerCycleVie(personnes, moment(date));
  const c = personne.cycleVie;
  assert.equal(c.etat, "desactive");
  assert.equal(c.desactiveLe, plusJours(J0, 180), "rattrapage daté à l’échéance");
  assert.equal(c.sessionsRevoqueesLe, plusJours(J0, 180));
  assert.deepEqual(c.services, { numero: "suspendu", textos: "suspendu", courriel: "suspendu" });
  assert.equal(c.entrants, "en-file");
  assert.equal(c.donnees, "chiffrees");
  assert.equal(c.facturable, true, "la désactivation n’arrête pas encore la facturation");
  assert.equal(noterConnexion(personne, moment(date)).erreur, "bloque");
  assert.equal(c.journal[0].type, "desactivation");
});

test("archivage : lecture seule, facturation arrêtée, numéro en réserve", () => {
  const { personnes, personne } = nouvelUsager();
  const avant = comptesFacturables(personnes);
  evaluerCycleVie(personnes, moment(plusJours(J0, 181)));
  evaluerCycleVie(personnes, moment(plusMois(plusJours(J0, 180), 12)));
  const c = personne.cycleVie;
  assert.equal(c.etat, "archive");
  assert.equal(c.facturable, false);
  assert.equal(c.finFacturation, plusMois(plusJours(J0, 180), 12));
  assert.equal(c.services.numero, "reserve");
  assert.equal(comptesFacturables([personne]), 0);
  assert.ok(comptesFacturables(personnes) < avant);
});

test("les avis vont à l’équipe intervenue au dossier encore active, jamais aux anciens employés", () => {
  const personnes = personnesInitiales(scenario);
  const noemie = trouverPersonne(personnes, "noemie");
  const noms = equipeActiveAuDossier(noemie, scenario.aujourdhui).map((m) => m.nom);
  assert.deepEqual(new Set(noms), new Set(["Samira Nguyen", "Marc-André Lavoie"]));
  assert.ok(!noms.includes("Étienne Roy"));
  const mathieu = trouverPersonne(personnes, "mathieu");
  const equipe = equipeActiveAuDossier(mathieu, scenario.aujourdhui).map((m) => m.id);
  assert.ok(equipe.includes("col-samira") && equipe.includes("col-marc"));
  assert.ok(!equipe.includes("col-camille"), "désignation expirée");
  assert.ok(!equipe.includes("col-etienne"), "emploi terminé");
  const personnel = structuredClone(COLLEGUES_DEMO);
  personnel.find((m) => m.id === "col-marc").emploi.actif = false;
  assert.ok(!equipeActiveAuDossier(mathieu, scenario.aujourdhui, personnel).some((m) => m.id === "col-marc"));
  assert.ok(equipeActiveAuDossier(mathieu, scenario.aujourdhui).every((m) => m.courriel.endsWith("@maison-des-berges.exemple")));
});

test("sans intervenant actif, l’avis va au personnel actif de l’organisme créateur", () => {
  const { personne } = nouvelUsager(J0, "col-etienne");
  const noms = equipeActiveAuDossier(personne, J0).map((m) => m.nom);
  assert.ok(noms.includes("Julie Tremblay") && !noms.includes("Étienne Roy"));
});

test("chaque étape envoie un avis ; un rattrapage n’envoie que le dernier", () => {
  const { personnes, personne } = nouvelUsager();
  evaluerCycleVie(personnes, moment(plusJours(J0, 160)));
  assert.equal(personne.cycleVie.avis[0].type, "rappel");
  evaluerCycleVie(personnes, moment(plusJours(J0, 161)));
  assert.equal(personne.cycleVie.avis.length, 1, "un seul rappel par échéance");
  evaluerCycleVie(personnes, moment(plusJours(J0, 181)));
  assert.equal(personne.cycleVie.avis[0].type, "desactivation");
  const autre = nouvelUsager().personne;
  evaluerCycleVie([autre], moment("2028-06-01"));
  assert.deepEqual(autre.cycleVie.journal.map((e) => e.type), ["archivage", "desactivation"]);
  assert.deepEqual(autre.cycleVie.avis.map((a) => a.type), ["archivage"]);
  assert.equal(autre.cycleVie.avis[0].statut, "en-file");
});

test("gabarit d’avis sobre, en français, avec élision", () => {
  const { objet, corps } = composerAvis("desactivation", { nom: "Alexis Fortin", organisme: "Maison des Berges", date: "2026-10-07", echeance: "2027-10-07" });
  assert.equal(objet, "Compte d’Alexis Fortin désactivé");
  assert.match(corps, /désactivé depuis le 7 octobre 2026, après 180 jours sans activité/);
  assert.match(corps, /Restauration possible jusqu’au 7 octobre 2027/);
  assert.doesNotMatch(corps, /<|https?:/);
});

test("restauration en un geste par l’équipe active ; l’archive demande l’organisme", () => {
  const { personnes, personne } = nouvelUsager();
  evaluerCycleVie(personnes, moment(plusJours(J0, 181)));
  const jour = moment(plusJours(J0, 190));
  assert.equal(restaurerCompte(personnes, personne.id, "col-etienne", jour).erreur, "inactif");
  assert.equal(restaurerCompte(personnes, personne.id, "col-samira", jour).ok, true);
  assert.equal(personne.cycleVie.etat, "actif");
  assert.equal(personne.cycleVie.services.numero, "actif");
  assert.equal(personne.cycleVie.avis[0].type, "restauration");

  const fin = "2028-06-01";
  evaluerCycleVie(personnes, moment(fin));
  assert.equal(personne.cycleVie.etat, "archive");
  assert.equal(restaurerCompte(personnes, personne.id, "col-samira", moment(fin)).erreur, "organisme");
  assert.equal(restaurerCompte(personnes, personne.id, "col-samira", moment(fin), { coordination: "col-marc", code: "730551" }).erreur, "organisme");
  assert.equal(restaurerCompte(personnes, personne.id, "col-samira", moment(fin), { coordination: "col-julie", code: "1" }).erreur, "code");
  assert.equal(restaurerCompte(personnes, personne.id, "col-samira", moment(fin), { coordination: "col-julie", code: "482913" }).ok, true);
  assert.equal(personne.cycleVie.facturable, true);
  assert.equal(personne.cycleVie.finFacturation, null);
  assert.equal(personne.cycleVie.debutFacturation, fin);
});

test("l’usager restaure un compte désactivé avec la récupération à deux clés, jamais une archive", () => {
  const { personnes, personne } = nouvelUsager();
  evaluerCycleVie(personnes, moment(plusJours(J0, 181)));
  const jour = moment(plusJours(J0, 200));
  preparerRecuperation(personnes, personne.id, "intervenant", jour);
  assert.equal(poserPremiereCle(personnes, personne.id, "Samira Nguyen", jour).ok, true);
  assert.equal(personne.cycleVie.etat, "desactive", "une seule clé ne restaure rien");
  assert.equal(poserDeuxiemeCle(personnes, personne.id, { collegue: "col-julie", code: "482913" }, jour).ok, true);
  assert.equal(personne.cycleVie.etat, "actif");
  assert.equal(personne.cycleVie.journal[0].detail, "Récupération à deux clés");

  const archive = nouvelUsager().personne;
  const liste = [archive];
  evaluerCycleVie(liste, moment("2028-06-01"));
  preparerRecuperation(liste, archive.id, "intervenant", moment("2028-06-01"));
  poserPremiereCle(liste, archive.id, "Samira Nguyen", moment("2028-06-01"));
  poserDeuxiemeCle(liste, archive.id, { collegue: "col-julie", code: "482913" }, moment("2028-06-01"));
  assert.equal(archive.cycleVie.etat, "archive");
});

test("repli de récupération : confiance, intervenants actifs, organisme créateur, puis relais", () => {
  const { personnes, personne } = nouvelUsager();
  assert.deepEqual(ordreRepliRecuperation(personne, J0).map((e) => e.voie), ["organisme-createur"]);
  assert.equal(reglerPersonneConfiance(personnes, personne.id, { nom: "Josée", joindre: "" }).erreur, "vide");
  reglerPersonneConfiance(personnes, personne.id, { nom: "Josée Gagné", joindre: "418 555-0110" });
  personne.relais.organisme = "Clinique du Quai";
  const ordre = ordreRepliRecuperation(personne, J0, [...COLLEGUES_DEMO, { id: "q", nom: "Q", role: "Infirmière", organisme: "Clinique du Quai", code: "1", emploi: { actif: true } }]);
  assert.deepEqual(ordre.map((e) => e.voie), ["confiance", "organisme-createur", "organisme-relais"]);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.deepEqual(ordreRepliRecuperation(mathieu, scenario.aujourdhui).map((e) => e.voie), ["confiance", "intervenants", "organisme-createur"]);
  // Sans intervenant actif, le personnel actif de l’organisme créateur pose la première clé.
  assert.equal(peutPoserPremiereCle(personne, "Julie Tremblay", J0), true);
  assert.equal(peutPoserPremiereCle(personne, "Étienne Roy", J0), false);
  accesEquipeSoins(mathieu).statut = "inactif";
  assert.equal(peutPoserPremiereCle(mathieu, "Julie Tremblay", scenario.aujourdhui), true);
});

test("inscription : organisme créateur, cycle actif, étape « Personne de confiance » avec « Plus tard »", () => {
  const { personne } = nouvelUsager();
  assert.equal(personne.organismeCreateur, "Maison des Berges");
  assert.equal(personne.creePar, "col-samira");
  assert.equal(personne.cycleVie.etat, "actif");
  assert.equal(personne.cycleVie.facturable, true);
  const html = htmlEtapeConfiance({ personneId: personne.id });
  assert.match(html, /Personne de confiance/);
  assert.match(html, /Plus tard/);
  assert.match(html, />Téléphone</);
  assert.match(html, />Courriel</);
  assert.match(html, /name="prenom"/);
  assert.match(html, /name="nomFamille"/);
  assert.doesNotMatch(html, /Téléphone ou courriel/);
  assert.equal((html.match(/<h2/g) || []).length, 1);
});

test("zone Compte : pastille d’état, Restaurer seulement si désactivé, pas de nom dans les choix de récupération", () => {
  const { personnes, personne } = nouvelUsager();
  evaluerCycleVie(personnes, moment(plusJours(J0, 181)));
  const html = htmlZoneCompte({ personne, etat: { ...personne.cycleVie, aujourdhui: plusJours(J0, 181) } });
  assert.match(html, /data-etat-cycle="desactive"/);
  assert.match(html, />Désactivé</);
  assert.match(html, /data-restaurer-compte/);
  const pause = htmlZoneCompte({ personne, etat: { etat: "pause", pause: { motif: "therapie", finPrevue: "2027-01-01" } } });
  assert.match(pause, />En pause</);
  assert.match(pause, /Thérapie, jusqu’au 1er janvier 2027/);
  assert.doesNotMatch(htmlChoixRecuperation({ confiance: "Josée Gagné" }), /Josée/);
  assert.doesNotMatch(htmlChoixRecuperation({ confiance: "Sophie Tremblay" }), /Sophie/);
  assert.match(htmlChoixRecuperation({ confiance: "Sophie Tremblay" }), /Avec ma personne de confiance/);
});

test("stockage : version 16, et une visite en version 14 migre sans rien perdre", () => {
  assert.equal(VERSION_STOCKAGE, 16);
  const anciennes = structuredClone(scenario.personnes).map((p) => {
    delete p.cycleVie;
    delete p.organismeCreateur;
    if (p.relais) delete p.relais.confianceJoindre;
    return p;
  });
  anciennes[0].notes.push({ id: "note-gardee", date: scenario.aujourdhui, texte: "gardée" });
  const memoire = new Map([[CLE_STOCKAGE, JSON.stringify({ version: 14, ancre: scenario.aujourdhui, personnes: anciennes })]]);
  const stockage = { getItem: (cle) => memoire.get(cle) ?? null, setItem: (cle, v) => memoire.set(cle, v) };
  const lues = lirePersonnes(scenario, stockage);
  assert.ok(lues[0].notes.some((n) => n.id === "note-gardee"));
  for (const p of lues) {
    assert.equal(p.organismeCreateur, "Maison des Berges");
    assert.ok(p.cycleVie && Array.isArray(p.cycleVie.journal));
  }
  assert.equal(trouverPersonne(lues, "aicha").cycleVie.etat, "pause");
  assert.equal(trouverPersonne(lues, "mathieu").relais.confianceJoindre, "");
});

test("la personne de confiance entre dans le bottin, sans doublon, et l’étiquette se retire sans effacer le contact", () => {
  const { personnes, personne } = nouvelUsager();
  assert.equal((personne.contacts || []).length, 0);
  const premier = reglerPersonneConfiance(personnes, personne.id, { nom: "Josée Gagné", joindre: "418 555-0110" });
  assert.equal(premier.ok, true);
  assert.equal(personne.contacts.length, 1);
  assert.equal(personne.contacts[0].nom, "Josée Gagné");
  assert.equal(personne.contacts[0].confiance, true);
  assert.match(personne.contacts[0].numero.replace(/\D/g, ""), /4185550110/);
  const encore = reglerPersonneConfiance(personnes, personne.id, { nom: "Josée Gagné", joindre: "418-555-0110" });
  assert.equal(personne.contacts.length, 1);
  assert.equal(encore.contact.id, premier.contact.id);
  reglerPersonneConfiance(personnes, personne.id, { nom: "Josée Lavoie", joindre: "418 555-0110" });
  assert.equal(personne.contacts.length, 1);
  assert.equal(personne.contacts[0].nom, "Josée Lavoie");
  const autre = ajouterContact(personnes, personne.id, { nom: "Marc Côté", lien: "Proche", numero: "418 555-0177" });
  assert.equal(autre.ok, true);
  reglerPersonneConfiance(personnes, personne.id, { nom: "Marc Côté", joindre: "418 555-0177" });
  assert.equal(personne.contacts.length, 2);
  assert.equal(personne.contacts.filter((c) => c.confiance).length, 1);
  assert.equal(personne.contacts.find((c) => c.numero.includes("177")).confiance, true);
  assert.equal(personne.contacts.find((c) => c.nom === "Josée Lavoie").confiance, undefined);
  const retrait = retirerPersonneConfiance(personnes, personne.id);
  assert.equal(retrait.ok, true);
  assert.equal(personne.relais.confiance, "");
  assert.equal(personne.contacts.length, 2);
  assert.ok(personne.contacts.every((c) => !c.confiance));
  assert.equal(personne.contacts.some((c) => c.nom === "Marc Côté"), true);
});

test("un contact déjà présent au même courriel n’est pas doublé", () => {
  const { personnes, personne } = nouvelUsager();
  personne.contacts = [{ id: "ct-deja", nom: "Anne Roy", lien: "Proche", courriel: "anne.roy@example.ca" }];
  reglerPersonneConfiance(personnes, personne.id, { nom: "Anne Roy", joindre: "Anne.Roy@example.ca" });
  assert.equal(personne.contacts.length, 1);
  assert.equal(personne.contacts[0].id, "ct-deja");
  assert.equal(personne.contacts[0].confiance, true);
});

test("le jeu de démonstration compte 4 comptes facturés sur 5, l’archive n’étant plus facturée", () => {
  const personnes = personnesInitiales(scenario);
  evaluerCycleVie(personnes, { date: scenario.aujourdhui, heure: "12:00" });
  assert.equal(personnes.length, 5);
  assert.equal(comptesFacturables(personnes), 4);
  const jeanMarc = personnes.find((personne) => personne.nom === "Pelletier" || /Pelletier/.test(`${personne.prenom} ${personne.nom}`));
  assert.equal(jeanMarc?.cycleVie?.etat, "archive");
  assert.equal(jeanMarc?.cycleVie?.facturable, false);
});
