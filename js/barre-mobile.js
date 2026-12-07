/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Navigation du téléphone, comme une application :
   - une barre d’onglets en bas (4 outils + « Plus »), à portée du pouce ;
   - « Plus » ouvre un panneau avec toutes les applis en grille et les réglages ;
   - un bouton Retour dans l’en-tête quand on est plus loin qu’un onglet, et, dans l’application
     installée, un glissement depuis le bord gauche ;
   - toucher l’onglet actif remonte en haut de l’écran.
   Sur un grand écran, rien ne change : la barre latérale reste. */

import { echapper } from "./texte.js";

// Ordre de priorité des onglets du bas ; les autres vont dans « Plus ».
export const ONGLETS_PRINCIPAUX = {
  membre: ["accueil", "courriel", "textos", "telephone"],
  // Dossier ouvert : Usagers (pour changer), puis le dossier, son agenda et son courrier.
  intervenant: ["tableau", "dossier", "agenda", "papiers"],
};

const LIBELLES_COURTS = {
  accueil: "Accueil",
  courriel: "Courriel",
  textos: "Textos",
  telephone: "Téléphone",
  papiers: "Documents",
  tableau: "Usagers",
  parcours: "Parcours",
  agenda: "Agenda",
  demarches: "Démarches",
  actions: "Actions",
  perte: "Perte ou vol",
  formulaires: "Formulaires",
  acces: "Accès",
  ressources: "Ressources",
  support: "Support",
};

export function libelleCourt(vue, libelle) {
  return LIBELLES_COURTS[vue] || libelle;
}

/** Sépare les outils en onglets du bas (au plus 4) et en reste, pour « Plus ». */
export function repartirOnglets(role, elements) {
  const ordre = ONGLETS_PRINCIPAUX[role] || [];
  const principaux = ordre.map((vue) => elements.find((element) => element.vue === vue)).filter(Boolean);
  for (const element of elements) {
    if (principaux.length >= 4) break;
    if (!principaux.includes(element)) principaux.push(element);
  }
  const reste = elements.filter((element) => !principaux.includes(element));
  return { principaux: principaux.slice(0, 4), reste };
}

/** Le bouton Retour apparaît dès qu’on n’est pas sur la racine d’un outil. */
// Onglets frères d’un outil : ils sont au même niveau que la racine, donc sans bouton Retour.
// Le Téléphone : Récents (la racine), Contacts et Boîte vocale ; Clavier et Mon numéro sont plus loin.
const ONGLETS_FRERES = ["#/membre/messages/telephone/contacts", "#/membre/messages/telephone/boite-vocale"];

export function estRacine(hash, elements) {
  const propre = String(hash || "").replace(/\/+$/, "");
  return ONGLETS_FRERES.includes(propre) || elements.some((element) => propre === `#/${element.role}/${element.chemin}`);
}

/** Destination de Retour quand l’historique de l’application est vide : l’outil parent. */
export function parentDe(hash, elements) {
  const propre = String(hash || "").replace(/\/+$/, "");
  const parent = elements
    .filter((element) => propre.startsWith(`#/${element.role}/${element.chemin.split("/")[0]}`))
    .sort((a, b) => b.chemin.length - a.chemin.length)[0];
  if (parent && propre !== `#/${parent.role}/${parent.chemin}`) return `#/${parent.role}/${parent.chemin}`;
  return elements[0] ? `#/${elements[0].role}/${elements[0].chemin}` : "#/";
}

function badge(element, classe = "onglet-badge") {
  if (!element.attente) return "";
  return `<span class="${classe}">${element.attente}<span class="sr-only">${echapper(element.etiquette)}</span></span>`;
}

export function htmlBarre({ principaux, reste }, icone) {
  const onglets = principaux.map((element) => {
    const actuel = element.actuel ? ' aria-current="page"' : "";
    return `<a class="onglet" href="#/${element.role}/${element.chemin}"${actuel} data-onglet="${echapper(element.vue)}">
      <span class="onglet-icone">${icone(element.symbole)}${badge(element)}</span>
      <span class="onglet-libelle">${echapper(libelleCourt(element.vue, element.libelle))}</span>
    </a>`;
  }).join("");
  const resteActif = reste.some((element) => element.actuel);
  const resteAttente = reste.some((element) => element.attente);
  return `${onglets}<button type="button" class="onglet" id="ouvrir-plus" aria-haspopup="dialog" aria-controls="feuille-plus"${resteActif ? ' data-actif="1"' : ""}>
      <span class="onglet-icone"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="18" cy="6" r="1.6"/><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>${resteAttente ? '<span class="onglet-point"><span class="sr-only">Du nouveau dans Plus</span></span>' : ""}</span>
      <span class="onglet-libelle">Plus</span>
    </button>`;
}

export function htmlGrille(elements, icone) {
  let groupe = "";
  return elements.map((element) => {
    const actuel = element.actuel ? ' aria-current="page"' : "";
    // Dossier de l’usager, puis organisme : un titre de section à chaque changement de groupe.
    const titre = element.groupe && element.groupe !== groupe
      ? `<p class="appli-groupe${element.dossier ? " appli-groupe-dossier" : ""}">${element.dossier ? icone("personnes") : icone("organisme")}<span>${echapper(element.groupe)}</span></p>`
      : "";
    groupe = element.groupe || groupe;
    return `${titre}<a class="appli" href="#/${element.role}/${element.chemin}"${actuel}>
      <span class="appli-icone">${icone(element.symbole)}${badge(element, "appli-badge")}</span>
      <span class="appli-nom">${echapper(libelleCourt(element.vue, element.libelle))}</span>
    </a>`;
  }).join("");
}

/* ---------- Comportements (une seule fois) ---------- */

let directionSuivante = "";
let elementsCourants = [];
let dernierHash = null;
let profondeur = 0;

export function demarrerBarreMobile({ reduitMouvement = () => false } = {}) {
  const feuille = document.getElementById("feuille-plus");
  const barre = document.getElementById("barre-onglets");

  barre?.addEventListener("click", (evenement) => {
    if (evenement.target.closest("#ouvrir-plus")) {
      ouvrirFeuille();
      return;
    }
    const onglet = evenement.target.closest("a.onglet");
    if (onglet?.getAttribute("aria-current") === "page" && onglet.getAttribute("href") === location.hash) {
      // Toucher l’onglet actif : retour en haut, comme sur un téléphone.
      evenement.preventDefault();
      window.scrollTo({ top: 0, behavior: reduitMouvement() ? "auto" : "smooth" });
    }
    directionSuivante = "onglet";
  });

  feuille?.addEventListener("click", (evenement) => {
    if (evenement.target === feuille || evenement.target.closest("[data-fermer-feuille]")) {
      fermerFeuille();
      return;
    }
    if (evenement.target.closest("a.appli")) {
      directionSuivante = "onglet";
      fermerFeuille();
      return;
    }
    // Réglages : on ferme le panneau, puis le vrai bouton (caché sur téléphone) fait le travail.
    const relais = evenement.target.closest("[data-relais]");
    if (relais) {
      fermerFeuille();
      document.getElementById(relais.dataset.relais)?.click();
      return;
    }
    if (evenement.target.closest("[data-basculer], [data-deconnecter], .pied-licence a")) fermerFeuille();
  });
  glisserPourFermer(feuille);

  document.getElementById("retour-ecran")?.addEventListener("click", () => revenir());

  // Application installée : glisser depuis le bord gauche revient en arrière.
  let depart = null;
  window.addEventListener("touchstart", (evenement) => {
    const toucher = evenement.touches[0];
    depart = document.documentElement.classList.contains("appli") && toucher.clientX < 24
      ? { x: toucher.clientX, y: toucher.clientY }
      : null;
  }, { passive: true });
  window.addEventListener("touchend", (evenement) => {
    if (!depart) return;
    const toucher = evenement.changedTouches[0];
    const dx = toucher.clientX - depart.x;
    const dy = Math.abs(toucher.clientY - depart.y);
    depart = null;
    if (dx > 80 && dy < 60 && !document.getElementById("retour-ecran")?.hidden) revenir();
  }, { passive: true });

  // Clavier du téléphone ouvert : la barre du bas s’efface pour laisser la place à la saisie.
  document.addEventListener("focusin", (evenement) => {
    // Le pavé du téléphone n’ouvre pas le clavier de l’appareil : la barre du bas reste là.
    if (evenement.target.closest?.(".tel-clavier")) return;
    if (evenement.target.matches?.("input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable]")) {
      document.documentElement.classList.add("saisie-active");
    }
  });
  document.addEventListener("focusout", () => {
    requestAnimationFrame(() => {
      if (!document.activeElement?.matches?.("input, textarea, select, [contenteditable]")) {
        document.documentElement.classList.remove("saisie-active");
      }
    });
  });
}

function revenir() {
  directionSuivante = "retour";
  if (Number.isInteger(history.state?.profondeur) && history.state.profondeur > 0) {
    history.back();
    return;
  }
  location.hash = parentDe(location.hash, elementsCourants);
}

export function ouvrirFeuille() {
  const feuille = document.getElementById("feuille-plus");
  if (!feuille || feuille.open) return;
  feuille.showModal();
  feuille.querySelector(".appli[aria-current='page'], .appli")?.focus({ preventScroll: true });
}

export function fermerFeuille() {
  const feuille = document.getElementById("feuille-plus");
  if (feuille?.open) feuille.close();
}

function glisserPourFermer(feuille) {
  if (!feuille) return;
  let debut = null;
  feuille.addEventListener("touchstart", (evenement) => {
    const surPoignee = evenement.target.closest(".feuille-poignee, .feuille-entete");
    debut = surPoignee || feuille.scrollTop <= 0 ? evenement.touches[0].clientY : null;
  }, { passive: true });
  feuille.addEventListener("touchmove", (evenement) => {
    if (debut == null) return;
    const dy = Math.max(0, evenement.touches[0].clientY - debut);
    feuille.style.transform = dy ? `translateY(${dy}px)` : "";
  }, { passive: true });
  feuille.addEventListener("touchend", (evenement) => {
    if (debut == null) return;
    const dy = evenement.changedTouches[0].clientY - debut;
    debut = null;
    feuille.style.transform = "";
    if (dy > 90) fermerFeuille();
  }, { passive: true });
}

/** Rend la barre, la grille de « Plus » et le bouton Retour pour la route affichée. */
export function rendreBarreMobile(role, elements, icone, { retourForce = false } = {}) {
  elementsCourants = elements;
  const repartis = repartirOnglets(role, elements);
  const barre = document.getElementById("barre-onglets");
  if (barre) barre.innerHTML = htmlBarre(repartis, icone);
  const grille = document.getElementById("grille-applis");
  if (grille) grille.innerHTML = htmlGrille(elements, icone);
  const retour = document.getElementById("retour-ecran");
  if (retour) retour.hidden = estRacine(location.hash, elements) && !retourForce;
  // Entrée d’écran, seulement quand l’écran change (pas à chaque mise à jour) :
  // plus loin glisse depuis la droite, Retour depuis la gauche ; un onglet, sans effet.
  // Profondeur dans l’application, gardée dans l’historique : Retour (le nôtre ou celui du
  // téléphone) sait s’il reste un écran derrière, et dans quel sens animer.
  const main = document.getElementById("admin-main");
  const change = dernierHash !== null && dernierHash !== location.hash;
  const etat = history.state && typeof history.state === "object" ? history.state : {};
  let sens = directionSuivante === "onglet" ? "onglet" : "avant";
  if (Number.isInteger(etat.profondeur)) {
    if (change && etat.profondeur < profondeur) sens = "retour";
    profondeur = etat.profondeur;
  } else {
    profondeur = dernierHash === null ? 0 : profondeur + 1;
    try { history.replaceState({ ...etat, profondeur }, ""); } catch { /* sans historique : Retour mène au parent */ }
  }
  dernierHash = location.hash;
  if (main && change) {
    main.classList.remove("entree-avant", "entree-retour");
    if (sens !== "onglet") {
      void main.offsetWidth;
      main.classList.add(sens === "retour" ? "entree-retour" : "entree-avant");
    }
  }
  directionSuivante = "";
}
