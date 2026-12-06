import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { genererToutes, versHtml } from "../scripts/generer-pages-legales.mjs";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

const DOCUMENTS = [
  "docs/juridique/politique-confidentialite.md",
  "docs/juridique/conditions-utilisation.md",
  "docs/juridique/politique-incidents.md",
  "docs/juridique/registre-incidents.md",
  "docs/juridique/politique-gouvernance-rp.md",
];


const RACINE_DEPOT = fileURLToPath(new URL("..", import.meta.url));
const IGNORER = new Set([".git", "node_modules"]);
const BINAIRE = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".zip", ".gz", ".wasm", ".mp3", ".mp4", ".webm"]);

function fichiersPublies(dossier, acc = []) {
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    if (IGNORER.has(entree.name)) continue;
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) fichiersPublies(chemin, acc);
    else if (!BINAIRE.has(extname(entree.name).toLowerCase())) acc.push(chemin);
  }
  return acc;
}

test("aucun courriel tison.pro dans le répertoire publié", () => {
  for (const chemin of fichiersPublies(RACINE_DEPOT)) {
    const rel = relative(RACINE_DEPOT, chemin);
    let texte;
    try { texte = readFileSync(chemin, "utf8"); } catch { continue; }
    // Tests et parcours : le domaine n’apparaît que comme motif d’absence, jamais comme adresse.
    if (/^(test|e2e)\//.test(rel)) {
      assert.doesNotMatch(texte, /charles@tison\.pro/i, rel);
      continue;
    }
    assert.doesNotMatch(texte, /tison\.pro/i, rel);
  }
});

test("les cinq documents juridiques existent, sont marqués brouillon et laissent un champ pour le responsable", () => {
  for (const chemin of DOCUMENTS) {
    assert.ok(existsSync(new URL(`../${chemin}`, import.meta.url)), chemin);
    const texte = lire(chemin);
    assert.match(texte, /\*\*Brouillon à valider\.\*\*/, chemin);
    assert.match(texte, /À COMPLÉTER/, chemin);
  }
  for (const chemin of ["docs/juridique/politique-confidentialite.md", "docs/juridique/politique-gouvernance-rp.md", "docs/juridique/politique-incidents.md"]) {
    assert.match(lire(chemin), /responsable de la protection des renseignements personnels[^\n]*\*\*\[À COMPLÉTER|\*\*\[À COMPLÉTER : titre, nom/i, chemin);
  }
});

test("la politique de gouvernance couvre ce que l’art. 3.2 exige : conservation et destruction, rôles, plaintes", () => {
  const texte = lire("docs/juridique/politique-gouvernance-rp.md");
  for (const titre of [/## 2\. Rôles et responsabilités/, /### 3\.4 Conservation/, /### 3\.5 Destruction/, /## 7\. Traitement des plaintes/]) assert.match(texte, titre);
  assert.match(texte, /approuvée par le responsable|approuvée par le RPRP|Approuvée par le RPRP/i);
});

test("la politique d’incidents suit les art. 3.5 à 3.8 et le règlement : évaluation, avis, registre de 5 ans", () => {
  const texte = lire("docs/juridique/politique-incidents.md");
  for (const exigence of [/art\. 3\.6/, /art\. 3\.7/, /préjudice sérieux/, /Commission d’accès à l’information/, /art\. 3\.8/, /au moins 5 ans/, /avec diligence/]) assert.match(texte, exigence);
  const registre = lire("docs/juridique/registre-incidents.md");
  for (let numero = 1; numero <= 8; numero += 1) assert.match(registre, new RegExp(`${numero}\\. `), `champ ${numero}`);
  assert.match(registre, /au moins 5 ans/);
});

test("les pages publiques /confidentialite/ et /conditions/ viennent des brouillons et sont à jour", () => {
  for (const page of genererToutes()) {
    assert.equal(lire(page.sortie), page.html, `${page.sortie} : relancer node scripts/generer-pages-legales.mjs`);
    assert.doesNotMatch(page.html, /<script|https:\/\/fonts\./);
    assert.match(page.html, /<aside class="brouillon">/);
  }
  const confidentialite = lire("confidentialite/index.html");
  for (const rubrique of ["Qui est responsable", "Ce que la démo recueille", "Où les renseignements sont conservés", "Vos droits", "Plaintes et recours", "14 ans et plus"]) assert.ok(confidentialite.includes(rubrique), rubrique);
});

test("le convertisseur échappe le HTML et garde les liens, tableaux et listes", () => {
  const { corps } = versHtml("# Titre <b>\n\nUn **gras** et [lien](https://exemple.ca/a_b).\n\n- un\n- deux\n\n| A | B |\n| --- | --- |\n| 1 | <i>2</i> |\n");
  assert.match(corps, /<h1>Titre &lt;b&gt;<\/h1>/);
  assert.match(corps, /<strong>gras<\/strong>/);
  assert.match(corps, /<a href="https:\/\/exemple\.ca\/a_b">lien<\/a>/);
  assert.match(corps, /<ul><li>un<\/li><li>deux<\/li><\/ul>/);
  assert.match(corps, /<td>&lt;i&gt;2&lt;\/i&gt;<\/td>/);
});

test("la politique de confidentialité et les conditions se lisent sans session ; le reste reste fermé", async () => {
  for (const chemin of ["/confidentialite/", "/confidentialite", "/confidentialite/index.html", "/conditions/", "/conditions", "/conditions/index.html"]) {
    let suivi = false;
    const reponse = await onRequest({
      request: new Request(`https://unira.exemple${chemin}`),
      env,
      next: async () => { suivi = true; return new Response("page", { headers: { "Content-Type": "text/html; charset=utf-8" } }); },
    });
    assert.equal(reponse.status, 200, chemin);
    assert.equal(suivi, true, chemin);
  }
  const ferme = await onRequest({ request: new Request("https://unira.exemple/docs/juridique/registre-incidents.md"), env, next: async () => new Response("x") });
  assert.notEqual(ferme.status, 200);
  const traversee = await onRequest({ request: new Request("https://unira.exemple/confidentialite/../index.html", { headers: { Accept: "text/html" } }), env, next: async () => new Response("x") });
  assert.notEqual(traversee.status, 200);
});

test("les liens vers la confidentialité et les conditions sont dans le pied de la connexion et de l’application", () => {
  const index = lire("index.html");
  assert.equal((index.match(/href="\/confidentialite\/"/g) || []).length, 2);
  assert.equal((index.match(/href="\/conditions\/"/g) || []).length, 2);
  const pages = lire("functions/lib/pages.js");
  assert.match(pages, /<a href="\/confidentialite\/">Confidentialité<\/a> · <a href="\/conditions\/">Conditions<\/a>/);
});
