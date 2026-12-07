#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Captures de l’espace d’administration. Nécessite Chrome et playwright-core.
   N’est pas lancé par `node --test`. */

import http from "node:http";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

import { onRequest } from "../functions/_middleware.js";
import { creerStockage } from "../functions/lib/stockage.js";

const env = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-captures",
  ADMIN_PASS: "phrase-administration-distincte",
  PASSWORD_PEPPER: "poivre-de-captures",
};

const PORT = 8766;
const ORIGINE = `http://127.0.0.1:${PORT}`;
const DOSSIER = new URL("../artifacts/admin/", import.meta.url);

function entetesReponse(response) {
  const headers = {};
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  response.headers.forEach((valeur, cle) => {
    if (cle.toLowerCase() === "set-cookie") return;
    headers[cle] = valeur;
  });
  return { headers, cookies };
}

const serveur = http.createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url, ORIGINE);
    const morceaux = [];
    for await (const morceau of requete) morceaux.push(morceau);
    const corps = Buffer.concat(morceaux);
    const headers = new Headers();
    for (const [cle, valeur] of Object.entries(requete.headers)) {
      if (valeur == null) continue;
      headers.set(cle, Array.isArray(valeur) ? valeur.join(", ") : valeur);
    }
    if (!headers.has("origin")) headers.set("origin", ORIGINE);
    const request = new Request(url, {
      method: requete.method,
      headers,
      body: corps.length && requete.method !== "GET" && requete.method !== "HEAD" ? corps : undefined,
    });
    const resultat = await onRequest({
      request,
      env,
      next: async () => new Response("<!doctype html><title>Unira</title><p>Démo.</p>", {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
    });
    const { headers: sortants, cookies } = entetesReponse(resultat);
    if (cookies.length) sortants["set-cookie"] = cookies;
    reponse.writeHead(resultat.status, sortants);
    reponse.end(Buffer.from(await resultat.arrayBuffer()));
  } catch (erreur) {
    reponse.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    reponse.end(String(erreur?.stack || erreur));
  }
});

await new Promise((resoudre) => serveur.listen(PORT, "127.0.0.1", resoudre));

const stockage = creerStockage(env);
const maintenant = Date.now();
await stockage.inserer({
  id: "11111111-1111-4111-8111-111111111111",
  nom: "Louise Martin",
  identifiant: "louise.martin",
  role: "membre",
  motif: "Comité logement",
  sel: "c2VsLWZhaWN0aWNlMTIzNA==",
  iterations: 100000,
  passe_hmac: "ab".repeat(32),
  statut: "en_attente",
  cree_le: maintenant - 86_400_000,
  decide_le: null,
});
await stockage.inserer({
  id: "22222222-2222-4222-8222-222222222222",
  nom: "Samir Benali",
  identifiant: "samir.benali",
  role: "intervenant",
  motif: "Organisme d’accueil",
  sel: "c2VsLWZhaWN0aWNlNTY3OA==",
  iterations: 100000,
  passe_hmac: "cd".repeat(32),
  statut: "approuve",
  cree_le: maintenant - 3 * 86_400_000,
  decide_le: maintenant - 2 * 86_400_000,
});
await stockage.noterConnexion("22222222-2222-4222-8222-222222222222", maintenant - 3_600_000);
await stockage.inserer({
  id: "33333333-3333-4333-8333-333333333333",
  nom: "Camille Roy",
  identifiant: "camille.roy",
  role: "visiteur",
  motif: "",
  sel: "c2VsLWZhaWN0aWNlOTAxMg==",
  iterations: 100000,
  passe_hmac: "ef".repeat(32),
  statut: "revoque",
  cree_le: maintenant - 10 * 86_400_000,
  decide_le: maintenant - 86_400_000,
});

async function appel(chemin, { method = "GET", cookie = "", champs } = {}) {
  const headers = { Origin: ORIGINE };
  if (cookie) headers.Cookie = cookie;
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    headers["Content-Type"] = "application/x-www-form-urlencoded";
  }
  const reponse = await fetch(`${ORIGINE}${chemin}`, { method, headers, body, redirect: "manual" });
  return { reponse, texte: await reponse.text() };
}

const entree = await appel("/admin", { method: "POST", champs: { mot_de_passe: env.ADMIN_PASS } });
const pose = entree.reponse.headers.get("set-cookie") || "";
const cookie = pose.split(";")[0];
const charge = cookie.split("=").slice(1).join("=");
const brut = charge.slice(0, charge.lastIndexOf("."));
const jeton = JSON.parse(Buffer.from(brut, "base64url").toString()).csrf;

await appel("/admin", {
  method: "POST",
  cookie,
  champs: { jeton, action: "creer_lien", duree: "24", libelle: "Organisme X", espace: "membre" },
});
await appel("/admin", {
  method: "POST",
  cookie,
  champs: {
    jeton,
    action: "enregistrer_reglages",
    bandeau_actif: "1",
    bandeau_texte: "Période de démonstration pour les organismes partenaires.",
    inscriptions_ouvertes: "1",
    module_courriel: "1",
    module_textos: "1",
    module_telephone: "1",
    module_agenda: "1",
    module_courrier: "1",
    module_documents: "1",
    module_formulaires: "0",
    module_parcours: "1",
    module_acces: "1",
    module_pres: "1",
    module_support: "1",
    module_demarches: "1",
  },
});

await mkdir(DOSSIER, { recursive: true });
const navigateur = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const vues = [
  ["comptes", "clair", 1280, 800],
  ["comptes", "clair", 375, 812],
  ["comptes", "sombre", 1280, 800],
  ["comptes", "sombre", 375, 812],
  ["liens", "clair", 1280, 800],
  ["liens", "sombre", 1280, 800],
  ["liens", "sombre", 375, 812],
  ["journal", "clair", 1280, 800],
  ["journal", "sombre", 1280, 800],
  ["journal", "sombre", 375, 812],
  ["reglages", "clair", 375, 812],
  ["reglages", "sombre", 1280, 800],
  ["reglages", "sombre", 375, 812],
];
const aCapturer = process.argv.includes("--sombre")
  ? vues.filter((vue) => vue[1] === "sombre")
  : vues;

const debordements = [];
for (const [onglet, theme, largeur, hauteur] of aCapturer) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    colorScheme: theme === "sombre" ? "dark" : "light",
    deviceScaleFactor: 1,
  });
  await contexte.addCookies([{
    name: "unira_admin",
    value: cookie.split("=")[1],
    url: `${ORIGINE}/admin`,
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  }]);
  await contexte.addInitScript((choix) => {
    localStorage.setItem("unira-theme", choix);
  }, theme);
  const page = await contexte.newPage();
  const reponse = await page.goto(`${ORIGINE}/admin?onglet=${onglet}`, { waitUntil: "networkidle" });
  if (!reponse || reponse.status() !== 200) {
    throw new Error(`Page ${onglet} ${theme} ${largeur} : statut ${reponse?.status()}`);
  }
  const titre = await page.locator("h1").innerText();
  if (!titre.includes("administration")) throw new Error(`Titre inattendu : ${titre}`);
  const mesures = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
  }));
  if (mesures.scroll > mesures.client + 1 || mesures.body > mesures.client + 1) {
    debordements.push({ onglet, theme, largeur, mesures });
  }
  const nom = `${onglet}-${theme}-${largeur}.png`;
  await page.screenshot({ path: new URL(nom, DOSSIER).pathname, fullPage: true });
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (debordements.length) {
  console.error(JSON.stringify(debordements, null, 2));
  process.exit(1);
}
console.log("captures ok");
