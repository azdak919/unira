import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

import { onRequest } from "../functions/_middleware.js";
import { CLE_STOCKAGE } from "../js/store.js";
import {
  ATTENTE_DECONNEXION_MS,
  CLE_SORTIE,
  DELAI_DOUBLE_ECHAP_MS,
  URL_JEU,
  effacerEtatLocal,
  interpreterEchap,
  verrouillerSession,
} from "../js/sortie-rapide.js";

const ORIGINE = "https://unira.exemple";
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

function memoire(initial = {}) {
  const donnees = new Map(Object.entries(initial));
  return {
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => donnees.set(cle, String(valeur)),
    removeItem: (cle) => donnees.delete(cle),
  };
}

async function appel(chemin, { method = "GET", milieu = env, cookie = "", headers = {} } = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes });
  let suivi = false;
  const next = async () => {
    suivi = true;
    return new Response("demo ouverte", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  const reponse = await onRequest({ request, env: milieu, next });
  return { reponse, texte: await reponse.text(), suivi };
}

function canal(valeur) {
  const teinte = valeur / 255;
  return teinte <= 0.04045 ? teinte / 12.92 : ((teinte + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(avant, arriere) {
  const haut = Math.max(luminance(avant), luminance(arriere));
  const bas = Math.min(luminance(avant), luminance(arriere));
  return (haut + 0.05) / (bas + 0.05);
}

function moteurDuJeu() {
  const html = readFileSync(new URL("../jeu/index.html", import.meta.url), "utf8");
  const source = html.match(/<script id="moteur-2048">([\s\S]*?)<\/script>/)[1];
  const bac = {};
  vm.createContext(bac);
  vm.runInContext(source, bac);
  return bac.Moteur2048;
}

test("le bouton Quitter rapidement est dans la coquille des écrans membre et intervenant", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const bouton = page.indexOf('id="quitter-rapidement"');
  const debutMain = page.indexOf("<main");
  const finMain = page.indexOf("</main>");
  assert.ok(bouton > 0);
  assert.ok(bouton < debutMain || bouton > finMain);
  assert.ok(page.indexOf('data-basculer="membre"') > 0);
  assert.ok(page.indexOf('data-basculer="intervenant"') > 0);
  assert.match(page, /<button type="button" class="quitter-rapidement" id="quitter-rapidement"/);
  assert.match(page, /aria-hidden="true">✕<\/span>\s*Quitter rapidement/);
  assert.match(page, /title="Échap deux fois de suite quitte tout de suite\. Un seul Échap ferme une fenêtre ou cache l’écran\."/);
  assert.match(page, /unira-sortie-rapide/);
  assert.match(page, /location\.replace\("\/jeu\/"\)/);
  assert.match(app, /document\.body\.dataset\.vue = route\.role/);
  assert.match(app, /from "\.\/sortie-rapide\.js"/);

  const clic = app.slice(app.indexOf("function onClic"), app.indexOf("function onChangement"));
  assert.match(clic, /#quitter-rapidement/);
  assert.doesNotMatch(clic.slice(clic.indexOf("quitter-rapidement"), clic.indexOf("quitter-rapidement") + 160), /membre|intervenant/);
  assert.match(app, /sortie-en-cours/);
  assert.match(app, /window\.location\.replace\(sortie\.replace\)/);
  assert.match(app, /effacerEtatLocal\(sessionStorage, localStorage\)/);
  assert.match(app, /verrouillerSession\(fetch\)/);
  assert.match(app, /personnes = \[\]/);
  assert.match(app, /event\.key !== "Escape"/);
  assert.match(app, /dialog\[open\]/);
  assert.doesNotMatch(app, /innerHTML\s*=\s*`[\s\S]{0,120}quitter-rapidement/);

  const regle = css.slice(css.indexOf(".quitter-rapidement {"), css.indexOf(".quitter-rapidement:hover"));
  assert.match(regle, /position:\s*fixed/);
  assert.match(regle, /right:/);
  assert.match(regle, /bottom:/);
  assert.match(regle, /background:\s*#c8281e/);
  assert.match(regle, /color:\s*#ffffff/);
  assert.match(regle, /box-shadow:/);
  assert.match(regle, /min-height:\s*2\.75rem/);
  const z = Number(regle.match(/z-index:\s*(\d+)/)[1]);
  assert.ok(z > 20 && z < 40);
  assert.match(css, /\.quitter-rapidement:hover\s*\{[^}]*background:\s*#b91c1c/);
  assert.match(css, /body:has\(dialog\[open\]\) \.quitter-rapidement/);
  assert.match(css, /html\.sortie-en-cours[\s\S]*\.quitter-rapidement/);
  assert.doesNotMatch(css, /\[data-vue="(?:membre|intervenant)"\][^{]*\.quitter-rapidement/);
  assert.ok(contraste("#ffffff", "#c8281e") >= 4.5);
  assert.ok(contraste("#ffffff", "#b91c1c") >= 4.5);
});

test("un seul Échap ne quitte pas, deux Échap rapprochés oui", () => {
  const fermerFenetre = interpreterEchap({ touche: "Escape", dialogueOuvert: true, maintenant: 1_000 });
  assert.equal(fermerFenetre.action, "armer");
  assert.notEqual(fermerFenetre.action, "quitter");

  const quitteApresFenetre = interpreterEchap({
    touche: "Escape",
    dernier: fermerFenetre.dernier,
    maintenant: 1_000 + DELAI_DOUBLE_ECHAP_MS,
  });
  assert.equal(quitteApresFenetre.action, "quitter");

  const cacher = interpreterEchap({ touche: "Escape", maintenant: 5_000 });
  assert.equal(cacher.action, "cacher");
  const tropTard = interpreterEchap({
    touche: "Escape",
    dernier: cacher.dernier,
    maintenant: 5_000 + DELAI_DOUBLE_ECHAP_MS + 1,
  });
  assert.equal(tropTard.action, "cacher");

  const repetition = interpreterEchap({
    touche: "Escape",
    repetition: true,
    dernier: cacher.dernier,
    maintenant: 5_100,
  });
  assert.equal(repetition.action, "aucune");
  assert.equal(repetition.dernier, cacher.dernier);

  const autreTouche = interpreterEchap({ touche: "Enter", dernier: 5_000, maintenant: 5_200 });
  assert.equal(autreTouche.action, "aucune");
  assert.equal(autreTouche.dernier, 5_000);

  const dejaCache = interpreterEchap({ touche: "Escape", ecranCache: true, maintenant: 8_000 });
  assert.equal(dejaCache.action, "armer");
  const quitteEcranCache = interpreterEchap({
    touche: "Escape",
    ecranCache: true,
    dernier: dejaCache.dernier,
    maintenant: 8_200,
  });
  assert.equal(quitteEcranCache.action, "quitter");
  assert.equal(quitteEcranCache.dernier, 0);
});

test("la sortie rapide efface l’état local et remplace la page par le jeu", async () => {
  assert.equal(URL_JEU, "/jeu/");
  const session = memoire({ "unira-session-fermee": "1", [CLE_SORTIE]: "" });
  const local = memoire({ [CLE_STOCKAGE]: "{\"personnes\":[]}" });
  effacerEtatLocal(session, local);
  assert.equal(session.getItem(CLE_SORTIE), "1");
  assert.equal(session.getItem("unira-session-fermee"), null);
  assert.equal(local.getItem(CLE_STOCKAGE), null);

  const refuse = {
    setItem() { throw new Error("prive"); },
    removeItem() { throw new Error("prive"); },
  };
  assert.doesNotThrow(() => effacerEtatLocal(refuse, refuse));

  const appels = [];
  const resultat = await verrouillerSession((url, options) => {
    appels.push({ url, options });
    return { status: 303 };
  });
  assert.deepEqual(appels, [{
    url: "/deconnexion",
    options: {
      method: "POST",
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
      keepalive: true,
    },
  }]);
  assert.equal(resultat.replace, "/jeu/");
  assert.equal(resultat.deconnexionTerminee, true);

  const copieLocale = await verrouillerSession(async () => ({ status: 501 }));
  assert.equal(copieLocale.replace, "/jeu/");
  assert.equal(copieLocale.deconnexionTerminee, true);

  const debut = Date.now();
  const lent = await verrouillerSession(() => new Promise(() => {}), 50);
  assert.equal(lent.replace, "/jeu/");
  assert.equal(lent.deconnexionTerminee, false);
  assert.ok(Date.now() - debut < ATTENTE_DECONNEXION_MS);
});

test("le jeu s’ouvre sans cookie et le reste de la démo reste fermé", async () => {
  const jeu = await appel("/jeu");
  assert.equal(jeu.reponse.status, 200);
  assert.equal(jeu.suivi, true);
  assert.equal(jeu.texte, "demo ouverte");
  assert.match(jeu.reponse.headers.get("x-robots-tag"), /noindex, nofollow/);
  assert.match(jeu.reponse.headers.get("cache-control"), /no-store/);
  assert.match(jeu.reponse.headers.get("x-content-type-options"), /nosniff/);

  const avecBarre = await appel("/jeu/");
  assert.equal(avecBarre.suivi, true);
  assert.equal(avecBarre.reponse.status, 200);
  const indexJeu = await appel("/jeu/index.html");
  assert.equal(indexJeu.suivi, true);

  const accueil = await appel("/");
  assert.equal(accueil.reponse.status, 302);
  assert.equal(accueil.reponse.headers.get("location"), "/connexion");
  assert.equal(accueil.suivi, false);
  assert.match(accueil.reponse.headers.get("x-robots-tag"), /noindex, nofollow/);

  const page = await appel("/index.html");
  assert.equal(page.reponse.status, 302);
  assert.equal(page.reponse.headers.get("location"), "/connexion");

  const script = await appel("/js/app.js");
  assert.equal(script.reponse.status, 401);
  assert.equal(script.suivi, false);
  const style = await appel("/css/unira.css");
  assert.equal(style.reponse.status, 401);
  assert.equal(style.suivi, false);

  const voisin = await appel("/jeux");
  assert.equal(voisin.reponse.status, 302);
  assert.equal(voisin.reponse.headers.get("location"), "/connexion");
  const remontee = await appel("/jeu/../js/app.js");
  assert.equal(remontee.suivi, false);
  assert.equal(remontee.reponse.status, 401);

  const connexion = await appel("/connexion");
  assert.equal(connexion.reponse.status, 200);
  assert.doesNotMatch(connexion.texte, /Quitter rapidement/);
  assert.equal(connexion.suivi, false);

  const nonConfigure = await appel("/jeu", { milieu: {} });
  assert.equal(nonConfigure.reponse.status, 503);
  assert.equal(nonConfigure.suivi, false);
});

test("le casse-tête 2048 se joue sans aucune marque", () => {
  const html = readFileSync(new URL("../jeu/index.html", import.meta.url), "utf8");
  assert.match(html, /<title>2048 — Casse-tête<\/title>/);
  assert.match(html, /lang="fr-CA"/);
  assert.match(html, /noindex, nofollow/);
  assert.match(html, /id="nouvelle-partie"/);
  assert.match(html, />Nouvelle partie</);
  assert.match(html, /Glissez les tuiles, ou utilisez les flèches du clavier/);
  assert.match(html, /Pointage/);
  assert.match(html, /ArrowLeft/);
  assert.match(html, /pointerdown/);
  assert.match(html, /popstate/);
  assert.match(html, /rel="icon"/);
  assert.doesNotMatch(html, /unira/i);
  assert.doesNotMatch(html, /Retour/);
  assert.doesNotMatch(html, /connexion/i);
  assert.doesNotMatch(html, /intervenant|Mathieu|Samira|tison\.pro/i);
  assert.doesNotMatch(html, /<a\b/i);
  assert.doesNotMatch(html, /favicon\.svg/);

  const moteur = moteurDuJeu();
  const copie = (valeur) => JSON.parse(JSON.stringify(valeur));
  const fixe = () => 0;
  const depart = moteur.nouvellePartie(fixe);
  assert.deepEqual(copie(depart.grille[0]), [2, 2, 0, 0]);
  assert.equal(depart.grille.flat().filter(Boolean).length, 2);

  const gauche = moteur.jouerCoup(depart.grille, "gauche", fixe);
  assert.equal(gauche.change, true);
  assert.equal(gauche.points, 4);
  assert.equal(gauche.grille[0][0], 4);
  assert.deepEqual(copie(gauche.place), [0, 1]);

  const ligne = moteur.deplacer([
    [2, 2, 2, 2],
    [0, 0, 4, 4],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], "droite");
  assert.deepEqual(copie(ligne.grille[0]), [0, 0, 4, 4]);
  assert.deepEqual(copie(ligne.grille[1]), [0, 0, 0, 8]);
  assert.equal(ligne.points, 16);

  const haut = moteur.deplacer([
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], "haut");
  assert.equal(haut.grille[0][0], 4);
  const bas = moteur.deplacer([
    [0, 0, 0, 2],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 2],
  ], "bas");
  assert.equal(bas.grille[3][3], 4);

  const immobile = moteur.jouerCoup([
    [2, 4, 8, 16],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], "gauche", fixe);
  assert.equal(immobile.change, false);
  assert.equal(immobile.ajoute, false);

  assert.equal(moteur.contient2048([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [2048, 0, 0, 0]]), true);
  assert.equal(moteur.peutJouer([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ]), false);
  assert.equal(moteur.peutJouer([
    [2, 2, 4, 8],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ]), true);
  assert.equal(moteur.directionTouche("ArrowLeft"), "gauche");
  assert.equal(moteur.directionTouche("ArrowRight"), "droite");
  assert.equal(moteur.directionTouche("ArrowUp"), "haut");
  assert.equal(moteur.directionTouche("ArrowDown"), "bas");
  assert.equal(moteur.directionTouche("a"), "");
  assert.equal(moteur.directionGlissement(80, 10), "droite");
  assert.equal(moteur.directionGlissement(-80, 4), "gauche");
  assert.equal(moteur.directionGlissement(6, 90), "bas");
  assert.equal(moteur.directionGlissement(6, -90), "haut");
  assert.equal(moteur.directionGlissement(8, 8), "");

  let grille = moteur.nouvellePartie().grille;
  let points = 0;
  for (const direction of ["gauche", "haut", "droite", "bas", "gauche"]) {
    const coup = moteur.jouerCoup(grille, direction);
    if (!coup.change) continue;
    grille = coup.grille;
    points += coup.points;
  }
  assert.equal(grille.length, 4);
  assert.equal(grille.flat().filter((valeur) => valeur > 0).length >= 2, true);
  assert.equal(points >= 0, true);
});
