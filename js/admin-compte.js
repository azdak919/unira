/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Fiche de compte (administration) : validation en direct avec les règles du serveur.
   Le serveur reste l’autorité : il revalide et renvoie ses erreurs champ par champ. */

import { validerModificationCompte } from "./regles-compte-admin.js";

const form = document.querySelector("form[data-modifier]");
if (form) {
  const courrielRequis = form.dataset.courrielRequis === "1";
  const touches = new Set();
  const lire = () => Object.fromEntries(["prenom", "nom_famille", "identifiant"].map((nom) => [nom, form.elements[nom]?.value ?? ""]));
  const montrer = (erreurs, tous = false) => {
    for (const nom of ["prenom", "nom_famille", "identifiant"]) {
      const champ = form.elements[nom];
      const zone = document.getElementById(`erreur-${nom}`);
      if (!champ || !zone) continue;
      const message = (tous || touches.has(nom)) ? erreurs[nom] : "";
      zone.textContent = message || "";
      zone.hidden = !message;
      if (message) {
        champ.setAttribute("aria-invalid", "true");
        champ.setAttribute("aria-describedby", zone.id);
      } else {
        champ.removeAttribute("aria-invalid");
        champ.removeAttribute("aria-describedby");
      }
    }
  };
  form.addEventListener("input", (evenement) => {
    if (evenement.target?.name) touches.add(evenement.target.name);
    montrer(validerModificationCompte(lire(), { courrielRequis }).erreurs);
  });
  form.addEventListener("submit", (evenement) => {
    const { erreurs } = validerModificationCompte(lire(), { courrielRequis });
    if (Object.keys(erreurs).length) {
      evenement.preventDefault();
      montrer(erreurs, true);
      form.elements[Object.keys(erreurs)[0]]?.focus();
      return;
    }
    form.querySelector("button[type=submit]").disabled = true;
  });
}
