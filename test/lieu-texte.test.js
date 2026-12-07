/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lieuCourt, ouEvenement } from "../js/lieu-texte.js";
import { htmlProchainsAgenda, htmlRangee } from "../js/agenda-vues.js";

const icone = (nom) => `<svg data-icone="${nom}"></svg>`;

test("le lieu court garde le nom, ou le numéro avec la rue", () => {
  assert.equal(lieuCourt("CLSC de la Haute-Ville, local 2, Québec"), "CLSC de la Haute-Ville");
  assert.equal(lieuCourt("120, rue des Berges, bureau 2, Québec"), "120, rue des Berges");
  assert.equal(lieuCourt(""), "");
});

test("le « où » dit « Au téléphone » ou « En ligne » quand c’est à distance", () => {
  assert.equal(ouEvenement({ lieu: "Au téléphone, avec le numéro stable" }), "Au téléphone");
  assert.equal(ouEvenement({ lieu: "", visio: "https://visio.unira.ca/x" }), "En ligne");
  assert.equal(ouEvenement({ lieu: "En ligne" }), "En ligne");
  // Sur place avec un lien de visio : le lieu d’abord.
  assert.equal(ouEvenement({ lieu: "Maison des Berges, salle 2", visio: "https://visio.unira.ca/x" }), "Maison des Berges, salle 2");
  assert.equal(ouEvenement({ lieu: "CLSC de la Haute-Ville, local 2, Québec" }, { court: true }), "CLSC de la Haute-Ville");
});

test("chaque ligne de l’agenda porte le lieu, sans répéter l’organisme", () => {
  const html = htmlRangee({ id: "a", type: "rendez-vous", date: "2026-12-08", heure: "09:15", titre: "Clinique", organisme: "CLSC de la Haute-Ville", lieu: "CLSC de la Haute-Ville, local 2, Québec" }, { icone });
  assert.match(html, /class="meta agenda-ou" data-prive>CLSC de la Haute-Ville, local 2, Québec</);
  const distance = htmlRangee({ id: "b", type: "rendez-vous", date: "2026-12-08", heure: "16:00", titre: "Appel", organisme: "Maison des Berges", lieu: "Au téléphone, avec le numéro stable" }, { icone });
  assert.match(distance, /agenda-ou" data-prive>Au téléphone</);
});

test("« Prochains rendez-vous » : groupes par jour, heure, titre, lieu, et « Voir plus »", () => {
  const evenements = [
    { id: "r2", type: "rendez-vous", date: "2026-12-08", heure: "09:15", titre: "Clinique", lieu: "CLSC de la Haute-Ville, local 2, Québec" },
    { id: "r1", type: "rendez-vous", date: "2026-12-07", heure: "10:30", titre: "Rencontre", lieu: "", visio: "https://visio.unira.ca/x" },
  ];
  const html = htmlProchainsAgenda({ evenements, reference: "2026-12-07", icone, id: "prochains-rdv", href: () => "#/agenda", vide: "Rien." });
  assert.match(html, /<h3 class="agenda-jour-titre" id="prochains-rdv-agenda-jour-2026-12-07">Aujourd’hui/);
  assert.match(html, />Demain </);
  assert.ok(html.indexOf("Rencontre") < html.indexOf("Clinique"));
  assert.match(html, /agenda-ou" data-prive>En ligne</);
  assert.match(html, /agenda-ou" data-prive>CLSC de la Haute-Ville, local 2, Québec</);
  assert.match(html, /<a class="agenda-rangee" id="agenda-ev-r1-apercu" href="#\/agenda">/);
  assert.match(html, /id="prochains-rdv-plus" data-apercu-plus="prochains-rdv" aria-expanded="false" aria-controls="prochains-rdv" hidden>Voir plus</);
  assert.equal(htmlProchainsAgenda({ evenements: [], reference: "2026-12-07", icone, id: "x", href: () => "", vide: "Rien." }), `<p class="empty-state">Rien.</p>`);
});

test("le dossier, l’accueil, la fiche et le coup d’œil passent par le même « où »", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const apercu = readFileSync(new URL("../js/calendrier-apercu.js", import.meta.url), "utf8");
  const zone = app.slice(app.indexOf("function zoneRendezVous("), app.indexOf("function ajusterProchainsDossier("));
  assert.match(zone, /htmlProchainsAgenda\(/);
  assert.doesNotMatch(zone, /liste-claire/);
  assert.match(app, /ligne\("Où", ouEvenement\(evenement\)/);
  assert.match(app, /ouEvenement\(prochain\)/);
  assert.match(apercu, /const lieu = ouEvenement\(rdv\);/);
  assert.doesNotMatch(apercu + zone, /court: true/, "l’adresse complète, jamais raccourcie");
});
