/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lecture des pages du répertoire du 211 Québec et régions (logiciel OpenCIOC),
   avec l’autorisation du Centre d’information et de référence (CIR).
   Fonctions pures : aucune requête réseau ici, pour les tester sur des pages fictives. */

export const ORIGINE_211 = "https://www.211quebecregions.ca";
export const ATTRIBUTION_211 = "Centre d’information et de référence (CIR) Québec et régions — 211";

// Centre-ville de Québec (Saint-Roch). Les fiches plus loin que le rayon sont écartées.
export const CENTRE_QUEBEC = { lat: 46.8139, lon: -71.2245 };

// Catégories de la taxonomie du 211 (« Besoins fondamentaux ») et leur nom dans Unira.
// Codes de la taxonomie du 211 (page « Parcourir par catégorie de service ») et le mot simple qui sert de puce.
// L’ordre compte : une fiche trouvée sous plusieurs codes garde la première catégorie comme étiquette
// et reste filtrable sous toutes les autres.
export const CATEGORIES_211 = {
  "BH-1800": "Hébergement d’urgence", // Hébergement d’urgence : La Halte, refuges
  LN: "Santé", // Établissements de soins ambulatoires : cliniques
  FT: "Droits et justice", // Services juridiques
  "FN-1900": "Droits et justice", // Soutien des victimes de crime
  "BD-5000": "Repas", // Distribution de repas : soupes populaires
  "BD-1800": "Repas", // Aide alimentaire d’urgence
  "BM-6500.6500": "Hygiène et douches", // Besoins personnels et de toilette : douches, buanderie, articles d’hygiène
  "BM-6500": "Vêtements et articles de base", // Biens et articles personnels : friperies
  "BH-8300": "Logement", // Organismes d’administration du logement subventionné
  "BH-7000": "Logement", // Possibilités de logement
};

const NOMMEES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

export function decoder(texte) {
  return String(texte ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, code) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return NOMMEES[code.toLowerCase()] ?? tout;
  });
}

// HTML d’une cellule → texte brut : <br> devient un saut de ligne, le reste des balises disparaît.
export function texteCellule(html) {
  const brut = String(html ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return decoder(brut)
    .split("\n")
    .map((ligne) => ligne.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function nombre(valeur) {
  const n = Number(String(valeur ?? "").replace(",", "."));
  return Number.isFinite(n) && valeur !== "" && valeur != null ? n : null;
}

export function numeroValide(num) {
  return /^[A-Z]{2,4}\d{3,6}$/.test(String(num || ""));
}

// Page de résultats (tresults.asp) : une ligne par dossier, avec nom, ville et coordonnées.
export function lireListe(html) {
  const lignes = String(html ?? "").split(/<tr\s+valign="top"/i).slice(1);
  const vus = new Set();
  const dossiers = [];
  for (const ligne of lignes) {
    const num = /data-num="([^"]+)"/.exec(ligne)?.[1] || "";
    if (!numeroValide(num) || vus.has(num)) continue;
    vus.add(num);
    const nom = texteCellule(new RegExp(`id="details_link_${num}"[^>]*>([\\s\\S]*?)</a>`).exec(ligne)?.[1] || "");
    let lat = null;
    let lon = null;
    const info = /class="MapLink"[^>]*data-info="([^"]*)"/.exec(ligne)?.[1];
    if (info) {
      try {
        const donnees = JSON.parse(decoder(info));
        lat = nombre(donnees.latitude);
        lon = nombre(donnees.longitude);
      } catch {
        // Coordonnées illisibles : on garde le dossier, le filtre par ville prendra le relais.
      }
    }
    const ville = texteCellule(/<td class="MobileHideField">[\s\S]*?<\/td>\s*<td\s*>([\s\S]*?)<\/td>/.exec(ligne)?.[1] || "");
    dossiers.push({ num, nom, ville, lat, lon });
  }
  return dossiers;
}

export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Les quartiers de la ville de Québec sont numérotés par arrondissement (« 1-2- Saint-Roch (Quartier) »).
const QUARTIER_QUEBEC = /^\d-\d+-?\s.+\(Quartier\)$/;

export function estPresDeQuebec(dossier, rayonKm, centre = CENTRE_QUEBEC) {
  if (dossier.lat != null && dossier.lon != null) return distanceKm(centre, dossier) <= rayonKm;
  return QUARTIER_QUEBEC.test(dossier.ville) || /^Québec$/i.test(dossier.ville);
}

// Fiche détaillée (/record/NUM) : tableau « étiquette | valeur ».
export function champsFiche(html) {
  const champs = {};
  const re = /<td class="field-label-cell">([\s\S]*?)<\/td>\s*<td class="field-data-cell">([\s\S]*?)<\/td>\s*<\/tr>/gi;
  for (const [, etiquette, valeur] of String(html ?? "").matchAll(re)) {
    const cle = texteCellule(etiquette);
    if (cle && !(cle in champs)) champs[cle] = valeur;
  }
  return champs;
}

function champAdmin(html, etiquette) {
  const re = new RegExp(`<strong>${etiquette}\\s*:</strong>\\s*([\\s\\S]*?)</div>`);
  return texteCellule(re.exec(html)?.[1] || "");
}

function titreFiche(html) {
  const brut = /class="RecordDetailsHeader[^"]*"[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html)?.[1]
    || /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]
    || "";
  return texteCellule(brut).split("\n")[0].replace(/\s*[-|]\s*211.*$/i, "").trim();
}

function adresse(html) {
  if (!html) return "";
  const sansCarte = String(html).replace(/<a[^>]*>[\s\S]*?<\/a>/gi, "").replace(/<div[^>]*map_canvas[\s\S]*?<\/div>/gi, "");
  return texteCellule(sansCarte).split("\n").map((ligne) => ligne.replace(/\s{2,}/g, " ")).join(", ");
}

function coordonneesFiche(html) {
  const m = /latitude="([-\d.,]+)"\s+longitude="([-\d.,]+)"/.exec(String(html ?? ""));
  return m ? { lat: nombre(m[1]), lon: nombre(m[2]) } : { lat: null, lon: null };
}

// Une phrase lisible : les « * » du 211 séparent des éléments, on en fait des points-virgules.
function phrase(texte, max = 400) {
  const net = String(texte || "").replace(/\s*\n\s*/g, ". ").replace(/\s*\*\s*/g, " ; ").replace(/\.\s*\./g, ".").replace(/\s+/g, " ").trim();
  return net.length > max ? `${net.slice(0, max - 1).trimEnd()}…` : net;
}

function premier(champs, ...etiquettes) {
  for (const etiquette of etiquettes) {
    if (champs[etiquette]) return texteCellule(champs[etiquette]);
  }
  return "";
}

const MOIS = { janv: 1, févr: 2, fevr: 2, mars: 3, avr: 4, mai: 5, juin: 6, juil: 7, août: 8, aout: 8, sept: 9, oct: 10, nov: 11, déc: 12, dec: 12 };

// « 15 sept 2025 » → « 2025-09-15 ». Une date illisible donne une chaîne vide.
export function dateIso(texte) {
  const m = /(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})/i.exec(String(texte || ""));
  const mois = m ? MOIS[m[2].toLowerCase()] : null;
  if (!mois) return "";
  return `${m[3]}-${String(mois).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

// nomListe : le nom montré dans la liste du 211, souvent plus précis (« Armée du Salut, Région de Québec »).
export function lireFiche(html, num, categorie, nomListe = "", categories = [categorie]) {
  const texte = String(html ?? "");
  const champs = champsFiche(texte);
  const titre = titreFiche(texte);
  const nom = titre && nomListe.startsWith(titre) ? nomListe : (titre || nomListe);
  const telephone = premier(champs, "Tél. de bureau", "Téléphone", "Ligne d'écoute", "Sans frais").split("\n")[0];
  const coord = coordonneesFiche(champs["Adresse et carte"]);
  return {
    id: `211-${num}`,
    num,
    source: "211",
    nom,
    categorie,
    categories: [...new Set([categorie, ...categories].filter(Boolean))],
    horaire: phrase(premier(champs, "Heures d'ouverture", "Heures d’ouverture")) || "Voir la fiche du 211",
    telephone,
    lieu: adresse(champs["Adresse et carte"] || champs["Adresse"] || ""),
    acces: phrase(premier(champs, "Transport en commun"), 200),
    avis: phrase(premier(champs, "Commentaires publics"), 300),
    public: phrase(premier(champs, "Clientèle desservie")),
    apporter: phrase(premier(champs, "Modalité de demande et documents")),
    frais: phrase(premier(champs, "Frais"), 200),
    secteurs: phrase(premier(champs, "Secteurs desservis"), 200),
    lat: coord.lat,
    lon: coord.lon,
    maj: dateIso(champAdmin(texte, "Dernière mise à jour complète")) || dateIso(champAdmin(texte, "Dernière modification")),
    url: `${ORIGINE_211}/record/${num}`,
  };
}

// Une fiche sans nom ni moyen de joindre l’organisme ne sert à personne.
export function ficheUtile(fiche) {
  return Boolean(fiche?.nom && (fiche.telephone || fiche.lieu));
}

function sql(valeur) {
  if (valeur == null) return "NULL";
  if (typeof valeur === "number") return Number.isFinite(valeur) ? String(valeur) : "NULL";
  return `'${String(valeur).replace(/'/g, "''")}'`;
}

// Fichier SQL pour `wrangler d1 execute --file` : remplace tout le répertoire d’un seul coup.
export function sqlImport(repertoire) {
  const lignes = [
    "CREATE TABLE IF NOT EXISTS ressources_211 (num TEXT PRIMARY KEY, categorie TEXT NOT NULL, nom TEXT NOT NULL, donnees TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS ressources_211_meta (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);",
    "DELETE FROM ressources_211;",
  ];
  for (const fiche of repertoire.ressources) {
    lignes.push(`INSERT INTO ressources_211 (num, categorie, nom, donnees) VALUES (${sql(fiche.num)}, ${sql(fiche.categorie)}, ${sql(fiche.nom)}, ${sql(JSON.stringify(fiche))});`);
  }
  lignes.push(`INSERT OR REPLACE INTO ressources_211_meta (cle, valeur) VALUES ('genere_le', ${sql(repertoire.genere_le)});`);
  lignes.push(`INSERT OR REPLACE INTO ressources_211_meta (cle, valeur) VALUES ('attribution', ${sql(repertoire.attribution)});`);
  return `${lignes.join("\n")}\n`;
}
