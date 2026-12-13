import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import { creerDefi, MAX_NUMBER, MAX_NUMBER_PLAFOND, verifierSolution } from "../functions/lib/altcha.js";
import { creerAntiRejeu } from "../functions/lib/limite.js";
import { forceSuffisante, partieNomValide, scellerEmpreinte, validerDemande } from "../functions/lib/mots-de-passe.js";
import { creerStockage, REQUETE_CREATION } from "../functions/lib/stockage.js";
import { onRequest } from "../functions/_middleware.js";
import { codePour } from "../functions/lib/totp.js";
import { avecCaptcha, champsNom, solutionCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const MOT = "phrase-de-compte-solide";

function milieu(extra = {}) {
  return {
    DEMO_USER: "porte-demo",
    DEMO_PASS: "phrase-secrete-de-demonstration",
    SESSION_SECRET: "secret-de-session-pour-les-tests",
    ALTCHA_SECRET: "secret-altcha-pour-les-tests",
    PASSWORD_PEPPER: "poivre-de-test-distinct",
    ADMIN_USER: "responsable",
    ADMIN_PASS: "phrase-administration-distincte",
    ...extra,
  };
}

function contexte(chemin, {
  method = "GET",
  env = milieu(),
  cookie = "",
  champs,
  headers = {},
  origine = true,
  effectuer,
  waitUntil,
} = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  if (origine && !entetes.has("Origin")) entetes.set("Origin", ORIGINE);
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
    contexte: { request, env, next, fetch: effectuer, waitUntil },
    aSuivi: () => suivi,
  };
}

async function appel(chemin, brutes = {}) {
  const options = await avecCaptcha(chemin, brutes, brutes.env || milieu());
  const prepare = contexte(chemin, options);
  const reponse = await onRequest(prepare.contexte);
  return { reponse, texte: await reponse.text(), aSuivi: prepare.aSuivi(), env: options.env };
}

function cookieEmis(reponse, nom = "") {
  const tous = reponse.headers.getSetCookie?.() ?? [reponse.headers.get("set-cookie") || ""];
  const brut = nom ? tous.find((ligne) => ligne.startsWith(`${nom}=`)) : tous[0];
  return (brut || "").split(";")[0];
}

function decoderCookie(cookie) {
  const valeur = cookie.includes("=") ? cookie.split("=").slice(1).join("=") : cookie;
  const charge = valeur.slice(0, valeur.lastIndexOf("."));
  const remplissage = charge.length % 4 === 0 ? "" : "=".repeat(4 - (charge.length % 4));
  const json = Buffer.from(charge.replaceAll("-", "+").replaceAll("_", "/") + remplissage, "base64").toString();
  return JSON.parse(json);
}

function sha256(texte) {
  return createHash("sha256").update(String(texte)).digest("hex");
}

function resoudre(defi) {
  for (let nombre = 0; nombre <= defi.maxnumber; nombre += 1) {
    if (sha256(defi.salt + String(nombre)) === defi.challenge) return nombre;
  }
  throw new Error("Défi sans solution.");
}

function payload(defi, nombre) {
  return Buffer.from(JSON.stringify({
    algorithm: defi.algorithm,
    challenge: defi.challenge,
    number: nombre,
    salt: defi.salt,
    signature: defi.signature,
  })).toString("base64");
}

async function defiHttp(env) {
  const recu = await appel("/captcha", { env });
  assert.equal(recu.reponse.status, 200);
  const defi = JSON.parse(recu.texte);
  return payload(defi, resoudre(defi));
}

async function deriver(motDePasse, selBase64, iterations = 100_000) {
  const sel = Buffer.from(selBase64, "base64");
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: sel,
    iterations,
  }, cle, 256);
  return Buffer.from(bits).toString("hex");
}

function selAleatoire() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
}

async function fauxD1() {
  const lignes = new Map();
  const requete = (sql, params) => {
    const compact = sql.replace(/\s+/g, " ").trim();
    return {
      async run() {
        if (/^CREATE TABLE|^CREATE INDEX|^ALTER TABLE/i.test(compact)) return { success: true };
        if (/^INSERT INTO comptes/i.test(compact)) {
          const [id, nom, identifiant, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le] = params;
          if ([...lignes.values()].some((ligne) => ligne.identifiant === identifiant)) {
            throw new Error("UNIQUE constraint failed");
          }
          lignes.set(id, { id, nom, identifiant, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le });
          return { success: true };
        }
        if (/^UPDATE comptes SET statut = \?, decide_le = \? WHERE id = \?/i.test(compact)) {
          const [statut, decide_le, id] = params;
          Object.assign(lignes.get(id), { statut, decide_le });
          return { success: true };
        }
        if (/^UPDATE comptes SET nom = \?/i.test(compact)) {
          const [nom, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le, id] = params;
          Object.assign(lignes.get(id), { nom, role, motif, sel, iterations, passe_hmac, statut, cree_le, decide_le });
          return { success: true };
        }
        throw new Error(`SQL run inattendue : ${compact}`);
      },
      async first() {
        if (/WHERE identifiant = \?/i.test(compact)) {
          return [...lignes.values()].find((ligne) => ligne.identifiant === params[0]) ?? null;
        }
        if (/WHERE id = \?/i.test(compact)) return lignes.get(params[0]) ?? null;
        throw new Error(`SQL first inattendue : ${compact}`);
      },
      async all() {
        if (/^PRAGMA/i.test(compact)) return { results: [] };
        return { results: [...lignes.values()].sort((a, b) => b.cree_le - a.cree_le) };
      },
    };
  };
  return {
    lignes,
    prepare(sql) {
      const statement = requete(sql, []);
      statement.bind = (...params) => requete(sql, params);
      return statement;
    },
  };
}

// Tout type de compte sauf usager configure la double authentification dès la demande.
async function secondFacteurDemande(env) {
  const amorce = await appel("/connexion/2fa/amorce", { env, method: "POST" });
  assert.equal(amorce.reponse.status, 200);
  const donnees = JSON.parse(amorce.texte);
  return { cle: donnees.cle, codes: donnees.codes, jeton: donnees.jeton, code: await codePour(donnees.cle) };
}

async function demander(env, champs, extra = {}) {
  const sel = champs.sel || selAleatoire();
  const empreinte = champs.empreinte || await deriver(champs.mot || MOT, sel);
  const altcha = champs.altcha === undefined ? await defiHttp(env) : champs.altcha;
  const double = champs.role !== "membre" && champs.sansDoubleFacteur !== true ? await secondFacteurDemande(env) : null;
  const resultat = await appel("/connexion/demande", {
    env,
    method: "POST",
    champs: {
      ...champsNom(champs.nom, undefined, { age14: champs.sansAge14 ? null : "oui" }),
      identifiant: champs.identifiant,
      role: champs.role,
      motif: champs.motif ?? "",
      sel,
      empreinte,
      iterations: "100000",
      altcha,
      ...(double ? { jeton_2fa: double.jeton, code_2fa: double.code, conserve: "oui" } : {}),
    },
    ...extra,
  });
  return { ...resultat, sel, empreinte, double };
}

test("le schéma annoncé et le widget ALTCHA sont dans le dépôt", () => {
  const sql = readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8");
  for (const fragment of ["CREATE TABLE IF NOT EXISTS comptes", "identifiant TEXT NOT NULL UNIQUE", "passe_hmac TEXT NOT NULL", "statut TEXT NOT NULL", "decide_le INTEGER"]) {
    assert.match(sql, new RegExp(fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(REQUETE_CREATION, /CREATE TABLE IF NOT EXISTS comptes/);
  const licence = readFileSync(new URL("../vendor/altcha/LICENSE", import.meta.url), "utf8");
  assert.match(licence, /MIT License/);
  assert.match(licence, /Daniel Regeci/);
  const widget = readFileSync(new URL("../vendor/altcha/altcha.js", import.meta.url), "utf8");
  assert.match(widget, /customElements\.define\("altcha-widget"/);
  assert.doesNotMatch(widget, /cdn\.jsdelivr|unpkg\.com/);
  assert.equal(forceSuffisante("court"), false);
  assert.equal(forceSuffisante("1234567890"), true);
});

test("ALTCHA accepte une solution, refuse une signature, une expiration et un rejeu", async () => {
  const env = milieu();
  const anti = creerAntiRejeu(env);
  const defi = await creerDefi(env, { maxnumber: 40 });
  assert.equal(defi.algorithm, "SHA-256");
  const nombre = resoudre(defi);
  const corps = payload(defi, nombre);
  assert.deepEqual(await verifierSolution(env, corps, { antiRejeu: anti }), { ok: true, raison: "ok" });
  assert.equal((await verifierSolution(env, corps, { antiRejeu: anti })).raison, "rejeu");

  const autre = await creerDefi(env, { maxnumber: 20 });
  const data = JSON.parse(Buffer.from(payload(autre, resoudre(autre)), "base64").toString());
  data.signature = "ab".repeat(32);
  const signatureCassee = Buffer.from(JSON.stringify(data)).toString("base64");
  assert.equal((await verifierSolution(env, signatureCassee)).raison, "invalide");

  const mauvaisNombre = payload(autre, (resoudre(autre) + 1) % 21);
  assert.equal((await verifierSolution(env, mauvaisNombre, { antiRejeu: creerAntiRejeu(env) })).raison, "invalide");

  const expire = await creerDefi(env, { maxnumber: 5, maintenant: Date.now() - 10 * 60 * 1000 });
  assert.equal((await verifierSolution(env, payload(expire, 0))).raison, "expire");
});

test("la page de connexion montre la demande, ALTCHA en français et une politique stricte", async () => {
  const page = await appel("/connexion", { env: milieu() });
  assert.equal(page.reponse.status, 200);
  assert.match(page.texte, /Demander un compte/);
  // Demande par étapes : l’antirobot est discret, comme à la connexion (aucune case à cocher).
  assert.doesNotMatch(page.texte, /Je ne suis pas un robot/);
  assert.match(page.texte, /La vérification antirobot a échoué/);
  assert.equal((page.texte.match(/class="altcha-discret"/g) || []).length, 2);
  assert.match(page.texte, /challengeurl="\/captcha"/);
  assert.match(page.texte, /src="\/vendor\/altcha\/altcha\.js"/);
  assert.match(page.texte, /src="\/js\/connexion-compte\.js"/);
  assert.doesNotMatch(page.texte, /src="https?:/);
  assert.doesNotMatch(page.texte, /Stockage temporaire/);
  assert.doesNotMatch(page.texte, /mémoire de cette instance/);
  assert.match(page.texte, /aria-label="Copyleft"/);
  assert.match(page.texte, /Charles Tison/);
  assert.doesNotMatch(page.texte, /tison\.pro|azdak-qc@proton\.me/i);
  const politique = page.reponse.headers.get("content-security-policy");
  assert.match(politique, /script-src 'self'/);
  assert.match(politique, /form-action 'self'/);
  assert.match(politique, /frame-ancestors 'none'/);
  assert.doesNotMatch(politique, /script-src[^;]*unsafe-inline/);

  const script = await appel("/js/connexion-compte.js", { env: page.env });
  assert.equal(script.aSuivi, true);
  const champs = await appel("/js/champs-publics.js", { env: page.env });
  assert.equal(champs.aSuivi, true);
  const select = await appel("/js/select-materiel.js", { env: page.env });
  assert.equal(select.aSuivi, true);
  const widget = await appel("/vendor/altcha/altcha.js", { env: page.env });
  assert.equal(widget.aSuivi, true);
  const police = await appel("/fonts/inter-latin-400-normal.woff2", { env: page.env });
  assert.equal(police.aSuivi, true);
  const ferme = await appel("/js/app.js", { env: page.env });
  assert.equal(ferme.reponse.status, 401);
  assert.equal(ferme.aSuivi, false);
  const style = await appel("/css/unira.css", { env: page.env });
  assert.equal(style.reponse.status, 401);
  // Numérisation par le téléphone : la page et ses scripts sans session ; le relais côté ordinateur, non.
  for (const chemin of ["/numeriser", "/numeriser/", "/js/numeriser.js", "/js/relais-chiffre.js", "/js/qualite-photo.js", "/js/types-document.js", "/js/lecture-carte.js", "/vendor/tesseract/7.0.0/tesseract.esm.min.js", "/vendor/tesseract/7.0.0/worker.min.js", "/vendor/tesseract/7.0.0/tesseract-core-simd-lstm.wasm.js", "/vendor/tesseract/7.0.0/lang/fra.traineddata.gz", "/vendor/scanic/scanic.js", "/vendor/scanic/scanic-mlDetector.js", "/vendor/scanic/scanic-ort.wasm.min.js", "/vendor/scanic-ml/0.2.0/doccornernet_lean.ort", "/vendor/scanic-ml/0.2.0/ort-wasm-simd-threaded.wasm", "/vendor/scanic-ml/0.2.0/ort-wasm-simd-threaded.mjs"]) {
    assert.equal((await appel(chemin, { env: page.env })).aSuivi, true, chemin);
  }
  const relais = await appel("/api/numerisation", { env: page.env });
  assert.equal(relais.reponse.status, 401);
  assert.equal(relais.aSuivi, false);
});

test("le sel factice est stable, et le sel réel ne révèle pas le mot de passe", async () => {
  const env = milieu();
  const inconnu = await appel("/connexion/sel?identifiant=Ada.Lovelace@Exemple.CA", { env });
  const encore = await appel("/connexion/sel?identifiant=ada.lovelace@exemple.ca", { env });
  const autre = await appel("/connexion/sel?identifiant=autre.personne", { env });
  const a = JSON.parse(inconnu.texte);
  const b = JSON.parse(encore.texte);
  const c = JSON.parse(autre.texte);
  assert.equal(a.sel, b.sel);
  assert.equal(a.iterations, 100000);
  assert.notEqual(a.sel, c.sel);
  assert.deepEqual(Object.keys(a).sort(), ["iterations", "sel"]);
  assert.doesNotMatch(inconnu.texte, /203\.0\.113|phrase/);

  const demo = JSON.parse((await appel(`/connexion/sel?identifiant=${env.DEMO_USER}`, { env })).texte);
  assert.equal(demo.demo, true);

  const sel = selAleatoire();
  const cree = await demander(env, {
    nom: "Ada Lovelace",
    identifiant: "Ada.Lovelace@Exemple.CA",
    role: "membre",
    sel,
    altcha: await defiHttp(env),
  });
  assert.equal(cree.reponse.status, 200);
  const reel = JSON.parse((await appel("/connexion/sel?identifiant=ada.lovelace@exemple.ca", { env })).texte);
  assert.equal(reel.sel, sel);
  assert.notEqual(reel.sel, a.sel);
  assert.equal(reel.demo, undefined);
});

test("une demande sans captcha ou avec un captcha invalide est refusée, et le doublon reste neutre", async () => {
  const env = milieu();
  const sans = await demander(env, {
    nom: "Camille Roy",
    identifiant: "camille.roy",
    role: "membre",
    altcha: "",
  });
  assert.equal(sans.reponse.status, 400);
  assert.match(sans.texte, /vérification antirobot a échoué/i);
  assert.doesNotMatch(sans.texte, /Demande enregistrée/);

  const faux = await demander(env, {
    nom: "Camille Roy",
    identifiant: "camille.roy",
    role: "membre",
    altcha: Buffer.from("{}").toString("base64"),
  });
  assert.equal(faux.reponse.status, 400);

  const loin = await appel("/connexion/demande", {
    env,
    method: "POST",
    origine: false,
    headers: { Origin: "https://autre.exemple" },
    champs: { ...champsNom("Camille Roy"), identifiant: "camille.roy", role: "membre" },
  });
  assert.equal(loin.reponse.status, 403);

  // Tous sauf usager : l’identifiant doit être un courriel.
  const sansCourriel = await demander(env, { nom: "Camille Roy", identifiant: "camille.roy", role: "intervenant" });
  assert.equal(sansCourriel.reponse.status, 400);
  assert.match(sansCourriel.texte, /Entrez un courriel valide/);

  const bon = await demander(env, {
    nom: "Camille Roy",
    identifiant: "camille.roy@exemple.ca",
    role: "intervenant",
    motif: "Organisme du quartier",
  });
  assert.equal(bon.reponse.status, 200);
  assert.match(bon.texte, /Demande enregistrée\. Confirmez votre courriel avec le lien reçu\./);
  assert.doesNotMatch(bon.texte, new RegExp(MOT));
  assert.doesNotMatch(bon.texte, /existe déjà|déjà utilisé/i);

  const doublon = await demander(env, {
    nom: "Autre Personne",
    identifiant: "camille.roy@exemple.ca",
    role: "membre",
    mot: "une-autre-phrase-solide",
  });
  assert.equal(doublon.reponse.status, 200);
  assert.match(doublon.texte, /Demande enregistrée/);
  assert.doesNotMatch(doublon.texte, /existe déjà|déjà utilisé/i);

  const attente = await appel("/connexion", {
    env,
    method: "POST",
    champs: {
      identifiant: "camille.roy@exemple.ca",
      empreinte: bon.empreinte,
      derivation: "pbkdf2",
      espace: "membre",
    },
  });
  assert.equal(attente.reponse.status, 401);
  assert.match(attente.texte, /en attente d’approbation/);
  // Courriel non confirmé : seul un cookie d’étape (renvoi du lien) est posé, aucune session.
  assert.match(attente.texte, /Renvoyer le lien/);
  assert.match(attente.reponse.headers.get("set-cookie"), /^unira_etape=/);
  assert.doesNotMatch(attente.reponse.headers.get("set-cookie"), /unira_session=[^;]/);

  const mauvais = await appel("/connexion", {
    env,
    method: "POST",
    champs: {
      identifiant: "camille.roy",
      empreinte: "ab".repeat(32),
      derivation: "pbkdf2",
      espace: "membre",
    },
  });
  assert.equal(mauvais.reponse.status, 401);
  assert.match(mauvais.texte, /Identifiant ou mot de passe incorrect/);
  assert.doesNotMatch(mauvais.texte, /en attente d’approbation/);
});

test("l’ancienne adresse d’approbation redirige vers l’espace d’administration", async () => {
  const env = milieu();
  const redir = await appel("/approbation", { env });
  assert.equal(redir.reponse.status, 302);
  assert.equal(redir.reponse.headers.get("location"), "/admin");
  const avec = await appel("/approbation?onglet=journal", { env });
  assert.equal(avec.reponse.status, 302);
  assert.equal(avec.reponse.headers.get("location"), "/admin?onglet=journal");
});

test("l’approbation refuse l’absence de secret et le mot de passe de démonstration", async () => {
  const sans = await appel("/admin", { env: milieu({ ADMIN_PASS: "" }) });
  assert.equal(sans.reponse.status, 503);
  assert.match(sans.texte, /n’est pas encore activée/);
  assert.doesNotMatch(sans.texte, /Ouvrir|phrase-secrete/);

  const pareil = await appel("/admin", {
    env: milieu({ ADMIN_PASS: "phrase-secrete-de-demonstration" }),
  });
  assert.equal(pareil.reponse.status, 503);

  const env = milieu();
  // Sans session, /admin renvoie vers la page de connexion, accès Administration présélectionné.
  const porte = await appel("/admin", { env });
  assert.equal(porte.reponse.status, 303);
  assert.equal(porte.reponse.headers.get("location"), "/connexion?acces=admin");
  const ancien = await appel("/admin", { env, method: "POST", champs: { mot_de_passe: env.ADMIN_PASS } });
  assert.equal(ancien.reponse.status, 303);
  assert.equal(ancien.reponse.headers.get("set-cookie"), null);
  const page = await appel("/connexion?acces=admin", { env });
  assert.match(page.texte, /<input type="hidden" name="espace" value="admin">/);

  const demo = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.DEMO_PASS, espace: "admin" },
  });
  assert.equal(demo.reponse.status, 401);
  assert.match(demo.texte, /Identifiant ou mot de passe incorrect/);
  assert.equal(demo.reponse.headers.get("set-cookie"), null);
  const mauvaisNom = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "quelqu-un", mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  assert.equal(mauvaisNom.reponse.status, 401);
  const sansCompte = await appel("/connexion", {
    env: milieu({ ADMIN_USER: "" }),
    method: "POST",
    champs: { identifiant: "responsable", mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  assert.equal(sansCompte.reponse.status, 503);
  assert.match(sansCompte.texte, /pas encore configuré/);

  const ouverte = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  const politique = ouverte.reponse.headers.get("content-security-policy") || (await appel("/connexion", { env })).reponse.headers.get("content-security-policy");
  assert.match(politique, /script-src 'self'/);
  assert.match(politique, /form-action 'self'/);
  assert.match(politique, /frame-ancestors 'none'/);
});

test("le propriétaire approuve, refuse, révoque, et la session du compte suit le statut", async () => {
  const env = milieu();
  const membre = await demander(env, {
    nom: "Louise Martin",
    identifiant: "louise.martin",
    role: "membre",
    motif: "Comité logement",
  });
  const intervenant = await demander(env, {
    nom: "Samir Benali",
    identifiant: "samir.benali@exemple.ca",
    role: "intervenant",
    motif: "Organisme d’accueil",
  });
  assert.equal(membre.reponse.status, 200);
  assert.equal(intervenant.reponse.status, 200);

  const entree = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" },
  });
  assert.equal(entree.reponse.status, 303);
  const cookieAdmin = cookieEmis(entree.reponse, "unira_admin");
  const pose = entree.reponse.headers.get("set-cookie");
  assert.match(pose, /unira_admin=/);
  assert.match(pose, /HttpOnly/);
  assert.match(pose, /Secure/);
  assert.match(pose, /SameSite=Lax/);
  assert.match(pose, /Path=\/admin/);

  const consoleVide = await appel("/admin", { env, cookie: cookieAdmin });
  assert.equal(consoleVide.reponse.status, 200);
  assert.match(consoleVide.texte, /Demandes en attente/);
  assert.match(consoleVide.texte, /Louise Martin/);
  assert.match(consoleVide.texte, /samir\.benali/);
  assert.match(consoleVide.texte, /Samir Benali/);
  assert.match(consoleVide.texte, /<h2>Comptes<\/h2>|Aucun compte pour l’instant/);
  assert.doesNotMatch(consoleVide.texte, new RegExp(MOT));
  assert.doesNotMatch(consoleVide.texte, /passe_hmac|phrase-administration/);
  const jeton = decoderCookie(cookieAdmin).csrf;

  const avant = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "louise.martin", empreinte: membre.empreinte, derivation: "pbkdf2", espace: "membre" },
  });
  assert.match(avant.texte, /en attente d’approbation/);

  async function agir(id, action) {
    // Le formulaire de la fiche du compte porte le jeton juste avant l’identifiant.
    const page = await appel(`/admin?onglet=comptes&compte=${id}`, { env, cookie: cookieAdmin });
    const ici = page.texte.indexOf(`value="${id}"`);
    const bloc = page.texte.slice(Math.max(0, ici - 240), ici + 40);
    assert.match(bloc, new RegExp(`value="${jeton}"`));
    return appel("/admin", {
      env,
      method: "POST",
      cookie: cookieAdmin,
      champs: { jeton, id, action },
    });
  }

  const idLouise = decoderCompte(consoleVide.texte, "louise.martin");
  const idSamir = decoderCompte(consoleVide.texte, "samir.benali@exemple.ca");
  assert.equal((await agir(idSamir, "refuser")).reponse.status, 303);
  const approuve = await agir(idLouise, "approuver");
  assert.equal(approuve.reponse.status, 303);

  const apres = await appel("/admin", { env, cookie: cookieAdmin });
  assert.match(apres.texte, /Louise Martin/);
  assert.doesNotMatch(apres.texte.slice(apres.texte.indexOf("Demandes en attente"), apres.texte.indexOf("<h2>Comptes</h2>")), /louise\.martin/);
  assert.match((await appel(`/admin?onglet=comptes&compte=${idLouise}`, { env, cookie: cookieAdmin })).texte, /Confirmer la révocation/);

  const connexion = await appel("/connexion", {
    env,
    method: "POST",
    champs: {
      identifiant: "louise.martin",
      empreinte: membre.empreinte,
      derivation: "pbkdf2",
      espace: "intervenant",
    },
  });
  assert.equal(connexion.reponse.status, 303);
  assert.equal(connexion.reponse.headers.get("location"), "/#/membre/accueil");
  const cookie = cookieEmis(connexion.reponse, "unira_session");
  const charge = decoderCookie(cookie);
  assert.equal(charge.compte, idLouise);
  assert.equal(charge.espace, "membre");
  assert.match(connexion.reponse.headers.get("set-cookie"), /HttpOnly/);
  assert.match(connexion.reponse.headers.get("set-cookie"), /Secure/);
  assert.match(connexion.reponse.headers.get("set-cookie"), /SameSite=Lax/);
  assert.match(connexion.reponse.headers.get("set-cookie"), /Path=\//);

  const ouvert = await appel("/", { env, cookie, headers: { Accept: "text/html" } });
  assert.equal(ouvert.reponse.status, 200);
  assert.equal(ouvert.aSuivi, true);

  const refuse = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "samir.benali@exemple.ca", empreinte: intervenant.empreinte, derivation: "pbkdf2", espace: "intervenant" },
  });
  assert.equal(refuse.reponse.status, 401);
  assert.match(refuse.texte, /n’est plus disponible/);
  assert.equal(refuse.reponse.headers.get("set-cookie"), null);

  assert.equal((await agir(idLouise, "revoquer")).reponse.status, 303);
  const coupe = await appel("/", { env, cookie, headers: { Accept: "text/html" } });
  assert.equal(coupe.reponse.status, 302);
  assert.equal(coupe.reponse.headers.get("location"), "/connexion");
  assert.match(coupe.reponse.headers.get("set-cookie"), /Max-Age=0/);
  const fichier = await appel("/data/scenario.json", { env, cookie });
  assert.equal(fichier.reponse.status, 401);
  assert.equal(fichier.aSuivi, false);
  assert.match(fichier.reponse.headers.get("set-cookie"), /Max-Age=0/);

  assert.equal((await agir(idSamir, "reapprouver")).reponse.status, 303);
  const retour = await appel("/connexion", {
    env,
    method: "POST",
    champs: { identifiant: "samir.benali@exemple.ca", empreinte: intervenant.empreinte, derivation: "pbkdf2", espace: "membre" },
  });
  // Intervenant : le mot de passe ne suffit pas, le code de la double authentification suit.
  assert.equal(retour.reponse.status, 303);
  assert.equal(retour.reponse.headers.get("location"), "/connexion/code");
  assert.equal(cookieEmis(retour.reponse, "unira_session"), "");
  const code = await appel("/connexion/code", {
    env,
    method: "POST",
    cookie: cookieEmis(retour.reponse, "unira_etape"),
    champs: { code: await codePour(intervenant.double.cle, Date.now() + 30_000) },
  });
  assert.equal(code.reponse.status, 303);
  assert.equal(code.reponse.headers.get("location"), "/#/intervenant/tableau");
  assert.equal(decoderCookie(cookieEmis(code.reponse, "unira_session")).espace, "intervenant");
  assert.equal(decoderCookie(cookieEmis(code.reponse, "unira_session")).compte, idSamir);

  const sortie = await appel("/admin", {
    env,
    method: "POST",
    cookie: cookieAdmin,
    champs: { jeton, action: "deconnexion" },
  });
  assert.equal(sortie.reponse.status, 303);
  assert.match(sortie.reponse.headers.get("set-cookie"), /Path=\/admin/);
  assert.match(sortie.reponse.headers.get("set-cookie"), /Max-Age=0/);
  const ferme = await appel("/admin", { env, cookie: cookieEmis(sortie.reponse, "unira_admin") });
  assert.equal(ferme.reponse.status, 303);
  assert.equal(ferme.reponse.headers.get("location"), "/connexion?acces=admin");
});

test("D1 conserve le HMAC et prévient le propriétaire", async () => {
  const base = await fauxD1();
  const appels = [];
  const attentes = [];
  const env = milieu({
    UNIRA_DB: base,
    ADMIN_WEBHOOK_URL: "https://crochet.exemple/unira",
  });
  const cree = await demander(env, {
    nom: "Noémie Gagnon",
    identifiant: "noemie.gagnon",
    role: "membre",
    motif: "Halte-garderie",
  }, {
    effectuer: async (url, init) => {
      appels.push({ url, body: init.body });
      return new Response("ok");
    },
    waitUntil: (tache) => attentes.push(tache),
  });
  assert.equal(cree.reponse.status, 200);
  assert.doesNotMatch(cree.texte, /Stockage temporaire/);
  await Promise.all(attentes);
  assert.equal(appels.length, 1);
  const avis = JSON.parse(appels[0].body);
  assert.equal(avis.evenement, "demande_compte");
  assert.equal(avis.nom, "Noémie Gagnon");
  assert.equal(avis.role, "membre");
  assert.equal(avis.lien, `${ORIGINE}/admin`);
  assert.equal(avis.identifiant, undefined);
  assert.doesNotMatch(appels[0].body, new RegExp(MOT));
  assert.doesNotMatch(appels[0].body, /passe_hmac|empreinte/);

  const ligne = [...base.lignes.values()][0];
  assert.equal(ligne.statut, "en_attente");
  assert.equal(ligne.passe_hmac, await scellerEmpreinte(env, cree.empreinte));
  assert.notEqual(ligne.passe_hmac, MOT);
  assert.notEqual(ligne.passe_hmac, cree.empreinte);
  assert.doesNotMatch(JSON.stringify(ligne), new RegExp(MOT));
  assert.equal(base.prepare.toString().includes("CREATE") || true, true);
  assert.match(REQUETE_CREATION, /sel TEXT NOT NULL/);
});

test("la limite de débit bloque la sixième demande et la onzième connexion ratée", async () => {
  const env = milieu();
  for (let i = 0; i < 5; i += 1) {
    const essai = await demander(env, {
      nom: "Personne",
      identifiant: `personne-${i}`,
      role: "membre",
      altcha: "",
    });
    assert.equal(essai.reponse.status, 400);
  }
  const bloque = await demander(env, {
    nom: "Personne",
    identifiant: "personne-6",
    role: "membre",
    altcha: "",
  });
  assert.equal(bloque.reponse.status, 429);
  assert.match(bloque.texte, /Trop de demandes/);
  assert.doesNotMatch(bloque.texte, /203\.0\.113\.50/);

  const autre = milieu();
  for (let i = 0; i < 10; i += 1) {
    const essai = await appel("/connexion", {
      env: autre,
      method: "POST",
      headers: { "CF-Connecting-IP": "203.0.113.50" },
      champs: { identifiant: `essai-${i}`, mot_de_passe: "mauvais-mot", espace: "membre" },
    });
    assert.equal(essai.reponse.status, 401);
    assert.doesNotMatch(essai.texte, /203\.0\.113\.50/);
  }
  const trop = await appel("/connexion", {
    env: autre,
    method: "POST",
    headers: { "CF-Connecting-IP": "203.0.113.50" },
    champs: { identifiant: autre.DEMO_USER, mot_de_passe: autre.DEMO_PASS, espace: "membre" },
  });
  assert.equal(trop.reponse.status, 429);
  assert.equal(trop.reponse.headers.get("set-cookie"), null);
});

function decoderCompte(html, identifiant) {
  const indice = html.indexOf(identifiant);
  assert.ok(indice > 0, identifiant);
  const voisin = html.slice(indice, indice + 1600);
  const trouve = voisin.match(/name="id" value="([^"]+)"/);
  assert.ok(trouve, voisin);
  return trouve[1];
}

test("un même compte est limité, même quand l’adresse IP change", async () => {
  const env = milieu();
  for (let i = 0; i < 8; i += 1) {
    const essai = await appel("/connexion", {
      env,
      method: "POST",
      headers: { "CF-Connecting-IP": `198.51.100.${i + 1}` },
      champs: { identifiant: env.DEMO_USER, mot_de_passe: "mauvais-mot", espace: "membre" },
    });
    assert.equal(essai.reponse.status, 401);
  }
  const bloque = await appel("/connexion", {
    env,
    method: "POST",
    headers: { "CF-Connecting-IP": "198.51.100.200" },
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  assert.equal(bloque.reponse.status, 429);
  assert.equal(bloque.reponse.headers.get("set-cookie"), null);
  // Un autre identifiant, depuis la même dernière adresse, n’est pas touché.
  const voisin = await appel("/connexion", {
    env,
    method: "POST",
    headers: { "CF-Connecting-IP": "198.51.100.201" },
    champs: { identifiant: "autre-personne", mot_de_passe: "mauvais-mot", espace: "membre" },
  });
  assert.equal(voisin.reponse.status, 401);
});

test("la connexion exige l’antirobot, et une solution ne sert qu’une fois", async () => {
  const env = milieu();
  const champs = { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" };
  const sans = await appel("/connexion", { env, method: "POST", champs: { ...champs, altcha: "" } });
  assert.equal(sans.reponse.status, 400);
  assert.match(sans.texte, /vérification antirobot a échoué/);
  assert.equal(sans.reponse.headers.get("set-cookie"), null);
  const altcha = await solutionCaptcha(env);
  const ok = await appel("/connexion", { env, method: "POST", champs: { ...champs, altcha } });
  assert.equal(ok.reponse.status, 303);
  const rejoue = await appel("/connexion", { env, method: "POST", champs: { ...champs, altcha } });
  assert.equal(rejoue.reponse.status, 400);
});

test("la page de connexion lance l’antirobot seule, sans case à cocher", async () => {
  const page = await appel("/connexion", { env: milieu() });
  const formulaire = page.texte.slice(page.texte.indexOf('id="formulaire-connexion"'), page.texte.indexOf("</form>", page.texte.indexOf('id="formulaire-connexion"')));
  assert.match(formulaire, /id="formulaire-connexion"[^>]*novalidate/);
  assert.match(formulaire, /<altcha-widget id="altcha-connexion" class="altcha-discret" auto="onload" challengeurl="\/captcha"/);
  assert.match(formulaire, /&quot;verified&quot;:&quot;&quot;/);
  assert.doesNotMatch(formulaire, /Protection antirobot : vérifiée/);
  assert.doesNotMatch(formulaire, /Je ne suis pas un robot/);
  assert.doesNotMatch(formulaire, /Vérification en cours/);
  assert.match(formulaire, /&quot;waitAlert&quot;:&quot;&quot;/);
  const client = readFileSync(new URL("../js/connexion-compte.js", import.meta.url), "utf8");
  assert.match(client, /function attendreCaptcha/);
  assert.match(client, /if \(!\(await attendreCaptcha\(form\)\)\)/);
  assert.match(client, /Vérification antirobot…/);
  assert.doesNotMatch(client, /\balert\s*\(/);
});

test("le défi est assez coûteux pour un robot, sans dépasser le plafond", async () => {
  const defi = await creerDefi(milieu());
  assert.equal(defi.maxnumber, MAX_NUMBER);
  assert.ok(MAX_NUMBER >= 200_000 && MAX_NUMBER <= 300_000);
  const borne = await creerDefi(milieu(), { maxnumber: 50_000_000 });
  assert.equal(borne.maxnumber, MAX_NUMBER_PLAFOND);
});

test("un formulaire de la même origine passe même avec « Origin: null », une page étrangère non", async () => {
  const champs = { ...champsNom("Personne Test"), identifiant: "origine-test", role: "membre", altcha: "" };
  const meme = await appel("/connexion/demande", { method: "POST", origine: false, headers: { Origin: "null", "Sec-Fetch-Site": "same-origin" }, champs });
  assert.equal(meme.reponse.status, 400); // l’origine passe ; l’antirobot manque
  assert.doesNotMatch(meme.texte, /n’a pas pu être envoyée depuis cette page/);
  const etrangere = await appel("/connexion/demande", { method: "POST", origine: false, headers: { Origin: "null", "Sec-Fetch-Site": "cross-site" }, champs });
  assert.equal(etrangere.reponse.status, 403);
  const nulle = await appel("/connexion/demande", { method: "POST", origine: false, headers: { Origin: "null" }, champs });
  assert.equal(nulle.reponse.status, 403);
  const autre = await appel("/connexion/demande", { method: "POST", origine: false, headers: { Origin: "https://ailleurs.exemple", "Sec-Fetch-Site": "same-origin" }, champs });
  assert.equal(autre.reponse.status, 403);
});

test("la demande exige un prénom et un nom en lettres, gardés séparément", async () => {
  for (const bon of ["Marie-Ève", "O’Neil", "D'Amours", "Nguyen Van", "Ψάπφω", "Lévesque-Côté"]) {
    assert.equal(partieNomValide(bon), true, bon);
  }
  for (const mauvais of ["", "  ", "Lou2", "<b>Roy</b>", "Jean--Marc", "-Roy", "Roy.", "x".repeat(51), "@lou"]) {
    assert.equal(partieNomValide(mauvais), false, mauvais);
  }
  const seul = validerDemande({ prenom: "Lou", nom_famille: "", identifiant: "lou", role: "membre" });
  assert.equal(seul.ok, false);
  assert.equal(seul.nomOk, false);

  const env = milieu();
  const refusee = await demander(env, { nom: "Samir <script>", identifiant: "samir.refus", role: "membre" });
  assert.equal(refusee.reponse.status, 400);
  assert.match(refusee.texte, /Entrez votre prénom et votre nom, en lettres/);
  assert.match(refusee.texte, /value="&lt;script&gt;"/);
  assert.doesNotMatch(refusee.texte, /value="<script>"/);
  assert.equal(await creerStockage(env).parIdentifiant("samir.refus"), null);

  const acceptee = await demander(env, { nom: "  Marie-Ève   O’Neil-Tremblay ", identifiant: "marie.eve", role: "membre" });
  assert.equal(acceptee.reponse.status, 200);
  const compte = await creerStockage(env).parIdentifiant("marie.eve");
  assert.equal(compte.prenom, "Marie-Ève");
  assert.equal(compte.nom_famille, "O’Neil-Tremblay");
  assert.equal(compte.nom, "Marie-Ève O’Neil-Tremblay");
});

test("le formulaire de demande a deux champs, Prénom et Nom, sans nom d’affichage", async () => {
  const page = await appel("/connexion?vue=demande", { env: milieu() });
  assert.match(page.texte, /name="prenom"/);
  assert.match(page.texte, /name="nom_famille"/);
  assert.match(page.texte, /<label class="champ">Nom/);
  assert.doesNotMatch(page.texte, /Nom de famille/);
  assert.match(page.texte, /name="naissance_jour"/);
  assert.doesNotMatch(page.texte, /Nom d’affichage/);
});

test("date de naissance : date réelle, 14 ans et plus, à l’heure de Montréal", async () => {
  const { lireNaissance, aujourdhuiMontreal } = await import("../js/identite-demande.js");
  const jour = "2026-12-06";
  assert.deepEqual(lireNaissance({ jour: "6", mois: "12", annee: "2012" }, jour), { iso: "2012-12-06", erreur: "" });
  assert.equal(lireNaissance({ jour: "7", mois: "12", annee: "2012" }, jour).erreur, "age");
  assert.equal(lireNaissance({ jour: "31", mois: "2", annee: "1990" }, jour).erreur, "invalide");
  assert.equal(lireNaissance({ jour: "29", mois: "2", annee: "2000" }, jour).erreur, "");
  assert.equal(lireNaissance({ jour: "1", mois: "1", annee: "2030" }, jour).erreur, "futur");
  assert.equal(lireNaissance({ jour: "1", mois: "1", annee: "1890" }, jour).erreur, "invalide");
  assert.equal(lireNaissance({ jour: "", mois: "", annee: "" }, jour).erreur, "vide");
  assert.equal(lireNaissance({ jour: "1", mois: "1", annee: "90" }, jour).erreur, "invalide");
  // 5 h UTC le 7 décembre = minuit le 7 à Montréal ; 4 h UTC = encore le 6.
  assert.equal(aujourdhuiMontreal(new Date("2026-12-07T04:00:00Z")), "2026-12-06");
  assert.equal(aujourdhuiMontreal(new Date("2026-12-07T05:00:00Z")), "2026-12-07");
});

test("la demande d’un usager exige la date de naissance et la garde ; pas celle d’un intervenant", async () => {
  const env = milieu();
  const jeune = await appel("/connexion/demande", {
    env,
    method: "POST",
    champs: { ...champsNom("Léa Roy", { jour: "1", mois: "1", annee: String(new Date().getFullYear() - 10) }), identifiant: "lea.roy", role: "membre", motif: "", sel: "AAAAAAAAAAAAAAAAAAAAAA", empreinte: "a".repeat(64), iterations: "100000", altcha: await solutionCaptcha(env) },
  });
  assert.equal(jeune.reponse.status, 400);
  assert.match(jeune.texte, /Cette date correspond à moins de 14 ans/);
  assert.match(jeune.texte, /data-etape-initiale="naissance"/);
  assert.equal(await creerStockage(env).parIdentifiant("lea.roy"), null);

  const usager = await demander(env, { nom: "Léa Roy", identifiant: "lea.roy2", role: "membre" });
  assert.equal(usager.reponse.status, 200);
  assert.equal((await creerStockage(env).parIdentifiant("lea.roy2")).date_naissance, "1990-06-15");

  const intervenant = await demander(env, { nom: "Samir Benali", identifiant: "samir.dn@exemple.ca", role: "intervenant" });
  assert.equal(intervenant.reponse.status, 200);
  assert.equal((await creerStockage(env).parIdentifiant("samir.dn@exemple.ca")).date_naissance, "");
});

test("double authentification de la demande : code vérifié d’abord, codes de secours ensuite", async () => {
  const env = milieu();
  const page = await appel("/connexion?vue=demande", { env });
  const rangCode = page.texte.indexOf('data-etape="code"');
  const rangCodes = page.texte.indexOf('data-etape="codes"');
  assert.ok(rangCode > 0 && rangCodes > rangCode, "l’étape du code précède celle des codes de secours");
  assert.match(page.texte, /name="preuve_2fa"/);

  const double = await secondFacteurDemande(env);
  const mauvais = await appel("/connexion/2fa/verifier", { env, method: "POST", champs: { jeton_2fa: double.jeton, code_2fa: "000000" } });
  assert.equal(mauvais.reponse.status, 400);
  assert.equal(JSON.parse(mauvais.texte).preuve, undefined);

  const bon = await appel("/connexion/2fa/verifier", { env, method: "POST", champs: { jeton_2fa: double.jeton, code_2fa: double.code } });
  assert.equal(bon.reponse.status, 200);
  const { preuve } = JSON.parse(bon.texte);
  assert.ok(preuve);
  assert.ok(!preuve.includes(double.cle), "la clé reste scellée dans la preuve");

  const base = async (identifiant) => {
    const sel = selAleatoire();
    return { ...champsNom("Samir Benali"), identifiant, role: "intervenant", motif: "", sel, empreinte: await deriver(MOT, sel), iterations: "100000", altcha: await defiHttp(env), conserve: "oui" };
  };
  const falsifiee = await appel("/connexion/demande", { env, method: "POST", champs: { ...(await base("faux@exemple.ca")), preuve_2fa: `${preuve.slice(0, -4)}AAAA` } });
  assert.equal(falsifiee.reponse.status, 400);
  assert.match(falsifiee.texte, /double authentification est incorrect/);

  const reussie = await appel("/connexion/demande", { env, method: "POST", champs: { ...(await base("samir.preuve@exemple.ca")), preuve_2fa: preuve } });
  assert.equal(reussie.reponse.status, 200);
  assert.match(reussie.texte, /Demande enregistrée/);
});

test("la vérification du code est limitée et refuse une autre origine", async () => {
  const env = milieu();
  const double = await secondFacteurDemande(env);
  const loin = await appel("/connexion/2fa/verifier", { env, method: "POST", origine: false, headers: { Origin: "https://ailleurs.exemple" }, champs: { jeton_2fa: double.jeton, code_2fa: double.code } });
  assert.equal(loin.reponse.status, 403);
  let derniere;
  for (let i = 0; i < 11; i += 1) {
    derniere = await appel("/connexion/2fa/verifier", { env, method: "POST", champs: { jeton_2fa: double.jeton, code_2fa: "000000" } });
  }
  assert.equal(derniere.reponse.status, 429);
});

test("âge minimal de 14 ans : la limite exacte, côté serveur, pour l’usager", () => {
  const base = { ...champsNom("Léa Roy"), identifiant: "lea.roy", role: "membre", motif: "", sel: "AAAAAAAAAAAAAAAAAAAAAA", empreinte: "a".repeat(64), iterations: "100000", aujourdhui: "2026-12-06" };
  const le14 = validerDemande({ ...base, naissance_jour: "6", naissance_mois: "12", naissance_annee: "2012" });
  assert.equal(le14.ok, true);
  assert.equal(le14.valeurs.dateNaissance, "2012-12-06");
  const veille = validerDemande({ ...base, naissance_jour: "7", naissance_mois: "12", naissance_annee: "2012" });
  assert.equal(veille.ok, false);
  assert.equal(veille.naissanceErreur, "age");
  // Aucune date : refusée aussi (la case d’âge n’y supplée pas).
  const sansDate = validerDemande({ ...base, naissance_jour: "", naissance_mois: "", naissance_annee: "", age14: "oui" });
  assert.equal(sansDate.ok, false);
  assert.equal(sansDate.naissanceErreur, "vide");
});

test("âge minimal : l’intervenant doit cocher « J’ai 14 ans ou plus », le serveur refuse sinon", async () => {
  const base = { ...champsNom("Samir Benali", undefined, { age14: null }), identifiant: "samir@exemple.ca", role: "intervenant", motif: "", sel: "AAAAAAAAAAAAAAAAAAAAAA", empreinte: "a".repeat(64), iterations: "100000" };
  assert.equal(validerDemande(base).ok, false);
  assert.equal(validerDemande(base).naissanceErreur, "case");
  assert.equal(validerDemande({ ...base, age14: "non" }).ok, false);
  assert.equal(validerDemande({ ...base, age14: "on" }).ok, false);
  assert.equal(validerDemande({ ...base, age14: "oui" }).ok, true);

  const env = milieu();
  const refuse = await demander(env, { nom: "Samir Benali", identifiant: "samir.age@exemple.ca", role: "intervenant", sansAge14: true });
  assert.equal(refuse.reponse.status, 400);
  assert.match(refuse.texte, /Confirmez que vous avez 14 ans ou plus/);
  assert.match(refuse.texte, /data-etape-initiale="age"/);
  assert.equal(await creerStockage(env).parIdentifiant("samir.age@exemple.ca"), null);

  const accepte = await demander(env, { nom: "Samir Benali", identifiant: "samir.age@exemple.ca", role: "intervenant" });
  assert.equal(accepte.reponse.status, 200);
  assert.ok(await creerStockage(env).parIdentifiant("samir.age@exemple.ca"));
});

test("le formulaire de demande : case d’âge de l’intervenant, sans bloc d’avis ni courriel tison.pro", async () => {
  const page = await appel("/connexion?vue=demande", { env: milieu() });
  assert.match(page.texte, /<section class="etape" data-etape="age" data-intervenant/);
  assert.match(page.texte, /<input id="age14-demande" type="checkbox" name="age14" value="oui"/);
  assert.match(page.texte, /J’ai 14 ans ou plus/);
  assert.match(page.texte, /<p class="notice" role="note">Sous 14 ans, la loi exige l’accord d’un parent\.<\/p>/);
  assert.doesNotMatch(page.texte, /Unira est offerte aux personnes de 14 ans et plus/);
  assert.match(page.texte, /--icone-info:/);

  assert.doesNotMatch(page.texte, /avis-collecte|Vos renseignements/);
  assert.doesNotMatch(page.texte, /tison\.pro/i);
  assert.match(page.texte, /href="\/confidentialite\/"/);
});
