/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Double authentification, côté navigateur : demande une clé au serveur, dessine le code QR
   (qrcode-generator, MIT, sans service externe), affiche la clé à saisir à la main et les codes de
   secours (une seule fois). Le serveur garde le secret scellé dans le jeton jusqu’à la confirmation. */

import { qrcode } from "../vendor/qrcode/qrcode.js";
import { brancherActionsCodes, brancherCopieCle } from "./codes-secours.js";

export function uriOtpauth(cle, etiquette) {
  const nom = encodeURIComponent(String(etiquette || "compte").trim() || "compte");
  return `otpauth://totp/Unira:${nom}?secret=${cle}&issuer=Unira&algorithm=SHA1&digits=6&period=30`;
}

export function svgQr(texte) {
  const qr = qrcode(0, "M");
  qr.addData(String(texte));
  qr.make();
  const n = qr.getModuleCount();
  const cellules = [];
  for (let rangee = 0; rangee < n; rangee += 1) {
    for (let colonne = 0; colonne < n; colonne += 1) {
      if (qr.isDark(rangee, colonne)) cellules.push(`<rect x="${colonne + 2}" y="${rangee + 2}" width="1" height="1"/>`);
    }
  }
  const total = n + 4;
  return `<svg class="qr-code" viewBox="0 0 ${total} ${total}" role="img" aria-label="Code QR de la double authentification" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#000000">${cellules.join("")}</g></svg>`;
}

function groupes(cle) {
  return String(cle).match(/.{1,4}/g)?.join(" ") ?? String(cle);
}

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Prépare un bloc `[data-df]` : QR, clé, codes de secours et jeton. Rend une fonction de mise à jour de l’étiquette. */
export async function preparerBloc(bloc, etiquetteCourante = () => "") {
  if (bloc.dataset.pret === "oui") return true;
  const reponse = await fetch("/connexion/2fa/amorce", {
    method: "POST",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!reponse.ok) throw new Error("amorce");
  const donnees = await reponse.json();
  const dessiner = () => {
    const uri = uriOtpauth(donnees.cle, etiquetteCourante());
    const qr = bloc.querySelector("[data-df-qr]");
    if (qr) qr.innerHTML = svgQr(uri);
    const lien = bloc.querySelector("[data-df-lien]");
    if (lien) lien.setAttribute("href", uri);
  };
  dessiner();
  const cle = bloc.querySelector("[data-df-cle]");
  if (cle) cle.textContent = groupes(donnees.cle);
  const liste = bloc.querySelector("[data-df-codes]");
  if (liste) liste.innerHTML = donnees.codes.map((code) => `<li><code>${echapper(code)}</code></li>`).join("");
  const jeton = bloc.querySelector("[data-df-jeton]");
  if (jeton) jeton.value = donnees.jeton;
  bloc.dataset.pret = "oui";
  bloc.dataset.codes = donnees.codes.join("\n");
  bloc._redessiner = dessiner;
  brancherActionsCodes(bloc, {
    lireCodes: () => bloc.dataset.codes.split("\n"),
    lireUtilisateur: () => etiquetteCourante() || bloc.dataset.etiquette || "",
  });
  brancherCopieCle(bloc, () => donnees.cle);
  return true;
}

export function redessiner(bloc) {
  bloc?._redessiner?.();
}

/** Validation locale avant l’envoi : jeton présent, case cochée, code à 6 chiffres. */
export function blocComplet(bloc) {
  const jeton = bloc.querySelector("[data-df-jeton]")?.value;
  const code = String(bloc.querySelector("[data-df-code]")?.value ?? "").replace(/\s+/g, "");
  const conserve = bloc.querySelector("[data-df-conserve]")?.checked;
  if (!jeton) return "La clé n’est pas prête. Réessayez dans un instant.";
  if (!conserve) return "Confirmez que vous avez conservé les codes de secours.";
  if (!/^[0-9]{6}$/.test(code)) return "Entrez le code à 6 chiffres affiché par l’application.";
  return "";
}

// Codes affichés par le serveur (nouveaux codes de secours) : mêmes actions.
for (const zone of document.querySelectorAll("[data-df-codes-fixes]")) {
  brancherActionsCodes(zone, {
    lireCodes: () => [...zone.querySelectorAll("[data-df-codes] code")].map((c) => c.textContent.trim()),
    lireUtilisateur: () => zone.dataset.utilisateur || "",
  });
}

// Pages /connexion/2fa et /compte/double-facteur : le bloc se prépare à l’ouverture.
for (const bloc of document.querySelectorAll("[data-df][data-auto]")) {
  const etiquette = () => bloc.dataset.etiquette || "";
  preparerBloc(bloc, etiquette).catch(() => {
    const retour = bloc.closest("form")?.querySelector("[data-retour]");
    if (retour) retour.textContent = "Impossible de préparer la clé. Rechargez la page.";
  });
  bloc.closest("form")?.addEventListener("submit", (evenement) => {
    const erreur = blocComplet(bloc);
    if (!erreur) return;
    evenement.preventDefault();
    const retour = bloc.closest("form").querySelector("[data-retour]");
    if (retour) retour.textContent = erreur;
  });
}
