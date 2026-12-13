/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dateEnLettres, dureeEnLettres, finDuMois, heuresProposees, htmlChampDate, htmlChampFin, htmlChampHeure, libelleFin, moisAvecChiffre, moisEnLettres, normaliserDate, normaliserMois } from "../js/champ-date.js";

const sources = ["js/app.js", "js/ecrans.js", "js/calendrier-apercu.js", "js/cycle-vie-ui.js"].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8")).join("\n");

test("aucun champ date ou heure natif : ils suivraient la langue du navigateur (mm/dd/yyyy, AM/PM)", () => {
  assert.doesNotMatch(sources, /type="(date|time)"/);
});

test("date : AAAA-MM-JJ, jour d’abord si on tape avec des barres, date en lettres à la québécoise", () => {
  assert.equal(normaliserDate("2026-12-10"), "2026-12-10");
  assert.equal(normaliserDate("2026 12 10"), "2026-12-10");
  assert.equal(normaliserDate("20261210"), "2026-12-10");
  assert.equal(normaliserDate("10/12/2026"), "2026-12-10");
  assert.equal(normaliserDate("2026-02-30"), "");
  assert.equal(normaliserDate("demain"), "");
  assert.equal(dateEnLettres("2026-12-10"), "jeudi 10 décembre 2026");
  assert.equal(dateEnLettres("2027-01-01"), "vendredi 1er janvier 2027");
  const html = htmlChampDate({ id: "x", nom: "date", valeur: "2026-12-10" });
  assert.match(html, /placeholder="AAAA-MM-JJ"/);
  assert.match(html, /jeudi 10 décembre 2026/);
  assert.match(html, /popovertarget="x-calendrier"/);
  assert.match(htmlChampDate({ id: "y" }), /Format : AAAA-MM-JJ/);
});

test("heure : « 14 h 30 » aux quinze minutes ; fin à la Google Agenda : « 11 h 00 (1 h) »", () => {
  assert.ok(heuresProposees().includes("14:30"));
  assert.ok(heuresProposees("05:10").includes("05:10"));
  assert.match(htmlChampHeure({ id: "h", valeur: "14:30" }), /<option value="14:30" selected>14 h 30<\/option>/);
  assert.doesNotMatch(htmlChampHeure({ id: "h" }), /AM|PM/);
  assert.equal(dureeEnLettres(90), "1 h 30");
  assert.equal(dureeEnLettres(30), "30 min");
  assert.equal(libelleFin("10:00", 60), "11 h 00 (1 h)");
  assert.match(htmlChampFin({ id: "f", debut: "10:00", duree: 60 }), /<option value="60" selected>11 h 00 \(1 h\)<\/option>/);
});

test("planifier : le titre d’abord, une ligne par question, le jour déjà rempli", async () => {
  const { htmlPlanifier } = await import("../js/ecrans.js");
  const html = htmlPlanifier("membre", "", { fenetre: true, jour: "2026-12-10", aujourdhui: "2026-12-07" });
  assert.ok(html.indexOf('id="rdv-objet"') < html.indexOf('id="rdv-date"'));
  assert.match(html, /placeholder="Ajouter un titre"/);
  assert.match(html, /id="rdv-date" name="date"[^>]*value="2026-12-10"/);
  assert.match(html, /type="radio" name="categorie"/);
  assert.match(html, /placeholder="Ajouter un lieu"/);
  assert.match(html, /<details class="lieu-manuel"><summary>Saisir l’adresse à la main<\/summary>/);
  assert.equal((html.match(/class="planif-ligne/g) || []).length, 5);
});

test("heure à côté d’une date : alignée en haut, l’étiquette ne s’étire pas sous la date en lettres", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /\.champ-heure \{ align-content: start; align-self: start; \}/);
});

test("précision au mois (carte RAMQ) : saisie souple, lecture en lettres, fin du mois", () => {
  assert.equal(normaliserMois("2027-01"), "2027-01");
  assert.equal(normaliserMois("2027 1"), "2027-01");
  assert.equal(normaliserMois("202701"), "2027-01");
  assert.equal(normaliserMois("01/2027"), "2027-01");
  assert.equal(normaliserMois("2027-13"), "");
  assert.equal(normaliserMois("2027-01-15"), "");
  assert.equal(moisEnLettres("2027-01"), "janvier 2027");
  assert.equal(finDuMois("2027-02"), "2027-02-28");
  assert.equal(finDuMois("2028-02"), "2028-02-29");
  const champ = htmlChampDate({ id: "exp", nom: "expiration", precision: "mois", facultatif: true });
  assert.match(champ, /placeholder="AAAA-MM"/);
  assert.match(champ, /maxlength="7"/);
  assert.match(champ, /data-date-precision="mois"/);
  assert.match(champ, /Format : AAAA-MM</);
  assert.match(champ, /aria-label="Choisir le mois"/);
});

test("mois : le nom et le chiffre ensemble, comme sur la carte (« 2032 04 »)", () => {
  assert.equal(moisAvecChiffre("2032-04"), "avril 2032 (2032-04)");
  assert.equal(moisAvecChiffre("2032-13"), "");
  assert.equal(moisAvecChiffre(""), "");
});
