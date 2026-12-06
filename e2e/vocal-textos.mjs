#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours : un message vocal arrive dans Textos avec sa transcription,
   et le lien « Écouter » ouvre ce message précis dans la boîte vocale.
   Usage : node e2e/vocal-textos.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const serveur = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, hash, attente) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    colorScheme: theme,
    hasTouch: largeur < 600,
    isMobile: largeur < 600,
  });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme === "dark" ? "sombre" : "clair");
  await page.goto(`${ORIGINE}/index.html#${hash}`);
  await page.waitForSelector(attente);
  await page.waitForTimeout(400);
  return { contexte, page };
}

console.log("Navigateur : chromium");

// ---------- Liste et fil Samira : le message vocal est dans le fil de l’appelant ----------
for (const [largeur, hauteur] of [[320, 640], [412, 915]]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, "light", "/membre/messages/textos", "md-fab");
  const liste = await page.evaluate(() => {
    const lignes = [...document.querySelectorAll("md-list-item.msg-conversation-item")];
    return {
      total: lignes.length,
      noms: lignes.map((l) => l.querySelector(".tel-nom")?.textContent.replace(/\s+/g, " ").trim()),
      apercus: lignes.map((l) => l.querySelector(".msg-apercu")?.textContent || ""),
      pastilles: document.querySelectorAll(".msg-pastille-non-lu").length,
    };
  });
  verifier(liste.total === 7, `${largeur} px : sept conversations, dont les nouveaux fils vocaux (${liste.total})`);
  verifier(liste.noms.includes("Samira Nguyen") && liste.noms.includes("Clinique de proximité") && liste.noms.includes("418 555-0164"), `${largeur} px : Samira, la clinique et le numéro inconnu sont dans la liste`);
  verifier(liste.apercus.some((texte) => /Message vocal/.test(texte)), `${largeur} px : l’aperçu d’un fil mentionne le message vocal`);
  verifier(liste.pastilles >= 6, `${largeur} px : les textos vocaux non lus comptent dans les pastilles (${liste.pastilles})`);
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(412, 915, "light", "/membre/messages/textos/conv-suivi", ".msg-fil");
  const fil = await page.evaluate(() => {
    const vocal = document.querySelector('[data-vocal-texto="vocal-samira"]');
    const lien = vocal?.querySelector(".bulle-vocale-ecouter");
    return {
      titre: document.querySelector("#titre")?.textContent,
      present: Boolean(vocal),
      duree: vocal?.querySelector(".bulle-vocale-duree")?.textContent || "",
      texte: vocal?.querySelector(".texte-libre")?.textContent || "",
      href: lien?.getAttribute("href") || "",
      libelle: (lien?.textContent || "").trim(),
      mark: Boolean(vocal?.querySelector("mark.mot-incertain")),
    };
  });
  verifier(fil.titre === "Samira Nguyen" && fil.present, "le message vocal est dans le fil de Samira, pas dans un fil « Boîte vocale »");
  verifier(/Message vocal/.test(fil.duree) && /0\s*min\s*51/.test(fil.duree), `la durée apparaît (${fil.duree})`);
  verifier(/Maison des Berges/.test(fil.texte) && fil.mark, "la transcription québécoise s’affiche, avec les mots incertains soulignés");
  verifier(fil.href.endsWith("/telephone/boite-vocale/vocal-samira") && fil.libelle === "Écouter", `le bouton Écouter pointe vers ce message (${fil.href})`);
  await contexte.close();
}

// ---------- Le lien ouvre ce message précis, lecteur prêt ----------
for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(412, 915, theme, "/membre/messages/textos/conv-suivi", ".bulle-vocale-ecouter");
  await page.click(".bulle-vocale-ecouter");
  await page.waitForSelector('[data-vocal="vocal-samira"]');
  await page.waitForTimeout(400);
  const etat = await page.evaluate(() => {
    const ligne = document.querySelector('[data-vocal="vocal-samira"]');
    const corps = document.getElementById("vocal-corps-vocal-samira");
    const lecture = ligne?.querySelector("[data-lire-vocal]");
    const autres = [...document.querySelectorAll(".tel-vocal-corps")].filter((el) => el.id !== "vocal-corps-vocal-samira");
    const visible = ligne ? ligne.getBoundingClientRect() : null;
    return {
      hash: location.hash,
      ouvert: corps && !corps.hidden,
      lecture: Boolean(lecture),
      aria: lecture?.getAttribute("aria-label") || "",
      replies: autres.filter((el) => el.hidden).length,
      autres: autres.length,
      dansEcran: visible ? visible.top < document.documentElement.clientHeight && visible.bottom > 0 : false,
      transcription: Boolean(ligne?.querySelector(".vocal-transcription .texte-libre")),
    };
  });
  verifier(etat.hash.endsWith("/telephone/boite-vocale/vocal-samira"), `${theme} : l’adresse ouvre la boîte vocale sur vocal-samira (${etat.hash})`);
  verifier(etat.ouvert && etat.lecture && /Écouter/.test(etat.aria), `${theme} : le message de Samira est déplié, bouton d’écoute prêt (${etat.aria})`);
  verifier(etat.replies === etat.autres && etat.autres >= 3, `${theme} : les autres messages restent repliés (${etat.replies}/${etat.autres})`);
  verifier(etat.dansEcran && etat.transcription, `${theme} : le message visé est à l’écran, avec sa transcription`);
  await contexte.close();
}

// Accès direct à un autre message (Atelier, déjà lu)
{
  const { contexte, page } = await ouvrir(320, 640, "dark", "/membre/messages/telephone/boite-vocale/vocal-atelier", '[data-vocal="vocal-atelier"]');
  const etat = await page.evaluate(() => {
    const corps = document.getElementById("vocal-corps-vocal-atelier");
    const samira = document.getElementById("vocal-corps-vocal-samira");
    return { atelierOuvert: corps && !corps.hidden, samiraReplie: !samira || samira.hidden };
  });
  verifier(etat.atelierOuvert && etat.samiraReplie, "le lien profond vers Atelier ouvre ce message-là, pas celui du haut de liste");
  await contexte.close();
}

await navigateur.close();
serveur.close();
if (echecs) {
  console.error(`${echecs} échec${echecs > 1 ? "s" : ""}`);
  process.exit(1);
}
console.log("vocal-textos ok");
