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

// Les formulaires complets : réponse du parcours, contact, rappel, demande de consentement.
import { FORMULAIRES_COMPLETS, cleFormulaireComplet, entreesChangees, garderFormulaire, reprendreFormulaire } from "../js/brouillons-saisie.js";

function champ(nom, type, extra = {}) {
  const c = { name: nom, type, value: "", defaultValue: "", checked: false, defaultChecked: false, ...extra };
  if (type === "checkbox" || type === "radio") c.defaultChecked = Boolean(extra.defaultChecked);
  return c;
}

function formComplet(action, champs) {
  const form = { dataset: { action }, elements: champs };
  form.elements.namedItem = (nom) => champs.find((c) => c.name === nom) || null;
  return form;
}

function questionParcours() {
  return formComplet("parcours-repondre", [
    champ("question", "hidden", { value: "q-12", defaultValue: "q-12" }),
    champ("q-q-12", "checkbox", { value: "bus" }),
    champ("q-q-12", "checkbox", { value: "velo" }),
    champ("q-q-12", "checkbox", { value: "autre" }),
    champ("q-q-12-precision", "text"),
  ]);
}

test("réponse du parcours : les cases cochées et la précision reviennent après la fermeture", () => {
  const local = memoire();
  const avant = questionParcours();
  avant.elements[2].checked = true;
  avant.elements[3].checked = true;
  avant.elements[4].value = "Covoiturage";
  const cle = cleFormulaireComplet(avant, "membre");
  assert.equal(cle, "membre:question:q-12");
  assert.equal(garderFormulaire(local, cle, avant, "10:15").change, true);
  const apres = questionParcours();
  const touches = reprendreFormulaire(apres, brouillonDe(local, cle));
  assert.equal(touches.length, 3);
  assert.deepEqual(apres.elements.slice(1, 4).map((c) => c.checked), [false, true, true]);
  assert.equal(apres.elements[4].value, "Covoiturage");
});

test("contact et rappel : une valeur changée est gardée, une valeur par défaut ne l’est pas", () => {
  const local = memoire();
  const contact = formComplet("contact", [
    champ("prenom", "text"), champ("numero", "text"), champ("confiance", "checkbox"),
  ]);
  assert.equal(garderFormulaire(local, cleFormulaireComplet(contact, "membre"), contact, "9:00").change, false, "rien n’a changé");
  contact.elements[0].value = "Lucie";
  contact.elements[2].checked = true;
  garderFormulaire(local, cleFormulaireComplet(contact, "membre"), contact, "9:01");
  const neuf = formComplet("contact", [champ("prenom", "text"), champ("numero", "text"), champ("confiance", "checkbox")]);
  reprendreFormulaire(neuf, brouillonDe(local, "membre:contact:nouveau"));
  assert.equal(neuf.elements[0].value, "Lucie");
  assert.equal(neuf.elements[2].checked, true);
  const rappel = formComplet("rappel-accueil", [
    champ("date", "date", { value: "2026-12-03", defaultValue: "2026-12-03" }), champ("lieu", "text"),
  ]);
  rappel.elements[1].value = "CLSC";
  assert.deepEqual(entreesChangees(rappel), [{ nom: "lieu", texte: "CLSC" }]);
});

test("choix retiré : le brouillon disparaît ; mot de passe, champ caché et fichier ne sont jamais gardés", () => {
  const local = memoire();
  const form = questionParcours();
  form.elements[1].checked = true;
  const cle = cleFormulaireComplet(form, "membre");
  garderFormulaire(local, cle, form, "10:00");
  form.elements[1].checked = false;
  assert.equal(garderFormulaire(local, cle, form, "10:01").brouillon, null);
  assert.equal(brouillonDe(local, cle), null);
  const secret = formComplet("consentement", [
    champ("personne", "hidden", { value: "p1" }), champ("code", "password"), champ("fichier", "file"), champ("nom", "text"),
  ]);
  secret.elements[0].value = "autre";
  secret.elements[1].value = "motdepasse";
  secret.elements[2].value = "C:\\x.pdf";
  secret.elements[3].value = "Entente";
  assert.deepEqual(entreesChangees(secret), [{ nom: "nom", texte: "Entente" }]);
});

test("branchement : ces formulaires sont gardés à la frappe, repris après un rendu et effacés à l’envoi", () => {
  assert.deepEqual(FORMULAIRES_COMPLETS, ["parcours-repondre", "contact", "modifier-contact", "rappel-accueil", "consentement"]);
  assert.match(app, /for \(const form of formulairesComplets\(\)\) \{\s*if \(form\.dataset\.envoye \|\| !form\.dataset\.modifie\) continue;\s*garderFormulaire/);
  assert.match(app, /reprendreFormulaire\(form, brouillonDe\(stockage, cleFormulaireComplet/);
  assert.match(app, /FORMULAIRES_COMPLETS\.includes\(form\.dataset\.action\)\)\) return;\s*effacerBrouillonSaisie/);
  assert.doesNotMatch(app, /signer-consentement[\s\S]{0,40}FORMULAIRES_COMPLETS/, "la signature n’est jamais gardée");
});
