import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { NAV } from "../js/modules-app.js";

import { PERSONNEL_PARTENAIRES } from "../js/acces-modules.js";
import {
  PARTIES_DOSSIER,
  actionDansLeDossier,
  entreesDossier,
  entreesDossierToutes,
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
  assert.deepEqual(ids(omar), ["dossier", "acces", "ressources"]);
  assert.deepEqual(ids(iris), ["dossier", "courriel", "papiers", "acces", "ressources", "perte"]);
  // Ressources ne lit rien du dossier ; Perte ou vol demande un lien avec l’organisme.
  assert.deepEqual(ids(autreOrganisme), ["dossier", "acces", "ressources"]);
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
  assert.deepEqual(ongletsPapiersAutorises(iris, moi, options), ["documents"]);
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

import { IDS_MODULES, modulesDeAcces } from "../js/acces-modules.js";

const ORDRE_MENU = ["dossier", "agenda", "courriel", "textos", "telephone", "papiers", "demarches", "parcours", "acces", "ressources", "perte"];
const MODULE_DE_PARTIE = { agenda: "agenda", courriel: "courriel", textos: "textos", telephone: "telephone", demarches: "demarches" };

test("le menu du dossier suit l’ordre de l’app de l’usager et offre une entrée pour chaque module d’accès", () => {
  assert.deepEqual(PARTIES_DOSSIER.map(([id]) => id), ORDRE_MENU);
  const couverts = new Set(PARTIES_DOSSIER.flatMap(([, , , , modules]) => modules || []));
  for (const module of IDS_MODULES) assert.ok(couverts.has(module), `le module ${module} n’a aucune entrée dans le menu du dossier`);
});

test("accès complet : tous les modules du menu sont ouverts, même si la liste gardée est ancienne", () => {
  const complet = { id: "max", prenom: "Max", nom: "Roy", acces: [accesActif([], { complet: true })] };
  assert.deepEqual(modulesDeAcces(complet.acces[0]), IDS_MODULES);
  const tous = entreesDossierToutes(complet, moi, { ...options, parcoursVisible: true });
  assert.deepEqual(tous.map((entree) => entree.id), ORDRE_MENU);
  assert.deepEqual(tous.filter((entree) => entree.bloque).map((entree) => entree.id), []);
});

test("accès partiel : chaque module n’ouvre que sa propre entrée, les autres restent dans le menu, bloquées", () => {
  for (const module of IDS_MODULES) {
    const personne = { id: `p-${module}`, prenom: "Pat", nom: "Roy", acces: [accesActif([module])] };
    const ouverts = entreesDossierToutes(personne, moi, options).filter((entree) => !entree.bloque).map((entree) => entree.id);
    const attendues = PARTIES_DOSSIER.filter(([, , , , modules]) => !modules.length || modules.includes("*") || modules.includes("lien") || modules.includes(module)).map(([id]) => id);
    for (const id of ouverts) assert.ok(attendues.includes(id), `${id} ouvert par ${module}`);
    for (const [id, , , , modules] of PARTIES_DOSSIER) {
      if ((modules || []).includes(module)) assert.ok(ouverts.includes(id), `${module} ouvre ${id}`);
    }
    const tous = entreesDossierToutes(personne, moi, options);
    assert.deepEqual(tous.map((entree) => entree.id), ORDRE_MENU);
    assert.ok(tous.some((entree) => entree.bloque), `un module reste bloqué avec ${module} seul`);
  }
});

test("Perte ou vol : ouvert dès un lien avec l’organisme (même en attente ou expiré), fermé pour un autre organisme", () => {
  const enAttente = { id: "noa", prenom: "Noa", nom: "Roy", acces: [{ ...accesActif(["agenda"]), statut: "en-attente" }] };
  const expire = { id: "eli", prenom: "Éli", nom: "Roy", acces: [{ ...accesActif(["agenda"]), statut: "inactif" }] };
  const ouvert = (personne) => !entreesDossierToutes(personne, moi, options).find((entree) => entree.id === "perte").bloque;
  assert.equal(ouvert(enAttente), true);
  assert.equal(ouvert(expire), true);
  assert.equal(ouvert(autreOrganisme), false);
  assert.equal(ouvert({ id: "zoe", prenom: "Zoé", nom: "Roy", acces: [] }), false);
});

test("une partie bloquée reste ouverte à la demande d’accès : le dossier et l’accès restent lisibles", () => {
  const aucun = { id: "zoe", prenom: "Zoé", nom: "Roy", acces: [] };
  const tous = entreesDossierToutes(aucun, moi, options);
  assert.deepEqual(tous.filter((entree) => !entree.bloque).map((entree) => entree.id), ["dossier", "acces", "ressources"]);
  for (const [id, , , sous] of PARTIES_DOSSIER) {
    if (["dossier", "acces", "ressources"].includes(id)) continue;
    assert.equal(lectureDossier([aucun], { id: "zoe", sous }, moi, options).erreur, "ferme", id);
  }
});

test("la démo : l’intervenante connectée voit tout chez Mathieu, et des cas variés chez les autres", async () => {
  const { default: demo } = await import("../data/scenario.json", { with: { type: "json" } });
  const { personnesInitiales } = await import("../js/store.js");
  const gens = personnesInitiales(demo);
  const opt = { ...options, aujourdhui: demo.aujourdhui, parcoursVisible: true };
  const etat = (id) => entreesDossierToutes(gens.find((p) => p.id === id), moi, opt).filter((e) => e.bloque).map((e) => e.id);
  assert.deepEqual(etat("mathieu"), [], "Mathieu : aucun module bloqué");
  assert.ok(etat("aicha").length > 0 && etat("aicha").length < 8, "Aïcha : accès partiel");
  assert.ok(etat("noemie").includes("courriel"), "Noémie : demande encore en attente");
  assert.ok(etat("alexis").includes("agenda"), "Alexis : accès retiré");
  assert.ok(etat("jeanmarc").includes("agenda") && !etat("jeanmarc").includes("papiers"), "Jean-Marc : accès qui expire bientôt");
});
