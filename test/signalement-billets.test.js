import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { CAPTURE_OCTETS_MAX, choisirFournisseur, traiterBillet, validerCapture } from "../functions/lib/billets.js";
import { configFreeScout, corpsConversation, envoyerVersFreeScout, sujetBillet } from "../functions/lib/freescout.js";
import { configCourrielBillet, envoyerParCourriel, texteBilletBrut } from "../functions/lib/courriel-billet.js";
import { lireCapture, lireSignalements, retirerSignalement } from "../functions/lib/signalements.js";
import { avecCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";

function jpeg(octets = 2000) {
  const donnees = new Uint8Array(octets);
  donnees.set([0xff, 0xd8, 0xff, 0xe0]);
  return `data:image/jpeg;base64,${Buffer.from(donnees).toString("base64")}`;
}

function webp(octets = 2000) {
  const donnees = new Uint8Array(octets);
  donnees.set(Buffer.from("RIFF"));
  donnees.set(Buffer.from("WEBP"), 8);
  return `data:image/webp;base64,${Buffer.from(donnees).toString("base64")}`;
}

function journalBrut(extra = []) {
  return {
    app: { version: "demo-2026.12" },
    contexte: { heure: "2026-12-05T10:00:00Z", route: "#/membre/accueil", ecran: "Accueil", navigateur: "Chrome 140", theme: "clair" },
    entrees: [
      { t: "2026-12-05T10:00:01Z", type: "console.error", message: "Échec pour marie@exemple.ca" },
      { t: "2026-12-05T10:00:02Z", type: "requete", methode: "GET", chemin: "/api/x?jeton=abc", statut: 500 },
      ...extra,
    ],
  };
}

function champs(extra = {}) {
  return {
    genre: "bogue",
    ecran: "Accueil",
    types: "Affichage",
    description: "La carte déborde.",
    capture: jpeg(),
    journal: journalBrut(),
    ...extra,
  };
}

const SECRETS = {
  FREESCOUT_URL: "https://billets.exemple/",
  FREESCOUT_API_KEY: "cle-api-freescout-de-test",
  FREESCOUT_MAILBOX_ID: "3",
};

const COURRIEL = {
  FREESCOUT_BOITE_COURRIEL: "boite@freescout.exemple",
  FREESCOUT_EXPEDITEUR: "signalements@unira.exemple",
};

function liaisonCourriel({ ok = true, messageId = "msg-42", erreur } = {}) {
  const appels = [];
  return {
    appels,
    send: async (message) => {
      appels.push(message);
      if (erreur) throw erreur;
      if (!ok) throw new Error("envoi refusé");
      return { messageId };
    },
  };
}


function SECRETS_ENV(extra = {}) {
  return { ...SECRETS, ...extra };
}

function fetchSimule(reponse = () => new Response(null, { status: 201, headers: { "Resource-ID": "35" } })) {
  const appels = [];
  const fn = async (url, options) => {
    appels.push({ url, options, corps: options?.body ? JSON.parse(options.body) : null });
    return reponse(url, options);
  };
  fn.appels = appels;
  return fn;
}

test("la capture doit être un JPEG ou un WebP réel, de taille permise", () => {
  assert.equal(validerCapture(jpeg())?.type, "image/jpeg");
  assert.equal(validerCapture(webp())?.type, "image/webp");
  assert.equal(validerCapture(""), null);
  assert.equal(validerCapture("data:image/png;base64,AAAA"), null);
  assert.equal(validerCapture("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), null);
  assert.equal(validerCapture(`data:image/jpeg;base64,${Buffer.from("<script>alert(1)</script>".repeat(10)).toString("base64")}`), null);
  assert.equal(validerCapture(jpeg(50)), null);
  assert.equal(validerCapture(jpeg(CAPTURE_OCTETS_MAX + 1000)), null);
  assert.equal(validerCapture(jpeg().replace("base64,", "base64,!!")), null);
  assert.equal(validerCapture(webp().replace("image/webp", "image/jpeg")), null);
});

test("FreeScout ne s’active que si les trois secrets existent et que l’adresse est en https", () => {
  assert.equal(configFreeScout({}), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_URL: "" }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_API_KEY: "  " }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_MAILBOX_ID: "" }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_MAILBOX_ID: "abc" }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_MAILBOX_ID: "0" }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_URL: "http://billets.exemple" }), null);
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_URL: "pas une adresse" }), null);
  const config = configFreeScout(SECRETS);
  assert.equal(config.url, "https://billets.exemple");
  assert.equal(config.boite, 3);
  assert.equal(config.courrielClient, "signalements@unira.invalid");
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_URL: "http://localhost:8080" }).url, "http://localhost:8080");
  assert.equal(configFreeScout({ ...SECRETS, FREESCOUT_CUSTOMER_EMAIL: "bogues@exemple.ca" }).courrielClient, "bogues@exemple.ca");
  assert.equal(choisirFournisseur({}), null);
  assert.equal(choisirFournisseur(SECRETS).nom, "freescout");
});

test("l’adaptateur FreeScout crée une conversation avec la capture et le journal en pièces jointes", async () => {
  const fetchImpl = fetchSimule();
  const resultat = await traiterBillet(SECRETS_ENV(), champs(), { fetchImpl, maintenant: Date.UTC(2026, 11, 5, 15, 0, 0) });
  assert.deepEqual(resultat, { ok: true, fournisseur: "freescout", reference: "35" });
  assert.equal(fetchImpl.appels.length, 1);
  const [appel] = fetchImpl.appels;
  assert.equal(appel.url, "https://billets.exemple/api/conversations");
  assert.equal(appel.options.method, "POST");
  assert.equal(appel.options.headers["X-FreeScout-API-Key"], SECRETS.FREESCOUT_API_KEY);
  assert.equal(appel.options.headers["Content-Type"], "application/json");
  const c = appel.corps;
  assert.equal(c.type, "email");
  assert.equal(c.mailboxId, 3);
  assert.equal(c.subject, "[Unira] Affichage — Accueil");
  assert.equal(c.customer.email, "signalements@unira.invalid");
  assert.equal(c.createdAt, "2026-12-05T15:00:00Z");
  assert.equal(c.threads.length, 1);
  const fil = c.threads[0];
  assert.equal(fil.type, "customer");
  assert.match(fil.text, /La carte déborde\./);
  assert.match(fil.text, /Capture jointe : oui/);
  assert.match(fil.text, /\(courriel\)/);
  assert.doesNotMatch(fil.text, /marie@exemple\.ca/);
  const noms = fil.attachments.map((p) => p.fileName);
  assert.deepEqual(noms, ["capture.jpg", "journal.txt", "journal.json"]);
  assert.equal(fil.attachments[0].mimeType, "image/jpeg");
  assert.equal(Buffer.from(fil.attachments[0].data, "base64")[0], 0xff);
  assert.match(Buffer.from(fil.attachments[1].data, "base64").toString("utf8"), /Application : demo-2026\.12/);
  const json = JSON.parse(Buffer.from(fil.attachments[2].data, "base64").toString("utf8"));
  assert.equal(json.entrees.length, 2);
  assert.equal(JSON.stringify(json).includes("marie@exemple.ca"), false);
  assert.equal(JSON.stringify(json).includes("jeton=abc"), false);
});

test("avec FreeScout, l’administration ne garde que le texte et la référence du billet", async () => {
  const env = SECRETS_ENV();
  await traiterBillet(env, champs(), { fetchImpl: fetchSimule() });
  const [entree] = await lireSignalements(env);
  assert.equal(entree.fournisseur, "freescout");
  assert.equal(entree.reference, "35");
  assert.equal(entree.a_capture, false);
  assert.equal(entree.journal, null);
  assert.equal(entree.description, "La carte déborde.");
});

test("sans capture ni journal, le billet part quand même", async () => {
  const fetchImpl = fetchSimule();
  const env = SECRETS_ENV();
  const resultat = await traiterBillet(env, champs({ capture: "", journal: null }), { fetchImpl });
  assert.equal(resultat.ok, true);
  const fil = fetchImpl.appels[0].corps.threads[0];
  assert.equal(fil.attachments, undefined);
  assert.match(fil.text, /Capture jointe : non/);
});

test("une capture invalide est ignorée, le reste du signalement est gardé", async () => {
  const env = {};
  const resultat = await traiterBillet(env, champs({ capture: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" }));
  assert.equal(resultat.ok, true);
  const [entree] = await lireSignalements(env);
  assert.equal(entree.a_capture, false);
  assert.equal(entree.journal.entrees.length, 2);
});

test("sans secrets : repli de la démo, avec capture et journal dans l’administration", async () => {
  const env = {};
  const fetchImpl = fetchSimule();
  const resultat = await traiterBillet(env, champs(), { fetchImpl });
  assert.deepEqual(resultat, { ok: true, fournisseur: "demo", repli: false });
  assert.equal(fetchImpl.appels.length, 0);
  const [entree] = await lireSignalements(env);
  assert.equal(entree.a_capture, true);
  assert.equal(entree.journal.contexte.route, "/membre/accueil");
  assert.equal(entree.journal.entrees[0].message, "Échec pour (courriel)");
  assert.equal(entree.fournisseur, "");
  const capture = await lireCapture(env, entree.id);
  assert.equal(capture.type, "image/jpeg");
  assert.equal(await lireCapture(env, "pas-un-id"), null);
  assert.equal(await lireCapture(env, "00000000-0000-4000-8000-000000000000"), null);
});

test("si FreeScout refuse ou ne répond pas, rien ne se perd : repli de la démo", async () => {
  for (const reponse of [
    () => new Response("{}", { status: 401 }),
    () => new Response("{}", { status: 500 }),
    () => { throw new Error("réseau"); },
  ]) {
    const env = SECRETS_ENV();
    const resultat = await traiterBillet(env, champs(), { fetchImpl: fetchSimule(reponse) });
    assert.deepEqual(resultat, { ok: true, fournisseur: "demo", repli: true });
    const [entree] = await lireSignalements(env);
    assert.equal(entree.a_capture, true);
    assert.equal(entree.fournisseur, "");
  }
});

test("les erreurs de FreeScout ne laissent filtrer ni la clé ni l’adresse", async () => {
  await assert.rejects(
    envoyerVersFreeScout(SECRETS_ENV(), { entree: { cree_le: 0, types: "x", ecran: "y" }, capture: null, journal: null }, { fetchImpl: fetchSimule(() => new Response("{}", { status: 403 })) }),
    (erreur) => !erreur.message.includes(SECRETS.FREESCOUT_API_KEY) && !erreur.message.includes("billets.exemple") && /403/.test(erreur.message),
  );
  await assert.rejects(envoyerVersFreeScout({}, {}, { fetchImpl: fetchSimule() }), /non configuré/);
});


test("l’envoi par courriel s’active seulement avec le rattachement et les deux adresses", () => {
  const liaison = liaisonCourriel();
  assert.equal(configCourrielBillet({}), null);
  assert.equal(configCourrielBillet({ ...COURRIEL }), null);
  assert.equal(configCourrielBillet({ COURRIEL: liaison, FREESCOUT_BOITE_COURRIEL: COURRIEL.FREESCOUT_BOITE_COURRIEL }), null);
  assert.equal(configCourrielBillet({ COURRIEL: liaison, ...COURRIEL, FREESCOUT_BOITE_COURRIEL: "pas-un-courriel" }), null);
  assert.equal(configCourrielBillet({ COURRIEL: { send: "non" }, ...COURRIEL }), null);
  const config = configCourrielBillet({ COURRIEL: liaison, ...COURRIEL });
  assert.equal(config.boite, COURRIEL.FREESCOUT_BOITE_COURRIEL);
  assert.equal(config.expediteur, COURRIEL.FREESCOUT_EXPEDITEUR);
  assert.equal(configCourrielBillet({ EMAIL: liaison, ...COURRIEL }).liaison, liaison);
  assert.equal(choisirFournisseur({ COURRIEL: liaison, ...COURRIEL }).nom, "courriel");
  assert.equal(choisirFournisseur({ COURRIEL: liaison, ...COURRIEL, ...SECRETS }).nom, "freescout");
});

test("l’adaptateur courriel envoie le sujet, le texte, la capture et le journal en pièces jointes", async () => {
  const liaison = liaisonCourriel();
  const env = { COURRIEL: liaison, ...COURRIEL };
  const resultat = await traiterBillet(env, champs());
  assert.deepEqual(resultat, { ok: true, fournisseur: "courriel", reference: "msg-42" });
  assert.equal(liaison.appels.length, 1);
  const message = liaison.appels[0];
  assert.equal(message.to, COURRIEL.FREESCOUT_BOITE_COURRIEL);
  assert.deepEqual(message.from, { email: COURRIEL.FREESCOUT_EXPEDITEUR, name: "Unira" });
  assert.equal(message.subject, "[Unira] Affichage — Accueil");
  assert.match(message.text, /La carte déborde\./);
  assert.match(message.text, /Capture jointe : oui/);
  assert.match(message.text, /\(courriel\)/);
  assert.doesNotMatch(message.text, /marie@exemple\.ca/);
  assert.match(message.html, /La carte déborde\./);
  const noms = message.attachments.map((p) => p.filename);
  assert.deepEqual(noms, ["capture.jpg", "journal.txt"]);
  assert.equal(message.attachments[0].type, "image/jpeg");
  assert.equal(message.attachments[0].disposition, "attachment");
  assert.equal(Buffer.from(message.attachments[0].content, "base64")[0], 0xff);
  assert.match(message.attachments[1].content, /heure de Montréal/);
  assert.match(message.attachments[1].content, /Application : demo-2026\.12/);
  const [entree] = await lireSignalements(env);
  assert.equal(entree.fournisseur, "courriel");
  assert.equal(entree.reference, "msg-42");
  assert.equal(entree.a_capture, false);
  assert.equal(entree.journal, null);
});

test("si l’envoi par courriel échoue, rien ne se perd : repli de la démo", async () => {
  const liaison = liaisonCourriel({ ok: false });
  const env = { COURRIEL: liaison, ...COURRIEL };
  const resultat = await traiterBillet(env, champs());
  assert.deepEqual(resultat, { ok: true, fournisseur: "demo", repli: true });
  const [entree] = await lireSignalements(env);
  assert.equal(entree.a_capture, true);
  assert.equal(entree.fournisseur, "");
});

test("sans configuration, l’adaptateur courriel refuse sans exposer d’adresse", async () => {
  await assert.rejects(envoyerParCourriel({}, { entree: {}, capture: null, journal: null }), /non configuré/);
  const texte = texteBilletBrut({ entree: { ecran: "Accueil", types: "Affichage", description: "x" }, capture: null, journal: null });
  assert.match(texte, /Écran : Accueil/);
  assert.doesNotMatch(texte, /</);
});

test("le sujet et le corps échappent le HTML et gardent le texte court", () => {
  const entree = { cree_le: 0, types: "<b>Affichage</b>", ecran: "Accueil", precision: "", description: "<img src=x onerror=alert(1)>", genre: "bogue" };
  assert.ok(sujetBillet({ ...entree, types: "x".repeat(400) }).length <= 200);
  const corps = corpsConversation(configFreeScout(SECRETS), { entree, capture: null, journal: null });
  assert.doesNotMatch(corps.threads[0].text, /<img/);
  assert.match(corps.threads[0].text, /&lt;img src=x/);
});

// ---- Point d’entrée HTTP et administration ----

const MILIEU = {
  DEMO_USER: "porte-demo",
  DEMO_PASS: "phrase-secrete-de-demonstration",
  SESSION_SECRET: "secret-de-session-pour-les-tests",
  ALTCHA_SECRET: "secret-altcha-pour-les-tests",
  PASSWORD_PEPPER: "poivre-de-test-distinct",
  ADMIN_USER: "responsable",
  ADMIN_PASS: "phrase-administration-distincte",
};

async function http(env, chemin, { method = "GET", cookie = "", champsForm, json, headers = {} } = {}) {
  const options = await avecCaptcha(chemin, { method, champs: champsForm }, env);
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  if (!entetes.has("Origin")) entetes.set("Origin", ORIGINE);
  let body;
  if (options.champs) {
    body = new URLSearchParams(options.champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  if (json !== undefined) {
    body = typeof json === "string" ? json : JSON.stringify(json);
    entetes.set("Content-Type", "application/json");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  const reponse = await onRequest({ request, env, next: async () => new Response("ok") });
  return reponse;
}

function cookieDe(reponse, nom = "") {
  const tous = reponse.headers.getSetCookie?.() ?? [reponse.headers.get("set-cookie") || ""];
  const brut = nom ? tous.find((ligne) => ligne.startsWith(`${nom}=`)) : tous[0];
  return (brut || "").split(";")[0];
}

async function membre(env) {
  const r = await http(env, "/connexion", { method: "POST", champsForm: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" } });
  return cookieDe(r, "unira_session");
}

async function admin(env) {
  const r = await http(env, "/connexion", { method: "POST", champsForm: { identifiant: env.ADMIN_USER, mot_de_passe: env.ADMIN_PASS, espace: "admin" } });
  return cookieDe(r, "unira_admin");
}

test("le point d’entrée exige une session, limite la taille et le débit", async () => {
  const env = { ...MILIEU };
  assert.equal((await http(env, "/api/signalements", { method: "POST", json: champs() })).status, 401);
  const cookie = await membre(env);
  assert.ok(cookie);
  const ok = await http(env, "/api/signalements", { method: "POST", cookie, json: champs() });
  assert.equal(ok.status, 200);
  assert.equal((await http(env, "/api/signalements", { method: "POST", cookie, json: "pas du json" })).status, 400);
  assert.equal((await http(env, "/api/signalements", { method: "POST", cookie, json: "[]" })).status, 400);
  assert.equal((await http(env, "/api/signalements", { method: "POST", cookie, json: { genre: "bogue" } })).status, 400);
  const gros = await http(env, "/api/signalements", { method: "POST", cookie, json: champs({ description: "x".repeat(700 * 1024) }) });
  assert.equal(gros.status, 413);
  const etranger = await http(env, "/api/signalements", { method: "POST", cookie, json: champs(), headers: { Origin: "https://autre.exemple" } });
  assert.equal(etranger.status, 403);
  let dernier = 200;
  for (let i = 0; i < 12; i += 1) {
    dernier = (await http(env, "/api/signalements", { method: "POST", cookie, json: champs() })).status;
  }
  assert.equal(dernier, 429);
});

test("l’administration affiche la capture et le journal, et sert l’image à l’administrateur seulement", async () => {
  const env = { ...MILIEU };
  const cookieMembre = await membre(env);
  const envoi = await http(env, "/api/signalements", { method: "POST", cookie: cookieMembre, json: champs({ description: "Le bouton ne répond pas." }) });
  assert.equal(envoi.status, 200);
  const [entree] = await lireSignalements(env);
  assert.equal(entree.a_capture, true);

  const cookieAdmin = await admin(env);
  assert.ok(cookieAdmin);
  const page = await (await http(env, "/admin?onglet=signalements", { cookie: cookieAdmin })).text();
  assert.match(page, new RegExp(`/admin/capture\\?id=${entree.id}`));
  assert.match(page, /<h3>Journal technique<\/h3>/);
  assert.match(page, /Entrées : 2/);
  assert.match(page, /Échec pour \(courriel\)/);
  assert.doesNotMatch(page, /marie@exemple\.ca/);
  assert.match(page, /Le bouton ne répond pas\./);

  const image = await http(env, `/admin/capture?id=${entree.id}`, { cookie: cookieAdmin });
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/jpeg");
  assert.match(image.headers.get("content-security-policy"), /default-src 'none'/);
  assert.equal(image.headers.get("x-content-type-options"), "nosniff");
  const octets = new Uint8Array(await image.arrayBuffer());
  assert.equal(octets[0], 0xff);
  assert.equal(octets[1], 0xd8);

  assert.equal((await http(env, `/admin/capture?id=${entree.id}`)).status, 401);
  assert.equal((await http(env, `/admin/capture?id=${entree.id}`, { cookie: cookieMembre })).status, 401);
  assert.equal((await http(env, "/admin/capture?id=00000000-0000-4000-8000-000000000000", { cookie: cookieAdmin })).status, 404);
  assert.equal((await http(env, "/admin/capture?id=../x", { cookie: cookieAdmin })).status, 404);
});

test("avec FreeScout configuré, l’administration indique le billet transmis", async () => {
  const env = { ...MILIEU, ...SECRETS };
  const reelFetch = globalThis.fetch;
  const vus = [];
  globalThis.fetch = async (url, options) => {
    vus.push(String(url));
    return new Response(null, { status: 201, headers: { "Resource-ID": "77" } });
  };
  try {
    const cookieMembre = await membre(env);
    assert.equal((await http(env, "/api/signalements", { method: "POST", cookie: cookieMembre, json: champs() })).status, 200);
  } finally {
    globalThis.fetch = reelFetch;
  }
  assert.deepEqual(vus, ["https://billets.exemple/api/conversations"]);
  const page = await (await http(env, "/admin?onglet=signalements", { cookie: await admin(env) })).text();
  assert.match(page, /Transmis à FreeScout · billet n° 77/);
  assert.doesNotMatch(page, /\/admin\/capture\?id=/);
});

function emballerSqlite(db) {
  return {
    prepare(sql) {
      const fabriquer = (params) => ({
        bind(...nouveaux) { return fabriquer(nouveaux); },
        async run() { const info = db.prepare(sql).run(...params); return { success: true, meta: { changes: info.changes } }; },
        async first() { return db.prepare(sql).get(...params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...params) }; },
      });
      return fabriquer([]);
    },
  };
}

test("D1 : la capture et le journal vont dans signalements_pieces, la liste reste légère", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = { ...MILIEU, UNIRA_DB: emballerSqlite(db) };
  const t = Date.UTC(2026, 11, 5, 15, 0, 0);
  assert.equal((await traiterBillet(env, champs(), { maintenant: t })).ok, true);
  assert.equal((await traiterBillet(env, { genre: "autre", precision: "Boîte vocale" }, { maintenant: t + 1000 })).ok, true);
  const piece = db.prepare("SELECT id, capture_type, length(capture) AS n, journal, fournisseur FROM signalements_pieces").get();
  assert.equal(piece.capture_type, "image/jpeg");
  assert.ok(piece.n > 1000);
  assert.equal(JSON.parse(piece.journal).entrees.length, 2);
  assert.equal(piece.fournisseur, null);
  const liste = await lireSignalements(env);
  assert.equal(liste.length, 2);
  const [recent, ancien] = liste;
  assert.equal(recent.genre, "autre");
  assert.equal(recent.a_capture, false);
  assert.equal(ancien.a_capture, true);
  assert.equal(ancien.journal.contexte.route, "/membre/accueil");
  assert.equal("capture" in ancien, false);
  const capture = await lireCapture(env, ancien.id);
  assert.equal(capture.type, "image/jpeg");
  assert.equal(await lireCapture(env, recent.id), null);
});

test("D1 : avec FreeScout, aucune pièce n’est gardée, seulement la référence du billet", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = { ...SECRETS, UNIRA_DB: emballerSqlite(db) };
  await traiterBillet(env, champs(), { fetchImpl: fetchSimule() });
  const piece = db.prepare("SELECT capture, journal, fournisseur, reference FROM signalements_pieces").get();
  assert.deepEqual({ ...piece }, { capture: null, journal: null, fournisseur: "freescout", reference: "35" });
});

test("D1 : les pièces des signalements au-delà de la limite s’effacent", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = { UNIRA_DB: emballerSqlite(db) };
  for (let i = 0; i < 203; i += 1) await traiterBillet(env, champs(), { maintenant: 1_000_000 + i });
  assert.equal(db.prepare("SELECT count(*) AS n FROM signalements_pieces").get().n, 200);
  const plusAncien = db.prepare("SELECT min(cree_le) AS m FROM signalements s JOIN signalements_pieces p ON p.id = s.id").get().m;
  assert.equal(plusAncien, 1_000_003);
});

test("en mémoire, seules les captures les plus récentes sont gardées", async () => {
  const env = {};
  for (let i = 0; i < 25; i += 1) await traiterBillet(env, champs(), { maintenant: 2_000_000 + i });
  const liste = await lireSignalements(env);
  assert.equal(liste.length, 25);
  assert.equal(liste.filter((e) => e.a_capture).length, 20);
  assert.equal(liste[0].a_capture, true);
  assert.equal(liste[24].a_capture, false);
  assert.ok(liste[24].journal);
});

test("retirer un signalement n’efface que celui visé, avec sa capture", async () => {
  const env = {};
  assert.equal((await traiterBillet(env, champs({ description: "Premier à garder." }), { maintenant: 10 })).ok, true);
  assert.equal((await traiterBillet(env, champs({ description: "Second à retirer." }), { maintenant: 20 })).ok, true);
  const [second, premier] = await lireSignalements(env);
  assert.equal(second.description, "Second à retirer.");
  assert.ok(await lireCapture(env, second.id));
  assert.equal((await retirerSignalement(env, "pas-un-uuid")).ok, false);
  assert.equal((await retirerSignalement(env, "00000000-0000-4000-8000-000000000000")).erreur, "introuvable");
  const retrait = await retirerSignalement(env, second.id);
  assert.equal(retrait.ok, true);
  assert.equal(retrait.entree.description, "Second à retirer.");
  const reste = await lireSignalements(env);
  assert.equal(reste.length, 1);
  assert.equal(reste[0].id, premier.id);
  assert.equal(await lireCapture(env, second.id), null);
  assert.ok(await lireCapture(env, premier.id));
});

test("D1 : retirer un signalement efface aussi sa pièce, pas les autres", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/comptes.sql", import.meta.url), "utf8"));
  const env = { UNIRA_DB: emballerSqlite(db) };
  assert.equal((await traiterBillet(env, champs({ description: "À conserver." }), { maintenant: 30 })).ok, true);
  assert.equal((await traiterBillet(env, champs({ description: "À effacer." }), { maintenant: 40 })).ok, true);
  const [second, premier] = await lireSignalements(env);
  assert.equal(second.description, "À effacer.");
  assert.equal(db.prepare("SELECT count(*) AS n FROM signalements").get().n, 2);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signalements_pieces").get().n, 2);
  const retrait = await retirerSignalement(env, second.id);
  assert.equal(retrait.ok, true);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signalements").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signalements_pieces").get().n, 1);
  assert.equal(db.prepare("SELECT id FROM signalements").get().id, premier.id);
  assert.equal(db.prepare("SELECT id FROM signalements_pieces").get().id, premier.id);
  assert.equal(await lireCapture(env, second.id), null);
});
