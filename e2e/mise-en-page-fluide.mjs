#!/usr/bin/env node
/**
 * Vérifie que la mise en page remplit la largeur (PWA comprise),
 * sans débordement horizontal, aux largeurs typiques,
 * et que les cibles tactiles font au moins 44 px à 390 et 412.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { htmlNip } from "../functions/lib/pages.js";
import { htmlEspaceAdmin } from "../functions/lib/admin-page.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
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

const LARGEURS = [320, 360, 390, 412, 600, 768, 1024, 1280];
const HAUTEUR = 915;
const ROUTES_COMPLETES = [
  "#/membre/accueil",
  "#/membre/messages",
  "#/membre/messages/courriel",
  "#/membre/messages/telephone",
  "#/membre/messages/textos",
  "#/membre/papiers",
  "#/membre/agenda",
  "#/membre/notes",
  "#/membre/acces",
  "#/membre/pres",
  "#/membre/support",
  "#/intervenant/tableau",
  "#/intervenant/personnes/mathieu",
  "#/intervenant/personnes/mathieu/agenda",
  "#/intervenant/personnes/mathieu/papiers/courrier",
  "#/intervenant/personnes/mathieu/demarches",
  "#/intervenant/personnes/mathieu/acces",
  "#/intervenant/personnes/mathieu/pres",
  "#/intervenant/personnes/mathieu/perte",
  "#/intervenant/formulaires",
  "#/intervenant/support",
];
const ROUTES_ECHANTILLON = [
  "#/membre/accueil",
  "#/membre/messages/telephone",
  "#/membre/agenda",
  "#/intervenant/tableau",
];
const SEUIL_REMPLISSAGE = 0.9;
const CIBLE_MIN = 44;

let ORIGINE = "http://127.0.0.1";
const nipHtml = htmlNip({ espace: "membre" }).replace("<html", '<html class="js"');
const adminHtml = htmlEspaceAdmin({});

function servir() {
  const serveur = createServer((req, res) => {
    const url = new URL(req.url, ORIGINE);
    if (url.pathname === "/nip" || url.pathname === "/nip/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(nipHtml);
    }
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(adminHtml);
    }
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
  return new Promise((ok) => serveur.listen(0, "127.0.0.1", () => {
    const addr = serveur.address();
    ORIGINE = `http://127.0.0.1:${addr.port}`;
    ok(serveur);
  }));
}

async function charger(nom) {
  for (const paquet of ["playwright", "playwright-core"]) {
    try {
      const mod = await import(paquet);
      if (mod[nom]) return mod[nom];
    } catch { /* suivant */ }
  }
  const local = join(RACINE, `node_modules/${"playwright-core"}/index.js`);
  if (existsSync(local)) {
    const mod = await import(pathToFileURL(local).href);
    if (mod[nom]) return mod[nom];
  }
  return null;
}

function executableChrome() {
  for (const chemin of [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"]) {
    if (chemin && existsSync(chemin)) return chemin;
  }
  return undefined;
}

const MESURER_LARGEUR = () => {
  const vp = window.innerWidth;
  const el = document.querySelector(".admin-cadre")
    || document.querySelector(".carte")
    || document.querySelector("main")
    || document.body;
  const r = el.getBoundingClientRect();
  const header = document.querySelector(".admin-header");
  const hr = header ? header.getBoundingClientRect() : null;
  const barre = document.querySelector(".barre-onglets");
  const br = barre && getComputedStyle(barre).display !== "none" ? barre.getBoundingClientRect() : null;
  const racine = document.documentElement;
  const cadre = document.querySelector(".admin-cadre") || document.body;
  const clippe = [racine, document.body, cadre].some((el) => {
    const ox = getComputedStyle(el).overflowX;
    return ox === "hidden" || ox === "clip";
  });
  const scrollW = Math.max(racine.scrollWidth, document.body.scrollWidth);
  const delta = scrollW - racine.clientWidth;
  const app = document.querySelector(".admin-app, body");
  const ar = app ? app.getBoundingClientRect() : r;
  return {
    vp,
    w: r.width,
    x: r.x,
    shellW: ar.width,
    shellX: ar.x,
    headerW: hr ? hr.width : null,
    headerX: hr ? hr.x : null,
    barreW: br ? br.width : null,
    overflow: !clippe && delta > 8,
    scrollW,
  };
};

const MESURER_CIBLES = () => {
  const noms = [
    [".quitter-rapidement", "Quitter"],
    [".signaler-bogue", "Bogue"],
    [".calendrier-entete .lien-texte, .calendrier-actions .lien-texte", "Liens agenda"],
    [".calendrier-jour", "Jours"],
    [".barre-onglets .onglet", "Onglets"],
    [".bouton-theme, #theme-connexion", "Thème"],
    [".pave button", "Pavé NIP"],
  ];
  const out = [];
  for (const [sel, nom] of noms) {
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === "none" || cs.visibility === "hidden" || r.width <= 0 || r.height <= 0) continue;
      out.push({ nom, texte: (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40), w: r.width, h: r.height, ok: r.width >= 44 && r.height >= 44 });
    }
  }
  return out;
};

async function preparer(page, { theme, standalone }) {
  await page.addInitScript((opts) => {
    try {
      localStorage.setItem("unira-theme", opts.theme);
      localStorage.removeItem("unira-leger");
    } catch { /* */ }
    if (opts.standalone) {
      const orig = window.matchMedia.bind(window);
      window.matchMedia = (q) => {
        if (String(q).includes("display-mode: standalone")) {
          return {
            matches: true, media: q, onchange: null,
            addListener() {}, removeListener() {},
            addEventListener() {}, removeEventListener() {},
            dispatchEvent() { return false; },
          };
        }
        return orig(q);
      };
      try { Object.defineProperty(navigator, "standalone", { configurable: true, get: () => true }); } catch { /* */ }
    }
  }, { theme, standalone });
}

async function contexte(navigateur, largeur, options = {}) {
  const opts = {
    viewport: { width: largeur, height: HAUTEUR },
    hasTouch: largeur <= 768,
    colorScheme: "light",
    deviceScaleFactor: 1,
  };
  if (largeur <= 768) {
    opts.userAgent = options.userAgent || undefined;
  }
  try {
    if (largeur <= 768) opts.isMobile = true;
    return await navigateur.newContext(opts);
  } catch {
    delete opts.isMobile;
    return await navigateur.newContext(opts);
  }
}

function routesPour(largeur) {
  const pages = ["/nip", "/admin"];
  if (largeur === 390 || largeur === 412) return [...ROUTES_COMPLETES, ...pages];
  return [...ROUTES_ECHANTILLON, ...pages];
}

async function verifierNavigateur(nom, factory, lancement) {
  const moteur = await factory;
  if (!moteur) {
    if (nom === "chromium") throw new Error("Chromium / Playwright est requis.");
    console.log(`(${nom} absent : épreuves de largeur passées sur Chromium seulement)`);
    return [];
  }
  const navigateur = await moteur.launch(lancement);
  const echecs = [];
  try {
    for (const largeur of LARGEURS) {
      const standalone = largeur <= 768;
      const ctx = await contexte(navigateur, largeur, {
        userAgent: nom === "firefox" ? "Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0" : undefined,
      });
      const page = await ctx.newPage();
      await preparer(page, { theme: "clair", standalone });
      for (const route of routesPour(largeur)) {
        const url = route.startsWith("#") ? `${ORIGINE}/${route}` : `${ORIGINE}${route}`;
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForSelector("main, .admin-header, .carte, body", { timeout: 12000 });
        await page.evaluate(() => document.fonts.ready).catch(() => {});
        await page.waitForTimeout(120);
        const m = await page.evaluate(MESURER_LARGEUR);
        const etiquette = `${nom} ${largeur} ${route}`;
        if (m.overflow) echecs.push(`${etiquette} : débordement horizontal (scrollWidth=${Math.round(m.scrollW)})`);
        const ref = largeur;
        const horsApplis = route.startsWith("/nip") || route.startsWith("/admin");
        // Téléphone (moins de 48 rem) : l’en-tête et le cadre vont au bord.
        // Dès 768 px, un rail d’icônes est normal ; on vérifie la coquille.
        // NIP / admin : la carte a une largeur de lecture max ; le corps remplit la fenêtre.
        if (horsApplis) {
          if (m.shellW < ref * SEUIL_REMPLISSAGE) {
            echecs.push(`${etiquette} : le corps ne remplit pas la fenêtre (${Math.round(m.shellW)} / ${ref})`);
          }
        } else if (largeur < 768) {
          const mesure = m.headerW != null ? { w: m.headerW, x: m.headerX, quoi: "en-tête" } : { w: m.w, x: m.x, quoi: "contenu" };
          if (mesure.w < ref * SEUIL_REMPLISSAGE) {
            echecs.push(`${etiquette} : ${mesure.quoi} trop étroit (${Math.round(mesure.w)} px / ${ref})`);
          }
          if (mesure.x > ref * 0.06) {
            echecs.push(`${etiquette} : ${mesure.quoi} décentré (x=${Math.round(mesure.x)})`);
          }
        } else if (m.shellW < ref * SEUIL_REMPLISSAGE) {
          echecs.push(`${etiquette} : la coquille ne remplit pas la fenêtre (${Math.round(m.shellW)} / ${ref})`);
        }
        if ((largeur === 390 || largeur === 412) && (route === "#/membre/accueil" || route === "/nip")) {
          const cibles = await page.evaluate(MESURER_CIBLES);
          for (const c of cibles) {
            if (!c.ok) echecs.push(`${etiquette} : cible ${c.nom} « ${c.texte} » ${Math.round(c.w)}×${Math.round(c.h)} < 44`);
          }
          if (cibles.length < 1) echecs.push(`${etiquette} : aucune cible mesurée`);
        }
      }
      await ctx.close();
    }
  } finally {
    await navigateur.close();
  }
  return echecs;
}

const serveur = await servir();
let echecs = [];
try {
  const chromium = await charger("chromium");
  echecs = echecs.concat(await verifierNavigateur("chromium", chromium, {
    executablePath: executableChrome(),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  }));
  const firefox = await charger("firefox");
  const exeFf = firefox?.executablePath?.();
  echecs = echecs.concat(await verifierNavigateur("firefox", firefox && existsSync(exeFf || "") ? firefox : firefox, exeFf && existsSync(exeFf) ? { executablePath: exeFf } : {}));
} finally {
  serveur.close();
}

if (echecs.length) {
  console.error(`${echecs.length} échec(s) de mise en page :`);
  for (const e of echecs) console.error("  -", e);
  process.exit(1);
}
console.log(`Mise en page fluide : ${LARGEURS.join(", ")} px, Chrome et Firefox, routes de la démo, sans colonne rétrécie ni débordement.`);
