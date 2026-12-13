/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Copie remise par Unira » : une vraie pièce (téléversée ou numérisée) n’est jamais téléchargée ni
   imprimée nue. La copie porte, en filigrane sur l’image, le destinataire et la date : volée ou
   réutilisée ailleurs, elle ne vaut plus rien (pratique recommandée contre l’usurpation d’identité,
   p. ex. l’outil FiligraneFacile de l’État français ; aucun code repris, l’idée seulement).
   Unira ne certifie pas la pièce : la page le dit. Un intervenant peut seulement constater qu’il a
   vu l’original. Tout est dessiné dans ce navigateur (canvas), rien n’est envoyé. */

export const LONGUEUR_MAX_DESTINATAIRE = 80;
export const LONGUEUR_MAX_USAGE = 80;

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « 13 décembre 2026 » (date ISO), sans jour de la semaine : court, pour un filigrane. */
export function dateCourte(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return "";
  const jour = Number(m[3]);
  return `${jour === 1 ? "1er" : jour} ${MOIS[Number(m[2]) - 1]} ${m[1]}`;
}

/** Nettoie une saisie : une ligne, espaces resserrés, longueur bornée. */
export function nettoyerSaisie(texte, max) {
  return String(texte ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Le texte du filigrane, répété en travers de l’image. */
export function texteFiligrane({ destinataire, date }) {
  return `Copie remise à ${destinataire} le ${dateCourte(date)} — Unira`;
}

/** Les lignes du pied de page de la copie. */
export function lignesCopieRemise({ destinataire, usage, date, originalVu }) {
  const lignes = [`Remise à : ${destinataire}`];
  if (usage) lignes.push(`Pour : ${usage}`);
  lignes.push(`Le : ${dateCourte(date)}`);
  if (originalVu?.par && originalVu?.date) lignes.push(`Original vu par ${originalVu.par} le ${dateCourte(originalVu.date)}.`);
  lignes.push("Copie. Ne remplace pas la pièce originale. Unira ne vérifie pas la pièce elle-même.");
  return lignes;
}

/** Nom du fichier : « copie-remise-carte-d-assurance-maladie-ramq-refuge-x-2026-12-13.jpg ». */
export function nomCopieRemise(titre, destinataire, date) {
  const morceau = (texte, max) => String(texte || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
  const parties = ["copie-remise", morceau(titre, 40) || "document", morceau(destinataire, 30), /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? date : ""];
  return `${parties.filter(Boolean).join("-")}.jpg`;
}

/* ----- Dessin (navigateur seulement) ----- */

function coupe(contexte, texte, largeur) {
  const mots = String(texte).split(" ");
  const lignes = [];
  let ligne = "";
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (contexte.measureText(essai).width > largeur && ligne) {
      lignes.push(ligne);
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

async function chargerImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Filigrane répété en diagonale, limité au rectangle de l’image : lisible, sans cacher la pièce. */
function filigraner(c, texte, x, y, l, h) {
  c.save();
  c.beginPath();
  c.rect(x, y, l, h);
  c.clip();
  c.translate(x + l / 2, y + h / 2);
  c.rotate(-Math.PI / 9);
  // Assez présent pour ne pas s’effacer sans abîmer l’image, assez pâle pour lire la pièce dessous.
  const taille = Math.max(14, Math.round(Math.min(l, h) / 22));
  c.font = `600 ${taille}px Inter, system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const pas = taille * 4.5;
  const largeurTexte = c.measureText(texte).width + taille * 3;
  const etendue = Math.hypot(l, h);
  for (let ligne = -etendue / 2, rang = 0; ligne <= etendue / 2; ligne += pas, rang += 1) {
    const decalage = (rang % 2) * (largeurTexte / 2);
    for (let x = -etendue / 2 - decalage; x <= etendue / 2 + largeurTexte; x += largeurTexte) {
      c.fillStyle = "rgb(127 29 29 / 0.3)";
      c.fillText(texte, x, ligne);
    }
  }
  c.restore();
}

/**
 * La page entière (A4 à 150 ppp, 1240 × 1754) : titre, recto et verso filigranés, pied de page.
 * Retourne une image JPEG (data URL).
 */
export async function dessinerCopieRemise({ recto, verso, titre, destinataire, usage, date, originalVu }) {
  const L = 1240, H = 1754, marge = 80;
  const toile = document.createElement("canvas");
  toile.width = L; toile.height = H;
  const c = toile.getContext("2d");
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, L, H);
  c.fillStyle = "#1c1917";
  c.textBaseline = "top";
  c.font = "600 44px Inter, system-ui, sans-serif";
  c.fillText("Copie remise par Unira", marge, marge);
  c.font = "400 30px Inter, system-ui, sans-serif";
  c.fillStyle = "#44403c";
  c.fillText(String(titre || "Document"), marge, marge + 64);

  // Pied de page : on le mesure d’abord, les images prennent le reste.
  c.font = "400 28px Inter, system-ui, sans-serif";
  const largeurTexte = L - 2 * marge - 48;
  const lignes = lignesCopieRemise({ destinataire, usage, date, originalVu }).flatMap((ligne) => coupe(c, ligne, largeurTexte));
  const hauteurPied = 48 + lignes.length * 40;
  const haut = marge + 130;
  const bas = H - marge - hauteurPied - 32;

  const images = await Promise.all([recto, verso].filter((src) => typeof src === "string" && src.startsWith("data:image/")).map(chargerImage));
  const ecart = 32;
  const dispo = bas - haut - ecart * Math.max(0, images.length - 1);
  const echelle = Math.min(1, ...images.map((img) => (L - 2 * marge) / img.naturalWidth), dispo / Math.max(1, images.reduce((s, img) => s + img.naturalHeight, 0)));
  let y = haut;
  const filigrane = texteFiligrane({ destinataire, date });
  for (const img of images) {
    const l = Math.round(img.naturalWidth * echelle), h = Math.round(img.naturalHeight * echelle);
    const x = Math.round((L - l) / 2);
    c.drawImage(img, x, y, l, h);
    filigraner(c, filigrane, x, y, l, h);
    c.strokeStyle = "#d6d3d1";
    c.lineWidth = 2;
    c.strokeRect(x, y, l, h);
    y += h + ecart;
  }

  const yPied = H - marge - hauteurPied;
  c.fillStyle = "#f5f5f4";
  c.fillRect(marge, yPied, L - 2 * marge, hauteurPied);
  c.strokeStyle = "#a8a29e";
  c.lineWidth = 2;
  c.strokeRect(marge, yPied, L - 2 * marge, hauteurPied);
  c.fillStyle = "#1c1917";
  c.font = "400 28px Inter, system-ui, sans-serif";
  lignes.forEach((ligne, i) => c.fillText(ligne, marge + 24, yPied + 24 + i * 40));
  return toile.toDataURL("image/jpeg", 0.9);
}
