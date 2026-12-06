/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Pavé numérique de l’écran de déverrouillage : 6 chiffres, puis envoi automatique.
   Le clavier physique marche aussi ; sans JavaScript, le champ seul suffit. */

const formulaire = document.getElementById("formulaire-nip");
const champ = document.getElementById("nip");
const points = [...document.querySelectorAll(".points span")];

if (formulaire && champ) {
  document.documentElement.classList.add("js");
  let envoye = false;

  const peindre = () => {
    points.forEach((point, index) => point.classList.toggle("plein", index < champ.value.length));
  };

  const ajouter = (chiffre) => {
    if (envoye || champ.value.length >= 6) return;
    champ.value += chiffre;
    peindre();
    if (navigator.vibrate) navigator.vibrate(8);
    if (champ.value.length === 6) {
      envoye = true;
      // Laisse voir le sixième point avant d’envoyer.
      setTimeout(() => formulaire.requestSubmit(), 120);
    }
  };

  const effacer = () => {
    if (envoye) return;
    champ.value = champ.value.slice(0, -1);
    peindre();
  };

  document.querySelector(".pave")?.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("button");
    if (!bouton) return;
    if (bouton.hasAttribute("data-effacer")) effacer();
    else if (bouton.dataset.chiffre) ajouter(bouton.dataset.chiffre);
  });

  document.addEventListener("keydown", (evenement) => {
    if (evenement.target instanceof HTMLButtonElement && evenement.key === "Enter") return;
    if (/^[0-9]$/.test(evenement.key)) {
      evenement.preventDefault();
      ajouter(evenement.key);
    } else if (evenement.key === "Backspace") {
      evenement.preventDefault();
      effacer();
    }
  });

  // Le champ caché reste la source de vérité pour le lecteur d’écran et le clavier physique.
  // Il n’est plus type=password, pour ne pas ouvrir les gestionnaires de mots de passe.
  champ.addEventListener("input", () => {
    champ.value = champ.value.replace(/\D/g, "").slice(0, 6);
    peindre();
    if (champ.value.length === 6 && !envoye) {
      envoye = true;
      formulaire.requestSubmit();
    }
  });

  if (document.querySelector(".erreur")) {
    const rangee = document.querySelector(".points");
    rangee?.classList.add("secoue");
    if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
  }
  // Sur un écran tactile, le pavé suffit : pas de clavier du système par-dessus.
  if (matchMedia("(pointer: coarse)").matches) champ.blur();
  peindre();
}
