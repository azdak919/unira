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
    var cadreOnglets = document.querySelector("[data-onglets-cadre]");
    function afficherDebordement() {
      if (!cadreOnglets || !navOnglets) return;
      var debut = navOnglets.scrollLeft > 4;
      var fin = navOnglets.scrollLeft + navOnglets.clientWidth < navOnglets.scrollWidth - 4;
      cadreOnglets.classList.toggle("deborde-debut", debut);
      cadreOnglets.classList.toggle("deborde-fin", fin);
    }
    if (navOnglets) {
      var ongletActif = navOnglets.querySelector('a[aria-current="page"]');
      if (ongletActif && ongletActif.scrollIntoView) {
        ongletActif.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
      }
      var limite = navOnglets.getBoundingClientRect();
      if (ongletActif) {
        var boite = ongletActif.getBoundingClientRect();
        if (boite.left < limite.left + 8) {
          navOnglets.scrollLeft -= Math.ceil(limite.left - boite.left) + 16;
        } else if (boite.right > limite.right - 8) {
          navOnglets.scrollLeft += Math.ceil(boite.right - limite.right) + 16;
        }
      }
      if (!navOnglets.dataset.debordeBranche) {
        navOnglets.dataset.debordeBranche = "1";
        navOnglets.addEventListener("scroll", afficherDebordement, { passive: true });
        window.addEventListener("resize", afficherDebordement);
      }
      afficherDebordement();
    }
    document.querySelectorAll("[data-cycle-organisme]").forEach(function (select) {
      if (select.dataset.branche) return;
      select.dataset.branche = "1";
      select.addEventListener("change", function () {
        if (select.form) select.form.requestSubmit();
      });
    });
  }

  /* Menu latéral repliable (grand écran) : le choix reste sur cet appareil. */
  function brancherMenu() {
    var cadre = document.querySelector(".cadre.avec-menu");
    var bouton = document.querySelector("[data-replier]");
    if (!cadre || !bouton || bouton.dataset.branche) return;
    bouton.dataset.branche = "1";
    bouton.hidden = false;
    function poser(replie) {
      cadre.classList.toggle("menu-replie", replie);
      bouton.setAttribute("aria-expanded", replie ? "false" : "true");
      bouton.textContent = replie ? "Afficher le menu" : "Réduire le menu";
    }
    var enregistre = null;
    try { enregistre = localStorage.getItem("unira-admin-menu"); } catch (e) { /* aucun stockage */ }
    poser(enregistre === "replie");
    bouton.addEventListener("click", function () {
      var replie = !cadre.classList.contains("menu-replie");
      try { localStorage.setItem("unira-admin-menu", replie ? "replie" : "ouvert"); } catch (e) { /* pour cette visite */ }
      poser(replie);
    });
  }

  /* Palette de commandes : Ctrl/⌘ + K, flèches, Entrée. Sans résultat, Entrée cherche dans les comptes. */
  function brancherPalette() {
    var dialogue = document.getElementById("palette");
    var saisie = document.getElementById("palette-saisie");
    var ouvrir = document.querySelector("[data-palette]");
    if (!dialogue || !saisie || typeof dialogue.showModal !== "function" || dialogue.dataset.branche) return;
    dialogue.dataset.branche = "1";
    if (ouvrir) ouvrir.hidden = false;
    var vide = dialogue.querySelector(".palette-vide");
    var options = Array.prototype.slice.call(dialogue.querySelectorAll("[role=option]"));
    var courant = 0;
    function visibles() { return options.filter(function (o) { return !o.hidden; }); }
    function marquer() {
      var liste = visibles();
      if (courant >= liste.length) courant = liste.length - 1;
      if (courant < 0) courant = 0;
      options.forEach(function (o) { o.setAttribute("aria-selected", "false"); });
      if (liste[courant]) {
        liste[courant].setAttribute("aria-selected", "true");
        liste[courant].id = "palette-choix";
        saisie.setAttribute("aria-activedescendant", "palette-choix");
        if (liste[courant].scrollIntoView) liste[courant].scrollIntoView({ block: "nearest" });
      } else {
        saisie.removeAttribute("aria-activedescendant");
      }
      options.forEach(function (o) { if (o.getAttribute("aria-selected") !== "true" && o.id === "palette-choix") o.removeAttribute("id"); });
      if (vide) vide.hidden = liste.length > 0;
    }
    function filtrer() {
      var texte = saisie.value.trim().toLocaleLowerCase("fr-CA");
      options.forEach(function (o) { o.hidden = Boolean(texte) && o.textContent.toLocaleLowerCase("fr-CA").indexOf(texte) === -1; });
      courant = 0;
      marquer();
    }
    function afficher() {
      saisie.value = "";
      filtrer();
      dialogue.showModal();
      saisie.focus();
    }
    function aller() {
      var choix = visibles()[courant];
      if (choix) { location.assign(choix.querySelector("a").getAttribute("href")); return; }
      var texte = saisie.value.trim();
      if (texte) location.assign("/admin?onglet=comptes&q=" + encodeURIComponent(texte.slice(0, 80)));
    }
    if (ouvrir) ouvrir.addEventListener("click", afficher);
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (dialogue.open) dialogue.close(); else afficher();
      }
    });
    saisie.addEventListener("input", filtrer);
    saisie.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); courant += 1; if (courant >= visibles().length) courant = 0; marquer(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); courant -= 1; if (courant < 0) courant = visibles().length - 1; marquer(); }
      else if (e.key === "Enter") { e.preventDefault(); aller(); }
      else if (e.key === "Escape") { e.preventDefault(); dialogue.close(); if (ouvrir) ouvrir.focus(); }
    });
    dialogue.addEventListener("click", function (e) {
      if (e.target === dialogue) dialogue.close();
    });
  }

  /* Sélection groupée : « tout sélectionner », nombre annoncé, confirmation impossible sans sélection. */
  function brancherGroupe() {
    var form = document.querySelector("[data-groupe]");
    if (!form || form.dataset.branche) return;
    var un = form.dataset.singulier || "élément";
    var des = form.dataset.pluriel || "éléments";
    form.dataset.branche = "1";
    var cases = Array.prototype.slice.call(document.querySelectorAll('input[name="ids"][form="' + form.id + '"]'));
    var tout = document.querySelector("[data-tout]");
    var annonce = form.querySelector("[data-selection]");
    var nombre = form.querySelector("[data-nombre]");
    var confirmer = form.querySelector(".confirmer-actions button.danger");
    function maj() {
      var n = cases.filter(function (c) { return c.checked; }).length;
      if (annonce) annonce.textContent = n ? n + " " + (n > 1 ? des + " sélectionnés" : un + " sélectionné") : "Aucun " + un + " sélectionné";
      if (nombre) nombre.textContent = n ? "à " + n + " " + (n > 1 ? des : un) : "à aucun " + un + " : cochez-en d’abord";
      if (confirmer) confirmer.disabled = n === 0;
      if (tout) {
        tout.checked = n > 0 && n === cases.length;
        tout.indeterminate = n > 0 && n < cases.length;
      }
    }
    if (tout) {
      if (tout.closest(".case-tout")) tout.closest(".case-tout").hidden = false;
      tout.addEventListener("change", function () {
        cases.forEach(function (c) { c.checked = tout.checked; });
        maj();
      });
    }
    cases.forEach(function (c) { c.addEventListener("change", maj); });
    maj();
  }

  function toutBrancher() {
    brancher();
    brancherGroupe();
    brancherMenu();
    brancherPalette();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", toutBrancher);
  else toutBrancher();
})();
