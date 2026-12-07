#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Audit automatique axe-core (WCAG 2.0 à 2.2, A et AA) de chaque route, à 390 et 1280 px,
   en clair et en sombre (Chromium). axe-core s’installe à part : npm i --no-save axe-core.
   Usage : PHASE=avant node e2e/simulation/axe.mjs */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { RACINE, ROUTES, playwright, seConnecter, servir, signalerActivite } from "./commun.mjs";

const PHASE = process.env.PHASE || "avant";
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const pw = await playwright();
const { serveur, origine } = await servir({ middleware: true });
const b = await pw.chromium.launch({ args: ["--no-sandbox"] });
const c0 = await b.newContext(); const p0 = await c0.newPage(); await seConnecter(p0, origine);
const session = { cookies: (await c0.storageState()).cookies, origins: [] }; await c0.close();
const res = [];
for (const theme of ["clair", "sombre"]) for (const [w, h, mob] of [[390, 844, true], [1280, 720, false]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, colorScheme: theme === "sombre" ? "dark" : "light", storageState: session, locale: "fr-CA" });
  const page = await c.newPage();
  await page.addInitScript((v) => localStorage.setItem("unira-theme", v), theme);
  let premier = true;
  for (const [ecran, hash] of ROUTES) {
    if (premier) { await page.goto(`${origine}/${hash}`); premier = false; } else await page.evaluate((x) => { location.hash = x; }, hash);
    await page.waitForTimeout(700);
    await page.evaluate(signalerActivite);
    await page.evaluate(axe);
    const r = await page.evaluate(async () => {
      const out = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
      return out.violations.map((v) => ({ id: v.id, impact: v.impact, aide: v.help, n: v.nodes.length, cibles: v.nodes.slice(0, 4).map((nd) => ({ cible: nd.target.join(" "), resume: (nd.failureSummary || "").replace(/\s+/g, " ").slice(0, 200) })) }));
    });
    res.push({ ecran, largeur: w, theme, violations: r });
  }
  await c.close();
  console.log(`axe ${theme} ${w} ok`);
}
await b.close(); serveur.close();
mkdirSync(join(RACINE, "artifacts/simulation", PHASE, "_mesures"), { recursive: true });
writeFileSync(join(RACINE, "artifacts/simulation", PHASE, "_mesures", "axe.json"), JSON.stringify(res, null, 1));
const parRegle = {};
for (const r of res) for (const v of r.violations) { const k = `${v.id} (${v.impact})`; (parRegle[k] ||= []).push(`${r.ecran}@${r.largeur}/${r.theme}×${v.n}`); }
for (const [k, v] of Object.entries(parRegle)) console.log(`${k} : ${v.length} écrans — ${v.slice(0, 6).join(", ")}`);
