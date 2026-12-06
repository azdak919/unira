/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Page du lien de confirmation du courriel : le jeton est dans le fragment (#), que le navigateur
   n’envoie jamais au serveur. Il part par POST au clic sur Confirmer, puis le fragment est effacé. */

const formulaire = document.querySelector("#formulaire-confirmation");
const champ = formulaire?.querySelector("[data-jeton]");
const jeton = decodeURIComponent(location.hash.slice(1));
if (formulaire && champ) {
  if (/^[A-Za-z0-9_-]{43}$/.test(jeton)) {
    champ.value = jeton;
    history.replaceState(null, "", location.pathname);
    formulaire.addEventListener("submit", () => {
      formulaire.querySelector("button[type=submit]").disabled = true;
    });
  } else {
    formulaire.hidden = true;
    document.querySelector("[data-sans-jeton]")?.removeAttribute("hidden");
  }
}
