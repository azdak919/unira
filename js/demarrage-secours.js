/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Script classique (sans module), chargé tôt dans l’en-tête, avant le paquet classique intégré.
   1. Si l’application ne démarre pas (script bloqué par un réseau d’entreprise, erreur de
      chargement, session absente), la page resterait sur « Chargement de votre espace… ».
      Ce script montre alors un message clair, un bouton « Réessayer » et un code de diagnostic.
   2. Il capte les erreurs (window.onerror, promesses rejetées, échec de chargement d’un script,
      d’un module ou d’une feuille de style, délai de démarrage dépassé) et les envoie à
      /api/diagnostic. Aucune donnée personnelle : pas de contenu saisi, pas d’adresse avec jeton. */
(function () {
  var DELAI_MS = 12000;
  var MAX_ENVOIS = 5;
  var montre = false;
  var envois = 0;
  var dejaVus = {};
  var code = creerCode();

  function creerCode() {
    var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var sortie = "";
    try {
      var octets = new Uint8Array(6);
      crypto.getRandomValues(octets);
      for (var i = 0; i < 6; i += 1) sortie += alphabet.charAt(octets[i] % alphabet.length);
    } catch (e) {
      for (var j = 0; j < 6; j += 1) sortie += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    return sortie.slice(0, 3) + "-" + sortie.slice(3);
  }

  function cheminSeul(valeur) {
    if (!valeur) return "";
    try {
      var url = new URL(String(valeur), location.href);
      if (url.origin !== location.origin) return "externe:" + url.host;
      return url.pathname.slice(0, 160);
    } catch (e) {
      return "";
    }
  }

  function nettoyer(texte) {
    return String(texte || "")
      .replace(/jeton=[^\s&"']+/gi, "jeton=…")
      .replace(/[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{16,}/g, "…")
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "…")
      .slice(0, 200);
  }

  function espace() {
    var h = location.hash || "";
    if (/^#\/intervenant/.test(h)) return "intervenant";
    if (/^#\/membre/.test(h)) return "membre";
    return "";
  }

  function envoyer(type, fichier, message) {
    if (envois >= MAX_ENVOIS) return;
    var cle = type + "|" + fichier + "|" + message;
    if (dejaVus[cle]) return;
    dejaVus[cle] = true;
    envois += 1;
    var corps = JSON.stringify({
      code: code,
      type: type,
      fichier: fichier || "",
      message: nettoyer(message),
      espace: espace(),
    });
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([corps], { type: "application/json" });
        if (navigator.sendBeacon("/api/diagnostic", blob)) return;
      }
      if (window.fetch) {
        fetch("/api/diagnostic", { method: "POST", body: corps, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(function () {});
      }
    } catch (e) { /* le diagnostic ne doit jamais gêner */ }
  }

  function encoreEnChargement() {
    return Boolean(document.querySelector("#admin-main > [data-chargement]"));
  }

  function montrer() {
    if (montre || !encoreEnChargement()) return;
    montre = true;
    var zone = document.getElementById("admin-main");
    if (!zone) return;
    var bloc = document.createElement("div");
    bloc.className = "panel lecture-impossible";
    bloc.setAttribute("role", "alert");
    var titre = document.createElement("h2");
    titre.textContent = "Votre espace n’a pas pu s’afficher.";
    var texte = document.createElement("p");
    texte.textContent = "Un élément de la page n’a pas été chargé. Réessaie, ou rouvre ton lien d’invitation.";
    var diag = document.createElement("p");
    diag.className = "meta";
    diag.appendChild(document.createTextNode("Code de diagnostic : "));
    var fort = document.createElement("strong");
    fort.textContent = code;
    fort.setAttribute("data-code-diagnostic", "");
    diag.appendChild(fort);
    var actions = document.createElement("div");
    actions.className = "actions";
    var bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "btn primary";
    bouton.textContent = "Réessayer";
    // Le paquet et le scénario sont intégrés à la page : recharger redemande la page entière,
    // sans fichier JavaScript séparé.
    bouton.addEventListener("click", function () { location.reload(); });
    actions.appendChild(bouton);
    bloc.appendChild(titre);
    bloc.appendChild(texte);
    bloc.appendChild(diag);
    bloc.appendChild(actions);
    zone.appendChild(bloc);
    var attente = zone.querySelector("[data-chargement]");
    if (attente) attente.hidden = true;
  }

  // Échec de chargement d’une ressource (script, module, feuille de style) : l’événement ne remonte
  // pas, on l’écoute en phase de capture. Erreur d’exécution : message et fichier.
  window.addEventListener("error", function (evenement) {
    var cible = evenement && evenement.target;
    if (cible && cible !== window && (cible.tagName === "SCRIPT" || cible.tagName === "LINK")) {
      var source = cible.tagName === "SCRIPT" ? cible.src : cible.href;
      var fichier = cheminSeul(source);
      // Le script de diagnostic lui-même (fichier ou intégré), ou une icône, ne compte pas.
      if (/demarrage-secours\.js$/.test(fichier) || cible.dataset && cible.dataset.unira === "secours" || cible.tagName === "LINK" && !/stylesheet/i.test(cible.rel || "")) return;
      // Avec le paquet intégré, un échec d’import dynamique de module n’existe plus pour le démarrage.
      // Les bibliothèques optionnelles (PDF, carte, Material Web, ALTCHA) restent en fichiers séparés.
      var type = cible.tagName === "SCRIPT" && cible.type === "module" ? "module" : "chargement";
      if (!fichier && cible.dataset && cible.dataset.unira) fichier = "integre:" + cible.dataset.unira;
      envoyer(type, fichier, "Chargement impossible");
      if (cible.tagName === "SCRIPT") window.setTimeout(montrer, 0);
      return;
    }
    if (evenement) envoyer("erreur", cheminSeul(evenement.filename), evenement.message || "Erreur");
  }, true);

  window.addEventListener("unhandledrejection", function (evenement) {
    var raison = evenement && evenement.reason;
    var message = raison && raison.message ? raison.message : String(raison || "Promesse rejetée");
    var fichier = "";
    var pile = raison && raison.stack ? String(raison.stack) : "";
    var trouve = /(https?:\/\/[^\s):]+|\/js\/[^\s):]+)/.exec(pile);
    if (trouve) fichier = cheminSeul(trouve[1]);
    envoyer("rejet", fichier, message);
  });

  window.setTimeout(function () {
    if (!encoreEnChargement()) return;
    envoyer("delai", "", "Démarrage non terminé après " + Math.round(DELAI_MS / 1000) + " s");
    montrer();
  }, DELAI_MS);
})();
