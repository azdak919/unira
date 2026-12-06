/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Garde-fous de la retouche visuelle (passe « unslop ») : deux graisses, pas de
   libellés en capitales espacées, espacements sur la grille de 4 px, prune réservé. */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const feuilles = { css: lire("css/unira.css"), connexion: lire("functions/lib/pages.js"), admin: lire("functions/lib/admin-page.js") };

test("deux graisses seulement : 400 et 600 (la police 700 n’est plus livrée)", () => {
  for (const [nom, texte] of Object.entries(feuilles)) {
    const graisses = new Set([...texte.matchAll(/font-weight:\s*(\w+)/g)].map((m) => m[1]));
    assert.deepEqual([...graisses].sort(), ["400", "600"], nom);
    assert.doesNotMatch(texte, /inter-latin-700/, nom);
  }
  assert.equal(existsSync(new URL("../fonts/inter-latin-700-normal.woff2", import.meta.url)), false);
});

test("pas de libellé d’interface en capitales (seules les cartes d’identité imitées en gardent)", () => {
  const lignes = feuilles.css.split("\n").filter((l) => /uppercase/.test(l));
  assert.ok(lignes.every((l) => /plastique|certificat/.test(l)), lignes.join("\n"));
  assert.doesNotMatch(feuilles.connexion + feuilles.admin, /uppercase/);
});

test("marges, retraits et écarts en rem tombent sur la grille de 4 px (pas de 2 px toléré)", () => {
  for (const [nom, texte] of Object.entries(feuilles)) {
    for (const m of texte.matchAll(/\b(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:([^;{}]*)/g)) {
      for (const v of m[1].matchAll(/(?<![\w.-])(\d*\.?\d+)rem\b/g)) {
        assert.equal((Number(v[1]) * 8) % 1, 0, `${nom} : ${m[0].trim()}`);
      }
    }
  }
});

test("la connexion n’a plus de cercles décoratifs, et le prune reste au bouton d’envoi", () => {
  assert.doesNotMatch(feuilles.connexion, /radial-gradient|body::before|body::after/);
  assert.match(feuilles.connexion, /\.onglets button\[aria-selected="true"\] \{\s*background: color-mix\(in srgb, var\(--foreground\) 10%, var\(--muted\)\);/);
  assert.match(feuilles.connexion, /--marque-couleur: #f0c4e4;/);
});

test("compteurs du menu discrets, horloge sans pastille, titres de cartes en texte principal", () => {
  assert.match(feuilles.css, /\.nav-badge \{[^}]*background: var\(--muted\);[^}]*color: var\(--foreground\);/);
  assert.match(feuilles.css, /\.admin-nav a\[aria-current="page"\] \.nav-badge \{\s*background: var\(--prune\);/);
  assert.match(feuilles.css, /\.calendrier-horloge \{[^}]*color: var\(--muted-foreground\);/);
  assert.doesNotMatch(feuilles.css, /\.calendrier-horloge \{[^}]*background:/);
  assert.match(feuilles.css, /#admin-main \.billet-carte h3 a\.nom-lien:link/);
});
