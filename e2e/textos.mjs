#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours et mesures des Textos et du clavier téléphonique sur petit écran, dans un vrai navigateur.
   - Liste à plat, bouton « Nouveau » flottant, pastille des non lus, aperçus sur deux lignes au plus.
   - Nouveau message : titre dans l’en-tête, pastille de destinataire, saisie ancrée en bas, envoi actif seulement
     avec un destinataire et un texte, clavier virtuel simulé par une fenêtre plus basse.
   - Conversation : bulles, saisie en bas, dernier message visible au-dessus de la saisie.
   - Clavier téléphonique : suggestions, pavé en pilules ancré en bas, bouton « Appeler » allongé dans le tiers inférieur, filtrage T9.
   - Hauteur dynamique : la saisie et le clavier suivent un changement de fenêtre en cours de route (clavier virtuel simulé).
   - Bureau (768, 1280 px) : les anciennes interfaces, sans composants Material.
   Nécessite playwright-core (ou playwright) et un navigateur. N’est pas lancé par `node --test`.
   Usage : node e2e/textos.mjs */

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

async function ouvrir(largeur, hauteur, theme, route, attente) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, colorScheme: theme, hasTouch: largeur < 600, isMobile: largeur < 600 });
  const page = await contexte.newPage();
  page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
  await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), theme);
  await page.goto(`${ORIGINE}/index.html#/membre/messages/${route}`);
  await page.waitForSelector(attente);
  await page.waitForTimeout(300);
  return { contexte, page };
}

// Les composants Material déplacent les attributs aria-* de l’hôte vers le bouton de leur ombre.
const ariaInterne = (page, selecteur, nom) => page.$eval(selecteur, (el, attribut) => (el.shadowRoot?.querySelector(`[${attribut}]`) || el).getAttribute(attribut), nom);
const envoiActif = (page) => page.$eval(".msg-envoyer", (el) => !el.disabled);
const LARGEURS = [[390, 844], [412, 915]];

console.log("Navigateur : chromium");

// ---------- Liste des conversations ----------
for (const [largeur, hauteur] of LARGEURS) for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, "textos", "md-fab");
  const m = await page.evaluate(() => {
    const cadre = document.querySelector(".messagerie-materiel");
    const style = getComputedStyle(cadre);
    const lignes = [...document.querySelectorAll("md-list-item.msg-conversation-item")];
    const fab = document.querySelector(".msg-bouton-nouveau").getBoundingClientRect();
    const nom = lignes[0].querySelector(".tel-nom");
    const apercus = lignes.map((l) => {
      const el = l.querySelector(".msg-apercu");
      return Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    });
    const bord = Math.round(cadre.getBoundingClientRect().left);
    const droite = Math.round(document.documentElement.clientWidth - cadre.getBoundingClientRect().right);
    return {
      lignes: lignes.length,
      carte: style.borderTopWidth !== "0px" || style.backgroundColor !== "rgba(0, 0, 0, 0)",
      bordABord: bord === 0 && droite === 0,
      fab: { gauche: Math.round(fab.left), droite: Math.round(document.documentElement.clientWidth - fab.right), bas: Math.round(document.documentElement.clientHeight - fab.bottom), largeur: Math.round(fab.width), hauteur: Math.round(fab.height) },
      libelleFab: document.querySelector(".msg-bouton-nouveau").getAttribute("label"),
      graisseNom: Number(getComputedStyle(nom).fontWeight),
      apercus,
      pastilles: [...document.querySelectorAll(".msg-pastille-non-lu")].map((p) => p.textContent.trim()),
      nonLus: lignes.filter((l) => l.classList.contains("non-lu")).length,
      ancienBouton: Boolean(document.querySelector("[data-nouveau-texto]:not(md-fab)")),
      carteListe: Boolean(document.querySelector(".conversations-colonne")),
      debordement: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  verifier(m.lignes === 7 && !m.carteListe, `${largeur} px ${theme} : sept conversations en liste Material, sans carte`);
  verifier(!m.carte && m.bordABord, `${largeur} px ${theme} : liste à plat, bord à bord`);
  verifier(!m.ancienBouton && m.libelleFab === "Nouveau" && m.fab.largeur > 56 && m.fab.hauteur === 56, `${largeur} px ${theme} : bouton flottant étendu « Nouveau » (${m.fab.largeur}×${m.fab.hauteur}), plus de gros bouton en haut`);
  verifier(m.fab.droite >= 12 && m.fab.droite <= 24 && m.fab.bas > 60, `${largeur} px ${theme} : le bouton est en bas à droite (${m.fab.droite} px du bord droit, ${m.fab.bas} px du bas)`);
  verifier(m.graisseNom >= 600, `${largeur} px ${theme} : noms en gras (${m.graisseNom})`);
  verifier(m.apercus.every((n) => n >= 1 && n <= 2), `${largeur} px ${theme} : aperçus sur une ou deux lignes (${m.apercus})`);
  verifier(m.pastilles.length === m.nonLus && m.pastilles.length >= 4, `${largeur} px ${theme} : une pastille par conversation non lue (${m.pastilles})`);
  verifier(m.debordement <= 0, `${largeur} px ${theme} : aucun débordement horizontal`);
  await contexte.close();
}

// ---------- Bouton « Nouveau » : étendu en haut, rond en descendant, et rien dessous en fin de liste ----------
{
  const { contexte, page } = await ouvrir(390, 500, "light", "textos", "md-fab");
  const mesure = await page.evaluate(async () => {
    const cadre = document.querySelector(".admin-cadre");
    const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const fab = () => document.querySelector(".msg-bouton-nouveau");
    const sortie = { defile: cadre.scrollHeight - cadre.clientHeight > 40, etendu0: fab().hasAttribute("label") };
    cadre.scrollTo(0, cadre.scrollHeight); await attendre(150);
    const f = fab().getBoundingClientRect();
    sortie.rond = !fab().hasAttribute("label") && Math.round(f.width) === 56;
    const dernier = [...document.querySelectorAll("md-list-item")].at(-1).getBoundingClientRect();
    sortie.degage = dernier.bottom <= f.top - 8;
    cadre.scrollTo(0, 0); await attendre(150);
    sortie.etendu1 = fab().hasAttribute("label");
    return sortie;
  });
  verifier(mesure.defile, "fenêtre basse : la liste défile");
  verifier(mesure.etendu0 && mesure.rond && mesure.etendu1, "le bouton « Nouveau » se réduit en rond en descendant et revient étendu en haut");
  verifier(mesure.degage, "en fin de liste, la dernière conversation reste entièrement visible au-dessus du bouton");
  await contexte.close();
}

// ---------- Nouveau message ----------
for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(390, 844, theme, "textos", "md-fab");
  await page.click(".msg-bouton-nouveau");
  await page.waitForSelector("#dest-texte");
  verifier(page.url().endsWith("/textos/nouveau"), `${theme} : le bouton ouvre Nouveau message`);
  verifier(await page.textContent("#titre") === "Nouveau message", `${theme} : l’en-tête porte le titre « Nouveau message »`);
  verifier(await page.evaluate(() => !document.querySelector(".composer-barre, [data-fermer-texto]")), `${theme} : plus de boutons Annuler et Envoyer en haut`);
  verifier(await page.evaluate(() => document.activeElement?.id === "dest-texte"), `${theme} : le champ « À » a le focus`);
  verifier(await page.locator("md-list-item.msg-contact").count() === 4, `${theme} : les suggestions sont une liste de contacts avec avatar`);
  verifier(!await envoiActif(page), `${theme} : envoi inactif sans destinataire ni texte`);
  await page.keyboard.type("Atelier");
  verifier(await page.evaluate(() => [...document.querySelectorAll(".msg-contact")].filter((l) => !l.hidden).length) === 1, `${theme} : la liste se filtre à la frappe`);
  await page.fill("#dest-texte", "");
  await page.dispatchEvent("#dest-texte", "input");
  await page.click('md-list-item[data-choisir-contact="ct-samira"]');
  await page.waitForSelector("md-input-chip");
  verifier(await page.getAttribute("md-input-chip", "label") === "Samira Nguyen", `${theme} : le contact devient une pastille`);
  verifier(await page.evaluate(() => document.querySelector("#dest-texte").hidden && document.querySelector(".msg-contacts").hidden), `${theme} : champ et suggestions s’effacent sous la pastille`);
  verifier(await page.evaluate(() => document.activeElement?.id === "texte-nouveau"), `${theme} : le focus passe à la zone de message`);
  verifier(!await envoiActif(page), `${theme} : un destinataire sans texte, envoi encore inactif`);
  // Retirer la pastille
  await page.evaluate(() => document.querySelector("md-input-chip").shadowRoot.querySelector("button.trailing").click());
  await page.waitForTimeout(200);
  verifier(await page.evaluate(() => !document.querySelector("md-input-chip") && !document.querySelector("#dest-texte").hidden && document.querySelector("#contact-choisi").value === ""), `${theme} : retirer la pastille rend le champ et les suggestions`);
  // Numéro libre validé avec Entrée
  await page.keyboard.type("418 555-0100");
  await page.keyboard.press("Enter");
  await page.waitForSelector("md-input-chip");
  verifier(await page.getAttribute("md-input-chip", "label") === "418 555-0100", `${theme} : Entrée valide un numéro en pastille`);
  await page.keyboard.type("Bonjour");
  verifier(await envoiActif(page), `${theme} : envoi actif avec un destinataire et un texte`);
  await page.keyboard.press("Enter");
  verifier(await page.$eval("#texte-nouveau", (el) => el.value) === "Bonjour\n" && page.url().endsWith("/nouveau"), `${theme} : Entrée passe à la ligne, le message ne part pas`);
  await page.keyboard.type("Merci");
  const haut = await page.$eval("#texte-nouveau", (el) => el.getBoundingClientRect().height);
  verifier(haut > 48 && haut <= 128, `${theme} : la zone de saisie grandit avec le texte (${Math.round(haut)} px)`);
  await page.mouse.click(1, 1).catch(() => {});
  await page.click(".msg-envoyer");
  await page.waitForFunction(() => /textos\/conv-/.test(location.hash));
  await page.waitForSelector(".bulles .bulle.sortante");
  verifier(await page.textContent("#titre") === "418 555-0100", `${theme} : la conversation s’ouvre avec le numéro comme titre`);
  verifier(await page.evaluate(() => [...document.querySelectorAll(".bulle.sortante")].at(-1).textContent.includes("Bonjour")), `${theme} : le message envoyé est la dernière bulle`);
  await contexte.close();
}

// ---------- Saisie ancrée et clavier virtuel simulé (fenêtre plus basse) ----------
for (const [largeur, hauteur] of LARGEURS) for (const theme of ["light", "dark"]) for (const route of ["textos/conv-suivi", "textos/nouveau"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, route, ".msg-saisie");
  const nom = route.endsWith("nouveau") ? "nouveau message" : "conversation";
  const mesure = async () => page.evaluate(() => {
    // Bas de la zone visible de la saisie : le bas du champ plus sa marge de 8 px (le remplissage du bas passe sous la barre).
    const champ = document.querySelector(".msg-saisie textarea").getBoundingClientRect();
    const saisie = { top: document.querySelector(".msg-saisie").getBoundingClientRect().top, bottom: champ.bottom + 8 };
    const barre = document.querySelector(".barre-onglets");
    const bulle = [...document.querySelectorAll(".bulle")].at(-1)?.getBoundingClientRect();
    const cadre = document.querySelector(".admin-cadre");
    return {
      bas: Math.round(document.documentElement.clientHeight - saisie.bottom),
      barreVisible: getComputedStyle(barre).display !== "none",
      barreHaut: barre.getBoundingClientRect().top,
      saisieBas: saisie.bottom,
      saisieVisible: saisie.bottom > 0 && document.querySelector(".msg-saisie").getBoundingClientRect().top < document.documentElement.clientHeight,
      pageDefile: cadre.scrollHeight - cadre.clientHeight > 2 || document.documentElement.scrollHeight - document.documentElement.clientHeight > 2,
      dernierVisible: bulle ? bulle.bottom <= saisie.top + 1 && bulle.top >= 0 : null,
    };
  });
  const repos = await mesure();
  verifier(repos.barreVisible && Math.abs(repos.saisieBas - repos.barreHaut) <= 1.5, `${largeur} px ${theme} ${nom} : au repos, la saisie est ancrée juste au-dessus de la barre du bas`);
  verifier(!repos.pageDefile && repos.saisieVisible, `${largeur} px ${theme} ${nom} : pas de défilement de page, saisie visible`);
  if (route.includes("conv")) verifier(repos.dernierVisible, `${largeur} px ${theme} ${nom} : la dernière bulle est visible au-dessus de la saisie`);
  await page.focus("#texte-nouveau, #texte-message");
  await page.setViewportSize({ width: largeur, height: Math.round(hauteur * 0.52) });
  await page.waitForTimeout(400);
  const clavier = await mesure();
  verifier(!clavier.barreVisible && clavier.bas <= 1, `${largeur} px ${theme} ${nom} : clavier ouvert, la barre du bas s’efface et la saisie touche le bas de la fenêtre, à 1 px près de l’arrondi (${clavier.bas} px)`);
  verifier(!clavier.pageDefile && clavier.saisieVisible, `${largeur} px ${theme} ${nom} : clavier ouvert, saisie visible, pas de défilement de page`);
  if (route.includes("conv")) verifier(clavier.dernierVisible, `${largeur} px ${theme} ${nom} : clavier ouvert, la dernière bulle reste visible`);
  await contexte.close();
}

// ---------- Changement de hauteur en cours de route (412×915 puis 412×500) ----------
{
  const { contexte, page } = await ouvrir(412, 915, "light", "textos/conv-suivi", ".msg-saisie");
  const mesurer = async () => page.evaluate(() => {
    const champ = document.querySelector(".msg-saisie textarea").getBoundingClientRect();
    const bloc = document.querySelector(".msg-saisie").getBoundingClientRect();
    const barre = document.querySelector(".barre-onglets");
    const bulle = [...document.querySelectorAll(".bulle")].at(-1).getBoundingClientRect();
    const cadre = document.querySelector(".admin-cadre");
    const haut = document.documentElement.clientHeight;
    return {
      hauteur: haut,
      barreVisible: getComputedStyle(barre).display !== "none",
      saisieBas: champ.bottom + 8,
      barreHaut: barre.getBoundingClientRect().top,
      visible: bloc.bottom > 0 && bloc.top < haut,
      pageDefile: cadre.scrollHeight - cadre.clientHeight > 2,
      dernierVisible: bulle.bottom <= bloc.top + 1 && bulle.top >= 0,
    };
  });
  const haut = await mesurer();
  verifier(haut.hauteur === 915 && haut.barreVisible && Math.abs(haut.saisieBas - haut.barreHaut) <= 1.5 && haut.visible && !haut.pageDefile && haut.dernierVisible, "412×915 : saisie au-dessus de la barre, dernière bulle visible, pas de défilement de page");
  await page.focus("#texte-message");
  await page.setViewportSize({ width: 412, height: 500 });
  await page.waitForTimeout(400);
  const bas = await mesurer();
  verifier(bas.hauteur === 500 && !bas.barreVisible && bas.saisieBas - (500 - 1) <= 1 && bas.visible && !bas.pageDefile && bas.dernierVisible, `412×500 : saisie collée au bas (${Math.round(bas.saisieBas)} px), visible, dernière bulle visible, pas de défilement de page`);
  await contexte.close();
}

// ---------- Conversation ----------
{
  const { contexte, page } = await ouvrir(390, 844, "light", "textos", "md-fab");
  await page.click('md-list-item.msg-conversation-item[href="#/membre/messages/textos/conv-suivi"]');
  await page.waitForSelector(".msg-fil");
  const m = await page.evaluate(() => ({
    titre: document.querySelector("#titre").textContent,
    retour: Boolean(document.querySelector(".fil-texte .courriel-retour, .fil-entete")),
    bulles: document.querySelectorAll(".bulle").length,
    bouton: document.querySelector(".msg-envoyer")?.disabled,
    html: location.hash,
    nonLus: document.querySelectorAll(".msg-pastille-non-lu").length,
  }));
  verifier(m.titre === "Samira Nguyen" && !m.retour && m.bulles === 6, "toucher une conversation l’ouvre : nom dans l’en-tête, bulles, pas de lien « Retour » en double");
  await page.click(".bouton-retour");
  await page.waitForSelector("md-fab");
  verifier(await page.evaluate(() => document.querySelectorAll(".msg-pastille-non-lu").length) === 5, "la conversation ouverte est marquée lue : la flèche de retour ramène à la liste avec une pastille de moins (6 → 5)");
  await contexte.close();
}

// ---------- Clavier téléphonique ----------
for (const [largeur, hauteur] of [[320, 640], [360, 640], [360, 740], [390, 844], [412, 915]]) for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, "telephone/clavier", "#composeur");
  const m = await page.evaluate(() => {
    const c = document.querySelector(".tel-clavier-materiel");
    const style = getComputedStyle(c);
    const touches = [...document.querySelectorAll(".tel-clavier-materiel .tel-touche")].map((t) => t.getBoundingClientRect());
    const appel = document.querySelector(".tel-appel-pilule").getBoundingClientRect();
    const pave = document.querySelector(".tel-pave").getBoundingClientRect();
    const sugg = document.querySelector(".tel-suggeres").getBoundingClientRect();
    const barre = document.querySelector(".barre-onglets").getBoundingClientRect();
    const titre = document.querySelector(".tel-suggeres-titre");
    return {
      carte: style.borderTopWidth !== "0px" || style.backgroundColor !== "rgba(0, 0, 0, 0)",
      touches: touches.length,
      pilules: touches.every((r) => r.width - r.height >= 8 && r.height >= 56),
      rayonTouche: getComputedStyle(document.querySelector(".tel-clavier-materiel .tel-touche")).borderRadius,
      rayonPave: getComputedStyle(document.querySelector(".tel-pave")).borderRadius,
      appel: { l: Math.round(appel.width), h: Math.round(appel.height), centre: Math.round(appel.left + appel.width / 2), bas: Math.round(appel.bottom), haut: Math.round(appel.top) },
      libelle: (document.querySelector(".tel-appel-pilule")?.textContent || "").replace(/\s+/g, " ").trim(),
      milieu: Math.round(document.documentElement.clientWidth / 2),
      barreHaut: Math.round(barre.top),
      appelHaut: Math.round(appel.top),
      toucheBas: Math.round(Math.max(...touches.map((r) => r.bottom))),
      toucheMin: Math.min(...touches.map((r) => r.height)),
      pageDefile: document.querySelector(".admin-cadre").scrollHeight - document.querySelector(".admin-cadre").clientHeight > 2,
      rogne: [...document.querySelectorAll(".tel-clavier-materiel .tel-touche, .tel-appel-pilule")].some((el) => {
        const r = el.getBoundingClientRect();
        return r.top < -1 || r.bottom > document.documentElement.clientHeight + 1;
      }) || [...document.querySelectorAll(".tel-suggere")].filter((el) => !el.hidden).some((el) => {
        const r = el.getBoundingClientRect();
        const visible = Math.min(r.bottom, sugg.bottom, pave.top) - Math.max(r.top, sugg.top);
        if (visible <= 12 || r.bottom <= pave.top + 1) return false;
        // Une ligne qui dépasse seulement dans le défilement (overflow) n’est pas coupée par le pavé.
        const x = r.left + Math.min(24, r.width / 2);
        const y = pave.top + 8;
        const dessus = document.elementFromPoint(x, y);
        return !!(dessus && (el === dessus || el.contains(dessus)));
      }),
      jointif: Math.abs(sugg.bottom - pave.top) <= 2,
      remplit: sugg.top <= 200 && appel.bottom <= barre.top + 2 && sugg.height + pave.height > 200,
      suggeres: document.querySelectorAll(".tel-suggere").length,
      titre: titre && !titre.hidden ? titre.textContent.trim() : "",
      plus: Boolean(document.querySelector(".tel-touche-plus")),
      ancienneBarre: Boolean(document.querySelector("button.tel-appeler, .tel-appel-vert")),
      affichage: (() => {
        const el = document.querySelector(".tel-affichage");
        const r = el.getBoundingClientRect();
        return { h: Math.round(r.height), visible: r.height > 0 && getComputedStyle(el).display !== "none" && !el.hidden };
      })(),
    };
  });
  verifier(!m.carte && m.touches === 12, `${largeur} px ${theme} : clavier sans carte, douze touches`);
  verifier(m.pilules && m.toucheMin >= 56 && m.rayonTouche !== "50%", `${largeur} px ${theme} : touches en pilule d’au moins 56 px de haut (${Math.round(m.toucheMin)} px, rayon ${m.rayonTouche})`);
  verifier(m.libelle === "Appeler" && m.appel.h >= 56 && m.appel.l > m.appel.h && Math.abs(m.appel.centre - m.milieu) <= 2 && !m.ancienneBarre, `${largeur} px ${theme} : bouton « Appeler » en pilule ${m.appel.l}×${m.appel.h} px, centré`);
  verifier(m.appelHaut >= m.toucheBas && m.appel.bas <= m.barreHaut, `${largeur} px ${theme} : le bouton d’appel est sous les touches et au-dessus de la barre du bas (${m.appel.bas} ≤ ${m.barreHaut})`);
  verifier(m.appelHaut >= Math.round(hauteur * 2 / 3), `${largeur} px ${theme} : le bouton d’appel est dans le tiers inférieur de l’écran (haut ${m.appelHaut} ≥ ${Math.round(hauteur * 2 / 3)})`);
  verifier(m.titre === "Suggérés" && m.suggeres >= 3, `${largeur} px ${theme} : section Suggérés avec ${m.suggeres} contacts`);
  verifier(m.plus && /0 0$/.test(m.rayonPave) === false, `${largeur} px ${theme} : le 0 porte un + et le pavé a les coins arrondis en haut (${m.rayonPave})`);
  verifier(m.jointif && m.remplit && !m.pageDefile && !m.rogne, `${largeur} px ${theme} : la liste et le pavé occupent la hauteur, sans défilement de page ni élément coupé`);
  verifier(m.affichage.visible && m.affichage.h === 56, `${largeur} px ${theme} : la ligne de composition est visible à vide, hauteur fixe ${m.affichage.h} px`);
  await contexte.close();
}
{
  const { contexte, page } = await ouvrir(390, 844, "light", "telephone/clavier", "#composeur");
  const noms = () => page.evaluate(() => [...document.querySelectorAll(".tel-suggere")].filter((l) => !l.hidden).map((l) => l.dataset.nom));
  const avant = await noms();
  verifier(avant.includes("Samira Nguyen") && avant.length >= 3, `suggestions de départ : ${avant.join(", ")}`);
  for (const touche of "726") await page.click(`[data-touche="${touche}"]`);
  const t9 = await noms();
  verifier(t9.includes("Samira Nguyen") && !t9.includes("Atelier du Quai") && !t9.includes("Clinique du Quai"), `T9 726 (SAM) ne garde que Samira (${t9.join(", ")})`);
  verifier(await page.inputValue("#numero-compose") === "726" && await page.evaluate(() => document.querySelector(".tel-affichage").getBoundingClientRect().height > 0), "le numéro tapé s’affiche en grand au-dessus du pavé");
  await page.click("[data-effacer-touche]");
  await page.click("[data-effacer-touche]");
  await page.click("[data-effacer-touche]");
  for (const touche of "418") await page.click(`[data-touche="${touche}"]`);
  const parNumero = await noms();
  verifier(parNumero.every((nom) => ["Samira Nguyen", "Sophie Tremblay", "Atelier du Quai", "Clinique du Quai", "CLSC de la Haute-Ville"].includes(nom)) && parNumero.length >= 3, `418 filtre sur le numéro (${parNumero.join(", ")})`);
  // Effacer pour revenir à la liste, puis appel direct.
  for (let i = 0; i < 3; i += 1) await page.click("[data-effacer-touche]");
  await page.click('.tel-suggere-appel[data-appel-nom="Samira Nguyen"]');
  await page.waitForSelector("#appel-plein[open]");
  verifier(true, "l’icône téléphone d’une suggestion lance l’appel");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  await contexte.close();
}
{
  const { contexte, page } = await ouvrir(390, 844, "light", "telephone/clavier", "#composeur");
  for (const touche of "4185550143") await page.click(`[data-touche="${touche}"]`);
  verifier(await page.inputValue("#numero-compose") === "418 555-0143", "les touches en pilule composent le numéro");
  await page.click("[data-effacer-touche]");
  verifier(await page.inputValue("#numero-compose") === "418 555-014", "l’effacement retire un chiffre");
  await page.click('[data-touche="3"]');
  await page.click("[data-appeler-numero]");
  await page.waitForSelector("#appel-plein[open]");
  verifier(true, "le bouton Appeler lance l’appel");
  await page.click("[data-raccrocher]");
  await page.waitForSelector("#appel-plein:not([open])", { state: "attached" });
  await page.click(".bouton-retour");
  await page.waitForSelector("md-primary-tab");
  verifier(page.url().endsWith("/messages/telephone"), "la flèche de l’en-tête ferme le clavier et revient aux Récents");
  await contexte.close();
}
{
  const { contexte, page } = await ouvrir(390, 844, "light", "telephone/clavier", "#composeur");
  const zero = page.locator(".tel-clavier-materiel [data-touche='0']");
  await zero.hover();
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  verifier(await page.inputValue("#numero-compose") === "+", "un appui long sur 0 saisit le plus");
  await contexte.close();
}
{
  const { contexte, page } = await ouvrir(412, 915, "light", "telephone/clavier", "#composeur");
  const mesurer = () => page.evaluate(() => {
    const pave = document.querySelector(".tel-pave").getBoundingClientRect();
    const liste = document.querySelector(".tel-suggeres").getBoundingClientRect();
    const affichage = document.querySelector(".tel-affichage").getBoundingClientRect();
    return {
      paveTop: Math.round(pave.top),
      listeBottom: Math.round(liste.bottom),
      listeTop: Math.round(liste.top),
      affichageH: Math.round(affichage.height),
    };
  });
  const vide = await mesurer();
  await page.click('[data-touche="6"]');
  const rempli = await mesurer();
  await page.click("[data-effacer-touche]");
  const apres = await mesurer();
  const sautPave = Math.max(Math.abs(vide.paveTop - rempli.paveTop), Math.abs(rempli.paveTop - apres.paveTop));
  const sautListe = Math.max(Math.abs(vide.listeBottom - rempli.listeBottom), Math.abs(rempli.listeBottom - apres.listeBottom), Math.abs(vide.listeTop - rempli.listeTop), Math.abs(rempli.listeTop - apres.listeTop));
  verifier(vide.affichageH === 56 && rempli.affichageH === 56 && apres.affichageH === 56, `ligne de composition à hauteur fixe (vide ${vide.affichageH}, saisi ${rempli.affichageH}, effacé ${apres.affichageH})`);
  verifier(sautPave === 0 && sautListe === 0, `aucun saut de mise en page entre vide, saisie et effacement (pavé ${sautPave} px, liste ${sautListe} px)`);
  for (const touche of "418555") await page.click(`[data-touche="${touche}"]`);
  verifier(await page.inputValue("#numero-compose") === "418 555", "numéro prêt pour l’appui long sur effacer");
  const effacer = page.locator("[data-effacer-touche]");
  await effacer.hover();
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  await page.waitForTimeout(200);
  verifier(await page.inputValue("#numero-compose") === "", "un appui long sur effacer vide le numéro");
  verifier(await page.locator("#appel-plein[open]").count() === 0, "l’appui long jusqu’à vide ne déclenche aucun appel");
  await contexte.close();
}

// ---------- Bureau : les anciennes interfaces, sans composants Material ----------
// ---------- Bureau : les anciennes interfaces, sans composants Material ----------
for (const [largeur, hauteur] of [[768, 1000], [1280, 800]]) {
  for (const [route, attente, motif] of [["textos", ".messagerie-app", "[data-nouveau-texto]"], ["textos/nouveau", ".nouveau-texte", ".composer-barre"], ["textos/conv-suivi", ".saisie-texte", ".fil-entete"], ["telephone/clavier", ".tel-clavier", "button.tel-appeler"]]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route, attente);
    const m = await page.evaluate((selecteur) => ({ ancien: Boolean(document.querySelector(selecteur)), md: document.querySelectorAll("#admin-main md-fab, #admin-main md-list-item, #admin-main md-filled-icon-button, #admin-main md-input-chip").length }), motif);
    verifier(m.ancien && m.md === 0, `${largeur} px ${route} : mise en page de bureau conservée, sans composant Material`);
    await contexte.close();
  }
}

await navigateur.close();
serveur.close();
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Tout est bon.");
