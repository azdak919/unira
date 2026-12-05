/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Tester l’audio : choisir le micro et la sortie (haut-parleurs, casque) parmi les appareils
   branchés, avec les autorisations du navigateur.
   - Le micro s’ouvre dès le clic sur « Tester l’audio » : ce clic est le geste qui le demande, et
     la barre de niveau est là tout de suite. « Réessayer » n’apparaît qu’après un refus.
   - Rien n’est enregistré ni envoyé : une barre montre seulement le niveau, et le micro se
     coupe dès que la boîte se ferme.
   - Le choix de sortie n’existe que dans les navigateurs qui le permettent (Chrome, Edge) ;
     ailleurs, la sortie se choisit dans les réglages du système.
   - Les choix restent sur cet appareil ; Quitter rapidement les efface. */

import { stockageDonnees } from "./stockage-poste.js";
import { arreterSonTest, choisirSortie, demarrerSonTest, sonTestEnCours, sortieChoisissable } from "./sons-appel.js";

export const CLE_AUDIO = "unira-audio";

export function lirePreferencesAudio(stockage) {
  try {
    const lu = JSON.parse(stockage?.getItem(CLE_AUDIO) || "{}");
    return {
      micro: typeof lu?.micro === "string" ? lu.micro : "",
      sortie: typeof lu?.sortie === "string" ? lu.sortie : "",
    };
  } catch {
    return { micro: "", sortie: "" };
  }
}

export function ecrirePreferencesAudio(stockage, preferences) {
  try {
    const propre = { micro: String(preferences?.micro || ""), sortie: String(preferences?.sortie || "") };
    if (!propre.micro && !propre.sortie) stockage?.removeItem(CLE_AUDIO);
    else stockage?.setItem(CLE_AUDIO, JSON.stringify(propre));
  } catch { /* le choix vaut pour cette fois */ }
}

/** Libellés lisibles : le navigateur ne donne les noms qu’après l’autorisation du micro. */
export function optionsAppareils(appareils, genre) {
  const liste = (appareils || []).filter((appareil) => appareil.kind === genre);
  const defaut = genre === "audioinput" ? "Micro par défaut" : "Sortie par défaut";
  const vus = new Set();
  const options = [];
  liste.forEach((appareil, index) => {
    const id = appareil.deviceId === "default" ? "" : appareil.deviceId;
    if (vus.has(id)) return;
    vus.add(id);
    const brut = String(appareil.label || "").trim();
    const libelle = id === "" ? (brut ? `${defaut} (${brut.replace(/^(Default|Par défaut)\s*-\s*/i, "")})` : defaut)
      : brut || `${genre === "audioinput" ? "Micro" : "Sortie"} ${index + 1}`;
    options.push({ id, libelle });
  });
  if (!vus.has("")) options.unshift({ id: "", libelle: defaut });
  return options;
}

/** Niveau 0–1 à partir d’un échantillon temporel (valeurs 0–255 centrées sur 128). */
export function niveauSignal(octets) {
  if (!octets?.length) return 0;
  let somme = 0;
  for (const valeur of octets) {
    const centre = (valeur - 128) / 128;
    somme += centre * centre;
  }
  return Math.min(1, Math.sqrt(somme / octets.length) * 4);
}

export function demarrerTestAudio({ toast = () => {} } = {}) {
  const dialogue = document.getElementById("audio-dialogue");
  if (!dialogue) return;
  const autoriser = document.getElementById("audio-autoriser");
  const etat = document.getElementById("audio-etat");
  const choixMicro = document.getElementById("audio-micro");
  const choixSortie = document.getElementById("audio-sortie");
  const zoneSortie = document.getElementById("audio-sortie-zone");
  const aideSortie = document.getElementById("audio-sortie-aide");
  const jauge = document.getElementById("audio-niveau");
  const jaugeTexte = document.getElementById("audio-niveau-texte");
  const sonTest = document.getElementById("audio-son-test");
  const medias = navigator.mediaDevices;
  let flux = null;
  let analyse = null;
  let image = 0;
  let parle = false;

  const dire = (message) => { etat.textContent = message; };

  const couperMicro = () => {
    cancelAnimationFrame(image);
    image = 0;
    flux?.getTracks().forEach((piste) => piste.stop());
    flux = null;
    try { analyse?.contexte.close(); } catch { /* déjà fermé */ }
    analyse = null;
    jauge.value = 0;
    jaugeTexte.textContent = "Micro coupé.";
  };

  const remplir = (select, options, choisi) => {
    select.replaceChildren(...options.map(({ id, libelle }) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = libelle;
      return option;
    }));
    select.value = options.some((option) => option.id === choisi) ? choisi : "";
  };

  const listerAppareils = async () => {
    if (!medias?.enumerateDevices) return;
    const appareils = await medias.enumerateDevices().catch(() => []);
    const preferences = lirePreferencesAudio(stockageDonnees());
    remplir(choixMicro, optionsAppareils(appareils, "audioinput"), preferences.micro);
    const sorties = optionsAppareils(appareils, "audiooutput");
    const choisissable = sortieChoisissable() && appareils.some((appareil) => appareil.kind === "audiooutput");
    zoneSortie.hidden = !choisissable;
    aideSortie.hidden = choisissable;
    if (choisissable) remplir(choixSortie, sorties, preferences.sortie);
  };

  const suivreNiveau = () => {
    if (!analyse) return;
    analyse.noeud.getByteTimeDomainData(analyse.octets);
    const niveau = niveauSignal(analyse.octets);
    jauge.value = niveau;
    if (niveau > 0.12 && !parle) {
      parle = true;
      jaugeTexte.textContent = "Le micro vous entend.";
    }
    image = requestAnimationFrame(suivreNiveau);
  };

  const ouvrirMicro = async () => {
    if (!medias?.getUserMedia) {
      dire("Ce navigateur ne donne pas accès au micro.");
      return;
    }
    couperMicro();
    const micro = choixMicro.value;
    try {
      flux = await medias.getUserMedia({ audio: micro ? { deviceId: { exact: micro } } : true, video: false });
    } catch (erreur) {
      flux = null;
      autoriser.hidden = false;
      jaugeTexte.textContent = "Micro coupé.";
      dire(erreur?.name === "NotAllowedError"
        ? "Le micro est refusé. Pour l’autoriser, touchez le cadenas à côté de l’adresse, puis Micro."
        : erreur?.name === "NotFoundError" || erreur?.name === "OverconstrainedError"
          ? "Aucun micro trouvé. Branchez un casque avec micro, puis réessayez."
          : "Le micro n’a pas pu s’ouvrir. Réessayez.");
      return;
    }
    if (!dialogue.open) {
      couperMicro();
      return;
    }
    // « Réessayer » disparaît : le focus passe au choix du micro au lieu de se perdre.
    const avaitFocus = document.activeElement === autoriser;
    autoriser.hidden = true;
    if (avaitFocus) choixMicro.focus();
    dire("");
    await listerAppareils();
    try {
      const Cree = globalThis.AudioContext || globalThis.webkitAudioContext;
      const contexte = new Cree();
      const noeud = contexte.createAnalyser();
      noeud.fftSize = 512;
      contexte.createMediaStreamSource(flux).connect(noeud);
      analyse = { contexte, noeud, octets: new Uint8Array(noeud.fftSize) };
      parle = false;
      jaugeTexte.textContent = "Parlez : la barre doit bouger.";
      suivreNiveau();
    } catch {
      jaugeTexte.textContent = "Micro ouvert. Ce navigateur n’affiche pas le niveau.";
    }
  };

  const ouvrir = async () => {
    dire("");
    jauge.value = 0;
    jaugeTexte.textContent = "Ouverture du micro… Si le navigateur le demande, choisissez Autoriser.";
    autoriser.hidden = true;
    if (!dialogue.open) dialogue.showModal();
    // Le clic sur « Tester l’audio » suffit : le micro s’ouvre tout de suite.
    ouvrirMicro();
    listerAppareils();
  };

  document.addEventListener("click", (evenement) => {
    if (evenement.target.closest("[data-tester-audio]")) ouvrir();
  });
  autoriser.addEventListener("click", ouvrirMicro);
  choixMicro.addEventListener("change", () => {
    ecrirePreferencesAudio(stockageDonnees(), { ...lirePreferencesAudio(stockageDonnees()), micro: choixMicro.value });
    if (flux) ouvrirMicro();
  });
  choixSortie.addEventListener("change", async () => {
    const ok = await choisirSortie(choixSortie.value);
    if (!ok) {
      dire("Cette sortie n’a pas pu être choisie.");
      return;
    }
    ecrirePreferencesAudio(stockageDonnees(), { ...lirePreferencesAudio(stockageDonnees()), sortie: choixSortie.value });
    // Changer de sortie fait jouer le son test là, s’il ne joue pas déjà.
    if (!sonTestEnCours()) basculerSon(true);
  });
  // Le son test joue en boucle jusqu’à « Arrêter le son » : on a le temps de chercher le volume.
  const basculerSon = (jouer) => {
    if (!jouer) {
      arreterSonTest();
      sonTest.textContent = "Jouer un son test";
      sonTest.setAttribute("aria-pressed", "false");
      sonTest.classList.remove("en-cours");
      dire("");
      return;
    }
    if (!demarrerSonTest()) {
      dire("Le son est bloqué par ce navigateur.");
      return;
    }
    sonTest.textContent = "Arrêter le son";
    sonTest.setAttribute("aria-pressed", "true");
    sonTest.classList.add("en-cours");
    dire("Le son joue en boucle. Vous ne l’entendez pas ? Montez le volume ou essayez une autre sortie.");
  };
  sonTest.addEventListener("click", () => basculerSon(!sonTestEnCours()));
  document.getElementById("audio-fermer")?.addEventListener("click", () => dialogue.close());
  dialogue.addEventListener("close", () => {
    couperMicro();
    basculerSon(false);
    document.querySelector("[data-tester-audio]")?.focus();
  });
  medias?.addEventListener?.("devicechange", () => {
    if (dialogue.open) listerAppareils();
  });

  // La sortie choisie la dernière fois vaut aussi pour les sons d’appel.
  const { sortie } = lirePreferencesAudio(stockageDonnees());
  if (sortie) choisirSortie(sortie).then((ok) => { if (!ok) toast("La sortie audio choisie n’est plus branchée : sortie par défaut."); });
}
