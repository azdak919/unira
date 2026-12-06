/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Bascule entre la connexion et la demande de compte.
   Le PBKDF2-SHA256 est calculé ici, pour laisser le serveur sous la limite de temps du forfait gratuit. */

import { ITERATIONS, deriver, selAleatoire } from "./derivation.js";
import { blocComplet, preparerBloc, redessiner } from "./double-facteur-ui.js";

function $(selecteur, racine = document) {
  return racine.querySelector(selecteur);
}

function zone(form, texte) {
  const cible = form.querySelector("[data-retour]");
  if (!cible) return;
  cible.textContent = texte;
}

function champCache(form, nom, valeur) {
  let champ = form.querySelector(`input[data-derive="${nom}"]`);
  if (!champ) {
    champ = document.createElement("input");
    champ.type = "hidden";
    champ.name = nom;
    champ.dataset.derive = nom;
    form.append(champ);
  }
  champ.value = valeur;
  champ.disabled = false;
}

function afficher(vue) {
  const demande = vue === "demande";
  const connexion = $("#panneau-connexion");
  const panneau = $("#panneau-demande");
  const ongletConnexion = $("#onglet-connexion");
  const ongletDemande = $("#onglet-demande");
  const titre = $("#titre-connexion");
  if (!connexion || !panneau) return;
  connexion.hidden = demande;
  panneau.hidden = !demande;
  ongletConnexion?.setAttribute("aria-selected", demande ? "false" : "true");
  ongletDemande?.setAttribute("aria-selected", demande ? "true" : "false");
  if (titre) titre.textContent = demande ? "Demander un compte" : "Connexion";
  const repli = $(".repli-identifiants");
  if (repli && demande) repli.open = true;
}

// Le widget résout le défi dès l’ouverture de la page, pendant la saisie.
// Si ce n’est pas fini au moment d’envoyer, on attend (au plus 60 secondes).
function attendreCaptcha(form, delaiMs = 60_000) {
  const champ = () => form.querySelector("input[name=altcha]")?.value ?? "";
  if (champ()) return Promise.resolve(true);
  const widget = form.querySelector("altcha-widget");
  if (!widget) return Promise.resolve(false);
  return new Promise((resolve) => {
    const fin = (ok) => {
      clearTimeout(minuterie);
      widget.removeEventListener("statechange", suivi);
      resolve(ok);
    };
    const suivi = (evenement) => {
      const etat = evenement.detail?.state;
      if (etat === "verified") fin(true);
      else if (etat === "error" || etat === "expired") fin(false);
    };
    const minuterie = setTimeout(() => fin(Boolean(champ())), delaiMs);
    widget.addEventListener("statechange", suivi);
    try {
      const etat = typeof widget.getState === "function" ? widget.getState() : "";
      if (etat !== "verifying" && typeof widget.verify === "function") widget.verify();
    } catch {
      /* le widget relancera lui-même ; la minuterie tranche */
    }
  });
}

async function preparerConnexion(form) {
  const identifiant = $("#identifiant-connexion", form).value;
  const mot = $("#mot-connexion", form).value;
  zone(form, "Vérification antirobot…");
  if (!(await attendreCaptcha(form))) {
    zone(form, "La vérification antirobot n’a pas abouti. Rechargez la page, puis réessayez.");
    return false;
  }
  // Administration : pas de sel de compte ; le mot de passe part par TLS et le serveur le compare.
  if (form.querySelector("input[name=espace]:checked")?.value === "admin") {
    zone(form, "");
    form.submit();
    return true;
  }
  zone(form, "Vérification du compte…");
  const reponse = await fetch(`/connexion/sel?identifiant=${encodeURIComponent(identifiant)}`, {
    headers: { Accept: "application/json" },
  });
  if (!reponse.ok) throw new Error("sel");
  const donnees = await reponse.json();
  if (donnees.demo === true) {
    zone(form, "");
    form.submit();
    return true;
  }
  if (Number(donnees.iterations) !== ITERATIONS || typeof donnees.sel !== "string") {
    throw new Error("sel");
  }
  zone(form, "Préparation du mot de passe…");
  const empreinte = await deriver(mot, donnees.sel);
  champCache(form, "empreinte", empreinte);
  champCache(form, "derivation", "pbkdf2");
  const champ = $("#mot-connexion", form);
  champ.value = "";
  champ.disabled = true;
  form.submit();
  return true;
}

async function preparerDemande(form) {
  const nom = $("#nom-demande", form).value.trim();
  const identifiant = $("#identifiant-demande", form).value.trim();
  const role = form.querySelector("[name=role]:checked")?.value;
  const mot = $("#mot-demande", form).value;
  const confirmation = $("#confirmation-demande", form).value;
  const altcha = form.querySelector("input[name=altcha]")?.value ?? "";
  if ([...nom].length < 1) {
    zone(form, "Le nom d’affichage est obligatoire.");
    return false;
  }
  if ([...identifiant].length < 3) {
    zone(form, "L’identifiant ou le courriel est obligatoire.");
    return false;
  }
  if (role !== "membre" && role !== "intervenant") {
    zone(form, "Choisissez le type d’accès demandé.");
    return false;
  }
  if ([...mot].length < 10) {
    zone(form, "Le mot de passe doit compter au moins 10 caractères.");
    return false;
  }
  if ([...mot].length > 200) {
    zone(form, "Le mot de passe est trop long.");
    return false;
  }
  if (mot !== confirmation) {
    zone(form, "Les deux mots de passe ne correspondent pas.");
    return false;
  }
  if (!altcha) {
    zone(form, "La vérification antirobot est requise.");
    return false;
  }
  if (role === "intervenant") {
    const bloc = form.querySelector("[data-df]");
    const probleme = bloc ? blocComplet(bloc) : "La double authentification est obligatoire.";
    if (probleme) {
      zone(form, probleme);
      return false;
    }
  }
  zone(form, "Préparation du mot de passe…");
  const sel = selAleatoire();
  const empreinte = await deriver(mot, sel);
  champCache(form, "sel", sel);
  champCache(form, "empreinte", empreinte);
  champCache(form, "iterations", String(ITERATIONS));
  const champMot = $("#mot-demande", form);
  const champConfirmation = $("#confirmation-demande", form);
  champMot.value = "";
  champMot.disabled = true;
  champConfirmation.value = "";
  champConfirmation.disabled = true;
  form.submit();
  return true;
}

// Double authentification : obligatoire hors usager, elle fait partie de la création du compte.
function brancherDoubleFacteurDemande(form) {
  if (!form) return;
  const bloc = form.querySelector("[data-df]");
  if (!bloc) return;
  const etiquette = () => $("#identifiant-demande", form)?.value.trim() || "";
  const maj = () => {
    const role = form.querySelector("[name=role]:checked")?.value;
    const visible = role === "intervenant";
    bloc.hidden = !visible;
    const champs = bloc.querySelectorAll("input");
    for (const champ of champs) champ.disabled = !visible;
    if (visible) {
      preparerBloc(bloc, etiquette).catch(() => zone(form, "Impossible de préparer la clé. Réessayez dans un instant."));
    }
  };
  for (const radio of form.querySelectorAll("[name=role]")) radio.addEventListener("change", maj);
  $("#identifiant-demande", form)?.addEventListener("input", () => redessiner(bloc));
  maj();
}

function brancher(form, preparer) {
  if (!form) return;
  form.addEventListener("submit", (evenement) => {
    if (form.dataset.occupe === "oui") {
      evenement.preventDefault();
      return;
    }
    evenement.preventDefault();
    evenement.stopPropagation();
    form.dataset.occupe = "oui";
    const bouton = form.querySelector("button[type=submit]");
    if (bouton) bouton.disabled = true;
    preparer(form).then((envoye) => {
      if (envoye) return;
      form.dataset.occupe = "";
      if (bouton) bouton.disabled = false;
    }).catch(() => {
      zone(form, "La préparation a échoué. Rechargez la page, puis réessayez.");
      form.dataset.occupe = "";
      if (bouton) bouton.disabled = false;
      for (const champ of form.querySelectorAll("input[type=password]")) champ.disabled = false;
    });
  }, true);
}

const ongletConnexion = $("#onglet-connexion");
const ongletDemande = $("#onglet-demande");
ongletConnexion?.addEventListener("click", () => afficher("connexion"));
ongletDemande?.addEventListener("click", () => afficher("demande"));
// Après « Quitter rapidement », l’onglet garde une marque qui renvoie vers /sortie/.
// Une nouvelle connexion volontaire la lève ; le serveur vérifie toujours les identifiants.
const CLE_SORTIE = "unira-sortie-rapide";
$("#formulaire-connexion")?.addEventListener("submit", () => {
  try { sessionStorage.removeItem(CLE_SORTIE); } catch { /* stockage indisponible : rien à lever */ }
}, true);
brancher($("#formulaire-connexion"), preparerConnexion);
brancher($("#formulaire-demande"), preparerDemande);
brancherDoubleFacteurDemande($("#formulaire-demande"));
