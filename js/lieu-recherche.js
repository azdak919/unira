/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Recherche d’un lieu (liste déroulante accessible, motif « combobox » de l’ARIA).
   Les recherches passent par /api/lieux (Unira), jamais directement chez Photon.
   En tapant : Photon seulement (suggestions). Entrée : recherche explicite (&valide=1), qui peut passer
   par Nominatim si Photon est en panne ; la politique de Nominatim interdit la recherche lettre par lettre.
   Le choix remplit les champs séparés ; la saisie à la main reste possible.
   Chargé au premier focus du champ « Chercher un lieu ». */

import { echapper } from "./texte.js";

const DELAI_FRAPPE_MS = 350;
const MINIMUM = 3;

function libelle(lieu) {
  return [lieu.nom, lieu.adresse, lieu.ville].filter(Boolean).join(", ");
}

/** Remplit Nom du lieu, Adresse, Ville et Code postal à partir d’une suggestion. */
export function remplirChamps(doc, prefixe, lieu) {
  ouvrirSaisieManuelle(doc, prefixe);
  const poser = (cle, valeur) => {
    const champ = doc.getElementById(`${prefixe}-${cle}`);
    if (champ) champ.value = valeur || "";
  };
  poser("nom", lieu.nom);
  poser("adresse", lieu.adresse);
  poser("ville", lieu.ville);
  poser("code", lieu.codePostal);
}

/** Version compacte : les champs détaillés sont repliés ; on les déplie quand il faut y écrire. */
export function ouvrirSaisieManuelle(doc, prefixe) {
  const details = doc.querySelector(`[data-lieu-champs="${prefixe}"] details.lieu-manuel`);
  if (details) details.open = true;
}

export function activerRecherche(doc, champ, saisieEnCours = false) {
  const prefixe = champ.dataset.lieuRecherche;
  const liste = doc.getElementById(`${prefixe}-suggestions`);
  const etat = doc.getElementById(`${prefixe}-etat`);
  const vue = doc.defaultView;
  if (!liste) return;
  let lieux = [];
  let actif = -1;
  let minuterie = 0;
  let controle = null;

  const fermer = () => {
    liste.hidden = true;
    champ.setAttribute("aria-expanded", "false");
    champ.removeAttribute("aria-activedescendant");
    actif = -1;
  };
  const marquer = (index) => {
    actif = index;
    for (const [i, option] of [...liste.children].entries()) option.setAttribute("aria-selected", i === index ? "true" : "false");
    if (index >= 0) {
      champ.setAttribute("aria-activedescendant", `${prefixe}-option-${index}`);
      liste.children[index]?.scrollIntoView?.({ block: "nearest" });
    } else champ.removeAttribute("aria-activedescendant");
  };
  const choisir = (index) => {
    const lieu = lieux[index];
    if (!lieu) return;
    remplirChamps(doc, prefixe, lieu);
    champ.value = "";
    fermer();
    // Annoncé au lecteur d’écran ; à l’écran, les champs remplis suffisent.
    if (etat) {
      etat.classList.add("sr-only");
      etat.textContent = `Lieu choisi : ${libelle(lieu)}`;
    }
    doc.getElementById(`${prefixe}-salle`)?.focus();
  };
  const montrer = () => {
    liste.innerHTML = lieux.map((lieu, i) => `<li role="option" id="${prefixe}-option-${i}" aria-selected="false" data-index="${i}"><strong>${echapper(lieu.nom || lieu.adresse || lieu.ville)}</strong><span class="meta">${echapper([lieu.nom ? lieu.adresse : "", lieu.ville, lieu.codePostal].filter(Boolean).join(", "))}</span></li>`).join("");
    const ouvert = lieux.length > 0;
    liste.hidden = !ouvert;
    champ.setAttribute("aria-expanded", ouvert ? "true" : "false");
    if (etat) etat.textContent = ouvert ? `${lieux.length} lieu${lieux.length > 1 ? "x" : ""} trouvé${lieux.length > 1 ? "s" : ""}` : "Aucun lieu trouvé.";
  };
  const chercher = async (valide = false) => {
    const q = champ.value.trim();
    etat?.classList.remove("sr-only");
    controle?.abort();
    if (q.length < MINIMUM) {
      lieux = [];
      fermer();
      if (etat) etat.textContent = "";
      return;
    }
    controle = new vue.AbortController();
    try {
      const reponse = await vue.fetch(`/api/lieux?q=${encodeURIComponent(q)}${valide ? "&valide=1" : ""}`, { credentials: "same-origin", signal: controle.signal });
      const donnees = await reponse.json().catch(() => ({}));
      if (!reponse.ok && donnees.valider && !valide) {
        // Suggestions indisponibles : la recherche se fait sur Entrée.
        lieux = [];
        fermer();
        if (etat) etat.textContent = "Appuie sur Entrée pour chercher.";
        return;
      }
      if (!reponse.ok) throw new Error(donnees.erreur || "indisponible");
      lieux = Array.isArray(donnees.lieux) ? donnees.lieux : [];
      montrer();
    } catch (erreur) {
      if (erreur?.name === "AbortError") return;
      lieux = [];
      fermer();
      if (etat) etat.textContent = "Recherche indisponible.";
      ouvrirSaisieManuelle(doc, prefixe);
    }
  };

  champ.addEventListener("input", () => {
    vue.clearTimeout(minuterie);
    minuterie = vue.setTimeout(chercher, DELAI_FRAPPE_MS);
  });
  champ.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" && lieux.length) {
      event.preventDefault();
      if (liste.hidden) montrer();
      marquer((actif + 1) % lieux.length);
    } else if (event.key === "ArrowUp" && lieux.length) {
      event.preventDefault();
      marquer(actif <= 0 ? lieux.length - 1 : actif - 1);
    } else if (event.key === "Enter" && !liste.hidden && actif >= 0) {
      event.preventDefault();
      choisir(actif);
    } else if (event.key === "Enter" && champ.value.trim().length >= MINIMUM) {
      // Entrée dans la recherche cherche, sans envoyer le formulaire.
      event.preventDefault();
      vue.clearTimeout(minuterie);
      chercher(true);
    } else if (event.key === "Escape" && !liste.hidden) {
      // Échap ferme la liste d’abord, pas la fenêtre.
      event.preventDefault();
      event.stopPropagation();
      fermer();
    }
  });
  liste.addEventListener("mousedown", (event) => event.preventDefault());
  liste.addEventListener("click", (event) => {
    const option = event.target.closest("[data-index]");
    if (option) choisir(Number(option.dataset.index));
  });
  champ.addEventListener("blur", () => vue.setTimeout(fermer, 150));
  if (saisieEnCours) chercher();
}
