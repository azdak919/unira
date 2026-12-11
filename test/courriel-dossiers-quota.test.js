/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Courriel : dossiers créés par la personne, limite d’envois comptée par destinataire,
   antirobot au-delà de 15, plafond ferme à 40, exception pour l’organisme qui accompagne. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  PLAFOND_ENVOIS,
  QUOTA_DESTINATAIRES,
  QUOTA_ENVOIS,
  MAX_DOSSIERS_PERSO,
  ajouterCourriel,
  creerDossierCourriel,
  deplacerCourriel,
  domainesAccompagnement,
  envoisDuJour,
  etatQuotaEnvoi,
  personnesInitiales,
  renommerDossierCourriel,
  supprimerDossierCourriel,
  trouverPersonne,
} from "../js/store.js";
import { filtrerCourriels, placerCorbeille, PREFIXE_DOSSIER_PERSO } from "../js/boite.js";
import { htmlCourriel } from "../js/ecrans.js";
import { solutionCaptcha } from "./aide-captcha.js";
import { onRequest } from "../functions/_middleware.js";

const moment = { date: scenario.aujourdhui, heure: "10:00" };
const exemptes = domainesAccompagnement(scenario);

function envoyer(personnes, destinataire, options = {}) {
  return ajouterCourriel(personnes, "mathieu", { destinataire, objet: "Bonjour", texte: "Un message." }, moment, { domainesExemptes: exemptes, ...options });
}

function adresses(n, depart = 0) {
  return Array.from({ length: n }, (_, i) => `personne${depart + i}@ailleurs.exemple`).join(", ");
}

test("les seuils sont ceux décidés : 15 avant l’antirobot, 40 au plus, 5 par courriel", () => {
  assert.equal(QUOTA_ENVOIS, 15);
  assert.equal(PLAFOND_ENVOIS, 40);
  assert.equal(QUOTA_DESTINATAIRES, 5);
  assert.deepEqual(exemptes, ["maison-des-berges.exemple"]);
});

test("la limite compte les destinataires, pas les courriels", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(envoisDuJour(mathieu, moment.date, exemptes), 0);
  assert.equal(envoyer(personnes, adresses(5)).ok, true);
  assert.equal(envoyer(personnes, adresses(5, 5)).ok, true);
  assert.equal(envoyer(personnes, adresses(5, 10)).ok, true);
  assert.equal(envoisDuJour(mathieu, moment.date, exemptes), 15);
  // Le 16e destinataire demande une vérification, même dans un courriel à une seule adresse.
  const seizieme = envoyer(personnes, "encore@ailleurs.exemple");
  assert.deepEqual(seizieme, { ok: false, erreur: "verification" });
  assert.equal(envoyer(personnes, "encore@ailleurs.exemple", { verifie: true }).ok, true);
  assert.equal(envoisDuJour(mathieu, moment.date, exemptes), 16);
});

test("six destinataires dans un courriel sont refusés, et une adresse invalide aussi", () => {
  const personnes = personnesInitiales(scenario);
  assert.equal(envoyer(personnes, adresses(6)).erreur, "destinataires");
  assert.equal(envoyer(personnes, "pas-une-adresse").erreur, "adresse");
  assert.equal(envoyer(personnes, "a@ailleurs.exemple, ").ok, true);
  const virgules = envoyer(personnes, "b@ailleurs.exemple ,c@ailleurs.exemple");
  assert.equal(virgules.ok, true);
  assert.equal(virgules.courriel.destinataire, "b@ailleurs.exemple, c@ailleurs.exemple");
});

test("au-delà de 40, plus rien ne part avant demain, même vérifié", () => {
  const personnes = personnesInitiales(scenario);
  for (let i = 0; i < 8; i += 1) {
    assert.equal(envoyer(personnes, adresses(5, i * 5), { verifie: true }).ok, true);
  }
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(envoisDuJour(mathieu, moment.date, exemptes), 40);
  assert.equal(envoyer(personnes, "un-de-plus@ailleurs.exemple", { verifie: true }).erreur, "plafond");
  assert.equal(etatQuotaEnvoi(mathieu, "x@ailleurs.exemple", "2026-12-04", exemptes).etape, "libre");
});

test("écrire à l’organisme qui accompagne ne compte jamais, même au plafond", () => {
  const personnes = personnesInitiales(scenario);
  for (let i = 0; i < 8; i += 1) envoyer(personnes, adresses(5, i * 5), { verifie: true });
  const intervenante = envoyer(personnes, "samira.nguyen@maison-des-berges.exemple");
  assert.equal(intervenante.ok, true);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.equal(envoisDuJour(mathieu, moment.date, exemptes), 40);
  // Un courriel mixte compte seulement les adresses extérieures.
  const autres = personnesInitiales(scenario);
  envoyer(autres, "accueil@maison-des-berges.exemple, z@ailleurs.exemple");
  assert.equal(envoisDuJour(trouverPersonne(autres, "mathieu"), moment.date, exemptes), 1);
});

/** Les dossiers de démonstration (Logement, Emploi, Santé) retirés : ces tests partent d’une boîte sans dossier. */
function sansDossiersDemo(personnes) {
  const mathieu = trouverPersonne(personnes, "mathieu");
  mathieu.dossiersCourriel = [];
  mathieu.courriels = mathieu.courriels.filter((courriel) => !courriel.classement);
  return personnes;
}

test("un dossier se crée, se renomme, refuse les doublons et les noms d’Unira", () => {
  const personnes = sansDossiersDemo(personnesInitiales(scenario));
  const logement = creerDossierCourriel(personnes, "mathieu", "  Logement  ");
  assert.equal(logement.ok, true);
  assert.equal(logement.dossier.nom, "Logement");
  assert.equal(creerDossierCourriel(personnes, "mathieu", "logement").erreur, "nom-doublon");
  assert.equal(creerDossierCourriel(personnes, "mathieu", "Corbeille").erreur, "nom-reserve");
  assert.equal(creerDossierCourriel(personnes, "mathieu", "   ").erreur, "nom-vide");
  assert.equal(creerDossierCourriel(personnes, "mathieu", "x".repeat(80)).dossier.nom.length, 40);
  assert.equal(renommerDossierCourriel(personnes, "mathieu", logement.dossier.id, "Mon logement").ok, true);
  assert.equal(trouverPersonne(personnes, "mathieu").dossiersCourriel[0].nom, "Mon logement");
  for (let i = trouverPersonne(personnes, "mathieu").dossiersCourriel.length; i < MAX_DOSSIERS_PERSO; i += 1) {
    assert.equal(creerDossierCourriel(personnes, "mathieu", `Dossier ${i}`).ok, true);
  }
  assert.equal(creerDossierCourriel(personnes, "mathieu", "Un de trop").erreur, "trop-dossiers");
});

test("un courriel classé quitte la réception, reste dans son dossier et revient si on supprime le dossier", () => {
  const personnes = sansDossiersDemo(personnesInitiales(scenario));
  const mathieu = trouverPersonne(personnes, "mathieu");
  const { dossier } = creerDossierCourriel(personnes, "mathieu", "Logement");
  const cle = `${PREFIXE_DOSSIER_PERSO}${dossier.id}`;
  const avant = filtrerCourriels(mathieu.courriels, "reception", "").length;
  assert.equal(deplacerCourriel(personnes, "mathieu", "courriel-logement", dossier.id).ok, true);
  assert.equal(filtrerCourriels(mathieu.courriels, "reception", "").length, avant - 1);
  assert.deepEqual(filtrerCourriels(mathieu.courriels, cle, "").map((item) => item.id), ["courriel-logement"]);
  assert.equal(filtrerCourriels(mathieu.courriels, cle, "logement").length, 1);
  assert.equal(filtrerCourriels(mathieu.courriels, cle, "introuvable").length, 0);
  // Corbeille puis restauration : le courriel retrouve son dossier.
  placerCorbeille(personnes, "mathieu", "courriel-logement", true);
  assert.equal(filtrerCourriels(mathieu.courriels, cle, "").length, 0);
  placerCorbeille(personnes, "mathieu", "courriel-logement", false);
  assert.equal(filtrerCourriels(mathieu.courriels, cle, "").length, 1);
  // Un envoyé classé quitte Envoyés, et le compteur d’envois ne change pas.
  const envoyes = filtrerCourriels(mathieu.courriels, "envoyes", "").length;
  assert.equal(deplacerCourriel(personnes, "mathieu", "courriel-rdv-reponse", dossier.id).ok, true);
  assert.equal(filtrerCourriels(mathieu.courriels, "envoyes", "").length, envoyes - 1);
  assert.equal(deplacerCourriel(personnes, "mathieu", "courriel-logement", "dossier-inexistant").erreur, "dossier");
  const suppression = supprimerDossierCourriel(personnes, "mathieu", dossier.id);
  assert.deepEqual(suppression, { ok: true, rendus: 2 });
  assert.equal(filtrerCourriels(mathieu.courriels, "reception", "").length, avant);
  assert.equal(filtrerCourriels(mathieu.courriels, "envoyes", "").length, envoyes);
});

test("l’écran montre les dossiers, l’ajout, « Déplacer vers » et le texte du seuil", () => {
  const personnes = sansDossiersDemo(personnesInitiales(scenario));
  const mathieu = trouverPersonne(personnes, "mathieu");
  const sansDossier = htmlCourriel(mathieu, { dossier: "reception", id: "courriel-logement", quota: 0, plafond: 15, plafondFerme: 40 });
  assert.match(sansDossier, /data-nouveau-dossier/);
  assert.doesNotMatch(sansDossier, /Déplacer vers/);
  assert.match(sansDossier, /Envois aujourd’hui : 0 sur 15/);
  const { dossier } = creerDossierCourriel(personnes, "mathieu", "Logement <b>");
  const html = htmlCourriel(mathieu, { dossier: `${PREFIXE_DOSSIER_PERSO}${dossier.id}`, id: "courriel-logement", quota: 17, plafond: 15, plafondFerme: 40 });
  assert.match(html, /Logement &lt;b&gt;/);
  assert.doesNotMatch(html, /Logement <b>/);
  assert.match(html, /<label for="deplacer-cible">Déplacer vers<\/label><select id="deplacer-cible" name="cible"[^>]*>/);
  assert.match(html, /<button class="btn" type="submit">Déplacer<\/button>/);
  assert.match(html, /data-renommer-dossier=/);
  assert.match(html, /Au-delà de 15, chaque envoi est confirmé/);
  assert.match(html, /Ce dossier est vide|courriel-ligne/);
  const confirmer = htmlCourriel(mathieu, { dossier: `${PREFIXE_DOSSIER_PERSO}${dossier.id}`, quota: 40, plafond: 15, plafondFerme: 40, gestion: { type: "supprimer", id: dossier.id } });
  assert.match(confirmer, /Aucun courriel n’est effacé/);
  assert.match(confirmer, /Limite du jour atteinte/);
});

test("l’envoi au-delà du seuil passe par l’antirobot serveur, sans boîte de dialogue", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /demanderVerificationEnvoi\(form\)/);
  assert.match(app, /fetch\("\/courriel\/verification"/);
  assert.match(app, /verifie: form\.dataset\.verifie === "1"/);
  assert.doesNotMatch(app, /window\.confirm|\bconfirm\(/);
});

const ENV = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration", SESSION_SECRET: "secret-de-session-pour-les-tests" };
const ORIGINE = "https://unira.exemple";

async function requete(chemin, { method = "GET", cookie = "", json, champs } = {}) {
  const headers = new Headers({ Origin: ORIGINE });
  if (cookie) headers.set("Cookie", cookie);
  let body;
  if (json) {
    body = JSON.stringify(json);
    headers.set("Content-Type", "application/json");
  }
  if (champs) {
    body = new URLSearchParams(champs);
    headers.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers, body });
  return onRequest({ request, env: ENV, next: async () => new Response("ok") });
}

test("/courriel/verification exige une session et une solution neuve", async () => {
  const sansSession = await requete("/courriel/verification", { method: "POST", json: { altcha: "x" } });
  assert.equal(sansSession.status, 401);
  const entree = await requete("/connexion", {
    method: "POST",
    champs: { identifiant: ENV.DEMO_USER, mot_de_passe: ENV.DEMO_PASS, espace: "membre", altcha: await solutionCaptcha(ENV) },
  });
  assert.equal(entree.status, 303);
  const cookie = (entree.headers.get("set-cookie") || "").split(";")[0];
  const vide = await requete("/courriel/verification", { method: "POST", cookie, json: { altcha: "" } });
  assert.equal(vide.status, 400);
  const altcha = await solutionCaptcha(ENV);
  const ok = await requete("/courriel/verification", { method: "POST", cookie, json: { altcha } });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });
  const rejeu = await requete("/courriel/verification", { method: "POST", cookie, json: { altcha } });
  assert.equal(rejeu.status, 400);
  const get = await requete("/courriel/verification", { cookie });
  assert.equal(get.status, 405);
});

test("sur un grand écran, les dossiers forment une colonne à gauche et la page ne défile pas", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const bloc = css.slice(css.indexOf("@media (min-width: 75rem) {\n  .courriel-app {"));
  assert.ok(bloc.length > 0);
  assert.match(bloc, /grid-template-columns: 13\.5rem minmax\(0, 1fr\);/);
  assert.match(bloc, /\.courriel-app \.courriel-barre \.courriel-filtres \{\s*display: flex;\s*flex-direction: column;/);
  assert.match(bloc, /overflow: auto;/);
});

test("la démo a des dossiers de courriel, chacun avec des courriels dedans", () => {
  const personnes = personnesInitiales(scenario);
  const mathieu = trouverPersonne(personnes, "mathieu");
  assert.deepEqual(mathieu.dossiersCourriel.map((dossier) => dossier.nom), ["Logement", "Emploi", "Santé"]);
  for (const dossier of mathieu.dossiersCourriel) {
    const dedans = filtrerCourriels(mathieu.courriels, `${PREFIXE_DOSSIER_PERSO}${dossier.id}`, "");
    assert.ok(dedans.length >= 1, dossier.nom);
    assert.ok(dedans.every((courriel) => courriel.lu), `${dossier.nom} : déjà lus, les compteurs de non-lus ne changent pas`);
  }
});
