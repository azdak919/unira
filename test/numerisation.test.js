/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Relais de numérisation : réserver, déposer une fois, récupérer une fois, rien au-delà de 10 minutes,
   et chiffrement de bout en bout (le serveur ne voit ni la clé ni l’image). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DUREE_RELAIS_MS, TAILLE_MAX, traiterDepotNumerisation, traiterNumerisation } from "../functions/lib/numerisation.js";
import { adresseNumerisation, chiffrer, dechiffrer, empreinteJeton, genererCle, lireFragment } from "../js/relais-chiffre.js";

/** Fausse base D1 : juste ce que le relais utilise. */
function fausseBase() {
  const lignes = new Map();
  const executer = (sql, args) => {
    if (/^CREATE TABLE/.test(sql)) return {};
    if (/^DELETE FROM numerisations WHERE expire <=/.test(sql)) { for (const [id, l] of lignes) if (l.expire <= args[0]) lignes.delete(id); return {}; }
    if (/^DELETE FROM numerisations WHERE id =/.test(sql)) { lignes.delete(args[0]); return {}; }
    if (/^INSERT OR IGNORE/.test(sql)) { if (!lignes.has(args[0])) lignes.set(args[0], { expire: args[1], donnees: null }); return {}; }
    if (/^UPDATE numerisations SET donnees/.test(sql)) {
      const l = lignes.get(args[1]);
      if (l && l.donnees === null && l.expire > args[2]) { l.donnees = args[0]; return { meta: { changes: 1 } }; }
      return { meta: { changes: 0 } };
    }
    throw new Error(`SQL inattendu : ${sql}`);
  };
  const lire = (sql, args) => {
    if (/COUNT\(\*\)/.test(sql)) return { n: lignes.size };
    if (/SELECT donnees FROM numerisations WHERE id =/.test(sql)) { const l = lignes.get(args[0]); return l ? { donnees: l.donnees } : null; }
    throw new Error(`SQL inattendu : ${sql}`);
  };
  return {
    lignes,
    prepare(sql) {
      const requete = (args = []) => ({ bind: (...a) => requete(a), run: async () => executer(sql.trim(), args), first: async () => lire(sql.trim(), args) });
      return requete();
    },
  };
}

const req = (methode, url, corps) => new Request(`https://unira.test${url}`, { method: methode, ...(corps ? { body: JSON.stringify(corps), headers: { "Content-Type": "application/json" } } : {}) });
const JETON = "0123456789abcdef0123456789abcdef";

test("parcours complet : réserver, déposer une fois, récupérer une fois, puis plus rien", async () => {
  const env = { UNIRA_DB: fausseBase() };
  const t = 1_000_000;
  const id = await empreinteJeton(JETON);
  assert.equal((await traiterNumerisation(req("POST", "/api/numerisation", { id }), env, t)).status, 200);
  assert.deepEqual(await (await traiterNumerisation(req("GET", `/api/numerisation?id=${id}`), env, t)).json(), { pret: false });
  const donnees = { iv: "AAAAAAAAAAAAAAAA", chiffre: "QUJD" };
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees }), env, {}, t + 1000)).status, 200);
  // Un second dépôt sous le même jeton est refusé.
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees }), env, {}, t + 2000)).status, 410);
  const recu = await (await traiterNumerisation(req("GET", `/api/numerisation?id=${id}`), env, t + 3000)).json();
  assert.deepEqual(recu, { pret: true, donnees });
  // Rendu une seule fois : effacé aussitôt.
  assert.equal(env.UNIRA_DB.lignes.size, 0);
  assert.deepEqual(await (await traiterNumerisation(req("GET", `/api/numerisation?id=${id}`), env, t + 4000)).json(), { pret: false, inconnu: true });
});

test("le serveur ne garde que l’empreinte du jeton, jamais le jeton", async () => {
  const env = { UNIRA_DB: fausseBase() };
  const id = await empreinteJeton(JETON);
  await traiterNumerisation(req("POST", "/api/numerisation", { id }), env, 0);
  assert.deepEqual([...env.UNIRA_DB.lignes.keys()], [id]);
  assert.notEqual(id, JETON);
  // Réserver avec le jeton en clair (32 caractères) est refusé : seule l’empreinte (64) est admise.
  assert.equal((await traiterNumerisation(req("POST", "/api/numerisation", { id: JETON }), env, 0)).status, 400);
});

test("rien au-delà de 10 minutes : dépôt refusé et ligne purgée", async () => {
  const env = { UNIRA_DB: fausseBase() };
  const id = await empreinteJeton(JETON);
  await traiterNumerisation(req("POST", "/api/numerisation", { id }), env, 0);
  const tard = DUREE_RELAIS_MS + 1;
  const reponse = await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees: { iv: "AAAAAAAAAAAAAAAA", chiffre: "QUJD" } }), env, {}, tard);
  assert.equal(reponse.status, 410);
  assert.equal(env.UNIRA_DB.lignes.size, 0);
});

test("dépôt sans réservation, mal formé ou trop gros : refusé", async () => {
  const env = { UNIRA_DB: fausseBase() };
  const ok = { iv: "AAAAAAAAAAAAAAAA", chiffre: "QUJD" };
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees: ok }), env, {}, 0)).status, 410);
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: "court", donnees: ok }), env, {}, 0)).status, 400);
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees: { iv: "x", chiffre: "<script>" } }), env, {}, 0)).status, 400);
  const gros = { iv: "AAAAAAAAAAAAAAAA", chiffre: "A".repeat(TAILLE_MAX) };
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees: gros }), env, {}, 0)).status, 400);
  assert.equal((await traiterDepotNumerisation(req("GET", "/numeriser/depot"), env, {}, 0)).status, 405);
});

test("limite par adresse : au-delà, 429 avant toute lecture", async () => {
  const env = { UNIRA_DB: fausseBase() };
  const limiteur = { sature: async () => true, noter: async () => {} };
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", { jeton: JETON, donnees: {} }), env, { limiteur }, 0)).status, 429);
});

test("sans base reliée : 503, rien ne plante", async () => {
  assert.equal((await traiterNumerisation(req("POST", "/api/numerisation", { id: "a".repeat(64) }), {}, 0)).status, 503);
  assert.equal((await traiterDepotNumerisation(req("POST", "/numeriser/depot", {}), {}, {}, 0)).status, 503);
});

test("chiffrement de bout en bout : la bonne clé déchiffre, une autre échoue", async () => {
  const cle = await genererCle();
  const autre = await genererCle();
  const image = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const paquet = await chiffrer(cle, { recto: image, verso: "" });
  assert.ok(!paquet.chiffre.includes("image/jpeg"));
  assert.deepEqual(await dechiffrer(cle, paquet), { recto: image, verso: "" });
  await assert.rejects(() => dechiffrer(autre, paquet));
});

test("le code QR est un lien vers /numeriser ; jeton et clé dans le fragment, jamais envoyé au serveur", async () => {
  const cle = await genererCle();
  const adresse = adresseNumerisation("https://unira.le-radar.ca", JETON, cle, true);
  const url = new URL(adresse);
  assert.equal(url.pathname, "/numeriser");
  assert.equal(url.search, "");
  assert.deepEqual(lireFragment(url.hash), { jeton: JETON, cle, vous: true });
  assert.equal(lireFragment("#pas-un-jeton"), null);
  // Reprise d’une seule face : « .verso » (ou « .recto ») après la clé, avec ou sans vouvoiement.
  const verso = new URL(adresseNumerisation("https://unira.le-radar.ca", JETON, cle, true, "verso"));
  assert.deepEqual(lireFragment(verso.hash), { jeton: JETON, cle, vous: true, face: "verso" });
  assert.deepEqual(lireFragment(new URL(adresseNumerisation("https://x", JETON, cle, false, "recto")).hash), { jeton: JETON, cle, vous: false, face: "recto" });
  assert.equal(adresseNumerisation("https://x", JETON, cle, false, "autre"), `https://x/numeriser#${JETON}.${cle}`);
  // Le type de document voyage dans le fragment (jamais au serveur) ; un type mal formé est ignoré.
  assert.deepEqual(lireFragment(new URL(adresseNumerisation("https://x", JETON, cle, true, "verso", "ramq")).hash), { jeton: JETON, cle, vous: true, face: "verso", type: "ramq" });
  assert.equal(adresseNumerisation("https://x", JETON, cle, false, "", "<script>"), `https://x/numeriser#${JETON}.${cle}`);
  assert.equal(lireFragment(`#${JETON}.${cle}.t-A_B`)?.type, undefined);
});
