/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sons du téléphone, synthétisés sur place (Web Audio) : aucun fichier, aucune licence, rien
   de téléchargé. Tonalités des touches (DTMF, comme un vrai clavier), tonalité de retour
   d’appel nord-américaine (440 + 480 Hz, 2 s de son, 4 s de silence) et petit signal de fin.
   Le haut-parleur rend les sons plus forts. Si le navigateur bloque l’audio, rien ne casse. */

// Fréquences DTMF : une basse (rangée) + une haute (colonne) par touche.
export const DTMF = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477],
  4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477],
  "*": [941, 1209], 0: [941, 1336], "#": [941, 1477],
};
export const RETOUR_APPEL = { frequences: [440, 480], son: 2, silence: 4 };
const VOLUME = { normal: 0.06, hautParleur: 0.14 };

let contexte = null;
let fabriqueTest = null;
let sonnerie = null;
let sortieVoulue = "";

/** Vrai si ce navigateur laisse choisir la sortie audio (AudioContext.setSinkId : Chrome, Edge). */
export function sortieChoisissable() {
  const Cree = globalThis.AudioContext || globalThis.webkitAudioContext;
  return typeof Cree?.prototype?.setSinkId === "function";
}

/** Envoie les sons vers cette sortie ("" = par défaut). Renvoie vrai si c’est fait. */
export async function choisirSortie(id) {
  sortieVoulue = String(id || "");
  if (!sortieChoisissable()) return !sortieVoulue;
  const ctx = audio();
  if (!ctx?.setSinkId) return false;
  try {
    await ctx.setSinkId(sortieVoulue);
    return true;
  } catch {
    sortieVoulue = "";
    try { await ctx.setSinkId(""); } catch { /* reste par défaut */ }
    return false;
  }
}

/** Pour les tests : remplace l’AudioContext. */
export function utiliserFabriqueAudio(fabrique) {
  fabriqueTest = fabrique;
  contexte = null;
  sonnerie = null;
}

function audio() {
  if (contexte && contexte.state !== "closed") {
    try { if (contexte.state === "suspended") contexte.resume?.(); } catch { /* reste muet */ }
    return contexte;
  }
  try {
    const Cree = fabriqueTest || globalThis.AudioContext || globalThis.webkitAudioContext;
    if (typeof Cree !== "function") return null;
    contexte = new Cree();
    if (sortieVoulue && typeof contexte.setSinkId === "function") contexte.setSinkId(sortieVoulue).catch(() => {});
    return contexte;
  } catch {
    contexte = null;
    return null;
  }
}

function volume(hautParleur) {
  return hautParleur ? VOLUME.hautParleur : VOLUME.normal;
}

// Un son de quelques fréquences mêlées, avec une attaque et une fin douces (pas de « clic »).
function tonalite(ctx, frequences, debut, duree, niveau, sortie = ctx.destination) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(niveau, debut + 0.012);
  gain.gain.setValueAtTime(niveau, debut + Math.max(0.013, duree - 0.02));
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  gain.connect(sortie);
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
export function demarrerSonnerie({ hautParleur = false, cycles = 3 } = {}) {
  arreterSonnerie();
  const ctx = audio();
  if (!ctx) return false;
  try {
    // Un réglage général par-dessus : le haut-parleur le change sans couper la sonnerie.
    const general = ctx.createGain();
    general.gain.value = volume(hautParleur) / VOLUME.normal;
    general.connect(ctx.destination);
    const debut = (Number(ctx.currentTime) || 0) + 0.3;
    const periode = RETOUR_APPEL.son + RETOUR_APPEL.silence;
    const sons = [];
    for (let i = 0; i < cycles; i += 1) {
      sons.push(tonalite(ctx, RETOUR_APPEL.frequences, debut + i * periode, RETOUR_APPEL.son, VOLUME.normal, general));
    }
    sonnerie = { ctx, general, sons };
    return true;
  } catch {
    sonnerie = null;
    return false;
  }
}

/** Le haut-parleur change le volume de la sonnerie en cours. */
export function reglerVolumeSonnerie(hautParleur) {
  if (!sonnerie) return;
  try { sonnerie.general.gain.value = volume(hautParleur) / VOLUME.normal; } catch { /* sonnerie finie */ }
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
    general.connect(ctx.destination);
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
