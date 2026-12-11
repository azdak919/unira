#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours et mesures du Courriel sur petit écran, dans un vrai navigateur.
   - Liste : barre de recherche, lignes à plat, bouton flottant « Écrire », tiroir des dossiers (qui défile).
   - Lecture : une seule flèche de retour, actions en icônes accessibles, Répondre dans le tiers inférieur, déplacement.
   - Rédaction : champs à plat, corps sur toute la hauteur, sauvegarde automatique, retour, menu, reprise, suppression, envoi.
   - Hauteur dynamique : la mise en page suit un viewport qui change (clavier virtuel simulé, rotation).
   - Bureau (768, 1280 px) : les anciennes interfaces, sans composant Material.
   Nécessite playwright-core (ou playwright) et un navigateur. N’est pas lancé par `node --test`.
   Usage : node e2e/courriel.mjs */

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

// Les dossiers de démonstration (Logement, Emploi, Santé) retirés de la session : ces parcours créent les leurs.
async function sansDossiersDemo(page, attente = "md-fab") {
  await page.evaluate(() => {
    const brut = JSON.parse(sessionStorage.getItem("unira-demo-v10"));
    const mathieu = brut.personnes.find((p) => p.id === "mathieu");
    mathieu.dossiersCourriel = [];
    mathieu.courriels = mathieu.courriels.filter((courriel) => !courriel.classement);
    sessionStorage.setItem("unira-demo-v10", JSON.stringify(brut));
  });
  await page.reload();
  await page.waitForSelector(attente);
  await page.waitForTimeout(300);
}

// Les composants Material déplacent les attributs aria-* de l’hôte vers le bouton de leur ombre.
const ariaInterne = (page, selecteur, nom) => page.$eval(selecteur, (el, attribut) => (el.shadowRoot?.querySelector(`[${attribut}]`) || el).getAttribute(attribut), nom);
const pause = (page, ms) => page.waitForTimeout(ms);
const personne = (page) => page.evaluate(() => {
  const brut = JSON.parse(sessionStorage.getItem("unira-demo-v10") || "null");
  return brut?.personnes?.find((p) => p.id === "mathieu") || null;
});
const brouillons = async (page) => (await personne(page))?.brouillons || [];
const toastTexte = (page) => page.$eval("#toast", (el) => ({ visible: el.classList.contains("visible"), texte: el.textContent.trim() }));
const debordement = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function creerDossier(page, nom) {
  await page.click("[data-ouvrir-tiroir]");
  await page.click("[data-nouveau-dossier]");
  await page.waitForSelector("#nom-dossier");
  await page.fill("#nom-dossier", nom);
  await page.press("#nom-dossier", "Enter");
  await page.waitForSelector("md-fab");
  await pause(page, 120);
}

console.log("Navigateur : chromium");

const ECRANS = [[360, 740], [390, 844], [412, 915]];

// ---------- Liste ----------
for (const [largeur, hauteur] of ECRANS) for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, "courriel", "md-fab");
  const m = await page.evaluate(() => {
    const lignes = [...document.querySelectorAll("md-list-item.cm-ligne")];
    const cadre = document.querySelector(".courriel-materiel").getBoundingClientRect();
    const fab = document.querySelector(".cm-ecrire");
    const bouton = document.querySelector(".cm-menu-bouton").getBoundingClientRect();
    const recherche = document.querySelector("#recherche-courriel");
    return {
      lignes: lignes.length,
      nonLus: lignes.filter((l) => l.classList.contains("non-lu")).length,
      gras: Number(getComputedStyle(lignes.find((l) => l.classList.contains("non-lu")).querySelector(".cm-nom")).fontWeight),
      bord: Math.round(cadre.left) === 0 && Math.round(document.documentElement.clientWidth - cadre.right) === 0,
      carte: Boolean(document.querySelector(".courriel-liste, .courriel-barre, .courriel-filtres")),
      ancienBouton: Boolean(document.querySelector("[data-nouveau-courriel]:not(md-fab)")),
      libelleFab: fab.getAttribute("label"),
      menu: { l: Math.round(bouton.width), h: Math.round(bouton.height) },
      rechercheVisible: Boolean(recherche) && recherche.getBoundingClientRect().width > 150,
      titre: document.querySelector(".cm-dossier-titre h2").textContent.trim(),
      texte: document.querySelector(".courriel-materiel").textContent,
      hauteurLigne: Math.round(lignes[0].getBoundingClientRect().height),
      cadreDefile: document.querySelector(".admin-cadre").scrollHeight - document.querySelector(".admin-cadre").clientHeight,
    };
  });
  const id = `${largeur} px ${theme}`;
  verifier(m.lignes >= 6 && m.nonLus >= 3 && !m.carte, `${id} : liste Material à plat (${m.lignes} lignes, ${m.nonLus} non lus), sans ancienne barre de dossiers`);
  verifier(m.bord && m.gras >= 600, `${id} : lignes bord à bord, non lu en gras (${m.gras})`);
  verifier(!m.ancienBouton && m.libelleFab === "Écrire", `${id} : plus de gros bouton « Nouveau courriel », bouton flottant étendu « Écrire »`);
  verifier(await ariaInterne(page, ".cm-ecrire", "aria-label") === "Écrire un courriel", `${id} : le bouton flottant a un libellé accessible`);
  verifier(m.menu.l >= 48 && m.menu.h >= 48 && await ariaInterne(page, ".cm-menu-bouton", "aria-label") === "Ouvrir les dossiers", `${id} : bouton ☰ de 48 px avec libellé (${m.menu.l}×${m.menu.h})`);
  verifier(m.rechercheVisible && m.titre === "Boîte de réception", `${id} : barre de recherche et nom du dossier courant`);
  verifier(!/Envois aujourd/.test(m.texte), `${id} : « Envois aujourd’hui » n’est plus dans la liste`);
  verifier(m.hauteurLigne >= 72, `${id} : lignes assez hautes pour trois lignes de texte (${m.hauteurLigne} px)`);
  verifier(await debordement(page) <= 0, `${id} : aucun débordement horizontal`);
  // Recherche : filtre en direct, le champ garde le focus.
  await page.fill("#recherche-courriel", "clinique");
  await pause(page, 250);
  verifier(await page.$$eval("md-list-item.cm-ligne", (l) => l.length) === 1 && await page.evaluate(() => document.activeElement?.id) === "recherche-courriel", `${id} : la recherche filtre la liste et garde le focus`);
  await contexte.close();
}

// ---------- Bouton « Écrire » : étendu en haut, rond en descendant ----------
{
  const { contexte, page } = await ouvrir(390, 420, "light", "courriel", "md-fab");
  const mesure = await page.evaluate(async () => {
    const cadre = document.querySelector(".admin-cadre");
    const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const fab = () => document.querySelector(".cm-ecrire");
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
  verifier(mesure.etendu0 && mesure.rond && mesure.etendu1, "le bouton « Écrire » se réduit en rond en descendant et revient étendu en haut");
  verifier(mesure.degage, "en fin de liste, la dernière ligne reste entièrement visible au-dessus du bouton");
  await contexte.close();
}

// ---------- Tiroir des dossiers : défile quand il y en a beaucoup ----------
for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(360, 640, theme, "courriel", "md-fab");
  await sansDossiersDemo(page);
  await page.click("[data-ouvrir-tiroir]");
  await page.waitForSelector("dialog.cm-tiroir[open]");
  await pause(page, 300);
  let m = await page.evaluate(() => {
    const tiroir = document.querySelector("dialog.cm-tiroir");
    const items = [...tiroir.querySelectorAll("md-list-item")];
    return {
      noms: items.map((i) => i.querySelector(".cm-dossier-nom").textContent.replace(/\s+/g, " ").trim()),
      comptes: items.map((i) => i.querySelector(".cm-compte")?.textContent.trim() ?? null),
      actifs: items.filter((i) => i.classList.contains("actif")).length,
      actif: items.find((i) => i.classList.contains("actif"))?.querySelector(".cm-dossier-nom").textContent.replace(/\s+/g, " ").trim(),
      hauteurs: items.map((i) => Math.round(i.getBoundingClientRect().height)),
      icones: items.every((i) => i.querySelector(".cm-dossier-icone svg")),
      fond: getComputedStyle(items.find((i) => i.classList.contains("actif"))).getPropertyValue("--md-list-item-container-color").trim() === getComputedStyle(document.documentElement).getPropertyValue("--md-sys-color-secondary-container").trim(),
    };
  });
  verifier(m.noms.slice(0, 6).join("|") === "Boîte de réception (dossier actuel)|Non lus|À suivre|Brouillons|Envoyés|Corbeille", `${theme} : le tiroir liste les six dossiers (${m.noms.slice(0, 6).join(", ")})`);
  verifier(m.icones && m.comptes.slice(0, 6).every((c) => /^\d+$/.test(c)), `${theme} : chaque dossier a une icône et un compteur (${m.comptes.slice(0, 6)})`);
  verifier(m.actifs === 1 && m.actif.startsWith("Boîte de réception") && m.fond, `${theme} : le dossier actif est mis en évidence`);
  verifier(m.noms.at(-1) === "Nouveau dossier", `${theme} : « Nouveau dossier » termine le tiroir`);
  verifier(m.hauteurs.every((h) => h >= 48), `${theme} : cibles d’au moins 48 px (${Math.min(...m.hauteurs)} px)`);
  await page.click('[data-dossier-courriel="nonlus"]');
  await pause(page, 250);
  verifier(await page.$eval(".cm-dossier-titre h2", (h) => h.textContent.trim()) === "Non lus" && await page.$$eval("md-list-item.cm-ligne", (l) => l.length) === 4, `${theme} : choisir « Non lus » ferme le tiroir et filtre la liste`);
  verifier(await page.$eval("dialog.cm-tiroir", (d) => !d.open), `${theme} : le tiroir est fermé`);

  // Beaucoup de dossiers : douze créés par l’interface, puis vingt-cinq dans les données de la session (dans le test seulement).
  for (let i = 1; i <= 12; i += 1) await creerDossier(page, i === 7 ? "Un dossier au nom vraiment très long pour vérifier la coupure" : `Dossier ${i}`);
  await page.evaluate(() => {
    const brut = JSON.parse(sessionStorage.getItem("unira-demo-v10"));
    const mathieu = brut.personnes.find((p) => p.id === "mathieu");
    for (let i = 13; i <= 25; i += 1) mathieu.dossiersCourriel.push({ id: `d-test-${i}`, nom: `Dossier ${i}` });
    sessionStorage.setItem("unira-demo-v10", JSON.stringify(brut));
  });
  await page.reload();
  await page.waitForSelector("md-fab");
  await pause(page, 300);
  await page.click("[data-ouvrir-tiroir]");
  await pause(page, 300);
  m = await page.evaluate(async () => {
    const tiroir = document.querySelector("dialog.cm-tiroir");
    const corps = tiroir.querySelector(".cm-tiroir-corps");
    const items = [...tiroir.querySelectorAll("md-list-item")];
    const r = tiroir.getBoundingClientRect();
    const sortie = {
      total: items.length,
      defile: corps.scrollHeight - corps.clientHeight,
      hauteurTiroir: Math.round(r.height),
      fenetre: innerHeight,
      largeurDebord: corps.scrollWidth - corps.clientWidth,
      pageDebord: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      longNom: (() => { const n = tiroir.querySelectorAll(".cm-dossier-nom")[12]; return { coupe: n.scrollWidth > n.clientWidth, dansTiroir: n.getBoundingClientRect().right <= r.right }; })(),
      nouveauVisible: Boolean(tiroir.querySelector("[data-nouveau-dossier]")),
    };
    corps.scrollTo(0, corps.scrollHeight);
    await new Promise((ok) => setTimeout(ok, 150));
    const dernier = items.at(-1).getBoundingClientRect();
    const cr = corps.getBoundingClientRect();
    sortie.dernierAtteignable = dernier.bottom <= cr.bottom + 1 && dernier.top >= cr.top;
    sortie.dernierNom = items.at(-1).querySelector(".cm-dossier-nom").textContent.trim();
    return sortie;
  });
  verifier(m.total === 6 + 25, `${theme} : le tiroir liste six dossiers et vingt-cinq dossiers perso (${m.total})`);
  verifier(m.defile > 100 && m.hauteurTiroir <= m.fenetre, `${theme} : le tiroir défile (${m.defile} px de trop) sans dépasser l’écran (${m.hauteurTiroir} sur ${m.fenetre} px)`);
  verifier(m.dernierAtteignable && m.dernierNom === "Dossier 25", `${theme} : le dernier dossier est atteignable en défilant`);
  verifier(m.largeurDebord <= 0 && m.pageDebord <= 0, `${theme} : rien ne déborde à l’horizontale (tiroir ${m.largeurDebord}, page ${m.pageDebord})`);
  verifier(m.longNom.coupe && m.longNom.dansTiroir, `${theme} : un nom très long est coupé dans le tiroir`);
  if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/tiroir-360-${theme}.png` });
  await page.keyboard.press("Escape");
  await pause(page, 150);
  verifier(await page.$eval("dialog.cm-tiroir", (d) => !d.open), `${theme} : Échap ferme le tiroir`);
  await contexte.close();
}

// ---------- Lecture ----------
for (const [largeur, hauteur] of ECRANS) for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, "courriel/courriel-rdv", ".cm-bas");
  const id = `${largeur} px ${theme}`;
  const m = await page.evaluate(() => {
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const retours = [...document.querySelectorAll("a, button, md-icon-button, [role='button']")].filter(visible).filter((el) => /retour|^‹|←/i.test(`${el.textContent} ${el.getAttribute("aria-label") || ""}`));
    const barre = document.querySelector(".cm-barre").getBoundingClientRect();
    const rep = document.querySelector(".cm-repondre").getBoundingClientRect();
    const tr = document.querySelector(".cm-transferer").getBoundingClientRect();
    const actions = [...document.querySelectorAll(".cm-barre-actions md-icon-button")].map((b) => { const r = b.getBoundingClientRect(); return { l: Math.round(r.width), h: Math.round(r.height), droite: Math.round(r.right), titre: b.getAttribute("title") }; });
    const lien = [...document.querySelectorAll("a")].some((a) => /Retour aux courriels/.test(a.textContent));
    const exp = document.querySelector(".cm-expediteur-nom").getBoundingClientRect();
    const avatar = document.querySelector(".cm-expediteur .tel-avatar").getBoundingClientRect();
    const date = document.querySelector(".cm-expediteur-date").getBoundingClientRect();
    return {
      retours: retours.map((el) => el.id || el.className || el.tagName),
      lien,
      ancienFormulaire: Boolean(document.querySelector(".champ-libelle, .deplacer-courriel, select#deplacer-cible")),
      h1: document.querySelectorAll("h1").length,
      objet: document.querySelector(".cm-objet").getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(document.querySelector(".cm-objet")).fontSize) >= 20,
      actions,
      barreHaut: Math.round(barre.top),
      repCentre: Math.round(rep.top + rep.height / 2),
      repHauteur: Math.round(rep.height),
      trHauteur: Math.round(tr.height),
      fenetre: innerHeight,
      aMoi: document.querySelector(".cm-details summary").textContent.trim(),
      expLigne: Math.abs((exp.top + exp.height / 2) - (date.top + date.height / 2)) < 8 && date.right > innerWidth - 40 && avatar.left < 40,
      nomGras: Number(getComputedStyle(document.querySelector(".cm-expediteur-nom")).fontWeight),
      retourVisible: !document.getElementById("retour-ecran").hidden,
    };
  });
  verifier(m.retours.length === 1 && m.retours[0] === "retour-ecran" && m.retourVisible && !m.lien, `${id} : un seul retour, la flèche de l’en-tête (${m.retours.join(", ")})`);
  verifier(!m.ancienFormulaire && m.h1 === 1 && m.objet, `${id} : plus de présentation en formulaire, objet en grand, un seul titre de page`);
  verifier(m.actions.length >= 2 && m.actions.every((a) => a.l >= 48 && a.h >= 48), `${id} : actions en icônes de 48 px au moins (${m.actions.map((a) => `${a.l}×${a.h}`)})`);
  verifier(m.actions.every((a) => a.droite <= largeur && a.droite > largeur / 2) && m.actions.every((a) => a.titre), `${id} : actions en haut à droite avec infobulle (${m.actions.map((a) => a.titre)})`);
  const libelles = [];
  for (const sel of ["[data-supprimer-courriel]", "[data-non-lu-courriel]"]) libelles.push(await ariaInterne(page, sel, "aria-label"));
  verifier(libelles.join("|") === "Supprimer|Marquer non lu", `${id} : libellés accessibles dans l’ombre des composants (${libelles})`);
  verifier(m.repCentre >= (m.fenetre * 2) / 3, `${id} : Répondre est dans le tiers inférieur (centre à ${m.repCentre} px sur ${m.fenetre})`);
  verifier(m.repHauteur >= 48 && m.trHauteur >= 48, `${id} : Répondre et Transférer font au moins 48 px (${m.repHauteur}, ${m.trHauteur})`);
  verifier(m.aMoi === "à moi", `${id} : destinataire « à moi » sous le nom de l’expéditeur`);
  verifier(m.expLigne && m.nomGras >= 600, `${id} : avatar, nom en gras et date courte à droite sur une ligne`);
  await page.click(".cm-details summary");
  verifier(await page.$eval(".cm-adresses", (el) => el.getBoundingClientRect().height > 0 && /samira\.nguyen/.test(el.textContent)), `${id} : « à moi » se déplie et montre les adresses`);
  verifier(await debordement(page) <= 0, `${id} : aucun débordement horizontal`);
  await contexte.close();
}

// ---------- Lecture : Déplacer, Marquer non lu, Supprimer, Répondre ----------
{
  const { contexte, page } = await ouvrir(390, 844, "light", "courriel", "md-fab");
  await sansDossiersDemo(page);
  await creerDossier(page, "Logement");
  await creerDossier(page, "Santé");
  await page.click("[data-ouvrir-tiroir]");
  await page.click('[data-dossier-courriel="reception"]');
  await page.waitForSelector("md-list-item.cm-ligne");
  await page.click('md-list-item.cm-ligne[href$="/courriel-rdv"]');
  await page.waitForSelector(".cm-bas");
  verifier(await page.$("[data-ouvrir-deplacer]") !== null && await ariaInterne(page, "[data-ouvrir-deplacer]", "aria-label") === "Déplacer vers un dossier", "avec des dossiers, l’icône Déplacer apparaît avec son libellé");
  await page.click("[data-ouvrir-deplacer]");
  await page.waitForSelector("dialog.cm-feuille[open]");
  await pause(page, 300);
  const feuille = await page.evaluate(() => {
    const f = document.querySelector("dialog.cm-feuille").getBoundingClientRect();
    return { noms: [...document.querySelectorAll("dialog.cm-feuille md-list-item")].map((i) => i.querySelector(".cm-dossier-nom").textContent.replace(/\s+/g, " ").trim()), bas: Math.round(innerHeight - f.bottom), titre: document.querySelector(".cm-feuille-titre").textContent.trim(), hauteurs: [...document.querySelectorAll("dialog.cm-feuille md-list-item")].map((i) => Math.round(i.getBoundingClientRect().height)) };
  });
  verifier(feuille.titre === "Déplacer vers" && feuille.noms.join("|") === "Boîte de réception (dossier actuel)|Logement|Santé" && feuille.bas === 0, `la feuille du bas liste les dossiers (${feuille.noms.join(", ")})`);
  verifier(feuille.hauteurs.every((h) => h >= 48), "les choix de la feuille font au moins 48 px");
  await page.click('[data-deplacer-vers]:has-text("Logement")');
  await pause(page, 300);
  let t = await toastTexte(page);
  verifier(t.visible && /Courriel déplacé dans « Logement »/.test(t.texte), `le déplacement fonctionne (${t.texte})`);
  let p = await personne(page);
  verifier(p.courriels.filter((c) => c.classement === p.dossiersCourriel.find((d) => d.nom === "Logement").id).length === 1, "le courriel est classé dans le dossier Logement");
  verifier(await page.$eval("dialog.cm-feuille", (d) => !d.open), "la feuille se referme après le choix");
  // Marquer non lu : retour à la liste, la ligne est en gras.
  await page.click("[data-non-lu-courriel]");
  await page.waitForSelector("md-fab");
  verifier((await toastTexte(page)).texte === "Marqué comme non lu." && (await personne(page)).courriels.find((c) => c.id === "courriel-rdv").lu === false, "Marquer non lu : retour à la liste, le courriel est de nouveau non lu");
  // Supprimer.
  await page.click("md-list-item.cm-ligne >> nth=1");
  await page.waitForSelector(".cm-bas");
  await page.click("[data-supprimer-courriel]");
  await page.waitForSelector("md-fab");
  p = await personne(page);
  verifier(p.courriels.filter((c) => c.corbeille).length === 1 && /corbeille/.test((await toastTexte(page)).texte), "Supprimer : le courriel part dans la corbeille");
  // Répondre : rédaction pré-remplie, la flèche revient à la lecture sans créer de brouillon.
  await page.click("md-list-item.cm-ligne >> nth=0");
  await page.waitForSelector(".cm-bas");
  const avant = (await brouillons(page)).length;
  await page.click("[data-repondre-courriel]");
  await page.waitForSelector("#courriel-composer");
  const reponse = { titre: await page.$eval("h1", (h) => h.textContent.trim()), objet: await page.inputValue("#objet"), a: await page.inputValue("#destinataire") };
  verifier(reponse.titre === "Répondre" && /^Re\s*:/.test(reponse.objet) && reponse.a.includes("@"), `Répondre ouvre la rédaction pré-remplie, titre « Répondre » dans l’en-tête (${JSON.stringify(reponse)})`);
  verifier(await page.$eval("#retour-ecran", (b) => !b.hidden), "la flèche de retour est visible pendant la rédaction");
  await page.click("#retour-ecran");
  await page.waitForSelector(".cm-bas");
  verifier((await brouillons(page)).length === avant, "une réponse non modifiée ne crée pas de brouillon");
  verifier(await page.$(".cm-objet") !== null, "la flèche ramène au message lu");
  await contexte.close();
}

// ---------- Rédaction ----------
for (const [largeur, hauteur] of ECRANS) for (const theme of ["light", "dark"]) {
  const { contexte, page } = await ouvrir(largeur, hauteur, theme, "courriel", "md-fab");
  await page.click(".cm-ecrire");
  await page.waitForSelector("#courriel-composer");
  await pause(page, 250);
  const id = `${largeur} px ${theme}`;
  const m = await page.evaluate(() => {
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const env = document.querySelector(".cm-envoyer").getBoundingClientRect();
    const plus = document.querySelector("#cm-plus-bouton").getBoundingClientRect();
    const texte = document.querySelector("#texte-courriel").getBoundingClientRect();
    const barreOnglets = document.querySelector(".barre-onglets");
    const onglets = { top: getComputedStyle(barreOnglets).display === "none" ? innerHeight : barreOnglets.getBoundingClientRect().top };
    const a = document.querySelector("#destinataire").getBoundingClientRect();
    const objet = document.querySelector("#objet").getBoundingClientRect();
    const cadre = document.querySelector(".admin-cadre");
    return {
      titre: document.querySelector("h1").textContent.trim(),
      retours: [...document.querySelectorAll("a, button, md-icon-button")].filter(visible).filter((el) => /retour|fermer/i.test(`${el.textContent} ${el.getAttribute("aria-label") || ""}`)).map((el) => el.id || el.textContent.trim()),
      envoyer: { l: Math.round(env.width), h: Math.round(env.height), haut: Math.round(env.top), droite: Math.round(env.right) },
      plus: { l: Math.round(plus.width), h: Math.round(plus.height) },
      fermer: Boolean(document.querySelector("[data-fermer-courriel]")),
      phrase: /Enregistré automatiquement/.test(document.body.textContent),
      quota: document.querySelector(".cm-quota").textContent.trim(),
      quotaPres: Math.abs(document.querySelector(".cm-quota").getBoundingClientRect().top - env.top) < 80,
      texteBas: Math.round(onglets.top - texte.bottom),
      texteHaut: Math.round(texte.top),
      texteHauteur: Math.round(texte.height),
      champs: { aH: Math.round(a.height), oH: Math.round(objet.height), meme: Math.round(a.left) === Math.round(objet.left) },
      pageDefile: cadre.scrollHeight - cadre.clientHeight,
      borduresChamps: getComputedStyle(document.querySelector("#destinataire")).borderTopWidth,
      fenetre: innerHeight,
    };
  });
  verifier(m.titre === "Nouveau courriel" && m.retours.join() === "retour-ecran", `${id} : titre « Nouveau courriel » et une seule flèche de retour (${m.retours.join()})`);
  verifier(!m.fermer && !m.phrase, `${id} : plus de bouton Fermer ni de phrase fixe sur le brouillon`);
  verifier(m.envoyer.l >= 48 && m.envoyer.h >= 48 && m.envoyer.droite > largeur - 100 && m.envoyer.haut < 200 && m.plus.l >= 48, `${id} : Envoyer en haut à droite, ⋮ à côté (${m.envoyer.l}×${m.envoyer.h})`);
  verifier(await ariaInterne(page, ".cm-envoyer", "aria-label") === "Envoyer" && await ariaInterne(page, "#cm-plus-bouton", "aria-label") === "Plus d’actions", `${id} : libellés accessibles d’Envoyer et du menu ⋮`);
  verifier(/^Envois aujourd’hui : \d+ sur \d+$/.test(m.quota) && m.quotaPres, `${id} : le quota est près de l’envoi, en petit (${m.quota})`);
  verifier(m.texteBas >= -1 && m.texteBas <= 4, `${id} : le corps va jusqu’à la barre du bas (${m.texteBas} px d’écart, ${m.texteHauteur} px de haut)`);
  verifier(m.champs.aH >= 48 && m.champs.oH >= 48 && m.borduresChamps === "0px", `${id} : champs À et Objet sur des lignes plates de 48 px au moins`);
  verifier(m.pageDefile <= 1, `${id} : la page ne défile pas (${m.pageDefile} px)`);
  verifier(await debordement(page) <= 0, `${id} : aucun débordement horizontal`);
  // Hauteur dynamique : clavier virtuel simulé, puis rotation.
  for (const [w, h, nom] of [[largeur, Math.round(hauteur * 0.55), "clavier ouvert"], [largeur, hauteur, "clavier fermé"], [Math.max(largeur, 700), 360, "paysage"]]) {
    await page.setViewportSize({ width: w, height: h });
    await pause(page, 250);
    const d = await page.evaluate(() => {
      const t = document.querySelector("#texte-courriel").getBoundingClientRect();
      const barreOnglets = document.querySelector(".barre-onglets");
      const o = { top: getComputedStyle(barreOnglets).display === "none" ? innerHeight : barreOnglets.getBoundingClientRect().top };
      const cadre = document.querySelector(".admin-cadre");
      return { bas: Math.round(o.top - t.bottom), haut: Math.round(t.top), hauteur: Math.round(t.height), defile: cadre.scrollHeight - cadre.clientHeight, fenetre: innerHeight, envoyer: document.querySelector(".cm-envoyer").getBoundingClientRect().bottom <= innerHeight, deb: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    verifier((d.bas >= -1 || d.hauteur <= 82) && d.bas <= 4 && d.deb <= 0 && d.envoyer, `${id} ${nom} (${w}×${h}) : le corps suit la hauteur disponible (${d.hauteur} px, écart ${d.bas}) sans débordement`);
    if (nom !== "paysage") verifier(d.defile <= 1 || d.hauteur <= 130, `${id} ${nom} : pas de défilement de page parasite (${d.defile} px)`);
  }
  await contexte.close();
}

// ---------- Rédaction : sauvegarde automatique, retour, menu, reprise, envoi ----------
{
  let t;
  let p;
  const { contexte, page } = await ouvrir(390, 844, "light", "courriel", "md-fab");
  await page.click(".cm-ecrire");
  await page.waitForSelector("#courriel-composer");
  // Rien de saisi : retour sans brouillon, sans message.
  await page.click("#retour-ecran");
  await page.waitForSelector("md-fab");
  verifier((await brouillons(page)).length === 0 && !(await toastTexte(page)).visible, "retour sans rien de saisi : aucun brouillon, aucun message");
  await page.click(".cm-ecrire");
  await page.waitForSelector("#courriel-composer");
  // Sauvegarde automatique : après environ une seconde sans saisie.
  await page.fill("#destinataire", "samira.nguyen@maison-des-berges.exemple");
  await page.fill("#objet", "Rendez-vous");
  await page.fill("#texte-courriel", "Bonjour");
  verifier(await page.$eval("#brouillon-etat", (e) => e.textContent.trim()) === "Enregistrement…", "pendant la saisie, l’état dit « Enregistrement… »");
  await pause(page, 500);
  verifier((await brouillons(page)).length === 0, "rien n’est écrit avant la pause d’une seconde");
  await pause(page, 900);
  let liste = await brouillons(page);
  verifier(liste.length === 1 && liste[0].texte === "Bonjour" && liste[0].objet === "Rendez-vous", "après environ une seconde sans saisie, le brouillon est enregistré dans Brouillons");
  verifier(await page.$eval("#brouillon-etat", (e) => e.textContent.trim()) === "Brouillon enregistré", "l’état dit « Brouillon enregistré »");
  const idBrouillon = liste[0].id;
  verifier(typeof liste[0].modifieLe === "number", "chaque écriture porte un horodatage de dernière modification");
  await page.fill("#texte-courriel", "Bonjour Samira,\nMerci.");
  await pause(page, 1400);
  liste = await brouillons(page);
  verifier(liste.length === 1 && liste[0].id === idBrouillon && /Merci/.test(liste[0].texte), "une nouvelle pause met à jour le même brouillon, sans doublon");
  // visibilitychange et pagehide : enregistrement immédiat.
  await page.fill("#texte-courriel", "Bonjour Samira, via visibilité");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  verifier(/via visibilité/.test((await brouillons(page))[0]?.texte || ""), "visibilitychange enregistre tout de suite");
  await page.evaluate(() => { delete document.visibilityState; });
  await page.fill("#texte-courriel", "Bonjour Samira, via pagehide");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  liste = await brouillons(page);
  verifier(liste.length === 1 && /via pagehide/.test(liste[0].texte), "pagehide enregistre tout de suite, toujours le même brouillon");
  // Menu ⋮ : Enregistrer le brouillon.
  await page.click("#cm-plus-bouton");
  await page.waitForSelector("#cm-plus[open]");
  const items = await page.$$eval("#cm-plus md-menu-item", (l) => l.map((i) => i.textContent.replace(/\s+/g, " ").trim()));
  verifier(items.join("|") === "Enregistrer le brouillon|Supprimer le brouillon", `le menu ⋮ propose ${items.join(" et ")}`);
  await page.click("[data-enregistrer-brouillon]");
  await pause(page, 250);
  verifier((await toastTexte(page)).texte === "Brouillon enregistré", "Enregistrer le brouillon affiche « Brouillon enregistré »");
  // Retour : brouillon gardé, message, liste.
  await page.click("#retour-ecran");
  await page.waitForSelector("md-fab");
  verifier((await toastTexte(page)).texte === "Brouillon enregistré" && (await brouillons(page)).length === 1, "la flèche enregistre le brouillon et affiche « Brouillon enregistré »");
  // Reprise depuis Brouillons.
  await page.click("[data-ouvrir-tiroir]");
  verifier(await page.$eval('[data-dossier-courriel="brouillons"] .cm-compte', (c) => c.textContent.trim()) === "1", "le compteur de Brouillons indique 1");
  await page.click('[data-dossier-courriel="brouillons"]');
  await page.waitForSelector("[data-ouvrir-brouillon]");
  await page.click("[data-ouvrir-brouillon]");
  await page.waitForSelector("#courriel-composer");
  verifier(await page.inputValue("#objet") === "Rendez-vous" && /via pagehide/.test(await page.inputValue("#texte-courriel")) && (await page.inputValue("#destinataire")).startsWith("samira"), "ouvrir un brouillon rouvre la rédaction pré-remplie");
  verifier(await page.$eval("#retour-ecran", (b) => !b.hidden), "la flèche de retour est visible pour un brouillon repris");
  // Supprimer avec Annuler.
  await page.click("#cm-plus-bouton");
  await page.waitForSelector("#cm-plus[open]");
  await page.click("[data-supprimer-brouillon-materiel]");
  await page.waitForSelector("md-fab");
  t = await toastTexte(page);
  verifier((await brouillons(page)).length === 0 && /Brouillon supprimé/.test(t.texte) && t.texte.includes("Annuler"), `Supprimer le brouillon : retiré de Brouillons, snackbar avec Annuler (${t.texte})`);
  verifier(await page.$eval("#toast .toast-action", (b) => b.getBoundingClientRect().height >= 48), "le bouton Annuler du snackbar fait au moins 48 px");
  await page.click("#toast .toast-action");
  await page.waitForSelector("#courriel-composer");
  liste = await brouillons(page);
  verifier(liste.length === 1 && liste[0].id === idBrouillon && await page.inputValue("#objet") === "Rendez-vous", "Annuler remet le même brouillon et rouvre la rédaction");
  // Envoi : le brouillon quitte Brouillons.
  await page.click(".cm-envoyer");
  await page.waitForSelector(".cm-bas, .cm-fil");
  await pause(page, 300);
  p = await personne(page);
  verifier((p.brouillons || []).length === 0 && p.courriels.some((c) => c.dossier === "envoyes" && c.objet === "Rendez-vous"), "envoyer le brouillon le retire des Brouillons et le place dans Envoyés");
  verifier(/Courriel envoyé/.test((await toastTexte(page)).texte), "le message « Courriel envoyé. » s’affiche");
  await contexte.close();
}

// ---------- Bureau : les anciennes interfaces, sans composants Material ----------
for (const [largeur, hauteur] of [[768, 1000], [1280, 800]]) {
  for (const [route, attente, motif] of [["courriel", ".courriel-app", "[data-nouveau-courriel].btn"], ["courriel/courriel-rdv", ".courriel-retour", ".courriel-actions .btn"], ["courriel/nouveau", "#courriel-composer", ".composer-barre"]]) {
    const { contexte, page } = await ouvrir(largeur, hauteur, "light", route, attente);
    const m = await page.evaluate((selecteur) => ({ ancien: Boolean(document.querySelector(selecteur)), md: document.querySelectorAll("#admin-main md-fab, #admin-main md-list-item, #admin-main md-filled-icon-button, #admin-main md-filled-button, #admin-main md-menu").length, mobile: Boolean(document.querySelector(".courriel-materiel")) }), motif);
    verifier(m.ancien && m.md === 0 && !m.mobile, `${largeur} px ${route} : mise en page de bureau conservée, sans composant Material`);
    await contexte.close();
  }
}

await navigateur.close();
serveur.close();
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log("Tout est bon.");
