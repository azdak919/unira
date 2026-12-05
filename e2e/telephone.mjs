#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours de la page Téléphone dans Chrome : bouton Clavier, saisie au format nord-américain,
   appel et raccrochage, Rappeler depuis les Récents, lecture d’un message vocal, onglets au clavier,
   cibles tactiles d’au moins 44 px et absence de débordement, de 320 px au bureau.
   Nécessite Chrome et playwright-core (ou playwright). N’est pas lancé par `node --test`.
   Usage : node e2e/telephone.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let chromium;
for (const paquet of ["playwright", "playwright-core"]) {
  try { chromium = (await import(paquet)).chromium; if (chromium) break; } catch { /* essai suivant */ }
}
if (!chromium) throw new Error("Playwright est requis pour ce parcours.");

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
const navigateur = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, route) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: largeur < 600, isMobile: largeur < 600, colorScheme: theme });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone${route}`);
  await page.waitForSelector(".telephone-app");
  return { contexte, page };
}

for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(390, 844, theme, "");
  await page.click(".tel-fab");
  await page.waitForSelector("#numero-compose", { state: "visible" });
  verifier(page.url().endsWith("/telephone/clavier"), `${theme} : le bouton Clavier ouvre le clavier`);
  for (const touche of "4185550143") await page.click(`[data-touche="${touche}"]`);
  verifier(await page.inputValue("#numero-compose") === "418 555-0143", `${theme} : numéro au format 418 555-0143`);
  await page.click("[data-effacer-touche]");
  verifier(await page.inputValue("#numero-compose") === "418 555-014", `${theme} : effacer`);
  await page.click('[data-touche="3"]');
  await page.click("[data-appeler-numero]");
  await page.waitForSelector("#appel-plein[open]");
  verifier(true, `${theme} : l’écran d’appel s’ouvre`);
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(390, 844, "light", "");
  const avant = await page.locator(".tel-recent").count();
  await page.click(".tel-recent .tel-rond");
  await page.waitForSelector("#appel-plein[open]");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  verifier(await page.locator(".tel-recent").count() === avant + 1, "Rappeler ajoute un appel aux Récents");
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone/boite-vocale`);
  await page.waitForSelector(".tel-lecture");
  await page.click(".tel-lecture");
  await page.waitForTimeout(1200);
  verifier(await page.getAttribute(".tel-lecture", "aria-pressed") === "true", "la lecture démarre");
  verifier(Number(await page.getAttribute(".tel-progression", "value")) > 0.5, "la barre avance");
  await page.click(".tel-lecture");
  verifier(await page.getAttribute(".tel-lecture", "aria-pressed") === "false", "la pause remet la barre au début");
  await page.focus('[role="tab"][aria-selected="true"]');
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  verifier(page.url().endsWith("/telephone/contacts"), "flèche gauche : onglet Contacts");
  await contexte.close();
}

for (const [largeur, hauteur] of [[320, 700], [390, 844], [768, 900], [1280, 800]]) {
  for (const route of ["", "/contacts", "/boite-vocale", "/clavier", "/numero"]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const mesure = await page.evaluate(() => {
      const petits = [];
      for (const el of document.querySelectorAll(".telephone-app button, .telephone-app a, .telephone-app summary")) {
        const boite = el.getBoundingClientRect();
        if (boite.width === 0 || getComputedStyle(el).visibility === "hidden") continue;
        if (boite.width < 43.5 || boite.height < 43.5) petits.push(`${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30)} ${Math.round(boite.width)}x${Math.round(boite.height)}`);
      }
      return { petits, debordement: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    verifier(mesure.petits.length === 0 && mesure.debordement <= 0, `${largeur} px ${route || "/"} : cibles de 44 px, sans débordement ${mesure.petits.join(", ")}`);
    await contexte.close();
  }
}

// Bouton Clavier : la bande réservée ne cache rien, à aucune position de défilement, de 320 à 390 px.
for (const largeur of [320, 390]) {
  for (const route of ["", "/contacts", "/boite-vocale"]) {
    const { contexte, page } = await ouvrir(largeur, 700, "light", route);
    await page.waitForSelector(".tel-fab");
    const mesure = await page.evaluate(async () => {
      const cadre = document.querySelector(".admin-cadre");
      const max = cadre.scrollHeight - cadre.clientHeight;
      const interactifs = () => [...document.querySelectorAll("#admin-main button, #admin-main a, #admin-main summary, #admin-main input")]
        .filter((e) => !e.closest(".tel-fab-zone") && !e.closest("[role=tablist]") && e.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true }) && e.getBoundingClientRect().width > 0);
      const inter = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      const entete = document.querySelector(".admin-header").getBoundingClientRect().bottom;
      const sortie = { sousLeBouton: 0, cachesALaFin: [], couvertsAuRepos: 0, coupesEnDefilement: 0, bandeHauteur: 0, boutonHauteur: 0, positions: 0 };
      for (let y = 0; y <= max + 40; y += 40) {
        cadre.scrollTo(0, Math.min(y, max));
        await new Promise((ok) => setTimeout(ok, 30));
        const zone = document.querySelector(".tel-fab-zone").getBoundingClientRect();
        const fab = document.querySelector(".tel-fab").getBoundingClientRect();
        sortie.bandeHauteur = Math.round(zone.height);
        sortie.boutonHauteur = Math.round(fab.height);
        sortie.positions += 1;
        // Ce qui se trouve réellement sous le bouton (points d’essai sur toute sa surface) : rien d’autre que lui.
        for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.15, 0.5, 0.85]) {
          const cible = document.elementFromPoint(fab.left + fab.width * fx, fab.top + fab.height * fy);
          if (cible && !cible.closest(".tel-fab-zone")) sortie.sousLeBouton += 1;
        }
        for (const el of interactifs()) {
          const boite = el.getBoundingClientRect();
          const dansBande = inter(boite, zone) > 4;
          if (dansBande) sortie.coupesEnDefilement += 1;
          if (dansBande && Math.min(y, max) >= max - 1) sortie.cachesALaFin.push((el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30));
          // Une cible entièrement au-dessus de la bande doit recevoir le toucher à son centre.
          if (boite.bottom <= zone.top && boite.top >= entete && boite.height > 0) {
            const centre = document.elementFromPoint(boite.left + boite.width / 2, boite.top + boite.height / 2);
            if (centre && centre !== el && !el.contains(centre)) sortie.couvertsAuRepos += 1;
          }
        }
      }
      return sortie;
    });
    verifier(mesure.sousLeBouton === 0 && mesure.couvertsAuRepos === 0 && mesure.cachesALaFin.length === 0,
      `${largeur} px ${route || "/"} : Clavier sans rien dessous (fin du défilement : ${mesure.cachesALaFin.length} cachés ; cibles au repos couvertes : ${mesure.couvertsAuRepos} ; bande ${mesure.bandeHauteur} px pour un bouton de ${mesure.boutonHauteur} px)`);
    await contexte.close();
  }
}

// Onglets : même hauteur, libellé sur une ligne, pastille en haut à droite de l’icône sans la toucher.
for (const largeur of [320, 390]) {
  const { contexte, page } = await ouvrir(largeur, 700, "light", "");
  const mesure = await page.evaluate(() => {
    const onglets = [...document.querySelectorAll('[role="tab"]')].map((o) => o.getBoundingClientRect().height);
    const libelles = [...document.querySelectorAll(".segmente-libelle")].map((l) => { const h = l.getBoundingClientRect().height; return h / parseFloat(getComputedStyle(l).lineHeight); });
    const icone = document.querySelector('#onglet-panneau-telephone-messagerie .segmente-icone svg').getBoundingClientRect();
    const pastille = document.querySelector("#onglet-panneau-telephone-messagerie .segmente-badge").getBoundingClientRect();
    const onglet = document.querySelector("#onglet-panneau-telephone-messagerie").getBoundingClientRect();
    const touche = pastille.left < icone.right - 0.5 && pastille.right > icone.left + 0.5 && pastille.top < icone.bottom - 0.5 && pastille.bottom > icone.top + 0.5;
    return { hauteurs: onglets.map(Math.round), lignes: libelles.map((n) => Math.round(n)), touche, aDroite: pastille.left >= icone.right - 0.5, enHaut: pastille.top < icone.top + icone.height / 2, dedans: pastille.right <= onglet.right && pastille.top >= onglet.top };
  });
  verifier(new Set(mesure.hauteurs).size === 1 && mesure.lignes.every((n) => n === 1), `${largeur} px : trois onglets de même hauteur (${mesure.hauteurs}), libellés sur ${mesure.lignes} ligne(s)`);
  verifier(!mesure.touche && mesure.aDroite && mesure.enHaut && mesure.dedans, `${largeur} px : la pastille est en haut à droite de l’icône, sans la toucher`);
  await contexte.close();
}

// En-tête : la flèche de retour n’apparaît qu’en dehors des vues racines (Récents, Contacts, Boîte vocale).
for (const [route, attendu] of [["", false], ["/contacts", false], ["/boite-vocale", false], ["/clavier", true], ["/numero", true]]) {
  const { contexte, page } = await ouvrir(390, 844, "light", route);
  await page.waitForTimeout(150);
  const visible = await page.evaluate(() => { const b = document.getElementById("retour-ecran"); return !!b && !b.hidden && b.getBoundingClientRect().width > 0; });
  verifier(visible === attendu, `${route || "/"} : flèche de retour ${attendu ? "visible" : "absente"}`);
  await contexte.close();
}

// Typographie : aucune ligne ne commence par une ponctuation double, aucun séparateur ne traîne.
for (const largeur of [320, 390]) {
  for (const route of ["", "/contacts", "/boite-vocale"]) {
    const { contexte, page } = await ouvrir(largeur, 700, "light", route);
    const fautes = await page.evaluate(() => {
      const fautes = [];
      const marcheur = document.createTreeWalker(document.querySelector(".telephone-app"), NodeFilter.SHOW_TEXT);
      let ligne = null;
      for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) {
        const texte = noeud.textContent;
        if (/ [:;!?»]/.test(texte) || /«[ ]/.test(texte)) fautes.push(`espace sécable : ${texte.trim().slice(0, 40)}`);
        // Début de chaque ligne rendue : jamais « : », « ; », « ! », « ? », « · » ou « , » en tête.
        const plage = document.createRange();
        let debut = "";
        for (let i = 0; i < texte.length; i += 1) {
          plage.setStart(noeud, i); plage.setEnd(noeud, i + 1);
          const r = plage.getClientRects()[0];
          if (!r) continue;
          if (r.width === 0) continue;
          if (ligne === null || r.top > ligne + 2 || r.top < ligne - 2) { ligne = r.top; debut = texte[i]; if (/[:;!?»·,.]/.test(debut)) fautes.push(`ligne commençant par « ${debut} » : ${texte.trim().slice(0, 40)}`); }
        }
      }
      for (const el of document.querySelectorAll(".tel-organisme")) if (el.scrollHeight > el.clientHeight + 1) fautes.push("organisme sur plus d’une ligne");
      return fautes;
    });
    verifier(fautes.length === 0, `${largeur} px ${route || "/"} : typographie des lignes ${fautes.join(" ; ")}`);
    await contexte.close();
  }
}

// En-tête : fond opaque (clair et sombre), ronds ✕ et bogue entièrement dans l’en-tête.
for (const largeur of [320, 390]) {
  for (const theme of ["light", "dark"]) {
    const { contexte, page } = await ouvrir(largeur, 700, theme, "/boite-vocale");
    await page.waitForSelector(".tel-vocal");
    const mesure = await page.evaluate(async () => {
      const cadre = document.querySelector(".admin-cadre");
      cadre.scrollTo(0, 330);
      await new Promise((ok) => setTimeout(ok, 80));
      const header = document.querySelector(".admin-header");
      const boite = header.getBoundingClientRect();
      const fond = getComputedStyle(header).backgroundColor;
      const alpha = (() => {
        const m = fond.match(/[\d.]+/g);
        if (!m) return 1;
        if (/^rgba?\(/.test(fond) && m.length >= 4) return Number(m[3]);
        if (fond.startsWith("oklab") && m.length >= 4) return Number(m[3]);
        if (fond.startsWith("oklch") && m.length >= 4) return Number(m[3]);
        return 1;
      })();
      const filtre = getComputedStyle(header).backdropFilter || getComputedStyle(header).webkitBackdropFilter;
      const ronds = ["quitter-rapidement", "signaler-bogue"].map((classe) => {
        const el = document.querySelector("." + classe);
        const r = el.getBoundingClientRect();
        return {
          classe,
          hors: r.top < boite.top - 0.5 || r.bottom > boite.bottom + 0.5 || r.right > boite.right + 0.5 || r.left < boite.left - 0.5,
          dessus: +(r.top - boite.top).toFixed(2),
          dessous: +(boite.bottom - r.bottom).toFixed(2),
        };
      });
      return { alpha, filtre, fond, ronds, hauteur: Math.round(boite.height) };
    });
    verifier(mesure.alpha >= 0.99 && (!mesure.filtre || mesure.filtre === "none"),
      `${largeur} px ${theme} : en-tête opaque (alpha ${mesure.alpha}, filtre « ${mesure.filtre} »)`);
    verifier(mesure.ronds.every((r) => !r.hors),
      `${largeur} px ${theme} : ronds ✕ et bogue dans l’en-tête (${mesure.ronds.map((r) => `${r.classe} +${r.dessus}/-${r.dessous}`).join(", ")})`);
    await contexte.close();
  }
}

// Boîte vocale : la rangée Rappeler / Supprimer est équilibrée (marges gauche et droite à 1 px près).
for (const largeur of [320, 390]) {
  const { contexte, page } = await ouvrir(largeur, 700, "light", "/boite-vocale");
  await page.waitForSelector(".tel-vocal .actions");
  const mesure = await page.evaluate(() => {
    return [...document.querySelectorAll(".tel-vocal")].map((carte) => {
      const style = getComputedStyle(carte);
      const boite = carte.getBoundingClientRect();
      const boutons = [...carte.querySelectorAll(".actions .btn")].map((b) => b.getBoundingClientRect());
      const interieurGauche = boite.left + parseFloat(style.borderLeftWidth);
      const interieurDroite = boite.right - parseFloat(style.borderRightWidth);
      const gauche = boutons[0].left - interieurGauche;
      const droite = interieurDroite - boutons[boutons.length - 1].right;
      return { gauche, droite, delta: Math.abs(droite - gauche), largeurs: boutons.map((b) => Math.round(b.width)) };
    });
  });
  const fautes = mesure.filter((m) => m.delta > 1);
  verifier(fautes.length === 0 && mesure.every((m) => m.largeurs[0] === m.largeurs[1]),
    `${largeur} px : Rappeler / Supprimer équilibrés (${mesure.map((m) => `Δ${m.delta.toFixed(2)} px, ${m.largeurs.join("/")}`).join(" ; ")})`);
  await contexte.close();
}


await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est bon.");
process.exit(echecs ? 1 : 0);
