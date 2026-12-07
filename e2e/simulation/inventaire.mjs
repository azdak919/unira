#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Inventaire vérifiable des fonctionnalités, tiré du code et du DOM rendu :
   chaque écran (route), ses titres, boutons, liens et champs, à 1280 px et à 390 px,
   puis les états trouvés dans js/ (vide, chargement, erreur, succès, limite atteinte).
   Usage : node e2e/simulation/inventaire.mjs > docs/simulation-inventaire.md */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE, ROUTES, playwright, servir } from "./commun.mjs";

const pw = await playwright();
const { serveur, origine } = await servir();
const b = await pw.chromium.launch({ args: ["--no-sandbox"] });
const sortie = [];
const p = (t = "") => sortie.push(t);
p("# Inventaire des fonctionnalités (simulation UX)");
p("");
p("Généré par `node e2e/simulation/inventaire.mjs` à partir du DOM rendu (démo statique, scénario de `data/scenario.json`) et du code de `js/`. Une case par élément : cocher pendant la simulation.");
const releve = () => {
  const vis = (el) => { if (el.closest("dialog:not([open]), [hidden]")) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nom = (el) => (el.getAttribute("aria-label") || el.getAttribute("data-aria-label") || el.textContent || el.getAttribute("placeholder") || el.name || el.id || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const main = document.querySelector("#admin-main");
  const titres = [...main.querySelectorAll("h2, h3")].filter(vis).map((h) => h.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
  const actions = [...main.querySelectorAll("button, a[href], summary, md-fab, md-filled-button, md-outlined-button, md-text-button, md-icon-button, md-filled-icon-button, md-filled-tonal-icon-button, md-list-item[type=button], md-primary-tab")].filter(vis).map(nom).filter(Boolean);
  const champs = [...main.querySelectorAll("input:not([type=hidden]), select, textarea")].filter(vis).map((el) => {
    const l = el.labels?.[0]?.textContent || el.getAttribute("aria-label") || el.placeholder || el.name || el.id;
    return `${(l || "").replace(/\s+/g, " ").trim().slice(0, 50)} (${el.type || el.tagName.toLowerCase()})`;
  });
  return { titre: document.querySelector("#titre")?.textContent.trim(), titres, actions, champs };
};
const vues = {};
for (const [w, h, mob] of [[1280, 800, false], [390, 844, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: "fr-CA" });
  const page = await c.newPage();
  for (const [ecran, hash] of ROUTES) {
    await page.goto(`${origine}/index.html${hash}`);
    await page.waitForTimeout(700);
    (vues[ecran] ||= {})[w] = await page.evaluate(releve);
  }
  await c.close();
}
const uniq = (l) => [...new Set(l)];
for (const [ecran, hash] of ROUTES) {
  const v = vues[ecran];
  p(`\n## ${ecran} — \`${hash}\` — « ${v[1280].titre} »`);
  if (v[1280].titres.length) p(`Sections : ${uniq(v[1280].titres).join(" · ")}`);
  p("");
  const a1 = uniq(v[1280].actions), a3 = uniq(v[390].actions);
  for (const a of uniq([...a1, ...a3])) p(`- [ ] ${a}${a1.includes(a) && a3.includes(a) ? "" : a1.includes(a) ? " *(grand écran seulement)*" : " *(téléphone seulement)*"}`);
  const ch = uniq([...v[1280].champs, ...v[390].champs]);
  if (ch.length) { p(""); p(`Champs : ${ch.join(" ; ")}`); }
}
await b.close();
serveur.close();

// États trouvés dans le code.
const etats = { "Vide": /pour le moment|Aucun[e]? [^"`]{3,60}|Rien [^"`]{3,40}|Choisissez un/g, "Chargement": /Chargement[^"`<]{0,40}|Ouverture[^"`<]{0,40}|Vérification[^"`<]{0,40}/g,
  "Erreur": /montrerErreur\([^,]+,\s*["`]([^"`]{4,120})/g, "Succès (toasts)": /toast\(\s*["`]([^"`]{4,120})/g, "Limite atteinte": /(plafond|limite|Limite|reprennent demain|trop d’essais|[0-9]+ au plus)[^"`<]{0,80}/g };
p("\n## États repérés dans le code (`js/`)");
const fichiers = readdirSync(join(RACINE, "js")).filter((f) => f.endsWith(".js"));
for (const [etat, motif] of Object.entries(etats)) {
  const trouves = new Map();
  for (const f of fichiers) {
    const texte = readFileSync(join(RACINE, "js", f), "utf8");
    for (const m of texte.matchAll(motif)) {
      const t = (m[1] || m[0]).replace(/\s+/g, " ").trim();
      if (t.length > 3 && !trouves.has(t)) trouves.set(t, f);
    }
  }
  p(`\n### ${etat} (${trouves.size})`);
  for (const [t, f] of [...trouves].slice(0, 120)) p(`- [ ] ${t} — \`js/${f}\``);
}
console.log(sortie.join("\n"));
