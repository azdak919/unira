#!/usr/bin/env node
/**
 * Vérifie que le centre de la boîte de chaque SVG coïncide
 * avec le centre de son bouton-icône (tolérance 0,5 px),
 * en téléphone 390 et 320 et en bureau 1280.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT || 0);
let ORIGINE = "http://127.0.0.1";
const TOLERANCE = 0.5;
const VIEWPORTS = [
  { nom: "telephone-390", width: 390, height: 844 },
  { nom: "telephone-320", width: 320, height: 844 },
  { nom: "bureau-1280", width: 1280, height: 800 },
];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
};

async function chargerPlaywright() {
  for (const paquet of ["playwright", "playwright-core"]) {
    try {
      const mod = await import(paquet);
      if (mod.chromium) return mod.chromium;
    } catch { /* essai suivant */ }
  }
  const candidats = [
    join(RACINE, "node_modules/playwright/index.js"),
    join(RACINE, "node_modules/playwright-core/index.js"),
  ];
  for (const chemin of candidats) {
    if (existsSync(chemin)) {
      const mod = await import(pathToFileURL(chemin).href);
      if (mod.chromium) return mod.chromium;
    }
  }
  throw new Error("Playwright est requis pour le test de centrage.");
}

function servir() {
  const serveur = createServer((req, res) => {
    const url = new URL(req.url, ORIGINE);
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const cible = normalize(join(RACINE, rel));
    if (!cible.startsWith(normalize(RACINE))) {
      res.writeHead(403);
      return res.end("interdit");
    }
    try {
      const contenu = readFileSync(cible);
      res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
      res.end(contenu);
    } catch {
      res.writeHead(404);
      res.end("introuvable");
    }
  });
  return new Promise((ok) => serveur.listen(PORT, "127.0.0.1", () => {
    const addr = serveur.address();
    ORIGINE = `http://127.0.0.1:${addr.port}`;
    ok(serveur);
  }));
}

function executableChrome() {
  for (const chemin of [
    process.env.CHROME,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ]) {
    if (chemin && existsSync(chemin)) return chemin;
  }
  return undefined;
}

// Accès est rangé sous « Plus » dans la barre de gauche : on ouvre ce menu avant de mesurer son icône.
async function ouvrirPlus(page) {
  // Ordinateur : tous les modules sont visibles, « Plus » n’existe que si la hauteur manque.
  const plus = page.locator("aside.admin-sidebar .nav-plus:visible").first();
  if (await plus.count()) {
    await plus.click();
    await page.waitForTimeout(500);
  }
}

const MESURER = () => {
  const TOLERANCE = 0.5;
  const paires = [];

  const visible = (el) => {
    if (!el || !(el instanceof Element)) return false;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const etiquette = (el) => {
    const aria = el.getAttribute("aria-label") || el.closest("[aria-label]")?.getAttribute("aria-label") || "";
    const classe = el.className && String(el.className);
    const nomAppli = el.closest(".appli")?.querySelector(".appli-nom")?.textContent?.trim();
    const id = el.id;
    return [id && `#${id}`, nomAppli && `appli:${nomAppli}`, aria, classe].filter(Boolean).join(" | ");
  };

  const deja = new Set();
  const ajouter = (boite, svg, extra) => {
    if (!visible(boite) || !visible(svg)) return;
    if (deja.has(svg)) return;
    deja.add(svg);
    const b = boite.getBoundingClientRect();
    const s = svg.getBoundingClientRect();
    const dx = (s.left + s.width / 2) - (b.left + b.width / 2);
    const dy = (s.top + s.height / 2) - (b.top + b.height / 2);
    paires.push({
      etiquette: extra || etiquette(boite),
      dx: Math.round(dx * 1000) / 1000,
      dy: Math.round(dy * 1000) / 1000,
      ok: Math.abs(dx) <= TOLERANCE && Math.abs(dy) <= TOLERANCE,
      boite: { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 },
    });
  };

  for (const sel of [".appli-icone", ".onglet-icone", ".pilule-icone", ".appel-rond-icone"]) {
    for (const boite of document.querySelectorAll(sel)) {
      const svg = boite.querySelector("svg");
      if (svg) ajouter(boite, svg);
    }
  }

  for (const bouton of document.querySelectorAll("button, a.appli, .signaler-bogue, .bouton-retour, .btn-theme, .btn-fermer-feuille, .btn-icone")) {
    if (!visible(bouton)) continue;
    if (bouton.matches(".appli")) continue;
    const svg = bouton.querySelector("svg");
    if (!svg || !visible(svg)) continue;
    const clone = bouton.cloneNode(true);
    for (const ignorer of clone.querySelectorAll("svg, .sr-only, [hidden], [aria-hidden='true']")) ignorer.remove();
    const texte = (clone.textContent || "").replace(/\s+/g, " ").trim();
    if (texte) continue;
    ajouter(bouton, svg);
  }

  return paires;
};

async function preparer(page, theme) {
  await page.addInitScript((valeur) => {
    try {
      localStorage.setItem("unira-theme", valeur);
      localStorage.removeItem("unira-leger");
    } catch { /* mode privé */ }
  }, theme);
}

async function aller(page, hash) {
  await page.goto(`${ORIGINE}/${hash}`, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.waitForSelector("#admin-main, #titre, .barre-onglets, .admin-header", { timeout: 12000 });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(200);
}

async function ouvrirFeuille(page) {
  const plus = page.locator("#ouvrir-plus");
  if (await plus.count() && await plus.isVisible().catch(() => false)) {
    await plus.click();
    await page.waitForSelector("#feuille-plus[open], dialog.feuille[open]", { timeout: 4000 });
    await page.waitForTimeout(200);
    return true;
  }
  return false;
}


async function cacherBadgesAcces(page) {
  await page.evaluate(() => {
    for (const appli of document.querySelectorAll("a.appli")) {
      const nom = appli.querySelector(".appli-nom")?.textContent?.trim();
      if (nom === "Accès") {
        for (const badge of appli.querySelectorAll(".appli-badge")) badge.style.display = "none";
      }
    }
  });
}

function analyserEncre(themeAttendu) {
  return async ({ b64, theme, cssW, cssH }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const muted = theme === "sombre" ? [46, 38, 48] : [244, 241, 243];
    const tol = theme === "sombre" ? 10 : 8;
    const proche = (i, cible, t) => (
      Math.abs(data[i] - cible[0]) <= t
      && Math.abs(data[i + 1] - cible[1]) <= t
      && Math.abs(data[i + 2] - cible[2]) <= t
    );
    const lum = (i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];

    let x0 = width, y0 = height, x1 = 0, y1 = 0, nMuted = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (proche(i, muted, tol)) {
          nMuted++;
          if (x < x0) x0 = x;
          if (y < y0) y0 = y;
          if (x >= x1) x1 = x + 1;
          if (y >= y1) y1 = y + 1;
        }
      }
    }
    const pastille = nMuted > width * height * 0.2;
    if (!pastille) {
      x0 = 0; y0 = 0; x1 = width; y1 = height;
    }
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const fond = pastille
      ? 0.2126 * muted[0] + 0.7152 * muted[1] + 0.0722 * muted[2]
      : lum(0);
    let m = 0, mx = 0, my = 0, n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 16) continue;
        if (pastille && proche(i, muted, 12)) continue;
        if (theme === "clair" && Math.min(data[i], data[i + 1], data[i + 2]) > 230) continue;
        const L = lum(i);
        if (Math.abs(L - fond) < 36) continue;
        const w = Math.abs(L - fond);
        m += w;
        mx += (x + 0.5) * w;
        my += (y + 0.5) * w;
        n++;
      }
    }
    if (m === 0) return { ok: false, erreur: "aucune encre", pixels: 0 };
    const dprX = width / cssW;
    const dprY = height / cssH;
    const dx = (mx / m - cx) / dprX;
    const dy = (my / m - cy) / dprY;
    return {
      dx: Math.round(dx * 1000) / 1000,
      dy: Math.round(dy * 1000) / 1000,
      ok: Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5,
      pixels: n,
      pastille,
      dpr: Math.round(dprX * 100) / 100,
    };
  };
}

async function mesurerEncreCible(page, theme, selecteur) {
  const el = page.locator(selecteur).first();
  if (!(await el.count()) || !(await el.isVisible().catch(() => false))) {
    return { ok: false, erreur: `introuvable: ${selecteur}`, dx: 0, dy: 0 };
  }
  const box = await el.boundingBox();
  const tampon = await el.screenshot({ type: "png" });
  return page.evaluate(analyserEncre(theme), {
    b64: tampon.toString("base64"),
    theme,
    cssW: box.width,
    cssH: box.height,
  });
}

const ecarts = [];

const chromium = await chargerPlaywright();
const serveur = await servir();
const navigateur = await chromium.launch({
  executablePath: executableChrome(),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const vp of VIEWPORTS) {
    const page = await navigateur.newPage({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: "light",
      deviceScaleFactor: 1,
    });
    await preparer(page, "clair");

    await aller(page, "#/membre/accueil");
    const avant = await page.evaluate(MESURER);
    for (const m of avant) ecarts.push({ vue: vp.nom, etape: "accueil", ...m });

    await aller(page, "#/membre/agenda");
    const agenda = await page.evaluate(MESURER);
    for (const m of agenda) ecarts.push({ vue: vp.nom, etape: "agenda", ...m });

    await aller(page, "#/membre/accueil");
    if (await ouvrirFeuille(page)) {
      const feuille = await page.evaluate(MESURER);
      for (const m of feuille) ecarts.push({ vue: vp.nom, etape: "feuille-applis", ...m });
      if (vp.width === 390) {
        await cacherBadgesAcces(page);
        const encreAcces = await mesurerEncreCible(page, "clair", 'a.appli:has(.appli-nom:text-is("Accès")) .appli-icone');
        ecarts.push({ vue: vp.nom, etape: "feuille-applis", etiquette: "encre:Accès", boite: { w: 56, h: 56 }, ...encreAcces });
      }
    }

    if (vp.width === 1280) {
      await ouvrirPlus(page);
      const encreNav = await mesurerEncreCible(page, "clair", 'aside.admin-sidebar a[title="Accès"] svg, aside.admin-sidebar a[href*="/acces"] svg, .nav-plus-menu [href*="/acces"] svg');
      ecarts.push({ vue: vp.nom, etape: "menu-lateral", etiquette: "encre:Accès", boite: { w: 24, h: 24 }, ...encreNav });
    }

    await page.close();
  }

  // Même mesure d’encre en thème sombre (tuile 390 et menu 1280).
  for (const vp of [
    { nom: "telephone-390", width: 390, height: 844, feuille: true },
    { nom: "bureau-1280", width: 1280, height: 800, menu: true },
  ]) {
    const page = await navigateur.newPage({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: "dark",
      deviceScaleFactor: 2,
    });
    await preparer(page, "sombre");
    await aller(page, "#/membre/accueil");
    if (vp.feuille && await ouvrirFeuille(page)) {
      await cacherBadgesAcces(page);
      const encreAcces = await mesurerEncreCible(page, "sombre", 'a.appli:has(.appli-nom:text-is("Accès")) .appli-icone');
      ecarts.push({ vue: `${vp.nom}-sombre`, etape: "feuille-applis", etiquette: "encre:Accès", boite: { w: 56, h: 56 }, ...encreAcces });
    }
    if (vp.menu) {
      await ouvrirPlus(page);
      const encreNav = await mesurerEncreCible(page, "sombre", 'aside.admin-sidebar a[title="Accès"] svg, aside.admin-sidebar a[href*="/acces"] svg, .nav-plus-menu [href*="/acces"] svg');
      ecarts.push({ vue: `${vp.nom}-sombre`, etape: "menu-lateral", etiquette: "encre:Accès", boite: { w: 24, h: 24 }, ...encreNav });
    }
    await page.close();
  }
} finally {
  await navigateur.close();
  serveur.close();
}

const echecs = ecarts.filter((e) => !e.ok);
const vus = new Map();
for (const e of ecarts) {
  const cle = `${e.vue}|${e.etape}|${e.etiquette}`;
  if (!vus.has(cle)) vus.set(cle, e);
}

console.log(`Mesures : ${vus.size} paires uniques, tolérance ${TOLERANCE} px`);
for (const e of vus.values()) {
  const marque = e.ok ? "ok" : "ÉCHEC";
  console.log(`  ${marque}  ${e.vue} / ${e.etape} / ${e.etiquette}  dx=${e.dx} dy=${e.dy}  (${e.boite.w}×${e.boite.h})`);
}

if (echecs.length) {
  console.error(`\n${echecs.length} icône(s) hors tolérance de ${TOLERANCE} px.`);
  process.exit(1);
}

if (vus.size < 8) {
  console.error(`Trop peu de boutons-icônes mesurés (${vus.size}).`);
  process.exit(1);
}

const encres = [...vus.values()].filter((e) => String(e.etiquette).startsWith("encre:Accès"));
if (encres.length < 4) {
  console.error(`Trop peu de mesures d’encre Accès (${encres.length}, attendu ≥ 4).`);
  process.exit(1);
}

console.log("Centrage : tous les boutons-icônes sont dans la tolérance.");
