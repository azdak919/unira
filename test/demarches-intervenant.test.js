// Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
// Modifier les démarches d’un usager : accès au module Démarches exigé, chaque changement journalisé,
// visible de l’usager, contenu privé jamais touché.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "./fixtures/scenario-equipe.js";
import { htmlJournal } from "../js/acces-ui.js";
import { verifierJournal } from "../js/journal-acces.js";
import {
  STATUTS_DEMARCHE,
  ajouterDemarche,
  ajouterEtapeDemarche,
  basculerEtapeDemarche,
  deplacerEtapeDemarche,
  intervenantsDemo,
  modifierDemarche,
  personnesInitiales,
  renommerEtapeDemarche,
  retirerDemarche,
  supprimerEtapeDemarche,
  trouverPersonne,
} from "../js/store.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");

const personnel = intervenantsDemo();
const trouver = (nom, organisme) => {
  const membre = personnel.find((item) => item.nom === nom && item.organisme === organisme);
  return { id: membre.id, nom: membre.nom, organisme: membre.organisme, role: membre.role };
};
const samira = trouver("Samira Nguyen", "Maison des Berges");
const gagnon = trouver("Élise Gagnon", "Clinique du Quai");
const cote = trouver("Mélanie Côté", "CLSC de la Haute-Ville");
const moment = { date: "2026-12-06", heure: "21:05" };
const ctx = (intervenant = samira, extra = {}) => ({ intervenant, moment, personneId: "mathieu", ...extra });

function dossier() {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  return { personnes, mathieu, ramq: mathieu.demarches.find((item) => item.id === "dem-ramq") };
}

function journalDemarches(personne) {
  return personne.journalAcces.filter((entree) => entree.action === "modification");
}

test("cocher et décocher une étape : état recalculé, entrée au journal de l’usager, trace sur la démarche", () => {
  const { personnes, mathieu, ramq } = dossier();
  const avant = mathieu.journalAcces.length;
  const coche = basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx());
  assert.equal(coche.ok, true);
  assert.equal(ramq.etapes[1].fait, true);
  assert.equal(ramq.statut, "en-cours");
  assert.equal(mathieu.journalAcces.length, avant + 1);
  const entree = coche.entree;
  assert.equal(entree.action, "modification");
  assert.equal(entree.module, "demarches");
  assert.equal(entree.par, "intervenant");
  assert.equal(entree.qui.nom, "Samira Nguyen");
  assert.equal(entree.qui.organisme, "Maison des Berges");
  assert.equal(entree.date, moment.date);
  assert.equal(entree.heure, moment.heure);
  assert.ok(entree.accesId);
  assert.match(entree.objet, /Carte d’assurance maladie/);
  assert.match(entree.objet, /Étape cochée : Se présenter au point de service/);
  assert.equal(ramq.derniereModification.nom, "Samira Nguyen");
  assert.equal(ramq.derniereModification.date, moment.date);
  assert.match(ramq.derniereModification.resume, /Étape cochée/);
  const decoche = basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx());
  assert.match(decoche.entree.objet, /Étape décochée/);
  assert.equal(ramq.etapes[1].fait, false);
  for (const etape of ramq.etapes) etape.fait = false;
  for (const etape of ramq.etapes) basculerEtapeDemarche(personnes, "dem-ramq", etape.id, ctx());
  assert.equal(ramq.statut, "termine");
  assert.deepEqual(verifierJournal(mathieu.journalAcces), { ok: true, index: -1 });
});

test("ajouter, renommer, déplacer et retirer une étape", () => {
  const { personnes, mathieu, ramq } = dossier();
  const ajout = ajouterEtapeDemarche(personnes, "dem-ramq", "  Appeler  le bureau  ", ctx());
  assert.equal(ajout.ok, true);
  assert.equal(ajout.etape.libelle, "Appeler le bureau");
  assert.equal(ramq.etapes.at(-1).id, ajout.etape.id);
  assert.equal(ajout.etape.fait, false);
  assert.match(ajout.entree.objet, /Étape ajoutée : Appeler le bureau/);

  const renomme = renommerEtapeDemarche(personnes, "dem-ramq", ajout.etape.id, "Appeler le point de service", ctx());
  assert.equal(renomme.ok, true);
  assert.equal(ramq.etapes.at(-1).libelle, "Appeler le point de service");
  assert.match(renomme.entree.objet, /Appeler le bureau → Appeler le point de service/);
  const identique = renommerEtapeDemarche(personnes, "dem-ramq", ajout.etape.id, "Appeler le point de service", ctx());
  assert.equal(identique.change, false);
  assert.equal(identique.entree, null);

  const monte = deplacerEtapeDemarche(personnes, "dem-ramq", ajout.etape.id, -1, ctx());
  assert.equal(monte.ok, true);
  assert.deepEqual(ramq.etapes.map((etape) => etape.id), ["et-ramq-1", "et-ramq-2", "et-ramq-3", ajout.etape.id, "et-ramq-4"]);
  const bord = deplacerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", -1, ctx());
  assert.equal(bord.change, false);
  const descend = deplacerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", 1, ctx());
  assert.equal(descend.ok, true);
  assert.equal(ramq.etapes[1].id, "et-ramq-1");

  const retire = supprimerEtapeDemarche(personnes, "dem-ramq", ajout.etape.id, ctx());
  assert.equal(retire.ok, true);
  assert.equal(ramq.etapes.some((etape) => etape.id === ajout.etape.id), false);
  assert.match(retire.entree.objet, /Étape retirée : Appeler le point de service/);
  assert.equal(journalDemarches(mathieu).length, 5);
  assert.deepEqual(verifierJournal(mathieu.journalAcces), { ok: true, index: -1 });
});

test("les étapes refusent un nom vide et plus de vingt étapes", () => {
  const { personnes, ramq } = dossier();
  assert.equal(ajouterEtapeDemarche(personnes, "dem-ramq", "   ", ctx()).erreur, "vide");
  assert.equal(renommerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", "", ctx()).erreur, "vide");
  assert.equal(ramq.etapes[0].libelle, "Vérifier la confirmation 4622 et les 45 jours");
  while (ramq.etapes.length < 20) ajouterEtapeDemarche(personnes, "dem-ramq", `Étape ${ramq.etapes.length}`, ctx());
  assert.equal(ajouterEtapeDemarche(personnes, "dem-ramq", "Une de trop", ctx()).erreur, "limite");
  assert.equal(ramq.etapes.length, 20);
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "inconnue", ctx()).erreur, "etape");
});

test("l’échéance et l’état se modifient ; un champ inchangé n’écrit rien ; une valeur invalide est refusée", () => {
  const { personnes, mathieu, ramq } = dossier();
  const avant = mathieu.journalAcces.length;
  const change = modifierDemarche(personnes, "dem-ramq", { echeance: "2027-02-01", statut: "en-attente" }, ctx());
  assert.equal(change.ok, true);
  assert.equal(ramq.echeance, "2027-02-01");
  assert.equal(ramq.statut, "en-attente");
  assert.equal(mathieu.journalAcces.length, avant + 2);
  const objets = journalDemarches(mathieu).map((entree) => entree.objet);
  assert.ok(objets.some((objet) => /Échéance changée : 15 janvier 2027 → 1er février 2027/.test(objet)));
  assert.ok(objets.some((objet) => /État changé : En cours → En attente d’un organisme/.test(objet)));
  const rien = modifierDemarche(personnes, "dem-ramq", { echeance: "2027-02-01", statut: "en-attente" }, ctx());
  assert.equal(rien.change, false);
  assert.equal(mathieu.journalAcces.length, avant + 2);
  assert.equal(modifierDemarche(personnes, "dem-ramq", { echeance: "demain" }, ctx()).erreur, "echeance");
  assert.equal(modifierDemarche(personnes, "dem-ramq", { echeance: "2027-13-45" }, ctx()).erreur, "echeance");
  assert.equal(modifierDemarche(personnes, "dem-ramq", { statut: "fini" }, ctx()).erreur, "statut");
  assert.equal(modifierDemarche(personnes, "dem-ramq", { echeance: "" }, ctx()).ok, true);
  assert.equal(ramq.echeance, "");
  assert.deepEqual(Object.keys(STATUTS_DEMARCHE), ["a-faire", "en-cours", "en-attente", "termine"]);
});

test("« En attente d’un organisme » reste tant que toutes les étapes ne sont pas faites", () => {
  const { personnes, ramq } = dossier();
  modifierDemarche(personnes, "dem-ramq", { statut: "en-attente" }, ctx());
  basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx());
  ajouterEtapeDemarche(personnes, "dem-ramq", "Relancer l’organisme", ctx());
  supprimerEtapeDemarche(personnes, "dem-ramq", "et-ramq-4", ctx());
  assert.equal(ramq.statut, "en-attente");
  for (const etape of ramq.etapes.filter((item) => !item.fait)) basculerEtapeDemarche(personnes, "dem-ramq", etape.id, ctx());
  assert.equal(ramq.statut, "termine");
  basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", ctx());
  assert.equal(ramq.statut, "en-cours");
});

test("ajouter et retirer une démarche : journalisés, démarche retirée disparue, trace dans le journal", () => {
  const { personnes, mathieu } = dossier();
  const ajout = ajouterDemarche(personnes, "mathieu", { titre: "Permis de conduire", organisme: "SAAQ", echeance: "2027-03-01" }, ctx());
  assert.equal(ajout.ok, true);
  assert.equal(mathieu.demarches[0].id, ajout.demarche.id);
  assert.match(ajout.entree.objet, /Permis de conduire · Démarche ajoutée/);
  assert.equal(ajouterDemarche(personnes, "mathieu", { titre: " " }, ctx()).erreur, "vide");
  assert.equal(ajouterDemarche(personnes, "mathieu", { titre: "X", echeance: "bientôt" }, ctx()).erreur, "echeance");
  const retire = retirerDemarche(personnes, ajout.demarche.id, ctx());
  assert.equal(retire.ok, true);
  assert.equal(mathieu.demarches.some((item) => item.id === ajout.demarche.id), false);
  assert.match(retire.entree.objet, /Permis de conduire · Démarche retirée/);
  assert.equal(retirerDemarche(personnes, ajout.demarche.id, ctx()).erreur, "introuvable");
});

test("sans accès actif au module Démarches : refus, rien n’est modifié ni écrit au journal", () => {
  const cas = [
    ["un intervenant d’un autre organisme sans accès actif", () => ctx(gagnon)],
    ["un accès qui ne couvre pas le module", () => ctx(cote)],
    ["un intervenant inconnu", () => ctx({ id: "x", nom: "Inconnu", organisme: "Maison des Berges", role: "" })],
    ["une date après la fin de l’accès", () => ctx(samira, { moment: { date: "2027-12-01", heure: "09:00" } })],
  ];
  for (const [nom, contexte] of cas) {
    const { personnes, mathieu, ramq } = dossier();
    const copie = JSON.stringify(mathieu.demarches);
    const entrees = mathieu.journalAcces.length;
    const essais = [
      basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", contexte()),
      ajouterEtapeDemarche(personnes, "dem-ramq", "Nouvelle", contexte()),
      renommerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", "Autre", contexte()),
      deplacerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", -1, contexte()),
      supprimerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", contexte()),
      modifierDemarche(personnes, "dem-ramq", { statut: "termine" }, contexte()),
      ajouterDemarche(personnes, "mathieu", { titre: "Nouvelle" }, contexte()),
      retirerDemarche(personnes, "dem-ramq", contexte()),
    ];
    for (const essai of essais) {
      assert.equal(essai.ok, false, nom);
      assert.equal(essai.erreur, "ferme", nom);
    }
    assert.equal(JSON.stringify(mathieu.demarches), copie, nom);
    assert.equal(mathieu.journalAcces.length, entrees, nom);
    assert.equal(ramq.derniereModification, undefined, nom);
  }
});

test("un accès retiré par l’usager, ou des démarches non partagées, ferment la modification", () => {
  const { personnes, mathieu } = dossier();
  const equipe = mathieu.acces.find((acces) => acces.equipeSoins);
  equipe.statut = "inactif";
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx()).erreur, "ferme");
  equipe.statut = "actif";
  mathieu.voirDemarches = false;
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx()).erreur, "ferme");
  mathieu.voirDemarches = true;
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx()).ok, true);
});

test("sans contexte d’intervenant ou hors du dossier ouvert : refus", () => {
  const { personnes, mathieu } = dossier();
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2").ok, false);
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", { intervenant: samira }).ok, false);
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx(samira, { personneId: "alexis" })).erreur, "introuvable");
  assert.equal(ajouterDemarche(personnes, "inconnu", { titre: "X" }, ctx()).erreur, "personne");
  assert.equal(mathieu.demarches.find((item) => item.id === "dem-ramq").etapes[1].fait, false);
});

test("les documents liés et leurs mentions de confidentialité ne changent jamais", () => {
  const { personnes, ramq } = dossier();
  const documents = JSON.stringify(ramq.documents);
  const pieces = JSON.stringify(trouverPersonne(personnes, "mathieu").documents);
  basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx());
  ajouterEtapeDemarche(personnes, "dem-ramq", "Nouvelle", ctx());
  modifierDemarche(personnes, "dem-ramq", { statut: "termine", echeance: "2027-01-31" }, ctx());
  assert.equal(JSON.stringify(ramq.documents), documents);
  assert.equal(JSON.stringify(trouverPersonne(personnes, "mathieu").documents), pieces);
  for (const entree of journalDemarches(trouverPersonne(personnes, "mathieu"))) {
    assert.doesNotMatch(entree.objet, /doc-|formulaire 4622/i);
  }
  // Rendu : la mention reste un texte, jamais un champ ; la vue de l’usager n’appelle pas les pièces de l’intervenant.
  const carte = app.slice(app.indexOf("function carteDemarcheIntervenant("), app.indexOf("function filtreStatutHtml("));
  assert.equal((carte.match(/piecesLiees\(/g) || []).length, 2);
  assert.match(app, /reste privé/);
  const membre = app.slice(app.indexOf("function vueDemarchesMembre("), app.indexOf("function actionsRendezVousIntervenant("));
  assert.doesNotMatch(membre, /piecesLiees|data-demarche-modifier|data-etape-renommer|Ajouter l’étape|Retirer la démarche|<input|<textarea|<select|<form|<button/);
  assert.match(membre, /htmlEtapeCochable/);
  // L’usager ne modifie rien : il peut seulement demander à l’équipe de revoir les étapes.
  assert.match(membre, /htmlDemandeRevision\(demarche\)/);
  assert.match(app, /function htmlDemandeRevision[\s\S]*?Demander de revoir les étapes[\s\S]*?data-action="revoir-etapes"/);
});

test("l’usager lit la modification dans son journal, sous Démarches, avec le nom et le moment", () => {
  const { personnes, mathieu } = dossier();
  basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctx());
  const html = htmlJournal(mathieu, { icone: () => "", module: "demarches" });
  assert.match(html, /Samira Nguyen/);
  assert.match(html, /Maison des Berges/);
  assert.match(html, /Démarches/);
  assert.match(html, /Modification/);
  assert.match(html, /Étape cochée : Se présenter au point de service/);
  assert.match(html, /datetime="2026-12-06T21:05"/);
  assert.doesNotMatch(html, /Journal altéré/);
});

test("l’écran passe par le magasin : aucune écriture directe, accès vérifié, un seul contrôle par valeur", () => {
  assert.doesNotMatch(app, /\.etapes\s*=|\.etapes\.(push|splice)|\.fait\s*=/);
  for (const appel of ["basculerEtapeDemarche(", "ajouterEtapeDemarche(", "renommerEtapeDemarche(", "deplacerEtapeDemarche(", "supprimerEtapeDemarche(", "modifierDemarche(", "ajouterDemarche(", "retirerDemarche("]) {
    assert.ok(app.includes(appel), appel);
  }
  assert.match(app, /function contexteDemarches\(\)[\s\S]*route\.vue !== "personnes"[\s\S]*compteModifiable/);
  const edition = app.slice(app.indexOf("function selectStatuts("), app.indexOf("function filtreStatutHtml("));
  for (const controle of ["md-checkbox", "md-icon-button", "<select", "champEcheance(", "<textarea", "Ajouter l’étape", "Retirer la démarche"]) {
    assert.ok(edition.includes(controle), controle);
  }
  assert.doesNotMatch(edition, /<p class="aide|class="notice"/);
});

test("la page se répartit en grille sur toute la largeur, sans colonne étroite centrée", () => {
  assert.match(css, /\.demarches-grille\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill, minmax\(min\(100%, 22rem\), 1fr\)\)/);
  assert.match(css, /\.demarche-carte-edition\s*\{\s*grid-column:\s*1 \/ -1/);
  const bloc = css.slice(css.indexOf("/* Démarches : barre d’outils"));
  assert.doesNotMatch(bloc, /max-width:\s*\d+(\.\d+)?rem/);
  assert.doesNotMatch(bloc, /margin:\s*0 auto/);
});

test("Démarches figure au menu de l’usager et son titre existe", () => {
  assert.match(app, /demarches: "Démarches"/);
  assert.match(app, /if \(route\.vue === "demarches"\) return vueDemarchesMembre\(personne\)/);
  assert.match(app, /VUES_MEMBRE = \[[^\]]*"demarches"/);
});

test("l’usager coche et décoche seulement ses étapes, au journal à son nom, sans changer le reste", () => {
  const { personnes, mathieu, ramq } = dossier();
  const ctxUsager = { usager: { id: "mathieu" }, moment };
  const avantStatut = ramq.statut;
  const echeance = ramq.echeance;
  const coche = basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctxUsager);
  assert.equal(coche.ok, true);
  assert.equal(ramq.etapes[1].fait, true);
  assert.equal(coche.entree.par, "usager");
  assert.equal(coche.entree.qui.nom, "Mathieu Bérubé");
  assert.equal(coche.entree.qui.organisme, "");
  assert.equal(coche.entree.accesId, null);
  assert.match(coche.entree.objet, /Étape cochée : Se présenter au point de service/);
  assert.equal(ramq.derniereModification.nom, "Mathieu Bérubé");
  assert.match(ramq.derniereModification.resume, /Étape cochée/);
  const html = htmlJournal(mathieu, { icone: () => "", module: "demarches" });
  assert.match(html, /Mathieu Bérubé/);
  assert.match(html, /Étape cochée : Se présenter au point de service/);
  const decoche = basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", ctxUsager);
  assert.match(decoche.entree.objet, /Étape décochée/);
  assert.equal(ramq.etapes[1].fait, false);
  assert.equal(ajouterEtapeDemarche(personnes, "dem-ramq", "Appeler le bureau", ctxUsager).ok, false);
  assert.equal(renommerEtapeDemarche(personnes, "dem-ramq", "et-ramq-1", "Autre nom", ctxUsager).ok, false);
  assert.equal(deplacerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", -1, ctxUsager).ok, false);
  assert.equal(supprimerEtapeDemarche(personnes, "dem-ramq", "et-ramq-4", ctxUsager).ok, false);
  assert.equal(modifierDemarche(personnes, "dem-ramq", { statut: "termine", echeance: "2027-01-31" }, ctxUsager).ok, false);
  assert.equal(ajouterDemarche(personnes, "mathieu", { titre: "Permis" }, ctxUsager).ok, false);
  assert.equal(retirerDemarche(personnes, "dem-ramq", ctxUsager).ok, false);
  assert.equal(ramq.statut, avantStatut);
  assert.equal(ramq.echeance, echeance);
  assert.equal(basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", { usager: { id: "alexis" }, moment }).erreur, "introuvable");
});

test("une démarche en attente ne change pas d’état toute seule quand l’usager coche une étape", () => {
  const { personnes, ramq } = dossier();
  ramq.statut = "en-attente";
  const ok = basculerEtapeDemarche(personnes, "dem-ramq", "et-ramq-2", { usager: { id: "mathieu" }, moment });
  assert.equal(ok.ok, true);
  assert.equal(ramq.etapes[1].fait, true);
  assert.equal(ramq.statut, "en-attente");
});

test("la trace désigne l’organisme en phrase, et le champ date de l’équipe montre la date en français", () => {
  assert.match(app, /function htmlTraceDemarche\([\s\S]*aLOrganisme\(trace\.organisme\)/);
  assert.match(app, /function champEcheance\(/);
  // Champ à la québécoise (AAAA-MM-JJ), la date en lettres dessous, quelle que soit la langue du navigateur.
  assert.match(app, /function champEcheance\([\s\S]*?htmlChampDate\(\{[^}]*lang="fr-CA"/);
  const membre = app.slice(app.indexOf("function vueDemarchesMembre("), app.indexOf("function actionsRendezVousIntervenant("));
  assert.doesNotMatch(membre, /champEcheance|data-demarche-statut|data-demarche-echeance/);
});

test("les cases de l’usager ont la même cible tactile que le reste de l’appli", () => {
  const bloc = css.slice(css.indexOf("/* Démarches : barre d’outils"));
  assert.match(bloc, /\.demarche-etapes label \{[^}]*min-height:\s*2\.75rem/);
});

test("journal : le triangle d’un accès inhabituel dit pourquoi, au survol et dans la carte", async () => {
  const { RAISONS_INHABITUEL } = await import("../js/acces-ui.js");
  const mathieu = personnesInitiales(scenario).find((personne) => personne.id === "mathieu");
  const html = htmlJournal(mathieu, { icone: () => "" });
  const ligne = html.split('<li class="journal-ligne"').find((morceau) => morceau.includes("data-inhabituel"));
  assert.ok(ligne, "la démo a au moins une consultation inhabituelle");
  const codes = /data-inhabituel="([^"]+)"/.exec(ligne)[1].split(",");
  for (const code of codes) {
    const raison = RAISONS_INHABITUEL[code];
    assert.ok(raison, code);
    assert.match(ligne, new RegExp(`title="[^"]*${raison.slice(0, 20)}`), `${code} : au survol`);
  }
  assert.match(ligne, /<p class="journal-raison">Inhabituel : /, "écrit dans la carte");
});
