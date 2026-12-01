import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";

const ORIGINE = "https://unira.exemple";
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

function contexte(chemin, { method = "GET", env: milieu = env, cookie = "", champs, headers = {} } = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  let suivi = false;
  const next = async () => {
    suivi = true;
    return new Response("demo ouverte", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  return {
    contexte: { request, env: milieu, next },
    aSuivi: () => suivi,
  };
}

async function appel(chemin, options) {
  const prepare = contexte(chemin, options);
  const reponse = await onRequest(prepare.contexte);
  return { reponse, texte: await reponse.text(), aSuivi: prepare.aSuivi() };
}

function cookieEmis(reponse) {
  const brut = reponse.headers.get("set-cookie") || "";
  return brut.split(";")[0];
}

test("sans identifiants serveur, la démo reste fermée", async () => {
  const sansPasse = await appel("/", { env: { DEMO_USER: "porte-demo" } });
  assert.equal(sansPasse.reponse.status, 503);
  assert.match(sansPasse.texte, /Accès de démonstration non configuré/);
  assert.equal(sansPasse.aSuivi, false);

  const sansNom = await appel("/connexion", { env: { DEMO_PASS: "phrase-secrete-de-demonstration" } });
  assert.equal(sansNom.reponse.status, 503);
  assert.equal(sansNom.aSuivi, false);

  const vides = await appel("/js/app.js", { env: { DEMO_USER: "  ", DEMO_PASS: "  " } });
  assert.equal(vides.reponse.status, 503);
});

test("sans cookie, un document redirige vers la connexion et un fichier reste fermé", async () => {
  const accueil = await appel("/");
  assert.equal(accueil.reponse.status, 302);
  assert.equal(accueil.reponse.headers.get("location"), "/connexion");
  assert.match(accueil.reponse.headers.get("x-robots-tag"), /noindex/);
  assert.match(accueil.reponse.headers.get("cache-control"), /no-store/);
  assert.equal(accueil.aSuivi, false);

  const script = await appel("/js/app.js");
  assert.equal(script.reponse.status, 401);
  assert.match(script.texte, /Se connecter/);
  assert.doesNotMatch(script.texte, /rue des Berges/);
  assert.equal(script.aSuivi, false);

  const page = await appel("/connexion");
  assert.equal(page.reponse.status, 200);
  assert.match(page.texte, /Accès usager/);
  assert.match(page.texte, /Accès intervenant/);
  assert.match(page.texte, /Espace personnel de Mathieu Bérubé/);
  assert.match(page.texte, /Maison des Berges/);
  assert.doesNotMatch(page.texte, /ne touche pas à l’argent/);
  assert.doesNotMatch(page.texte, /vous appartiennent/);
});

test("les repères pour les partenaires sont sous la carte, sans certification inventée", async () => {
  const page = await appel("/connexion");
  const html = page.texte;
  const finCarte = html.indexOf("</main>");
  const bloc = html.indexOf('id="reperes-titre"');
  assert.ok(finCarte > 0 && bloc > finCarte);
  assert.doesNotMatch(html.slice(0, finCarte), /AGPL|OWASP|WCAG|Loi 25/);
  assert.match(html, /Repères pour les partenaires/);
  assert.match(html, /GNU AGPL-3\.0 ou ultérieure/);
  assert.match(html, /SIL Open Font License 1\.1/);
  assert.match(html, /Inter/);
  assert.match(html, /Fraunces/);
  assert.match(html, /Loi 25 \(Québec\)/);
  assert.match(html, /OWASP ASVS/);
  const securite = html.slice(html.indexOf("Sécurité de l’information"), html.indexOf("Accessibilité et langue"));
  const cadreVise = securite.slice(securite.indexOf("Cadre visé"));
  const dejaEtabli = securite.slice(0, securite.indexOf("Cadre visé"));
  assert.match(cadreVise, /chiffrement des données en transit \(TLS\) et au repos/);
  assert.match(cadreVise, /double clé/);
  assert.match(cadreVise, /deux intervenants devraient la co-valider/);
  assert.match(cadreVise, /Aucun intervenant, seul, ne pourrait récupérer ni déverrouiller un dossier/);
  assert.doesNotMatch(dejaEtabli, /double clé/);
  assert.doesNotMatch(html, /encrypt/i);
  assert.match(html, /WCAG 2\.1 niveau AA/);
  assert.match(html, /SGQRI 008/);
  assert.match(html, /ne gère pas d’argent/);
  assert.match(html, /dossier clinique/);
  assert.match(html, /Aucune certification ISO n’est revendiquée/);
  assert.match(html, /Ce n’est pas une certification/);
  assert.doesNotMatch(html, /tison\.pro/i);
  assert.doesNotMatch(html, /certifié ISO|ISO\/IEC 27001|audit déjà obtenu/i);
});

test("un mauvais mot de passe refuse l’accès et conserve le choix d’espace", async () => {
  const refus = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: "mauvais", espace: "intervenant" },
  });
  assert.equal(refus.reponse.status, 401);
  assert.match(refus.texte, /Identifiant ou mot de passe incorrect/);
  assert.match(refus.texte, /value="intervenant" checked/);
  assert.equal(refus.reponse.headers.get("set-cookie"), null);
  assert.equal(refus.aSuivi, false);
});

test("la connexion usager pose un cookie HttpOnly et ouvre l’accueil membre", async () => {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/membre/accueil");
  const pose = entree.reponse.headers.get("set-cookie");
  assert.match(pose, /HttpOnly/);
  assert.match(pose, /Secure/);
  assert.match(pose, /SameSite=Lax/);
  assert.match(pose, /Path=\//);
  assert.match(pose, /Max-Age=43200/);

  const suite = await appel("/", { cookie: cookieEmis(entree.reponse) });
  assert.equal(suite.reponse.status, 200);
  assert.equal(suite.texte, "demo ouverte");
  assert.equal(suite.aSuivi, true);
  assert.match(suite.reponse.headers.get("cache-control"), /no-store/);
});

test("la connexion intervenant ouvre le tableau, puis la déconnexion et un cookie falsifié ferment", async () => {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "intervenant" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/intervenant/tableau");
  const cookie = cookieEmis(entree.reponse);

  const ouvert = await appel("/data/scenario.json", { cookie });
  assert.equal(ouvert.reponse.status, 200);
  assert.equal(ouvert.aSuivi, true);

  const sortie = await appel("/deconnexion", { method: "POST", cookie });
  assert.equal(sortie.reponse.status, 303);
  assert.equal(sortie.reponse.headers.get("location"), "/connexion");
  assert.match(sortie.reponse.headers.get("set-cookie"), /Max-Age=0/);

  const apres = await appel("/");
  assert.equal(apres.reponse.status, 302);
  assert.equal(apres.reponse.headers.get("location"), "/connexion");
  assert.equal(apres.aSuivi, false);

  const valeur = cookie.split("=")[1];
  const dernier = valeur.at(-1) === "a" ? "b" : "a";
  const falsifie = `unira_session=${valeur.slice(0, -1)}${dernier}`;
  const forge = await appel("/", { cookie: falsifie });
  assert.equal(forge.reponse.status, 302);
  assert.equal(forge.aSuivi, false);
});

test("le bouton de déconnexion est dans la barre, et le secret explicite est distinct du repli", async () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /id="deconnecter"/);
  assert.match(page, /Se déconnecter/);

  const avecSecret = { ...env, SESSION_SECRET: "secret-de-session-fictif" };
  const entree = await appel("/connexion", {
    method: "POST",
    env: avecSecret,
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  const cookie = cookieEmis(entree.reponse);
  const bon = await appel("/index.html", { env: avecSecret, cookie });
  assert.equal(bon.aSuivi, true);
  const autreSecret = await appel("/index.html", { env: { ...avecSecret, SESSION_SECRET: "autre-secret" }, cookie });
  assert.equal(autreSecret.aSuivi, false);
  assert.equal(autreSecret.reponse.status, 302);
});
