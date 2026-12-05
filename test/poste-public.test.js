/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Ordinateur public : rien de personnel ne reste après la session dans un navigateur. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CLE_BROUILLONS_COURRIEL } from "../js/brouillons-store.js";
import { CLE_BROUILLONS_SAISIE } from "../js/brouillons-saisie.js";
import { CLES_PERSONNELLES, effacerDonneesPoste } from "../js/sortie-rapide.js";
import { stockageDonnees } from "../js/stockage-poste.js";
import { CLE_STOCKAGE } from "../js/store.js";
import { CLE_AUDIO } from "../js/test-audio.js";

function memoire() {
  const d = new Map();
  return { getItem: (k) => (d.has(k) ? d.get(k) : null), setItem: (k, v) => d.set(k, String(v)), removeItem: (k) => d.delete(k), d };
}

test("navigateur : sessionStorage (part avec l’onglet) ; application : localStorage", () => {
  const local = memoire();
  const session = memoire();
  assert.equal(stockageDonnees({ appli: false, local, session }), session);
  assert.equal(stockageDonnees({ appli: true, local, session }), local);
});

test("fin de session : données de la démo, brouillons et choix audio partent des deux stockages", () => {
  assert.deepEqual(CLES_PERSONNELLES, [CLE_STOCKAGE, CLE_BROUILLONS_SAISIE, CLE_BROUILLONS_COURRIEL, CLE_AUDIO]);
  const local = memoire();
  const session = memoire();
  for (const cle of CLES_PERSONNELLES) { local.setItem(cle, "x"); session.setItem(cle, "x"); }
  local.setItem("unira-theme", "sombre");
  effacerDonneesPoste(local, session);
  assert.equal(session.d.size, 0);
  assert.deepEqual([...local.d.keys()], ["unira-theme"]);
});

test("branchements : déconnexion, fermeture par le minuteur, démarrage, page de connexion", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const minuteur = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");
  const connexion = readFileSync(new URL("../js/theme-connexion.js", import.meta.url), "utf8");
  assert.match(app, /const stockage = stockageDonnees\(\);/);
  assert.match(app, /function oublierSurCePoste\(\) \{\s*if \(estAppliDocument\(\)\) return;\s*posteOublie = true;\s*effacerDonneesPoste\(localStorage, sessionStorage\);/);
  assert.match(app, /async function deconnecter\(\) \{\s*enregistrerBrouillonCourant\(\);\s*oublierSurCePoste\(\);/);
  // Après l’effacement, plus rien ne s’écrit (pagehide compris).
  assert.match(app, /function sauvegarder\(\) \{\s*if \(posteOublie\) return;/);
  assert.match(app, /function garderSaisies\(\) \{\s*if \(!scenario \|\| posteOublie\) return;/);
  assert.match(app, /if \(!estAppliDocument\(\)\) effacerDonneesPoste\(localStorage\);/);
  assert.match(minuteur, /garder\(\);\s*\/\/[^\n]*\n\s*try \{ apresFermeture\(\); \}/);
  // La page de connexion fait le ménage, sauf dans l’application et sur l’écran du NIP.
  for (const cle of CLES_PERSONNELLES) assert.ok(connexion.includes(`"${cle}"`), cle);
  assert.match(connexion, /if \(installee \|\| location\.pathname\.indexOf\("\/app"\) === 0\) return;/);
});

test("la page de connexion n’affiche plus les consignes pour un ordinateur public", () => {
  const pages = readFileSync(new URL("../functions/lib/pages.js", import.meta.url), "utf8");
  assert.doesNotMatch(pages, /Sur un ordinateur public ou partagé/);
  assert.doesNotMatch(pages, /ne laisse rien sur l’ordinateur/);
});
