/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Script classique (sans module), chargé avant js/app.js. Si l’application ne démarre pas
   (script bloqué par un réseau d’entreprise, erreur de chargement, session absente), la page
   resterait sur « Chargement de votre espace… ». Ce script montre alors un message clair
   et un bouton « Réessayer ». */
(function () {
  var DELAI_MS = 12000;
  var montre = false;

  function encoreEnChargement() {
    return Boolean(document.querySelector("#admin-main > [data-chargement]"));
  }

  function montrer() {
    if (montre || !encoreEnChargement()) return;
    montre = true;
    var zone = document.getElementById("admin-main");
    var bloc = document.createElement("div");
    bloc.className = "panel lecture-impossible";
    bloc.setAttribute("role", "alert");
    var titre = document.createElement("h2");
    titre.textContent = "Votre espace n’a pas pu s’afficher.";
    var texte = document.createElement("p");
    texte.textContent = "Un élément de la page n’a pas été chargé. Réessaie, ou rouvre ton lien d’invitation.";
    var actions = document.createElement("div");
    actions.className = "actions";
    var bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "btn primary";
    bouton.textContent = "Réessayer";
    bouton.addEventListener("click", function () { location.reload(); });
    actions.appendChild(bouton);
    bloc.appendChild(titre);
    bloc.appendChild(texte);
    bloc.appendChild(actions);
    zone.appendChild(bloc);
    var attente = zone.querySelector("[data-chargement]");
    if (attente) attente.hidden = true;
  }

  window.addEventListener("error", function (evenement) {
    var cible = evenement && evenement.target;
    if (cible && cible !== window && (cible.tagName === "SCRIPT" || cible.tagName === "LINK")) {
      window.setTimeout(montrer, 0);
    }
  }, true);

  window.setTimeout(montrer, DELAI_MS);
})();
