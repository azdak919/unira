#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Simulation, réglages particuliers (Chromium, et Firefox/WebKit quand ils le permettent) :
   application installée avec zones sûres, clavier virtuel ouvert, zoom 200 % et 400 %,
   grand texte, animations et transparence réduites, contraste élevé (forced-colors),
   navigation au clavier seulement, réseau lent (3G) et coupure, poids, CLS, bouton Retour.
   Usage : PHASE=avant node e2e/simulation/modes.mjs   (MODES=appli,clavier,… pour filtrer) */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE, ROUTES, fabriqueSession, mesurerPage, signalerActivite, playwright, scriptCls, servir } from "./commun.mjs";

const PHASE = process.env.PHASE || "avant";
const MODES = process.env.MODES ? process.env.MODES.split(",") : ["appli", "clavier-virtuel", "zoom", "grand-texte", "preferences", "clavier", "reseau", "chargement", "retour"];
const DOSSIER = join(RACINE, "artifacts/simulation", PHASE);
mkdirSync(join(DOSSIER, "_mesures"), { recursive: true });
const pw = await playwright();
const { serveur, origine } = await servir({ middleware: true });
const chromium = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const obtenirSession = fabriqueSession(pw.chromium, origine);
const sortie = {};

async function contexte(navigateur, { largeur, hauteur, theme = "clair", tactile = false, mobile = tactile, echelle = 1, avant = null, cdp = null }) {
  const c = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle, colorScheme: theme === "sombre" ? "dark" : "light",
    locale: "fr-CA", hasTouch: tactile, ...(navigateur === chromium ? { isMobile: mobile } : {}), storageState: await obtenirSession(),
  });
  const page = await c.newPage();
  page.__erreurs = [];
  page.on("pageerror", (e) => page.__erreurs.push(String(e.message).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") page.__erreurs.push(m.text().slice(0, 200)); });
  await page.addInitScript((v) => localStorage.setItem("unira-theme", v), theme);
  if (avant) await page.addInitScript(avant);
  if (cdp) await cdp(await c.newCDPSession(page), page);
  return { c, page };
}

async function aller(page, hash, premier) {
  if (premier) await page.goto(`${origine}/${hash}`, { waitUntil: "load" });
  else await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0, null, { timeout: 10000 });
  await page.evaluate(signalerActivite);
  await page.waitForTimeout(450);
  await page.evaluate(() => scrollTo(0, 0));
}

async function balayer(nom, opts, { routes = ROUTES, capture = true, apres = null } = {}) {
  const { c, page } = await contexte(opts.navigateur || chromium, opts);
  const res = [];
  let premier = true;
  for (const [ecran, hash] of routes) {
    try {
      await aller(page, hash, premier); premier = false;
      if (apres) await apres(page);
      const m = await page.evaluate(mesurerPage);
      const extra = opts.mesure ? await page.evaluate(opts.mesure) : null;
      if (capture) await page.screenshot({ path: join(DOSSIER, `${ecran}_${nom}_${opts.theme || "clair"}.png`) });
      res.push({ ecran, m, extra, erreurs: page.__erreurs.splice(0) });
    } catch (e) { res.push({ ecran, echec: String(e.message).slice(0, 200) }); }
  }
  await c.close();
  return res;
}

const ZONES = { top: 47, bottom: 34, left: 0, right: 0 };
const appli = async (cdp, page) => {
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "display-mode", value: "standalone" }] });
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: ZONES }).catch(() => {});
};
const zonesSures = () => {
  const r = (s) => document.querySelector(s)?.getBoundingClientRect();
  const t = r("#titre"), e = r(".admin-header"), b = document.querySelector(".barre-onglets"), q = r("#quitter-rapidement");
  const br = b && getComputedStyle(b).display !== "none" ? b.getBoundingClientRect() : null;
  return { appli: document.documentElement.classList.contains("appli"), titreHaut: t && Math.round(t.top), enteteHaut: e && Math.round(e.top),
    barreBas: br ? Math.round(innerHeight - br.bottom) : null, barreHauteur: br ? Math.round(br.height) : null, quitterBas: q && Math.round(innerHeight - q.bottom) };
};

if (MODES.includes("appli")) {
  sortie.appli = [];
  for (const theme of ["clair", "sombre"]) for (const [l, h, n] of [[390, 844, "appli-390"], [412, 915, "appli-412"]]) {
    sortie.appli.push({ appareil: n, theme, res: await balayer(n, { largeur: l, hauteur: h, theme, tactile: true, cdp: appli, mesure: zonesSures }) });
  }
  console.log("appli ok");
}

if (MODES.includes("clavier-virtuel")) {
  // Clavier ouvert : la fenêtre visuelle perd ~45 % de sa hauteur. Le dernier champ de <main> reçoit le focus.
  const focus = async (page) => {
    await page.evaluate(() => {
      const champs = [...document.querySelectorAll("#admin-main textarea, #admin-main input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=search])")].filter((el) => el.getBoundingClientRect().height > 0 && !el.disabled);
      const el = champs[champs.length - 1] || [...document.querySelectorAll("#admin-main input[type=search]")].find((x) => x.getBoundingClientRect().height > 0);
      if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); window.__champ = el; } else window.__champ = null;
    });
    await page.waitForTimeout(200);
  };
  const mesure = () => {
    const el = window.__champ;
    if (!el) return { champ: null };
    const r = el.getBoundingClientRect();
    const cx = r.left + Math.min(r.width / 2, 40), cy = r.top + Math.min(r.height / 2, 20);
    const dessus = cy >= 0 && cy < innerHeight ? document.elementFromPoint(cx, cy) : null;
    const env = el.closest("form")?.querySelector("button[type=submit], button.primary");
    const re = env?.getBoundingClientRect();
    return { champ: el.id || el.name || el.tagName, visible: r.top >= 0 && r.bottom <= innerHeight, couvert: Boolean(dessus && dessus !== el && !el.contains(dessus)),
      couvertPar: dessus && dessus !== el ? (dessus.closest("button, nav, header, a")?.className || dessus.className || dessus.tagName) : "",
      envoiVisible: re ? re.top >= 0 && re.bottom <= innerHeight : null, barreCachee: !document.querySelector(".barre-onglets") || getComputedStyle(document.querySelector(".barre-onglets")).display === "none" || document.querySelector(".barre-onglets").getBoundingClientRect().top >= innerHeight };
  };
  const routes = ROUTES.filter(([e]) => /nouveau|textos-fil|support-nouvelle|courriel$|i-dossier-parcours|i-dossier-agenda|m-agenda|m-acces$|i-usagers/.test(e));
  sortie.clavierVirtuel = await balayer("clavier-ouvert-390x450", { largeur: 390, hauteur: 450, tactile: true, mesure }, { routes, apres: focus });
  console.log("clavier virtuel ok");
}

if (MODES.includes("zoom")) {
  // Zoom du navigateur sur un écran de 1280×800 (200 %) et 1280×1024 (400 % = 320 px CSS, critère 1.4.10).
  sortie.zoom200 = await balayer("zoom-200", { largeur: 640, hauteur: 400, echelle: 2 });
  sortie.zoom400 = await balayer("zoom-400", { largeur: 320, hauteur: 256, echelle: 4 });
  console.log("zoom ok");
}

if (MODES.includes("grand-texte")) {
  // Police par défaut du navigateur à 200 % (critère 1.4.4) : les rem doivent suivre.
  const avant = () => { document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "html{font-size:200% !important}"; document.head.append(s); }); };
  sortie.grandTexte = await balayer("grand-texte-390", { largeur: 390, hauteur: 844, tactile: true, avant });
  sortie.grandTexteBureau = await balayer("grand-texte-1280", { largeur: 1280, hauteur: 720, avant }, { routes: ROUTES.filter(([e]) => /accueil|courriel$|textos$|agenda|usagers|i-dossier$/.test(e)) });
  console.log("grand texte ok");
}

if (MODES.includes("preferences")) {
  const animations = () => {
    let n = 0; const ex = [];
    for (const el of document.querySelectorAll("*")) {
      const s = getComputedStyle(el);
      const dur = Math.max(...s.transitionDuration.split(",").map(parseFloat), ...s.animationDuration.split(",").map(parseFloat));
      if (dur > 0.02 && s.animationName !== "none" || (parseFloat(s.transitionDuration) > 0.02)) { n++; if (ex.length < 6) ex.push(el.id || el.className?.toString?.().split(" ")[0] || el.tagName); }
    }
    const flous = [...document.querySelectorAll("*")].filter((el) => { const s = getComputedStyle(el); return (s.backdropFilter && s.backdropFilter !== "none") || (s.filter && s.filter.includes("blur")); }).length;
    return { animes: n, exemples: ex, flous };
  };
  const reduit = async (cdp) => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }, { name: "prefers-reduced-transparency", value: "reduce" }] });
  const contraste = async (cdp) => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }, { name: "prefers-contrast", value: "more" }] });
  const routes = ROUTES.filter(([e]) => /m-accueil|m-courriel$|m-courriel-lecture|m-textos-fil|m-telephone$|m-telephone-clavier|m-documents|m-agenda|m-parcours$|m-acces$|i-usagers|i-dossier$|i-dossier-parcours|i-dossier-agenda/.test(e));
  sortie.reduit = [];
  for (const [l, h, n, t] of [[390, 844, "reduit-390", true], [1280, 720, "reduit-1280", false]]) sortie.reduit.push({ n, res: await balayer(n, { largeur: l, hauteur: h, tactile: t, cdp: reduit, mesure: animations }, { routes }) });
  sortie.normal = await balayer("normal-390", { largeur: 390, hauteur: 844, tactile: true, mesure: animations }, { routes, capture: false });
  sortie.contraste = [];
  for (const theme of ["clair", "sombre"]) for (const [l, h, n, t] of [[390, 844, "contraste-eleve-390", true], [1280, 720, "contraste-eleve-1280", false]]) sortie.contraste.push({ n, theme, res: await balayer(n, { largeur: l, hauteur: h, theme, tactile: t, cdp: contraste }, { routes }) });
  console.log("préférences ok");
}

if (MODES.includes("clavier")) {
  // Clavier seulement, 1280×720 : ordre de tabulation, focus visible, piège, focus masqué.
  const { c, page } = await contexte(chromium, { largeur: 1280, hauteur: 720 });
  sortie.clavier = [];
  let premier = true;
  for (const [ecran, hash] of ROUTES) {
    try {
      await aller(page, hash, premier); premier = false;
      await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
      const pas = [];
      for (let i = 0; i < 70; i++) {
        await page.keyboard.press("Tab");
        pas.push(await page.evaluate(() => {
          let el = document.activeElement;
          while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
          if (!el || el === document.body) return { el: "body" };
          const hote = el.getRootNode().host;
          const cible = hote || el;
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          const anneau = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1) || (s.boxShadow && s.boxShadow !== "none")
            || Boolean(hote && hote.shadowRoot?.querySelector("md-focus-ring[visible], md-focus-ring"));
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const dessus = document.elementFromPoint(Math.max(0, Math.min(cx, innerWidth - 1)), Math.max(0, Math.min(cy, innerHeight - 1)));
          const masque = dessus && !cible.contains(dessus) && !dessus.contains(cible) && dessus !== cible && dessus.getRootNode().host !== cible;
          const zone = cible.closest("header, nav, main, aside, dialog, .barre-onglets, footer")?.tagName.toLowerCase() || "autre";
          const nom = (cible.getAttribute("aria-label") || cible.textContent || cible.id || "").replace(/\s+/g, " ").trim().slice(0, 30);
          return { el: `${cible.tagName.toLowerCase()}${cible.id ? "#" + cible.id : ""} « ${nom} »`, zone, anneau, masque: Boolean(masque), dansEcran: r.bottom > 0 && r.top < innerHeight, y: Math.round(r.top + scrollY) };
        }));
      }
      const premierMain = pas.findIndex((p) => p.zone === "main");
      const uniques = new Set(pas.map((p) => p.el)).size;
      res: {
        sortie.clavier.push({ ecran, tabsAvantContenu: premierMain < 0 ? null : premierMain + 1, premier: pas[0]?.el, uniques,
          sansAnneau: [...new Set(pas.filter((p) => p.el !== "body" && !p.anneau).map((p) => p.el))].slice(0, 8),
          masques: [...new Set(pas.filter((p) => p.masque).map((p) => p.el))].slice(0, 8),
          horsEcran: [...new Set(pas.filter((p) => p.el !== "body" && !p.dansEcran).map((p) => p.el))].slice(0, 5),
          piege: uniques <= 3, zones: [...new Set(pas.map((p) => p.zone))] });
      }
    } catch (e) { sortie.clavier.push({ ecran, echec: String(e.message).slice(0, 200) }); }
  }
  await c.close();
  console.log("clavier ok");
}

if (MODES.includes("chargement")) {
  // Chargement à froid : poids transféré, CLS, temps avant contenu (Chromium, réseau local).
  sortie.chargement = [];
  for (const [l, h, n] of [[390, 844, "tel-390"], [1280, 720, "port-1280"]]) for (const [ecran, hash] of ROUTES) {
    const { c, page } = await contexte(chromium, { largeur: l, hauteur: h, tactile: l < 600, avant: scriptCls });
    const cdp = await c.newCDPSession(page);
    await cdp.send("Network.enable");
    let octets = 0, requetes = 0;
    cdp.on("Network.loadingFinished", (e) => { octets += e.encodedDataLength; requetes++; });
    const t0 = Date.now();
    await page.goto(`${origine}/${hash}`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0, null, { timeout: 10000 }).catch(() => {});
    const pret = Date.now() - t0;
    await page.waitForTimeout(1500);
    const cls = await page.evaluate(() => ({ cls: Math.round((window.__cls || 0) * 1000) / 1000, decalages: (window.__decalages || []).slice(0, 4) }));
    sortie.chargement.push({ appareil: n, ecran, ko: Math.round(octets / 1024), requetes, pretMs: pret, ...cls });
    await c.close();
  }
  console.log("chargement ok");
}

if (MODES.includes("reseau")) {
  // 3G lente (profil DevTools « Slow 3G ») puis coupure réseau.
  sortie.reseau = [];
  const lent = async (cdp) => { await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 }); };
  for (const [ecran, hash] of ROUTES.filter(([e]) => /m-accueil|m-courriel$|m-telephone$|m-documents|i-usagers|i-dossier$/.test(e))) {
    const { c, page } = await contexte(chromium, { largeur: 390, hauteur: 844, tactile: true, cdp: lent });
    const t0 = Date.now();
    const jalons = {};
    page.on("domcontentloaded", () => { jalons.dcl = Date.now() - t0; });
    await page.goto(`${origine}/${hash}`, { waitUntil: "commit", timeout: 120000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(DOSSIER, `${ecran}_reseau-3g-1500ms-390_clair.png`) });
    const contenu = await page.waitForFunction(() => document.querySelector("#admin-main")?.children.length > 0 && document.querySelector("#titre")?.textContent.trim() !== "Unira", null, { timeout: 120000 }).then(() => Date.now() - t0).catch(() => null);
    await page.waitForLoadState("load", { timeout: 120000 }).catch(() => {});
    jalons.load = Date.now() - t0;
    sortie.reseau.push({ ecran, contenuMs: contenu, ...jalons });
    await c.close();
  }
  // Coupure : navigation interne, puis rechargement, puis retour du réseau.
  const { c, page } = await contexte(chromium, { largeur: 390, hauteur: 844, tactile: true });
  await aller(page, "#/membre/accueil", true);
  await c.setOffline(true);
  await aller(page, "#/membre/messages/courriel", false).catch(() => {});
  await page.screenshot({ path: join(DOSSIER, "m-courriel_coupure-navigation-390_clair.png") });
  const nav = await page.evaluate(() => ({ titre: document.querySelector("#titre")?.textContent, toast: document.querySelector("#toast")?.textContent }));
  await page.reload({ timeout: 15000 }).catch((e) => null);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(DOSSIER, "m-courriel_coupure-rechargement-390_clair.png") });
  const recharge = await page.evaluate(() => ({ url: location.href, texte: document.body?.innerText?.slice(0, 300) })).catch(() => ({ texte: "page d’erreur du navigateur" }));
  await c.setOffline(false);
  sortie.coupure = { navigation: nav, rechargement: recharge };
  await c.close();
  console.log("réseau ok");
}

if (MODES.includes("retour")) {
  // Bouton Retour du navigateur et bouton ‹ de l’en-tête.
  sortie.retour = [];
  for (const [l, h, n] of [[390, 844, "tel-390"], [1280, 720, "port-1280"]]) {
    const { c, page } = await contexte(chromium, { largeur: l, hauteur: h, tactile: l < 600 });
    const suite = ["#/membre/accueil", "#/membre/messages/courriel", "#/membre/messages/courriel/courriel-rdv", "#/membre/papiers/documents", "#/intervenant/tableau", "#/intervenant/personnes/mathieu", "#/intervenant/personnes/mathieu/agenda"];
    try {
      await aller(page, suite[0], true);
      for (const h2 of suite.slice(1)) await aller(page, h2, false);
    } catch (e) { sortie.retour.push({ appareil: n, echec: String(e.message).slice(0, 200) }); await c.close(); continue; }
    const pile = [];
    for (let i = 0; i < suite.length; i++) {
      await page.goBack({ timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(350);
      pile.push(await page.evaluate(() => `${location.pathname}${location.hash} — ${document.querySelector("#titre")?.textContent?.trim() || document.title}`).catch(() => "hors de la démo"));
    }
    sortie.retour.push({ appareil: n, attendu: suite.slice(0, -1).reverse(), obtenu: pile });
    await c.close();
  }
  console.log("retour ok");
}

await chromium.close();
serveur.close();
const fichier = join(DOSSIER, "_mesures", `modes${process.env.MODES ? "-" + process.env.MODES.replace(/,/g, "-") : ""}.json`);
writeFileSync(fichier, JSON.stringify(sortie, null, 1));
console.log("écrit", fichier);
process.exit(0);
