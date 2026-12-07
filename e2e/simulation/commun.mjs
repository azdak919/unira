/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Outils partagés de la simulation multi-appareils (e2e/simulation/*.mjs) :
   serveur statique ou passant par functions/_middleware.js (fixtures des e2e),
   chargement de Playwright, matrice d’appareils, routes et mesures dans la page. */

import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const RACINE = fileURLToPath(new URL("../..", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".pdf": "application/pdf", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
};

/** Mêmes valeurs factices que e2e/connexion.mjs : jamais les vrais secrets. */
export const ENV_FIXTURE = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-parcours",
  ALTCHA_SECRET: "secret-altcha-pour-les-parcours",
  PASSWORD_PEPPER: "poivre-de-parcours",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};

function fichier(rel) {
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) return null;
  try { return { contenu: readFileSync(cible), type: TYPES[extname(cible)] || "application/octet-stream" }; } catch { return null; }
}

/** Serveur statique (la démo telle que `npm start` la sert) ou avec le middleware Pages. */
export async function servir({ middleware = false } = {}) {
  const onRequest = middleware ? (await import(pathToFileURL(join(RACINE, "functions/_middleware.js")).href)).onRequest : null;
  let origine = "";
  const serveur = http.createServer(async (requete, reponse) => {
    try {
      const url = new URL(requete.url, origine);
      if (!onRequest) {
        const f = fichier(decodeURIComponent(url.pathname));
        if (!f) { reponse.writeHead(404); return reponse.end("introuvable"); }
        reponse.writeHead(200, { "content-type": f.type });
        return reponse.end(f.contenu);
      }
      const morceaux = [];
      for await (const m of requete) morceaux.push(m);
      const corps = Buffer.concat(morceaux);
      const headers = new Headers();
      for (const [cle, valeur] of Object.entries(requete.headers)) if (valeur != null) headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
      if (!headers.has("origin")) headers.set("origin", origine);
      const request = new Request(url, { method: requete.method, headers, body: corps.length && !["GET", "HEAD"].includes(requete.method) ? corps : undefined });
      const next = async () => {
        const f = fichier(decodeURIComponent(url.pathname));
        return f ? new Response(f.contenu, { headers: { "content-type": f.type } }) : new Response("introuvable", { status: 404 });
      };
      const resultat = await onRequest({ request, env: ENV_FIXTURE, next });
      const sortants = {};
      resultat.headers.forEach((v, k) => { if (k !== "set-cookie") sortants[k] = v; });
      const cookies = resultat.headers.getSetCookie?.() ?? [];
      if (cookies.length) sortants["set-cookie"] = cookies;
      reponse.writeHead(resultat.status, sortants);
      reponse.end(Buffer.from(await resultat.arrayBuffer()));
    } catch (erreur) {
      reponse.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      reponse.end(String(erreur?.stack || erreur));
    }
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  origine = `http://127.0.0.1:${serveur.address().port}`;
  return { serveur, origine };
}

export async function playwright() {
  for (const paquet of ["playwright", "playwright-core"]) {
    try { const mod = await import(paquet); if (mod.chromium) return mod; } catch { /* suivant */ }
  }
  throw new Error("Playwright est requis (npm i --no-save playwright).");
}

/** Matrice du mandat. tactile : téléphone ou tablette. */
export const APPAREILS = [
  ["tel-320", 320, 640, true], ["tel-360", 360, 740, true], ["tel-375", 375, 667, true], ["tel-390", 390, 844, true],
  ["tel-412", 412, 915, true], ["tel-430", 430, 932, true], ["tel-paysage-667", 667, 375, true], ["tel-paysage-915", 915, 412, true],
  ["tab-768-portrait", 768, 1024, true], ["tab-768-paysage", 1024, 768, true], ["tab-820-portrait", 820, 1180, true], ["tab-820-paysage", 1180, 820, true],
  ["port-1280", 1280, 720, false], ["port-1366", 1366, 768, false], ["ecran-1440", 1440, 900, false], ["ecran-1920", 1920, 1080, false], ["ecran-2560", 2560, 1440, false],
].map(([nom, largeur, hauteur, tactile]) => ({ nom, largeur, hauteur, tactile }));

export const ROUTES = [
  ["m-accueil", "#/membre/accueil"],
  ["m-courriel", "#/membre/messages/courriel"],
  ["m-courriel-lecture", "#/membre/messages/courriel/courriel-rdv"],
  ["m-courriel-nouveau", "#/membre/messages/courriel/nouveau"],
  ["m-textos", "#/membre/messages/textos"],
  ["m-textos-fil", "#/membre/messages/textos/conv-suivi"],
  ["m-telephone", "#/membre/messages/telephone"],
  ["m-telephone-contacts", "#/membre/messages/telephone/contacts"],
  ["m-telephone-vocale", "#/membre/messages/telephone/boite-vocale"],
  ["m-telephone-numero", "#/membre/messages/telephone/numero"],
  ["m-telephone-clavier", "#/membre/messages/telephone/clavier"],
  ["m-documents", "#/membre/papiers/documents"],
  ["m-courrier", "#/membre/papiers/courrier"],
  ["m-formulaires", "#/membre/papiers/formulaires"],
  ["m-agenda", "#/membre/agenda"],
  ["m-parcours", "#/membre/parcours"],
  ["m-parcours-echelle", "#/membre/parcours/echelle"],
  ["m-acces", "#/membre/acces"],
  ["m-actions", "#/membre/actions"],
  ["m-acces-consentements", "#/membre/acces/consentements"],
  ["m-acces-journal", "#/membre/acces/journal"],
  ["m-ressources", "#/membre/ressources"],
  ["m-support", "#/membre/support"],
  ["m-support-nouvelle", "#/membre/support/nouvelle"],
  ["i-usagers", "#/intervenant/tableau"],
  ["i-dossier", "#/intervenant/personnes/mathieu"],
  ["i-dossier-agenda", "#/intervenant/personnes/mathieu/agenda"],
  ["i-dossier-courrier", "#/intervenant/personnes/mathieu/papiers/courrier"],
  ["i-dossier-documents", "#/intervenant/personnes/mathieu/papiers/documents"],
  ["i-dossier-courriel", "#/intervenant/personnes/mathieu/papiers/courriel"],
  ["i-dossier-demarches", "#/intervenant/personnes/mathieu/demarches"],
  ["i-dossier-parcours", "#/intervenant/personnes/mathieu/parcours"],
  ["i-dossier-acces", "#/intervenant/personnes/mathieu/acces"],
  ["i-dossier-ressources", "#/intervenant/personnes/mathieu/ressources"],
  ["i-dossier-perte", "#/intervenant/personnes/mathieu/perte"],
  ["i-formulaires", "#/intervenant/formulaires"],
  ["i-support", "#/intervenant/support"],
];

/** Observateur de décalages (CLS) posé avant le chargement. */
export function scriptCls() {
  window.__cls = 0; window.__decalages = [];
  try {
    new PerformanceObserver((liste) => {
      for (const e of liste.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls += e.value;
        window.__decalages.push({ v: Math.round(e.value * 1000) / 1000, t: Math.round(e.startTime), src: (e.sources || []).map((s) => s.node ? (s.node.id ? "#" + s.node.id : s.node.nodeName + "." + String(s.node.className || "").split(" ")[0]) : "?").slice(0, 3) });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch { /* navigateur sans layout-shift */ }
}

/** Mesures prises dans la page (doit rester autonome : sérialisée par Playwright). */
export function mesurerPage() {
  const vw = innerWidth, vh = innerHeight;
  const racine = document.documentElement;
  const decrire = (el) => {
    if (!el) return "";
    let d = el.tagName.toLowerCase();
    if (el.id) d += "#" + el.id;
    const c = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".") : "";
    if (c) d += "." + c;
    const t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return t ? `${d} « ${t} »` : d;
  };
  const visible = (el) => {
    if (!el.isConnected) return false;
    if (el.closest("dialog:not([open]), [hidden], [inert]")) return false;
    // Contenu d’un <details> fermé : rendu masqué même si getComputedStyle ne le dit pas.
    for (let d = el.parentElement?.closest("details:not([open])"); d; d = d.parentElement?.closest("details:not([open])")) {
      if (![...d.children].some((c) => c.tagName === "SUMMARY" && (c === el || c.contains(el)))) return false;
    }
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const SEL = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=radio], [role=link], [role=checkbox], [role=switch], md-filled-button, md-outlined-button, md-text-button, md-filled-tonal-button, md-icon-button, md-fab, md-primary-tab, md-secondary-tab, md-list-item[type], md-switch, md-checkbox, md-radio';
  const interactifs = [...document.querySelectorAll(SEL)].filter((el) => !el.disabled && visible(el))
    // Un bouton à l’intérieur d’un composant Material compte une seule fois (l’hôte).
    .filter((el) => !el.parentElement?.closest("md-filled-button, md-outlined-button, md-text-button, md-icon-button, md-fab, md-primary-tab, md-list-item"));
  const defile = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
    return false;
  };
  const petits = [], minuscules = [], horsEcran = [], masques = [], liensEnLigne = [];
  for (const el of interactifs) {
    let cible = el;
    // Une case dans son étiquette : c’est l’étiquette entière qui réagit au toucher (md-checkbox compris).
    if (el.matches("input[type=checkbox], input[type=radio], md-checkbox, md-radio") && el.closest("label")) cible = el.closest("label");
    const r = cible.getBoundingClientRect();
    const enLigne = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && /^(P|LI|SPAN|SMALL|TD|DD|FIGCAPTION|LABEL)$/.test(el.parentElement.tagName);
    if (r.width < 44 || r.height < 44) {
      const fiche = { el: decrire(el), l: Math.round(r.width), h: Math.round(r.height) };
      if (enLigne) liensEnLigne.push(fiche);
      else (r.width < 24 || r.height < 24 ? minuscules : petits).push(fiche);
    }
    if ((r.right > vw + 1 || r.left < -1) && !defile(el)) horsEcran.push({ el: decrire(el), g: Math.round(r.left), d: Math.round(r.right) });
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx >= 0 && cy >= 0 && cx < vw && cy < vh) {
      const dessus = document.elementFromPoint(cx, cy);
      if (dessus && dessus !== el && !el.contains(dessus) && !dessus.contains(el) && !cible.contains(dessus)) {
        const hote = dessus.getRootNode?.().host;
        if (!(hote && (hote === el || el.contains(hote)))) masques.push({ el: decrire(el), par: decrire(dessus.closest("button, a, nav, header, label, [role], .barre-onglets") || dessus) });
      }
    }
  }
  // Textes tronqués (ellipse ou coupe) dans la page.
  const tronques = [];
  for (const el of document.querySelectorAll("#admin-main *, .admin-header *, .barre-onglets *")) {
    if (tronques.length >= 12) break;
    if (!el.firstChild || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (el.closest(".sr-only, .visually-hidden")) continue;
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if ((s.overflowX === "hidden" || s.overflow === "hidden" || s.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1) tronques.push({ el: decrire(el), plein: el.scrollWidth, vu: el.clientWidth });
  }
  // Champs de saisie sous 16 px sur petit écran (zoom forcé sur iOS).
  const champsPetits = vw < 600 ? [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=hidden]), textarea, select")]
    .filter(visible).filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => ({ el: decrire(el), px: parseFloat(getComputedStyle(el).fontSize) })) : [];
  // Occupation de l’espace : boîte englobante du contenu visible de <main>.
  const main = document.querySelector("#admin-main") || document.body;
  const mr = main.getBoundingClientRect();
  let g = Infinity, h = Infinity, d = -Infinity, b = -Infinity, n = 0;
  for (const el of main.querySelectorAll("*")) {
    const feuille = /^(IMG|SVG|CANVAS|INPUT|TEXTAREA|SELECT|BUTTON|VIDEO|AUDIO|IFRAME)$/i.test(el.tagName) || el.tagName.startsWith("MD-")
      || [...el.childNodes].some((nd) => nd.nodeType === 3 && nd.textContent.trim());
    if (!feuille || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
    g = Math.min(g, r.left); h = Math.min(h, r.top); d = Math.max(d, r.right); b = Math.max(b, r.bottom); n++;
  }
  const barre = document.querySelector(".barre-onglets");
  const barreVisible = barre && getComputedStyle(barre).display !== "none" && barre.getBoundingClientRect().height > 0;
  const basUtile = barreVisible ? barre.getBoundingClientRect().top : vh;
  const defilementPage = Math.max(racine.scrollHeight, document.body.scrollHeight) - vh;
  const espace = n ? {
    contenuG: Math.round(g), contenuD: Math.round(d), contenuH: Math.round(h), contenuB: Math.round(b),
    largeurContenu: Math.round((d - g) / vw * 100), // % de la largeur de l’écran
    largeurMain: Math.round(mr.width / vw * 100),
    videBas: defilementPage <= 1 ? Math.max(0, Math.round((basUtile - b) / vh * 100)) : 0, // % de la hauteur laissée vide sous le contenu
  } : null;
  const enTete = document.querySelector(".admin-header");
  const bandeau = document.querySelector("#bandeau-demo");
  return {
    inactivite: Boolean(document.querySelector("#prolonger-dialogue[open]")),
    titre: document.querySelector("#titre")?.textContent?.trim() || document.title,
    debordementX: Math.max(racine.scrollWidth, document.body.scrollWidth) - racine.clientWidth,
    defilementPage,
    hauteurEnTete: enTete ? Math.round(enTete.getBoundingClientRect().height) : 0,
    hauteurBandeau: bandeau && visible(bandeau) ? Math.round(bandeau.getBoundingClientRect().height) : 0,
    hauteurBarre: barreVisible ? Math.round(barre.getBoundingClientRect().height) : 0,
    interactifs: interactifs.length,
    petits, minuscules, liensEnLigne, horsEcran, masques: masques.slice(0, 15), tronques, champsPetits, espace,
  };
}

/** Connexion par le vrai formulaire (antirobot compris), avec les identifiants factices des e2e. */
export async function seConnecter(page, origine) {
  await page.goto(`${origine}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  await page.fill("#identifiant-connexion", ENV_FIXTURE.DEMO_USER);
  await page.fill("#mot-connexion", ENV_FIXTURE.DEMO_PASS);
  await page.click("#formulaire-connexion button[type=submit]");
  await page.waitForFunction(() => location.pathname === "/" && location.hash.includes("/membre/accueil"), null, { timeout: 30000 });
}

/** Geste d’activité neutre (molette) : la minuterie d’inactivité ne doit pas fausser les captures. */
export function signalerActivite() {
  document.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
}

/** Session de démo fraîche : le serveur la ferme après 3 min (membre), alors on se reconnecte au besoin. */
export function fabriqueSession(chromium, origine, ageMaxMs = 60000) {
  let etat = null, quand = 0, nav = null, enCours = null;
  return async () => {
    if (etat && Date.now() - quand < ageMaxMs) return etat;
    if (enCours) return enCours;
    enCours = (async () => {
      nav ||= await chromium.launch({ args: ["--no-sandbox"] });
      const c = await nav.newContext({ locale: "fr-CA" });
      const p = await c.newPage();
      await seConnecter(p, origine);
      etat = { cookies: (await c.storageState()).cookies.map((k) => ({ ...k, secure: false })), origins: [] };
      quand = Date.now();
      await c.close();
      enCours = null;
      return etat;
    })();
    return enCours;
  };
}
