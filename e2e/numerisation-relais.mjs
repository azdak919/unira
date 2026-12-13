#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Scanner avec mon téléphone », de bout en bout, avec deux navigateurs : l’ordinateur affiche le code
   QR (un lien vers /numeriser), le téléphone prend la photo, reçoit l’avis de qualité et l’envoie
   chiffrée ; l’ordinateur la reçoit, la déchiffre et la dépose. Le serveur est le vrai relais
   (functions/lib/numerisation.js) sur une base en mémoire. Il ne doit jamais voir l’image en clair.
   La page du téléphone est servie avec sa politique de sécurité réelle (WebAssembly permis, rien
   d’autre) : le détecteur par apprentissage doit s’y charger depuis Unira, sans CDN.
   Nécessite playwright. Usage : node e2e/numerisation-relais.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { traiterDepotNumerisation, traiterNumerisation } from "../functions/lib/numerisation.js";
import { integrerPaquet, POLITIQUE_LECTEUR, politiqueApplication } from "../functions/_middleware.js";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
// La CSP réelle de /numeriser (functions/_middleware.js, politiqueNumeriser) ; Scanic doit s’en contenter.
const CSP = "script-src 'self' 'wasm-unsafe-eval'; default-src 'none'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm" };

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
  const publique = rel.startsWith("/numeriser") || rel.startsWith("/vendor/scanic/") || rel.startsWith("/vendor/scanic-ml/") || rel.startsWith("/vendor/tesseract/") || ["/js/numeriser.js", "/js/relais-chiffre.js", "/js/qualite-photo.js", "/js/types-document.js", "/js/lecture-carte.js"].includes(rel);
  // L’application comme sur le site : paquet intégré, CSP calculée sur la page servie (sans WebAssembly).
  if (rel === "/index.html") {
    const html = integrerPaquet(readFileSync(cible, "utf8"));
    res.writeHead(200, { "content-type": TYPES[".html"], "content-security-policy": await politiqueApplication(html) });
    return res.end(html);
  }
  // Le worker de lecture reçoit la même politique que sur le site (functions/_middleware.js).
  const csp = rel === "/vendor/tesseract/7.0.0/worker.min.js" ? POLITIQUE_LECTEUR : CSP;
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream", ...(publique ? { "content-security-policy": csp } : {}) });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

/** Vidéo Y4M (I420) : fond sombre rayé, carte claire couverte de « lignes de texte », immobile. */
function videoCarte(largeur, hauteur, images) {
  const y = Buffer.alloc(largeur * hauteur);
  for (let j = 0; j < hauteur; j += 1) {
    for (let i = 0; i < largeur; i += 1) {
      let v = (j % 60 < 4) ? 90 : 28;
      const dansCarte = i > 300 && i < 980 && j > 150 && j < 580;
      if (dansCarte) {
        v = 225;
        const ligne = (j - 190) % 48;
        if (j > 190 && j < 560 && ligne < 14 && i > 340 && i < 940 && ((i >> 3) % 5) !== 0) v = 40;
      }
      y[j * largeur + i] = v;
    }
  }
  const uv = Buffer.alloc((largeur / 2) * (hauteur / 2) * 2, 128);
  const tete = Buffer.from(`YUV4MPEG2 W${largeur} H${hauteur} F15:1 Ip A1:1 C420jpeg\n`);
  const morceaux = [tete];
  for (let k = 0; k < images; k += 1) morceaux.push(Buffer.from("FRAME\n"), y, uv);
  return Buffer.concat(morceaux);
}

/** Vidéo Y4M sans document : un fond gris uni. */
function videoVide(largeur, hauteur, images) {
  const y = Buffer.alloc(largeur * hauteur, 70);
  const uv = Buffer.alloc((largeur / 2) * (hauteur / 2) * 2, 128);
  const morceaux = [Buffer.from(`YUV4MPEG2 W${largeur} H${hauteur} F15:1 Ip A1:1 C420jpeg\n`)];
  for (let k = 0; k < images; k += 1) morceaux.push(Buffer.from("FRAME\n"), y, uv);
  return Buffer.concat(morceaux);
}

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
  // « Ajouter un document » par étapes : le type d’abord.
  verifier(/Étape 1 sur 3/.test(await ordi.locator("#depot-document .assistant-progression").innerText()) && !(await ordi.locator("#depot-document [data-ouvrir-identite]").isVisible()), "étape 1 : « Quel document ? », pas encore de fichier");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  verifier(/type de document/.test(await ordi.locator("#erreur-document").innerText()), "sans type : on reste à l’étape 1");
  verifier(await ordi.locator("#type-document optgroup").first().getAttribute("label") === "Pièces d’identité", "les pièces d’identité d’abord dans la liste");
  await ordi.selectOption("#type-document", "ramq");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  verifier(/Ajouter : Carte d’assurance maladie \(RAMQ\)/.test(await ordi.locator("[data-etape-depot='2'] .etape-titre").innerText()), "étape 2 : le fichier, avec le type rappelé");
  await ordi.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi.waitForSelector("[data-adresse]");
  const lien = await ordi.locator("[data-adresse]").getAttribute("data-adresse");
  const adresse = new URL(lien);
  verifier(adresse.pathname === "/numeriser" && adresse.search === "", "le code QR est un lien vers /numeriser, sans paramètre envoyé au serveur");
  verifier(/^#[0-9a-f]{32}\.[A-Za-z0-9_-]{43}\.t-ramq$/.test(adresse.hash), "jeton, clé et type dans le fragment");
  verifier(lignes.size === 1 && !vuParLeServeur.join("").includes(adresse.hash.slice(1, 33)), "le serveur a réservé l’empreinte, pas le jeton");

  // Images de test : un document net, le même flou, et une carte posée sur un fond chargé (à recadrer).
  const images = await ordi.evaluate(() => {
    const carteSurFond = () => {
      const toile = document.createElement("canvas");
      toile.width = 1200; toile.height = 1600;
      const c = toile.getContext("2d");
      c.fillStyle = "#1a1a22"; c.fillRect(0, 0, 1200, 1600);
      c.strokeStyle = "#7a5a90"; c.lineWidth = 4;
      for (let y = 60; y < 1600; y += 110) { c.beginPath(); c.moveTo(0, y); c.lineTo(1200, y + 30); c.stroke(); }
      c.fillStyle = "#ddd"; c.font = "48px sans-serif";
      for (let y = 100; y < 1600; y += 110) c.fillText("Trimming edit  Ctrl + D", 200, y);
      c.save(); c.translate(600, 1000); c.rotate(-0.06);
      c.fillStyle = "#f4ead8"; c.fillRect(-430, -270, 860, 540);
      c.fillStyle = "#334"; c.font = "36px sans-serif";
      for (let i = 0; i < 4; i += 1) c.fillText("BERM 0000 0000  2027 01", -380, -170 + i * 70);
      // Une zone encadrée à l’intérieur (comme la signature au verso de la RAMQ) : piège à recadrage.
      c.strokeStyle = "#1c1917"; c.lineWidth = 6; c.strokeRect(-380, 110, 760, 120);
      c.restore();
      return toile.toDataURL("image/jpeg", 0.9).split(",")[1];
    };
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
    return { net: dessiner(false), flou: dessiner(true), carte: carteSurFond() };
  });

  const telephone = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  telephone.on("pageerror", (e) => erreurs.push(`téléphone : ${e}`));
  // Le détecteur par apprentissage doit fonctionner sous la vraie CSP : aucune violation tolérée.
  telephone.on("console", (m) => { if (/Content Security Policy|wasm|onnx/i.test(m.text())) erreurs.push(`téléphone (console) : ${m.text()}`); });
  await telephone.goto(lien.replace(/^https?:\/\/[^/]+/, ORIGINE));
  await telephone.waitForSelector("#photo");
  verifier(/\.t-ramq$/.test(adresse.hash) && await telephone.locator(".document-nom").innerText() === "Carte d’assurance maladie (RAMQ)" && await telephone.locator("#etape h2").innerText() === "Recto", "le téléphone sait quel document : « Carte d’assurance maladie (RAMQ) — Recto »");
  verifier(await telephone.locator("#photo").getAttribute("capture") === "environment", "le téléphone ouvre l’appareil photo arrière");
  await telephone.locator("#photo").setInputFiles({ name: "flou.png", mimeType: "image/png", buffer: Buffer.from(images.flou, "base64") });
  await telephone.waitForSelector(".avis");
  verifier(/floue/.test(await telephone.locator(".avis").innerText()), "photo floue : le téléphone conseille de la reprendre");
  await telephone.locator("#photo").setInputFiles({ name: "net.png", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await telephone.waitForFunction(() => /nette et lisible/.test(document.querySelector(".avis")?.textContent || ""));
  verifier(true, "photo nette : « Photo nette et lisible »");
  // Carte posée sur un clavier : recadrée et redressée automatiquement, en entier dans l’aperçu.
  await telephone.locator("#photo").setInputFiles({ name: "carte.jpg", mimeType: "image/jpeg", buffer: Buffer.from(images.carte, "base64") });
  await telephone.waitForFunction(() => /Recadré automatiquement/.test(document.querySelector("#etape")?.textContent || ""), null, { timeout: 20000 });
  const recadre = await telephone.evaluate(() => {
    const img = document.querySelector(".cadre img");
    const cadre = document.querySelector(".cadre").getBoundingClientRect();
    const boite = img.getBoundingClientRect();
    return { l: img.naturalWidth, h: img.naturalHeight, dedans: boite.top >= cadre.top - 1 && boite.bottom <= cadre.bottom + 1 };
  });
  verifier(recadre.l > recadre.h && recadre.l >= 800 && recadre.l < 1000, `carte recadrée au format carte (${recadre.l}×${recadre.h})`);
  verifier(recadre.dedans, "l’aperçu montre toute la photo, sans la couper");
  await telephone.waitForFunction(() => ["pret", "echec"].includes(document.documentElement.dataset.apprentissage), null, { timeout: 30000 }).catch(() => {});
  const ml = await telephone.evaluate(() => ({ ...document.documentElement.dataset }));
  verifier(ml.apprentissage === "pret", `détecteur par apprentissage chargé sous la CSP de la page (${ml.apprentissage})`);
  console.log(`   (carte sur clavier trouvée par le détecteur ${ml.detecteur})`);
  const modele = await telephone.evaluate(async () => (await fetch("/vendor/scanic-ml/0.2.0/doccornernet_lean.ort", { method: "HEAD" })).ok);
  verifier(modele, "le modèle est servi par Unira (aucun CDN)");
  await telephone.locator("#bascule").click();
  verifier(await telephone.evaluate(() => document.querySelector(".cadre img").naturalHeight) === 1600, "« Voir la photo entière » revient à la photo d’origine");
  await telephone.locator("#bascule").click();
  await telephone.waitForFunction(() => document.querySelector(".avis"));
  await telephone.locator("#continuer").click();
  await telephone.locator("#sans-verso").click();
  await telephone.waitForFunction(() => /C’est envoyé/.test(document.querySelector("#etape h2")?.textContent || ""));
  verifier(!(await telephone.evaluate(() => location.hash)), "le lien est effacé de l’historique du téléphone après l’envoi");
  verifier(!vuParLeServeur.some((corps) => corps.includes("image/jpeg") || corps.includes("image/png")), "le serveur n’a jamais vu l’image en clair");

  await ordi.waitForFunction(() => /Transfert/.test(document.querySelector("#identite h3")?.textContent || ""), null, { timeout: 8000 });
  verifier(lignes.size === 0, "relais vidé dès que l’ordinateur a reçu la photo");
  await ordi.waitForFunction(() => document.querySelector(".identite-face .qualite-photo"), null, { timeout: 8000 });
  verifier(await ordi.evaluate(() => [...document.querySelectorAll(".identite-face")].every((f) => f.querySelector("figcaption") && f.querySelector(".qualite-photo"))), "chaque photo reçue a son nom et son propre avis de qualité");
  verifier(await ordi.evaluate(() => getComputedStyle(document.querySelector(".identite-face img")).objectFit) === "contain", "aperçu sur l’ordinateur : photo entière, pas rognée");
  // Reprendre une seule face avec le téléphone, depuis le transfert : le verso s’ajoute, le recto reste.
  const rectoAvant = await ordi.locator(".identite-face img").first().getAttribute("src");
  await ordi.locator("[data-identite-telephone='verso']").click();
  await ordi.waitForSelector("[data-adresse]");
  const adresseVerso = await ordi.locator("[data-adresse]").getAttribute("data-adresse");
  verifier(/\.verso\.t-ramq$/.test(adresseVerso) && /Reprendre le verso/.test(await ordi.locator("#identite h3").innerText()), "« Ajouter le verso avec mon téléphone » : un code neuf pour le verso seulement");
  const telVerso = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await telVerso.goto(adresseVerso.replace(/^https?:\/\/[^/]+/, ORIGINE));
  verifier(await telVerso.locator("#etape h2").innerText() === "Verso", "le téléphone ne demande que le verso");
  await telVerso.locator("#photo").setInputFiles({ name: "net.png", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await telVerso.waitForSelector("#envoyer:not([disabled])");
  await telVerso.locator("#envoyer").click();
  await telVerso.waitForFunction(() => /C’est envoyé/.test(document.querySelector("#etape h2")?.textContent || ""));
  await ordi.waitForFunction(() => document.querySelectorAll(".identite-face").length === 2, null, { timeout: 15000 }).catch(() => {});
  const faces = await ordi.locator(".identite-face img").evaluateAll((l) => l.map((i) => i.getAttribute("src")));
  verifier(faces.length === 2 && faces[0] === rectoAvant, "verso reçu, recto inchangé");
  await telVerso.close();
  // Le minuteur repeint à son rythme : on attend son passage (instable sinon, vu en local).
  await ordi.waitForFunction(() => (document.documentElement.dataset.sessionPause || "") === "", null, { timeout: 5000 }).catch(() => {});
  verifier(await ordi.evaluate(() => document.documentElement.dataset.sessionPause || "") === "", "photo reçue (Transfert) : la session n’est plus en pause");
  // Sans cliquer « Confirmer le transfert » : Continuer suffit.
  const avant = await ordi.locator(".doc-ligne").count();
  verifier(await ordi.locator("#type-document").inputValue() === "ramq", "le type choisi tient pendant la numérisation");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  verifier(/carte-d-assurance-maladie-ramq-\d{4}-\d{2}-\d{2}\.jpg/.test(await ordi.locator("[data-recap-fichier]").innerText()), "étape 3 : le nom du fichier final suit le type");
  // RAMQ : l’expiration se choisit au mois et à l’année ; l’année d’un coup dans le calendrier.
  const champMois = ordi.locator("[data-expiration-document] input");
  verifier(await champMois.getAttribute("placeholder") === "AAAA-MM", "RAMQ : expiration en mois et année (AAAA-MM)");
  await ordi.locator("[data-expiration-document] .champ-date-ouvrir").click();
  await ordi.locator("[data-expiration-document] [data-cal-annees]").click();
  await ordi.locator("[data-expiration-document] [data-cal-annee='2031']").click();
  await ordi.locator("[data-expiration-document] [data-cal-choisir='2031-01']").click();
  verifier(await champMois.inputValue() === "2031-01", "année puis mois choisis dans le calendrier : 2031-01");
  verifier(/janvier 2031/.test(await ordi.locator("[data-expiration-document] .champ-date-lisible").innerText()), "lu en lettres : janvier 2031");
  await ordi.locator("#depot-document button[type=submit]").click();
  await ordi.waitForFunction((n) => document.querySelectorAll(".doc-ligne").length === n + 1, avant);
  verifier(true, "le document numérisé est déposé dans le coffre");
  const etatCarte = ordi.locator(".doc-ligne").first().locator(".doc-etat .pill");
  verifier(/Valide jusqu’à la fin de janvier 2031 \(2031-01\)/.test(await etatCarte.innerText()), "la carte affiche « Valide jusqu’à la fin de janvier 2031 (2031-01) » (jamais un jour inventé, le chiffre du mois avec le nom)");
  verifier(await etatCarte.evaluate((e) => e.classList.contains("pill-repondue")), "expiration lointaine : pastille verte");
  // La vraie pièce : ni filigrane « données fictives », ni page HTML au téléchargement.
  await ordi.locator(".doc-ligne").first().locator(".doc-vignette").click();
  await ordi.waitForSelector("#apercu[open] .fiche-neutre");
  const filigrane = await ordi.evaluate(() => getComputedStyle(document.querySelector("#apercu .fiche-neutre"), "::after").content);
  verifier(!/FICTIV|SPÉCIMEN/i.test(filigrane), `vraie pièce : aucun filigrane « données fictives » (${filigrane})`);
  verifier(/carte-d-assurance-maladie-ramq-\d{4}-\d{2}-\d{2}\.jpg/.test(await ordi.locator("#apercu .fiche-neutre").innerText()), "nom de fichier clair : type et date");
  // Copie remise par Unira : jamais la pièce nue ; à qui, pour quoi, filigrane, historique.
  await ordi.locator("#telecharger-attestation").click();
  await ordi.waitForSelector("#apercu .copie-remise-form");
  verifier(true, "« Télécharger » une vraie pièce : on demande d’abord à qui va la copie");
  await ordi.locator("#apercu .copie-remise-form button[type=submit]").click();
  verifier(await ordi.locator("#copie-destinataire-erreur").isVisible(), "sans destinataire : la copie n’est pas faite");
  await ordi.locator("#copie-destinataire").fill("Refuge du test");
  await ordi.locator("#copie-usage").fill("demande d’hébergement");
  const [telechargement] = await Promise.all([ordi.waitForEvent("download"), ordi.locator("#apercu .copie-remise-form button[type=submit]").click()]);
  verifier(/^copie-remise-carte-d-assurance-maladie-ramq-refuge-du-test-\d{4}-\d{2}-\d{2}\.jpg$/.test(telechargement.suggestedFilename()), `copie remise téléchargée (${telechargement.suggestedFilename()})`);
  await ordi.waitForSelector("#apercu img.copie-remise");
  const page = await ordi.evaluate(() => { const i = document.querySelector("#apercu img.copie-remise"); return { l: i.naturalWidth, h: i.naturalHeight }; });
  verifier(page.l === 1240 && page.h === 1754, `tout sur une page A4 (${page.l}×${page.h})`);
  await ordi.locator("#apercu [data-fermer-apercu]").click();
  await ordi.locator(".doc-ligne").first().locator(".doc-details > summary").click();
  verifier(/Copie remise à Refuge du test \(demande d’hébergement\)/.test(await ordi.locator(".doc-ligne").first().locator(".doc-details").evaluate((d) => d.textContent)), "l’historique du document note la copie remise");

  // Un fichier choisi sur l’ordinateur : il prend aussi le nom du type (plus de « IMG_4032.PNG »).
  if (!(await ordi.locator("#depot-replie").evaluate((d) => d.open))) await ordi.locator("#depot-replie > summary").click();
  verifier(/Étape 1 sur 3/.test(await ordi.locator("#depot-document .assistant-progression").innerText()), "après un dépôt, on repart de l’étape 1");
  await ordi.selectOption("#type-document", "naissance");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  verifier(/Choisis un fichier/.test(await ordi.locator("#erreur-document").innerText()), "sans fichier : on reste à l’étape 2");
  await ordi.locator("#fichier-membre").setInputFiles({ name: "IMG_4032.PNG", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  verifier(/^certificat-de-naissance-\d{4}-\d{2}-\d{2}\.png$/.test(await ordi.locator("[data-recap-fichier]").innerText()), "fichier choisi : renommé selon le type, extension gardée");
  verifier(!(await ordi.locator("[data-expiration-document] input").count()), "certificat de naissance : aucune expiration demandée");
  const avantFichier = await ordi.locator(".doc-ligne").count();
  await ordi.locator("#depot-document button[type=submit]").click();
  await ordi.waitForFunction((n) => document.querySelectorAll(".doc-ligne").length === n + 1, avantFichier);
  verifier(true, "le fichier choisi est déposé en trois étapes");

  // Pause de session : tant que le code QR est à l’écran seulement.
  await ordi.locator("#depot-replie > summary").click().catch(() => {});
  if (!(await ordi.locator("#depot-replie").evaluate((d) => d.open))) await ordi.locator("#depot-replie > summary").click();
  await ordi.selectOption("#type-document", "permis");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  await ordi.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi.waitForFunction(() => document.documentElement.dataset.sessionPause === "numerisation", null, { timeout: 5000 });
  verifier(true, "code QR à l’écran : la session est en pause");
  await ordi.locator("#depot-replie > summary").click();
  await ordi.waitForFunction(() => document.documentElement.dataset.sessionPause === "", null, { timeout: 5000 }).catch(() => {});
  verifier(await ordi.evaluate(() => document.documentElement.dataset.sessionPause) === "", "« Ajouter un document » replié : plus de pause");
  await ordi.locator("#depot-replie > summary").click();
  verifier(!(await ordi.locator("#identite").count()), "replier ferme le code : il ne se rouvre pas tout seul");
  verifier(/Étape 1 sur 3/.test(await ordi.locator("#depot-document .assistant-progression").innerText()), "replier puis rouvrir : on repart de « Quel document ? »");
  await ordi.selectOption("#type-document", "permis");
  await ordi.locator("#depot-document [data-depot-suivant]").click();
  await ordi.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi.waitForFunction(() => document.documentElement.dataset.sessionPause === "numerisation", null, { timeout: 5000 });
  await ordi.evaluate(() => { location.hash = "#/membre/accueil"; });
  await ordi.waitForFunction(() => document.documentElement.dataset.sessionPause === "", null, { timeout: 5000 }).catch(() => {});
  verifier(await ordi.evaluate(() => document.documentElement.dataset.sessionPause) === "", "coffre quitté avec le code ouvert : plus de pause");

  const jeton = adresse.hash.slice(1, 33);
  const rejeu = await telephone.evaluate(async (j) => (await fetch("/numeriser/depot", { method: "POST", body: JSON.stringify({ jeton: j, donnees: { iv: "AAAAAAAAAAAAAAAA", chiffre: "QUJD" } }) })).status, jeton);
  verifier(rejeu === 410, "le même lien ne sert pas deux fois");
  verifier(!erreurs.length, `aucune erreur de page${erreurs.length ? ` : ${erreurs.join(" | ")}` : ""}`);

  // Code scanné, puis renouvelé sur l’ordinateur pendant qu’on prend la photo : l’envoi avec l’ancien
  // code arrive quand même (bogue vu en essai : « prends ton temps » n’était pas vrai).
  const ordi2 = await navigateur.newPage({ viewport: { width: 1440, height: 900 } });
  ordi2.on("pageerror", (e) => erreurs.push(`ordinateur 2 : ${e}`));
  await ordi2.clock.install();
  await ordi2.goto(`${ORIGINE}/index.html#/membre/papiers/documents`);
  await ordi2.waitForSelector("#coffre-form button[type=submit]");
  await ordi2.locator("#coffre-form button[type=submit]").click();
  await ordi2.locator("#depot-replie > summary").click();
  await ordi2.selectOption("#type-document", "ramq");
  await ordi2.locator("#depot-document [data-depot-suivant]").click();
  await ordi2.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi2.waitForSelector("[data-adresse]");
  const ancien = await ordi2.locator("[data-adresse]").getAttribute("data-adresse");
  await ordi2.clock.fastForward("05:10");
  await ordi2.waitForFunction((a) => { const n = document.querySelector("[data-adresse]")?.getAttribute("data-adresse"); return n && n !== a; }, ancien, { timeout: 10000 });
  verifier(true, "après 5 minutes, l’ordinateur affiche un nouveau code");
  verifier(!(await ordi2.evaluate(() => [...document.querySelectorAll("#identite svg")].length > 1)), "un seul code à l’écran, jamais un code de démonstration pendant le renouvellement");
  const tel2 = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await tel2.clock.install();
  await tel2.goto(ancien.replace(/^https?:\/\/[^/]+/, ORIGINE));
  await tel2.locator("#photo").setInputFiles({ name: "net.png", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await tel2.waitForSelector("#continuer:not([disabled])");
  await tel2.locator("#continuer").click();
  await tel2.locator("#sans-verso").click();
  await tel2.waitForFunction(() => /C’est envoyé/.test(document.querySelector("#etape h2")?.textContent || ""));
  await ordi2.waitForFunction(() => /Transfert/.test(document.querySelector("#identite h3")?.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  verifier(/Transfert/.test(await ordi2.locator("#identite h3").innerText()), "envoi avec l’ancien code (déjà scanné) : reçu quand même");
  // Une minute après l’envoi, la page du téléphone se vide d’elle-même.
  await tel2.clock.fastForward("01:05");
  await tel2.waitForFunction(() => /Page fermée/.test(document.querySelector("#etape h2")?.textContent || ""), null, { timeout: 5000 }).catch(() => {});
  verifier(/Page fermée/.test(await tel2.locator("#etape h2").innerText()) && !(await tel2.evaluate(() => location.hash)), "une minute après l’envoi : page du téléphone vidée, lien effacé");
  // Sans envoi, dix minutes après l’ouverture : « Code expiré », photo oubliée.
  const tel3 = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await tel3.clock.install();
  await tel3.goto(`${ORIGINE}/numeriser#0123456789abcdef0123456789abcdef.${"A".repeat(43)}`);
  await tel3.locator("#photo").setInputFiles({ name: "net.png", mimeType: "image/png", buffer: Buffer.from(images.net, "base64") });
  await tel3.waitForSelector(".cadre img");
  await tel3.clock.fastForward("10:05");
  await tel3.waitForFunction(() => /Code expiré/.test(document.querySelector("#etape h2")?.textContent || ""), null, { timeout: 5000 }).catch(() => {});
  verifier(/Code expiré/.test(await tel3.locator("#etape h2").innerText()) && !(await tel3.locator(".cadre img").count()), "dix minutes sans envoi : « Code expiré », la photo n’est plus à l’écran");
  await ordi2.close();

  // Lecture de la date d’expiration sur le téléphone (Tesseract.js, sous la CSP réelle, worker compris) :
  // la date seule revient à l’ordinateur et préremplit l’étape 3, à vérifier.
  const ordi4 = await navigateur.newPage({ viewport: { width: 1440, height: 900 } });
  ordi4.on("pageerror", (e) => erreurs.push(`ordinateur 4 : ${e}`));
  await ordi4.goto(`${ORIGINE}/index.html#/membre/papiers/documents`);
  await ordi4.waitForSelector("#coffre-form button[type=submit]");
  await ordi4.locator("#coffre-form button[type=submit]").click();
  await ordi4.locator("#depot-replie > summary").click();
  await ordi4.selectOption("#type-document", "ramq");
  await ordi4.locator("#depot-document [data-depot-suivant]").click();
  await ordi4.locator("#depot-document [data-ouvrir-identite]").click();
  await ordi4.waitForSelector("[data-adresse]");
  const lienLecture = await ordi4.locator("[data-adresse]").getAttribute("data-adresse");
  const carteTexte = await ordi4.evaluate(() => {
    const toile = document.createElement("canvas");
    toile.width = 1400; toile.height = 1000;
    const c = toile.getContext("2d");
    c.fillStyle = "#2b2d33"; c.fillRect(0, 0, 1400, 1000);
    c.fillStyle = "#f6f3ec"; c.fillRect(150, 160, 1100, 690);
    c.fillStyle = "#111"; c.font = "600 54px sans-serif";
    c.fillText("ASSURANCE MALADIE", 210, 280);
    c.font = "50px sans-serif";
    c.fillText("NAISSANCE 1985 03 12", 210, 460);
    c.fillText("EXPIRATION 2032 04", 210, 600);
    return toile.toDataURL("image/png").split(",")[1];
  });
  const tel4 = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  tel4.on("pageerror", (e) => erreurs.push(`téléphone 4 : ${e}`));
  const echecsLecture = [];
  tel4.on("console", (m) => { if (m.type() === "error") echecsLecture.push(m.text()); });
  await tel4.goto(lienLecture.replace(/^https?:\/\/[^/]+/, ORIGINE));
  await tel4.locator("#photo").setInputFiles({ name: "carte.png", mimeType: "image/png", buffer: Buffer.from(carteTexte, "base64") });
  await tel4.waitForFunction(() => /Expiration lue|non lue/.test(document.querySelector("#lecture-date")?.textContent || ""), null, { timeout: 90000 }).catch(() => {});
  const luTel = await tel4.locator("#lecture-date").innerText().catch(() => "");
  verifier(/avril 2032 \(2032-04\)/.test(luTel), `téléphone : « Expiration lue : avril 2032 (2032-04) » (${luTel || "rien"}${echecsLecture.length ? ` ; ${echecsLecture.slice(0, 2).join(" | ")}` : ""})`);
  await tel4.locator("#continuer").click();
  await tel4.locator("#sans-verso").click();
  await tel4.waitForFunction(() => /C’est envoyé/.test(document.querySelector("#etape h2")?.textContent || ""), null, { timeout: 20000 });
  await ordi4.waitForSelector("[data-identite-confirmer]", { timeout: 15000 });
  await ordi4.locator("[data-identite-confirmer]").click();
  await ordi4.waitForSelector("[data-etape-depot='3']:not([hidden])");
  verifier(await ordi4.locator("[data-expiration-document] input").inputValue() === "2032-04" && await ordi4.locator(".lecture-carte:not([hidden])").count() === 1, "ordinateur : étape 3 préremplie avec 2032-04, « vérifie-la avant de déposer »");
  // Image choisie sur l’ordinateur : lue dans l’application, sous sa CSP (sans 'wasm-unsafe-eval' : le
  // moteur tourne dans son worker, qui a sa propre politique).
  verifier(!/wasm-unsafe-eval/.test(await politiqueApplication(integrerPaquet(readFileSync(join(RACINE, "index.html"), "utf8")))), "la CSP de l’application reste sans WebAssembly");
  await ordi4.locator("#depot-document button[type=submit]").click();
  await ordi4.waitForSelector("#depot-document [data-etape-depot='1']:not([hidden])", { timeout: 15000 }).catch(async () => {
    if (!(await ordi4.locator("#depot-replie").evaluate((d) => d.open))) await ordi4.locator("#depot-replie > summary").click();
  });
  if (!(await ordi4.locator("#depot-replie").evaluate((d) => d.open))) await ordi4.locator("#depot-replie > summary").click();
  await ordi4.selectOption("#type-document", "ramq");
  await ordi4.locator("#depot-document [data-depot-suivant]").click();
  await ordi4.locator("#fichier-membre").setInputFiles({ name: "IMG_0001.PNG", mimeType: "image/png", buffer: Buffer.from(carteTexte, "base64") });
  await ordi4.locator("#depot-document [data-depot-suivant]").click();
  await ordi4.waitForFunction(() => /Date lue|non lue/.test(document.querySelector("[data-lecture-depot]")?.textContent || ""), null, { timeout: 90000 }).catch(() => {});
  const luOrdi = await ordi4.locator("[data-lecture-depot]").innerText().catch(() => "");
  verifier(/avril 2032 \(2032-04\)/.test(luOrdi) && await ordi4.locator("[data-expiration-document] input").inputValue() === "2032-04", `image choisie sur l’ordinateur : date lue dans l’application (${luOrdi || "rien"})`);
  verifier(/Seule la date d’expiration est lue/.test(luOrdi), "la personne voit ce qui est lu, et ce qui ne l’est pas");
  await tel4.close();
  await ordi4.close();

  // Capture en direct : une fausse caméra (vidéo Y4M générée ici) filme une carte posée sur un fond
  // sombre. La page doit la trouver, conseiller, puis prendre la photo toute seule.
  const video = join(tmpdir(), `unira-carte-${process.pid}.y4m`);
  writeFileSync(video, videoCarte(1280, 720, 8));
  const camera = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`] });
  try {
    const tel = await (await camera.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["camera"] })).newPage();
    tel.on("pageerror", (e) => erreurs.push(`caméra : ${e}`));
    await tel.goto(`${ORIGINE}/numeriser#0123456789abcdef0123456789abcdef.${"A".repeat(43)}`);
    await tel.locator("#ouvrir-camera").click();
    await tel.waitForSelector("#conseil");
    verifier(true, "« Ouvrir la caméra » : la visée s’affiche avec un conseil");
    await tel.waitForFunction(() => document.querySelector(".cadre img"), null, { timeout: 30000 });
    verifier(true, "document stable dans le cadre : la photo s’est prise toute seule");
    await tel.waitForFunction(() => /Recadré automatiquement/.test(document.querySelector("#etape")?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
    verifier(/Recadré automatiquement/.test(await tel.locator("#etape").innerText()), "la photo prise en direct est recadrée sur la carte");
    verifier(await tel.evaluate(() => !document.querySelector("video")), "la caméra est éteinte après la prise");
  } finally {
    await camera.close();
  }

  // Rien de reconnaissable (vidéo en hauteur, sans document) : après quelques secondes, la page
  // invite à prendre la photo soi-même ; le bouton rond reste dans l’écran et la prend.
  const vide = join(tmpdir(), `unira-vide-${process.pid}.y4m`);
  writeFileSync(vide, videoVide(720, 1280, 4));
  const camera2 = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${vide}`] });
  try {
    const tel = await (await camera2.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["camera"] })).newPage();
    tel.on("pageerror", (e) => erreurs.push(`caméra 2 : ${e}`));
    await tel.goto(`${ORIGINE}/numeriser#0123456789abcdef0123456789abcdef.${"A".repeat(43)}`);
    await tel.locator("#ouvrir-camera").click();
    await tel.waitForFunction(() => document.querySelector("#prendre-maintenant.invite"), null, { timeout: 15000 });
    verifier(await tel.locator("#etiquette-declencheur").isVisible() && /Touche pour prendre la photo/.test(await tel.locator("#etiquette-declencheur").innerText()), "sans prise automatique : étiquette fixe « Touche pour prendre la photo » au-dessus du bouton");
    verifier(!/touche/i.test(await tel.locator("#conseil").innerText()), "le conseil reste court (l’invitation n’y est pas ajoutée)");
    const place = await tel.evaluate(() => {
      const b = document.getElementById("prendre-maintenant").getBoundingClientRect();
      const c = document.getElementById("conseil").getBoundingClientRect();
      const e = document.getElementById("etiquette-declencheur").getBoundingClientRect();
      const v = document.querySelector(".vise").getBoundingClientRect();
      // Rien ne couvre la vidéo sauf le conseil : bouton et étiquette dessous, et dans l’écran.
      return b.bottom <= innerHeight && b.top >= v.bottom && e.top >= v.bottom && c.top >= 0 && c.bottom <= innerHeight;
    });
    verifier(place, "vidéo en hauteur : conseil dans l’écran, bouton rond et étiquette sous la vidéo, dans l’écran");
    await tel.locator("#prendre-maintenant").click();
    await tel.waitForFunction(() => document.querySelector(".cadre img"), null, { timeout: 15000 });
    verifier(true, "le bouton rond prend la photo");
  } finally {
    await camera2.close();
  }
  verifier(!erreurs.length, `aucune erreur de page (caméra)${erreurs.length ? ` : ${erreurs.join(" | ")}` : ""}`);
} finally {
  await navigateur.close();
  serveur.close();
}

if (echecs) {
  console.log(`${echecs} échec(s)`);
  process.exit(1);
}
console.log("numérisation par le téléphone : tout est vert");
