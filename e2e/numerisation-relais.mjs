#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Scanner avec mon téléphone », de bout en bout, avec deux navigateurs : l’ordinateur affiche le code
   QR (un lien vers /numeriser), le téléphone prend la photo, reçoit l’avis de qualité et l’envoie
   chiffrée ; l’ordinateur la reçoit, la déchiffre et la dépose. Le serveur est le vrai relais
   (functions/lib/numerisation.js) sur une base en mémoire. Il ne doit jamais voir l’image en clair.
   Nécessite playwright. Usage : node e2e/numerisation-relais.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { traiterDepotNumerisation, traiterNumerisation } from "../functions/lib/numerisation.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

// Base en mémoire : le même SQL que D1, juste ce que le relais utilise.
const lignes = new Map();
const base = {
  prepare(sql) {
    const texte = sql.trim();
    const requete = (a = []) => ({
      bind: (...x) => requete(x),
      run: async () => {
        if (/^CREATE/.test(texte)) return {};
        if (/expire <=/.test(texte)) { for (const [k, l] of lignes) if (l.expire <= a[0]) lignes.delete(k); return {}; }
        if (/^DELETE/.test(texte)) { lignes.delete(a[0]); return {}; }
        if (/^INSERT/.test(texte)) { if (!lignes.has(a[0])) lignes.set(a[0], { expire: a[1], donnees: null }); return {}; }
        if (/^UPDATE/.test(texte)) {
          const l = lignes.get(a[1]);
          if (l && l.donnees === null && l.expire > a[2]) { l.donnees = a[0]; return { meta: { changes: 1 } }; }
          return { meta: { changes: 0 } };
        }
        return {};
      },
      first: async () => (/COUNT/.test(texte) ? { n: lignes.size } : (lignes.has(a[0]) ? { donnees: lignes.get(a[0]).donnees } : null)),
    });
    return requete();
  },
};
const env = { UNIRA_DB: base };
const vuParLeServeur = [];

const serveur = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/numerisation" || url.pathname === "/numeriser/depot") {
    const corps = await new Promise((ok) => { let d = ""; req.on("data", (c) => { d += c; }); req.on("end", () => ok(d)); });
    vuParLeServeur.push(corps);
    const requete = new Request(`http://x${req.url}`, { method: req.method, ...(req.method === "POST" ? { body: corps } : {}) });
    const reponse = url.pathname === "/api/numerisation" ? await traiterNumerisation(requete, env) : await traiterDepotNumerisation(requete, env);
    res.writeHead(reponse.status, { "content-type": "application/json" });
    return res.end(await reponse.text());
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/numeriser") rel = "/numeriser/index.html";
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

try {
  const erreurs = [];
  const ordi = await navigateur.newPage({ viewport: { width: 1440, height: 900 } });
  ordi.on("pageerror", (e) => erreurs.push(`ordinateur : ${e}`));
  await ordi.goto(`${ORIGINE}/index.html#/membre/papiers/documents`);
  await ordi.waitForSelector("#coffre-form button[type=submit]");
  await ordi.locator("#coffre-form button[type=submit]").click();
  await ordi.locator("#depot-replie > summary").click();
  await ordi.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi.waitForSelector("[data-adresse]");
  const lien = await ordi.locator("[data-adresse]").getAttribute("data-adresse");
  const adresse = new URL(lien);
  verifier(adresse.pathname === "/numeriser" && adresse.search === "", "le code QR est un lien vers /numeriser, sans paramètre envoyé au serveur");
  verifier(/^#[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/.test(adresse.hash), "jeton et clé dans le fragment");
  verifier(lignes.size === 1 && !vuParLeServeur.join("").includes(adresse.hash.slice(1, 33)), "le serveur a réservé l’empreinte, pas le jeton");

  // Images de test : un document net, puis le même flou.
  const images = await ordi.evaluate(() => {
    const dessiner = (flou) => {
      const toile = document.createElement("canvas");
      toile.width = 1280; toile.height = 800;
      const c = toile.getContext("2d");
      c.fillStyle = "#e9f3ef"; c.fillRect(0, 0, 1280, 800);
      c.filter = flou ? "blur(6px)" : "none";
      c.fillStyle = "#7a1c1c"; c.fillRect(40, 40, 1200, 70);
      c.fillStyle = "#1c1917"; c.font = "600 44px sans-serif";
      for (let i = 0; i < 9; i += 1) c.fillText(`Ligne ${i + 1} : BERM 0000 0000 · 1992-04-27`, 60, 190 + i * 62);
      return toile.toDataURL("image/png").split(",")[1];
    };
    return { net: dessiner(false), flou: dessiner(true) };
  });

  const telephone = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  telephone.on("pageerror", (e) => erreurs.push(`téléphone : ${e}`));
  await telephone.goto(lien.replace(/^https?:\/\/[^/]+/, ORIGINE));
  await telephone.waitForSelector("#photo");
  verifier(await telephone.locator("#photo").getAttribute("capture") === "environment", "le téléphone ouvre l’appareil photo arrière");
  await telephone.locator("#photo").setInputFiles({ name: "flou.png", mimeType: "image/png", buffer: Buffer.from(images.flou, "base64") });
  await telephone.waitForSelector(".avis");
  verifier(/floue/.test(await telephone.locator(".avis").innerText()), "photo floue : le téléphone conseille de la reprendre");
  await telephone.locator("#photo").setInputFiles({ name: "net.png", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await telephone.waitForFunction(() => /nette et lisible/.test(document.querySelector(".avis")?.textContent || ""));
  verifier(true, "photo nette : « Photo nette et lisible »");
  await telephone.locator("#continuer").click();
  await telephone.locator("#sans-verso").click();
  await telephone.waitForFunction(() => /C’est envoyé/.test(document.querySelector("#etape h2")?.textContent || ""));
  verifier(!(await telephone.evaluate(() => location.hash)), "le lien est effacé de l’historique du téléphone après l’envoi");
  verifier(!vuParLeServeur.some((corps) => corps.includes("image/jpeg") || corps.includes("image/png")), "le serveur n’a jamais vu l’image en clair");

  await ordi.waitForFunction(() => /Transfert/.test(document.querySelector("#identite h3")?.textContent || ""), null, { timeout: 8000 });
  verifier(lignes.size === 0, "relais vidé dès que l’ordinateur a reçu la photo");
  await ordi.locator("[data-identite-confirmer]").click();
  const avant = await ordi.locator(".doc-ligne").count();
  await ordi.selectOption("#type-document", { index: 1 });
  await ordi.locator("#depot-document button[type=submit]").click();
  await ordi.waitForFunction((n) => document.querySelectorAll(".doc-ligne").length === n + 1, avant);
  verifier(true, "le document numérisé est déposé dans le coffre");

  const jeton = adresse.hash.slice(1, 33);
  const rejeu = await telephone.evaluate(async (j) => (await fetch("/numeriser/depot", { method: "POST", body: JSON.stringify({ jeton: j, donnees: { iv: "AAAAAAAAAAAAAAAA", chiffre: "QUJD" } }) })).status, jeton);
  verifier(rejeu === 410, "le même lien ne sert pas deux fois");
  verifier(!erreurs.length, `aucune erreur de page${erreurs.length ? ` : ${erreurs.join(" | ")}` : ""}`);
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.log(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("numérisation par le téléphone : tout est vert");
