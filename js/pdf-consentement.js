/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   PDF minimal, produit dans le navigateur. Police standard, aucun service externe. */

const WINANSI = new Map([
  ["\u20ac", 0x80],
  ["\u201a", 0x82],
  ["\u0192", 0x83],
  ["\u201e", 0x84],
  ["\u2026", 0x85],
  ["\u2020", 0x86],
  ["\u2021", 0x87],
  ["\u02c6", 0x88],
  ["\u2030", 0x89],
  ["\u0160", 0x8a],
  ["\u2039", 0x8b],
  ["\u0152", 0x8c],
  ["\u017d", 0x8e],
  ["\u2018", 0x91],
  ["\u2019", 0x92],
  ["\u201c", 0x93],
  ["\u201d", 0x94],
  ["\u2022", 0x95],
  ["\u2013", 0x96],
  ["\u2014", 0x97],
  ["\u02dc", 0x98],
  ["\u2122", 0x99],
  ["\u0161", 0x9a],
  ["\u203a", 0x9b],
  ["\u0153", 0x9c],
  ["\u017e", 0x9e],
  ["\u0178", 0x9f],
]);

export function chargeCanonique(champs) {
  const traits = (champs.traits || []).map((trait) => (
    trait.map((point) => `${Number(point.x).toFixed(4)},${Number(point.y).toFixed(4)}`).join(" ")
  )).join("|");
  return [
    "unira-consentement-v1",
    `personne=${champs.personne || ""}`,
    `organisme=${champs.organisme || ""}`,
    `intervenant=${champs.intervenant || ""}`,
    `acces=${champs.acces || ""}`,
    `complet=${champs.complet ? "oui" : "non"}`,
    `duree=${champs.duree || ""}`,
    `motif=${champs.motif || ""}`,
    `date=${champs.date || ""}`,
    `heure=${champs.heure || ""}`,
    `lieu=${champs.lieu || ""}`,
    `mode=${champs.mode || ""}`,
    `signature=${champs.signatureNom || ""}`,
    `trace=${traits}`,
  ].join("\n");
}

export async function empreinteSha256(texte) {
  const octets = new TextEncoder().encode(String(texte ?? ""));
  const tampon = await crypto.subtle.digest("SHA-256", octets);
  return [...new Uint8Array(tampon)].map((octet) => octet.toString(16).padStart(2, "0")).join("");
}

function heureLisible(heure) {
  const morceaux = String(heure || "").match(/^(\d{2}):(\d{2})$/);
  if (!morceaux) return String(heure || "");
  return `${Number(morceaux[1])} h ${morceaux[2]}`;
}

const DETAIL_ACCES_COMPLET = "courriel, messagerie texte, téléphone et boîte vocale, coffre-fort, courrier, agenda, démarches et notes";

function ligneAcces(champs) {
  const acces = String(champs.acces || "").trim();
  const complet = champs.complet === true || acces === "Accès complet" || acces.startsWith("Accès complet —");
  if (!complet) return acces;
  let precision = String(champs.precision || "").trim();
  if (!precision && acces.startsWith("Accès complet —")) {
    precision = acces.slice("Accès complet —".length).trim();
  }
  const base = `Accès complet.\n${DETAIL_ACCES_COMPLET.charAt(0).toUpperCase()}${DETAIL_ACCES_COMPLET.slice(1)}.`;
  return precision ? `${base}\nAussi : ${precision}.` : base;
}

export function texteConsentement(champs) {
  const intervenant = champs.intervenant ? `, par ${champs.intervenant},` : "";
  const lignes = [
    "Consentement",
    "",
    champs.equipe
      ? `Je, ${champs.personne}, consens librement à ce que ${champs.organisme}${intervenant} et toute son équipe consultent seulement ce qui suit, pour m’accompagner :`
      : `Je, ${champs.personne}, consens librement à ce que ${champs.organisme}${intervenant} consulte seulement ce qui suit, pour m’accompagner :`,
    ligneAcces(champs),
    `Durée : ${champs.duree}.`,
  ];
  if (champs.motif) lignes.push(`Motif : ${champs.motif}.`);
  lignes.push(
    "",
    "Ce consentement n’est pas une procuration. Personne ne signe à ma place et personne n’agit à ma place.",
    "Je peux le retirer en tout temps, sans avoir à me justifier. Le retrait vaut pour la suite.",
  );
  if (champs.date) {
    const heure = champs.heure ? ` à ${heureLisible(champs.heure)}` : "";
    const lieu = champs.lieu ? `, ${champs.lieu}` : "";
    lignes.push("", `Fait le ${champs.date}${heure}${lieu}.`);
  } else {
    lignes.push("", "La date et l’heure seront inscrites au moment de la signature.");
  }
  if (champs.empreinte) {
    lignes.push("", "Empreinte SHA-256 :", champs.empreinte);
  }
  return lignes.join("\n");
}

function octetWinAnsi(caractere) {
  const code = caractere.codePointAt(0);
  if (code <= 0x7f) return code;
  if (code >= 0xa0 && code <= 0xff) return code;
  return WINANSI.get(caractere) ?? null;
}

function chainePdf(texte) {
  let sortie = "";
  for (const caractere of String(texte ?? "")) {
    if (caractere === "\n") continue;
    const octet = octetWinAnsi(caractere);
    if (octet == null) {
      sortie += "?";
      continue;
    }
    if (octet === 0x28 || octet === 0x29 || octet === 0x5c) {
      sortie += `\\${String.fromCharCode(octet)}`;
    } else if (octet < 32 || octet > 126) {
      sortie += `\\${octet.toString(8).padStart(3, "0")}`;
    } else {
      sortie += String.fromCharCode(octet);
    }
  }
  return sortie;
}

function couperLignes(texte, largeur) {
  const resultat = [];
  for (const paragraphe of String(texte).split("\n")) {
    if (!paragraphe.trim()) {
      resultat.push("");
      continue;
    }
    const mots = paragraphe.split(/\s+/);
    let ligne = "";
    for (const mot of mots) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (essai.length > largeur && ligne) {
        resultat.push(ligne);
        ligne = mot;
      } else {
        ligne = essai;
      }
    }
    if (ligne) resultat.push(ligne);
  }
  return resultat;
}

function operationsSignature(champs) {
  const x = 72;
  const y = 96;
  const largeur = 340;
  const hauteur = 86;
  const ops = [
    "0.42 0.13 0.39 RG",
    "1.2 w",
    `${x} ${y} ${largeur} ${hauteur} re`,
    "S",
  ];
  if (champs.mode === "typographique") {
    ops.push(
      "BT",
      "/F2 16 Tf",
      "0.11 0.10 0.09 rg",
      `${x + 14} ${y + 36} Td`,
      `(${chainePdf(champs.signatureNom)}) Tj`,
      "ET",
    );
    return ops;
  }
  ops.push("1.5 w", "0.11 0.10 0.09 RG");
  for (const trait of champs.traits || []) {
    if (!trait || trait.length < 2) continue;
    const points = trait.map((point) => ({
      x: (x + Number(point.x) * largeur).toFixed(2),
      y: (y + (1 - Number(point.y)) * hauteur).toFixed(2),
    }));
    ops.push(`${points[0].x} ${points[0].y} m`);
    for (let indice = 1; indice < points.length; indice += 1) {
      ops.push(`${points[indice].x} ${points[indice].y} l`);
    }
    ops.push("S");
  }
  return ops;
}

function fluxPage(lignes, champs) {
  const ops = [
    "BT",
    "/F1 11 Tf",
    "15 TL",
    "0.11 0.10 0.09 rg",
    "72 790 Td",
  ];
  for (const ligne of lignes) {
    ops.push(`(${chainePdf(ligne)}) Tj`, "T*");
  }
  ops.push("ET");
  ops.push(...operationsSignature(champs));
  return ops.join("\n");
}

function octetsLatin1(texte) {
  const octets = new Uint8Array(texte.length);
  for (let indice = 0; indice < texte.length; indice += 1) octets[indice] = texte.charCodeAt(indice) & 0xff;
  return octets;
}

function assemblerPdf(corps) {
  let sortie = "%PDF-1.4\n";
  const decalages = [0];
  corps.forEach((objet, index) => {
    decalages.push(sortie.length);
    sortie += `${index + 1} 0 obj\n${objet}\nendobj\n`;
  });
  const debut = sortie.length;
  const taille = corps.length + 1;
  let table = `xref\n0 ${taille}\n`;
  table += "0000000000 65535 f \n";
  for (let index = 1; index < taille; index += 1) {
    table += `${String(decalages[index]).padStart(10, "0")} 00000 n \n`;
  }
  sortie += table;
  sortie += `trailer\n<< /Size ${taille} /Root 1 0 R >>\nstartxref\n${debut}\n%%EOF\n`;
  return octetsLatin1(sortie);
}

function dataUrlPdf(octets) {
  let binaire = "";
  const pas = 0x8000;
  for (let index = 0; index < octets.length; index += pas) {
    binaire += String.fromCharCode(...octets.subarray(index, index + pas));
  }
  return `data:application/pdf;base64,${btoa(binaire)}`;
}

export async function genererPdfConsentement(champs) {
  const charge = chargeCanonique(champs);
  const empreinte = await empreinteSha256(charge);
  const texte = texteConsentement({ ...champs, empreinte });
  const lignes = couperLignes(texte, 78);
  const flux = fluxPage(lignes, champs);
  const objets = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>",
  ];
  const octets = assemblerPdf(objets);
  return {
    empreinte,
    charge,
    texte,
    fichier: "consentement-signe.pdf",
    dataUrl: dataUrlPdf(octets),
    octets,
  };
}
