/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Brouillons de courriel : interface unique (enregistrer, lire, supprimer, lister), journal local,
   « dernière écriture gagne », envoi groupé, copie locale effacée à la déconnexion. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  CADENCE_SYNCHRO_MS,
  CLE_BROUILLONS_COURRIEL,
  DELAI_ENREGISTREMENT_MS,
  creerBrouillonsStore,
  fusionner,
} from "../js/brouillons-store.js";
import { effacerDonneesPoste, effacerEtatLocal } from "../js/sortie-rapide.js";
import { personnesInitiales } from "../js/store.js";

const MOMENT = { date: "2026-12-05", heure: "05:10" };
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

function memoire() {
  const d = new Map();
  return { d, getItem: (k) => (d.has(k) ? d.get(k) : null), setItem: (k, v) => d.set(k, String(v)), removeItem: (k) => d.delete(k) };
}

function creer({ horloge } = {}) {
  const personnes = personnesInitiales(scenario);
  const stockage = memoire();
  let ecritures = 0;
  const store = creerBrouillonsStore({ personnes: () => personnes, personneId: scenario.membreDemo, sauvegarder: () => { ecritures += 1; }, stockage, horloge });
  return { store, personnes, stockage, ecritures: () => ecritures };
}

test("la cadence : environ une seconde de pause, envoi groupé toutes les 10 à 15 secondes", () => {
  assert.equal(DELAI_ENREGISTREMENT_MS, 1000);
  assert.ok(CADENCE_SYNCHRO_MS >= 10000 && CADENCE_SYNCHRO_MS <= 15000);
});

test("enregistrer, lire, lister et supprimer passent par la même interface, avec un identifiant stable", () => {
  let t = 1000;
  const { store, ecritures } = creer({ horloge: () => (t += 1) });
  const un = store.enregistrer({ objet: "Lettre", texte: "Bonjour" }, MOMENT);
  assert.equal(un.change, true);
  const id = un.brouillon.id;
  const premiere = un.brouillon.modifieLe;
  assert.equal(store.lire(id).objet, "Lettre");
  const deux = store.enregistrer({ id, objet: "Lettre", texte: "Bonjour Samira" }, MOMENT);
  assert.equal(deux.brouillon.id, id, "même brouillon, sans doublon");
  assert.equal(store.lister().length, 1);
  assert.ok(deux.brouillon.modifieLe > premiere, "l’horodatage avance à chaque écriture");
  const pareil = store.enregistrer({ id, objet: "Lettre", texte: "Bonjour Samira" }, MOMENT);
  assert.equal(pareil.change, false);
  assert.ok(ecritures() >= 2);
  assert.equal(store.supprimer(id).ok, true);
  assert.equal(store.lire(id), null);
  const vide = store.enregistrer({ objet: " ", texte: "", destinataire: "" }, MOMENT);
  assert.equal(vide.vide, true);
  assert.equal(store.lister().length, 0, "un brouillon vide ne crée rien");
});

test("restaurer remet un brouillon supprimé (Annuler)", () => {
  const { store } = creer();
  const { brouillon } = store.enregistrer({ objet: "Lettre", texte: "Bonjour" }, MOMENT);
  const copie = { ...brouillon };
  store.supprimer(brouillon.id);
  assert.equal(store.lister().length, 0);
  store.restaurer(copie);
  assert.equal(store.lire(copie.id).texte, "Bonjour");
  store.restaurer(copie);
  assert.equal(store.lister().length, 1, "pas de doublon si on restaure deux fois");
});

test("dernière écriture gagne : la version la plus récente l’emporte, à égalité le local", () => {
  const locaux = [{ id: "b1", texte: "local", modifieLe: 20 }, { id: "b2", texte: "local", modifieLe: 5 }];
  const distants = [{ id: "b1", texte: "distant", modifieLe: 10 }, { id: "b2", texte: "distant", modifieLe: 9 }, { id: "b3", texte: "distant", modifieLe: 1 }];
  const fusion = fusionner(locaux, distants);
  assert.equal(fusion.find((b) => b.id === "b1").texte, "local");
  assert.equal(fusion.find((b) => b.id === "b2").texte, "distant");
  assert.ok(fusion.some((b) => b.id === "b3"));
  assert.equal(fusionner([{ id: "x", texte: "local", modifieLe: 7 }], [{ id: "x", texte: "distant", modifieLe: 7 }])[0].texte, "local");
});

test("envoi groupé : les écritures en attente partent en un lot, le journal se vide ; sans serveur rien ne part", async () => {
  const { store } = creer();
  const a = store.enregistrer({ objet: "A", texte: "un" }, MOMENT).brouillon;
  const b = store.enregistrer({ objet: "B", texte: "deux" }, MOMENT).brouillon;
  store.supprimer(b.id);
  assert.equal(store.enAttente().length, 2);
  assert.deepEqual(await store.synchroniser(null), { ok: true, envoyes: 0 });
  assert.equal(store.enAttente().length, 2, "sans serveur, le journal reste");
  let lot = null;
  const resultat = await store.synchroniser(async (envoi) => { lot = envoi; });
  assert.equal(resultat.envoyes, 2);
  assert.deepEqual(lot.brouillons.map((x) => x.id), [a.id]);
  assert.deepEqual(lot.supprimes.map((x) => x.id), [b.id]);
  assert.equal(store.enAttente().length, 0);
  const echec = creer();
  echec.store.enregistrer({ objet: "C", texte: "trois" }, MOMENT);
  assert.equal((await echec.store.synchroniser(async () => { throw new Error("réseau"); })).ok, false);
  assert.equal(echec.store.enAttente().length, 1, "en cas d’échec, l’écriture reste en attente");
});

test("la copie locale est effacée à la déconnexion (téléphone partagé)", () => {
  const { store, stockage } = creer();
  store.enregistrer({ objet: "Privé", texte: "Contenu" }, MOMENT);
  assert.ok(stockage.getItem(CLE_BROUILLONS_COURRIEL), "le journal local contient le brouillon");
  assert.match(stockage.getItem(CLE_BROUILLONS_COURRIEL), /Contenu/);
  store.effacerLocal();
  assert.equal(stockage.getItem(CLE_BROUILLONS_COURRIEL), null);
  assert.deepEqual(store.enAttente(), []);
  // Fin de session et sortie rapide effacent aussi cette clé, dans les deux stockages.
  const local = memoire();
  const session = memoire();
  for (const s of [local, session]) s.setItem(CLE_BROUILLONS_COURRIEL, "x");
  effacerDonneesPoste(local, session);
  assert.equal(local.getItem(CLE_BROUILLONS_COURRIEL), null);
  assert.equal(session.getItem(CLE_BROUILLONS_COURRIEL), null);
  const local2 = memoire();
  const session2 = memoire();
  local2.setItem(CLE_BROUILLONS_COURRIEL, "x");
  effacerEtatLocal(session2, local2);
  assert.equal(local2.getItem(CLE_BROUILLONS_COURRIEL), null);
});

test("branchements : la déconnexion envoie puis efface la copie locale ; pagehide et visibilitychange enregistrent", () => {
  assert.match(app, /async function effacerBrouillonsLocaux\(\) \{\s*try \{ await synchroniserBrouillons\(\); \} catch[^\n]*\n\s*if \(scenario\) brouillonsStore\(\)\.effacerLocal\(\);/);
  assert.match(app, /async function deconnecter\(\) \{\s*enregistrerBrouillonCourant\(\);\s*oublierSurCePoste\(\);\s*await effacerBrouillonsLocaux\(\);/);
  assert.match(app, /addEventListener\("visibilitychange"[\s\S]*?enregistrerBrouillonCourant\(\);\s*synchroniserBrouillons\(\);/);
  assert.match(app, /window\.setInterval\(synchroniserBrouillons, CADENCE_SYNCHRO_MS\)/);
  assert.doesNotMatch(app, /enregistrerBrouillon\(personnes|supprimerBrouillon\(personnes/, "plus d’accès direct au stockage : tout passe par brouillonsStore()");
});
