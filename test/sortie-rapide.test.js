import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { CLE_STOCKAGE } from "../js/store.js";
import {
  ATTENTE_DECONNEXION_MS,
  CLE_SORTIE,
  DELAI_DOUBLE_ECHAP_MS,
  URL_SORTIE,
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
  assert.match(page, /class="pilule-icone" aria-hidden="true"><svg class="icone-fermer"/);
  assert.match(page, /<span class="pilule-texte">Quitter rapidement<\/span>/);
  assert.doesNotMatch(page, /[✕×]/);
  assert.match(page, /title="Échap deux fois de suite quitte tout de suite\. Un seul Échap ferme une fenêtre ou cache l’écran\."/);
  assert.match(page, /unira-sortie-rapide/);
  assert.match(page, /location\.replace\("\/sortie\/"\)/);
  assert.match(app, /document\.title = "Session fermée"/);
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
  assert.match(regle, /width:\s*auto/);
  assert.match(regle, /left:\s*auto/);
  assert.match(regle, /pointer-events:\s*auto/);
  assert.doesNotMatch(regle, /width:\s*100%|left:\s*0|inset:/);
  assert.match(regle, /background:\s*#c8281e/);
  assert.match(regle, /color:\s*#ffffff/);
  assert.match(regle, /box-shadow:/);
  assert.match(regle, /min-height:\s*2\.75rem/);
  const z = Number(regle.match(/z-index:\s*(\d+)/)[1]);
  assert.ok(z > 20 && z < 40);
  assert.match(css, /\.quitter-rapidement:hover\s*\{[^}]*background:\s*#b91c1c/);
  assert.match(css, /body:has\(dialog\[open\]:modal\) \.quitter-rapidement/);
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

test("la sortie rapide efface l’état local et remplace la page par la confirmation", async () => {
  assert.equal(URL_SORTIE, "/sortie/");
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
    url: "/deconnexion?tout=1",
    options: {
      method: "POST",
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
      keepalive: true,
    },
  }]);
  assert.equal(resultat.replace, "/sortie/");
  assert.equal(resultat.deconnexionTerminee, true);

  const copieLocale = await verrouillerSession(async () => ({ status: 501 }));
  assert.equal(copieLocale.replace, "/sortie/");
  assert.equal(copieLocale.deconnexionTerminee, true);

  const debut = Date.now();
  const lent = await verrouillerSession(() => new Promise(() => {}), 50);
  assert.equal(lent.replace, "/sortie/");
  assert.equal(lent.deconnexionTerminee, false);
  assert.ok(Date.now() - debut < ATTENTE_DECONNEXION_MS);
});

test("la confirmation de sortie s’ouvre sans cookie et le reste de la démo reste fermé", async () => {
  const sortie = await appel("/sortie");
  assert.equal(sortie.reponse.status, 200);
  assert.equal(sortie.suivi, true);
  assert.equal(sortie.texte, "demo ouverte");
  assert.match(sortie.reponse.headers.get("x-robots-tag"), /noindex, nofollow/);
  assert.match(sortie.reponse.headers.get("cache-control"), /no-store/);
  assert.match(sortie.reponse.headers.get("x-content-type-options"), /nosniff/);

  const avecBarre = await appel("/sortie/");
  assert.equal(avecBarre.suivi, true);
  assert.equal(avecBarre.reponse.status, 200);
  const indexSortie = await appel("/sortie/index.html");
  assert.equal(indexSortie.suivi, true);

  const ancienJeu = await appel("/jeu");
  assert.equal(ancienJeu.reponse.status, 302);
  assert.equal(ancienJeu.reponse.headers.get("location"), "/connexion");
  assert.equal(ancienJeu.suivi, false);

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

  const voisin = await appel("/sorties");
  assert.equal(voisin.reponse.status, 302);
  assert.equal(voisin.reponse.headers.get("location"), "/connexion");
  const remontee = await appel("/sortie/../js/app.js");
  assert.equal(remontee.suivi, false);
  assert.equal(remontee.reponse.status, 401);

  const connexion = await appel("/connexion");
  assert.equal(connexion.reponse.status, 200);
  assert.doesNotMatch(connexion.texte, /Quitter rapidement/);
  assert.equal(connexion.suivi, false);

  const nonConfigure = await appel("/sortie", { milieu: {} });
  assert.equal(nonConfigure.reponse.status, 503);
  assert.equal(nonConfigure.suivi, false);
});

test("la page de confirmation est calme, sans marque et sans retour", () => {
  assert.equal(existsSync(new URL("../jeu/index.html", import.meta.url)), false);
  const html = readFileSync(new URL("../sortie/index.html", import.meta.url), "utf8");
  assert.match(html, /<title>Session fermée<\/title>/);
  assert.match(html, /lang="fr-CA"/);
  assert.match(html, /noindex, nofollow/);
  assert.match(html, /<h1>Vous avez quitté de façon sécuritaire<\/h1>/);
  assert.match(html, /Votre session est fermée\. Vous pouvez fermer cet onglet en toute sécurité\./);
  assert.match(html, /Le bouton Précédent du navigateur ne rouvre pas la session\./);
  assert.match(html, /<svg class="porte"/);
  assert.match(html, /#237F52/);
  assert.doesNotMatch(html, /✓|fill-rule="evenodd"/);
  assert.match(html, /popstate/);
  assert.match(html, /rel="icon"/);
  assert.doesNotMatch(html, /2048|casse-tête|Nouvelle partie/i);
  assert.doesNotMatch(html, /unira/i);
  assert.doesNotMatch(html, /Retour/);
  assert.doesNotMatch(html, /intervenant|Mathieu|Samira|tison\.pro/i);
  // Un seul lien, neutre : se reconnecter, sans nommer le service.
  assert.equal((html.match(/<a\b/gi) || []).length, 1);
  assert.match(html, /<a class="reconnexion" href="\/connexion">Se reconnecter<\/a>/);
  assert.doesNotMatch(html, /favicon\.svg/);
  assert.doesNotMatch(html, /http-equiv="refresh"/i);
  assert.doesNotMatch(html, /location\.(?:replace|assign|href)/);
  assert.ok(contraste("#1c1917", "#f6f4f1") >= 4.5);
  assert.ok(contraste("#44403c", "#f6f4f1") >= 4.5);
});

test("une nouvelle connexion lève la marque de sortie rapide de l’onglet", () => {
  const script = readFileSync(new URL("../js/connexion-compte.js", import.meta.url), "utf8");
  assert.match(script, /CLE_SORTIE = "unira-sortie-rapide"/);
  assert.match(script, /#formulaire-connexion"\)\?\.addEventListener\("submit", \(\) => \{\s*try \{ sessionStorage\.removeItem\(CLE_SORTIE\)/);
  assert.equal(CLE_SORTIE, "unira-sortie-rapide");
});
