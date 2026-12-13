/*
 * Lecture de la date d’expiration sur la photo d’une pièce, dans l’appareil de la personne : page du
 * téléphone (/numeriser), photo prise dans l’application, ou image choisie sur l’ordinateur.
 * Tesseract.js (Apache-2.0), hébergé par Unira dans vendor/tesseract/, lit le texte ; ce module n’en
 * garde que la date d’expiration. Module sans donnée, lisible sans session.
 *
 * Ce qui est lu, et pourquoi seulement ça (Unira veut être la plateforme de dernier recours : les
 * personnes doivent pouvoir s’y fier sans réserve ; Loi 25 : ne recueillir que le nécessaire) :
 * - LU : la date d’expiration. But clair et utile à la personne : rappeler le renouvellement avant
 *   que la pièce expire (une pièce expirée bloque l’aide sociale, un logement, des soins).
 * - JAMAIS LU NI GARDÉ : numéro d’assurance maladie, NAS, numéro de permis, nom, date de naissance,
 *   adresse, photo du visage, signature. Ce sont les clés d’un vol d’identité ; la pièce elle-même
 *   est déjà dans le coffre, chiffrée, pour qui en a besoin. Les numéros ne seront recueillis que
 *   sous autorisation explicite, et jamais déduits d’une photo à l’insu de la personne.
 * - Le texte reconnu n’existe qu’en mémoire, le temps d’en tirer la date ; il n’est ni gardé, ni
 *   envoyé, ni journalisé. Rien n’est mis en cache dans le navigateur (cacheMethod « none »).
 * - La date lue n’est qu’une proposition : la personne la voit, la corrige ou l’efface avant de
 *   déposer. Rien n’est enregistré sans elle.
 */

export const TESSERACT = "/vendor/tesseract/7.0.0";

/**
 * Lit la date d’expiration sur une image (URL data:), dans un worker qui a sa propre politique de
 * sécurité (WebAssembly permis là seulement). "" si rien de sûr, ou en cas d’échec.
 * chargerTesseract rend l’objet Tesseract : module ESM sur la page du téléphone, script classique
 * dans l’application (dont le paquet n’a aucun import()).
 */
export async function lireDateSurImage(image, precision, chargerTesseract) {
  if ((precision !== "mois" && precision !== "jour") || !image || typeof chargerTesseract !== "function") return "";
  let moteur = null;
  try {
    const { createWorker } = await chargerTesseract();
    moteur = await createWorker("fra", 1, {
      workerPath: `${TESSERACT}/worker.min.js`,
      corePath: `${TESSERACT}/tesseract-core-simd-lstm.wasm.js`,
      langPath: `${TESSERACT}/lang`,
      workerBlobURL: false,
      cacheMethod: "none",
      gzip: true,
    });
    const { data } = await moteur.recognize(image);
    return lireExpiration(data?.text || "", precision);
  } catch {
    return "";
  } finally {
    moteur?.terminate().catch(() => {});
  }
}

/** Quelle précision lire pour un type : seulement une pièce d’identité qui expire. */
export function precisionALire(type) {
  if (!type || type.classe !== "piece") return "aucune";
  return type.expiration || "jour";
}

/** La phrase de transparence, la même partout où la lecture a lieu. */
export const MENTION_LECTURE = "Seule la date d’expiration est lue, dans cet appareil. Le reste du texte (nom, numéros) n’est ni gardé ni envoyé.";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « 2032-04 » → « avril 2032 (2032-04) » ; « 2028-05-31 » → « 31 mai 2028 (2028-05-31) ». */
export function libelleExpiration(valeur) {
  const m = String(valeur || "").match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return "";
  const mois = MOIS[Number(m[2]) - 1];
  if (!mois) return "";
  return `${m[3] ? `${Number(m[3])} ` : ""}${mois} ${m[1]} (${valeur})`;
}

/** Erreurs de lecture courantes près des chiffres : O → 0, I ou l → 1, S → 5, B → 8. */
function corrigerChiffres(texte) {
  return String(texte || "")
    .replace(/(?<=\d)[OoQD]|[OoQD](?=\d)/g, "0")
    .replace(/(?<=\d)[Il|!]|[Il|!](?=\d)/g, "1")
    .replace(/(?<=\d)S|S(?=\d)/g, "5")
    .replace(/(?<=\d)B|B(?=\d)/g, "8");
}

/**
 * La date d’expiration lue dans le texte d’une pièce, ou "" si rien de sûr.
 * precision : « mois » (AAAA-MM, carte RAMQ) ou « jour » (AAAA-MM-JJ) ; « aucune » ne lit rien.
 * Une date retenue est à venir (pas avant le mois en cours) et à moins de 15 ans. Près du mot « EXP »
 * (« Expiration », « Exp. »), elle passe devant ; sinon, la plus lointaine (la date de naissance et la
 * date de délivrance sont passées).
 */
export function lireExpiration(texte, precision = "mois", aujourdhui = "") {
  if (precision !== "mois" && precision !== "jour") return "";
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(aujourdhui) ? aujourdhui : new Date().toISOString().slice(0, 10);
  const anneeCourante = Number(jour.slice(0, 4));
  const moisCourant = jour.slice(0, 7);
  const propre = corrigerChiffres(texte).replace(/[‐-―]/g, "-");
  const motif = /(?<![\d])(20\d{2})\s?[-/. ]?\s?(0[1-9]|1[0-2])(?:\s?[-/. ]?\s?(0[1-9]|[12]\d|3[01]))?(?![\d])/g;
  const candidats = [];
  for (const m of propre.matchAll(motif)) {
    const annee = Number(m[1]);
    if (annee > anneeCourante + 15) continue;
    const valeurMois = `${m[1]}-${m[2]}`;
    if (valeurMois < moisCourant) continue;
    const avant = propre.slice(Math.max(0, m.index - 24), m.index);
    candidats.push({ mois: valeurMois, jour: m[3] ? `${valeurMois}-${m[3]}` : "", exp: /EXP/i.test(avant) });
  }
  const utiles = candidats.filter((c) => (precision === "mois" ? true : Boolean(c.jour)));
  if (!utiles.length) return "";
  utiles.sort((a, b) => Number(b.exp) - Number(a.exp) || (b.jour || b.mois).localeCompare(a.jour || a.mois));
  return precision === "mois" ? utiles[0].mois : utiles[0].jour;
}
