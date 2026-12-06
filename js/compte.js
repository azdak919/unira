/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Gérer votre compte : le mot de passe actuel et le nouveau sont dérivés ici (PBKDF2-SHA256) ;
   le serveur ne reçoit que les empreintes. */

import { ITERATIONS, deriver, selAleatoire } from "./derivation.js";

const LONGUEUR_MIN = 10;

function retour(form, texte) {
  const cible = form.querySelector("[data-retour]");
  if (cible) cible.textContent = texte;
}

function cache(form, nom, valeur) {
  let champ = form.querySelector(`input[data-derive="${nom}"]`);
  if (!champ) {
    champ = document.createElement("input");
    champ.type = "hidden";
    champ.name = nom;
    champ.dataset.derive = nom;
    form.append(champ);
  }
  champ.value = valeur;
}

async function preparer(form) {
  const actuel = form.querySelector("[data-mdp-actuel]");
  const nouveau = form.querySelector("[data-mdp-nouveau]");
  const confirmation = form.querySelector("[data-mdp-confirmation]");
  if (actuel) {
    if (!actuel.value) {
      retour(form, "Entrez votre mot de passe actuel.");
      return false;
    }
  }
  if (nouveau) {
    if ([...nouveau.value].length < LONGUEUR_MIN) {
      retour(form, `Le mot de passe doit compter au moins ${LONGUEUR_MIN} caractères.`);
      return false;
    }
    if ([...nouveau.value].length > 200) {
      retour(form, "Le mot de passe est trop long.");
      return false;
    }
    if (confirmation && nouveau.value !== confirmation.value) {
      retour(form, "Les deux mots de passe ne correspondent pas.");
      return false;
    }
  }
  retour(form, "Préparation…");
  if (actuel) {
    cache(form, "empreinte_actuelle", await deriver(actuel.value, form.dataset.sel));
    actuel.value = "";
    actuel.disabled = true;
  }
  if (nouveau) {
    const sel = selAleatoire();
    cache(form, "sel_nouveau", sel);
    cache(form, "empreinte_nouvelle", await deriver(nouveau.value, sel));
    cache(form, "iterations", String(ITERATIONS));
    nouveau.value = "";
    nouveau.disabled = true;
    if (confirmation) {
      confirmation.value = "";
      confirmation.disabled = true;
    }
  }
  form.submit();
  return true;
}

for (const form of document.querySelectorAll("form[data-derivation]")) {
  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    if (form.dataset.occupe === "oui") return;
    form.dataset.occupe = "oui";
    const bouton = form.querySelector("button[type=submit]");
    if (bouton) bouton.disabled = true;
    preparer(form).then((envoye) => {
      if (envoye) return;
      form.dataset.occupe = "";
      if (bouton) bouton.disabled = false;
    }).catch(() => {
      retour(form, "La préparation a échoué. Rechargez la page, puis réessayez.");
      form.dataset.occupe = "";
      if (bouton) bouton.disabled = false;
      for (const champ of form.querySelectorAll("input[type=password]")) champ.disabled = false;
    });
  });
}

// Code de secours : même champ, clavier adapté.
for (const bascule of document.querySelectorAll("[data-bascule-secours]")) {
  bascule.addEventListener("click", () => {
    const form = bascule.closest("form");
    const champ = form?.querySelector("[data-champ-code]");
    if (!champ) return;
    const secours = champ.dataset.mode !== "secours";
    champ.dataset.mode = secours ? "secours" : "totp";
    champ.setAttribute("inputmode", secours ? "text" : "numeric");
    champ.setAttribute("maxlength", secours ? "12" : "7");
    champ.removeAttribute("pattern");
    champ.value = "";
    const libelle = form.querySelector("[data-libelle-code]");
    if (libelle) libelle.textContent = secours ? "Code de secours" : "Code de vérification";
    bascule.textContent = secours ? "Utiliser le code de l’application" : "Utiliser un code de secours";
    champ.focus();
  });
}
