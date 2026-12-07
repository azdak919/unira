import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { NAV } from "../js/modules-app.js";

import { PERSONNEL_PARTENAIRES } from "../js/acces-modules.js";
import {
  PARTIES_DOSSIER,
  actionDansLeDossier,
  entreesDossier,
  lectureDossier,
  ongletsPapiersAutorises,
  partieAutorisee,
  partieDeSousChemin,
} from "../js/dossier-usager.js";
import { htmlPlanifier } from "../js/ecrans.js";
import { intervenantsDemo } from "../js/store.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const barre = readFileSync(new URL("../js/barre-mobile.js", import.meta.url), "utf8");

const personnel = intervenantsDemo();
const samira = personnel.find((membre) => membre.nom === "Samira Nguyen" && membre.organisme === "Maison des Berges");
const moi = { id: samira.id, nom: samira.nom, organisme: samira.organisme, role: samira.role };
const options = { aujourdhui: "2026-12-06", personnel, parcoursVisible: false };

function accesActif(elements, extra = {}) {
  return { id: `acces-${elements.join("-")}`, statut: "actif", organisme: "Maison des Berges", parEquipe: true, elements, ...extra };
}

const lea = { id: "lea", prenom: "Léa", nom: "Roy", acces: [accesActif(["agenda", "courrier"])] };
const omar = { id: "omar", prenom: "Omar", nom: "Diop", acces: [] };
const iris = { id: "iris", prenom: "Iris", nom: "Lamy", acces: [accesActif(["coffre", "courriel"])] };
const autreOrganisme = { id: "paul", prenom: "Paul", nom: "Roy", acces: [accesActif(["agenda"], { organisme: "Clinique du Quai" })] };
const personnes = [lea, omar, iris, autreOrganisme];

test("le menu du dossier ne montre que les modules que cet usager a partagés", () => {
  const ids = (personne, extra = {}) => entreesDossier(personne, moi, { ...options, ...extra }).map((entree) => entree.id);
  assert.deepEqual(ids(lea), ["dossier", "agenda", "papiers", "acces", "ressources", "perte"]);
  assert.deepEqual(ids(omar), ["dossier", "acces"]);
  assert.deepEqual(ids(iris), ["dossier", "papiers", "acces", "ressources", "perte"]);
  assert.deepEqual(ids(autreOrganisme), ["dossier", "acces"]);
  assert.ok(ids(lea, { parcoursVisible: true }).includes("parcours"));
  assert.ok(!ids(lea).includes("demarches"));
});

test("chaque entrée du menu pointe vers le dossier de cet usager, jamais vers une vue commune", () => {
  for (const personne of [lea, iris]) {
    for (const entree of entreesDossier(personne, moi, options)) {
      assert.match(entree.chemin, new RegExp(`^personnes/${personne.id}(/|$)`));
    }
  }
});

test("le serveur refuse un dossier inconnu, une partie inconnue ou un module fermé", () => {
  assert.equal(lectureDossier(personnes, { id: "inconnu", sous: null }, moi, options).erreur, "personne");
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "notes" }, moi, options).erreur, "partie");
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "agenda" }, moi, options).ok, true);
  assert.equal(lectureDossier(personnes, { id: "omar", sous: "agenda" }, moi, options).erreur, "ferme");
  assert.equal(lectureDossier(personnes, { id: "paul", sous: "agenda" }, moi, options).erreur, "ferme");
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "demarches" }, moi, options).erreur, "ferme");
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "parcours" }, moi, options).erreur, "ferme");
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "parcours" }, moi, { ...options, parcoursVisible: true }).ok, true);
  // Le dossier lui-même et l’accès restent lisibles pour demander ce qui manque.
  assert.equal(lectureDossier(personnes, { id: "omar", sous: null }, moi, options).ok, true);
  assert.equal(lectureDossier(personnes, { id: "omar", sous: "acces" }, moi, options).ok, true);
  assert.equal(lectureDossier(personnes, { id: "omar", sous: "avis" }, moi, options).ok, true);
});

test("un onglet de Courrier et documents s’ouvre seulement si son module est accordé", () => {
  assert.deepEqual(ongletsPapiersAutorises(lea, moi, options), ["courrier"]);
  assert.deepEqual(ongletsPapiersAutorises(iris, moi, options), ["documents", "courriel"]);
  assert.deepEqual(ongletsPapiersAutorises(omar, moi, options), []);
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "papiers", suite: "courrier" }, moi, options).ok, true);
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "papiers", suite: "documents" }, moi, options).erreur, "ferme");
  assert.equal(lectureDossier(personnes, { id: "iris", sous: "papiers", suite: "courrier" }, moi, options).erreur, "ferme");
});

test("une personne qui n’est pas en emploi, ou d’un autre organisme, ne voit rien du dossier", () => {
  const parti = { id: "ext-quai-gagnon", nom: "Élise Gagnon", organisme: "Clinique du Quai" };
  assert.ok(PERSONNEL_PARTENAIRES.some((membre) => membre.id === parti.id));
  assert.equal(partieAutorisee(lea, "agenda", parti, options), false);
  assert.equal(partieAutorisee(lea, "agenda", null, options), false);
  assert.equal(partieAutorisee(null, "agenda", moi, options), false);
});

test("une action ne vise que l’usager du dossier ouvert", () => {
  assert.equal(actionDansLeDossier({ id: "lea" }, "lea"), true);
  assert.equal(actionDansLeDossier({ id: "lea" }, "omar"), false);
  assert.equal(actionDansLeDossier({ id: null }, "lea"), false);
  assert.equal(actionDansLeDossier({ id: "lea" }, ""), false);
});

test("les sous-chemins du dossier correspondent aux parties du menu", () => {
  for (const [id, , , sous] of PARTIES_DOSSIER) assert.equal(partieDeSousChemin(sous)[0], id);
  assert.equal(partieDeSousChemin("notes"), null);
});

function corps(nom) {
  const debut = app.indexOf(`function ${nom}(`);
  assert.ok(debut >= 0, `${nom} existe`);
  const fin = app.indexOf("\n}\n", debut);
  return app.slice(debut, fin);
}

test("aucune vue d’un dossier ne lit la liste complète des usagers", () => {
  for (const nom of [
    "vueAgendaIntervenant", "vueAgenda", "actionsRendezVousIntervenant", "vueDocumentsIntervenant", "vueCourrierIntervenant", "vueCourrielIntervenant",
    "vueDemarches", "vuePerte", "vueAccesIntervenant", "vuePres", "vuePapiers", "personnesAgenda", "evenementsVisibles",
  ]) {
    const source = corps(nom);
    assert.doesNotMatch(source, /\bof personnes\b|\bpersonnes\.(map|filter|reduce|flatMap)\(/, `${nom} ne parcourt pas tous les usagers`);
  }
});

test("aucun sélecteur de personne ne mélange les usagers dans un module", () => {
  for (const nom of ["vueAgendaIntervenant", "vueAgenda", "vueDocumentsIntervenant", "vueDemarches", "vuePres", "formulaireDepot"]) {
    const source = corps(nom);
    assert.doesNotMatch(source, /<select[^>]*name="personne"/, `${nom} sans choix de personne`);
    assert.doesNotMatch(source, /Toutes les personnes/, `${nom} sans « Toutes les personnes »`);
  }
  assert.doesNotMatch(app, /id="filtre-agenda"|id="liste-personne"|id="depot-personne"|id="rdv-personne"/);
});

test("l’espace intervenant n’a plus de menu qui mélange des dossiers", () => {
  const ids = NAV.intervenant.map(([id]) => id);
  // Ressources ne lit aucun dossier : ressources publiques et répertoire du 211, consultables sans usager.
  assert.deepEqual(ids, ["tableau", "formulaires", "ressources", "support"]);
  for (const vue of ["agenda", "acces", "papiers"]) {
    assert.equal(ids.includes(vue), false, `${vue} n’est plus dans le menu de l’organisme`);
  }
});

test("le dossier se lit par l’adresse, avec le garde du serveur, et le nom reste dans l’en-tête", () => {
  assert.match(corps("vueDossier"), /lectureDossier\(personnes, route, intervenantCourant\(\), optionsDossier\(personne\)\)/);
  assert.match(corps("vueDossier"), /Accès fermé/);
  assert.match(corps("peindreBandeauUsager"), /bandeau\.hidden = !personne/);
  assert.match(app, /VUES_SANS_USAGER\.includes\(vue\)/);
  assert.match(app, /gardeDossier/);
  assert.match(app, /document\.addEventListener\("submit", gardeDossier, true\)/);
  assert.match(css, /\.bandeau-usager/);
  assert.match(css, /\.nav-groupe-dossier/);
});

test("le menu du téléphone sépare le dossier de l’organisme", () => {
  assert.match(barre, /intervenant: \["tableau", "dossier", "agenda", "papiers"\]/);
  assert.match(barre, /appli-groupe/);
});

test("le rendez-vous planifié côté intervenant vise l’usager du dossier par un champ caché", () => {
  const html = htmlPlanifier("intervenant", "lea");
  assert.match(html, /<input type="hidden" name="personne" value="lea">/);
  assert.doesNotMatch(html, /<select[^>]*name="personne"/);
  assert.doesNotMatch(htmlPlanifier("intervenant", "x\"><script>"), /<script>/);
  assert.doesNotMatch(htmlPlanifier("membre"), /name="personne"/);
});

test("un module masqué par l’administration disparaît aussi du dossier", () => {
  const sansAgenda = { ...options, partieActive: (id) => id !== "agenda" };
  const ids = entreesDossier(lea, moi, sansAgenda).map((entree) => entree.id);
  assert.equal(ids.includes("agenda"), false);
  assert.equal(partieAutorisee(lea, "agenda", moi, sansAgenda), false);
  assert.equal(lectureDossier(personnes, { id: "lea", sous: "agenda" }, moi, sansAgenda).ok, false);
});
