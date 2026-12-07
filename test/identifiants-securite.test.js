/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Identifiants et connexion : forme canonique unique (NFKC, minuscules), jamais de coupure silencieuse,
   homoglyphes et caractères invisibles refusés, connexion contestée d’un autre site refusée,
   NIP compté par appareil, clé de la session d’administration, mot de passe en NFC. */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { identifiantRecevable, normaliserIdentifiant, validerDemande } from "../functions/lib/mots-de-passe.js";
import { creerStockage } from "../functions/lib/stockage.js";
import { deriver, formeCanoniqueMotDePasse } from "../js/derivation.js";
import { normaliserIdentifiantSaisi, validerModificationCompte } from "../js/regles-compte-admin.js";
import { champsNom, solutionCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const MOT = "phrase-de-compte-solide";
const PIRATE = "phrase-du-pirate-tout-aussi-longue";
let ip = 0;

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

const sel16 = () => Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");

async function appel(env, chemin, { method = "GET", champs, headers = {}, cookie = "" } = {}) {
  ip += 1;
  const entetes = new Headers({ Origin: ORIGINE, "CF-Connecting-IP": `10.1.${Math.floor(ip / 250)}.${ip % 250}`, ...headers });
  for (const [nom, valeur] of [...entetes]) if (valeur === "") entetes.delete(nom);
  if (cookie) entetes.set("Cookie", cookie);
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  const reponse = await onRequest({ request, env, next: async () => new Response("demo ouverte", { status: 200 }) });
  return { reponse, texte: await reponse.text(), statut: reponse.status };
}

async function demander(env, identifiant, mot) {
  const sel = sel16();
  return appel(env, "/connexion/demande", {
    method: "POST",
    champs: {
      ...champsNom("Personne Test"), identifiant, role: "membre", motif: "", sel,
      empreinte: await deriver(mot, sel), iterations: "100000", altcha: await solutionCaptcha(env),
    },
  });
}

async function ouvrir(env, identifiant, mot, entetes = {}) {
  const brut = await appel(env, `/connexion/sel?identifiant=${encodeURIComponent(identifiant)}`);
  const sel = JSON.parse(brut.texte).sel;
  return appel(env, "/connexion", {
    method: "POST",
    headers: entetes,
    champs: { identifiant, empreinte: await deriver(mot, sel), derivation: "pbkdf2", espace: "membre", altcha: await solutionCaptcha(env) },
  });
}

async function approuver(env, identifiant) {
  const stockage = creerStockage(env);
  const compte = await stockage.parIdentifiant(identifiant);
  assert.ok(compte, identifiant);
  await stockage.decider(compte.id, "approuve", Date.now());
  return compte;
}

test("forme canonique : NFKC puis minuscules, la même pour toutes les variantes de compatibilité", () => {
  const cas = [
    ["\u212Aevin", "kevin"], // signe Kelvin
    ["ＫＥＶＩＮ", "kevin"], // pleine chasse
    ["ſam", "sam"], // s long
    ["  Kevin  ", "kevin"],
    ["ａ＠ｂ．ｃａ", "a@b.ca"],
    ["ﬁl", "fil"], // ligature
    ["porte-demo", "porte-demo"],
  ];
  for (const [saisi, attendu] of cas) {
    assert.equal(normaliserIdentifiant(saisi), attendu, JSON.stringify(saisi));
    assert.equal(normaliserIdentifiantSaisi(saisi), attendu, `navigateur ${JSON.stringify(saisi)}`);
    assert.equal(identifiantRecevable(normaliserIdentifiant(saisi)), true, JSON.stringify(saisi));
  }
  assert.equal(normaliserIdentifiant("Éloïse"), "éloïse");
  assert.equal(identifiantRecevable(normaliserIdentifiant("Éloïse")), false);
});

test("jamais de coupure silencieuse : 121 caractères et plus sont refusés, pas réduits à 120", () => {
  const cent_vingt = "a".repeat(120);
  assert.equal(identifiantRecevable(normaliserIdentifiant(cent_vingt)), true);
  for (const trop of [`${cent_vingt}b`, `${cent_vingt}${"b".repeat(200)}`, "a".repeat(5000)]) {
    const forme = normaliserIdentifiant(trop);
    assert.notEqual(forme, cent_vingt, "aucune troncature en un identifiant valide");
    assert.equal(identifiantRecevable(forme), false);
  }
  const champs = { prenom: "Marie", nom_famille: "Tremblay", naissance_jour: "15", naissance_mois: "6", naissance_annee: "1990", role: "membre", motif: "", sel: sel16(), empreinte: "a".repeat(64), iterations: "100000", aujourdhui: "2026-12-07" };
  assert.equal(validerDemande({ ...champs, identifiant: cent_vingt }).ok, true);
  assert.equal(validerDemande({ ...champs, identifiant: `${cent_vingt}b` }).ok, false);
  const admin = validerModificationCompte({ prenom: "Marie", nom_famille: "Tremblay", identifiant: `${cent_vingt}b` });
  assert.ok(admin.erreurs.identifiant);
});

test("homoglyphes, caractères invisibles et marques combinantes ne donnent jamais un identifiant recevable", () => {
  const faux = [
    "k\u0435vin", // е cyrillique
    "k\u03b5vin", // epsilon grec
    "kevin\u200b", // espace de largeur nulle (hors trim)
    "ke\u200bvin",
    "ke\u200dvin",
    "ke\u2060vin",
    "ke\ufeffvin",
    "kevin\u202e",
    "kevin\u0301",
    "ke\u00advin", // trait d’union conditionnel
    "ke\tvin",
    "ke vin",
    "kevin\u0000",
    "ke\nvin",
    "kévin",
    "ǩevin",
  ];
  for (const valeur of faux) {
    assert.equal(identifiantRecevable(normaliserIdentifiant(valeur)), false, JSON.stringify(valeur));
  }
  assert.equal(identifiantRecevable("kevin\n"), false);
  // En bordure, un espace (BOM compris) est retiré par le trim : même compte, aucun caractère caché dedans.
  assert.equal(normaliserIdentifiant("\ufeff kevin \u00a0"), "kevin");
});

test("un identifiant qui se confond avec un compte existant ne le remplace pas et n’ouvre rien", async () => {
  const env = milieu();
  assert.equal((await demander(env, "kevin-test", MOT)).statut, 200);
  const original = await approuver(env, "kevin-test");

  // Signe Kelvin et pleine chasse : même forme canonique, donc même compte. Rien n’est écrasé.
  for (const variante of ["\u212Aevin-test", "ＫＥＶＩＮ-test", " Kevin-Test "]) {
    const reponse = await demander(env, variante, PIRATE);
    assert.equal(reponse.statut, 200, JSON.stringify(variante));
  }
  const stockage = creerStockage(env);
  assert.equal((await stockage.lister()).length, 1);
  assert.equal((await stockage.parId(original.id)).passe_hmac, original.passe_hmac);

  const pirate = await ouvrir(env, "\u212Aevin-test", PIRATE);
  assert.equal(pirate.statut, 401);
  const bon = await ouvrir(env, "\u212Aevin-test", MOT);
  assert.equal(bon.statut, 303);
  assert.match(bon.reponse.headers.get("set-cookie"), /unira_session=/);

  // Homoglyphe : refusé à la demande, et la connexion ressemble à celle d’un compte inconnu.
  const refus = await demander(env, "k\u0435vin-test", PIRATE);
  assert.equal(refus.statut, 400);
  assert.equal((await stockage.lister()).length, 1);
  const homoglyphe = await ouvrir(env, "k\u0435vin-test", MOT);
  const inconnu = await ouvrir(env, "personne-inconnue", MOT);
  assert.equal(homoglyphe.statut, 401);
  assert.equal(inconnu.statut, 401);
  assert.equal(homoglyphe.texte.replace(/value="[^"]*"/g, ""), inconnu.texte.replace(/value="[^"]*"/g, ""));
});

test("un identifiant de 121 caractères n’est pas pris pour celui de 120 caractères", async () => {
  const env = milieu();
  const cent_vingt = "a".repeat(120);
  assert.equal((await demander(env, cent_vingt, MOT)).statut, 200);
  await approuver(env, cent_vingt);
  const trop = await demander(env, `${cent_vingt}b`, PIRATE);
  assert.equal(trop.statut, 400);
  assert.equal((await creerStockage(env).lister()).length, 1);
  const connexion = await ouvrir(env, `${cent_vingt}b`, MOT);
  assert.equal(connexion.statut, 401, "l’identifiant trop long n’ouvre pas le compte de 120 caractères");
  assert.equal((await ouvrir(env, cent_vingt, MOT)).statut, 303);
});

test("l’identifiant de la porte de secours est réservé à la demande de compte", async () => {
  const env = milieu();
  for (const variante of ["responsable", "Responsable", "ＲＥＳＰＯＮＳＡＢＬＥ"]) {
    const reponse = await demander(env, variante, PIRATE);
    assert.equal(reponse.statut, 200);
  }
  assert.equal((await creerStockage(env).lister()).length, 0);
});

test("connexion : un envoi venu d’un autre site est refusé, un navigateur du même site et un client sans en-tête passent", async () => {
  const env = milieu();
  assert.equal((await demander(env, "marie-test", MOT)).statut, 200);
  await approuver(env, "marie-test");

  const etranger = await ouvrir(env, "marie-test", MOT, { Origin: "https://ailleurs.exemple" });
  assert.equal(etranger.statut, 403);
  assert.doesNotMatch(etranger.reponse.headers.get("set-cookie") || "", /unira_session/);
  const entrecroise = await ouvrir(env, "marie-test", MOT, { Origin: "", "Sec-Fetch-Site": "cross-site" });
  assert.equal(entrecroise.statut, 403);
  const nul = await ouvrir(env, "marie-test", MOT, { Origin: "null", "Sec-Fetch-Site": "cross-site" });
  assert.equal(nul.statut, 403);
  const memeSite = await ouvrir(env, "marie-test", MOT, { Origin: ORIGINE, "Sec-Fetch-Site": "same-origin" });
  assert.equal(memeSite.statut, 303);
  const sansEntete = await ouvrir(env, "marie-test", MOT, { Origin: "" });
  assert.equal(sansEntete.statut, 303);
});

test("session d’administration : la clé ne se déduit pas d’ADMIN_PASS seul quand SESSION_SECRET existe", async () => {
  const env = milieu();
  const entree = await appel(env, "/connexion", {
    method: "POST",
    champs: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin", altcha: await solutionCaptcha(env) },
  });
  assert.equal(entree.statut, 303);
  const emis = entree.reponse.headers.getSetCookie().find((l) => l.startsWith("unira_admin=")).split(";")[0];
  const valeur = emis.slice("unira_admin=".length);
  const charge = valeur.slice(0, valeur.lastIndexOf("."));
  const vrai = await appel(env, "/admin", { cookie: emis });
  assert.equal(vrai.statut, 200);

  // Cookie signé avec l’ancienne clé, celle qu’on retrouverait en devinant ADMIN_PASS : refusé.
  const cleAncienne = createHmac("sha256", "unira-admin-session-v1").update(env.ADMIN_PASS).digest();
  const signature = createHmac("sha256", cleAncienne).update(charge).digest("base64url");
  const forge = await appel(env, "/admin", { cookie: `unira_admin=${charge}.${signature}` });
  assert.equal(forge.statut, 303);
  assert.equal(forge.reponse.headers.get("location"), "/connexion?acces=admin");

  // Autre ADMIN_PASS : la session ouverte tombe.
  const change = await appel({ ...env, ADMIN_PASS: "nouvelle-phrase-administration" }, "/admin", { cookie: emis });
  assert.equal(change.statut, 303);
});

test("NIP : les refus sont comptés par appareil, même si le cookie ancien (compteur à zéro) est rejoué", async () => {
  const env = milieu();
  const entree = await appel(env, "/connexion", { method: "POST", champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre", altcha: await solutionCaptcha(env) } });
  const session = entree.reponse.headers.getSetCookie().find((l) => l.startsWith("unira_session=")).split(";")[0];
  const requete = new Request(`${ORIGINE}/appareil/nip`, {
    method: "POST",
    headers: { Origin: ORIGINE, Cookie: session, "Content-Type": "application/json", "CF-Connecting-IP": "10.9.9.9" },
    body: JSON.stringify({ nip: "482915", confirmation: "482915" }),
  });
  const reponse = await onRequest({ request: requete, env, next: async () => new Response("ok") });
  assert.equal(reponse.status, 200);
  const appareil = reponse.headers.getSetCookie().find((l) => l.startsWith("unira_appareil=")).split(";")[0];

  const statuts = [];
  for (let essai = 0; essai < 7; essai += 1) {
    // Chaque essai rejoue le MÊME cookie (essais = 0) depuis une autre adresse.
    const refus = await appel(env, "/appareil/deverrouiller", { method: "POST", cookie: appareil, champs: { nip: "000001" } });
    statuts.push(refus.statut);
  }
  assert.deepEqual(statuts.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.deepEqual(statuts.slice(5), [429, 429]);
  // Même le bon NIP est refusé tant que la limite de l’appareil tient.
  const bon = await appel(env, "/appareil/deverrouiller", { method: "POST", cookie: appareil, champs: { nip: "482915" } });
  assert.equal(bon.statut, 429);
});

test("mot de passe : « é » en un caractère ou en deux donne la même empreinte (NFC) ; l’ASCII ne change pas", async () => {
  const sel = sel16();
  const compose = "caf\u00e9-de-l’été-2026";
  const decompose = "cafe\u0301-de-l’e\u0301te\u0301-2026";
  assert.notEqual(compose, decompose);
  assert.equal(formeCanoniqueMotDePasse(decompose), compose);
  assert.equal(await deriver(decompose, sel), await deriver(compose, sel));
  assert.equal(formeCanoniqueMotDePasse("phrase-ascii-10"), "phrase-ascii-10");
  const brut = await crypto.subtle.importKey("raw", new TextEncoder().encode("phrase-ascii-10"), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(sel, "base64"), iterations: 100_000 }, brut, 256);
  assert.equal(await deriver("phrase-ascii-10", sel), Buffer.from(bits).toString("hex"));
});
