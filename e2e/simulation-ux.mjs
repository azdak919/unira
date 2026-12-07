#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Garde-fous issus de la simulation multi-appareils (docs/simulation-ux.md) :
   pas de page blanche sous le contenu, vue téléphone quand l’écran est bas,
   grand texte à 200 % sans rien couper, cibles d’au moins 44 px au toucher,
   Boîte vocale sans défilement de page sur ordinateur, grands écrans occupés.
   Usage : node e2e/simulation-ux.mjs   (Chromium ; démo statique, sans session) */
import { ROUTES, mesurerPage, playwright, servir } from "./simulation/commun.mjs";

const pw = await playwright();
const { serveur, origine } = await servir({ middleware: false });
const nav = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const echecs = [];
const echec = (t) => echecs.push(t);
// Un menu natif masqué derrière un composant Material n’est pas une cible.
const vraieCible = (p) => !/select-natif-masque/.test(p.el);

async function balayer({ largeur, hauteur, tactile, routes = ROUTES, avant = null }, verifier) {
  const c = await nav.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: tactile, hasTouch: tactile, locale: "fr-CA" });
  const page = await c.newPage();
  await page.addInitScript(() => localStorage.setItem("unira-theme", "clair"));
  if (avant) await page.addInitScript(avant);
  let premier = true;
  for (const [ecran, hash] of routes) {
    if (premier) { await page.goto(`${origine}/index.html${hash}`, { waitUntil: "load" }); premier = false; }
    else await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0, null, { timeout: 10000 });
    await page.waitForTimeout(250);
    await page.evaluate(() => { scrollTo(0, 0); document.querySelector(".admin-cadre")?.scrollTo(0, 0); });
    const m = await page.evaluate(mesurerPage);
    await verifier(`${ecran} ${largeur}×${hauteur}`, m, page, ecran);
  }
  await c.close();
}

// 1. Le document ne dépasse jamais l’écran : c’est .admin-cadre qui défile (sinon, page blanche au bout).
for (const appareil of [{ largeur: 390, hauteur: 844, tactile: true }, { largeur: 1280, hauteur: 720, tactile: false }, { largeur: 915, hauteur: 412, tactile: true }]) {
  await balayer(appareil, (n, m) => {
    if (m.defilementPage > 1) echec(`${n} : le document dépasse l’écran de ${m.defilementPage} px (page blanche au bout du contenu)`);
    if (m.debordementX > 1) echec(`${n} : débordement horizontal de ${m.debordementX} px`);
    if (m.horsEcran.length) echec(`${n} : hors de l’écran : ${m.horsEcran.map((h) => h.el).slice(0, 3).join(" ; ")}`);
  });
}

// 2. Écran bas (téléphone en paysage) : vue téléphone, listes lisibles.
const LISTES = [["m-courriel", "#/membre/messages/courriel"], ["m-textos", "#/membre/messages/textos"], ["m-telephone", "#/membre/messages/telephone"]];
for (const [l, h] of [[915, 412], [667, 375]]) {
  await balayer({ largeur: l, hauteur: h, tactile: true, routes: LISTES }, async (n, m, page) => {
    const zone = await page.evaluate(() => {
      // La plus grande liste visible : celle du module, quelle que soit sa classe.
      const listes = [...document.querySelectorAll(".cm-liste, .conversations, .telephone-principal, #admin-main ul, #admin-main ol, #admin-main md-list, #admin-main [role=list]")];
      return Math.max(0, ...listes.map((el) => {
        const r = el.getBoundingClientRect();
        return Math.round(Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      }));
    });
    if (zone < h * 0.35) echec(`${n} : la liste n’a que ${zone} px de haut (vue à panneaux sur un écran bas)`);
  });
}
await balayer({ largeur: 667, hauteur: 375, tactile: true, routes: [["i-dossier", "#/intervenant/personnes/mathieu"]] }, (n, m) => {
  const chrome = m.hauteurEnTete + m.hauteurBandeau + m.hauteurBarre;
  if (chrome > 375 * 0.4) echec(`${n} : en-tête, bandeau et barre prennent ${chrome} px sur 375`);
});

// 3. Grand texte (200 %) à 390 : rien n’est coupé à droite.
await balayer({ largeur: 390, hauteur: 844, tactile: true, avant: () => {
  document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; });
} }, (n, m) => {
  if (m.horsEcran.length) echec(`${n} grand texte : hors de l’écran : ${m.horsEcran.map((h) => h.el).slice(0, 3).join(" ; ")}`);
});

// 4. Cibles au toucher : 44 px sur téléphone, sur tablette aussi.
// Les Démarches côté intervenant sont en refonte dans un autre chantier (étapes modifiables) :
// leurs cases sont vérifiées par ce chantier, pas ici.
const ROUTES_CIBLES = ROUTES.filter(([nom]) => nom !== "i-dossier-demarches");
for (const appareil of [{ largeur: 390, hauteur: 844, tactile: true }, { largeur: 320, hauteur: 640, tactile: true }, { largeur: 820, hauteur: 1180, tactile: true }]) {
  await balayer({ ...appareil, routes: ROUTES_CIBLES }, (n, m) => {
    const petites = [...m.minuscules, ...m.petits].filter(vraieCible);
    if (petites.length) echec(`${n} : cibles sous 44 px : ${petites.slice(0, 4).map((p) => `${p.el} ${p.l}×${p.h}`).join(" ; ")}`);
  });
}

// 5. Ordinateur : la Boîte vocale ne fait pas défiler la page ; les grands écrans sont occupés.
await balayer({ largeur: 1280, hauteur: 720, tactile: false, routes: [["m-telephone-vocale", "#/membre/messages/telephone/boite-vocale"]] }, async (n, m, page) => {
  const cadre = await page.evaluate(() => { const c = document.querySelector(".admin-cadre"); return c.scrollHeight - c.clientHeight; });
  if (cadre > 1) echec(`${n} : la page défile de ${cadre} px (la liste doit défiler dans sa colonne)`);
});
await balayer({ largeur: 1920, hauteur: 1080, tactile: false, routes: [["m-accueil", "#/membre/accueil"], ["m-acces", "#/membre/acces"], ["i-usagers", "#/intervenant/tableau"], ["i-dossier", "#/intervenant/personnes/mathieu"]] }, (n, m) => {
  if ((m.espace?.largeurContenu || 0) < 66) echec(`${n} : le contenu n’occupe que ${m.espace?.largeurContenu} % de la largeur`);
});

await nav.close();
serveur.close();
if (echecs.length) {
  console.error(`${echecs.length} échec(s) :`);
  for (const e of echecs) console.error("  -", e);
  process.exit(1);
}
console.log("Simulation UX : pas de page blanche, vue téléphone sur écran bas, grand texte, cibles de 44 px, Boîte vocale et grands écrans.");
process.exit(0);
