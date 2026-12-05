#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours et mesures de la page Téléphone dans un vrai navigateur.
   - Petit écran (320, 360, 390, 412 px) : composants Material Web, liste à plat, onglets primaires, bouton Clavier
     étendu qui se réduit, en-tête, zones sûres. Mesures avec getBoundingClientRect et elementFromPoint.
   - Bureau (768, 1280 px) : la mise en page d’origine, inchangée.
   Nécessite un navigateur et playwright-core (ou playwright). N’est pas lancé par `node --test`.
   Usage : node e2e/telephone.mjs
           NAVIGATEUR=firefox node e2e/telephone.mjs        (Firefox ; pas de zones sûres ni de mode installé)
           APPLI=1 node e2e/telephone.mjs                   (Chrome en mode standalone, avec zones sûres d’un iPhone) */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const NAVIGATEUR = process.env.NAVIGATEUR === "firefox" ? "firefox" : "chromium";
const APPLI = process.env.APPLI === "1" && NAVIGATEUR === "chromium";
// Zones sûres d’un téléphone à encoche (portrait) : haut 47 px, bas 34 px.
const LATERAL = APPLI ? Number(process.env.LATERAL || 0) : 0; // LATERAL=44 simule une encoche en paysage
const ZONES = APPLI ? { top: 47, bottom: 34, left: LATERAL, right: LATERAL } : { top: 0, bottom: 0, left: 0, right: 0 };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet))[NAVIGATEUR]; if (moteur) break; } catch { /* essai suivant */ }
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
const navigateur = await moteur.launch(NAVIGATEUR === "chromium" ? { executablePath: chrome, args: ["--no-sandbox"] } : {});

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

async function ouvrir(largeur, hauteur, theme, route) {
  const options = { viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600 };
  if (NAVIGATEUR === "chromium") options.isMobile = largeur < 600;
  const contexte = await navigateur.newContext(options);
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  if (APPLI) {
    const cdp = await contexte.newCDPSession(page);
    // Chrome ne simule pas (display-mode: standalone) ici : on prend la branche iOS de index.html (navigator.standalone), qui pose la même classe html.appli.
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "display-mode", value: "standalone" }] });
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: ZONES });
  }
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone${route}`);
  await page.waitForSelector(".telephone-app");
  if (largeur < 768 && !/clavier|numero/.test(route)) await page.waitForSelector("md-primary-tab", { state: "attached" });
  await page.waitForTimeout(250);
  return { contexte, page };
}

// Les composants Material déplacent les attributs aria-* de l’hôte vers le bouton de leur ombre.
const ariaInterne = (page, selecteur, nom) => page.$eval(selecteur, (el, attribut) => (el.shadowRoot?.querySelector(`[${attribut}]`) || el).getAttribute(attribut), nom);

const LARGEURS = [[320, 640], [360, 740], [390, 844], [412, 915]];
const ROUTES = [["Récents", ""], ["Contacts", "/contacts"], ["Boîte vocale", "/boite-vocale"]];
const APPELS = "[data-composer-numero], [data-appel], [data-texto-contact], [data-lire-vocal], [data-supprimer-vocal]";

console.log(`Navigateur : ${NAVIGATEUR}${APPLI ? " (standalone, zones sûres 47/34)" : ""}`);

// ---------- Parcours ----------
for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(390, 844, theme, "");
  verifier(await page.locator("md-list-item.tel-recent").count() >= 4, `${theme} : Récents en liste Material`);
  await page.click(".tel-bouton-clavier");
  await page.waitForSelector(".tel-clavier-materiel, .tel-clavier");
  verifier(page.url().endsWith("/telephone/clavier"), `${theme} : le bouton Clavier ouvre le clavier`);
  for (const touche of "4185550143") await page.click(`[data-touche="${touche}"]`);
  verifier(await page.inputValue("#numero-compose") === "418 555-0143", `${theme} : numéro au format 418 555-0143`);
  await page.click("[data-effacer-touche]");
  verifier(await page.inputValue("#numero-compose") === "418 555-014", `${theme} : effacer`);
  await page.click('[data-touche="3"]');
  await page.click("[data-appeler-numero]");
  await page.waitForSelector("#appel-plein[open]");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(390, 844, "light", "");
  const avant = await page.locator("md-list-item.tel-recent").count();
  await page.click("md-list-item.tel-recent [data-composer-numero]");
  await page.waitForSelector("#appel-plein[open]");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  verifier(await page.locator("md-list-item.tel-recent").count() === avant + 1, "Rappeler ajoute un appel aux Récents");

  await contexte.close();
}

{
  const { contexte, page } = await ouvrir(390, 844, "light", "/boite-vocale");
  verifier(await ariaInterne(page, ".tel-vocal-entete", "aria-expanded") === "true", "le premier message est déplié (aria-expanded sur le bouton interne) : lecteur et transcription dans la ligne");
  const lignes = await page.locator(".tel-vocal-entete").count();
  verifier(lignes >= 3 && await page.locator(".tel-vocal-corps:not([hidden])").count() === 1, "les autres messages sont repliés");
  await page.click(".tel-vocal:nth-child(2) .tel-vocal-entete");
  verifier(await page.locator(".tel-vocal-corps:not([hidden])").count() === 2, "toucher une ligne la déplie");
  await page.click(".tel-vocal:nth-child(2) .tel-vocal-entete");
  verifier(await page.locator(".tel-vocal-corps:not([hidden])").count() === 1, "toucher la ligne dépliée la replie");
  await page.click(".tel-lecture");
  await page.waitForTimeout(1200);
  verifier(await ariaInterne(page, ".tel-lecture", "aria-pressed") === "true" && await page.$eval(".tel-lecture .tel-icone-pause", (el) => getComputedStyle(el).display) === "block", "la lecture démarre : aria-pressed vrai et icône de pause");
  verifier(await page.$eval(".tel-progression", (el) => el.value) > 0.5, "la barre avance");
  await page.click(".tel-lecture");
  verifier(await ariaInterne(page, ".tel-lecture", "aria-pressed") === "false" && await page.$eval(".tel-lecture .tel-icone-lecture", (el) => getComputedStyle(el).display) === "block", "la pause remet la barre au début");

  await page.focus("md-primary-tab[active]");
  for (const [touche, fin, texte] of [["ArrowLeft", "/telephone/contacts", "flèche gauche : Contacts"], ["ArrowLeft", "/telephone", "flèche gauche : Récents"], ["ArrowRight", "/telephone/contacts", "flèche droite : Contacts"], ["ArrowRight", "/telephone/boite-vocale", "flèche droite : Boîte vocale"]]) {
    await page.keyboard.press(touche);
    await page.waitForTimeout(450);
    verifier(page.url().endsWith(fin), texte);
  }
  verifier(await page.evaluate(() => document.activeElement?.closest("md-primary-tab")?.hasAttribute("active")), "le focus suit l’onglet actif");
  await contexte.close();
}

// ---------- Position du premier appel (avant : bouton d’appel centré à 303 px, ligne à 262 px) ----------
for (const [largeur, hauteur] of LARGEURS) {
  const { contexte, page } = await ouvrir(largeur, hauteur, "light", "");
  const m = await page.evaluate(() => {
    const ligne = document.querySelector("md-list-item.tel-recent").getBoundingClientRect();
    const bouton = document.querySelector("md-list-item.tel-recent [data-composer-numero]").getBoundingClientRect();
    return { ligne: Math.round(ligne.top), centre: Math.round(bouton.top + bouton.height / 2), entete: Math.round(document.querySelector(".admin-header").getBoundingClientRect().bottom), banniere: Math.round(document.querySelector(".demo-banner").getBoundingClientRect().bottom) };
  });
  console.log(`  mesure ${largeur} px : premier appel, ligne à ${m.ligne} px, bouton d’appel centré à ${m.centre} px (en-tête ${m.entete}, bannière ${m.banniere})`);
  const encoche = ZONES.top;
  verifier(m.centre - encoche <= 230, `${largeur} px : le premier appel est haut (bouton d’appel centré à ${m.centre} px${encoche ? `, dont ${encoche} px d’encoche` : ""} ; avant : ${303 + encoche} px)`);
  await contexte.close();
}

// ---------- Cibles tactiles : au moins 48 px pour les contrôles Material, 44 px pour les autres ----------
for (const [largeur, hauteur] of LARGEURS) {
  for (const [nom, route] of ROUTES) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const mesure = await page.evaluate(() => {
      const petits = [];
      const material = "md-icon-button, md-filled-tonal-icon-button, md-filled-icon-button, md-primary-tab, md-fab, md-list-item[type=button]";
      for (const el of document.querySelectorAll(`.telephone-app ${material.split(", ").join(", .telephone-app ")}, .telephone-app button, .telephone-app a, .telephone-app summary`)) {
        const boite = el.getBoundingClientRect();
        if (boite.width === 0 || getComputedStyle(el).visibility === "hidden" || !el.checkVisibility()) continue;
        const exige = el.matches(material) ? 47.5 : 43.5;
        if (boite.width < exige || boite.height < exige) petits.push(`${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 24)} ${Math.round(boite.width)}x${Math.round(boite.height)}`);
      }
      return { petits, debordement: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    verifier(mesure.petits.length === 0 && mesure.debordement <= 0, `${largeur} px ${nom} : cibles de 48 px (Material) ou 44 px, sans débordement ${mesure.petits.join(", ")}`);
    await contexte.close();
  }
}

// ---------- Bouton Clavier : étendu, rond au défilement, jamais sur un bouton d’appel ----------
for (const [largeur, hauteur] of LARGEURS) {
  for (const [nom, route] of ROUTES) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const mesure = await page.evaluate(async ({ appels }) => {
      const cadre = document.querySelector(".admin-cadre");
      const max = cadre.scrollHeight - cadre.clientHeight;
      const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const inter = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      const visibles = (selecteur) => [...document.querySelectorAll(selecteur)].filter((e) => !e.closest(".tel-bouton-clavier") && e.checkVisibility() && e.getBoundingClientRect().width > 0);
      const sortie = { defile: false, positions: 0, boutonsCouverts: 0, boutonsCouvertsEtendu: 0, ciblesAuRepos: 0, pointsEtrangers: 0, rond: null, etendu: null, finCaches: [], spacer: 0, boutonH: 0, marge: 0, nom: "" };
      const fab = () => document.querySelector(".tel-bouton-clavier");
      const mesureEtat = (y, etat) => {
        const f = fab().getBoundingClientRect();
        for (const el of visibles(appels)) if (inter(el.getBoundingClientRect(), f) > 0) { if (etat === "rond") sortie.boutonsCouverts += 1; else sortie.boutonsCouvertsEtendu += 1; }
        // Aucun autre point de la surface du bouton ne doit tomber sur un contrôle étranger.
        for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.2, 0.5, 0.8]) {
          const cible = document.elementFromPoint(f.left + f.width * fx, f.top + f.height * fy);
          if (cible && cible.closest(appels) && !cible.closest(".tel-bouton-clavier")) sortie.pointsEtrangers += 1;
        }
        sortie.positions += 1;
      };
      sortie.defile = max > 100;
      mesureEtat(0, "etendu");
      // Descente : le bouton se réduit en rond.
      for (let y = 0; y <= max; y += 40) { cadre.scrollTo(0, y); await attendre(40); if (y > 60) mesureEtat(y, "rond"); }
      cadre.scrollTo(0, max); await attendre(120);
      sortie.rond = { largeur: Math.round(fab().getBoundingClientRect().width), hauteur: Math.round(fab().getBoundingClientRect().height), etendu: fab().hasAttribute("label") };
      // Fin du défilement : rien d’interactif ne reste sous le bouton, même étendu.
      const f = fab().getBoundingClientRect();
      const tel = document.querySelector(".tel-fin")?.getBoundingClientRect();
      sortie.spacer = tel ? Math.round(tel.height) : 0;
      sortie.boutonH = Math.round(f.height);
      const etendue = { left: f.left - 80, right: f.right + 80, top: f.top, bottom: f.bottom };
      for (const el of visibles("#admin-main button, #admin-main a, #admin-main summary, #admin-main input, #admin-main md-icon-button, #admin-main md-filled-tonal-icon-button, #admin-main md-filled-icon-button, #admin-main md-list-item[type=button]")) {
        if (inter(el.getBoundingClientRect(), etendue) > 0) sortie.finCaches.push((el.getAttribute("aria-label") || el.textContent).trim().slice(0, 24));
      }
      const dernier = Math.max(0, ...visibles("#admin-main button, #admin-main a, #admin-main summary, #admin-main md-icon-button, #admin-main md-filled-tonal-icon-button, #admin-main md-list-item[type=button]").map((e) => e.getBoundingClientRect().bottom));
      sortie.marge = Math.round(f.top - dernier);
      // Remontée : le bouton redevient étendu (dès 360 px).
      for (let y = max; y >= 0; y -= 40) { cadre.scrollTo(0, y); await attendre(40); if (y < max - 80 && y > 60) mesureEtat(y, "etendu"); }
      cadre.scrollTo(0, 0); await attendre(350);
      sortie.etendu = { etendu: fab().hasAttribute("label"), largeur: Math.round(fab().getBoundingClientRect().width) };
      return sortie;
    }, { appels: APPELS });
    const etenduAttendu = largeur >= 360;
    if (mesure.defile) verifier(mesure.rond.hauteur === 56 && mesure.rond.largeur === 56 && !mesure.rond.etendu, `${largeur} px ${nom} : le bouton se réduit en rond de 56 px en descendant (${mesure.rond.largeur}×${mesure.rond.hauteur})`);
    else console.log(`  ${largeur} px ${nom} : la liste tient dans l’écran, pas de défilement, le bouton reste étendu`);
    verifier(mesure.boutonsCouverts === 0 && mesure.pointsEtrangers === 0, `${largeur} px ${nom} : rond, il ne couvre aucun bouton d’appel, de lecture ni de suppression (${mesure.positions} positions)`);
    verifier(mesure.boutonsCouvertsEtendu === 0, `${largeur} px ${nom} : étendu, il ne couvre aucun bouton non plus`);
    verifier(mesure.etendu.etendu === etenduAttendu && (etenduAttendu ? mesure.etendu.largeur > 56 : mesure.etendu.largeur === 56), `${largeur} px ${nom} : en remontant, bouton ${etenduAttendu ? "étendu" : "toujours rond (étroit)"} (${mesure.etendu.largeur} px)`);
    verifier(mesure.finCaches.length === 0 && mesure.marge >= 8 && mesure.spacer >= mesure.boutonH + 12, `${largeur} px ${nom} : fin du défilement, rien dessous (${mesure.finCaches.length} caché ; réserve ${mesure.spacer} px pour un bouton de ${mesure.boutonH} px ; marge ${mesure.marge} px)`);
    await contexte.close();
  }
}

// ---------- Onglets primaires : même hauteur, une ligne, pastille en haut à droite de l’icône ----------
for (const [largeur, hauteur] of LARGEURS) {
  const { contexte, page } = await ouvrir(largeur, hauteur, "light", "");
  const m = await page.evaluate(() => {
    const onglets = [...document.querySelectorAll("md-primary-tab")];
    const hauteurs = onglets.map((o) => Math.round(o.getBoundingClientRect().height));
    const largeurs = onglets.map((o) => Math.round(o.getBoundingClientRect().width));
    const piste = document.querySelector("md-tabs").getBoundingClientRect();
    const libelle = onglets[2].shadowRoot?.querySelector(".label, slot:not([name])")?.getBoundingClientRect?.();
    const icone = onglets[2].querySelector(".tel-onglet-icone svg").getBoundingClientRect();
    const pastille = onglets[2].querySelector(".tel-pastille").getBoundingClientRect();
    const onglet = onglets[2].getBoundingClientRect();
    const touche = pastille.left < icone.right - 0.5 && pastille.right > icone.left + 0.5 && pastille.top < icone.bottom - 0.5 && pastille.bottom > icone.top + 0.5;
    return { hauteurs, largeurs, pleine: Math.round(piste.width) === Math.round(document.documentElement.clientWidth), touche, aDroite: pastille.left >= icone.right - 0.5, enHaut: pastille.top < icone.top + icone.height / 2, dedans: pastille.right <= onglet.right && pastille.top >= onglet.top, hauteurLibelle: libelle ? Math.round(libelle.height) : 0, actif: onglets.map((o) => o.hasAttribute("active")) };
  });
  verifier(new Set(m.hauteurs).size === 1 && m.hauteurs[0] >= 48, `${largeur} px : trois onglets de même hauteur (${m.hauteurs}), pleine largeur ${m.pleine}`);
  verifier(!m.touche && m.aDroite && m.enHaut && m.dedans, `${largeur} px : la pastille de la Boîte vocale est en haut à droite de l’icône, sans la toucher`);
  verifier(m.actif.filter(Boolean).length === 1 && m.actif[0], `${largeur} px : un seul onglet actif (Récents)`);
  const barre = await page.evaluate(() => {
    const visible = (el) => !!el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== "none";
    const actif = document.querySelector(".barre-onglets .onglet[aria-current='page']");
    return { actifBadge: visible(actif?.querySelector(".onglet-badge")), autres: [...document.querySelectorAll(".barre-onglets .onglet:not([aria-current='page']) .onglet-badge")].filter(visible).length, enPage: visible(document.querySelector(".tel-pastille")) };
  });
  verifier(!barre.actifBadge && barre.enPage && barre.autres >= 1, `${largeur} px : le « 3 » n’est pas doublé (barre du bas sans compte sur Téléphone, ${barre.autres} autre(s) compte(s) gardé(s), pastille dans l’onglet Boîte vocale)`);
  await contexte.close();
}

// ---------- En-tête : opaque, ronds dans l’en-tête, numéro en sous-titre, retour, bannière discrète ----------
for (const [largeur, hauteur] of LARGEURS) {
  for (const theme of ["light", "dark"]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, theme, "/boite-vocale");
    const m = await page.evaluate(async () => {
      const placer = () => {
        const onglets = document.querySelector("md-tabs").getBoundingClientRect();
        const banniere = document.querySelector(".demo-banner").getBoundingClientRect();
        const boite = document.querySelector(".admin-header").getBoundingClientRect();
        const premier = document.querySelector("md-list-item")?.getBoundingClientRect();
        return {
          sousBanniere: Math.abs(onglets.top - banniere.bottom) <= 1,
          sousEntete: Math.abs(onglets.top - boite.bottom) <= 1,
          premierSousOnglets: !premier || premier.top >= onglets.bottom - 1,
        };
      };
      const repos = placer();
      const cadre = document.querySelector(".admin-cadre");
      cadre.scrollTo(0, 300);
      await new Promise((ok) => setTimeout(ok, 80));
      const entete = document.querySelector(".admin-header");
      const boite = entete.getBoundingClientRect();
      const style = getComputedStyle(entete);
      const alpha = (() => { const n = style.backgroundColor.match(/[\d.]+/g) || []; return n.length >= 4 && /^(rgba|oklab|oklch|color)/.test(style.backgroundColor) ? Number(n[n.length - 1]) : 1; })();
      const ronds = ["quitter-rapidement", "signaler-bogue"].map((classe) => {
        const r = document.querySelector("." + classe).getBoundingClientRect();
        return { classe, hors: r.top < boite.top - 0.5 || r.bottom > boite.bottom + 0.5 || r.right > innerWidth + 0.5, haut: Math.round(r.height) };
      });
      const sous = document.getElementById("titre-sous");
      const titre = document.getElementById("titre").getBoundingClientRect();
      const s = sous.getBoundingClientRect();
      // Zone tactile du sous-titre : 44 px de haut, sans bouton d’en-tête par-dessus.
      // Du haut de l’en-tête à son bord bas : au moins 44 px.
      const haut = Math.max(boite.top + 2, s.top - 30);
      const bas = boite.bottom - 2;
      const sonde = [0.1, 0.5, 0.9].flatMap((fx) => [haut, (haut + bas) / 2, bas].map((y) => document.elementFromPoint(s.left + Math.min(s.width, 150) * fx, y)));
      const banniere = document.querySelector(".demo-banner").getBoundingClientRect();
      const defile = cadre.scrollTop > 0 && banniere.bottom <= boite.bottom + 1;
      const place = placer();
      // Au repos, pas de vide sous la bannière ni de premier élément recouvert.
      // Si la liste défile assez pour faire partir la bannière, les onglets se collent sous l’en-tête.
      const collesEnHaut = repos.sousBanniere && repos.premierSousOnglets && (defile ? place.sousEntete : true);
      const barre = getComputedStyle(document.querySelector(".barre-onglets"));
      const barreOpaque = !/rgba|oklab|oklch|color\(/.test(barre.backgroundColor) || /,\s*1\)$|\/\s*1\)$/.test(barre.backgroundColor);
      return { collesEnHaut, defile, barreOpaque: barreOpaque && barre.backdropFilter === "none", alpha, filtre: style.backdropFilter, ronds, enteteH: Math.round(boite.height), sousVisible: !sous.hidden && s.width > 0, sousTexte: sous.textContent.trim(), sousSousTitre: s.top >= titre.bottom - 2, zoneTactile: sonde.every((e) => e && e.closest("#titre-sous")) && boite.height >= 44, banniereH: Math.round(banniere.height), bannierePolice: parseFloat(getComputedStyle(document.querySelector(".demo-banner")).fontSize) };
    });
    verifier(m.alpha >= 0.99 && (!m.filtre || m.filtre === "none"), `${largeur} px ${theme} : en-tête opaque`);
    verifier(m.collesEnHaut && m.barreOpaque, `${largeur} px ${theme} : onglets collés sous ${m.defile ? "l’en-tête au défilement" : "la bannière (rien à défiler)"}, barre du bas opaque`);
    verifier(m.ronds.every((r) => !r.hors && r.haut === 44), `${largeur} px ${theme} : Quitter et Signaler de 44 px, dans l’en-tête (en-tête ${m.enteteH} px)`);
    verifier(m.sousVisible && /Mon numéro\s+418 555-0142/.test(m.sousTexte) && m.sousSousTitre, `${largeur} px ${theme} : « Mon numéro » est en sous-titre de l’en-tête (${m.sousTexte})`);
    verifier(m.zoneTactile, `${largeur} px ${theme} : le sous-titre a une zone tactile de 44 px`);
    verifier(m.banniereH <= 24 && m.bannierePolice <= 12, `${largeur} px ${theme} : bannière de démo discrète (${m.banniereH} px de haut, police ${m.bannierePolice} px)`);
    await contexte.close();
  }
}
for (const [route, attendu] of [["", false], ["/contacts", false], ["/boite-vocale", false], ["/clavier", true], ["/numero", true]]) {
  const { contexte, page } = await ouvrir(390, 844, "light", route);
  await page.waitForTimeout(150);
  const visible = await page.evaluate(() => { const b = document.getElementById("retour-ecran"); return !!b && !b.hidden && b.getBoundingClientRect().width > 0; });
  verifier(visible === attendu, `${route || "/"} : flèche de retour ${attendu ? "visible" : "absente"}`);
  const sous = await page.evaluate(() => !document.getElementById("titre-sous").hidden);
  verifier(sous === (route === "" || route === "/contacts" || route === "/boite-vocale"), `${route || "/"} : sous-titre du numéro ${sous ? "affiché" : "absent"}`);
  await contexte.close();
}

// ---------- Typographie ----------
for (const [largeur, hauteur] of LARGEURS) {
  for (const [nom, route] of ROUTES) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const fautes = await page.evaluate(() => {
      const fautes = [];
      const marcheur = document.createTreeWalker(document.querySelector(".telephone-app"), NodeFilter.SHOW_TEXT);
      let ligne = null;
      for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) {
        const texte = noeud.textContent;
        if (/ [:;!?»]/.test(texte) || /«[ ]/.test(texte)) fautes.push(`espace sécable : ${texte.trim().slice(0, 40)}`);
        const plage = document.createRange();
        for (let i = 0; i < texte.length; i += 1) {
          plage.setStart(noeud, i); plage.setEnd(noeud, i + 1);
          const r = plage.getClientRects()[0];
          if (!r || r.width === 0) continue;
          if (ligne === null || r.top > ligne + 2 || r.top < ligne - 2) { ligne = r.top; if (/[:;!?»·,.]/.test(texte[i])) fautes.push(`ligne commençant par « ${texte[i]} » : ${texte.trim().slice(0, 40)}`); }
        }
      }
      return fautes;
    });
    verifier(fautes.length === 0, `${largeur} px ${nom} : typographie des lignes ${fautes.join(" ; ")}`);
    await contexte.close();
  }
}

// ---------- Zones sûres (mode installé, Chrome) ----------
if (APPLI) {
  for (const [largeur, hauteur] of LARGEURS) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", "");
    const m = await page.evaluate(() => {
      const entete = document.querySelector(".admin-header").getBoundingClientRect();
      const titre = document.getElementById("titre").getBoundingClientRect();
      const barre = document.querySelector(".barre-onglets").getBoundingClientRect();
      const f = document.querySelector(".tel-bouton-clavier").getBoundingClientRect();
      const q = document.querySelector(".quitter-rapidement").getBoundingClientRect();
      return { standalone: document.documentElement.classList.contains("appli"), titreHaut: Math.round(titre.top), enteteBas: Math.round(entete.bottom), fabBas: Math.round(barre.top - f.bottom), barreBas: Math.round(innerHeight - barre.bottom), quitterHaut: Math.round(q.top) };
    });
    verifier(m.standalone, `${largeur} px : l’application installée est reconnue (html.appli)`);
    verifier(m.titreHaut >= 47 && m.quitterHaut >= 47, `${largeur} px : titre (${m.titreHaut} px) et Quitter (${m.quitterHaut} px) sous l’encoche de 47 px`);
    verifier(m.fabBas >= 12, `${largeur} px : le bouton Clavier flotte ${m.fabBas} px au-dessus de la barre d’onglets (zone sûre du bas : 34 px)`);
    await contexte.close();
  }
}

// ---------- Zones sûres latérales : téléphone couché (encoches à gauche et à droite) ----------
if (APPLI && LATERAL) {
  for (const [largeur, hauteur] of [[667, 375], [736, 414]]) {
    for (const [nom, route] of ROUTES) {
      const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
      const l = await page.evaluate(() => {
        const bord = (el) => el.getBoundingClientRect();
        const premier = document.querySelector(".tel-avatar");
        const appel = document.querySelector("[data-composer-numero], [data-appel]");
        return { avatar: bord(premier).left, appel: innerWidth - bord(appel).right, quitter: innerWidth - bord(document.querySelector(".quitter-rapidement")).right, titre: bord(document.getElementById("titre")).left, debordement: document.documentElement.scrollWidth - innerWidth };
      });
      verifier(l.avatar >= LATERAL && l.appel >= LATERAL && l.quitter >= LATERAL && l.titre >= LATERAL && l.debordement <= 0, `${largeur}×${hauteur} ${nom} : zones sûres latérales de ${LATERAL} px respectées (avatar ${Math.round(l.avatar)}, appel ${Math.round(l.appel)}, Quitter ${Math.round(l.quitter)}, titre ${Math.round(l.titre)})`);
      await contexte.close();
    }
  }
}

// ---------- Bureau : rien ne change ----------
for (const [largeur, hauteur] of [[768, 900], [1280, 800]]) {
  for (const route of ["", "/contacts", "/boite-vocale", "/clavier", "/numero"]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route);
    const m = await page.evaluate(() => {
      const petits = [];
      for (const el of document.querySelectorAll(".telephone-app button, .telephone-app a, .telephone-app summary")) {
        const boite = el.getBoundingClientRect();
        if (boite.width === 0 || getComputedStyle(el).visibility === "hidden") continue;
        if (boite.width < 43.5 || boite.height < 43.5) petits.push(`${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30)} ${Math.round(boite.width)}x${Math.round(boite.height)}`);
      }
      return { petits, debordement: document.documentElement.scrollWidth - document.documentElement.clientWidth, materiel: !!document.querySelector("md-list, md-tabs, md-fab"), segmente: !!document.querySelector(".segmente-canaux"), puce: !!document.querySelector(".tel-chip-numero"), sous: !document.getElementById("titre-sous").hidden && getComputedStyle(document.getElementById("titre-sous")).display !== "none" };
    });
    verifier(m.petits.length === 0 && m.debordement <= 0 && !m.materiel && !m.sous && (m.segmente === (route !== "/numero")), `${largeur} px ${route || "/"} : mise en page de bureau inchangée (onglets segmentés ${m.segmente}, pas de composant Material, cibles de 44 px) ${m.petits.join(", ")}`);
    await contexte.close();
  }
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est bon.");
process.exit(echecs ? 1 : 0);
