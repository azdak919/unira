import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { expirationSession, genererJetonAcces, onRequest, verifierJetonAcces } from "../functions/_middleware.js";
import { formaterHeureMontreal } from "../scripts/generer-lien-demo.mjs";
import { avecCaptcha } from "./aide-captcha.js";

const execFileAsync = promisify(execFile);
const ORIGINE = "https://unira.exemple";
const RACINE = fileURLToPath(new URL("..", import.meta.url));
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };
const MAINTENANT = 1_800_000_000_000;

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

async function appel(chemin, brutes = {}) {
  const options = await avecCaptcha(chemin, brutes, brutes.env || env);
  const prepare = contexte(chemin, options);
  const reponse = await onRequest(prepare.contexte);
  return { reponse, texte: await reponse.text(), aSuivi: prepare.aSuivi() };
}

/* Lien d’invitation : le GET montre le bouton sans ouvrir de session ; le POST ouvre la session. */
async function entrer(jeton, options = {}) {
  const vue = await appel(`/connexion?jeton=${encodeURIComponent(jeton)}`, options);
  assert.equal(vue.reponse.status, 200);
  assert.equal(vue.reponse.headers.get("set-cookie"), null);
  return appel("/connexion/invitation", {
    ...options,
    method: "POST",
    headers: { Origin: "https://unira.exemple", ...(options.headers || {}) },
    champs: { jeton },
  });
}

function cookieEmis(reponse) {
  return (reponse.headers.get("set-cookie") || "").split(";")[0];
}

function decoderCharge(valeur) {
  const jeton = valeur.includes("=") ? valeur.split("=").slice(1).join("=") : valeur;
  const charge = jeton.slice(0, jeton.lastIndexOf("."));
  const remplissage = charge.length % 4 === 0 ? "" : "=".repeat(4 - (charge.length % 4));
  const json = Buffer.from(charge.replaceAll("-", "+").replaceAll("_", "/") + remplissage, "base64").toString();
  return JSON.parse(json);
}

function maxAge(reponse) {
  return Number((reponse.headers.get("set-cookie") || "").match(/Max-Age=(\d+)/)[1]);
}

test("un lien valide se vérifie et deux générations diffèrent", async () => {
  const nonce = "nonce-demo-stable";
  const cree = await genererJetonAcces(env, { heures: 12, maintenant: MAINTENANT, nonce, espace: "membre" });
  assert.equal(cree.expiration, MAINTENANT + 12 * 60 * 60 * 1000);
  const lu = await verifierJetonAcces(cree.jeton, env, MAINTENANT + 1000);
  assert.equal(lu.expiration, cree.expiration);
  assert.equal(lu.nonce, nonce);
  assert.equal(lu.espace, "membre");
  assert.doesNotMatch(JSON.stringify(decoderCharge(cree.jeton)), /phrase-secrete/);

  const autre = await genererJetonAcces(env, { heures: 12, maintenant: MAINTENANT });
  assert.notEqual(autre.jeton, cree.jeton);
});

test("un lien expiré, falsifié ou signé avec un autre secret est refusé", async () => {
  const cree = await genererJetonAcces(env, {
    heures: 12,
    maintenant: MAINTENANT,
    nonce: "nonce-demo-stable",
  });
  assert.equal(await verifierJetonAcces(cree.jeton, env, cree.expiration), null);
  assert.equal(await verifierJetonAcces(cree.jeton, env, cree.expiration + 60_000), null);

  const chars = [...cree.jeton];
  const indice = cree.jeton.length - 1;
  chars[indice] = chars[indice] === "a" ? "b" : "a";
  assert.equal(await verifierJetonAcces(chars.join(""), env, MAINTENANT), null);

  const charge = cree.jeton.slice(0, cree.jeton.indexOf("."));
  const signature = cree.jeton.slice(cree.jeton.indexOf(".") + 1);
  const octets = Buffer.from(JSON.stringify({
    exp: cree.expiration + 86_400_000,
    n: "nonce-demo-stable",
    espace: "membre",
  }));
  const chargeAlteree = octets.toString("base64url");
  assert.notEqual(chargeAlteree, charge);
  assert.equal(await verifierJetonAcces(`${chargeAlteree}.${signature}`, env, MAINTENANT), null);

  const avecSecret = { ...env, SESSION_SECRET: "secret-de-session-fictif" };
  const signe = await genererJetonAcces(avecSecret, { heures: 2, nonce: "nonce-demo-stable" });
  assert.ok(await verifierJetonAcces(signe.jeton, avecSecret, Date.now()));
  assert.equal(await verifierJetonAcces(signe.jeton, env, Date.now()), null);
  assert.equal(await verifierJetonAcces(signe.jeton, { ...avecSecret, SESSION_SECRET: "autre-secret" }, Date.now()), null);
  assert.equal(await verifierJetonAcces(cree.jeton, avecSecret, MAINTENANT), null);
});

test("la durée du cookie ne dépasse jamais l’expiration restante du lien", () => {
  const deuxMinutes = MAINTENANT + 2 * 60 * 1000;
  const courte = expirationSession(deuxMinutes, MAINTENANT);
  assert.equal(courte.exp, deuxMinutes);
  assert.equal(courte.maxAge, 2 * 60);
  assert.equal(courte.lim, deuxMinutes);

  const longue = expirationSession(MAINTENANT + 20 * 60 * 60 * 1000, MAINTENANT);
  assert.equal(longue.exp, MAINTENANT + 3 * 60 * 1000);
  assert.equal(longue.maxAge, 3 * 60);
  // Le plafond absolu de l’espace (4 h côté usager) passe avant un lien plus long.
  assert.equal(longue.lim, MAINTENANT + 4 * 60 * 60 * 1000);

  const presqueEcoulee = expirationSession(MAINTENANT + 400, MAINTENANT);
  assert.equal(presqueEcoulee.maxAge, 0);
  assert.ok(presqueEcoulee.exp <= MAINTENANT + 400);
});

test("un lien encore bon ouvre la démo et plafonne la session", async () => {
  const court = await genererJetonAcces(env, { heures: 3, espace: "membre" });
  const entree = await entrer(court.jeton);
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/membre/accueil");
  assert.equal(entree.aSuivi, false);
  assert.doesNotMatch(entree.reponse.headers.get("location"), /jeton=/);
  const pose = entree.reponse.headers.get("set-cookie");
  assert.match(pose, /HttpOnly/);
  assert.match(pose, /Secure/);
  assert.match(pose, /SameSite=Lax/);
  assert.match(pose, /Path=\//);
  const duree = maxAge(entree.reponse);
  assert.ok(duree <= 3 * 60);
  assert.ok(duree >= 3 * 60 - 2);
  const donnees = decoderCharge(cookieEmis(entree.reponse));
  assert.equal(donnees.espace, "membre");
  assert.ok(donnees.exp <= court.expiration);
  assert.ok(donnees.exp > Date.now() + 3 * 60 * 1000 - 3000);
  assert.equal(donnees.lim, court.expiration);

  const suite = await appel("/", { cookie: cookieEmis(entree.reponse) });
  assert.equal(suite.reponse.status, 200);
  assert.equal(suite.aSuivi, true);

  const encore = await entrer(court.jeton);
  assert.equal(encore.reponse.status, 303);
  assert.match(encore.reponse.headers.get("set-cookie"), /unira_session=/);

  const long = await genererJetonAcces(env, { heures: 20 });
  const plafond = await entrer(long.jeton);
  const dureeLongue = maxAge(plafond.reponse);
  assert.ok(dureeLongue <= 3 * 60);
  assert.ok(dureeLongue >= 3 * 60 - 2);
  const chargeLongue = decoderCharge(cookieEmis(plafond.reponse));
  assert.ok(chargeLongue.exp < long.expiration);
  assert.ok(chargeLongue.exp <= Date.now() + 3 * 60 * 1000 + 50);

  const intervenant = await genererJetonAcces(env, { heures: 1, espace: "intervenant" });
  const tableau = await entrer(intervenant.jeton);
  assert.equal(tableau.reponse.headers.get("location"), "/#/intervenant/tableau");
  assert.equal(decoderCharge(cookieEmis(tableau.reponse)).espace, "intervenant");
});

test("un lien expiré ou modifié affiche un message clair, sans détail technique", async () => {
  const expire = await genererJetonAcces(env, { heures: 12, maintenant: Date.now() - 13 * 60 * 60 * 1000 });
  const refus = await entrer(expire.jeton);
  assert.equal(refus.reponse.status, 200);
  assert.match(refus.texte, /Lien expiré ou invalide/);
  assert.equal(refus.reponse.headers.get("set-cookie"), null);
  assert.equal(refus.aSuivi, false);

  const falsifie = await genererJetonAcces(env, { heures: 1, nonce: "nonce-demo-stable" });
  const coupure = falsifie.jeton.lastIndexOf(".") + 1;
  const casse = `${falsifie.jeton.slice(0, coupure)}${falsifie.jeton[coupure] === "A" ? "B" : "A"}${falsifie.jeton.slice(coupure + 1)}`;
  const altere = await entrer(casse);
  assert.match(altere.texte, /Lien expiré ou invalide/);
  assert.equal(altere.reponse.headers.get("set-cookie"), null);

  const page = await appel("/connexion?lien=expire");
  assert.equal(page.reponse.status, 200);
  assert.match(page.texte, /Ce lien d’accès temporaire a expiré ou n’est plus valide/);
  assert.match(page.texte, /Demandez-en un nouveau, ou connectez-vous avec l’identifiant de la démonstration/);
  assert.match(page.texte, /Se connecter/);
  assert.doesNotMatch(page.texte, /Identifiant ou mot de passe incorrect/);
  assert.doesNotMatch(page.texte, /HMAC|nonce|timestamp|SESSION_SECRET|DEMO_PASS|phrase-secrete/i);
  assert.equal(page.reponse.headers.get("set-cookie"), null);

  const etranger = await appel("/connexion/invitation", { method: "POST", headers: { Origin: "https://ailleurs.exemple" }, champs: { jeton: falsifie.jeton } });
  assert.equal(etranger.reponse.status, 403);
  assert.equal(etranger.reponse.headers.get("set-cookie"), null);

  const vide = await appel("/connexion?jeton=");
  assert.match(vide.texte, /Lien expiré ou invalide/);
});

test("la connexion classique et la page de sortie ne changent pas", async () => {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/membre/accueil");
  assert.match(entree.reponse.headers.get("set-cookie"), /Max-Age=180/);
  const suite = await appel("/index.html", { cookie: cookieEmis(entree.reponse) });
  assert.equal(suite.aSuivi, true);

  const mauvais = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: "mauvais", espace: "intervenant" },
  });
  assert.equal(mauvais.reponse.status, 401);
  assert.match(mauvais.texte, /Identifiant ou mot de passe incorrect/);
  assert.doesNotMatch(mauvais.texte, /lien d’accès temporaire/);
  assert.equal(mauvais.reponse.headers.get("set-cookie"), null);

  const { jeton } = await genererJetonAcces(env, { heures: 1, nonce: "nonce-demo-stable" });
  const avecJeton = await appel(`/connexion?jeton=${encodeURIComponent(jeton)}`, {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: "mauvais", espace: "membre" },
  });
  assert.equal(avecJeton.reponse.status, 401);
  assert.match(avecJeton.texte, /Identifiant ou mot de passe incorrect/);
  assert.equal(avecJeton.reponse.headers.get("set-cookie"), null);

  const cookie = cookieEmis(entree.reponse).split("=").slice(1).join("=");
  const jetonCookie = await entrer(cookie);
  assert.match(jetonCookie.texte, /Lien expiré ou invalide/);
  const lienCommeCookie = await appel("/", { cookie: `unira_session=${jeton}` });
  assert.equal(lienCommeCookie.reponse.status, 302);
  assert.equal(lienCommeCookie.aSuivi, false);

  const sortie = await appel("/sortie");
  assert.equal(sortie.reponse.status, 200);
  assert.equal(sortie.texte, "demo ouverte");
  assert.equal(sortie.aSuivi, true);
  assert.equal(sortie.reponse.headers.get("set-cookie"), null);
  const sortieAvecJeton = await appel(`/sortie?jeton=${encodeURIComponent(jeton)}`);
  assert.equal(sortieAvecJeton.aSuivi, true);
  assert.equal(sortieAvecJeton.reponse.headers.get("set-cookie"), null);

  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /id="quitter-rapidement"/);
  assert.match(page, /Quitter rapidement/);
  assert.match(page, /location\.replace\("\/sortie\/"\)/);

  const calme = await appel("/connexion");
  assert.equal(calme.reponse.status, 200);
  assert.doesNotMatch(calme.texte, /lien d’accès temporaire/);
});

test("le script affiche le lien et l’heure de Montréal, sans le secret", async () => {
  const sansSecret = await execFileAsync(process.execPath, ["scripts/generer-lien-demo.mjs"], {
    cwd: RACINE,
    env: { PATH: process.env.PATH },
  }).then(() => {
    throw new Error("le script aurait dû refuser de tourner");
  }, (erreur) => erreur);
  assert.equal(sansSecret.code, 1);
  assert.match(sansSecret.stderr, /SESSION_SECRET/);
  assert.match(sansSecret.stderr, /DEMO_PASS/);
  assert.doesNotMatch(`${sansSecret.stdout ?? ""}${sansSecret.stderr}`, /phrase-secrete|secret-de-session/);

  const aide = await execFileAsync(process.execPath, ["scripts/generer-lien-demo.mjs", "--help"], {
    cwd: RACINE,
    env: { PATH: process.env.PATH },
  });
  assert.match(aide.stdout, /--heures/);
  assert.match(aide.stdout, /SESSION_SECRET/);

  const secret = "secret-de-session-fictif";
  const genere = await execFileAsync(
    process.execPath,
    ["scripts/generer-lien-demo.mjs", "--heures", "6", "--espace", "intervenant"],
    { cwd: RACINE, env: { PATH: process.env.PATH, SESSION_SECRET: secret } },
  );
  assert.doesNotMatch(genere.stdout, new RegExp(secret));
  const trouve = genere.stdout.match(/https:\/\/unira\.le-radar\.ca\/connexion\?jeton=(\S+)/);
  assert.ok(trouve);
  const milieu = { ...env, SESSION_SECRET: secret };
  const lu = await verifierJetonAcces(trouve[1], milieu, Date.now());
  assert.ok(lu);
  assert.ok(genere.stdout.includes(formaterHeureMontreal(new Date(lu.expiration))));
  assert.equal(formaterHeureMontreal(new Date("2026-12-03T18:33:00Z")), "3 décembre 2026 à 13 h 33 (heure de Montréal)");
  const ouvert = await entrer(trouve[1], { env: milieu });
  assert.equal(ouvert.reponse.status, 303);
  assert.equal(ouvert.reponse.headers.get("location"), "/#/intervenant/tableau");
  const autreSecret = await entrer(trouve[1], {
    env: { ...milieu, SESSION_SECRET: "autre-secret" },
  });
  assert.match(autreSecret.texte, /Lien expiré ou invalide/);

  const derive = await execFileAsync(process.execPath, ["scripts/generer-lien-demo.mjs", "--heures", "2"], {
    cwd: RACINE,
    env: { PATH: process.env.PATH, DEMO_PASS: env.DEMO_PASS },
  });
  assert.doesNotMatch(derive.stdout, new RegExp(env.DEMO_PASS));
  const jetonDerive = derive.stdout.match(/jeton=(\S+)/)[1];
  const parPasse = await entrer(jetonDerive);
  assert.equal(parPasse.reponse.headers.get("location"), "/#/membre/accueil");
  const passeIgnore = await entrer(jetonDerive, {
    env: { ...env, SESSION_SECRET: secret },
  });
  assert.match(passeIgnore.texte, /Lien expiré ou invalide/);

  const heuresInvalides = await execFileAsync(
    process.execPath,
    ["scripts/generer-lien-demo.mjs", "--heures", "0"],
    { cwd: RACINE, env: { PATH: process.env.PATH, SESSION_SECRET: secret } },
  ).then(() => {
    throw new Error("une durée nulle aurait dû être refusée");
  }, (erreur) => erreur);
  assert.equal(heuresInvalides.code, 1);
  assert.doesNotMatch(`${heuresInvalides.stdout ?? ""}${heuresInvalides.stderr}`, new RegExp(secret));
});
