/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Adaptateur de transcription des messages vocaux.

   La démo n’appelle aucun moteur : les textes sont fictifs, déjà dans les données.
   En production, la transcription tourne uniquement sur le serveur au Québec
   (whisper.cpp auto-hébergé, logiciel libre). L’audio et le texte restent au Québec.

   Interdit : Workers AI, une API cloud américaine, ou tout envoi de l’audio
   hors du Québec. Voir docs/transcription.md. */

export const SOURCE_DEMO = "demo";
export const SOURCE_QUEBEC = "quebec-whisper";

/** Contrat : transcrire(entree) → { texte, incertains, langue, dureeSecondes, source }.
    `texte` utilise [[mot]] pour un doute et [[inaudible]] pour un passage non compris. */
export function creerTranscripteur(impl) {
  if (typeof impl?.transcrire !== "function") {
    throw new Error("Le transcripteur doit fournir transcrire().");
  }
  return {
    source: impl.source || SOURCE_QUEBEC,
    transcrire(entree, options) {
      return impl.transcrire(entree, options);
    },
  };
}

/** Démo : renvoie la transcription déjà attachée au message, sans appel réseau. */
export function transcripteurDemo() {
  return creerTranscripteur({
    source: SOURCE_DEMO,
    async transcrire(entree = {}) {
      const texte = String(entree.texte || "");
      return {
        texte,
        incertains: (texte.match(/\[\[[^\]]+\]\]/g) || []).length,
        langue: "fr",
        dureeSecondes: Number(entree.dureeSecondes) || 0,
        source: SOURCE_DEMO,
      };
    },
  });
}

/** Cible de production : à brancher sur le serveur québécois.
    Sans fonction d’envoi, l’appel est refusé pour ne jamais sortir l’audio. */
export function transcripteurProduction(envoyerAuServeur) {
  return creerTranscripteur({
    source: SOURCE_QUEBEC,
    transcrire(entree, options) {
      if (typeof envoyerAuServeur !== "function") {
        return Promise.reject(new Error("Transcripteur de production non branché : l’audio reste au Québec."));
      }
      return envoyerAuServeur(entree, options);
    },
  });
}
