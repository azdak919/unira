/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Thème clair ou sombre sur les pages de connexion. Script classique, chargé dans <head> :
   la classe est posée avant l’affichage, sans éclair de la mauvaise couleur.
   Même clé que l’espace (« unira-theme ») : le choix suit la personne une fois connectée. */

(function () {
  var CLE = "unira-theme";
  var racine = document.documentElement;
  var systeme = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function lire() {
    try { return localStorage.getItem(CLE); } catch (e) { return null; }
  }

  function estSombre() {
    var choix = lire();
    if (choix === "sombre") return true;
    if (choix === "clair") return false;
    return Boolean(systeme && systeme.matches);
  }

  function appliquer() {
    var choix = lire();
    racine.classList.toggle("dark", choix === "sombre");
    racine.classList.toggle("clair", choix === "clair");
    var sombre = estSombre();
    var libelle = sombre ? "Activer le thème clair" : "Activer le thème sombre";
    var bouton = document.getElementById("theme-connexion");
    if (bouton) {
      bouton.setAttribute("aria-pressed", sombre ? "true" : "false");
      bouton.setAttribute("aria-label", libelle);
      bouton.setAttribute("title", libelle);
    }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i += 1) {
      if (choix) metas[i].removeAttribute("media");
      if (choix) metas[i].setAttribute("content", sombre ? "#1a1418" : "#fffcfd");
    }
  }

  appliquer();

  document.addEventListener("DOMContentLoaded", function () {
    appliquer();
    var bouton = document.getElementById("theme-connexion");
    if (!bouton) return;
    bouton.addEventListener("click", function () {
      try { localStorage.setItem(CLE, estSombre() ? "clair" : "sombre"); } catch (e) { /* le choix vaut pour cette page */ }
      appliquer();
    });
  });

  if (systeme && systeme.addEventListener) systeme.addEventListener("change", appliquer);
})();

/* Ordinateur public : arriver sur une page de connexion efface ce qu’une session précédente aurait
   laissé dans ce navigateur (données de la démo, brouillons, choix audio). Pas dans l’application
   installée ni sur l’écran du NIP : là, c’est son propre téléphone et les brouillons restent.
   Mêmes clés que js/sortie-rapide.js (CLES_PERSONNELLES). */
(function () {
  var CLES = ["unira-demo-v10", "unira-brouillons-saisie", "unira-brouillons-courriel", "unira-audio"];
  var installee = false;
  try {
    installee = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  } catch (e) { installee = false; }
  if (installee || location.pathname.indexOf("/app") === 0) return;
  for (var i = 0; i < CLES.length; i += 1) {
    try { localStorage.removeItem(CLES[i]); } catch (e) { /* rien à effacer */ }
    try { sessionStorage.removeItem(CLES[i]); } catch (e) { /* rien à effacer */ }
  }
})();
