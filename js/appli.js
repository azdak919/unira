/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Application installée (PWA) :
   - inscrit le service worker (aucune donnée en cache : voir /sw.js) ;
   - après la première connexion par mot de passe, demande un NIP à 6 chiffres pour ce téléphone ;
   - verrouille Unira quand on y revient après plus d’une minute ailleurs ;
   - Changer mon NIP, Verrouiller maintenant, Oublier ce téléphone (dans « Plus »).
   Le serveur fait foi (/appareil, /appareil/nip, /appareil/deverrouiller). Dans une copie locale
   sans serveur, rien de tout cela ne s’active. */

export const VERROU_APRES_MS = 60 * 1000;

// Même règle que le serveur (functions/lib/appareil.js), pour répondre tout de suite ;
// le serveur revérifie toujours.
const COURANTS = new Set(["123456", "654321", "123123", "112233", "121212", "101010", "696969", "159753", "147258", "000000", "111111", "123321", "520520", "666666", "131313", "789456", "456789", "987654"]);

export function nipTropSimpleClient(nip) {
  if (!/^[0-9]{6}$/.test(nip)) return true;
  if (COURANTS.has(nip)) return true;
  if (/^(\d)\1{5}$/.test(nip)) return true;
  const chiffres = [...nip].map(Number);
  const pas = chiffres[1] - chiffres[0];
  if (Math.abs(pas) === 1 && chiffres.every((c, i) => i === 0 || c - chiffres[i - 1] === pas)) return true;
  return /^(\d\d)\1\1$/.test(nip) || /^(\d\d\d)\1$/.test(nip);
}

export function estAppliInstallee() {
  return document.documentElement.classList.contains("appli");
}

/** Destination après une fermeture de session : dans l’application, l’écran du NIP. */
export function destinationFermeture(raison = "") {
  if (!estAppliInstallee()) return "";
  return raison ? `/app/?raison=${raison}` : "/app/";
}

async function lireAppareil() {
  try {
    const reponse = await fetch("/appareil", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    if (!reponse.ok) return null;
    const donnees = await reponse.json();
    return typeof donnees?.nip === "boolean" ? donnees : null;
  } catch {
    return null;
  }
}

export function demarrerAppli({ toast = () => {}, avantDeconnexion = () => {} } = {}) {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => { /* l’application marche sans */ });
  }
  if (!estAppliInstallee()) return;

  const dialogue = document.getElementById("nip-creation");
  const formulaire = document.getElementById("nip-creation-form");
  const champ = document.getElementById("nip-creation-champ");
  const titre = document.getElementById("nip-creation-titre");
  const texte = document.getElementById("nip-creation-texte");
  const erreur = document.getElementById("nip-creation-erreur");
  const annuler = document.getElementById("nip-creation-annuler");
  const points = [...(dialogue?.querySelectorAll(".points span") || [])];
  let etape = "choisir";
  let premier = "";
  let obligatoire = true;
  let aNip = false;
  let envoi = false;

  const peindre = () => points.forEach((point, index) => point.classList.toggle("plein", index < champ.value.length));
  const montrerErreur = (message) => {
    erreur.textContent = message;
    erreur.hidden = !message;
    if (message) {
      dialogue.querySelector(".points")?.classList.remove("secoue");
      void dialogue.offsetWidth;
      dialogue.querySelector(".points")?.classList.add("secoue");
    }
  };
  const allerA = (nouvelle) => {
    etape = nouvelle;
    champ.value = "";
    peindre();
    titre.textContent = etape === "choisir" ? (obligatoire ? "Choisissez un NIP" : "Nouveau NIP") : "Confirmez le NIP";
    texte.textContent = etape === "choisir"
      ? "6 chiffres pour rouvrir Unira sur ce téléphone, sans votre mot de passe."
      : "Entrez les mêmes 6 chiffres une deuxième fois.";
  };

  const ouvrir = (estObligatoire) => {
    obligatoire = estObligatoire;
    annuler.textContent = obligatoire ? "Se déconnecter" : "Annuler";
    premier = "";
    montrerErreur("");
    allerA("choisir");
    if (!dialogue.open) dialogue.showModal();
    if (!matchMedia("(pointer: coarse)").matches) champ.focus();
  };

  const terminer = async () => {
    const nip = champ.value;
    if (etape === "choisir") {
      if (nipTropSimpleClient(nip)) {
        montrerErreur("Ce NIP est trop facile à deviner. Évitez les suites (123456), les répétitions (111111, 121212) et les dates connues.");
        allerA("choisir");
        return;
      }
      premier = nip;
      montrerErreur("");
      allerA("confirmer");
      return;
    }
    if (nip !== premier) {
      montrerErreur("Les deux NIP ne sont pas pareils. Recommencez.");
      allerA("choisir");
      return;
    }
    envoi = true;
    try {
      const reponse = await fetch("/appareil/nip", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ nip: premier, confirmation: nip }),
      });
      const donnees = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        montrerErreur(donnees?.erreur || "Le NIP n’a pas pu être enregistré. Réessayez.");
        allerA("choisir");
        return;
      }
      aNip = true;
      dialogue.close();
      toast(obligatoire ? "NIP enregistré. Il rouvrira Unira sur ce téléphone pendant 30 jours." : "NIP changé.");
    } catch {
      montrerErreur("Pas de connexion. Réessayez.");
      allerA("choisir");
    } finally {
      envoi = false;
    }
  };

  const ajouter = (chiffre) => {
    if (envoi || champ.value.length >= 6) return;
    champ.value += chiffre;
    peindre();
    if (champ.value.length === 6) setTimeout(terminer, 120);
  };

  dialogue?.querySelector(".pave")?.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("button");
    if (!bouton) return;
    if (bouton.hasAttribute("data-effacer")) {
      champ.value = champ.value.slice(0, -1);
      peindre();
    } else if (bouton.dataset.chiffre) {
      ajouter(bouton.dataset.chiffre);
    }
  });
  dialogue?.addEventListener("keydown", (evenement) => {
    if (evenement.target === champ) return;
    if (/^[0-9]$/.test(evenement.key)) {
      evenement.preventDefault();
      ajouter(evenement.key);
    } else if (evenement.key === "Backspace") {
      evenement.preventDefault();
      champ.value = champ.value.slice(0, -1);
      peindre();
    }
  });
  champ?.addEventListener("input", () => {
    champ.value = champ.value.replace(/\D/g, "").slice(0, 6);
    peindre();
    if (champ.value.length === 6 && !envoi) terminer();
  });
  formulaire?.addEventListener("submit", (evenement) => evenement.preventDefault());
  // Le premier NIP est obligatoire dans l’application : Échap ne le saute pas.
  dialogue?.addEventListener("cancel", (evenement) => {
    if (obligatoire) evenement.preventDefault();
  });

  const verrouiller = (raison = "verrou") => {
    try { avantDeconnexion(); } catch { /* on verrouille quand même */ }
    fetch("/deconnexion", { method: "POST", credentials: "same-origin", redirect: "manual", keepalive: true })
      .catch(() => {})
      .finally(() => location.replace(`/app/?raison=${raison}`));
  };

  annuler?.addEventListener("click", () => {
    if (!obligatoire) {
      dialogue.close();
      return;
    }
    try { avantDeconnexion(); } catch { /* la déconnexion continue */ }
    fetch("/deconnexion", { method: "POST", credentials: "same-origin", redirect: "manual" })
      .catch(() => {})
      .finally(() => location.replace("/connexion?app=1"));
  });

  document.getElementById("changer-nip")?.addEventListener("click", () => {
    document.getElementById("feuille-plus")?.close();
    ouvrir(false);
  });
  document.getElementById("verrouiller")?.addEventListener("click", () => verrouiller("verrou"));
  document.getElementById("oublier-telephone")?.addEventListener("click", async () => {
    try { avantDeconnexion(); } catch { /* on continue */ }
    try {
      await fetch("/appareil/oublier", { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } });
      await fetch("/deconnexion", { method: "POST", credentials: "same-origin", redirect: "manual" });
    } catch { /* la page suivante le redira */ }
    location.replace("/connexion?app=1&nip=oublie");
  });

  // Revenir après plus d’une minute ailleurs : Unira se verrouille, comme une appli bancaire.
  let cacheeDepuis = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      cacheeDepuis = Date.now();
      return;
    }
    if (aNip && cacheeDepuis && Date.now() - cacheeDepuis >= VERROU_APRES_MS) verrouiller("verrou");
    cacheeDepuis = 0;
  });

  lireAppareil().then((etat) => {
    if (!etat) return; // copie locale : pas de serveur, pas de NIP
    document.getElementById("reglages-appli")?.removeAttribute("hidden");
    aNip = etat.nip;
    if (!aNip) ouvrir(true);
  });
}
