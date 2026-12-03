import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { compterCanauxNonLus } from "../js/boite.js";
import { FORMULAIRES_QC } from "../js/formulaires.js";
import { prochainIndexOnglet, segmenteHtml } from "../js/segments.js";
import { renduAttestationResidence } from "../js/specimens.js";
import {
  ajouterDocument,
  canauxContact,
  personnesInitiales,
  reglerCanaux,
  trouverPersonne,
  TYPES_DOCUMENT,
} from "../js/store.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const moment = { date: "2026-12-03", heure: "09:00" };

test("le sélecteur segmenté expose trois onglets accessibles", () => {
  const html = segmenteHtml({
    libelle: "Canal de communication",
    panneauId: "panneau-messages",
    actif: "courriel",
    variante: "canaux",
    onglets: [
      { id: "courriel", texte: "Courriel", href: "#/membre/messages/courriel", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 2, compteurLibelle: "courriels non lus" },
      { id: "textos", texte: "Messagerie texte", href: "#/membre/messages/textos", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 0 },
      { id: "telephone", texte: "Téléphone", href: "#/membre/messages/telephone", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 1, compteurLibelle: "message vocal non lu" },
    ],
  });
  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-label="Canal de communication"/);
  assert.equal(html.match(/role="tab"/g).length, 3);
  assert.match(html, /aria-selected="true"/);
  assert.match(html, /aria-selected="false"/);
  assert.match(html, /id="onglet-panneau-messages-courriel"[^>]*tabindex="0"/);
  assert.match(html, /id="onglet-panneau-messages-textos"[^>]*tabindex="-1"/);
  assert.match(html, /Messagerie texte/);
  assert.match(html, /aria-controls="panneau-messages"/);
  assert.match(html, /class="sr-only"> courriels non lus/);
  assert.doesNotMatch(html, /segmente-badge">0/);
  assert.equal(prochainIndexOnglet(0, 3, "ArrowLeft"), 2);
  assert.equal(prochainIndexOnglet(2, 3, "ArrowRight"), 0);
  assert.equal(prochainIndexOnglet(1, 3, "Home"), 0);
  assert.equal(prochainIndexOnglet(1, 3, "End"), 2);
  assert.match(app, /prochainIndexOnglet/);
  assert.match(app, /focusOngletClavier/);
  assert.match(readFileSync(new URL("../js/segments.js", import.meta.url), "utf8"), /role="tabpanel"/);
});

test("le sélecteur a le rayon imbriqué, la hauteur mobile et les requêtes d’accessibilité", () => {
  assert.match(css, /--rayon-imbrique:\s*max\(0px,\s*calc\(var\(--r-ext\) - var\(--ecart\)\)\)/);
  assert.match(css, /--ecart:\s*calc\(0\.25rem \+ 1px\)/);
  assert.match(css, /min-height:\s*3\.5rem/);
  assert.match(css, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(forced-colors: active\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(hover: hover\)/);
  assert.match(css, /html\.leger \.segmente-piste/);
  assert.match(css, /inset 0 -3px 0 var\(--prune\)/);
  assert.match(css, /#f0c4e4/);
});

test("Aide financière et Justice existent, et Justice n’est pas partagée par défaut", () => {
  assert.match(app, /aide: "Aide financière"/);
  assert.match(app, /justice: "Justice"/);
  const justice = TYPES_DOCUMENT.filter((type) => type.categorie === "justice");
  assert.equal(justice.length >= 2, true);
  const personnes = personnesInitiales(scenario);
  const parEquipe = ajouterDocument(personnes, "mathieu", {
    type: "constat",
    fichier: "constat.pdf",
    partage: true,
    deposePar: "intervenant",
  }, moment);
  assert.equal(parEquipe.ok, true);
  assert.equal(parEquipe.document.categorie, "justice");
  assert.equal(parEquipe.document.partage, false);
  const choisi = ajouterDocument(personnes, "mathieu", {
    type: "constat",
    fichier: "constat-2.pdf",
    partage: true,
  }, moment);
  assert.equal(choisi.ok, true);
  assert.equal(choisi.document.partage, true);
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  for (const document of mathieu.documents.filter((item) => item.categorie === "justice")) {
    assert.equal(document.partage, false);
  }
  assert.equal(mathieu.documents.some((document) => document.categorie === "aide"), true);
});

test("les formulaires québécois vérifiés et les demandes d’accès sont en place", () => {
  assert.equal(FORMULAIRES_QC.length, 8);
  const liens = new Set(FORMULAIRES_QC.map((fiche) => fiche.href));
  for (const href of [
    "https://www.quebec.ca/famille-et-soutien-aux-personnes/programmes-assistance-sociale-aide-financiere/demande-aide-financiere-dernier-recours/formulaires-demande-aide-financiere",
    "https://msss.gouv.qc.ca/professionnels/soins-et-services/guide-urgences-itinerance/obtention-carte-assurance-maladie/",
    "https://www.etatcivil.gouv.qc.ca/FR/certificats-copies/documents-acceptes.html",
    "https://cdn-contenu.quebec.ca/cdn-contenu/adm/org/shq/Espacepartenaires/programmes/HLM/demande_HLM.pdf",
    "https://aidejuridique.quebec/admissibilite/",
    "https://www.quebec.ca/justice-et-etat-civil/systeme-judiciaire/processus-judiciaire/processus-judiciaire-au-criminel/programmes-contrevenants/accompagnement-justice-intervention-communautaire",
    "https://www.canada.ca/fr/agence-revenu/services/impot/particuliers/segments/logement-precaire.html",
    "https://www.canada.ca/fr/emploi-developpement-social/services/numero-assurance-sociale/demande.html",
  ]) {
    assert.equal(liens.has(href), true);
  }
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.titre).join("\n"), /3003/);
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.titre).join("\n"), /PAJIC/);
  assert.match(FORMULAIRES_QC.map((fiche) => `${fiche.delai} ${fiche.sansAdresse}`).join("\n"), /45 jours/);
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.delai).join("\n"), /38,50 \$/);
  assert.match(app, /rel="noopener noreferrer"/);
  assert.match(app, /Aucun canal n’est obligatoire/);
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  const pacam = mathieu.acces.find((acces) => acces.id === "acces-pacam");
  assert.equal(pacam.duree, "45 jours");
  assert.match(pacam.cache, /Ce que cette équipe ne verra pas/);
  assert.equal(mathieu.acces.find((acces) => acces.id === "acces-sq").duree, "90 jours");
  assert.match(mathieu.acces.find((acces) => acces.id === "acces-omh").duree, /décision/);
  assert.match(mathieu.acces.find((acces) => acces.id === "acces-aj").duree, /démarche/);
  const confirmation = mathieu.documents.find((document) => document.id === "doc-pacam");
  assert.equal(confirmation.delai, "Valide 45 jours");
  assert.match(mathieu.documents.find((document) => document.id === "doc-pajic").texte, /Programme d’accompagnement justice et intervention communautaire \(PAJIC\)/);
  assert.match(mathieu.documents.find((document) => document.id === "doc-nas").texte, /cartes plastiques ne sont plus émises/);
  assert.equal(compterCanauxNonLus(mathieu).telephone, 1);
  assert.equal(compterCanauxNonLus(mathieu).textos >= 1, true);
  assert.equal(canauxContact(mathieu).includes("telephone"), false);
  const vide = reglerCanaux(personnesInitiales(scenario), "mathieu", []);
  assert.equal(vide.ok, true);
  assert.deepEqual(vide.canaux, []);
  const attestation = renduAttestationResidence(mathieu, scenario.aujourdhui);
  assert.match(attestation, /Attestation de résidence/);
  assert.match(attestation, /La voie papier existe toujours/);
  assert.match(JSON.stringify(mathieu.rendezvous), /Une pièce est utile si vous en avez/);
});
