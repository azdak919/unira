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
    document.querySelectorAll(".confirmer").forEach(function (bloc) {
      if (bloc.dataset.branche) return;
      bloc.dataset.branche = "1";
      bloc.addEventListener("toggle", function () {
        if (!bloc.open) return;
        var bouton = bloc.querySelector(".confirmer-actions button.danger");
        if (bouton) bouton.focus();
      });
      var annuler = bloc.querySelector("[data-annuler]");
      if (annuler) {
        annuler.addEventListener("click", function () {
          bloc.removeAttribute("open");
          var declencheur = bloc.querySelector("summary");
          if (declencheur) declencheur.focus();
        });
      }
    });
    var navOnglets = document.querySelector(".onglets-admin");
    if (navOnglets) {
      var ongletActif = navOnglets.querySelector('a[aria-current="page"]');
      if (ongletActif && ongletActif.scrollIntoView) {
        ongletActif.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "instant" });
      }
      var limite = navOnglets.getBoundingClientRect();
      navOnglets.querySelectorAll("a").forEach(function (lien) {
        var boite = lien.getBoundingClientRect();
        var coupeAGauche = boite.left < limite.left - 1 && boite.right > limite.left + 1;
        if (!coupeAGauche) return;
        if (lien.getAttribute("aria-current") === "page") {
          navOnglets.scrollLeft -= Math.ceil(limite.left - boite.left);
        } else {
          navOnglets.scrollLeft += Math.ceil(boite.right - limite.left) + 6;
        }
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher);
  else brancher();
})();
