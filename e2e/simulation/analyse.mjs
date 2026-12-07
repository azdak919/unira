#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Synthèse des mesures de la simulation : regroupe par problème, écran et appareil.
   Usage : PHASE=avant node e2e/simulation/analyse.mjs > artifacts/simulation/avant/_mesures/synthese.txt */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./commun.mjs";

const PHASE = process.env.PHASE || "avant";
const D = join(RACINE, "artifacts/simulation", PHASE, "_mesures");
const lignes = [];
if (existsSync(D)) for (const f of readdirSync(D).filter((n) => /^matrice-.*\.json$/.test(n)).sort()) lignes.push(...JSON.parse(readFileSync(join(D, f), "utf8")));
const out = (t = "") => console.log(t);
const grouper = (liste, cle) => liste.reduce((acc, x) => { const k = cle(x); (acc[k] ||= []).push(x); return acc; }, {});
out(`# Synthèse ${PHASE} : ${lignes.length} combinaisons écran × appareil × thème × moteur`);
const echecs = lignes.filter((l) => l.echec);
out(`\n## Écrans qui n’ont pas chargé : ${echecs.length}`);
for (const e of echecs.slice(0, 20)) out(`- ${e.ecran} ${e.appareil} ${e.moteur} ${e.theme} : ${e.echec}`);
const ok = lignes.filter((l) => l.haut);

out("\n## Débordement horizontal (px)");
for (const [k, v] of Object.entries(grouper(ok.filter((l) => l.haut.debordementX > 1), (l) => l.ecran))) out(`- ${k} : ${v.map((l) => `${l.appareil}/${l.moteur}/${l.theme}=${l.haut.debordementX}`).join(", ")}`);

out("\n## Éléments interactifs hors de l’écran");
for (const [k, v] of Object.entries(grouper(ok.filter((l) => l.haut.horsEcran.length), (l) => l.ecran))) {
  const els = [...new Set(v.flatMap((l) => l.haut.horsEcran.map((h) => h.el)))].slice(0, 5);
  out(`- ${k} (${[...new Set(v.map((l) => l.appareil + "/" + l.moteur))].join(", ")}) : ${els.join(" ; ")}`);
}

for (const [titre, cle] of [["Cibles sous 24 px (WCAG 2.5.8)", "minuscules"], ["Cibles de 24 à 43 px (sous 44 px)", "petits"]]) {
  out(`\n## ${titre}, appareils tactiles`);
  const tact = ok.filter((l) => /^(tel|tab)/.test(l.appareil) && l.haut[cle].length);
  const parEl = {};
  for (const l of tact) for (const p of l.haut[cle]) {
    const k = `${l.ecran} :: ${p.el.replace(/ « .*/, "")} « ${(p.el.match(/« (.*) »/) || [])[1] || ""} »`;
    (parEl[k] ||= { tailles: new Set(), app: new Set() }).tailles.add(`${p.l}×${p.h}`);
    parEl[k].app.add(`${l.appareil}/${l.moteur}`);
  }
  for (const [k, v] of Object.entries(parEl).sort((a, b) => b[1].app.size - a[1].app.size).slice(0, 80)) out(`- ${k} — ${[...v.tailles].slice(0, 3).join(", ")} — ${v.app.size} combinaisons`);
}

out("\n## Liens dans le texte sous 44 px (exception WCAG, signalés)");
out(`${new Set(ok.flatMap((l) => l.haut.liensEnLigne.map((p) => l.ecran + " " + p.el))).size} liens distincts`);

out("\n## Éléments couverts en bas de page (après défilement complet)");
const masq = {};
for (const l of ok) for (const m of l.masquesBas || []) { const k = `${l.ecran} :: ${m.el} ← ${m.par}`; (masq[k] ||= new Set()).add(`${l.appareil}/${l.moteur}`); }
for (const [k, v] of Object.entries(masq).sort((a, b) => b[1].size - a[1].size).slice(0, 60)) out(`- ${k} — ${[...v].slice(0, 6).join(", ")}${v.size > 6 ? ` (+${v.size - 6})` : ""}`);

out("\n## Textes tronqués (hors extraits volontaires de liste)");
const tr = {};
for (const l of ok) for (const t of l.haut.tronques) { if (/cm-extrait|extrait|apercu/.test(t.el)) continue; const k = `${l.ecran} :: ${t.el}`; (tr[k] ||= new Set()).add(l.appareil + "/" + l.moteur); }
for (const [k, v] of Object.entries(tr).sort((a, b) => b[1].size - a[1].size).slice(0, 50)) out(`- ${k} — ${v.size} combinaisons (${[...v].slice(0, 4).join(", ")})`);

out("\n## Champs sous 16 px sur téléphone");
const cp = {};
for (const l of ok) for (const c of l.haut.champsPetits) { const k = `${l.ecran} :: ${c.el} (${c.px} px)`; (cp[k] ||= new Set()).add(l.appareil + "/" + l.moteur); }
for (const [k, v] of Object.entries(cp)) out(`- ${k} — ${v.size}`);

out("\n## Espace : défilement de page sur les vues à panneaux (ordinateur et tablette paysage)");
const panneaux = /m-courriel|m-textos|m-telephone|m-agenda|i-dossier-agenda/;
for (const l of ok.filter((l) => panneaux.test(l.ecran) && /^(port|ecran|tab-.*paysage)/.test(l.appareil) && l.haut.defilementPage > 1 && l.theme === "clair")) out(`- ${l.ecran} ${l.appareil}/${l.moteur} : la page défile de ${l.haut.defilementPage} px`);

out("\n## Espace : largeur du contenu (% de l’écran) sur grands écrans, thème clair, Chromium");
const grands = ok.filter((l) => l.moteur === "chromium" && l.theme === "clair" && /port-1280|ecran-1440|ecran-1920|ecran-2560/.test(l.appareil));
for (const [k, v] of Object.entries(grouper(grands, (l) => l.ecran))) out(`- ${k} : ${v.map((l) => `${l.appareil.replace(/^(port|ecran)-/, "")}=${l.haut.espace?.largeurContenu}%/vide bas ${l.haut.espace?.videBas}%`).join(", ")}`);

out("\n## Espace : vide sous le contenu ≥ 25 % de la hauteur, sans défilement (Chromium, clair)");
for (const l of ok.filter((l) => l.moteur === "chromium" && l.theme === "clair" && (l.haut.espace?.videBas || 0) >= 25)) out(`- ${l.ecran} ${l.appareil} : ${l.haut.espace.videBas} %`);

out("\n## Hauteur du chrome (en-tête + bandeau + barre du bas) sur téléphone, Chromium clair");
for (const l of ok.filter((l) => l.moteur === "chromium" && l.theme === "clair" && /tel-(320|390)|tel-paysage-667/.test(l.appareil) && /m-accueil|m-courriel$|m-textos-fil|i-dossier$|i-usagers/.test(l.ecran))) {
  const t = l.haut.hauteurEnTete + l.haut.hauteurBandeau + l.haut.hauteurBarre;
  const vh = { "tel-320": 640, "tel-390": 844, "tel-paysage-667": 375 }[l.appareil];
  out(`- ${l.ecran} ${l.appareil} : en-tête ${l.haut.hauteurEnTete} + bandeau ${l.haut.hauteurBandeau} + barre ${l.haut.hauteurBarre} = ${t} px (${Math.round(t / vh * 100)} %)`);
}

out("\n## Document plus haut que l’écran (le document défile alors qu’il ne devrait pas : .admin-cadre fait défiler le contenu)");
for (const [k, v] of Object.entries(grouper(ok.filter((l) => l.haut.defilementPage > 1 && !panneaux.test(l.ecran)), (l) => l.ecran))) out(`- ${k} : ${v.length} combinaisons, max ${Math.max(...v.map((l) => l.haut.defilementPage))} px (${[...new Set(v.map((l) => l.moteur))].join(", ")})`);

out("\n## Fenêtre « Toujours là ? » présente pendant la mesure");
out(String(ok.filter((l) => l.haut.inactivite).length));

out("\n## Erreurs de console et requêtes en échec");
const err = {};
for (const l of lignes) for (const e of [...(l.erreurs || []).map((x) => x.texte), ...(l.requetes || []).map((r) => `${r.url} ${r.statut || r.raison}`)]) { const k = e.replace(/\d{4,}/g, "#"); (err[k] ||= new Set()).add(`${l.ecran}/${l.moteur}`); }
for (const [k, v] of Object.entries(err).sort((a, b) => b[1].size - a[1].size).slice(0, 30)) out(`- ${k} — ${v.size} (${[...v].slice(0, 4).join(", ")})`);
