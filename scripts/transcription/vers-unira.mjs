/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Prototype : convertit la sortie JSON complète de whisper.cpp (whisper-cli -ojf) au format de
   la boîte vocale d’Unira. Les mots dont le modèle doute (probabilité sous le seuil) deviennent
   [[mot]] : la page les souligne. Rien n’est envoyé nulle part.

   Utilisation : node vers-unira.mjs message.json [--seuil 0.35]  */

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// À calibrer avec de vrais messages (enregistrés avec consentement) : 0,35 sépare bien les
// erreurs des mots justes sur l’essai du prototype (voir README).
export const SEUIL_DEFAUT = 0.35;

const PONCTUATION = /^[\s.,;:!?…«»"'’()\-–—]*$/;

/** Regroupe les jetons en mots. La confiance d’un mot est celle de son jeton le moins sûr, sans
    compter la ponctuation de fin de mot (souvent peu probable, sans conséquence). La ponctuation
    au milieu compte : dans « 4-8-5… », un tiret peu sûr signale souvent un chiffre perdu. */
export function motsDepuisWhisper(sortie) {
  const mots = [];
  for (const segment of sortie?.transcription || []) {
    for (const jeton of segment.tokens || []) {
      const texte = String(jeton.text ?? "");
      if (!texte || texte.startsWith("[_")) continue;
      if (texte.startsWith(" ") || !mots.length) mots.push({ jetons: [] });
      mots[mots.length - 1].jetons.push({ texte, p: Number(jeton.p) });
    }
  }
  return mots.map(({ jetons }) => {
    let fin = jetons.length;
    while (fin > 1 && PONCTUATION.test(jetons[fin - 1].texte)) fin -= 1;
    const probabilites = jetons.slice(0, fin).map((jeton) => jeton.p).filter(Number.isFinite);
    return {
      texte: jetons.map((jeton) => jeton.texte).join("").trimStart(),
      p: probabilites.length ? Math.min(...probabilites) : 1,
    };
  });
}

/** Sépare la ponctuation finale du mot, pour souligner « Adya » et pas « Adya, ». */
function decouper(texte) {
  const trouve = /^(.*?)([.,;:!?…»"’)]*)$/.exec(texte);
  return { coeur: trouve[1], fin: trouve[2] };
}

export function versUnira(sortie, { seuil = SEUIL_DEFAUT } = {}) {
  const mots = motsDepuisWhisper(sortie);
  const morceaux = [];
  let incertains = 0;
  for (const mot of mots) {
    const { coeur, fin } = decouper(mot.texte);
    if (coeur && mot.p < seuil) {
      incertains += 1;
      morceaux.push(`[[${coeur}]]${fin}`);
    } else {
      morceaux.push(mot.texte);
    }
  }
  // Deux mots incertains côte à côte : un seul passage souligné.
  const texte = morceaux.join(" ").replace(/\]\] \[\[/g, " ").trim();
  const segments = sortie?.transcription || [];
  const finMs = segments.length ? Number(segments[segments.length - 1]?.offsets?.to) : 0;
  return {
    texte,
    incertains,
    seuil,
    langue: sortie?.result?.language || "",
    dureeSecondes: Number.isFinite(finMs) ? Math.round(finMs / 1000) : 0,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [fichier, ...options] = process.argv.slice(2);
  if (!fichier) {
    console.error("Utilisation : node vers-unira.mjs message.json [--seuil 0.35]");
    process.exit(2);
  }
  const i = options.indexOf("--seuil");
  const seuil = i >= 0 ? Number(options[i + 1]) : SEUIL_DEFAUT;
  const resultat = versUnira(JSON.parse(readFileSync(fichier, "utf8")), { seuil });
  process.stdout.write(`${JSON.stringify(resultat, null, 2)}\n`);
}
