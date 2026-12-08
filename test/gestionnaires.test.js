/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Scanne le HTML et les gabarits : chaque champ doit porter les attributs
   qui écartent les gestionnaires de mots de passe. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { htmlEspaceAdmin } from "../functions/lib/admin-page.js";
import { htmlConnexion, htmlNip } from "../functions/lib/pages.js";
import {
  ATTRIBUTS_EXIGES,
  SANS_GESTIONNAIRE,
  TYPES_HORS_CHAMP,
  appliquerAuChamp,
  appliquerAuxChamps,
  champAProteger,
} from "../js/gestionnaires.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const IGNORER_DOSSIERS = new Set([
  ".git",
  "vendor",
  "node_modules",
  "artifacts",
  "test",
  "e2e",
  "scripts",
]);
const EXTENSIONS = new Set([".js", ".mjs", ".html"]);
const BALISE = /<(input|textarea|select|form)\b([^>]*)>/gi;

function fichiersSources(dossier = RACINE) {
  const sortie = [];
  for (const nom of readdirSync(dossier)) {
    if (IGNORER_DOSSIERS.has(nom)) continue;
    const chemin = join(dossier, nom);
    const info = statSync(chemin);
    if (info.isDirectory()) sortie.push(...fichiersSources(chemin));
    // Fichier généré (paquet classique intégré) : copie des sources déjà vérifiées.
    else if (chemin.endsWith("functions/lib/paquet-integre.js")) continue;
    else if (EXTENSIONS.has(extname(nom))) sortie.push(chemin);
  }
  return sortie;
}

function typeDuChamp(nom, attributs) {
  const type = attributs.match(/\btype\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (type) return (type[1] || type[2]).toLowerCase();
  if (nom === "textarea" || nom === "select" || nom === "form") return nom;
  return "text";
}

function aLesAttributs(attributs) {
  if (attributs.includes("SANS_GESTIONNAIRE") || attributs.includes("CHAMP_PRENOM") || attributs.includes("CHAMP_NOM_FAMILLE")) return true;
  for (const [nom, valeur] of ATTRIBUTS_EXIGES) {
    if (valeur == null) {
      if (!new RegExp(`(?:^|\\s)${nom}(?:\\s|=|>|$)`).test(attributs)) return false;
    } else if (!new RegExp(`${nom}\\s*=\\s*["']${valeur}["']`).test(attributs)) {
      return false;
    }
  }
  return true;
}

function sansCommentaires(texte, chemin) {
  if (chemin.endsWith(".html")) return texte.replace(/<!--[\s\S]*?-->/g, "");
  return texte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function gabarits(texte, chemin) {
  if (chemin.endsWith(".html")) return [texte];
  const morceaux = [];
  let i = 0;
  while (i < texte.length) {
    if (texte[i] === "`") {
      let j = i + 1;
      let profondeur = 0;
      while (j < texte.length) {
        if (texte[j] === "\\") { j += 2; continue; }
        if (profondeur === 0 && texte[j] === "`") break;
        if (texte[j] === "$" && texte[j + 1] === "{") { profondeur += 1; j += 2; continue; }
        if (profondeur && texte[j] === "{") { profondeur += 1; j += 1; continue; }
        if (profondeur && texte[j] === "}") { profondeur -= 1; j += 1; continue; }
        j += 1;
      }
      morceaux.push(texte.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    i += 1;
  }
  return morceaux;
}

function champsDuTexte(texte, chemin) {
  const champs = [];
  const source = sansCommentaires(texte, chemin);
  for (const morceau of gabarits(source, chemin)) {
  for (const correspondance of morceau.matchAll(BALISE)) {
    const [brut, nom, attributs] = correspondance;
    const type = typeDuChamp(nom.toLowerCase(), attributs);
    if (TYPES_HORS_CHAMP.has(type)) continue;
    champs.push({
      chemin,
      ligne: texte.slice(0, correspondance.index).split("\n").length,
      nom: nom.toLowerCase(),
      type,
      attributs,
      brut: brut.replace(/\s+/g, " "),
    });
  }
  }
  return champs;
}

function balise(html, identifiant) {
  const motif = new RegExp(`<(?:input|textarea|select|form)\\b[^>]*\\bid="${identifiant}"[^>]*>`, "i");
  return html.match(motif)?.[0] || "";
}

test("SANS_GESTIONNAIRE contient tous les attributs officiels", () => {
  assert.equal(
    SANS_GESTIONNAIRE,
    `autocomplete="off" data-bwignore="true" data-1p-ignore data-op-ignore data-lpignore="true" data-form-type="other"`,
  );
});

test("chaque champ des gabarits et du HTML porte les attributs anti-gestionnaires", () => {
  const manques = [];
  for (const chemin of fichiersSources()) {
    const texte = readFileSync(chemin, "utf8");
    for (const champ of champsDuTexte(texte, chemin)) {
      if (!aLesAttributs(champ.attributs)) {
        manques.push(`${chemin.replace(`${RACINE}/`, "")}:${champ.ligne} ${champ.brut}`);
      }
    }
  }
  assert.deepEqual(manques, [], manques.join("\n"));
});

test("les champs NIP ne sont plus de type password", () => {
  const index = readFileSync(join(RACINE, "index.html"), "utf8");
  const creation = index.match(/<input[^>]*id="nip-creation-champ"[^>]*>/)?.[0] || "";
  assert.match(creation, /type="text"/);
  assert.doesNotMatch(creation, /type="password"/);
  assert.match(creation, /inputmode="numeric"/);
  assert.match(creation, /data-bwignore="true"/);

  const nip = htmlNip({ espace: "membre" });
  const champ = nip.match(/<input[^>]*id="nip"[^>]*>/)?.[0] || "";
  assert.match(champ, /type="text"/);
  assert.doesNotMatch(champ, /type="password"/);
  assert.match(champ, /inputmode="numeric"/);
  assert.match(champ, /autocomplete="off"/);
  assert.match(champ, /data-bwignore="true"/);
  assert.doesNotMatch(nip, /<input[^>]*type="password"/);
});

test("la connexion et la demande de compte n’invitent plus le remplissage des identifiants", () => {
  const page = htmlConnexion({});
  for (const id of ["identifiant-connexion", "mot-connexion", "formulaire-connexion"]) {
    const champ = balise(page, id);
    assert.ok(champ, id);
    assert.match(champ, /autocomplete="off"/);
    assert.match(champ, /data-bwignore="true"/);
    assert.match(champ, /data-1p-ignore/);
    assert.match(champ, /data-lpignore="true"/);
    assert.match(champ, /data-form-type="other"/);
  }
  assert.doesNotMatch(page, /autocomplete="username"/);
  assert.doesNotMatch(page, /autocomplete="current-password"/);
  assert.doesNotMatch(page, /autocomplete="new-password"/);
  assert.doesNotMatch(page, /autocomplete="name"/);
  assert.match(page, /<body[^>]*data-1p-ignore/);

  const demande = htmlConnexion({ vue: "demande" });
  for (const id of ["mot-demande", "confirmation-demande", "formulaire-demande"]) {
    const champ = balise(demande, id);
    assert.ok(champ, id);
    assert.match(champ, /autocomplete="off"/);
  }
  assert.match(balise(demande, "prenom-demande"), /autocomplete="given-name"/);
  assert.match(balise(demande, "nom-famille-demande"), /autocomplete="family-name"/);
  assert.doesNotMatch(demande, /autocomplete="name"/);

  const admin = htmlEspaceAdmin({});
  assert.match(admin, /data-lpignore="true"/);
  assert.match(admin, /autocomplete="off"/);
  assert.doesNotMatch(admin, /autocomplete="current-password"/);
});

test("les types hors champ restent ignorés, et le module exporte les fonctions de pose", () => {
  assert.equal(TYPES_HORS_CHAMP.has("checkbox"), true);
  assert.equal(TYPES_HORS_CHAMP.has("hidden"), true);
  assert.equal(TYPES_HORS_CHAMP.has("password"), false);
  assert.equal(TYPES_HORS_CHAMP.has("text"), false);
  assert.equal(typeof champAProteger, "function");
  assert.equal(typeof appliquerAuChamp, "function");
  assert.equal(typeof appliquerAuxChamps, "function");
});
