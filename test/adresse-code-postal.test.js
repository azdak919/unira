/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adresse : un champ par valeur (rue, ville, code postal), écrite selon Postes Canada. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { FORMAT_CODE_POSTAL, htmlLigneAdresse, lignesAdresse } from "../js/texte.js";
import { renduAttestation, renduAttestationResidence } from "../js/specimens.js";
import { completerAdresses, personnesInitiales } from "../js/store.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("chaque adresse d’usager et d’organisme a une rue, une ville et un code postal distincts, au bon format", () => {
  for (const personne of scenario.personnes) {
    assert.ok(personne.adresse && !personne.adresse.includes("Québec"), `${personne.id} : la rue seule dans « adresse »`);
    assert.equal(typeof personne.ville, "string", `${personne.id} : ville`);
    assert.ok(personne.ville, `${personne.id} : ville renseignée`);
    assert.match(personne.codePostal, FORMAT_CODE_POSTAL, `${personne.id} : code postal`);
  }
  assert.ok(scenario.organisme.adresse && scenario.organisme.ville);
  assert.match(scenario.organisme.codePostal, FORMAT_CODE_POSTAL);
});

test("la deuxième ligne se lit « Ville (Québec)  Code postal », et la copie le contient", () => {
  const mathieu = scenario.personnes.find((p) => p.id === scenario.membreDemo);
  assert.deepEqual(lignesAdresse(mathieu), ["120, rue des Berges, app. U-1042", "Québec (Québec)  G1R 4S7"]);
  assert.match(htmlLigneAdresse("Québec (Québec)  G1R 4S7"), /\(Québec\)\u00a0\u00a0G1R\u00a04S7$/);
  // « Copier l’adresse » prend les mêmes lignes
  assert.match(app, /const texte = \[nomComplet\(personne\), \.\.\.lignesAdresse\(personne\)\]\.join\("\\n"\)/);
});

test("les attestations et le courriel d’adresse portent le code postal", () => {
  const mathieu = personnesInitiales(scenario).find((p) => p.id === scenario.membreDemo);
  assert.match(renduAttestation(mathieu, scenario.aujourdhui), /G1R\u00a04S7/);
  assert.match(renduAttestationResidence(mathieu, scenario.aujourdhui), /G1R\u00a04S7/);
  const courriel = mathieu.courriels.find((c) => c.id === "courriel-adresse");
  assert.match(courriel.texte, /Québec \(Québec\)  G1R 4S7/);
});

test("une adresse gardée dans l’ancienne forme reçoit rue, ville et code postal du scénario", () => {
  const ancienne = [{ id: "mathieu", adresse: "120, rue des Berges, Québec" }];
  const [personne] = completerAdresses(ancienne, scenario);
  assert.equal(personne.adresse, "120, rue des Berges");
  assert.equal(personne.ville, "Québec");
  assert.equal(personne.codePostal, "G1R 4S7");
  assert.deepEqual(completerAdresses([personne], scenario)[0], personne, "idempotent");
});

test("la phrase de renouvellement est tutoyée, sur deux lignes qui se replient", () => {
  assert.doesNotMatch(app, /Un rappel vous sera envoyé/);
  assert.match(app, /On t’envoie un rappel/);
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /\.courrier-adresse \.meta \{[^}]*overflow-wrap: anywhere/);
});
