#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Simulation multi-appareils : chaque route membre et intervenant, sur la matrice
   d’appareils, en clair et en sombre, dans Chromium, Firefox et WebKit.
   Mesure débordements, cibles tactiles, éléments masqués, textes tronqués, espace
   occupé ; garde une capture par combinaison (écran_appareil_thème.png).
   Usage : PHASE=avant MOTEURS=chromium,firefox,webkit node e2e/simulation/matrice.mjs
   N’est pas lancé par `node --test`. */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APPAREILS, RACINE, ROUTES, fabriqueSession, mesurerPage, signalerActivite, playwright, servir } from "./commun.mjs";

const PHASE = process.env.PHASE || "avant";
const MOTEURS = (process.env.MOTEURS || "chromium,firefox,webkit").split(",");
const FILTRE_APPAREILS = process.env.APPAREILS ? process.env.APPAREILS.split(",") : null;
const FILTRE_ROUTES = process.env.ROUTES ? process.env.ROUTES.split(",") : null;
const THEMES = (process.env.THEMES || "clair,sombre").split(",");
const PARALLELE = Number(process.env.PARALLELE || 4);
const CAPTURES = process.env.CAPTURES !== "0";
const DOSSIER = join(RACINE, "artifacts/simulation", PHASE);
mkdirSync(join(DOSSIER, "_mesures"), { recursive: true });

const pw = await playwright();
// Par défaut, la démo passe par functions/_middleware.js avec une vraie session (fixtures des e2e).
const SESSION = process.env.SESSION !== "0";
const { serveur, origine } = await servir({ middleware: SESSION });
const ENTREE = SESSION ? "/" : "/index.html";
const obtenirSession = fabriqueSession(pw.chromium, origine);

async function passe(navigateur, moteur, appareil, theme) {
  const options = { viewport: { width: appareil.largeur, height: appareil.hauteur }, colorScheme: theme === "sombre" ? "dark" : "light", locale: "fr-CA", hasTouch: appareil.tactile };
  if (moteur !== "firefox") options.isMobile = appareil.tactile && appareil.largeur < 1180;
  if (SESSION) options.storageState = await obtenirSession();
  const contexte = await navigateur.newContext(options);
  const page = await contexte.newPage();
  const erreurs = [], requetes = [];
  page.on("pageerror", (e) => erreurs.push({ type: "page", texte: String(e.message).slice(0, 200) }));
  page.on("console", (m) => { if (m.type() === "error") erreurs.push({ type: "console", texte: m.text().slice(0, 200) }); });
  page.on("requestfailed", (r) => requetes.push({ url: r.url().replace(origine, ""), raison: r.failure()?.errorText }));
  page.on("response", (r) => { if (r.status() >= 400) requetes.push({ url: r.url().replace(origine, ""), statut: r.status() }); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  const resultats = [];
  let premier = true;
  for (const [ecran, hash] of ROUTES) {
    if (FILTRE_ROUTES && !FILTRE_ROUTES.includes(ecran)) continue;
    const nErr = erreurs.length, nReq = requetes.length;
    try {
      if (premier) { await page.goto(`${origine}${ENTREE}${hash}`, { waitUntil: "load" }); premier = false; }
      else await page.evaluate((h) => { location.hash = h; }, hash);
      await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0, null, { timeout: 8000 });
      await page.evaluate(signalerActivite);
      await page.waitForTimeout(450);
      const remonter = () => { scrollTo(0, 0); document.querySelectorAll(".admin-cadre, .admin-cadre *").forEach((el) => { if (el.scrollTop) el.scrollTop = 0; }); };
      await page.evaluate(remonter);
      await page.waitForTimeout(80);
      const haut = await page.evaluate(mesurerPage);
      if (CAPTURES) await page.screenshot({ path: join(DOSSIER, `${ecran}_${appareil.nom}-${moteur}_${theme}.png`) });
      // Bas du contenu : chaque zone qui défile (dont .admin-cadre) va au bout ; un bouton fixe ne doit pas couvrir la dernière action.
      await page.evaluate(() => {
        document.querySelectorAll(".admin-cadre, .admin-cadre *").forEach((el) => { if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight; });
      });
      await page.waitForTimeout(120);
      const bas = await page.evaluate(mesurerPage);
      await page.evaluate(remonter);
      resultats.push({ ecran, hash, moteur, appareil: appareil.nom, theme, haut, masquesBas: bas.masques, erreurs: erreurs.slice(nErr), requetes: requetes.slice(nReq) });
    } catch (e) {
      resultats.push({ ecran, hash, moteur, appareil: appareil.nom, theme, echec: String(e.message).slice(0, 300), erreurs: erreurs.slice(nErr), requetes: requetes.slice(nReq) });
    }
  }
  await contexte.close();
  return resultats;
}

for (const moteur of MOTEURS) {
  const debut = Date.now();
  const navigateur = await pw[moteur].launch(moteur === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {});
  const taches = [];
  for (const appareil of APPAREILS) {
    if (FILTRE_APPAREILS && !FILTRE_APPAREILS.includes(appareil.nom)) continue;
    for (const theme of THEMES) taches.push([appareil, theme]);
  }
  const tout = [];
  let i = 0;
  await Promise.all(Array.from({ length: PARALLELE }, async () => {
    while (i < taches.length) {
      const [appareil, theme] = taches[i++];
      const r = await passe(navigateur, moteur, appareil, theme);
      tout.push(...r);
      console.log(`${moteur} ${appareil.nom} ${theme} : ${r.length} écrans`);
    }
  }));
  await navigateur.close();
  writeFileSync(join(DOSSIER, "_mesures", `matrice-${moteur}${process.env.SUFFIXE || ""}.json`), JSON.stringify(tout, null, 1));
  console.log(`${moteur} terminé en ${Math.round((Date.now() - debut) / 1000)} s`);
}
serveur.close();
process.exit(0);
