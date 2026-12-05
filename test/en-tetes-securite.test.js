import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { onRequest, politiqueApplication } from "../functions/_middleware.js";

const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

async function servir(chemin, corps, type = "text/html; charset=utf-8", extra = {}) {
  const request = new Request(`https://unira.exemple${chemin}`);
  const next = async () => new Response(corps, { status: 200, headers: { "Content-Type": type, "Access-Control-Allow-Origin": "*", ...extra } });
  return onRequest({ request, env, next });
}

test("la page de sortie rapide reçoit une CSP avec l’empreinte de son script, sans unsafe-inline pour les scripts", async () => {
  const html = readFileSync(new URL("../sortie/index.html", import.meta.url), "utf8");
  const reponse = await servir("/sortie/", html);
  const csp = reponse.headers.get("Content-Security-Policy");
  assert.match(csp, /script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /https?:\/\//);
  assert.equal(await reponse.text(), html);
});

test("chaque script en ligne d’index.html est couvert par une empreinte, et les scripts externes n’en reçoivent pas", async () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const csp = await politiqueApplication(html);
  const enLigne = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/\bsrc\s*=/.test(m[1]));
  assert.ok(enLigne.length >= 2);
  const empreintes = csp.match(/'sha256-/g) || [];
  assert.ok(empreintes.length >= 1 && empreintes.length <= enLigne.length);
  assert.doesNotMatch(csp, /unsafe-eval/);
});

test("une page modifiée change l’empreinte : un script injecté n’est jamais admis", async () => {
  const a = await politiqueApplication("<script>var a = 1;</script>");
  const b = await politiqueApplication("<script>var a = 1;</script><script>alert(1)</script>");
  assert.notEqual(a, b);
  assert.equal((await politiqueApplication("<script type=\"application/json\">{}</script>")).includes("sha256-"), false);
});

test("les ressources protégées retirent l’ouverture inter-origines et ajoutent HSTS, Permissions-Policy, no-referrer", async () => {
  for (const [chemin, type] of [["/sortie/", "text/html"], ["/fonts/inter-latin-400-normal.woff2", "font/woff2"]]) {
    const reponse = await servir(chemin, "x", type);
    assert.equal(reponse.headers.get("Access-Control-Allow-Origin"), null, chemin);
    assert.equal(reponse.headers.get("Referrer-Policy"), "no-referrer", chemin);
    assert.match(reponse.headers.get("Strict-Transport-Security"), /^max-age=\d{8,}$/, chemin);
    assert.doesNotMatch(reponse.headers.get("Strict-Transport-Security"), /includeSubDomains|preload/, chemin);
    assert.match(reponse.headers.get("Permissions-Policy"), /geolocation=\(\)/, chemin);
    assert.equal(reponse.headers.get("X-Content-Type-Options"), "nosniff", chemin);
    assert.equal(reponse.headers.get("Cache-Control"), "no-store", chemin);
  }
});

test("les pages de connexion et les redirections portent aussi HSTS et Permissions-Policy", async () => {
  const connexion = await onRequest({ request: new Request("https://unira.exemple/connexion"), env, next: async () => new Response("x") });
  assert.match(connexion.headers.get("Strict-Transport-Security"), /max-age=/);
  assert.match(connexion.headers.get("Permissions-Policy"), /geolocation=\(\)/);
  assert.match(connexion.headers.get("Content-Security-Policy"), /default-src 'none'/);
  const redirection = await onRequest({ request: new Request("https://unira.exemple/", { headers: { "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate" } }), env, next: async () => new Response("x") });
  assert.equal(redirection.status, 302);
  assert.match(redirection.headers.get("Strict-Transport-Security"), /max-age=/);
});
