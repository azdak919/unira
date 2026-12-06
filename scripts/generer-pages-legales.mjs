#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Génère les pages publiques /confidentialite/ et /conditions/ à partir des brouillons
   docs/juridique/*.md : une seule source, aucun écart entre le document et la page.
   Sous-ensemble de Markdown : titres, citation, paragraphes, listes, tableaux, gras, code, liens.
   Usage : node scripts/generer-pages-legales.mjs          (écrit les pages)
           node scripts/generer-pages-legales.mjs --verifier   (échoue si une page n’est pas à jour) */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
export const PAGES = [
  { source: "docs/juridique/politique-confidentialite.md", sortie: "confidentialite/index.html", titre: "Politique de confidentialité" },
  { source: "docs/juridique/conditions-utilisation.md", sortie: "conditions/index.html", titre: "Conditions d’utilisation" },
];

const echapper = (texte) => String(texte).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function enLigne(texte) {
  let sortie = echapper(texte);
  sortie = sortie.replace(/`([^`]+)`/g, "<code>$1</code>");
  sortie = sortie.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  sortie = sortie.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, libelle, lien) => `<a href="${lien.replace(/&amp;/g, "&amp;")}">${libelle}</a>`);
  return sortie;
}

function cellules(ligne) {
  return ligne.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

export function versHtml(markdown) {
  const lignes = markdown.replace(/\r/g, "").split("\n");
  const blocs = [];
  let titre = "";
  for (let i = 0; i < lignes.length; i += 1) {
    const ligne = lignes[i];
    if (!ligne.trim()) continue;
    let m;
    if ((m = /^# (.+)$/.exec(ligne))) { titre = m[1]; blocs.push(`<h1>${enLigne(m[1])}</h1>`); continue; }
    if ((m = /^## (.+)$/.exec(ligne))) { blocs.push(`<h2>${enLigne(m[1])}</h2>`); continue; }
    if ((m = /^### (.+)$/.exec(ligne))) { blocs.push(`<h3>${enLigne(m[1])}</h3>`); continue; }
    if (ligne.startsWith("> ")) {
      const morceaux = [];
      while (i < lignes.length && lignes[i].startsWith(">")) { morceaux.push(lignes[i].replace(/^>\s?/, "")); i += 1; }
      i -= 1;
      blocs.push(`<aside class="brouillon">${morceaux.filter(Boolean).map((p) => `<p>${enLigne(p)}</p>`).join("")}</aside>`);
      continue;
    }
    if (ligne.startsWith("|")) {
      const rangs = [];
      while (i < lignes.length && lignes[i].startsWith("|")) { rangs.push(lignes[i]); i += 1; }
      i -= 1;
      const [entete, , ...corps] = rangs;
      blocs.push(`<table><thead><tr>${cellules(entete).map((c) => `<th scope="col">${enLigne(c)}</th>`).join("")}</tr></thead><tbody>${corps.map((r) => `<tr>${cellules(r).map((c) => `<td>${enLigne(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
      continue;
    }
    if (/^- /.test(ligne)) {
      const items = [];
      while (i < lignes.length && /^- /.test(lignes[i])) { items.push(lignes[i].slice(2)); i += 1; }
      i -= 1;
      blocs.push(`<ul>${items.map((t) => `<li>${enLigne(t)}</li>`).join("")}</ul>`);
      continue;
    }
    if (/^\d+\. /.test(ligne)) {
      const items = [];
      while (i < lignes.length && /^\d+\. /.test(lignes[i])) { items.push(lignes[i].replace(/^\d+\. /, "")); i += 1; }
      i -= 1;
      blocs.push(`<ol>${items.map((t) => `<li>${enLigne(t)}</li>`).join("")}</ol>`);
      continue;
    }
    const paragraphe = [ligne];
    while (i + 1 < lignes.length && lignes[i + 1].trim() && !/^(#|>|\||- |\d+\. )/.test(lignes[i + 1])) { i += 1; paragraphe.push(lignes[i]); }
    blocs.push(`<p>${enLigne(paragraphe.join(" "))}</p>`);
  }
  return { titre, corps: blocs.join("\n    ") };
}

const STYLE = `
    @font-face { font-family: "Inter"; src: url("/fonts/inter-latin-400-normal.woff2") format("woff2"); font-weight: 400; font-display: swap; }
    @font-face { font-family: "Inter"; src: url("/fonts/inter-latin-600-normal.woff2") format("woff2"); font-weight: 600; font-display: swap; }
    :root { --fond: #fffcfd; --texte: #231a20; --doux: #6b5a66; --bord: #eadfe6; --prune: #6c2163; --md-sys-color-primary: var(--prune); --reserve-quitter: calc(2.75rem + 2.5rem + env(safe-area-inset-bottom, 0px)); }
    @media (prefers-color-scheme: dark) { :root { --fond: #1a1418; --texte: #f4eef2; --doux: #b9a9b4; --bord: #3a2f36; --prune: #f0c4e4; --md-sys-color-primary: #f0c4e4; } }
    * { box-sizing: border-box; }
    html { scroll-padding-bottom: var(--reserve-quitter); }
    body { margin: 0; background: var(--fond); color: var(--texte); font: 400 1rem/1.5 Inter, system-ui, sans-serif; }
    main { width: min(100% - 2rem, 48rem); margin: 0 auto; padding: 2.5rem 0 calc(var(--reserve-quitter) + 2rem); overflow-wrap: anywhere; }
    h1 { margin: 0 0 0.5rem; font-size: 1.75rem; font-weight: 600; }
    h2 { margin: 2rem 0 0.75rem; font-size: 1.125rem; font-weight: 600; }
    h3 { margin: 1.25rem 0 0.5rem; font-size: 1rem; font-weight: 600; }
    p { margin: 0 0 0.75rem; }
    a { color: var(--md-sys-color-primary); text-underline-offset: 0.15em; }
    ul, ol { margin: 0 0 0.75rem; padding-left: 1.25rem; }
    li { margin: 0 0 0.375rem; }
    code { font-size: 0.9em; }
    table { width: 100%; margin: 0 0 1rem; border-collapse: collapse; font-size: 0.9375rem; }
    th, td { padding: 0.5rem 0.625rem; border: 1px solid var(--bord); text-align: left; vertical-align: top; }
    th { font-weight: 600; }
    .brouillon { margin: 0 0 1.5rem; padding: 0.75rem 1rem; border: 1px solid var(--bord); border-radius: 0.625rem; color: var(--doux); font-size: 0.9375rem; }
    .brouillon p:last-child { margin-bottom: 0; }
    .retour { display: inline-flex; align-items: center; min-height: 2.75rem; }`;

export function pageComplete({ titre, corps }, titrePage) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="author" content="Charles Tison">
  <meta name="color-scheme" content="light dark">
  <title>${echapper(titrePage)} — Unira</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <style>${STYLE}
  </style>
</head>
<body>
  <main>
    <a class="retour" href="/">← Retour à Unira</a>
    ${corps}
  </main>
</body>
</html>
`;
}

export function genererToutes() {
  return PAGES.map((page) => {
    const html = pageComplete(versHtml(readFileSync(`${RACINE}${page.source}`, "utf8")), page.titre);
    return { ...page, html };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const verifier = process.argv.includes("--verifier");
  let ecart = 0;
  for (const page of genererToutes()) {
    const chemin = `${RACINE}${page.sortie}`;
    if (verifier) {
      let actuel = "";
      try { actuel = readFileSync(chemin, "utf8"); } catch { /* absent */ }
      if (actuel !== page.html) { console.error(`À régénérer : ${page.sortie}`); ecart += 1; }
    } else {
      mkdirSync(chemin.replace(/\/index\.html$/, ""), { recursive: true });
      writeFileSync(chemin, page.html);
      console.log(`écrit : ${page.sortie}`);
    }
  }
  if (ecart) process.exit(1);
}
