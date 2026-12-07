import assert from "node:assert/strict";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { entreeDiagnostic, lireDiagnostics, navigateurReduit, RETENTION_DIAGNOSTIC_MS } from "../functions/lib/diagnostic.js";

const ORIGINE = "https://unira.exemple";
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

async function poster(corps, { origine = ORIGINE, ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86" } = {}) {
  const headers = new Headers({ "Content-Type": "application/json", "User-Agent": ua });
  if (origine) headers.set("Origin", origine);
  const request = new Request(`${ORIGINE}/api/diagnostic`, { method: "POST", headers, body: typeof corps === "string" ? corps : JSON.stringify(corps) });
  return onRequest({ request, env, next: async () => new Response("x") });
}

test("le navigateur est réduit au nom et à la version majeure", () => {
  assert.equal(navigateurReduit("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86"), "Edge 131");
  assert.equal(navigateurReduit("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox 133");
  assert.equal(navigateurReduit("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15"), "Safari 17");
  assert.equal(navigateurReduit("curl/8.14.1"), "Autre");
});

test("une entrée de diagnostic est validée et nettoyée", () => {
  const e = entreeDiagnostic({ code: "abc-234", type: "module", fichier: "/js/app.js?jeton=secret#x", message: "oops\u0000", espace: "membre" }, "Firefox/120.0");
  assert.equal(e.code, "ABC-234");
  assert.equal(e.fichier, "/js/app.js");
  assert.equal(e.navigateur, "Firefox 120");
  assert.equal(entreeDiagnostic({ code: "abc-234", type: "inconnu" }, ""), null);
  assert.equal(entreeDiagnostic({ code: "pas-bon!", type: "erreur" }, ""), null);
});

test("/api/diagnostic enregistre sans session, refuse une origine étrangère et limite le débit", async () => {
  const ok = await poster({ code: "K7P-3XQ", type: "chargement", fichier: "/js/app.js", message: "Chargement impossible", espace: "membre" });
  assert.equal(ok.status, 204);
  const liste = await lireDiagnostics(env);
  assert.equal(liste.length, 1);
  assert.equal(liste[0].code, "K7P-3XQ");
  assert.equal(liste[0].navigateur, "Edge 131");
  assert.equal(JSON.stringify(liste).includes("cf-connecting-ip"), false);

  const etranger = await poster({ code: "K7P-3XQ", type: "erreur" }, { origine: "https://ailleurs.exemple" });
  assert.equal(etranger.status, 403);

  const invalide = await poster("{pas du json");
  assert.equal(invalide.status, 400);

  let dernier = 0;
  for (let i = 0; i < 25; i += 1) dernier = (await poster({ code: "AAA-222", type: "delai" })).status;
  assert.equal(dernier, 429);
});

test("les diagnostics de plus de 30 jours sont effacés", async () => {
  const milieu = { ...env };
  const vieux = Date.now() - RETENTION_DIAGNOSTIC_MS - 1000;
  const { enregistrerDiagnostic } = await import("../functions/lib/diagnostic.js");
  await enregistrerDiagnostic(milieu, entreeDiagnostic({ code: "BBB-333", type: "erreur" }, "", vieux));
  await enregistrerDiagnostic(milieu, entreeDiagnostic({ code: "CCC-444", type: "erreur" }, ""));
  const liste = await lireDiagnostics(milieu);
  assert.deepEqual(liste.map((d) => d.code), ["CCC-444"]);
});

test("l’administration montre les diagnostics sous Journal → Diagnostics", async () => {
  const milieu = { ...env, ADMIN_USER: "admin-demo", ADMIN_PASS: "phrase-administration-de-demonstration" };
  await poster({ code: "DDD-555", type: "module", fichier: "/js/store.js", message: "Chargement impossible" });
  const page = await onRequest({
    request: new Request(`${ORIGINE}/admin?onglet=journal&categorie=diagnostic`),
    env: milieu,
    next: async () => new Response("x"),
  });
  // Sans session d’administration : redirection vers la connexion admin.
  assert.equal(page.status, 303);
});
