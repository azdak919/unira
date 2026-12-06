/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Codes de secours et clé de la double authentification : copier, télécharger (.txt) et imprimer.
   Tout se passe dans le navigateur : rien ne passe par le serveur. */

const DUREE_SNACKBAR_MS = 4000;
let minuterie = null;

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Confirmation brève de type snackbar Material (zone de statut vocalisée par les lecteurs d’écran). */
export function afficherSnackbar(message) {
  let zone = document.querySelector(".snackbar");
  if (!zone) {
    zone = document.createElement("div");
    zone.className = "snackbar";
    zone.setAttribute("role", "status");
    zone.setAttribute("aria-live", "polite");
    document.body.append(zone);
  }
  clearTimeout(minuterie);
  zone.textContent = "";
  // Un nouveau texte à chaque fois, pour que la zone soit relue même si le message se répète.
  requestAnimationFrame(() => {
    zone.textContent = message;
    zone.classList.add("visible");
  });
  minuterie = setTimeout(() => zone.classList.remove("visible"), DUREE_SNACKBAR_MS);
}

/** Copie dans le presse-papiers (API Clipboard, repli execCommand hors contexte sécurisé). */
export async function copierTexte(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    try {
      const zone = document.createElement("textarea");
      zone.value = texte;
      zone.setAttribute("readonly", "");
      zone.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.append(zone);
      zone.select();
      const ok = document.execCommand("copy");
      zone.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function dateDuJour(maintenant = new Date()) {
  try {
    return new Intl.DateTimeFormat("fr-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Toronto" }).format(maintenant);
  } catch {
    return maintenant.toISOString().slice(0, 10);
  }
}

/** Contenu du fichier .txt : titre, nom d’utilisateur, date, un code par ligne. */
export function texteCodes(codes, utilisateur, maintenant = new Date()) {
  const lignes = ["Unira · Codes de secours", `Nom d’utilisateur : ${utilisateur || "—"}`, `Date : ${dateDuJour(maintenant)}`, "", ...codes, ""];
  return lignes.join("\r\n");
}

export function nomFichier(maintenant = new Date()) {
  return `unira-codes-de-secours-${dateDuJour(maintenant)}.txt`;
}

/** Feuille à imprimer : seulement les codes, le nom d’utilisateur et la date (le reste de la page est masqué par @media print). */
export function feuilleImpression(codes, utilisateur, maintenant = new Date()) {
  const feuille = document.createElement("section");
  feuille.className = "feuille-impression";
  feuille.setAttribute("aria-hidden", "true");
  feuille.innerHTML = `<h1>Unira · Codes de secours</h1>
    <p>Nom d’utilisateur : <strong>${echapper(utilisateur || "—")}</strong></p>
    <p>Date : <strong>${echapper(dateDuJour(maintenant))}</strong></p>
    <ol class="feuille-codes">${codes.map((code) => `<li><span class="case" aria-hidden="true"></span><code>${echapper(code)}</code></li>`).join("")}</ol>`;
  return feuille;
}

export function imprimerCodes(codes, utilisateur) {
  document.querySelector(".feuille-impression")?.remove();
  const feuille = feuilleImpression(codes, utilisateur);
  document.body.append(feuille);
  const retirer = () => {
    feuille.remove();
    window.removeEventListener("afterprint", retirer);
  };
  window.addEventListener("afterprint", retirer);
  window.print();
}

export function telechargerCodes(codes, utilisateur) {
  const blob = new Blob([texteCodes(codes, utilisateur)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier();
  lien.hidden = true;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Branche les boutons d’une zone : `lireCodes()` et `lireUtilisateur()` sont lus au moment du clic. */
export function brancherActionsCodes(racine, { lireCodes, lireUtilisateur }) {
  const lier = (selecteur, action) => racine.querySelector(selecteur)?.addEventListener("click", action);
  lier("[data-df-copier]", async () => {
    afficherSnackbar((await copierTexte(lireCodes().join("\n"))) ? "Codes copiés" : "Copie impossible");
  });
  lier("[data-df-telecharger]", () => telechargerCodes(lireCodes(), lireUtilisateur()));
  lier("[data-df-imprimer]", () => imprimerCodes(lireCodes(), lireUtilisateur()));
}

export function brancherCopieCle(racine, lireCle) {
  racine.querySelector("[data-df-copier-cle]")?.addEventListener("click", async () => {
    afficherSnackbar((await copierTexte(lireCle())) ? "Clé copiée" : "Copie impossible");
  });
}
