#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Évaluation quotidienne du cycle de vie (rappel, désactivation, archivage, reprise après pause),
   sur le scénario de démonstration ancré à la date du jour. Aucun courriel réel : les avis restent
   en file et le rapport en donne l’objet et le nombre de destinataires, sans adresse.
   Production : la même fonction evaluerCycleVie tournera dans une tâche planifiée sur le serveur
   (voir CHANTIERS.md), avec un envoyeur SMTP branché sur Stalwart.
   Usage : node scripts/cycle-vie-quotidien.mjs [AAAA-MM-JJ] */

import { readFileSync } from "node:fs";

import { ancrerScenario, dateIsoLocale, evaluerCycleVie, evaluerEcheancesAcces, personnesInitiales } from "../js/store.js";

const brut = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));
const jour = /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2] || "") ? process.argv[2] : dateIsoLocale();
const scenario = ancrerScenario(brut, dateIsoLocale());
const personnes = personnesInitiales(scenario);
const faites = evaluerCycleVie(personnes, { date: jour, heure: "04:00" });

const echeances = evaluerEcheancesAcces(personnes, { date: jour, heure: "04:00" });

console.log(`Cycle de vie — ${jour} — ${personnes.length} comptes, ${faites.length} transition(s)`);
for (const echeance of echeances) console.log(`- ${echeance.personne} : accès ${echeance.acces}, ${echeance.type === "rappel" ? `rappel (${echeance.palier} jours)` : "expiré"}`);
for (const entree of faites) console.log(`- ${entree.personne} : ${entree.type} (${entree.date})`);
for (const personne of personnes) {
  for (const avis of personne.cycleVie.avis.filter((item) => item.date === jour)) {
    console.log(`  avis « ${avis.objet} » → ${avis.a.length} destinataire(s) actif(s), en file`);
  }
}
