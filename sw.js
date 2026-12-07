/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Service worker de l’application installée.
   Volontairement minimal : AUCUNE page ni donnée n’est mise en cache. Sur un téléphone perdu,
   volé ou partagé, rien de personnel ne reste lisible hors ligne. Sans réseau, une page neutre
   l’explique, au lieu de l’erreur du navigateur. */

const VERSION = "unira-sw-2";

const HORS_LIGNE = `<!doctype html>
<html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#fffcfd"><title>Pas de connexion — Unira</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 1.5rem;
    font: 400 1rem/1.5 system-ui, sans-serif; background: #fffcfd; color: #1c1917; text-align: center; }
  @media (prefers-color-scheme: dark) { body { background: #1a1418; color: #faf7f8; } }
  main { max-width: 22rem; }
  h1 { font-size: 1.25rem; font-weight: 600; margin: 0 0 0.5rem; }
  button { margin-top: 1rem; min-height: 2.75rem; padding: 0 1.25rem; border: 0; border-radius: 0.75rem;
    background: #6c2163; color: #fff; font: 600 1rem system-ui, sans-serif; }
</style></head>
<body><main>
  <h1>Pas de connexion</h1>
  <p>Unira a besoin d’Internet. Par sécurité, rien n’est gardé sur ce téléphone.</p>
  <button type="button" onclick="location.reload()">Réessayer</button>
</main></body></html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (evenement) => {
  // Efface tout cache laissé par une version précédente.
  evenement.waitUntil(
    caches.keys().then((noms) => Promise.all(noms.map((nom) => caches.delete(nom)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evenement) => {
  if (evenement.request.mode !== "navigate") return;
  evenement.respondWith(
    fetch(evenement.request).catch(() => new Response(HORS_LIGNE, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Unira-Sw": VERSION },
    })),
  );
});
