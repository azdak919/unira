#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   En-têtes de sécurité et politique de contenu (CSP) de l’application, dans un vrai navigateur,
   avec la vraie porte d’entrée (functions/_middleware.js) : après la connexion, on parcourt les
   écrans de l’usager et de l’intervenant, on ouvre le signalement et la capture d’écran, et on
   exige zéro violation de la CSP et zéro requête vers un autre hôte.
   Nécessite un navigateur et playwright (ou playwright-core).
   N’est pas lancé par `node --test`.
   Usage : node e2e/en-tetes.mjs   (CAPTURES_DIR=dossier pour garder des captures) */

import http from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import { onRequest } from "../functions/_middleware.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
};
const env = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-parcours",
  ALTCHA_SECRET: "secret-altcha-pour-les-parcours",
  PASSWORD_PEPPER: "poivre-de-parcours",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try {
    moteur = (await import(paquet)).chromium;
    if (moteur) break;
  } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const PORT = 18000 + Math.floor(Math.random() * 1000);
const ORIGINE = `http://127.0.0.1:${PORT}`;

const serveur = http.createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url, ORIGINE);
    const morceaux = [];
    for await (const m of requete) morceaux.push(m);
    const corps = Buffer.concat(morceaux);
    const headers = new Headers();
    for (const [cle, valeur] of Object.entries(requete.headers)) {
      if (valeur != null) headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
    }
    if (!headers.has("origin")) headers.set("origin", ORIGINE);
    const request = new Request(url, {
      method: requete.method,
      headers,
      body: corps.length && !["GET", "HEAD"].includes(requete.method) ? corps : undefined,
    });
    const next = async () => {
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const cible = normalize(join(RACINE, rel));
      if (!cible.startsWith(normalize(RACINE))) return new Response("interdit", { status: 403 });
      const contenu = await readFile(cible).catch(() => null);
      if (!contenu) return new Response("introuvable", { status: 404 });
      return new Response(contenu, { headers: { "content-type": TYPES[extname(cible)] || "application/octet-stream" } });
    };
    const resultat = await onRequest({ request, env, next });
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
await new Promise((ok) => serveur.listen(PORT, "127.0.0.1", ok));

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch(chrome ? { executablePath: chrome, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : { args: ["--no-sandbox", "--disable-dev-shm-usage"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) {
    echecs += 1;
    console.log("ÉCHEC", message);
  } else console.log("ok", message);
};


const ROUTES = {
  membre: ["accueil", "agenda", "messages/courriel", "messages/textos", "messages/telephone", "papiers", "parcours", "notes", "acces", "pres", "support"],
  intervenant: ["tableau", "agenda", "notes", "acces", "papiers", "pres", "support"],
};

async function parcours(espace) {
  const contexte = await navigateur.newContext({ viewport: { width: 412, height: 915 }, locale: "fr-CA", colorScheme: "light" });
  const page = await contexte.newPage();
  const violations = [];
  const horsDomaine = [];
  const erreursPage = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text()); });
  page.on("pageerror", (e) => erreursPage.push(String(e)));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["data:", "blob:", "about:"].includes(u.protocol) && u.origin !== ORIGINE) horsDomaine.push(r.url());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window.__csp ||= []).push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile || ""}:${e.lineNumber || ""}`);
    });
  });
  await page.goto(`${ORIGINE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#formulaire-connexion");
  // Plus de choix à l’écran : le compte de démonstration accepte encore l’espace demandé par le champ caché.
  await page.locator("input[name=espace]").evaluate((champ, valeur) => { champ.value = valeur; }, espace);
  await page.fill("#identifiant-connexion", env.DEMO_USER);
  await page.fill("#mot-connexion", env.DEMO_PASS);
  await page.click("#formulaire-connexion button[type=submit]");
  await page.waitForFunction(() => location.pathname === "/" && location.hash.length > 2, null, { timeout: 30000 });

  // En-têtes de la page d’application, relus depuis le réseau.
  const reponse = await page.request.get(`${ORIGINE}/`);
  const h = reponse.headers();
  const csp = h["content-security-policy"] || "";
  verifier(/script-src 'self' 'sha256-/.test(csp), `${espace} : la page d’application porte une CSP avec empreintes de scripts`);
  verifier(!/unsafe-inline[^;]*;[^]*script-src|script-src[^;]*unsafe/.test(csp), `${espace} : script-src sans unsafe-inline ni unsafe-eval`);
  verifier(/frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp), `${espace} : cadres et objets interdits, base limitée au domaine`);
  verifier(!/https?:\/\//.test(csp), `${espace} : aucun hôte tiers dans la CSP`);
  verifier(h["referrer-policy"] === "no-referrer", `${espace} : Referrer-Policy no-referrer`);
  verifier(/max-age=\d{7,}/.test(h["strict-transport-security"] || ""), `${espace} : HSTS d’au moins un an`);
  verifier(/geolocation=\(\)/.test(h["permissions-policy"] || ""), `${espace} : Permissions-Policy refuse la géolocalisation`);
  verifier(!("access-control-allow-origin" in h), `${espace} : pas d’Access-Control-Allow-Origin`);

  for (const route of ROUTES[espace]) {
    await page.evaluate((r) => { location.hash = `#/${r.includes("/") || r === "tableau" ? "" : ""}${r}`; }, `${espace}/${route}`);
    await page.waitForTimeout(500);
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/${espace}-${route.replaceAll("/", "-")}.png` });
  }
  // Signalement : ouvre, laisse la capture se faire.
  const bouton = page.locator("#signaler-bogue");
  if (await bouton.count()) {
    await bouton.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(2500);
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/${espace}-signalement.png` });
  }
  const csp404 = await page.evaluate(() => window.__csp || []);
  verifier(csp404.length === 0, `${espace} : aucune violation de la CSP (${csp404.join(" | ") || "aucune"})`);
  verifier(violations.length === 0, `${espace} : aucun message de blocage dans la console (${violations.join(" | ") || "aucun"})`);
  verifier(horsDomaine.length === 0, `${espace} : aucune requête vers un autre hôte (${horsDomaine.join(" | ") || "aucune"})`);
  verifier(erreursPage.length === 0, `${espace} : aucune erreur de script (${erreursPage.join(" | ") || "aucune"})`);
  await contexte.close();
}

try {
  await parcours("membre");
  await parcours("intervenant");
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.error(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("en-têtes ok");
