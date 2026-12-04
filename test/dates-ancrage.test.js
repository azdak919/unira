import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { etatCalendrierInitial, selectionRendezVous, semaineCivile } from "../js/calendrier-apercu.js";
import {
  CLE_STOCKAGE,
  ajouterAppelRecent,
  ajouterJoursIso,
  ancrerScenario,
  cloreAppelRecent,
  decalerTexteDates,
  ecartJoursIso,
  ecrirePersonnes,
  lirePersonnes,
  personnesInitiales,
  trouverPersonne,
} from "../js/store.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

function memoire(initial = {}) {
  const donnees = new Map(Object.entries(initial));
  return {
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => donnees.set(cle, String(valeur)),
    removeItem: (cle) => donnees.delete(cle),
  };
}

test("les dates fictives se décalent à partir d’une date de référence injectée", () => {
  const reference = "2027-06-15";
  const delta = ecartJoursIso(scenario.aujourdhui, reference);
  assert.ok(delta > 0);
  const ancre = ancrerScenario(scenario, reference);
  assert.equal(ancre.aujourdhui, reference);
  assert.equal(scenario.aujourdhui, "2026-12-03");

  const mathieu = ancre.personnes.find((personne) => personne.id === "mathieu");
  const samira = mathieu.rendezvous.find((rdv) => rdv.id === "rdv-samira");
  const clsc = mathieu.rendezvous.find((rdv) => rdv.id === "rdv-clsc");
  const passe = mathieu.rendezvous.find((rdv) => rdv.id === "rdv-appel");
  assert.equal(samira.date, reference);
  assert.equal(clsc.date, ajouterJoursIso(reference, 1));
  assert.equal(passe.date, ajouterJoursIso(reference, ecartJoursIso("2026-12-03", "2026-11-30")));
  assert.equal(mathieu.appelsRecents[0].date, reference);
  assert.equal(mathieu.appelsRecents[1].date, ajouterJoursIso(reference, -1));

  const phrase = decalerTexteDates("jeudi 3 décembre", delta, 2026);
  assert.match(JSON.stringify(mathieu.courriels), new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(JSON.stringify(scenario), /jeudi 3 décembre/);
  assert.doesNotMatch(phrase, /jeudi 3 décembre/);

  const prochains = selectionRendezVous(mathieu.rendezvous, reference, etatCalendrierInitial());
  assert.equal(prochains[0].id, "rdv-samira");
  assert.ok(prochains.every((rdv) => rdv.date >= reference));
  assert.ok(semaineCivile(reference).includes(samira.date));
  assert.ok(mathieu.rendezvous.some((rdv) => rdv.date > reference));
});

test("la même date de référence laisse le scénario inchangé, et le stockage d’un autre jour est ignoré", () => {
  const meme = ancrerScenario(scenario, "2026-12-03");
  const mathieu = meme.personnes.find((personne) => personne.id === "mathieu");
  assert.equal(mathieu.rendezvous.find((rdv) => rdv.id === "rdv-samira").date, "2026-12-03");
  assert.match(JSON.stringify(mathieu.courriels), /jeudi 3 décembre/);
  assert.equal(decalerTexteDates("2 décembre 2026", 0, 2026), "2 décembre 2026");

  const ancre = ancrerScenario(scenario, "2026-12-04");
  const stockage = memoire({
    [CLE_STOCKAGE]: JSON.stringify({ version: 11, ancre: "2026-12-03", personnes: [{ id: "perime" }] }),
  });
  const lu = lirePersonnes(ancre, stockage);
  assert.equal(lu.some((personne) => personne.id === "mathieu"), true);
  assert.equal(lu.some((personne) => personne.id === "perime"), false);

  const frais = memoire();
  ecrirePersonnes(ancre.personnes, frais, ancre.aujourdhui);
  const conserve = lirePersonnes(ancre, frais);
  assert.equal(trouverPersonne(conserve, "mathieu").rendezvous.find((rdv) => rdv.id === "rdv-samira").date, "2026-12-04");
});

test("un appel composé s’ajoute en tête des appels récents", () => {
  const personnes = personnesInitiales(scenario);
  const avant = trouverPersonne(personnes, "mathieu").appelsRecents.length;
  const ajoute = ajouterAppelRecent(personnes, "mathieu", {
    sens: "sortant",
    nom: "Personne de confiance",
    organisme: "Personne de confiance",
    numero: "418 555-0190",
    date: "2026-12-03",
    heure: "15:04",
  });
  assert.equal(ajoute.ok, true);
  assert.equal(ajoute.personne.appelsRecents[0].id, ajoute.appel.id);
  assert.equal(ajoute.personne.appelsRecents[0].sens, "sortant");
  assert.equal(ajoute.personne.appelsRecents.length, avant + 1);
  assert.equal(ajouterAppelRecent(personnes, "mathieu", { numero: "  " }).ok, false);
  const clos = cloreAppelRecent(personnes, "mathieu", ajoute.appel.id);
  assert.equal(clos.ok, true);
  assert.equal(clos.appel.duree, "Moins d’une minute");
  assert.equal(cloreAppelRecent(personnes, "mathieu", ajoute.appel.id, "autre").appel.duree, "Moins d’une minute");
});

test("la vue Téléphone empile le numéro, les appels récents et les contacts", () => {
  const vue = app.slice(app.indexOf("function vueTelephone"), app.indexOf("function phraseEnveloppes"));
  const principal = vue.indexOf("telephone-principal");
  const appels = vue.indexOf("htmlAppelsRecents");
  const contacts = vue.indexOf("carnetContacts");
  const clavier = vue.indexOf("clavierTelephone");
  assert.ok(principal > 0 && appels > principal && contacts > appels && clavier > contacts);
  assert.match(vue, /telephone-corps/);
  assert.match(vue, /Votre numéro/);
  assert.match(app, /Appels récents/);
  assert.match(app, /data-composer-numero/);
  assert.match(app, /ajouterAppelRecent\(personnes/);
  assert.match(app, /ancrerScenario\(/);
  assert.match(app, /dateIsoLocale\(\)/);
});
