/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Bascule entre la connexion et la demande de compte.
   Le PBKDF2-SHA256 est calculé ici, pour laisser le serveur sous la limite de temps du forfait gratuit. */

import { ITERATIONS, deriver, selAleatoire } from "./derivation.js";
import { MESSAGES_NAISSANCE, lireNaissance, partieNomValide as partieNom } from "./identite-demande.js";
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

const MOTIF_COURRIEL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/* Assistant de demande de compte : une action par écran (Suivant, Retour), progression discrète,
   double authentification en dernier (tous sauf usager). Les saisies restent dans la page : revenir
   en arrière ne perd rien. Chaque étape est validée avant de passer à la suivante. */
function creerAssistant(form) {
  const sections = [...form.querySelectorAll(".etape[data-etape]")];
  const bloc = form.querySelector("[data-df]");
  const progression = form.querySelector(".progression");
  const precedent = form.querySelector("[data-precedent]");
  const suivant = form.querySelector("[data-suivant]");
  const envoyer = form.querySelector("[data-envoyer]");
  const role = () => form.querySelector("[name=role]:checked")?.value || "";
  const avecDf = () => role() === "intervenant";
  // Date de naissance : usager seulement ; case d’âge : intervenant seulement ; double authentification : tous sauf usager.
  const actives = () => sections.filter((section) => {
    if (bloc?.contains(section)) return avecDf();
    if ("usager" in section.dataset) return role() === "membre";
    if ("intervenant" in section.dataset) return role() === "intervenant";
    return true;
  });
  const etiquette = () => $("#identifiant-demande", form)?.value.trim() || "";
  let courante = form.dataset.etapeInitiale || "nom";
  let captchaLe = 0;

  const champ = (selecteur) => form.querySelector(selecteur);
  const erreur = (texte, cible) => ({ texte, cible });
  const VALIDER = {
    nom() {
      if (!partieNom(champ("#prenom-demande").value)) return erreur("Entrez votre prénom, en lettres.", "#prenom-demande");
      if (!partieNom(champ("#nom-famille-demande").value)) return erreur("Entrez votre nom de famille, en lettres.", "#nom-famille-demande");
      return null;
    },
    type() {
      if (role() !== "membre" && role() !== "intervenant") return erreur("Choisissez le type d’accès.", "[name=role]");
      return null;
    },
    naissance() {
      const { erreur: code } = lireNaissance({
        jour: champ("#naissance-jour").value,
        mois: champ("#naissance-mois").value,
        annee: champ("#naissance-annee").value,
      });
      if (!code) return null;
      const cible = !champ("#naissance-jour").value.trim() ? "#naissance-jour"
        : !champ("#naissance-mois").value ? "#naissance-mois"
        : code === "invalide" ? "#naissance-jour" : "#naissance-annee";
      return erreur(MESSAGES_NAISSANCE[code], cible);
    },
    age() {
      if (!champ("#age14-demande").checked) return erreur(MESSAGES_NAISSANCE.age, "#age14-demande");
      return null;
    },
    identifiant() {
      const valeur = champ("#identifiant-demande").value.trim().toLowerCase();
      if (avecDf()) {
        if (valeur.length > 120 || !MOTIF_COURRIEL.test(valeur)) return erreur("Entrez un courriel valide.", "#identifiant-demande");
        return null;
      }
      if (!/^[a-z0-9._+@-]{3,120}$/.test(valeur)) return erreur("Au moins 3 caractères : lettres, chiffres, . _ + @ ou -.", "#identifiant-demande");
      return null;
    },
    mot() {
      const mot = champ("#mot-demande").value;
      if ([...mot].length < 10) return erreur("Le mot de passe doit compter au moins 10 caractères.", "#mot-demande");
      if ([...mot].length > 200) return erreur("Le mot de passe est trop long.", "#mot-demande");
      if (mot !== champ("#confirmation-demande").value) return erreur("Les deux mots de passe ne correspondent pas.", "#confirmation-demande");
      return null;
    },
    motif() {
      return null;
    },
    qr() {
      if (!champ("[data-df-jeton]")?.value) return erreur("La clé n’est pas prête. Réessayez dans un instant.", "[data-df-copier-cle]");
      return null;
    },
    codes() {
      if (!champ("[data-df-conserve]")?.checked) return erreur("Confirmez que vous avez conservé les codes de secours.", "[data-df-conserve]");
      return null;
    },
    code() {
      const code = String(champ("[data-df-code]")?.value ?? "").replace(/\s+/g, "");
      if (!/^[0-9]{6}$/.test(code)) return erreur("Entrez le code à 6 chiffres affiché par l’application.", "[data-df-code]");
      return null;
    },
  };

  function nettoyer() {
    zone(form, "");
    for (const invalide of form.querySelectorAll("[aria-invalid=true]")) invalide.removeAttribute("aria-invalid");
  }

  function signaler(probleme) {
    zone(form, probleme.texte);
    const cible = form.querySelector(probleme.cible);
    if (cible) {
      cible.setAttribute("aria-invalid", "true");
      cible.focus();
    }
  }

  // Libellés de l’identifiant : un courriel pour tous sauf usager.
  function majIdentifiant() {
    const courriel = avecDf();
    const titre = form.querySelector("[data-titre-identifiant]");
    const libelle = form.querySelector("[data-libelle-identifiant]");
    const entree = champ("#identifiant-demande");
    if (titre) titre.textContent = courriel ? "Votre courriel" : "Votre identifiant";
    if (libelle) libelle.textContent = courriel ? "Courriel" : "Identifiant ou courriel";
    if (entree) entree.type = courriel ? "email" : "text";
    // Intervenant : la date de naissance n’est pas envoyée.
    for (const entreeNaissance of form.querySelectorAll("[data-usager] input, [data-usager] select")) entreeNaissance.disabled = courriel;
    for (const entreeAge of form.querySelectorAll("[data-intervenant] input")) entreeAge.disabled = !courriel;
    if (bloc) {
      bloc.hidden = !courriel;
      for (const entreeDf of bloc.querySelectorAll("input")) entreeDf.disabled = !courriel;
    }
  }

  function verifierCaptcha() {
    const widget = form.querySelector("altcha-widget");
    if (!widget || typeof widget.verify !== "function") return;
    // Le défi expire après 5 minutes : on en résout un neuf à l’arrivée sur la dernière étape.
    if (captchaLe && Date.now() - captchaLe < 4 * 60_000) return;
    try {
      if (captchaLe && typeof widget.reset === "function") widget.reset();
      widget.verify();
    } catch {
      /* attendreCaptcha tranchera à l’envoi */
    }
  }
  form.querySelector("altcha-widget")?.addEventListener("statechange", (evenement) => {
    if (evenement.detail?.state === "verified") captchaLe = Date.now();
  });

  function montrer(nom, { focus = true } = {}) {
    const liste = actives();
    let rang = liste.findIndex((section) => section.dataset.etape === nom);
    if (rang < 0) rang = 0;
    courante = liste[rang].dataset.etape;
    for (const section of sections) section.hidden = section !== liste[rang];
    const derniere = rang === liste.length - 1;
    if (precedent) precedent.hidden = rang === 0;
    if (suivant) suivant.hidden = derniere;
    if (envoyer) envoyer.hidden = !derniere;
    if (progression) {
      progression.hidden = false;
      progression.setAttribute("aria-valuemax", String(liste.length));
      progression.setAttribute("aria-valuenow", String(rang + 1));
      progression.setAttribute("aria-valuetext", `Étape ${rang + 1} sur ${liste.length}`);
      progression.style.setProperty("--avance", `${((rang + 1) / liste.length) * 100}%`);
    }
    if (courante === "qr" && bloc) {
      preparerBloc(bloc, etiquette).then(() => redessiner(bloc)).catch(() => zone(form, "Impossible de préparer la clé. Réessayez dans un instant."));
    }
    if (derniere) verifierCaptcha();
    if (focus) {
      liste[rang].querySelector("h2")?.focus({ preventScroll: true });
      const haut = form.getBoundingClientRect().top;
      if (haut < 0) window.scrollBy({ top: haut - 16, behavior: "instant" });
    }
  }

  function rangCourant() {
    return actives().findIndex((section) => section.dataset.etape === courante);
  }

  // Code à 6 chiffres : vérifié par le serveur avant d’afficher les codes de secours.
  const preuve = () => champ("[data-df-preuve]");
  let codeVerifie = "";
  let enVerification = false;
  async function verifierCodeDf() {
    const code = String(champ("[data-df-code]")?.value ?? "").replace(/\s+/g, "");
    if (preuve()?.value && code === codeVerifie) return null;
    if (preuve()) preuve().value = "";
    const corps = new FormData();
    corps.set("jeton_2fa", champ("[data-df-jeton]")?.value || "");
    corps.set("code_2fa", code);
    try {
      const reponse = await fetch("/connexion/2fa/verifier", { method: "POST", body: corps, headers: { Accept: "application/json" }, cache: "no-store" });
      const donnees = await reponse.json().catch(() => ({}));
      if (reponse.ok && donnees.preuve) {
        preuve().value = donnees.preuve;
        codeVerifie = code;
        return null;
      }
      if (reponse.status === 429) return erreur("Trop d’essais. Attendez quelques minutes, puis réessayez.", "[data-df-code]");
      return erreur("Ce code n’est pas le bon. Entrez le code affiché maintenant dans l’application.", "[data-df-code]");
    } catch {
      return erreur("Impossible de vérifier le code. Vérifiez votre connexion, puis réessayez.", "[data-df-code]");
    }
  }

  async function avancer() {
    if (enVerification) return false;
    nettoyer();
    let probleme = VALIDER[courante]?.();
    if (!probleme && courante === "code") {
      enVerification = true;
      if (suivant) suivant.disabled = true;
      zone(form, "Vérification du code…");
      try {
        probleme = await verifierCodeDf();
      } finally {
        enVerification = false;
        if (suivant) suivant.disabled = false;
        zone(form, "");
      }
    }
    if (probleme) {
      signaler(probleme);
      return false;
    }
    const liste = actives();
    const rang = rangCourant();
    if (rang < liste.length - 1) montrer(liste[rang + 1].dataset.etape);
    return true;
  }

  function reculer() {
    nettoyer();
    const liste = actives();
    const rang = rangCourant();
    if (rang > 0) montrer(liste[rang - 1].dataset.etape);
  }

  /** Avant l’envoi : toutes les étapes, dans l’ordre. Ouvre la première qui pose problème. */
  function validerTout() {
    nettoyer();
    for (const section of actives()) {
      const probleme = VALIDER[section.dataset.etape]?.();
      if (probleme) {
        montrer(section.dataset.etape, { focus: false });
        signaler(probleme);
        return false;
      }
    }
    // Les codes de secours ne s’affichent qu’après un code vérifié : sans preuve, on revient au code.
    if (avecDf() && !preuve()?.value) {
      montrer("code", { focus: false });
      signaler(erreur("Entrez de nouveau le code à 6 chiffres.", "[data-df-code]"));
      return false;
    }
    return true;
  }

  const estDerniere = () => rangCourant() === actives().length - 1;

  suivant?.addEventListener("click", avancer);
  precedent?.addEventListener("click", reculer);
  for (const radio of form.querySelectorAll("[name=role]")) radio.addEventListener("change", () => {
    majIdentifiant();
    montrer(courante, { focus: false });
  });
  champ("#identifiant-demande")?.addEventListener("input", () => redessiner(bloc));
  // Une saisie corrigée efface le message de l’étape.
  const effacer = (evenement) => {
    if (!evenement.target.matches?.("input, textarea")) return;
    evenement.target.removeAttribute("aria-invalid");
    const cible = form.querySelector("[data-retour]");
    if (cible?.textContent) zone(form, "");
  };
  form.addEventListener("input", effacer);
  form.addEventListener("change", effacer);
  // Entrée dans un champ : passe à l’étape suivante, sauf à la dernière (envoi).
  form.addEventListener("submit", (evenement) => {
    if (estDerniere()) return;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
    avancer();
  }, true);

  majIdentifiant();
  montrer(courante, { focus: false });
  return { validerTout, avecDf };
}

async function preparerDemande(form) {
  const assistant = form._assistant;
  if (assistant && !assistant.validerTout()) return false;
  zone(form, "Vérification antirobot…");
  if (!(await attendreCaptcha(form))) {
    zone(form, "La vérification antirobot n’a pas abouti. Rechargez la page, puis réessayez.");
    return false;
  }
  if (assistant?.avecDf()) {
    const bloc = form.querySelector("[data-df]");
    const probleme = bloc ? blocComplet(bloc) : "La double authentification est obligatoire.";
    if (probleme) {
      zone(form, probleme);
      return false;
    }
  }
  const mot = $("#mot-demande", form).value;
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
const formulaireDemande = $("#formulaire-demande");
// L’assistant passe avant l’envoi : Entrée avance d’une étape tant que ce n’est pas la dernière.
if (formulaireDemande) formulaireDemande._assistant = creerAssistant(formulaireDemande);
brancher(formulaireDemande, preparerDemande);
