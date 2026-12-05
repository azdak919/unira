import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_ENTREES,
  cheminSansParametres,
  creerTampon,
  journalEnTexte,
  formaterHeureAffichee,
  nettoyerJournal,
  nettoyerTexte,
  routeSansIdentifiants,
} from "../js/nettoyage-journal.js";
import {
  composerJournal,
  installerJournalBogue,
  noterConsole,
  noterRequete,
} from "../js/journal-bogue.js";
import { titreEcranNeutre } from "../js/signalement-ui.js";

test("le nettoyage retire courriels, téléphones, adresses, codes postaux et numéros", () => {
  assert.equal(nettoyerTexte("Écrit à marie.tremblay@exemple.ca"), "Écrit à (courriel)");
  assert.equal(nettoyerTexte("Appel au 418-555-1234 puis (514) 555 0199 puis +1 438.555.0100"), "Appel au (téléphone) puis (téléphone) puis (téléphone)");
  assert.equal(nettoyerTexte("NAS 123 456 789"), "NAS (numéro)");
  assert.equal(nettoyerTexte("Dossier 20261205 à G1V 0A6"), "Dossier (numéro) à (code postal)");
  assert.equal(nettoyerTexte("Chez 1234, rue Saint-Jean, Québec"), "Chez (adresse), Québec");
  assert.equal(nettoyerTexte("Carte 4111 1111 1111 1111"), "Carte (numéro)");
});

test("le nettoyage retire jetons, mots de passe et identifiants", () => {
  assert.equal(nettoyerTexte("jeton=abc123def456 reçu"), "jeton=(omis) reçu");
  assert.equal(nettoyerTexte("mot_de_passe: hunter2secret"), "mot_de_passe: (omis)");
  assert.equal(nettoyerTexte("Authorization: Bearer abcdefghij1234567890"), "Authorization: Bearer (jeton)");
  assert.equal(nettoyerTexte("id 3f2b8c1e-9d4a-4b6e-8c1d-1a2b3c4d5e6f ok"), "id (id) ok");
  assert.equal(nettoyerTexte("clé abcdefghijklmnopqrstuvwxyz0123456789"), "clé (jeton)");
  assert.equal(nettoyerTexte("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVP-mB92K27uhbUJU1p1r"), "(jeton)");
});

test("un message long est tronqué, les retours à la ligne aplatis", () => {
  const long = nettoyerTexte(`a${"b".repeat(500)}`.replace(/b{30}/g, "b b "));
  assert.ok([...long].length <= 300);
  assert.equal(nettoyerTexte("ligne 1\nligne 2\t fin"), "ligne 1 ligne 2 fin");
});

test("l’adresse d’une requête perd ses paramètres, son ancre et ses identifiants", () => {
  assert.equal(cheminSansParametres("https://unira.exemple/api/signalements?x=1#a"), "/api/signalements");
  assert.equal(cheminSansParametres("/api/billets/UN-110/reponses?jeton=abc"), "/api/billets/:id/reponses");
  assert.equal(cheminSansParametres("/p/3f2b8c1e-9d4a-4b6e-8c1d-1a2b3c4d5e6f"), "/p/:id");
  assert.equal(cheminSansParametres("/courriel/marie@exemple.ca"), "/courriel/:id");
  assert.equal(cheminSansParametres(""), "/");
});

test("la route garde le rôle et la vue, et remplace le reste par :id", () => {
  assert.equal(routeSansIdentifiants("#/membre/accueil"), "/membre/accueil");
  assert.equal(routeSansIdentifiants("#/intervenant/personnes/mathieu"), "/intervenant/personnes/:id");
  assert.equal(routeSansIdentifiants("#/membre/messages/courriel/courriel-rdv"), "/membre/messages/courriel/:id");
  assert.equal(routeSansIdentifiants("#/membre/messages/courriel?q=marie"), "/membre/messages/courriel");
  assert.equal(routeSansIdentifiants("#/membre/Marie Tremblay"), "/membre/:id");
  assert.equal(routeSansIdentifiants(""), "/");
});

test("le tampon circulaire garde les 100 dernières entrées", () => {
  const tampon = creerTampon();
  for (let i = 0; i < 130; i += 1) tampon.ajouter({ i });
  const lues = tampon.lire();
  assert.equal(MAX_ENTREES, 100);
  assert.equal(lues.length, 100);
  assert.equal(lues[0].i, 30);
  assert.equal(lues.at(-1).i, 129);
  lues[0].i = -1;
  assert.equal(tampon.lire()[0].i, 30);
});

test("le journal reçu est remis en forme, champ par champ, et nettoyé", () => {
  const journal = nettoyerJournal({
    app: { version: "demo-2026.12", commit: "ABCDEF1234567", extra: "x" },
    contexte: {
      heure: "2026-12-05T10:00:00Z",
      route: "#/intervenant/personnes/mathieu",
      ecran: "Fiche d’une personne",
      navigateur: "Chrome 140",
      theme: "sombre",
      taille_fenetre: "1280x800",
      ratio_pixels: 2,
      en_ligne: true,
      secret: "à ne pas garder",
    },
    entrees: [
      { t: "2026-12-05T10:00:01Z", type: "console.error", message: "Échec pour marie@exemple.ca (418-555-1234)" },
      { t: "2026-12-05T10:00:02Z", type: "requete", methode: "post", chemin: "https://x.exemple/api/billets/UN-1?jeton=abc", statut: 500 },
      { t: "2026-12-05T10:00:03Z", type: "inconnu", message: "ignoré" },
      "pas un objet",
    ],
  });
  assert.equal(journal.app.commit, "abcdef1234567");
  assert.equal(journal.contexte.route, "/intervenant/personnes/:id");
  assert.equal(journal.contexte.secret, undefined);
  assert.equal(journal.contexte.ratio_pixels, 2);
  assert.equal(journal.entrees.length, 2);
  assert.equal(journal.entrees[0].message, "Échec pour (courriel) ((téléphone))");
  assert.deepEqual(journal.entrees[1], { t: "2026-12-05T10:00:02Z", type: "requete", methode: "POST", chemin: "/api/billets/:id", statut: 500 });
  assert.equal(nettoyerJournal(null), null);
  assert.equal(nettoyerJournal([]), null);
  assert.equal(nettoyerJournal({ app: { commit: "pas-un-commit" } }).app.commit, "");
});

test("un journal trop gros perd ses plus vieilles entrées", () => {
  const entrees = Array.from({ length: 300 }, (_, i) => ({ t: "2026-12-05T10:00:00Z", type: "console.warn", message: `n${i} ${"mot ".repeat(70)}` }));
  const journal = nettoyerJournal({ entrees });
  assert.ok(journal.entrees.length <= 100);
  assert.ok(JSON.stringify(journal).length <= 24 * 1024);
  assert.match(journal.entrees.at(-1).message, /^n299 /);
});

test("le journal en texte est lisible et sans contenu personnel", () => {
  const journal = nettoyerJournal({
    app: { version: "demo-2026.12" },
    contexte: { heure: "2026-12-05T10:00:00Z", route: "#/membre/accueil", ecran: "Accueil", navigateur: "Firefox 130", theme: "clair", langue: "fr-CA", en_ligne: false },
    entrees: [{ t: "2026-12-05T10:00:01Z", type: "requete", methode: "GET", chemin: "/session", statut: 0 }],
  });
  const texte = journalEnTexte(journal);
  assert.match(texte, /Application : demo-2026\.12/);
  assert.match(texte, /Navigateur : Firefox 130/);
  assert.match(texte, /hors ligne/);
  assert.match(texte, /GET \/session → échec réseau/);
  assert.match(texte, /Entrées : 1/);
  assert.doesNotMatch(texte, /Entrées \(/);
  assert.match(texte, /5 décembre 2026 à 5 h 00 min 00 s \(heure de Montréal\)/);
  assert.match(texte, /5 déc\. 2026, 5 h 00 min 01 s/);
  assert.doesNotMatch(texte, /2026-12-05T10:00:00Z/);
  assert.doesNotMatch(texte, /2026-12-05T10:00:01Z/);
});

test("l’heure affichée est celle de Montréal, le stockage reste en UTC", () => {
  assert.equal(formaterHeureAffichee("2026-12-05T10:00:00Z"), "5 décembre 2026 à 5 h 00 min 00 s (heure de Montréal)");
  assert.equal(formaterHeureAffichee("2026-12-05T10:00:01Z", { court: true }), "5 déc. 2026, 5 h 00 min 01 s");
  assert.equal(formaterHeureAffichee(""), "");
  assert.equal(formaterHeureAffichee("pas une date"), "");
});

test("le titre d’écran n’a jamais de nom de personne", () => {
  assert.equal(titreEcranNeutre("Bonjour Mathieu", { role: "membre", vue: "accueil" }), "Accueil");
  assert.equal(titreEcranNeutre("Louise Martin", { role: "intervenant", vue: "personnes", id: "louise" }), "Fiche d’une personne");
  assert.equal(titreEcranNeutre("Demande UN-110 sur mon dossier", { role: "membre", vue: "support", sous: "UN-110" }), "Demande");
  assert.equal(titreEcranNeutre("Courriel", { role: "membre", vue: "messages" }), "Courriel");
});

function fausseFenetre() {
  const ecouteurs = {};
  const consoleFausse = { warn() {}, error() {} };
  return {
    console: consoleFausse,
    addEventListener: (nom, fn) => { ecouteurs[nom] = fn; },
    ecouteurs,
    fetch: async (url) => ({ ok: !String(url).includes("/echec"), status: String(url).includes("/echec") ? 503 : 200 }),
    document: { documentElement: { classList: { contains: (c) => c === "dark" } } },
    location: { hash: "#/intervenant/personnes/mathieu" },
    navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", language: "fr-CA", onLine: true },
    screen: { width: 1920, height: 1080 },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1.5,
    matchMedia: () => ({ matches: false }),
  };
}

test("le journal collecte console, erreurs, rejets et requêtes échouées, sans contenu personnel", async () => {
  const f = fausseFenetre();
  installerJournalBogue(f);
  f.console.warn("Attention", { nom: "Louise" }, ["a"], 42);
  f.console.error(new Error("Plantage chez marie@exemple.ca"));
  f.ecouteurs.error({ message: "Uncaught TypeError", filename: "https://unira.exemple/js/app.js?v=3", lineno: 120 });
  f.ecouteurs.unhandledrejection({ reason: new Error("Refus 418-555-1234") });
  await f.fetch("/api/ok");
  await f.fetch("/api/echec/UN-12?jeton=abc", { method: "POST" });
  noterRequete("GET", "/hors-ligne", 0);
  noterConsole("warn", ["jeton=secret1234"]);

  const journal = composerJournal({ fenetre: f, ecran: "Fiche d’une personne" });
  const types = journal.entrees.map((e) => e.type);
  assert.deepEqual(types.slice(0, 4), ["console.warn", "console.error", "erreur", "promesse"]);
  const texte = JSON.stringify(journal);
  assert.equal(texte.includes("Louise"), false);
  assert.equal(texte.includes("marie@"), false);
  assert.equal(texte.includes("418-555"), false);
  assert.equal(texte.includes("jeton=secret"), false);
  assert.equal(texte.includes("abc"), false);
  assert.match(journal.entrees[0].message, /Attention \[objet\] \[liste\] 42/);
  assert.equal(journal.entrees[2].source, "/js/app.js");
  const requetes = journal.entrees.filter((e) => e.type === "requete");
  assert.deepEqual(requetes.map((r) => [r.methode, r.chemin, r.statut]), [
    ["POST", "/api/echec/:id", 503],
    ["GET", "/hors-ligne", 0],
  ]);
  assert.equal(journal.contexte.route, "/intervenant/personnes/:id");
  assert.equal(journal.contexte.theme, "sombre");
  assert.equal(journal.contexte.navigateur, "Chrome 140");
  assert.equal(journal.contexte.systeme, "Linux");
  assert.equal(journal.contexte.taille_ecran, "1920x1080");
  assert.equal(journal.contexte.taille_fenetre, "1280x800");
  assert.equal(journal.contexte.ratio_pixels, 1.5);
  assert.equal(journal.app.version, "demo-2026.12");
});
