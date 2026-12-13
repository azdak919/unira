/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   « Voir sur la carte » : une fenêtre par-dessus la page (feuille du bas sur téléphone),
   avec l’adresse écrite, « Itinéraire » et la carte. Si la carte ou le réseau échoue,
   l’adresse et l’itinéraire restent : rien ne casse. Chargé au premier clic seulement. */

import { echapper } from "./texte.js";
import { adresseEnDeuxLignes, lienItineraire } from "./lieu.js";

/**
 * Adresse à chercher pour la carte : le géocodeur (Photon) échoue sur un nom d’organisme ou un
 * « bureau 210 ». On garde le numéro, la rue, la ville et le code postal.
 * « Centre Frédéric Back, 870, avenue De Salaberry, bureau 210, Québec, QC G1R 2T9 »
 * → « 870 avenue De Salaberry, Québec, QC G1R 2T9 ».
 */
export function adresseACartographier(adresse) {
  const morceaux = String(adresse || "").split(",").map((m) => m.trim()).filter(Boolean);
  const debut = morceaux.findIndex((m) => /^\d/.test(m));
  if (debut < 0) return morceaux.join(", ");
  const interieur = /^(bureau|local|salle|suite|app\.?|appartement|porte|étage|unité|pièce)\b/i;
  const reste = morceaux.slice(debut).filter((m) => !interieur.test(m));
  // « 870 » seul, puis « avenue De Salaberry » : une seule ligne « 870 avenue De Salaberry ».
  if (/^\d+[a-z]?$/i.test(reste[0] || "") && reste[1]) reste.splice(0, 2, `${reste[0]} ${reste[1]}`);
  return reste.join(", ");
}

const DELAI_CARTE_MS = 12000;
const ICONE_FERMER = `<svg class="icone-fermer" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

let ouverture = 0;
let carteActive = null;

function nombre(valeur) {
  const n = Number.parseFloat(valeur);
  return Number.isFinite(n) ? n : null;
}

function fenetre(doc) {
  let boite = doc.getElementById("lieu-fenetre");
  if (boite) return boite;
  boite = doc.createElement("dialog");
  boite.id = "lieu-fenetre";
  boite.className = "agenda-fenetre lieu-fenetre";
  boite.setAttribute("aria-labelledby", "lieu-fenetre-titre");
  boite.innerHTML = `<div class="agenda-fenetre-poignee" aria-hidden="true"></div>
    <div class="agenda-fenetre-entete"><h2 id="lieu-fenetre-titre"></h2><button type="button" class="btn btn-icone btn-fermer-feuille" data-lieu-fermer aria-label="Fermer">${ICONE_FERMER}</button></div>
    <div class="agenda-fenetre-corps lieu-fenetre-corps" id="lieu-fenetre-corps"></div>`;
  doc.body.append(boite);
  boite.addEventListener("click", (event) => {
    // Clic sur le fond (hors de la boîte) ou sur « Fermer ».
    if (event.target === boite || event.target.closest("[data-lieu-fermer]")) boite.close();
  });
  boite.addEventListener("close", () => {
    ouverture += 1;
    carteActive?.remove?.();
    carteActive = null;
    const retour = boite._retour;
    boite._retour = null;
    if (retour?.isConnected) retour.focus();
  });
  return boite;
}

function montrerRepli(doc, conteneur) {
  conteneur.dataset.etat = "repli";
  conteneur.innerHTML = "";
  conteneur.parentElement?.setAttribute("hidden", "");
  const repli = doc.getElementById("lieu-carte-repli");
  if (repli) repli.hidden = false;
}

async function coordonnees(doc, lieu) {
  if (lieu.lat != null && lieu.lon != null) return lieu;
  const vue = doc.defaultView;
  const controle = new vue.AbortController();
  const minuterie = vue.setTimeout(() => controle.abort(), 8000);
  try {
    const reponse = await vue.fetch(`/api/lieux?q=${encodeURIComponent(adresseACartographier(lieu.adresse))}&limite=1&valide=1`, { credentials: "same-origin", signal: controle.signal });
    if (!reponse.ok) return null;
    const { lieux } = await reponse.json();
    const premier = lieux?.[0];
    return premier ? { ...lieu, lat: premier.lat, lon: premier.lon } : null;
  } catch {
    return null;
  } finally {
    vue.clearTimeout(minuterie);
  }
}

/** Ouvre la fenêtre pour le lieu du bouton ; la carte suit si elle peut. */
export async function ouvrirLieu(doc, bouton) {
  const lieu = {
    nom: bouton.dataset.lieuNom || "",
    adresse: bouton.dataset.lieuAdresse || "",
    lat: nombre(bouton.dataset.lieuLat),
    lon: nombre(bouton.dataset.lieuLon),
  };
  const boite = fenetre(doc);
  const corps = doc.getElementById("lieu-fenetre-corps");
  doc.getElementById("lieu-fenetre-titre").textContent = lieu.nom || "Lieu";
  const description = `Carte : ${lieu.adresse}`;
  const itineraire = (l) => `<a class="btn primary btn-avec-icone" id="lieu-itineraire" href="${echapper(lienItineraire(l))}" target="_blank" rel="noopener noreferrer">Itinéraire</a>`;
  corps.innerHTML = `<p class="lieu-adresse" data-prive>${adresseEnDeuxLignes(lieu.adresse).map(echapper).join("<br>")}</p>
    <div class="lieu-carte-cadre" role="group" aria-label="${echapper(description)}"><div class="lieu-carte" id="lieu-carte" data-etat="chargement"></div></div>
    <p class="meta lieu-carte-repli" id="lieu-carte-repli" hidden>Carte indisponible.</p>
    <div class="actions lieu-actions">${itineraire(lieu)}<button type="button" class="btn" data-copier="${echapper(lieu.adresse)}">Copier l’adresse</button></div>`;
  boite._retour = bouton;
  if (!boite.open) boite.showModal();
  doc.getElementById("lieu-itineraire")?.focus();

  const jeton = ++ouverture;
  const conteneur = doc.getElementById("lieu-carte");
  const vue = doc.defaultView;
  const echec = () => { if (jeton === ouverture) montrerRepli(doc, conteneur); };
  const delai = vue.setTimeout(echec, DELAI_CARTE_MS);
  try {
    const point = await coordonnees(doc, lieu);
    if (jeton !== ouverture) return;
    if (!point) throw new Error("introuvable");
    // Avec des coordonnées, l’itinéraire vise le point exact.
    const lien = doc.getElementById("lieu-itineraire");
    if (lien) lien.href = lienItineraire(point);
    const { afficherCarte } = await import("./lieu-carte.js");
    if (jeton !== ouverture) return;
    const sombre = doc.documentElement.classList.contains("dark");
    carteActive = await afficherCarte(conteneur, { lat: point.lat, lon: point.lon, sombre, origine: vue.location.origin });
    if (jeton !== ouverture) { carteActive?.remove?.(); carteActive = null; return; }
    conteneur.dataset.etat = "prete";
    vue.clearTimeout(delai);
  } catch {
    vue.clearTimeout(delai);
    echec();
  }
}
