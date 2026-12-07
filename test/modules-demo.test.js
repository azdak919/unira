/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Modules de démonstration : registre unique, cases d’administration et masquage. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { htmlEspaceAdmin } from "../functions/lib/admin-page.js";
import { REGLAGES_DEFAUT, decrireChangements, normaliserSaisie, reglagesPublics } from "../functions/lib/reglages.js";
import { MODULES_ACCES } from "../js/acces-modules.js";
import { htmlAccesCouverts } from "../js/choix.js";
import {
  MODULES_APP,
  MODULES_DESACTIVABLES,
  MODULES_EXCLUS,
  NAV,
  cleReglage,
  trouverModule,
} from "../js/modules-app.js";
import {
  avisModule,
  moduleActif,
  navigationVisible,
  normaliserReglagesPublics,
  ongletsPapiersVisibles,
  reglagesDemoParDefaut,
  vueVisible,
} from "../js/reglages-demo.js";

const LIBELLES_DESACTIVABLES = MODULES_DESACTIVABLES.map((module) => module.libelle);

test("le registre alimente les menus et les cases d’administration", () => {
  const idsAdmin = MODULES_DESACTIVABLES.map((module) => module.id);
  assert.ok(idsAdmin.includes("telephone"));
  assert.ok(idsAdmin.includes("agenda"));
  assert.ok(idsAdmin.includes("courrier"));
  assert.ok(idsAdmin.includes("ressources"));
  assert.ok(idsAdmin.includes("support"));
  assert.ok(idsAdmin.includes("demarches"));
  assert.ok(idsAdmin.includes("parcours"));
  assert.ok(idsAdmin.includes("courriel"));
  assert.ok(idsAdmin.includes("textos"));
  assert.ok(idsAdmin.includes("documents"));
  assert.ok(idsAdmin.includes("formulaires"));
  assert.ok(idsAdmin.includes("acces"));
  assert.ok(!idsAdmin.includes("notes"));
  assert.ok(!idsAdmin.includes("accueil"));
  assert.ok(!idsAdmin.includes("tableau"));
  assert.ok(!idsAdmin.includes("papiers"));

  const idsMenuMembre = NAV.membre.map(([id]) => id);
  const idsMenuIntervenant = NAV.intervenant.map(([id]) => id);
  for (const id of [...idsMenuMembre, ...idsMenuIntervenant]) {
    const module = MODULES_APP.find((entree) => entree.id === id);
    assert.ok(module, `le menu ${id} doit figurer au registre`);
    if (module.desactivable || module.retireEnCours || !module.desactivable) {
      assert.equal(module.id, id);
    }
  }
  for (const exclus of MODULES_EXCLUS) {
    assert.ok(exclus.motif, `${exclus.id} exclu sans motif`);
  }
  assert.deepEqual(NAV.membre.map(([id]) => id), [
    "accueil", "agenda", "courriel", "textos", "telephone", "papiers", "demarches", "actions", "parcours", "acces", "ressources", "support",
  ]);
  assert.deepEqual(NAV.intervenant.map(([id]) => id), [
    "tableau", "formulaires", "ressources", "support",
  ]);
});

test("la page d’administration construit les cases depuis le registre, sans texte explicatif", () => {
  const html = htmlEspaceAdmin({ session: { csrf: "jeton-essai" }, onglet: "reglages", reglages: REGLAGES_DEFAUT });
  assert.match(html, /Modules de démonstration/);
  for (const libelle of LIBELLES_DESACTIVABLES) {
    const cle = cleReglage(MODULES_DESACTIVABLES.find((module) => module.libelle === libelle).id);
    assert.match(html, new RegExp(`name="${cle}"`));
    assert.match(html, new RegExp(`>${libelle}<`));
  }
  assert.match(html, /name="module_telephone"/);
  assert.match(html, /<md-switch name="module_telephone" value="1" touch-target="wrapper"/);
  assert.match(html, />Téléphone</);
  assert.match(html, />Coffre-fort</);
  assert.match(html, />Ressources</);
  assert.match(html, /class="grille-reglages"/);
  assert.doesNotMatch(html, /<label class="choix"/);
  assert.doesNotMatch(html, /name="module_notes"/);
  assert.doesNotMatch(html, />Notes</);
  assert.doesNotMatch(html, /Courriel et messagerie texte/);
  assert.doesNotMatch(html, /Le rétablissement efface le bandeau/);
  assert.doesNotMatch(html, /réaffiche les modules/);
  assert.doesNotMatch(html, /charles@tison\.pro/);
  const bloc = html.match(/<fieldset>[\s\S]*?<legend>Modules de démonstration<\/legend>([\s\S]*?)<\/fieldset>/);
  assert.ok(bloc, "le fieldset des modules est présent");
  assert.doesNotMatch(bloc[1], /<small class="aide">/);
});

test("décocher un module le masque dans les menus, les onglets, l’accueil et les accès partagés", () => {
  const sansTelephone = { ...reglagesDemoParDefaut(), telephone: false };
  const navigation = navigationVisible(NAV.membre, sansTelephone).map(([vue]) => vue);
  assert.ok(navigation.includes("courriel"));
  assert.ok(navigation.includes("textos"));
  assert.ok(!navigation.includes("telephone"));
  assert.equal(avisModule("messages", sansTelephone, "telephone"), "Ce module est masqué.");
  assert.equal(avisModule("messages", sansTelephone, "courriel"), "");

  const sansMessagerie = { ...reglagesDemoParDefaut(), messagerie: false };
  assert.deepEqual(
    navigationVisible(NAV.membre, sansMessagerie).map(([vue]) => vue),
    ["accueil", "agenda", "papiers", "demarches", "actions", "parcours", "acces", "ressources", "support"],
  );

  const sansPapiers = { ...reglagesDemoParDefaut(), documents: false, courrier: false, formulaires: false };
  assert.ok(!navigationVisible(NAV.membre, sansPapiers).map(([vue]) => vue).includes("papiers"));
  assert.deepEqual(
    ongletsPapiersVisibles([{ id: "documents" }, { id: "courrier" }, { id: "formulaires" }, { id: "courriel" }], sansPapiers).map((onglet) => onglet.id),
    ["courriel"],
  );

  assert.ok(!vueVisible("ressources", { ...reglagesDemoParDefaut(), ressources: false }));
  assert.ok(!vueVisible("support", { ...reglagesDemoParDefaut(), support: false }));
  assert.ok(!vueVisible("agenda", { ...reglagesDemoParDefaut(), agenda: false }));
  assert.ok(!vueVisible("personnes", { ...reglagesDemoParDefaut(), demarches: false }, "demarches"));
  assert.ok(vueVisible("personnes", { ...reglagesDemoParDefaut(), demarches: false }));
  assert.ok(vueVisible("accueil", { ...reglagesDemoParDefaut(), support: false }));
  assert.ok(vueVisible("tableau", { ...reglagesDemoParDefaut(), agenda: false }));

  const cases = htmlAccesCouverts({
    nom: "acces",
    legende: "Modules",
    reglages: { ...reglagesDemoParDefaut(), telephone: false, documents: false },
  });
  assert.doesNotMatch(cases, /value="telephone"/);
  assert.doesNotMatch(cases, /value="coffre"/);
  assert.match(cases, /value="courriel"/);
  assert.match(cases, /value="agenda"/);
  const tous = htmlAccesCouverts({ nom: "acces", legende: "Modules" });
  for (const [id] of MODULES_ACCES) assert.match(tous, new RegExp(`value="${id}"`));
});

test("un réglage antérieur « messagerie » éteinte masque encore courriel, textos et téléphone", () => {
  const publics = reglagesPublics({
    ...REGLAGES_DEFAUT,
    module_messagerie: "0",
  });
  // Sans les nouvelles clés en base, l’héritage s’applique à la lecture fusionnée, pas à cet objet partiel.
  const lus = normaliserReglagesPublics({
    modules: {
      messagerie: false,
      documents: true,
      demandes: true,
      formulaires: true,
    },
  });
  assert.equal(lus.courriel, false);
  assert.equal(lus.textos, false);
  assert.equal(lus.telephone, false);
  assert.equal(lus.messagerie, false);
  assert.equal(lus.documents, true);
  assert.equal(moduleActif("telephone", lus), false);
  assert.equal(moduleActif("courriel", lus), false);
  assert.equal(publics.modules.messagerie, true); // objet partiel sans héritage : les clés nouvelles restent à 1
});

test("la saisie des cases écrit chaque module et garde les clés héritées alignées", () => {
  const formulaire = new URLSearchParams({
    module_courriel: "1",
    module_agenda: "1",
    module_documents: "1",
  });
  const valeurs = normaliserSaisie(formulaire);
  assert.equal(valeurs.module_courriel, "1");
  assert.equal(valeurs.module_textos, "0");
  assert.equal(valeurs.module_telephone, "0");
  assert.equal(valeurs.module_messagerie, "1");
  assert.equal(valeurs.module_acces, "0");
  assert.equal(valeurs.module_demandes, "0");
  assert.equal(valeurs.module_agenda, "1");
  const phrases = decrireChangements(REGLAGES_DEFAUT, valeurs);
  assert.ok(phrases.includes("Masqué : Téléphone"));
  assert.ok(phrases.includes("Masqué : Messagerie texte"));
  assert.ok(!phrases.includes("Masqué : Courriel"));
  assert.ok(!phrases.includes("Masqué : Agenda"));
});

test("les modules exclus ne sont pas désactivables, avec un motif", () => {
  const ids = MODULES_EXCLUS.map((module) => module.id);
  assert.ok(ids.includes("accueil"));
  assert.ok(ids.includes("tableau"));
  assert.ok(ids.includes("notes"));
  assert.ok(ids.includes("papiers"));
  assert.match(MODULES_EXCLUS.find((module) => module.id === "accueil").motif, /point d’entrée/);
  assert.match(MODULES_EXCLUS.find((module) => module.id === "notes").motif, /retiré de l’interface/);
});

test("Ressources : le module garde son ancienne adresse « pres » en redirection", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /morceau === "pres"[^\n]*\n[^\n]*\n[^\n]*"ressources"/);
  assert.doesNotMatch(app, /Près d’ici/, "plus aucun libellé « Près d’ici » dans l’application");
  assert.equal(trouverModule("ressources")?.libelle, "Ressources");
});
