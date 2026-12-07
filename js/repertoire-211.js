/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Répertoire du 211 dans Ressources. Les fiches viennent de /api/ressources-211 (même domaine) :
   le navigateur ne contacte jamais le 211, qui ne voit donc pas qui cherche quoi. */

import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { htmlBoutonCopier, htmlZoneAdresse } from "./lieu.js";
import { echapper } from "./texte.js";

const PAR_PAGE = 20;

let etat = "inconnu"; // inconnu, chargement, pret, absent
let repertoire = null;
let affichees = PAR_PAGE;
let ecouteurs = false;

export function sectionRepertoire211() {
  if (etat === "absent") return "";
  return `<section class="repertoire-211" data-repertoire-211 aria-labelledby="titre-211">${contenu()}</section>`;
}

function contenu() {
  if (etat !== "pret") {
    return `<h2 id="titre-211">Répertoire du 211</h2><p class="meta" role="status">Chargement du répertoire…</p>`;
  }
  const options = [...new Set(repertoire.ressources.map((r) => r.categorie))]
    .map((c) => `<option value="${echapper(c)}">${echapper(c)}</option>`).join("");
  return `<h2 id="titre-211">Répertoire du 211</h2>
    <p class="meta">${echapper(phraseSource())}</p>
    <div class="repertoire-211-filtres">
      <div class="field"><label for="recherche-211">Chercher</label><input id="recherche-211" type="search" data-filtre-211 placeholder="Nom, quartier, service" ${SANS_GESTIONNAIRE}></div>
      <div class="field"><label for="categorie-211">Catégorie</label><select id="categorie-211" data-filtre-211 ${SANS_GESTIONNAIRE}><option value="">Toutes</option>${options}</select></div>
    </div>
    <p class="meta" role="status" data-compte-211></p>
    <div class="pile" data-liste-211></div>
    <div class="actions"><button type="button" class="btn" data-plus-211 hidden>Afficher plus de ressources</button></div>`;
}

function phraseSource() {
  const date = /^\d{4}-\d{2}-\d{2}/.exec(repertoire.genere_le || "")?.[0];
  const quand = date ? ` Mis à jour le ${date}.` : "";
  return `Fiches du 211, fournies par le Centre d’information et de référence (CIR) Québec et régions.${quand} Les horaires changent : appelez avant de vous déplacer.`;
}

// « Aide alimentaire - famille 418-555-0100 poste 227 » → libellé, numéro affiché, poste, lien tel:.
export function decouperTelephone(texte) {
  const brut = String(texte || "").trim();
  const m = /\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})(\s*(?:poste|p\.|#)\s*\d+)?/i.exec(brut);
  if (!m) return { libelle: brut, numero: "", poste: "", href: "" };
  return {
    libelle: brut.slice(0, m.index).replace(/[\s:–-]+$/, "").trim(),
    numero: `${m[1]} ${m[2]}-${m[3]}`,
    poste: (m[4] || "").trim(),
    href: `tel:+1${m[1]}${m[2]}${m[3]}`,
  };
}

function ligne(titre, valeur) {
  return valeur ? `<div><dt>${titre}</dt><dd>${echapper(valeur)}</dd></div>` : "";
}

export function carte211(r) {
  const tel = decouperTelephone(r.telephone);
  const libelle = tel.libelle ? `${echapper(tel.libelle)} : ` : "";
  const telephone = tel.numero
    ? `<div><dt>Téléphone</dt><dd class="actions"><span class="zone-valeur">${libelle}<a href="${echapper(tel.href)}">${echapper(tel.numero)}</a>${tel.poste ? ` ${echapper(tel.poste)}` : ""}</span><span class="zone-actions">${htmlBoutonCopier(tel.numero, "le numéro")}</span></dd></div>`
    : ligne("Téléphone", tel.libelle);
  const adresse = r.lieu
    ? `<div><dt>Adresse</dt><dd class="actions zone-adresse">${htmlZoneAdresse({ nom: r.nom, adresse: r.lieu })}</dd></div>`
    : "";
  const maj = r.maj ? `Fiche du 211 à jour le ${echapper(r.maj)}. ` : "Fiche du 211. ";
  return `<article class="panel ressource-carte"><div class="ressource-entete"><h3>${echapper(r.nom)}</h3><span class="pill pill-cours">${echapper(r.categorie)}</span></div><dl class="ressource-faits">${ligne("À savoir", r.avis)}${ligne("Heures", r.horaire)}${telephone}${adresse}${ligne("S’y rendre", r.acces)}${ligne("Public", r.public)}${ligne("Comment faire", r.apporter)}${ligne("Frais", r.frais)}</dl><p class="meta">${maj}<a href="${echapper(r.url)}" rel="noopener noreferrer">Voir la fiche complète</a></p></article>`;
}

function sansAccents(texte) {
  return String(texte || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filtrer211(ressources, recherche, categorie) {
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  return ressources.filter((r) => {
    if (categorie && r.categorie !== categorie) return false;
    if (!mots.length) return true;
    const texte = sansAccents([r.nom, r.lieu, r.public, r.secteurs, r.categorie, r.acces].join(" "));
    return mots.every((mot) => texte.includes(mot));
  });
}

function peindreListe(section) {
  const liste = section.querySelector("[data-liste-211]");
  if (!liste) return;
  const recherche = section.querySelector("#recherche-211")?.value || "";
  const categorie = section.querySelector("#categorie-211")?.value || "";
  const trouvees = filtrer211(repertoire.ressources, recherche, categorie);
  liste.innerHTML = trouvees.slice(0, affichees).map(carte211).join("")
    || `<p class="empty-state">Aucune ressource ne correspond. Essayez un autre mot, ou composez le 211.</p>`;
  const compte = section.querySelector("[data-compte-211]");
  if (compte) compte.textContent = `${trouvees.length} ressource${trouvees.length > 1 ? "s" : ""}${trouvees.length > affichees ? `, ${affichees} affichées` : ""}.`;
  const plus = section.querySelector("[data-plus-211]");
  if (plus) plus.hidden = trouvees.length <= affichees;
}

function peindre() {
  const section = document.querySelector("[data-repertoire-211]");
  if (!section) return;
  if (etat === "absent") {
    section.remove();
    return;
  }
  section.innerHTML = contenu();
  if (etat === "pret") peindreListe(section);
}

function brancherEcouteurs() {
  if (ecouteurs) return;
  ecouteurs = true;
  const surFiltre = (event) => {
    if (!event.target.closest?.("[data-filtre-211]")) return;
    affichees = PAR_PAGE;
    const section = event.target.closest("[data-repertoire-211]");
    if (section) peindreListe(section);
  };
  document.addEventListener("input", surFiltre);
  document.addEventListener("change", surFiltre);
  document.addEventListener("click", (event) => {
    const bouton = event.target.closest?.("[data-plus-211]");
    if (!bouton) return;
    affichees += PAR_PAGE;
    const section = bouton.closest("[data-repertoire-211]");
    if (section) peindreListe(section);
  });
}

// Appelée après chaque rendu : charge une seule fois, puis repeint la section si elle est à l’écran.
export async function preparerRepertoire211() {
  if (!document.querySelector("[data-repertoire-211]")) return;
  brancherEcouteurs();
  if (etat === "pret" || etat === "absent") {
    affichees = PAR_PAGE;
    peindre();
    return;
  }
  if (etat === "chargement") return;
  etat = "chargement";
  try {
    const reponse = await fetch("/api/ressources-211", { credentials: "same-origin", headers: { Accept: "application/json" } });
    const corps = reponse.ok ? await reponse.json() : null;
    if (corps?.disponible && Array.isArray(corps.ressources) && corps.ressources.length) {
      repertoire = corps;
      etat = "pret";
    } else {
      etat = "absent";
    }
  } catch {
    etat = "absent";
  }
  peindre();
}
