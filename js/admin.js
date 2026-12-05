/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Thème et copie du lien, pour l’espace d’administration. */

(function () {
  var cle = "unira-theme";

  function choixEnregistre() {
    try {
      return localStorage.getItem(cle);
    } catch (e) {
      return null;
    }
  }

  function libelle(sombre) {
    return sombre ? "Activer le thème clair" : "Activer le thème sombre";
  }

  function appliquer(sombre) {
    document.documentElement.classList.toggle("dark", sombre);
    document.documentElement.classList.toggle("clair", !sombre);
    var bouton = document.getElementById("theme-admin");
    if (!bouton) return;
    bouton.setAttribute("aria-pressed", sombre ? "true" : "false");
    bouton.setAttribute("aria-label", libelle(sombre));
  }

  var choix = choixEnregistre();
  var sombre = choix === "sombre" || (choix !== "clair" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  appliquer(sombre);

  function copier(bouton) {
    var texte = bouton.getAttribute("data-copier") || "";
    var zone = document.getElementById("retour-copie");
    var lien = document.getElementById("lien-cree");
    function annonce(message) {
      if (zone) zone.textContent = message;
    }
    function selection() {
      if (!lien) return;
      var plage = document.createRange();
      plage.selectNodeContents(lien);
      var selectionCourante = window.getSelection();
      selectionCourante.removeAllRanges();
      selectionCourante.addRange(plage);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texte).then(function () {
        annonce("Lien copié.");
      }, function () {
        selection();
        annonce("Sélectionnez le lien, puis copiez-le.");
      });
      return;
    }
    selection();
    annonce("Sélectionnez le lien, puis copiez-le.");
  }

  function brancher() {
    appliquer(document.documentElement.classList.contains("dark"));
    var bouton = document.getElementById("theme-admin");
    if (bouton && !bouton.dataset.branche) {
      bouton.dataset.branche = "1";
      bouton.addEventListener("click", function () {
        var prochain = !document.documentElement.classList.contains("dark");
        try {
          localStorage.setItem(cle, prochain ? "sombre" : "clair");
        } catch (e) { /* le choix reste pour cette visite */ }
        appliquer(prochain);
      });
    }
    document.querySelectorAll("[data-copier]").forEach(function (element) {
      if (element.dataset.branche) return;
      element.dataset.branche = "1";
      element.addEventListener("click", function () {
        copier(element);
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher);
  else brancher();
})();
