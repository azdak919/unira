import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CLE_BROUILLONS_SAISIE, brouillonDe, garderBrouillon, reprendreBrouillon } from "../js/brouillons-saisie.js";
import { CLES_PERSONNELLES, effacerDonneesPoste } from "../js/sortie-rapide.js";

// « Toujours là ? » ne parle plus des brouillons (décision du 6 décembre 2026) : le mécanisme existant
// doit donc garder le texte en cours et le reprendre après la fermeture de la session.

function memoire() {
  const donnees = new Map();
  return {
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => donnees.set(cle, String(valeur)),
    removeItem: (cle) => donnees.delete(cle),
  };
}

function formulaire(valeurs) {
  const champs = Object.fromEntries(Object.entries(valeurs).map(([nom, value]) => [nom, { value }]));
  return { elements: { namedItem: (nom) => champs[nom] || null }, champs };
}

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const minuteur = readFileSync(new URL("../js/minuteur-session.js", import.meta.url), "utf8");

test("le texte en cours est enregistré avant la fermeture : à l’ouverture de l’avertissement et à la fermeture", () => {
  assert.match(minuteur, /garder\(\);\s*dialogue\.showModal\(\);/);
  assert.match(minuteur, /const fermer = \(vers, titre, texte\) => \{\s*if \(fini\) return;\s*garder\(\);/);
  assert.match(app, /demarrerMinuteur\(\{ toast, avantDeconnexion: enregistrerBrouillonCourant, apresFermeture: oublierSurCePoste/);
});

test("application installée : le brouillon survit à la fermeture et revient dans le formulaire", () => {
  const local = memoire();
  garderBrouillon(local, "membre:texto:conv-1", "texto", { texte: "Je passe demain matin" }, "10:15");
  // Dans l’application, oublierSurCePoste ne touche à rien.
  assert.match(app, /function oublierSurCePoste\(\) \{\s*if \(estAppliDocument\(\)\) return;/);
  const form = formulaire({ texte: "" });
  assert.equal(reprendreBrouillon(form, brouillonDe(local, "membre:texto:conv-1")), true);
  assert.equal(form.champs.texte.value, "Je passe demain matin");
});

test("navigateur (poste possiblement partagé) : la fermeture efface les brouillons, comme prévu", () => {
  const session = memoire();
  garderBrouillon(session, "membre:billet:nouveau", "billet", { texte: "Bonjour" }, "10:15");
  assert.ok(CLES_PERSONNELLES.includes(CLE_BROUILLONS_SAISIE));
  effacerDonneesPoste(session);
  assert.equal(brouillonDe(session, "membre:billet:nouveau"), null);
});
