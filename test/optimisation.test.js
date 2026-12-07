import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { htmlEspaceAdmin } from "../functions/lib/admin-page.js";
import { onRequest } from "../functions/_middleware.js";
import { chercherSignalements, criteresSignalements, enregistrerSignalement, lireSignalements } from "../functions/lib/signalements.js";
import {
  ancrerAffichage,
  formaterAvecArticle,
  formaterMoment,
  formaterTitreJour,
} from "../js/texte.js";
import { CHOIX, htmlCases, lireChoix } from "../js/choix.js";
import {
  DELAI_RETOUR_MS,
  DELAI_SANS_REPONSE_MS,
  avancerAppel,
  creerAppel,
  doitFermerAppel,
  htmlAppelPlein,
  jouerTonaliteEchec,
  nomAfficheAppel,
} from "../js/appel.js";
import { memoriserRetour, lireRetours } from "../js/retours.js";
import {
  changerAcces,
  classerAcces,
  enregistrerConsentementDeja,
  personnesInitiales,
} from "../js/store.js";

const scenario = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));
const moment = { date: "2026-12-03", heure: "09:00" };

test("les dates s’affichent en français naturel, avec aujourd’hui et demain", () => {
  ancrerAffichage("");
  assert.equal(formaterMoment("2026-12-04", "10:30"), "ven. 4 déc. 2026 à 10\u00a0h\u00a030");
  assert.equal(formaterMoment("2026-12-04", "10:30", "2026-12-03"), "demain à 10\u00a0h\u00a030");
  assert.equal(formaterMoment("2026-12-03", "10:30", "2026-12-03"), "aujourd’hui à 10\u00a0h\u00a030");
  assert.equal(formaterMoment("2026-12-02", "", "2026-12-03"), "hier");
  assert.equal(formaterAvecArticle("2026-07-10", "", "2026-12-03"), "le ven. 10 juill.");
  assert.equal(formaterMoment("2026-09-15", "", "2026-12-03"), "mar. 15 sept.");
  assert.equal(formaterTitreJour("2026-12-04", "2026-12-03"), "Demain");
  assert.doesNotMatch(formaterMoment("2026-07-10", "", "2026-12-03"), /2026-07-10/);
});

test("l’écran d’appel plein écran échoue puis se ferme", () => {
  assert.equal(nomAfficheAppel("", "418 555-0199"), "Numéro inconnu");
  assert.equal(nomAfficheAppel("418 555-0199", "418 555-0199"), "Numéro inconnu");
  assert.equal(nomAfficheAppel("Samira Nguyen", "418 555-0104"), "Samira Nguyen");
  const appel = creerAppel({ numero: "418 555-0199", maintenant: 1_000 });
  assert.equal(appel.phase, "encours");
  assert.equal(appel.nom, "Numéro inconnu");
  assert.equal(avancerAppel(appel, 1_000 + DELAI_SANS_REPONSE_MS - 1).phase, "encours");
  const echec = avancerAppel(appel, 1_000 + DELAI_SANS_REPONSE_MS);
  assert.equal(echec.phase, "echoue");
  assert.equal(doitFermerAppel(echec, echec.echec + DELAI_RETOUR_MS - 1), false);
  assert.equal(doitFermerAppel(echec, echec.echec + DELAI_RETOUR_MS), true);
  const cours = htmlAppelPlein(appel, 1_000);
  assert.match(cours, /Appel en cours…/);
  assert.match(cours, /Numéro inconnu/);
  assert.match(cours, /418 555-0199/);
  assert.match(cours, />Muet</);
  assert.match(cours, />Clavier</);
  assert.match(cours, />Haut-parleur</);
  assert.match(cours, />Raccrocher</);
  // Ordinateur : fenêtre flottante qu’on peut réduire ; avatar ; le focus va sur le nom.
  assert.match(cours, /data-appel-reduire aria-expanded="true" aria-label="Réduire la fenêtre d’appel"/);
  assert.match(cours, /class="appel-avatar"/);
  assert.match(cours, /id="appel-plein-titre" tabindex="-1"/);
  assert.match(htmlAppelPlein({ ...appel, reduit: true }, 1_000), /data-reduit="1"/);
  const rate = htmlAppelPlein(echec, echec.echec);
  assert.match(rate, /Appel non abouti/);
  assert.match(rate, /Aucun appel réel n’est passé/);
  assert.match(rate, />Fermer</);
  assert.equal(jouerTonaliteEchec(() => { throw new Error("audio bloqué"); }), false);
  const frequences = [];
  assert.equal(jouerTonaliteEchec(function FauxAudio() {
    this.currentTime = 0;
    this.destination = {};
    this.createOscillator = () => {
      const osc = { connect() {}, start() {}, stop() {}, frequency: {} };
      Object.defineProperty(osc.frequency, "value", { set(valeur) { frequences.push(valeur); } });
      return osc;
    };
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
    this.close = () => {};
  }), true);
  assert.deepEqual(frequences, [620, 480, 350]);
});

test("les cases à cocher exigent une précision pour Autre et la remontent", () => {
  const html = htmlCases({ nom: "acces", legende: "Accès couverts", options: CHOIX["acces-couverts"] });
  assert.match(html, /type="checkbox"/);
  assert.match(html, /value="autre"/);
  assert.match(html, /data-precision-pour="acces" hidden/);
  assert.match(html, /Courrier/);
  const donnees = {
    getAll(nom) { return nom === "acces" ? ["courrier", "autre"] : []; },
    get(nom) { return nom === "acces-precision" ? "Boîte vocale" : ""; },
  };
  const choix = lireChoix(donnees, "acces", CHOIX["acces-couverts"]);
  assert.equal(choix.ok, true);
  assert.equal(choix.texte, "Courrier, Boîte vocale");
  assert.equal(choix.suggestion.famille, "acces");
  assert.equal(choix.suggestion.precision, "Boîte vocale");
  const incomplet = lireChoix({
    getAll() { return ["autre"]; },
    get() { return ""; },
  }, "acces", CHOIX["acces-couverts"]);
  assert.equal(incomplet.ok, false);
  assert.equal(incomplet.erreur, "precision");
  const stockage = new Map();
  const memoire = {
    getItem(cle) { return stockage.get(cle) || null; },
    setItem(cle, valeur) { stockage.set(cle, valeur); },
  };
  memoriserRetour(memoire, { genre: "autre", precision: "Boîte vocale", famille: "acces" });
  assert.equal(lireRetours(memoire)[0].precision, "Boîte vocale");
});

test("un signalement et une suggestion Autre s’affichent dans l’espace d’administration", async () => {
  const env = { DEMO_USER: "demo", DEMO_PASS: "secret-demo-assez-long" };
  const bogue = await enregistrerSignalement(env, {
    genre: "bogue",
    types: "Affichage",
    ecran: "Accueil",
    description: "La carte déborde.",
  });
  assert.equal(bogue.ok, true);
  const autre = await enregistrerSignalement(env, {
    genre: "autre",
    famille: "acces",
    precision: "Boîte vocale",
  });
  assert.equal(autre.ok, true);
  assert.equal((await enregistrerSignalement(env, { genre: "bogue" })).ok, false);
  const liste = await lireSignalements(env);
  assert.equal(liste.length, 2);
  const page = htmlEspaceAdmin({
    session: { csrf: "jeton-admin" },
    onglet: "signalements",
    tableauSignalements: await chercherSignalements(env, criteresSignalements(new URLSearchParams())),
  });
  assert.match(page, /À traiter \(2\)/);
  assert.match(page, /Suggestion « Autre »/);
  assert.match(page, /Affichage/);
  assert.match(page, /Boîte vocale/);
  assert.match(page, /href="\/admin\?onglet=signalements"/);
  assert.match(page, /<details class="confirmer">/);
  assert.match(page, />Retirer</);
  assert.match(page, /name="action" value="supprimer_signalement"/);
  assert.match(page, /Ce signalement, sa capture et son journal technique seront effacés/);
  assert.match(page, /data-annuler>Annuler</);
  assert.match(page, /type="button" data-annuler/);
  assert.match(page, /confirmer-actions/);
  assert.match(page, /\.confirmer\[open\] > summary \{ display: none/);
  assert.match(page, /background: var\(--destructive\)/);
  assert.match(page, new RegExp(`name="id" value="${bogue.entree.id}"`));
  assert.match(page, new RegExp(`name="id" value="${autre.entree.id}"`));
  assert.match(page, /grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 7rem\), 1fr\)\)/);
  assert.match(page, /@media \(max-width: 40rem\)[\s\S]*\.onglets-admin \{[\s\S]*overflow-x: auto/);
  assert.match(page, /@media \(max-width: 40rem\)[\s\S]*\.onglets-admin a \{[\s\S]*white-space: nowrap/);
  assert.match(page, /@media \(max-width: 37\.5rem\)[\s\S]*\.etat \{[\s\S]*grid-template-columns: 1fr/);
  assert.match(page, /@media \(max-width: 37\.5rem\)[\s\S]*align-items: baseline/);
  assert.doesNotMatch(page, /\.etat, \.onglets-admin, \.durees/);
  assert.doesNotMatch(page, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);[\s\S]*\.onglets-admin \{ grid-template-columns: repeat\(3/);
  assert.match(page, /\.confirmer summary \{[^}]*min-width: var\(--hauteur-pilule\)/);
  assert.match(page, /--hauteur-pilule: 2\.75rem/);
  const tic = "2026-12-05T10:00:00.000Z";
  const tab = (signalements) => ({ signalements, total: signalements.length, aTraiter: signalements.length, pages: 1, criteres: criteresSignalements(new URLSearchParams()) });
  const journaux = htmlEspaceAdmin({
    session: { csrf: "jeton-admin" },
    onglet: "signalements",
    tableauSignalements: tab([
      { id: "00000000-0000-4000-8000-000000000000", genre: "bogue", types: "Zero", cree_le: 1, journal: { app: { version: "demo-2026.12" }, contexte: { ecran: "Accueil" }, entrees: [] } },
      { id: "00000000-0000-4000-8000-000000000001", genre: "bogue", types: "Une", cree_le: 2, journal: { entrees: [{ type: "erreur", message: "x", t: tic }] } },
      { id: "00000000-0000-4000-8000-000000000002", genre: "bogue", types: "Deux", cree_le: 3, journal: { entrees: [{ type: "erreur", message: "x", t: tic }, { type: "erreur", message: "y", t: tic }] } },
    ]),
  });
  assert.match(journaux, /<h3>Journal technique<\/h3>/);
  assert.doesNotMatch(journaux, /Journal technique \(/);
  assert.doesNotMatch(journaux, /Aucune entrée/);
  assert.match(journaux, /Entrées : aucune/);
  assert.match(journaux, /Entrées : 1/);
  assert.match(journaux, /Entrées : 2/);
  const sansJournal = htmlEspaceAdmin({
    session: { csrf: "jeton-admin" },
    onglet: "signalements",
    tableauSignalements: tab([{ id: "00000000-0000-4000-8000-000000000003", genre: "bogue", types: "Vide", cree_le: 4 }]),
  });
  assert.match(sansJournal, /Aucun journal joint\./);
  assert.doesNotMatch(sansJournal, /Entrées :/);
  const ferme = await onRequest({
    request: new Request("https://unira.exemple/api/signalements", { method: "POST", body: "{}" }),
    env,
    next: async () => new Response("ok"),
  });
  assert.equal(ferme.status, 401);
});

test("l’intervenant retire son accès, et le consentement déjà donné garde lieu, date, heure et note", () => {
  const page = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /Me retirer cet accès/);
  assert.match(index, /Retirer mon accès/);
  assert.match(readFileSync(new URL("../js/acces-ui.js", import.meta.url), "utf8"), /acces-carte-intervenant/);
  const ui = readFileSync(new URL("../js/consentement-ui.js", import.meta.url), "utf8");
  assert.match(ui, /Déjà donné de vive voix/);
  assert.match(ui, /id="consentement-lieu"/);
  assert.match(ui, /id="consentement-date"/);
  assert.match(ui, /id="consentement-heure"/);
  assert.match(ui, /id="consentement-note"/);
  assert.match(ui, /legende: "Modules"/);
  assert.match(index, /id="signaler-bogue"/);
  assert.match(index, /aria-label="Signaler un problème"/);
  assert.match(index, /id="appel-plein"/);
  const carte = page.slice(page.indexOf("if (role === \"intervenant\")"), page.indexOf("const etiquette = acces.statut"));
  assert.doesNotMatch(carte, /Accès en cours|Accès passé/);

  const personnes = personnesInitiales(scenario);
  const retire = changerAcces(personnes, "mathieu", "acces-berges", "retirer-equipe", moment, "Retiré par l’équipe d’accompagnement");
  assert.equal(retire.ok, true);
  const mathieu = personnes.find((personne) => personne.id === "mathieu");
  assert.equal(classerAcces(mathieu).actifs.some((acces) => acces.id === "acces-berges"), false);
  assert.equal(classerAcces(mathieu).inactifs.some((acces) => acces.id === "acces-berges"), true);
  assert.match(mathieu.accesEquipe.journal[0].action, /Accès retiré par l’équipe d’accompagnement/);
  assert.equal(mathieu.consentements.partage, false);

  const note = enregistrerConsentementDeja(personnes, "mathieu", {
    acces: ["courrier", "papiers"],
    libelle: "Courrier, Papiers",
    lieu: "Comptoir",
    date: "2026-12-03",
    heure: "10:30",
    note: "Signé au comptoir.",
  });
  assert.equal(note.ok, true);
  assert.equal(note.trace.lieu, "Comptoir");
  assert.equal(note.trace.note, "Signé au comptoir.");
  assert.match(mathieu.accesEquipe.journal[0].action, /Consentement déjà donné/);
  assert.equal(enregistrerConsentementDeja(personnes, "mathieu", { acces: ["courrier"], libelle: "Courrier", lieu: "", date: "2026-12-03", heure: "10:30" }).ok, false);
});

test("appel sur ordinateur : fenêtre non modale ; Quitter rapidement reste visible", async () => {
  const { readFileSync } = await import("node:fs");
  const { initialesAppel } = await import("../js/appel.js");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(app, /const flottant = window\.matchMedia\("\(min-width: 48rem\)"\)\.matches;/);
  assert.match(app, /if \(flottant\) boite\.show\(\);\s*else boite\.showModal\(\);/);
  assert.match(css, /dialog\.appel-plein\.appel-flottant\[open\] \{\s*inset: auto/);
  assert.match(css, /body:has\(dialog\[open\]:modal\) \.quitter-rapidement/);
  assert.equal(initialesAppel("Samira Nguyen"), "SN");
  assert.equal(initialesAppel("Numéro inconnu"), "");
  assert.equal(initialesAppel("418 555-0199"), "");
});
