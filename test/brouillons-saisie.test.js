/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Brouillons de notes, de textos et de messages au Support. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  CLE_BROUILLONS_SAISIE,
  aDuTexte,
  brouillonDe,
  cleDeFormulaire,
  effacerBrouillonSaisie,
  effacerTousBrouillonsSaisie,
  garderBrouillon,
} from "../js/brouillons-saisie.js";
import { effacerEtatLocal } from "../js/sortie-rapide.js";

function memoire() {
  const donnees = new Map();
  return {
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => donnees.set(cle, String(valeur)),
    removeItem: (cle) => donnees.delete(cle),
    donnees,
  };
}

function faux(action, valeurs) {
  const elements = { namedItem: (nom) => (nom in valeurs ? { value: valeurs[nom] } : null) };
  return { dataset: { action }, elements };
}

test("une clé par formulaire : espace, genre et cible", () => {
  assert.equal(cleDeFormulaire(faux("note", { id: "n1" }), "membre"), "membre:note:n1");
  assert.equal(cleDeFormulaire(faux("note", { id: "" }), "membre"), "membre:note:nouvelle:moi");
  assert.equal(cleDeFormulaire(faux("note", { id: "", personne: "p2" }), "intervenant"), "intervenant:note:nouvelle:p2");
  assert.equal(cleDeFormulaire(faux("texto", { conversation: "c1" }), "membre"), "membre:texto:c1");
  assert.equal(cleDeFormulaire(faux("texto-nouveau", {}), "membre"), "membre:texto:nouveau");
  assert.equal(cleDeFormulaire(faux("billet", {}), "membre"), "membre:billet:nouveau");
  assert.equal(cleDeFormulaire(faux("reponse-billet", { billet: "b1" }), "intervenant"), "intervenant:billet:b1");
  assert.equal(cleDeFormulaire(faux("courriel", {}), "membre"), "");
});

test("garder, reprendre, effacer ; un brouillon sans texte n’est pas gardé", () => {
  const stock = memoire();
  assert.equal(aDuTexte("texto-nouveau", { destinataire: "Samira", texte: "  " }), false);
  assert.equal(garderBrouillon(stock, "membre:texto:c1", "texto", { texte: "" }, "10:00").change, false);
  const premier = garderBrouillon(stock, "membre:texto:c1", "texto", { texte: "Bonjour" }, "10:00");
  assert.equal(premier.change, true);
  assert.equal(garderBrouillon(stock, "membre:texto:c1", "texto", { texte: "Bonjour" }, "10:01").change, false);
  assert.deepEqual(brouillonDe(stock, "membre:texto:c1"), { champs: { texte: "Bonjour" }, heure: "10:00" });
  assert.equal(garderBrouillon(stock, "membre:texto:c1", "texto", { texte: "" }, "10:02").brouillon, null);
  assert.equal(brouillonDe(stock, "membre:texto:c1"), null);
  assert.equal(stock.getItem(CLE_BROUILLONS_SAISIE), null);
  garderBrouillon(stock, "membre:note:n1", "note", { titre: "Logement", texte: "" }, "11:00");
  effacerBrouillonSaisie(stock, "membre:note:n1");
  assert.equal(brouillonDe(stock, "membre:note:n1"), null);
  garderBrouillon(stock, "membre:billet:nouveau", "billet", { texte: "Aide" }, "11:00");
  effacerTousBrouillonsSaisie(stock);
  assert.equal(stock.getItem(CLE_BROUILLONS_SAISIE), null);
});

test("Quitter rapidement efface aussi ces brouillons ; Revenir au début aussi", () => {
  const session = memoire();
  const local = memoire();
  garderBrouillon(local, "membre:texto:c1", "texto", { texte: "secret" }, "10:00");
  effacerEtatLocal(session, local);
  assert.equal(local.getItem(CLE_BROUILLONS_SAISIE), null);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /effacerPersonnes\(stockage\);\s*effacerTousBrouillonsSaisie\(stockage\);/);
  // Gardé avant chaque rendu et à la déconnexion (enregistrerBrouillonCourant l’appelle).
  assert.match(app, /function enregistrerBrouillonCourant\(\) \{\s*window\.clearTimeout\(minuterieBrouillon\);\s*garderSaisies\(\);/);
  assert.match(app, /innerHTML = figerDates\(corpsDe\(route\)\);\s*appliquerAuxChamps\(document\.getElementById\("admin-main"\)\);\s*reprendreSaisies\(\);/);
});
