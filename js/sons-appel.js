/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sons du téléphone, synthétisés sur place (Web Audio) : aucun fichier, aucune licence, rien
   de téléchargé. Tonalités des touches (DTMF, comme un vrai clavier), tonalité de retour
   d’appel nord-américaine (440 + 480 Hz, 2 s de son, 4 s de silence) et petit signal de fin.

   Déblocage : sur Chrome Android et Safari iOS, un AudioContext créé hors geste (ou repris trop
   tard) reste suspendu, et les oscillateurs lancés avant la fin de resume() restent muets. On
   ne crée le contexte qu’au geste, on attend resume(), et on route aussi vers un élément
   <audio> (play() dans le même geste) : iOS n’émet parfois rien vers destination tant qu’un
   élément n’a pas joué.

   Haut-parleur : le web ne peut pas forcer l’écouteur ou le haut-parleur matériel (réservé aux
   appels natifs, et à certaines sessions WebRTC). AudioContext.setSinkId et
   HTMLMediaElement.setSinkId / selectAudioOutput existent dans Chrome et Edge, parfois sur
   Android après l’autorisation du micro, mais n’exposent généralement pas l’écouteur. On route
   via l’élément <audio> (plus fiable que setSinkId sur l’AudioContext sous Android), on tente
   setSinkId si une sortie « haut-parleur » est visible, et on monte nettement le volume. L’état
   du bouton suit cet effet audible, pas une bascule matérielle qu’on ne peut pas garantir. */
// Fréquences DTMF : une basse (rangée) + une haute (colonne) par touche.
export const DTMF = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477],
  4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477],
  "*": [941, 1209], 0: [941, 1336], "#": [941, 1477],
};
export const RETOUR_APPEL = { frequences: [440, 480], son: 2, silence: 4 };
const VOLUME = { normal: 0.05, hautParleur: 0.22 };
const VOLUME_ELEMENT = { normal: 0.28, hautParleur: 1 };

let contexte = null;
let fabriqueTest = null;
let fabriqueElement = null;
let sonnerie = null;
let sortieVoulue = "";
let hautParleurActif = false;
let elementSortie = null;
let destinationFlux = null;
let branchesDestination = new Set();

/** Vrai si ce navigateur laisse choisir la sortie audio (setSinkId : Chrome, Edge). */
export function sortieChoisissable() {
  const Cree = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof Cree?.prototype?.setSinkId === "function") return true;
  return typeof globalThis.HTMLMediaElement?.prototype?.setSinkId === "function";
}

/** Envoie les sons vers cette sortie ("" = par défaut). Mémorise le choix même sans contexte. */
export async function choisirSortie(id) {
  sortieVoulue = String(id || "");
  if (!contexte || contexte.state === "closed") {
    return sortieChoisissable() || !sortieVoulue;
  }
  return appliquerSortie();
}

async function appliquerSortie() {
  let ok = true;
  let tente = false;
  if (elementSortie && typeof elementSortie.setSinkId === "function") {
    tente = true;
    try { await elementSortie.setSinkId(sortieVoulue); } catch { ok = false; }
  }
  if (contexte && typeof contexte.setSinkId === "function") {
    tente = true;
    try { await contexte.setSinkId(sortieVoulue); } catch { ok = false; }
  }
  if (!tente) return !sortieVoulue;
  if (!ok) {
    sortieVoulue = "";
    try { await elementSortie?.setSinkId?.(""); } catch { /* reste par défaut */ }
    try { await contexte?.setSinkId?.(""); } catch { /* reste par défaut */ }
  }
  return ok;
}

/** Pour les tests : remplace l’AudioContext et, au besoin, l’élément de sortie. */
export function utiliserFabriqueAudio(fabrique, element) {
  fabriqueTest = fabrique;
  fabriqueElement = element || null;
  if (elementSortie && typeof document !== "undefined" && elementSortie.isConnected) {
    try { elementSortie.remove(); } catch { /* déjà retiré */ }
  }
  contexte = null;
  sonnerie = null;
  elementSortie = null;
  destinationFlux = null;
  branchesDestination.clear();
  hautParleurActif = false;
}

function audio() {
  if (contexte && contexte.state !== "closed") return contexte;
  try {
    const Cree = fabriqueTest || globalThis.AudioContext || globalThis.webkitAudioContext;
    if (typeof Cree !== "function") return null;
    contexte = new Cree();
    assurerElementSortie(contexte);
    return contexte;
  } catch {
    contexte = null;
    return null;
  }
}

/** Le contexte partagé, s’il existe déjà ; n’en crée pas un hors geste. */
export function contexteAudio() {
  return contexte && contexte.state !== "closed" ? contexte : null;
}

function assurerElementSortie(ctx) {
  if (elementSortie && destinationFlux) return;
  if (typeof ctx.createMediaStreamDestination !== "function") return;
  try {
    destinationFlux = ctx.createMediaStreamDestination();
    elementSortie = typeof fabriqueElement === "function"
      ? fabriqueElement()
      : (typeof Audio === "function" ? new Audio() : null);
    if (!elementSortie) {
      destinationFlux = null;
      return;
    }
    elementSortie.srcObject = destinationFlux.stream;
    if ("playsInline" in elementSortie) elementSortie.playsInline = true;
    elementSortie.setAttribute?.("playsinline", "");
    elementSortie.setAttribute?.("aria-hidden", "true");
    elementSortie.preload = "auto";
    elementSortie.volume = hautParleurActif ? VOLUME_ELEMENT.hautParleur : VOLUME_ELEMENT.normal;
    if (typeof document !== "undefined" && document.body && elementSortie instanceof HTMLElement && !elementSortie.isConnected) {
      elementSortie.style.cssText = "position:fixed;width:0;height:0;opacity:0;pointer-events:none;";
      document.body.appendChild(elementSortie);
    }
  } catch {
    destinationFlux = null;
    elementSortie = null;
  }
}

function brancherSortie(noeud, ctx) {
  assurerElementSortie(ctx);
  if (destinationFlux) {
    noeud.connect(destinationFlux);
    const lecture = elementSortie?.play?.();
    if (lecture?.catch) {
      lecture.catch(() => {
        if (branchesDestination.has(noeud)) return;
        try { noeud.connect(ctx.destination); branchesDestination.add(noeud); } catch { /* muet */ }
      });
    }
    return;
  }
  noeud.connect(ctx.destination);
}

/**
 * À appeler dans un geste (toucher, clic) : crée le contexte si besoin, attend resume(),
 * et lance play() sur l’élément de sortie. Renvoie vrai si l’audio tourne.
 */
export async function debloquerAudio() {
  const ctx = audio();
  if (!ctx) return false;
  if (ctx.state === "suspended" && typeof ctx.resume === "function") {
    try { await ctx.resume(); } catch { /* reste suspendu */ }
  }
  assurerElementSortie(ctx);
  if (sortieVoulue) await appliquerSortie();
  if (elementSortie?.play) {
    try { await elementSortie.play(); } catch { /* autoplay encore bloqué */ }
  }
  return ctx.state === "running";
}

function volume(hautParleur) {
  return hautParleur ? VOLUME.hautParleur : VOLUME.normal;
}

// Un son de quelques fréquences mêlées, avec une attaque et une fin douces (pas de « clic »).
function tonalite(ctx, frequences, debut, duree, niveau, sortie) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(niveau, debut + 0.012);
  gain.gain.setValueAtTime(niveau, debut + Math.max(0.013, duree - 0.02));
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  if (sortie) gain.connect(sortie);
  else brancherSortie(gain, ctx);
  const oscillateurs = frequences.map((frequence) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = frequence;
    osc.connect(gain);
    osc.start(debut);
    osc.stop(debut + duree + 0.02);
    return osc;
  });
  return { gain, oscillateurs };
}

/** Tonalité d’une touche du clavier. Renvoie vrai si un son est parti. */
export function jouerTouche(touche, { hautParleur = false } = {}) {
  const frequences = DTMF[String(touche)];
  if (!frequences) return false;
  const ctx = audio();
  if (!ctx) return false;
  try {
    tonalite(ctx, frequences, Number(ctx.currentTime) || 0, 0.12, volume(hautParleur) * 0.8);
    return true;
  } catch {
    return false;
  }
}

/** Tonalité de retour d’appel (« ça sonne »), jusqu’à arreterSonnerie(). */
export function demarrerSonnerie({ hautParleur = false, cycles = 2 } = {}) {
  arreterSonnerie();
  const ctx = audio();
  if (!ctx) return false;
  try {
    // Un réglage général par-dessus : le haut-parleur le change sans couper la sonnerie.
    const general = ctx.createGain();
    general.gain.value = volume(hautParleur) / VOLUME.normal;
    brancherSortie(general, ctx);
    const debut = Number(ctx.currentTime) || 0;
    const periode = RETOUR_APPEL.son + RETOUR_APPEL.silence;
    const sons = [];
    for (let i = 0; i < cycles; i += 1) {
      sons.push(tonalite(ctx, RETOUR_APPEL.frequences, debut + i * periode, RETOUR_APPEL.son, VOLUME.normal, general));
    }
    sonnerie = { ctx, general, sons };
    hautParleurActif = Boolean(hautParleur);
    if (elementSortie) elementSortie.volume = hautParleurActif ? VOLUME_ELEMENT.hautParleur : VOLUME_ELEMENT.normal;
    return true;
  } catch {
    sonnerie = null;
    return false;
  }
}

/** Le haut-parleur change le volume de la sonnerie en cours. */
export function reglerVolumeSonnerie(hautParleur) {
  hautParleurActif = Boolean(hautParleur);
  if (sonnerie) {
    try { sonnerie.general.gain.value = volume(hautParleurActif) / VOLUME.normal; } catch { /* sonnerie finie */ }
  }
  if (elementSortie) {
    elementSortie.volume = hautParleurActif ? VOLUME_ELEMENT.hautParleur : VOLUME_ELEMENT.normal;
  }
}

/** Libellé typique d’une sortie haut-parleur, pour setSinkId quand le navigateur l’expose. */
export function estSortieHautParleur(appareil) {
  const nom = String(appareil?.label || "");
  if (!nom) return false;
  if (/headphone|headset|casque|écouteur|ecouteur|earpiece|earbuds|airpods/i.test(nom)) return false;
  return /speaker|haut-parleur|hautparleur|haut parleur|speakerphone|lautsprecher/i.test(nom);
}

export async function idSortieHautParleur() {
  if (!navigator.mediaDevices?.enumerateDevices) return null;
  const appareils = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const haut = appareils.find((appareil) => appareil.kind === "audiooutput" && estSortieHautParleur(appareil));
  if (!haut) return null;
  return haut.deviceId === "default" ? "" : haut.deviceId;
}

/**
 * Active ou coupe le mode haut-parleur : volume nettement plus fort, et setSinkId
 * si une sortie « haut-parleur » est visible. Renvoie vrai si un effet audible a pu
 * être appliqué (volume ou sortie).
 */
export async function reglerHautParleur(actif) {
  const voulu = Boolean(actif);
  const ctx = contexteAudio();
  if (!ctx && !elementSortie) {
    hautParleurActif = false;
    return false;
  }
  reglerVolumeSonnerie(voulu);
  if (voulu) {
    const id = await idSortieHautParleur();
    if (id !== null) await choisirSortie(id);
  } else if (sortieVoulue) {
    await choisirSortie("");
  }
  hautParleurActif = voulu;
  return true;
}

export function hautParleurEnCours() {
  return hautParleurActif;
}

export function arreterSonnerie() {
  if (!sonnerie) return;
  const { ctx, general, sons } = sonnerie;
  sonnerie = null;
  const quand = Number(ctx.currentTime) || 0;
  try { general.gain.value = 0; general.disconnect?.(); } catch { /* déjà coupé */ }
  for (const son of sons) {
    for (const osc of son.oscillateurs) {
      try { osc.stop(quand + 0.01); } catch { /* déjà arrêté */ }
    }
  }
}

export function sonnerieEnCours() {
  return Boolean(sonnerie);
}

/** Petit signal de fin d’appel (deux notes qui descendent). */
export function jouerFinAppel({ hautParleur = false } = {}) {
  arreterSonnerie();
  const ctx = audio();
  if (!ctx) return false;
  try {
    const debut = Number(ctx.currentTime) || 0;
    tonalite(ctx, [660], debut, 0.12, volume(hautParleur));
    tonalite(ctx, [440], debut + 0.15, 0.16, volume(hautParleur));
    return true;
  } catch {
    return false;
  }
}

/** Son test : trois notes qui montent, puis une pause, en boucle jusqu’à arreterSonTest(). */
const PHRASE_TEST = { notes: [523, 659, 784], ecart: 0.3, note: 0.26, periode: 1.6 };
let sonTest = null;

function phraseTest(ctx, debut, sortie) {
  PHRASE_TEST.notes.forEach((frequence, index) => tonalite(ctx, [frequence], debut + index * PHRASE_TEST.ecart, PHRASE_TEST.note, VOLUME.hautParleur, sortie));
}

export function demarrerSonTest() {
  arreterSonTest();
  const ctx = audio();
  if (!ctx) return false;
  try {
    // Un réglage général par-dessus : l’arrêt coupe tout net, même une phrase déjà prévue.
    const general = ctx.createGain();
    general.gain.value = 1;
    brancherSortie(general, ctx);
    let prochaine = Number(ctx.currentTime) || 0;
    const prevoir = () => {
      // Toujours une phrase d’avance, pour que la boucle ne bégaie pas.
      const maintenant = Number(ctx.currentTime) || 0;
      while (prochaine < maintenant + PHRASE_TEST.periode) {
        phraseTest(ctx, Math.max(prochaine, maintenant), general);
        prochaine = Math.max(prochaine, maintenant) + PHRASE_TEST.periode;
      }
    };
    prevoir();
    const minuterie = setInterval(prevoir, 400);
    sonTest = { general, minuterie };
    if (elementSortie) elementSortie.volume = VOLUME_ELEMENT.hautParleur;
    return true;
  } catch {
    sonTest = null;
    return false;
  }
}

export function arreterSonTest() {
  if (!sonTest) return;
  clearInterval(sonTest.minuterie);
  try { sonTest.general.gain.value = 0; sonTest.general.disconnect?.(); } catch { /* déjà coupé */ }
  sonTest = null;
}

export function sonTestEnCours() {
  return Boolean(sonTest);
}
