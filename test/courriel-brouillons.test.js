/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courriel : brouillons gardés (même à la déconnexion), corbeille, non lu, transfert,
   interface fixe dans l’écran, menu à trois services de base. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { personnesInitiales, trouverPersonne } from "../js/store.js";
import {
  brouillonVide,
  compterCanauxNonLus,
  courrielNonLu,
  enregistrerBrouillon,
  filtrerCourriels,
  marquerCourrielNonLu,
  placerCorbeille,
  supprimerBrouillon,
} from "../js/boite.js";
import { htmlCourriel, valeursComposition } from "../js/ecrans.js";
import { navigationVisible, reglagesDemoParDefaut } from "../js/reglages-demo.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const minuteur = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");
const MOMENT = { date: "2026-12-04", heure: "12:15" };

function mathieu() {
  const personnes = personnesInitiales(scenario);
  return { personnes, personne: trouverPersonne(personnes, scenario.membreDemo) };
}

test("un brouillon se crée, se met à jour, se vide et ne touche pas aux compteurs", () => {
  const { personnes, personne } = mathieu();
  const avant = personne.courriels.length;
  assert.equal(brouillonVide({ destinataire: " ", objet: "", texte: "" }), true);
  const cree = enregistrerBrouillon(personnes, personne.id, { objet: "Lettre", texte: "Bonjour" }, MOMENT);
  assert.equal(cree.ok, true);
  assert.equal(cree.change, true);
  assert.equal(personne.brouillons.length, 1);
  const pareil = enregistrerBrouillon(personnes, personne.id, { id: cree.brouillon.id, objet: "Lettre", texte: "Bonjour" }, MOMENT);
  assert.equal(pareil.change, false);
  const maj = enregistrerBrouillon(personnes, personne.id, { id: cree.brouillon.id, objet: "Lettre", texte: "Bonjour Samira" }, { ...MOMENT, heure: "12:16" });
  assert.equal(maj.brouillon.texte, "Bonjour Samira");
  assert.equal(maj.brouillon.heure, "12:16");
  assert.equal(personne.brouillons.length, 1);
  assert.equal(personne.courriels.length, avant);
  const vide = enregistrerBrouillon(personnes, personne.id, { id: cree.brouillon.id, objet: "", texte: "" }, MOMENT);
  assert.equal(vide.vide, true);
  assert.equal(personne.brouillons.length, 0);
  const autre = enregistrerBrouillon(personnes, personne.id, { texte: "x" }, MOMENT);
  assert.equal(supprimerBrouillon(personnes, personne.id, autre.brouillon.id).ok, true);
  assert.equal(personne.brouillons.length, 0);
});

test("la corbeille retire un courriel de la boîte et des non lus, puis le restaure", () => {
  const { personnes, personne } = mathieu();
  const cible = personne.courriels.find(courrielNonLu);
  const nonLusAvant = compterCanauxNonLus(personne).courriel;
  placerCorbeille(personnes, personne.id, cible.id, true);
  assert.equal(filtrerCourriels(personne.courriels, "reception", "").some((c) => c.id === cible.id), false);
  assert.deepEqual(filtrerCourriels(personne.courriels, "corbeille", "").map((c) => c.id), [cible.id]);
  assert.equal(compterCanauxNonLus(personne).courriel, nonLusAvant - 1);
  placerCorbeille(personnes, personne.id, cible.id, false);
  assert.equal(filtrerCourriels(personne.courriels, "corbeille", "").length, 0);
  assert.equal(cible.corbeille, undefined);
});

test("marquer non lu fonctionne pour un reçu, pas pour un envoyé", () => {
  const { personnes, personne } = mathieu();
  const recu = personne.courriels.find((c) => c.dossier !== "envoyes" && c.lu === true);
  assert.equal(marquerCourrielNonLu(personnes, personne.id, recu.id).ok, true);
  assert.equal(courrielNonLu(recu), true);
  const envoye = personne.courriels.find((c) => c.dossier === "envoyes");
  assert.equal(marquerCourrielNonLu(personnes, personne.id, envoye.id).ok, false);
});

test("transférer, répondre et reprendre un brouillon remplissent le formulaire", () => {
  const { personnes, personne } = mathieu();
  const source = personne.courriels.find((c) => c.dossier !== "envoyes");
  const tr = valeursComposition(personne, { mode: "transfert", id: source.id }, source);
  assert.equal(tr.destinataire, "");
  assert.match(tr.objet, /^Tr : /);
  assert.match(tr.texte, /---------- Message transféré ----------/);
  assert.ok(tr.texte.includes(source.texte.slice(0, 20)));
  const re = valeursComposition(personne, { mode: "reponse", id: source.id }, source);
  assert.equal(re.destinataire, source.expediteur);
  assert.equal(re.enReponseA, source.id);
  const b = enregistrerBrouillon(personnes, personne.id, { destinataire: "a@b.qc", objet: "Suite", texte: "Brouillon", mode: "reponse", source: source.id, enReponseA: source.id }, MOMENT);
  const repris = valeursComposition(personne, { mode: "brouillon", brouillonId: b.brouillon.id }, null);
  assert.equal(repris.texte, "Brouillon");
  assert.equal(repris.mode, "reponse");
  assert.equal(repris.enregistre, "12 h 15");
  const ecran = htmlCourriel(personne, { dossier: "brouillons", composition: { mode: "brouillon", brouillonId: b.brouillon.id }, quota: 0, plafond: 15 });
  assert.match(ecran, /data-ouvrir-brouillon="/);
  // Un saut de ligne de tête : le HTML le retire, le corps garde ainsi ses lignes vides du début.
  assert.match(ecran, /<textarea id="texte-courriel"[^>]*>\nBrouillon<\/textarea>/);
  assert.match(ecran, /data-supprimer-brouillon="/);
  assert.match(ecran, /name="brouillon" value="/);
});

test("la lecture offre Répondre, Transférer, Marquer non lu et Supprimer ; la corbeille, Restaurer", () => {
  const { personnes, personne } = mathieu();
  const recu = personne.courriels.find((c) => c.dossier !== "envoyes");
  const lecture = htmlCourriel(personne, { dossier: "reception", id: recu.id, quota: 0, plafond: 15 });
  for (const action of ["data-repondre-courriel", "data-transferer-courriel", "data-non-lu-courriel", "data-supprimer-courriel"]) {
    assert.match(lecture, new RegExp(action));
  }
  for (const dossier of ["reception", "nonlus", "brouillons", "envoyes", "corbeille"]) {
    assert.match(lecture, new RegExp(`data-dossier-courriel="${dossier}"`));
  }
  placerCorbeille(personnes, personne.id, recu.id, true);
  const jete = htmlCourriel(personne, { dossier: "corbeille", id: recu.id, quota: 0, plafond: 15 });
  assert.match(jete, /data-restaurer-courriel=/);
  assert.doesNotMatch(jete, /data-supprimer-courriel=/);
});

test("le brouillon est enregistré à la saisie, avant chaque rendu et avant toute déconnexion", () => {
  assert.match(app, /function afficher\(options = \{\}\) \{\s*if \(sortieEnCours\) return;[\s\S]{0,120}enregistrerBrouillonCourant\(\);/);
  assert.match(app, /async function deconnecter\(\) \{\s*enregistrerBrouillonCourant\(\);/);
  assert.match(app, /demarrerMinuteur\(\{ toast, avantDeconnexion: enregistrerBrouillonCourant, apresFermeture: oublierSurCePoste, raisonPause: raisonPauseSession \}\)/);
  assert.match(app, /addEventListener\("pagehide", \(\) => \{ enregistrerBrouillonCourant\(\); synchroniserBrouillons\(\); \}\)/);
  assert.match(app, /closest\?\.\("#courriel-composer"\) \|\| \(formSaisie && CHAMPS_SAISIE\[formSaisie\.dataset\.action\]\)\) brouillonDiffere\(\)/);
  assert.match(app, /form\.dataset\.envoye = "1";/);
  // Le minuteur garde à toute fermeture (expiration, plafond, « Se déconnecter ») et quand l’écran des 15 secondes s’ouvre.
  assert.equal((minuteur.match(/garder\(\);/g) || []).length, 2);
  assert.match(minuteur, /const fermer = \(vers, titre, texte\) => \{\s*if \(fini\) return;\s*garder\(\);/);
});

test("le texte d’une zone de saisie n’est jamais transformé en balises de date", () => {
  assert.match(app, /split\(\/\(<textarea\\b\[\\s\\S\]\*\?<\\\/textarea>\)\/\)/);
});

test("Courriel, Messagerie texte et Téléphone sont des entrées directes du menu", () => {
  const registre = readFileSync(new URL("../js/modules-app.js", import.meta.url), "utf8");
  assert.match(app, /import \{ NAV \} from "\.\/modules-app\.js"/);
  assert.match(registre, /chemin: "messages\/courriel"/);
  assert.match(registre, /chemin: "messages\/textos"/);
  assert.match(registre, /chemin: "messages\/telephone"/);
  assert.doesNotMatch(app, /\["messages", "Messages", "messages"\]/);
  const nav = [["accueil"], ["courriel"], ["textos"], ["telephone"], ["papiers"]];
  assert.deepEqual(navigationVisible(nav, { ...reglagesDemoParDefaut(), messagerie: false }).map(([v]) => v), ["accueil", "papiers"]);
});

test("le courriel tient dans l’écran ; le contenu grandit avec un grand écran, sans s’étirer sans fin", () => {
  assert.match(css, /body\[data-ecran="messages"\] \.admin-cadre \{ overflow: hidden; \}/);
  assert.match(css, /body\[data-ecran="messages"\] :is\(\.courriel-liste, \.courriel-lecture\) \{[^}]*overflow: auto;/);
  assert.match(css, /#admin-main \{ width: min\(clamp\(72rem, 72rem \+ \(100vw - 90rem\) \* 0\.85, 112rem\), 100%\); max-width: 100%; justify-self: start;/);
  assert.match(css, /\.courriel-app \{ align-items: stretch; \}/);
  assert.doesNotMatch(css, /body\[data-ecran="messages"\] #admin-main \{\s*width: 100%;/);
});

test("le bouton Signaler un problème est une icône au trait, pas un émoji", () => {
  assert.doesNotMatch(html, /🐛/);
  assert.match(html, /<svg class="icone-bogue"/);
});
