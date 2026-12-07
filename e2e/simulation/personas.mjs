#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Simulation des deux personnes du mandat :
   - Mathieu Bérubé, membre : vieux téléphone Android (360×740, toucher), puis poste public (1366×768) ;
   - Samira Nguyen, intervenante : ordinateur (1440×900) et tablette (820×1180, toucher).
   Chaque tâche compte les touchers et garde une capture de fin. Le scénario croisé
   vérifie qu’une action d’un côté apparaît de l’autre, sans contenu privé.
   Usage : PHASE=avant node e2e/simulation/personas.mjs */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE, playwright, seConnecter, servir } from "./commun.mjs";

const PHASE = process.env.PHASE || "avant";
const DOSSIER = join(RACINE, "artifacts/simulation", PHASE, "parcours");
mkdirSync(DOSSIER, { recursive: true });
const pw = await playwright();
const { serveur, origine } = await servir({ middleware: true });
const chromium = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const journal = [];
const ENVOYER_COURRIEL = ".cm-envoyer, form:has(#texte-courriel) button[type=submit]";

function creerActeur(page, nom, appareil, tactile) {
  const etat = { taches: [], courante: null };
  const touche = async (selecteur, { texte = null, force = false } = {}) => {
    let loc = texte ? page.locator(selecteur, { hasText: texte }) : page.locator(selecteur);
    loc = loc.filter({ visible: true }).first();
    await loc.waitFor({ state: "visible", timeout: 4000 });
    if (tactile) await loc.tap({ timeout: 4000, force }); else await loc.click({ timeout: 4000, force });
    etat.courante.touchers++;
    etat.courante.pas.push(`touche ${selecteur}${texte ? ` « ${texte} »` : ""}`);
    await page.waitForTimeout(250);
  };
  const saisit = async (selecteur, valeur) => {
    const loc = page.locator(selecteur).filter({ visible: true }).first();
    await loc.waitFor({ state: "visible", timeout: 4000 });
    if (tactile) await loc.tap(); else await loc.click();
    await loc.fill(valeur);
    etat.courante.touchers++;
    etat.courante.saisies++;
    etat.courante.pas.push(`saisit ${selecteur}`);
  };
  const aller = async (hash) => {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(450);
  };
  const tache = async (titre, fn) => {
    etat.courante = { persona: nom, appareil, tache: titre, touchers: 0, saisies: 0, pas: [], ok: false, constats: [] };
    const debut = Date.now();
    try { await fn({ touche, saisit, aller, page, constat: (t) => etat.courante.constats.push(t) }); etat.courante.ok = true; }
    catch (e) { etat.courante.erreur = String(e.message).split("\n")[0].slice(0, 220); }
    etat.courante.ms = Date.now() - debut;
    const fichier = `${nom}_${appareil}_${String(etat.taches.length + 1).padStart(2, "0")}-${titre.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase().replace(/^-|-$/g, "")}.png`;
    await page.screenshot({ path: join(DOSSIER, fichier) }).catch(() => {});
    etat.courante.capture = `parcours/${fichier}`;
    etat.taches.push(etat.courante);
    console.log(`${etat.courante.ok ? "ok " : "ÉCHEC"} ${nom}/${appareil} ${titre} (${etat.courante.touchers} touchers)${etat.courante.erreur ? " — " + etat.courante.erreur : ""}`);
  };
  return { tache, etat };
}

async function ouvrir({ largeur, hauteur, tactile, theme = "clair", appli = false, connexion = true, session = null }) {
  const c = await chromium.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: tactile && largeur < 900, hasTouch: tactile, locale: "fr-CA", colorScheme: theme === "sombre" ? "dark" : "light", permissions: ["microphone"], ...(session ? { storageState: session } : {}) });
  const page = await c.newPage();
  page.__erreurs = [];
  page.on("pageerror", (e) => page.__erreurs.push(String(e.message).slice(0, 200)));
  page.on("dialog", async (d) => { page.__erreurs.push(`dialogue natif : ${d.message()}`); await d.dismiss(); });
  if (appli) {
    const cdp = await c.newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "display-mode", value: "standalone" }] });
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  }
  if (connexion) await seConnecter(page, origine);
  return { c, page };
}

// ——— Mathieu, vieux téléphone Android ———
async function mathieu(largeur, hauteur, tactile, appareil) {
  const { c, page } = await ouvrir({ largeur, hauteur, tactile, appli: tactile, connexion: false });
  const { tache, etat } = creerActeur(page, "mathieu", appareil, tactile);
  await tache("Connexion", async ({ touche, saisit, page }) => {
    await page.goto(`${origine}/connexion`, { waitUntil: "domcontentloaded" });
    await saisit("#identifiant-connexion", "porte-demo");
    await saisit("#mot-connexion", "phrase-secrete-de-demonstration");
    await touche("#formulaire-connexion button[type=submit]");
    await page.waitForFunction(() => location.hash.includes("/membre/accueil"), null, { timeout: 30000 });
  });
  await tache("Création du NIP (application installée)", async ({ touche, page, constat }) => {
    const dialogue = page.locator("#nip-creation[open]");
    const vu = await dialogue.waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
    if (!vu) { constat("Le dialogue « Choisissez un NIP » ne s’ouvre pas tout seul après la connexion en mode installé."); throw new Error("dialogue NIP absent"); }
    for (const chiffre of "482915") await touche(`#nip-creation [data-chiffre="${chiffre}"]`);
    await page.waitForTimeout(400);
    for (const chiffre of "482915") await touche(`#nip-creation [data-chiffre="${chiffre}"]`).catch(() => {});
    await page.waitForTimeout(800);
    if (await dialogue.isVisible()) throw new Error("le dialogue NIP reste ouvert après deux saisies");
  });
  await tache("Accueil", async ({ aller, page, constat }) => {
    await aller("#/membre/accueil");
    const cartes = await page.locator("#admin-main a.carte-action, #admin-main .carte-action").count();
    constat(`${cartes} cartes d’action sur l’accueil`);
  });
  await tache("Courriel : lire", async ({ aller, touche }) => {
    await aller("#/membre/messages/courriel");
    await touche("#admin-main md-list-item.cm-ligne, #admin-main a.courriel-ligne");
  });
  await tache("Courriel : répondre", async ({ touche, saisit, page }) => {
    await touche("[data-repondre-courriel]");
    await saisit("#texte-courriel", "Merci, je serai là.");
    await touche(ENVOYER_COURRIEL);
    await page.waitForTimeout(1500);
  });
  await tache("Courriel : transférer", async ({ aller, touche, saisit, page }) => {
    await aller("#/membre/messages/courriel/courriel-clinique");
    await touche("[data-transferer-courriel]");
    await saisit("#destinataire", "louise.berube@exemple.ca");
    await touche(ENVOYER_COURRIEL);
    await page.waitForTimeout(1500);
  });
  await tache("Courriel : marquer non lu", async ({ aller, touche }) => {
    await aller("#/membre/messages/courriel/courriel-rdv");
    await touche("[data-non-lu-courriel]");
  });
  await tache("Courriel : créer un dossier", async ({ aller, touche, saisit, page }) => {
    await aller("#/membre/messages/courriel");
    if (await page.locator("[data-ouvrir-tiroir]").filter({ visible: true }).count()) await touche("[data-ouvrir-tiroir]");
    await touche("[data-nouveau-dossier]");
    await saisit("#nom-dossier", "Logement");
    await touche("#admin-main form button[type=submit], dialog[open] button[type=submit], [data-creer-dossier]");
  });
  await tache("Courriel : déplacer", async ({ aller, touche, page }) => {
    await aller("#/membre/messages/courriel/courriel-rdv");
    if (await page.locator("[data-ouvrir-deplacer]").filter({ visible: true }).count()) {
      await touche("[data-ouvrir-deplacer]");
      await touche("[data-deplacer-vers]", { texte: "Logement" });
    } else {
      await page.selectOption("#deplacer-cible", { label: "Logement" });
      await touche(".deplacer-courriel button[type=submit]");
    }
  });
  await tache("Courriel : brouillon", async ({ aller, touche, saisit, page, constat }) => {
    await aller("#/membre/messages/courriel/nouveau");
    await saisit("#destinataire", "samira.nguyen@maison-des-berges.exemple");
    await saisit("#objet", "Question");
    await saisit("#texte-courriel", "Bonjour Samira,");
    if (await page.locator("#cm-plus-bouton").filter({ visible: true }).count()) {
      await touche("#cm-plus-bouton");
      await touche("[data-enregistrer-brouillon]");
    } else constat(`grand écran : ${await page.locator("#brouillon-etat").textContent()}`);
  });
  await tache("Courriel : corbeille", async ({ aller, touche }) => {
    await aller("#/membre/messages/courriel/courriel-clinique");
    await touche("[data-supprimer-courriel]");
  });
  await tache("Courriel : limite d’envois et antirobot", async ({ aller, touche, saisit, page, constat }) => {
    // 16 destinataires externes en 4 envois : le 4e passe le seuil de 15 et demande l’antirobot.
    for (let lot = 0; lot < 4; lot++) {
      await aller("#/membre/messages/courriel/nouveau");
      await saisit("#destinataire", Array.from({ length: 4 }, (_, i) => `ami${lot * 4 + i}@exemple.ca`).join(", "));
      await saisit("#objet", `Envoi ${lot + 1}`);
      await saisit("#texte-courriel", "Bonjour");
      await touche(ENVOYER_COURRIEL);
      await page.waitForTimeout(1200);
    }
    const texte = await page.locator("body").innerText();
    constat(/antirobot|vérification|Confirmer l’envoi/i.test(texte) ? "Antirobot ou confirmation affiché au 4e envoi" : "Aucun antirobot visible au 4e envoi");
    const compteur = texte.match(/\d+\s*(destinataires?|envois?)[^\n]{0,60}/i);
    if (compteur) constat(`Compteur : ${compteur[0]}`);
  });
  await tache("Textos : lire et répondre", async ({ aller, touche, saisit, page }) => {
    await aller("#/membre/messages/textos");
    await touche("#admin-main md-list-item.msg-conversation-item, #admin-main a.conversation-ligne");
    await saisit("#texte-message", "Oui, merci");
    await touche(".msg-envoyer, form:has(#texte-message) button[type=submit]");
  });
  await tache("Téléphone : clavier et appel", async ({ aller, touche, page }) => {
    await aller("#/membre/messages/telephone");
    if (await page.locator(".tel-bouton-clavier").filter({ visible: true }).count()) await touche(".tel-bouton-clavier");
    if (await page.locator(".tel-bouton-clavier").filter({ visible: true }).count() === 0) {} // le clavier est déjà ouvert sur grand écran
    for (const t of "4185550199") await touche(`[data-touche="${t}"]`);
    await touche("[data-appeler-numero]");
    await page.waitForTimeout(1500);
    await touche("[data-raccrocher]");
  });
  await tache("Téléphone : boîte vocale par la touche 1", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/messages/telephone/clavier");
    await page.waitForTimeout(300);
    const t1 = page.locator('[data-touche="1"]').filter({ visible: true }).first();
    const box = await t1.boundingBox();
    if (!box) throw new Error("touche 1 absente");
    // Appui long, comme sur un vrai téléphone, puis appui simple + Appeler.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
    await page.waitForTimeout(800);
    constat(`après appui long sur 1 : ${await page.evaluate(() => location.hash)}`);
    if (!/boite-vocale/.test(await page.evaluate(() => location.hash))) {
      await touche('[data-touche="1"]');
      await touche("[data-appeler-numero]").catch(() => {});
      await page.waitForTimeout(1500);
      constat(`après 1 + Appeler : ${await page.evaluate(() => location.hash)} ; ${await page.locator("#appel-plein[open]").count() ? "écran d’appel ouvert" : "pas d’écran d’appel"}`);
      await touche("[data-raccrocher]").catch(() => {});
    }
  });
  await tache("Téléphone : écouter un message et lire la transcription", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/messages/telephone/boite-vocale");
    await touche("[data-lire-vocal], .tel-lecture");
    const tr = await page.locator(".tel-transcription, .transcription, [data-transcription]").filter({ visible: true }).count();
    constat(tr ? "transcription visible" : "transcription non trouvée à l’écran");
  });
  await tache("Téléphone : Mon numéro et test audio", async ({ aller, touche, page }) => {
    await aller("#/membre/messages/telephone");
    await touche("#titre-sous, a[href$='/telephone/numero']");
    await touche("[data-tester-audio]");
    await page.waitForTimeout(800);
    await touche("#audio-son-test");
    await touche("#audio-fermer");
  });
  await tache("Coffre-fort : redemande du mot de passe", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/papiers/documents");
    const verrou = await page.locator("#coffre-form").filter({ visible: true }).count();
    constat(verrou ? "mot de passe demandé à l’entrée" : "coffre ouvert sans redemande");
    if (verrou) await touche("#coffre-form button[type=submit]");
    await aller("#/membre/accueil");
    await aller("#/membre/papiers/documents");
    constat((await page.locator("#coffre-form").filter({ visible: true }).count()) ? "redemandé au retour" : "pas redemandé au retour");
  });
  await tache("Documents : déposer et partager", async ({ touche, page, constat }) => {
    if (await page.locator("#coffre-form").filter({ visible: true }).count()) await touche("#coffre-form button[type=submit]");
    await touche("summary", { texte: "Ajouter un document" });
    await page.locator("#depot-document input[type=file]").first().setInputFiles({ name: "bail.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    etat.courante.touchers++;
    await page.selectOption("#type-document", { index: 1 }).catch(() => {});
    etat.courante.touchers++;
    await touche("#depot-document button[type=submit]");
    await page.waitForTimeout(600);
    constat(`après dépôt : ${(await page.locator("#toast, .field-error:visible").first().innerText().catch(() => "")).slice(0, 100)}`);
    // Partager un document déjà là : déplier « Partage et historique », cocher l’équipe.
    await touche("summary", { texte: "Partage et historique" });
    await touche("[data-partage-cible=equipe]");
    constat(`après partage : ${(await page.locator("dialog[open] h2, #toast").first().innerText().catch(() => "")).slice(0, 100)}`);
  });
  await tache("Courrier numérisé", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/papiers/courrier");
    constat(`titres : ${(await page.locator("#admin-main h2, #admin-main h3").allInnerTexts()).slice(0, 8).join(" | ")}`);
    const plis = await page.locator("#admin-main [data-ouvrir], #admin-main [data-ouvrir-pdf], #admin-main [data-voir], #admin-main [data-lettre]").count();
    constat(`${plis} actions sur les plis (visibles ou non)`);
  });
  await tache("Agenda et rappels", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/agenda");
    await touche("#admin-main [data-agenda-event], #admin-main [data-cal-detail], #admin-main [data-cal-jour]");
    constat(`textes de rappel visibles : ${await page.locator("text=/rappel/i").filter({ visible: true }).count()}`);
  });
  await tache("Accès et consentements", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/acces");
    const actions = await page.locator("#admin-main [data-acces-action], #admin-main a.acces-bouton").filter({ visible: true }).count();
    constat(`${actions} boutons d’accès`);
    await aller("#/membre/acces/consentements");
    constat(`consentements : ${(await page.locator("#admin-main h2, #admin-main h3").allInnerTexts()).slice(0, 6).join(" | ")}`);
  });
  await tache("Mon parcours : cartes, frise et choix à faire", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/parcours");
    constat(`cartes : ${await page.locator("#admin-main .parcours-carte, #admin-main [data-domaine]").filter({ visible: true }).count()}`);
    const choix = page.locator("#a-decider [data-choix], #a-decider input, #a-repondre input, [data-action='parcours-repondre'] input").filter({ visible: true });
    if (await choix.count()) { await choix.first().tap ? await choix.first().click() : null; }
    const envoyer = page.locator("[data-action='parcours-repondre'] button[type=submit]").filter({ visible: true });
    if (await envoyer.count()) await touche("[data-action='parcours-repondre'] button[type=submit]");
    const sources = page.locator("details summary", { hasText: "Sources" }).filter({ visible: true });
    constat(`mentions Sources visibles : ${await sources.count()}`);
  });
  await tache("Signaler un problème (capture masquée, décocher)", async ({ touche, page, constat }) => {
    await touche("#signaler-bogue");
    await page.waitForTimeout(2000);
    const coche = page.locator("#signalement-joindre-capture");
    constat(`case capture : ${await coche.isDisabled() ? "désactivée" : "active"}, ${await coche.isChecked() ? "cochée" : "décochée"}`);
    if (!(await coche.isDisabled())) await touche("#signalement-joindre-capture");
    constat(`aperçu visible : ${await page.locator("#signalement-apercu").isVisible()}`);
    await touche("[data-fermer-signalement]");
  });
  await tache("Cacher l’écran, Reprendre, Échap", async ({ touche, page, aller, constat }) => {
    await aller("#/membre/messages/courriel");
    const viaPlus = !(await page.locator("#quitter").isVisible());
    if (viaPlus) { await touche(".barre-onglets [data-plus], .barre-onglets button", { texte: "Plus" }); await touche("[data-relais='quitter']"); }
    else await touche("#quitter");
    constat(`Cacher l’écran ${viaPlus ? "via Plus (2 touchers)" : "dans l’en-tête"}`);
    await touche("#reprendre");
    constat(`Reprendre ramène à : ${await page.evaluate(() => location.hash)}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    constat(`Échap : ${(await page.locator("#reprendre").count()) ? "écran caché" : "rien"}`);
    await touche("#reprendre");
  });
  await tache("Thème", async ({ touche, page, constat }) => {
    if (await page.locator("#theme").isVisible()) await touche("#theme");
    else { await touche(".barre-onglets button", { texte: "Plus" }); await touche("[data-relais='theme']"); await page.keyboard.press("Escape"); }
    constat(`html.sombre : ${await page.evaluate(() => document.documentElement.className)}`);
  });
  await tache("Revenir au début", async ({ touche, page, constat }) => {
    if (await page.locator("#revenir").isVisible()) await touche("#revenir");
    else if (await page.locator(".barre-onglets").isVisible()) { await touche(".barre-onglets button", { texte: "Plus" }); await touche("[data-relais='revenir']"); }
    else { constat("« Revenir au début » est replié dans « Affichage et démo »"); await touche("summary", { texte: "Affichage et démo" }); await touche("#revenir"); }
    await touche("#boite-revenir button[value=ok]");
  });
  await tache("Quitter rapidement", async ({ touche, page, constat }) => {
    await touche("#quitter-rapidement");
    await page.waitForTimeout(1200);
    constat(`page après : ${page.url().replace(origine, "")}`);
    await page.goBack().catch(() => {});
    await page.waitForTimeout(800);
    constat(`Précédent après sortie : ${page.url().replace(origine, "")}`);
  });
  journal.push(...etat.taches.map((t) => ({ ...t, erreursPage: page.__erreurs.slice() })));
  await c.close();
}

// ——— Samira, ordinateur et tablette ———
async function samira(largeur, hauteur, tactile, appareil) {
  const { c, page } = await ouvrir({ largeur, hauteur, tactile });
  const { tache, etat } = creerActeur(page, "samira", appareil, tactile);
  await tache("Liste des usagers", async ({ aller, page, constat }) => {
    await aller("#/intervenant/tableau");
    constat(`${await page.locator("#liste-usagers li, #liste-usagers tr, #liste-usagers a").count()} entrées dans la liste`);
  });
  await tache("Ouvrir l’espace de Mathieu", async ({ touche, page }) => {
    await touche("#admin-main a[href*='personnes/mathieu'], #admin-main [data-personne='mathieu']");
    await page.waitForFunction(() => location.hash.includes("personnes/mathieu"));
  });
  await tache("Tableau de bord du dossier", async ({ page, constat }) => {
    const t = await page.locator("#admin-main").innerText();
    constat(`sections : ${(await page.locator("#admin-main h2").allInnerTexts()).slice(0, 10).join(" | ")}`);
    if (/Bonjour Samira|Rendez-vous confirmé|Je serai là/.test(t)) constat("FUITE possible : texte de courriel visible");
  });
  await tache("Parcours partagé : poser une question (chaque type)", async ({ aller, touche, saisit, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/parcours");
    const types = await page.locator("#parcours-composer select option, #parcours-composer input[type=radio]").allInnerTexts().catch(() => []);
    constat(`types proposés : ${types.join(", ").slice(0, 160)}`);
    const modeles = await page.locator("#parcours-modele option").allInnerTexts().catch(() => []);
    constat(`modèles : ${modeles.length}`);
    if (modeles.length > 1) { await page.selectOption("#parcours-modele", { index: 1 }); }
    await touche("#parcours-composer button[type=submit]");
    constat(`retour : ${(await page.locator("#parcours-composer-erreur, #toast").first().innerText().catch(() => "")).slice(0, 100)}`);
  });
  await tache("Proposer un changement de stade", async ({ touche, page, constat }) => {
    await touche("[data-action='parcours-proposer'] button[type=submit], [data-stade]");
    constat(`retour : ${(await page.locator("#toast").innerText().catch(() => "")).slice(0, 100)}`);
  });
  await tache("Agenda du dossier", async ({ aller, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/agenda");
    constat(`événements : ${await page.locator("#admin-main [data-agenda-event], #admin-main [data-cal-detail]").count()}`);
  });
  await tache("Courrier et documents partagés", async ({ aller, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/papiers/courrier");
    constat(`courrier : ${(await page.locator("#admin-main h2, #admin-main h3").allInnerTexts()).slice(0, 5).join(" | ")}`);
    await aller("#/intervenant/personnes/mathieu/papiers/documents");
    const t = await page.locator("#admin-main").innerText();
    const piece = t.match(/(Carte d’assurance maladie|Permis|Passeport|Certificat)[^\n]{0,80}/);
    constat(`pièce : ${piece ? piece[0] : "aucune ligne trouvée"}`);
    if (/\b[A-Z]{4}\s?\d{4}\s?\d{4}\b/.test(t)) constat("FUITE : un numéro de pièce semble affiché");
  });
  await tache("Courriel du dossier : jamais le contenu", async ({ aller, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/papiers/courriel");
    const t = await page.locator("#admin-main").innerText();
    constat(t.slice(0, 200).replace(/\n/g, " / "));
    if (/Bonjour Mathieu|Notre rencontre est confirmée/.test(t)) constat("FUITE : contenu de courriel visible");
  });
  await tache("Accès du dossier", async ({ aller, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/acces");
    constat(`boutons : ${(await page.locator("#admin-main button").filter({ visible: true }).allInnerTexts()).slice(0, 8).join(" | ")}`);
  });
  await tache("Cycle de vie : pause", async ({ aller, touche, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu");
    await touche("[data-compte-ouvrir=pause]");
    await touche("[data-action='pause-compte'] button[type=submit]");
    constat(`état : ${(await page.locator("[data-etat-cycle], #zone-compte").first().innerText().catch(() => "")).slice(0, 120).replace(/\n/g, " / ")}`);
    await touche("[data-reprendre-compte]").catch(() => constat("Reprendre introuvable"));
  });
  await tache("Vocaux : jamais le contenu", async ({ aller, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu");
    const t = await page.locator("body").innerText();
    if (/transcription/i.test(t)) constat("le mot transcription apparaît côté intervenante");
    constat(/vocal|message vocal/i.test(t) ? "les vocaux sont mentionnés" : "aucune mention des vocaux");
  });
  journal.push(...etat.taches.map((t) => ({ ...t, erreursPage: page.__erreurs.slice() })));
  await c.close();
}

// ——— Scénario croisé : même navigateur, bascule Usager ↔ Intervenant (même stockage) ———
async function croise() {
  const { c, page } = await ouvrir({ largeur: 1280, hauteur: 800, tactile: false });
  const { tache, etat } = creerActeur(page, "croise", "1280", false);
  await tache("Mathieu partage un document, Samira le voit", async ({ aller, touche, page, constat }) => {
    await aller("#/membre/papiers/documents");
    if (await page.locator("#coffre-form").filter({ visible: true }).count()) await touche("#coffre-form button[type=submit]");
    await touche("summary", { texte: "Partage et historique" });
    await touche("[data-partage-cible=equipe]");
    await page.waitForTimeout(400);
    const dlg = page.locator("dialog[open]");
    if (await dlg.count()) { constat(`dialogue : ${(await dlg.innerText()).slice(0, 120).replace(/\n/g, " / ")}`); await touche("dialog[open] .btn.primary, dialog[open] button[type=submit]"); }
    await aller("#/intervenant/personnes/mathieu/papiers/documents");
    constat(`chez Samira : ${(await page.locator("#admin-main").innerText()).slice(0, 160).replace(/\n/g, " / ")}`);
  });
  await tache("Mathieu envoie un courriel, Samira voit le compteur sans le texte", async ({ aller, touche, saisit, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu");
    const avant = (await page.locator("#admin-main").innerText()).match(/\d+\s+courriels?[^\n]{0,40}/i)?.[0] || "";
    await aller("#/membre/messages/courriel/nouveau");
    await saisit("#destinataire", "samira.nguyen@maison-des-berges.exemple");
    await saisit("#objet", "Mot secret 7391");
    await saisit("#texte-courriel", "Texte privé 7391");
    await touche(ENVOYER_COURRIEL);
    await page.waitForTimeout(1500);
    await aller("#/intervenant/personnes/mathieu");
    const t = await page.locator("body").innerText();
    const apres = t.match(/\d+\s+courriels?[^\n]{0,40}/i)?.[0] || "";
    constat(`compteur avant « ${avant} », après « ${apres} »`);
    if (/7391/.test(t)) constat("FUITE : objet ou texte du courriel visible chez Samira");
  });
  await tache("Samira pose une question, Mathieu répond, Samira voit la réponse", async ({ aller, touche, page, constat }) => {
    await aller("#/intervenant/personnes/mathieu/parcours");
    const modeles = await page.locator("#parcours-modele option").count();
    if (modeles > 1) await page.selectOption("#parcours-modele", { index: 1 });
    await touche("#parcours-composer button[type=submit]");
    await aller("#/membre/parcours");
    const q = page.locator("[data-action='parcours-repondre']").filter({ visible: true });
    constat(`questions en attente chez Mathieu : ${await q.count()}`);
    if (await q.count()) {
      const opt = q.first().locator("input[type=radio], input[type=checkbox]").first();
      if (await opt.count()) await opt.check({ force: true });
      await touche("[data-action='parcours-repondre'] button[type=submit]");
    }
    await aller("#/intervenant/personnes/mathieu/parcours");
    constat(`chez Samira : ${(await page.locator("#admin-main").innerText()).match(/Réponse[^\n]{0,80}|répond[^\n]{0,80}/i)?.[0] || "réponse non repérée"}`);
  });
  journal.push(...etat.taches.map((t) => ({ ...t, erreursPage: page.__erreurs.slice() })));
  await c.close();
}

await mathieu(360, 740, true, "android-360");
await mathieu(1366, 768, false, "poste-public-1366");
await samira(1440, 900, false, "bureau-1440");
await samira(820, 1180, true, "tablette-820");
await croise();
await chromium.close();
serveur.close();
writeFileSync(join(RACINE, "artifacts/simulation", PHASE, "_mesures", "personas.json"), JSON.stringify(journal, null, 1));
console.log(`${journal.filter((t) => t.ok).length}/${journal.length} tâches abouties`);
