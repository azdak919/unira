import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  DESTINATAIRE_UNIRA,
  billetPourOrganisme,
  destinataireParDefaut,
  destinatairesBillet,
  ouvrirBillet,
  personnesInitiales,
  trouverPersonne,
} from "../js/store.js";

const moment = { date: "2026-12-04", heure: "10:15" };
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("aucune personne réelle nommée comme personne de confiance", () => {
  const donnees = readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8");
  assert.doesNotMatch(donnees, /Louise Bérubé/);
  assert.match(donnees, /ta personne de confiance/);
});

test("une demande de support est attitrée à l’intervenant et à son organisme", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  const liste = destinatairesBillet(mathieu);
  assert.ok(liste.some((item) => item.organisme === "Maison des Berges" && item.contact === "Samira Nguyen"));
  assert.equal(liste.at(-1).id, "unira");
  assert.equal(destinataireParDefaut(mathieu, "demarche").type, "organisme");
  assert.equal(destinataireParDefaut(mathieu, "aide"), DESTINATAIRE_UNIRA);

  const demarche = ouvrirBillet(personnes, "mathieu", { sujet: "demarche", texte: "Où en est ma demande de logement ?", destinataire: "org:Maison des Berges" }, moment);
  assert.equal(demarche.ok, true);
  assert.equal(demarche.billet.destinataire.organisme, "Maison des Berges");
  assert.equal(demarche.billet.destinataire.contact, "Samira Nguyen");
  assert.equal(billetPourOrganisme(demarche.billet, "Maison des Berges"), true);
  assert.equal(billetPourOrganisme(demarche.billet, "CLSC de la Haute-Ville"), false);

  const technique = ouvrirBillet(personnes, "mathieu", { sujet: "aide", texte: "L’écran reste blanc.", destinataire: "unira" }, moment);
  assert.equal(technique.billet.destinataire.type, "unira");
  assert.equal(billetPourOrganisme(technique.billet, "Maison des Berges"), false);
});

test("si l’intervenant part, l’équipe de l’organisme garde la demande", () => {
  const personnes = personnesInitiales(scenario);
  const ouvert = ouvrirBillet(personnes, "mathieu", { sujet: "demarche", texte: "Question", destinataire: "org:Maison des Berges" }, moment);
  assert.equal(billetPourOrganisme(ouvert.billet, "Maison des Berges"), true);
  assert.match(app, /toute l’équipe de/);
});

test("l’accueil usager n’a plus de cartes (le menu porte les compteurs), une seule bannière à décider et le rendez-vous une seule fois", () => {
  const debut = app.indexOf("function vueAccueil");
  const accueil = app.slice(debut, app.indexOf("function vueCourrielMembre"));
  assert.equal((accueil.match(/class="carte-action"/g) || []).length, 0);
  // « Courrier et documents » porte son compteur : enveloppes à retirer et pièces à renouveler.
  assert.match(app, /vue === "papiers" && route\.role === "membre" \? aVoirPapiers\(membreDemo\(\)\)/);
  assert.match(app, /function aVoirPapiers\(personne\)[\s\S]*enveloppesARetirer\(personne\)[\s\S]*à renouveler/);
  // Le calendrier montre déjà le prochain rendez-vous : pas de carte en double.
  assert.doesNotMatch(accueil, /Mon prochain rendez-vous/);
  assert.doesNotMatch(accueil, /apercuDemandesQuebec|Partage à confirmer|Donner un accès complet/);
  assert.doesNotMatch(app, /Rien ne change sans votre accord/);
});

test("côté usager, on pose une question en trois étapes, sans parler de billet", () => {
  const debut = app.indexOf("function formulaireBillet");
  const formulaire = app.slice(debut, app.indexOf("const personne = `", debut));
  assert.match(formulaire, /class="etapes-question"/);
  assert.match(formulaire, /C’est à propos de quoi \?/);
  assert.match(formulaire, /type: "radio"/);
  assert.match(formulaire, /Envoyer ma question/);
  assert.match(formulaire, /href="#\/membre\/support">Annuler/);
  assert.match(formulaire, /choixDestinataire/);
  assert.match(app, /<legend>Qui doit répondre \?<\/legend>/);
  assert.match(app, /class="btn primary btn-question" href="#\/membre\/support\/nouvelle">Poser une question</);
  assert.doesNotMatch(app, /Une démarche, le courrier, un accès ou l’appareil/);
  assert.doesNotMatch(app, /id="nouvelle-demande"/);
  assert.doesNotMatch(formulaire, /billet</i);
});

test("Courrier et documents : le total du menu se répartit sur les onglets Courrier et Coffre-fort", () => {
  const debut = app.indexOf("function vuePapiers(");
  const vue = app.slice(debut, app.indexOf("\n}\n", debut));
  assert.match(vue, /ongletSegment\("courrier"[^\n]*compteur: aVoirPapiers\(membreDemo\(\)\)\.enveloppes, compteurLibelle: "à retirer"/);
  assert.match(vue, /ongletSegment\("documents"[^\n]*compteur: aVoirPapiers\(membreDemo\(\)\)\.pieces, compteurLibelle: "à renouveler"/);
  assert.match(app, /return \{ total: enveloppes \+ pieces, enveloppes, pieces,/);
});

test("Support : le compteur du menu compte exactement ce que la liste montre (pas le billet « Pour moi » d’un intervenant)", () => {
  const debut = app.indexOf("function nombreBilletsOuverts(");
  const corps = app.slice(debut, app.indexOf("\n}\n", debut));
  assert.match(corps, /sourceBillets\(role\)\.filter\(\(\{ billet \}\) => billet\.statut !== "regle"\)\.length/);
  assert.match(app, /if \(role === "membre" && billet\.pour === "moi"\) continue;/);
});
