import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { personnesInitiales } from "../js/store.js";
import {
  CLE_SOURCES,
  DELAI_SOURCES_DEFAUT,
  assurerPrefsSources,
  lignesSourcesDocument,
  lignesSourcesParcours,
  lirePrefsSources,
  mentionsSourcesVisibles,
  normaliserPrefsSources,
  reglerChoixSources,
  reglerDelaiSources,
  simulerAncienneteSources,
} from "../js/sources-affichage.js";
import { htmlCarteDomaine } from "../js/parcours-ui.js";
import { htmlMentionSources, htmlSourcesDocument, htmlReglageSources } from "../js/sources-mention.js";

const scenario = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));

function memoire(depart = {}) {
  const donnees = { ...depart };
  return {
    getItem(cle) { return Object.hasOwn(donnees, cle) ? donnees[cle] : null; },
    setItem(cle, valeur) { donnees[cle] = String(valeur); },
    _donnees: donnees,
  };
}

test("délai : les mentions restent visibles avant 30 jours, puis se masquent", () => {
  const stockage = memoire();
  const prefs = assurerPrefsSources(stockage, "2026-01-01");
  assert.equal(prefs.premiereVisite, "2026-01-01");
  assert.equal(prefs.delaiJours, DELAI_SOURCES_DEFAUT);
  assert.equal(prefs.choix, null);
  assert.equal(mentionsSourcesVisibles(prefs, "2026-01-01"), true);
  assert.equal(mentionsSourcesVisibles(prefs, "2026-01-30"), true);
  assert.equal(mentionsSourcesVisibles(prefs, "2026-01-31"), false);
  const reculees = simulerAncienneteSources(stockage, "2026-03-01", 30);
  assert.equal(reculees.premiereVisite, "2026-01-30");
  assert.equal(mentionsSourcesVisibles(reculees, "2026-03-01"), false);
  const encore = simulerAncienneteSources(stockage, "2026-03-01", 29);
  assert.equal(mentionsSourcesVisibles(encore, "2026-03-01"), true);
});

test("le délai est configurable, et un délai de 1 jour masque dès le lendemain", () => {
  const stockage = memoire();
  assurerPrefsSources(stockage, "2026-06-01");
  const prefs = reglerDelaiSources(stockage, "2026-06-01", 1);
  assert.equal(prefs.delaiJours, 1);
  assert.equal(mentionsSourcesVisibles(prefs, "2026-06-01"), true);
  assert.equal(mentionsSourcesVisibles(prefs, "2026-06-02"), false);
});

test("le choix manuel l’emporte sur le délai", () => {
  const stockage = memoire();
  assurerPrefsSources(stockage, "2026-01-01");
  simulerAncienneteSources(stockage, "2026-03-01", 60);
  assert.equal(mentionsSourcesVisibles(lirePrefsSources(stockage, "2026-03-01"), "2026-03-01"), false);
  const afficher = reglerChoixSources(stockage, "2026-03-01", "afficher");
  assert.equal(mentionsSourcesVisibles(afficher, "2026-03-01"), true);
  const masquer = reglerChoixSources(stockage, "2026-01-02", "masquer");
  assert.equal(mentionsSourcesVisibles(masquer, "2026-01-02"), false);
  const auto = reglerChoixSources(stockage, "2026-01-02", "auto");
  assert.equal(auto.choix, null);
  assert.equal(mentionsSourcesVisibles(auto, "2026-01-02"), true);
});

test("l’icône d’information est toujours présente, mentions visibles ou masquées", () => {
  const lignes = ["Émetteur : Unira."];
  const ouverte = htmlMentionSources(lignes, { visible: true, id: "s-ouverte" });
  const discrete = htmlMentionSources(lignes, { visible: false, id: "s-discrete" });
  assert.match(ouverte, /class="sources-icone"/);
  assert.match(discrete, /class="sources-icone"/);
  assert.match(ouverte, /aria-label="Sources"/);
  assert.match(discrete, /aria-label="Sources de cette information"/);
  assert.match(discrete, /sources-discrete/);
  assert.doesNotMatch(ouverte, /sources-discrete/);
  assert.match(ouverte, /<span class="sources-libelle">Sources<\/span>/);
  // Sur une pièce du coffre, « Sources » était ambigu : c’est sa provenance.
  const piece = htmlSourcesDocument({ id: "d", organisme: "SAAQ", date: "2026-08-11" }, { visible: true });
  assert.match(piece, /<span class="sources-libelle">Provenance<\/span>/);
  assert.doesNotMatch(piece, />Sources</);
});

test("document : on ne cite que ce qui est dans la démo, sans inventer qui a déposé", () => {
  const personne = personnesInitiales(scenario).find((item) => item.id === "mathieu");
  const ramq = personne.documents.find((item) => item.id === "doc-piece");
  const lignes = lignesSourcesDocument(ramq);
  const textes = lignes.map((ligne) => (typeof ligne === "string" ? ligne : JSON.stringify(ligne))).join(" | ");
  assert.match(textes, /Régie de l’assurance maladie du Québec/);
  assert.ok(lignes.some((ligne) => ligne.typ === "date" && ligne.date === ramq.date));
  assert.ok(lignes.includes("Copie numérisée."));
  assert.ok(!textes.includes("Déposé par") && !textes.includes("Émis par"), textes);
  const avecDepot = lignesSourcesDocument({ ...ramq, deposePar: "intervenant" });
  assert.ok(avecDepot.includes("Dépôt : l’équipe d’accompagnement."));
  const html = htmlSourcesDocument(ramq, { visible: true });
  assert.match(html, /Émetteur :/);
  assert.match(html, /Réception :/);
  assert.doesNotMatch(html, /Émis par|Émise par|Reçu le/);
  assert.match(html, /Régie de l’assurance maladie du Québec/);
  assert.match(html, /Copie numérisée/);
  for (const document of personne.documents) {
    const rendu = htmlSourcesDocument(document, { visible: true });
    assert.doesNotMatch(rendu, /Émis par|Émise par|Reçu le lun|Reçu le |Reçue /, document.nom);
    if (document.organisme) assert.match(rendu, /Émetteur :/);
    if (document.date) assert.match(rendu, /Réception :/);
  }
});

test("parcours : le stade cite la validation, la réponse ou la proposition, et l’échelle", () => {
  const personne = personnesInitiales(scenario).find((item) => item.id === "mathieu");
  const logement = lignesSourcesParcours(personne, "logement");
  const emploi = lignesSourcesParcours(personne, "emploi");
  const revenu = lignesSourcesParcours(personne, "revenu");
  assert.ok(logement.some((ligne) => ligne.typ === "stade" && ligne.stade === 4));
  assert.ok(logement.some((ligne) => ligne.typ === "valide" && ligne.nom === "Mathieu Bérubé"));
  assert.ok(logement.some((ligne) => ligne.typ === "reponse" && /Où dormez-vous/.test(ligne.titre)));
  assert.ok(emploi.some((ligne) => ligne === "Repère posé par la personne elle-même."));
  assert.ok(revenu.some((ligne) => /proposition de Samira Nguyen/.test(ligne)));
  assert.ok(logement.some((ligne) => ligne.typ === "echelle"));
  const carte = htmlCarteDomaine(personne, { id: "logement", nom: "Logement", etapes: { 4: [] } }, {
    role: "membre",
    personneId: "mathieu",
    prenom: "Mathieu",
    mentionsSources: true,
  });
  assert.match(carte, /Sur quoi repose cette échelle/);
  assert.match(carte, /#\/membre\/parcours\/echelle/);
  const cachee = htmlCarteDomaine(personne, { id: "logement", nom: "Logement", etapes: { 4: [] } }, {
    role: "intervenant",
    personneId: "mathieu",
    prenom: "Mathieu",
    mentionsSources: false,
  });
  assert.match(cachee, /sources-discrete/);
  assert.match(cachee, /#\/intervenant\/parcours\/echelle/);
});

test("réglages : les trois choix et la simulation du délai sont proposés", () => {
  const html = htmlReglageSources("sources-demo", normaliserPrefsSources({ choix: "afficher", delaiJours: 15, premiereVisite: "2026-01-01" }, "2026-01-10"), "2026-01-10");
  assert.match(html, /Toujours les afficher/);
  assert.match(html, /data-sources-choix="afficher" checked/);
  assert.match(html, /data-sources-delai/);
  assert.match(html, /value="15"/);
  assert.match(html, /data-sources-simuler/);
  assert.match(html, /<legend>Provenance et sources<\/legend>/);
  assert.doesNotMatch(html, /Pour les professionnelles et professionnels/);
  assert.doesNotMatch(html, /Une icône d’information reste toujours là/);
});

test("l’interrupteur est dans Affichage et démo, pas dans les réglages de l’usager", () => {
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const mention = readFileSync(new URL("../js/sources-mention.js", import.meta.url), "utf8");
  assert.match(index, /id="sources-reglage-demo"/);
  assert.match(index, /outils-demo[\s\S]*id="sources-reglage-demo"/);
  assert.doesNotMatch(index, /sources-reglage-feuille/);
  assert.match(app, /get\("dev"\) === "1"/, "les réglages de sources n’apparaissent qu’avec ?dev=1");
  const feuilleReglages = index.slice(index.indexOf('<h3 class="feuille-sous-titre">Réglages</h3>'), index.indexOf('<p class="pied-licence">'));
  assert.doesNotMatch(feuilleReglages, /sources-reglage|data-basculer|data-relais="theme"|data-relais="revenir"/, "la feuille Plus ne mélange pas compte et réglages de démo");
  assert.match(app, /synchroniserReglageSources/);
  assert.match(app, /htmlSourcesDocument/);
  assert.doesNotMatch(mention, /Pour les professionnelles et professionnels/);
  assert.doesNotMatch(mention, /Une icône d’information reste toujours là/);
});
