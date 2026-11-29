import assert from "node:assert/strict";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { formaterArgent, formaterHeure, formaterMoment } from "../js/texte.js";
import {
  ajouterDemande,
  ajouterMessage,
  changerEtatDemande,
  choixEpargne,
  demandesOuvertes,
  ecrirePersonnes,
  lirePersonnes,
  mettreDeCote,
  personnesInitiales,
  peutVoir,
  trouverPersonne,
} from "../js/store.js";

const LOYER = "J’ai de la misère à payer le loyer de décembre. Est-ce qu’on peut en parler\u00a0?";

function memoire() {
  const valeurs = new Map();
  return {
    getItem: (cle) => (valeurs.has(cle) ? valeurs.get(cle) : null),
    setItem: (cle, valeur) => valeurs.set(cle, String(valeur)),
    removeItem: (cle) => valeurs.delete(cle),
  };
}

test("le scénario de Camille est le même objet des deux côtés", () => {
  const personnes = personnesInitiales(scenario);
  const camille = trouverPersonne(personnes, "camille");
  assert.equal(camille.demandes[0].texte, LOYER);
  const ouverte = demandesOuvertes(personnes).find((item) => item.demande.id === "demande-loyer");
  assert.equal(ouverte.personne, camille);
  assert.equal(ouverte.demande, camille.demandes[0]);
  assert.equal(camille.rendezVous[0].heure, "14:30");
  assert.equal(camille.messages.at(-1).de, "intervenant");
});

test("une demande ajoutée par le membre apparaît pour l’intervenante", () => {
  const personnes = personnesInitiales(scenario);
  const resultat = ajouterDemande(personnes, "camille", "  Il me manque du lait.  ", {
    date: "2026-11-29",
    heure: "08:15",
  });
  assert.equal(resultat.ok, true);
  const vues = demandesOuvertes(personnes).map((item) => item.demande.id);
  assert.equal(vues[0], resultat.demande.id);
  assert.equal(trouverPersonne(personnes, "camille").demandes[0].texte, "Il me manque du lait.");
});

test("le changement d’état est visible des deux côtés, sans retour en arrière", () => {
  const personnes = personnesInitiales(scenario);
  assert.equal(changerEtatDemande(personnes, "demande-loyer", "repondue").ok, false);
  const pris = changerEtatDemande(personnes, "demande-loyer", "en-cours");
  assert.equal(pris.ok, true);
  assert.equal(pris.personne.demandes[0].etat, "en-cours");
  assert.equal(demandesOuvertes(personnes).some((item) => item.demande.etat === "en-cours"), true);
  assert.equal(changerEtatDemande(personnes, "demande-loyer", "recue").ok, false);
  assert.equal(changerEtatDemande(personnes, "demande-loyer", "repondue").ok, true);
  assert.equal(demandesOuvertes(personnes).some((item) => item.demande.id === "demande-loyer"), false);
});

test("un message de chaque côté s’ajoute au même fil", () => {
  const personnes = personnesInitiales(scenario);
  const avant = trouverPersonne(personnes, "camille").messages.length;
  assert.equal(ajouterMessage(personnes, "camille", "membre", "   ", { date: "2026-11-29", heure: "09:00" }).ok, false);
  ajouterMessage(personnes, "camille", "membre", "Je serai là.", { date: "2026-11-29", heure: "09:00" });
  ajouterMessage(personnes, "camille", "intervenant", "Parfait.", { date: "2026-11-29", heure: "09:05" });
  const messages = trouverPersonne(personnes, "camille").messages;
  assert.equal(messages.length, avant + 2);
  assert.deepEqual(messages.slice(-2).map((message) => message.de), ["membre", "intervenant"]);
});

test("mettre de côté baisse le solde et alimente l’objectif", () => {
  const personnes = personnesInitiales(scenario);
  const camille = trouverPersonne(personnes, "camille");
  const choix = choixEpargne(camille, camille.objectifs[0]);
  assert.deepEqual(choix.choix, [1000, 500]);
  const resultat = mettreDeCote(personnes, "camille", "manteau", 10, { date: "2026-11-29", heure: "10:00" });
  assert.equal(resultat.ok, true);
  assert.equal(camille.solde, 176.4);
  assert.equal(camille.objectifs[0].misDeCote, 130);
  assert.equal(camille.operations[0].montant, -10);
  assert.equal(mettreDeCote(personnes, "camille", "manteau", 500, { date: "2026-11-29", heure: "10:01" }).ok, false);
});

test("sans consentement, le solde n’est pas montrable", () => {
  const personnes = personnesInitiales(scenario);
  const aicha = trouverPersonne(personnes, "aicha");
  assert.equal(aicha.solde, 512.3);
  assert.equal(peutVoir(aicha, "solde"), false);
  assert.equal(peutVoir(aicha, "operations"), false);
  assert.equal(peutVoir(aicha, "epargne"), false);
  const alexis = trouverPersonne(personnes, "alexis");
  assert.equal(peutVoir(alexis, "solde"), true);
  assert.equal(peutVoir(alexis, "operations"), false);
  assert.equal(peutVoir(alexis, "epargne"), true);
});

test("les montants et les heures suivent la typographie demandée", () => {
  assert.equal(formaterArgent(186.4), "186,40\u00a0$");
  assert.equal(formaterArgent(1500), "1\u00a0500,00\u00a0$");
  assert.equal(formaterArgent(-34.15), "−34,15\u00a0$");
  assert.equal(formaterArgent(10, false), "10\u00a0$");
  assert.equal(formaterHeure("14:30"), "14\u00a0h\u00a030");
  assert.equal(formaterHeure("09:05"), "9\u00a0h\u00a005");
  assert.equal(formaterMoment("2026-12-02", "14:30"), "2026-12-02 à 14\u00a0h\u00a030");
});

test("le navigateur peut reprendre les données, puis revenir au scénario", () => {
  const stockage = memoire();
  const personnes = personnesInitiales(scenario);
  ajouterDemande(personnes, "camille", "Une demande locale.", { date: "2026-11-29", heure: "11:00" });
  ecrirePersonnes(personnes, stockage);
  const relues = lirePersonnes(scenario, stockage);
  assert.equal(relues[0].demandes[0].texte, "Une demande locale.");
  stockage.removeItem("unira-demo-v1");
  const fraiches = lirePersonnes(scenario, stockage);
  assert.equal(fraiches[0].demandes[0].id, "demande-loyer");
});
