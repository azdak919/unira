/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Où sont les données » : chaque domaine externe du code servi, de la politique de sécurité
   du contenu et des fonctions Pages doit être nommé dans cette section, dans la politique
   (brouillon et page générée) et dans l’EFVP. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const lire = (chemin) => readFileSync(join(RACINE, chemin), "utf8");

// Ce qui est servi au navigateur ou tourne chez Cloudflare.
const DOSSIERS = ["js", "functions", "css", "vendor", "licences", "confidentialite", "conditions"];
const FICHIERS = ["index.html", "sw.js", "manifest.webmanifest", "_headers"];
const EXTENSIONS = /\.(m?js|html|css|webmanifest|json)$/;

// Domaines qui ne reçoivent rien : espaces de noms, exemples, adresses internes.
const IGNORES = new Set(["w3.org", "localhost", "rejeu.unira.interne", "unira.invalid", "unira.le-radar.ca", "visio.unira.ca"]);
const ignore = (domaine) => IGNORES.has(domaine) || /(^|\.)exemple$/.test(domaine) || /\.invalid$/.test(domaine) || /^\d+\.\d+\.\d+\.\d+$/.test(domaine);

function fichiers(dossier) {
  const chemin = join(RACINE, dossier);
  try { if (!statSync(chemin).isDirectory()) return []; } catch { return []; }
  return readdirSync(chemin, { recursive: true })
    .map((nom) => join(dossier, String(nom)))
    .filter((nom) => EXTENSIONS.test(nom))
    .filter((nom) => { try { return statSync(join(RACINE, nom)).isFile(); } catch { return false; } });
}

export function domainesExternes() {
  const trouves = new Map();
  const liste = [...DOSSIERS.flatMap(fichiers), ...FICHIERS.filter((f) => { try { return statSync(join(RACINE, f)).isFile(); } catch { return false; } })];
  for (const fichier of liste) {
    const texte = readFileSync(join(RACINE, fichier), "utf8");
    for (const m of texte.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
      const domaine = m[1].toLowerCase().replace(/\.$/, "");
      if (ignore(domaine)) continue;
      if (!trouves.has(domaine)) trouves.set(domaine, new Set());
      trouves.get(domaine).add(relative(".", fichier));
    }
    // Politique de sécurité du contenu : une source qui est un hôte (hors 'self', data:, blob:…).
    for (const csp of texte.matchAll(/(?:default|script|style|img|connect|font|media|worker|frame|child|object|manifest|form-action|base-uri)[^"'`\n]*?-src[^"'`\n]*|form-action [^"'`\n]*/gi)) {
      for (const hote of csp[0].matchAll(/(?:https?:)?\/\/([a-z0-9.*-]+\.[a-z]{2,})|\b([a-z0-9-]+\.)+(?:com|org|net|io|ca|dev)\b/gi)) {
        const domaine = (hote[1] || hote[0]).toLowerCase().replace(/^\*\./, "");
        if (ignore(domaine)) continue;
        if (!trouves.has(domaine)) trouves.set(domaine, new Set());
        trouves.get(domaine).add(`${fichier} (CSP)`);
      }
    }
  }
  return trouves;
}

function section(texte, debut, fin) {
  const a = texte.indexOf(debut);
  assert.ok(a >= 0, `section « ${debut} » introuvable`);
  const b = texte.indexOf(fin, a + debut.length);
  return texte.slice(a, b < 0 ? undefined : b);
}

const DOCUMENTS = [
  ["politique (brouillon)", () => section(lire("docs/juridique/politique-confidentialite.md"), "### 5.1 Où sont les données", "\nAvant tout transfert hors du Québec")],
  ["politique (page générée)", () => section(lire("confidentialite/index.html"), "<h3>5.1 Où sont les données</h3>", "Avant tout transfert hors du Québec")],
  ["EFVP (brouillon)", () => section(lire("docs/efvp-brouillon.md"), "### 5.2 Où sont les données", "**Évaluation (art. 17)**")],
];

test("chaque domaine externe du code, de la CSP et des fonctions est nommé dans « Où sont les données »", () => {
  const domaines = domainesExternes();
  assert.ok(domaines.size > 10, "l’audit trouve bien des domaines");
  for (const [nom, extraire] of DOCUMENTS) {
    const texte = extraire();
    const manquants = [...domaines].filter(([domaine]) => !texte.includes(`\`${domaine}\``) && !texte.includes(`<code>${domaine}</code>`)).map(([domaine, ou]) => `${domaine} (${[...ou].join(", ")})`);
    assert.deepEqual(manquants, [], `${nom} : domaines absents de « Où sont les données »`);
  }
});

test("« Où sont les données » a les trois rubriques, et une rubrique vide dit « Aucun pour l’instant »", () => {
  for (const [nom, extraire] of DOCUMENTS) {
    const texte = extraire();
    const rubriques = ["**Au Québec**", "**Ailleurs au Canada**", "**À l’extérieur du Canada**"];
    const formes = (r) => [r, `<strong>${r.replaceAll("**", "")}</strong>`];
    for (const rubrique of rubriques) assert.ok(formes(rubrique).some((f) => texte.includes(f)), `${nom} : ${rubrique}`);
    const ordre = rubriques.map((r) => Math.max(...formes(r).map((f) => texte.includes(f) ? texte.indexOf(f) : -1)));
    assert.deepEqual([...ordre].sort((x, y) => x - y), ordre, `${nom} : ordre des rubriques`);
    const canada = texte.slice(ordre[1], ordre[2]);
    assert.match(canada, /Aucun pour l’instant\./, `${nom} : rubrique « Ailleurs au Canada » vide, donc « Aucun pour l’instant »`);
  }
});

test("la politique et l’EFVP disent la même liste", () => {
  const normaliser = (texte) => texte.replace(/<\/(p|li|h3|ul)>/g, "\n").replace(/<[^>]+>/g, "").replace(/\*\*/g, "").replace(/`/g, "").replace(/&#8209;|&nbsp;/g, "").split("\n").map((l) => l.trim().replace(/^- /, "")).filter(Boolean).join("\n");
  const politique = normaliser(DOCUMENTS[0][1]());
  const page = normaliser(DOCUMENTS[1][1]());
  const efvp = normaliser(DOCUMENTS[2][1]());
  const depuis = (t) => t.slice(t.indexOf("Au Québec"));
  assert.equal(depuis(page), depuis(politique));
  assert.equal(depuis(efvp), depuis(politique));
});
