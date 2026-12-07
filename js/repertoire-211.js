/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Ressources : une seule liste, tirée du répertoire du 211. Les fiches viennent de /api/ressources-211
   (même domaine) : le navigateur ne contacte jamais le 211, qui ne voit donc pas qui cherche quoi.
   Les rubriques d’une fiche ne sont remplies qu’avec les champs du 211 ; sans donnée, la rubrique n’existe pas. */

import { SANS_GESTIONNAIRE } from "./gestionnaires.js";
import { htmlBoutonCarte, htmlBoutonCopier } from "./lieu.js";
import { echapper, formaterDateLongue } from "./texte.js";

const PAR_PAGE = 12;
const LARGE = "(min-width: 48rem) and (min-height: 32rem)";
// Valeur de repli de l’importateur quand la fiche n’a pas d’heures : ce n’est pas une donnée.
const HORAIRE_ABSENT = /^voir la fiche du 211$/i;

let etat = "inconnu"; // inconnu, chargement, pret, absent
let repertoire = null;
let affichees = PAR_PAGE;
let ecouteurs = false;
let recherche = "";
let categorie = "";

/** Les fiches chargées : la mini-liste par texto s’y réfère. */
export function catalogue211() {
  return repertoire?.ressources || [];
}

/** Les catégories qui existent dans les fiches, jamais une liste écrite à la main. */
export function categoriesDe(r) {
  return r.categories?.length ? r.categories : [r.categorie].filter(Boolean);
}

export function categories211(ressources) {
  return [...new Set((ressources || []).flatMap(categoriesDe))].sort((a, b) => a.localeCompare(b, "fr"));
}

function phraseHoraires(role) {
  return role === "intervenant"
    ? "Les horaires changent : appelez avant d’y envoyer la personne."
    : "Les horaires changent : appelle avant d’y aller.";
}

function boutonAppel211() {
  return `<a class="btn btn-discret btn-avec-icone ressources-211" href="tel:211"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.6 3.5 9 3l1.7 4.2-1.9 1.4a11 11 0 0 0 5.6 5.6l1.4-1.9L20 13.9l-.5 2.4a2.5 2.5 0 0 1-2.5 2c-7.2 0-13-5.8-13-13a2.5 2.5 0 0 1 2.6-1.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Appeler le 211</span></a>`;
}

/** La page : l’emplacement où le répertoire se peint. `mini` : cases de mini-liste (intervenant, avec un usager choisi). */
export function sectionRepertoire211({ role = "membre", mini = false } = {}) {
  return `<section class="repertoire-211" data-repertoire-211 data-role="${echapper(role)}"${mini ? " data-mini-liste" : ""} aria-label="Ressources">${contenu(role)}</section>`;
}

function contenu(role) {
  if (etat === "absent") {
    return `<p class="notice">${role === "intervenant" ? "Le répertoire n’est pas disponible pour l’instant. Composez le 211." : "Le répertoire n’est pas disponible pour l’instant. Appelle le 211, on te dirigera."}</p><div class="actions">${boutonAppel211()}</div>`;
  }
  if (etat !== "pret") return `<p class="meta" role="status">Chargement des ressources…</p>`;
  const puces = [["", "Tout"], ...categories211(repertoire.ressources).map((c) => [c, c])]
    .map(([valeur, libelle]) => `<md-filter-chip label="${echapper(libelle)}" data-categorie="${echapper(valeur)}"${valeur === categorie ? " selected" : ""}></md-filter-chip>`).join("");
  return `<div class="ressources-haut">
    <div class="ressources-recherche">
      <div class="field"><label class="sr-only" for="recherche-211">Chercher une ressource</label><input id="recherche-211" type="search" data-filtre-211 placeholder="Nom, quartier, service" value="${echapper(recherche)}" autocomplete="off" ${SANS_GESTIONNAIRE}></div>
    </div>
    <div class="ressources-puces"><md-chip-set aria-label="Catégorie">${puces}</md-chip-set></div>
  </div>
  <div class="ressources-ligne"><p class="meta ressources-compte" role="status" aria-live="polite" data-compte-211></p>${boutonAppel211()}</div>
  <p class="meta">${phraseHoraires(role)}</p>
  <div class="pile pres-liste" data-liste-211></div>
  <div class="actions"><button type="button" class="btn" data-plus-211 hidden>Voir plus</button></div>
  <p class="meta ressources-credit">${echapper(phraseCredit())}</p>`;
}

function phraseCredit() {
  const date = /^\d{4}-\d{2}-\d{2}/.exec(repertoire.genere_le || "")?.[0];
  return `Fiches : Centre d’information et de référence (CIR) Québec et régions, 211${date ? `. Mises à jour le ${formaterDateLongue(date)}` : ""}.`;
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

function rubrique(titre, valeur) {
  return valeur ? `<div><dt>${titre}</dt><dd>${echapper(valeur)}</dd></div>` : "";
}

export function carte211(r, { choix = false } = {}) {
  const tel = decouperTelephone(r.telephone);
  const horaire = HORAIRE_ABSENT.test(String(r.horaire || "").trim()) ? "" : r.horaire;
  const note = [tel.libelle, tel.poste].filter(Boolean).join(", ");
  const appel = tel.numero
    ? `<a class="btn primary btn-avec-icone btn-appeler" href="${echapper(tel.href)}"${note ? ` aria-label="Appeler ${echapper(r.nom)} au ${echapper(tel.numero)}, ${echapper(note)}"` : ""}><svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.6 3.5 9 3l1.7 4.2-1.9 1.4a11 11 0 0 0 5.6 5.6l1.4-1.9L20 13.9l-.5 2.4a2.5 2.5 0 0 1-2.5 2c-7.2 0-13-5.8-13-13a2.5 2.5 0 0 1 2.6-1.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Appeler le ${echapper(tel.numero)}</span></a>`
    : "";
  const autreContact = tel.numero ? "" : rubrique("Téléphone", tel.libelle);
  const carte = htmlBoutonCarte({ nom: r.nom, adresse: r.lieu });
  const copie = tel.numero ? htmlBoutonCopier(tel.numero, "le numéro") : "";
  const actions = appel || carte || copie ? `<div class="ressource-actions">${appel}${carte}${copie}</div>` : "";
  const detail = [rubrique("S’y rendre", r.acces), rubrique("Public", r.public), rubrique("Apporter", r.apporter), rubrique("À savoir", r.avis), rubrique("Frais", r.frais)].join("");
  const resume = [rubrique("Heures", horaire), autreContact, r.lieu ? `<div><dt>Adresse</dt><dd data-prive>${echapper(r.lieu)}</dd></div>` : ""].join("");
  const plus = detail ? `<details class="ressource-details"><summary>S’y rendre, public, quoi apporter</summary><dl class="ressource-faits">${detail}</dl></details>` : "";
  const noteTel = note ? `<p class="meta ressource-note">${echapper(note)}</p>` : "";
  const caseChoix = choix
    ? `<label class="ligne-choix"><input type="checkbox" name="ressource" value="${echapper(r.id)}" form="mini-liste"> Inclure dans la mini-liste</label>`
    : "";
  return `<article class="panel ressource-carte"><div class="ressource-entete"><h3>${echapper(r.nom)}</h3><span class="pill pill-cours">${echapper(r.categorie)}</span></div><dl class="ressource-faits">${resume}</dl>${actions}${noteTel}${plus}${caseChoix}</article>`;
}

function sansAccents(texte) {
  return String(texte || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filtrer211(ressources, recherche, categorie) {
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  return ressources.filter((r) => {
    if (categorie && !categoriesDe(r).includes(categorie)) return false;
    if (!mots.length) return true;
    const texte = sansAccents([r.nom, r.lieu, r.public, r.secteurs, r.categorie, r.acces].join(" "));
    return mots.every((mot) => texte.includes(mot));
  });
}

function peindreListe(section) {
  const liste = section.querySelector("[data-liste-211]");
  if (!liste) return;
  const role = section.dataset.role || "membre";
  const trouvees = filtrer211(repertoire.ressources, recherche, categorie);
  liste.innerHTML = trouvees.slice(0, affichees).map((r) => carte211(r, { choix: section.hasAttribute("data-mini-liste") })).join("")
    || `<p class="empty-state">${role === "intervenant" ? "Aucune ressource ne correspond. Essayez un autre mot, ou composez le 211." : "Aucune ressource ne correspond. Essaie un autre mot, ou appelle le 211."}</p>`;
  // Large : les détails sont ouverts. Petit écran : fiche résumée, détails au toucher.
  if (window.matchMedia(LARGE).matches) liste.querySelectorAll("details").forEach((d) => { d.open = true; });
  const compte = section.querySelector("[data-compte-211]");
  if (compte) compte.textContent = `${trouvees.length} ressource${trouvees.length > 1 ? "s" : ""}${categorie ? ` : ${categorie}` : ""}`;
  const plus = section.querySelector("[data-plus-211]");
  if (plus) plus.hidden = trouvees.length <= affichees;
}

function peindre() {
  const section = document.querySelector("[data-repertoire-211]");
  if (!section) return;
  section.innerHTML = contenu(section.dataset.role || "membre");
  if (etat === "pret") peindreListe(section);
  // Les puces collent sous l’en-tête, quelle qu’en soit la hauteur.
  const entete = document.querySelector(".admin-header");
  if (entete) section.style.setProperty("--haut-entete", `${entete.offsetHeight}px`);
}

function brancherEcouteurs() {
  if (ecouteurs) return;
  ecouteurs = true;
  document.addEventListener("input", (event) => {
    if (!event.target.closest?.("[data-filtre-211]")) return;
    recherche = event.target.value || "";
    affichees = PAR_PAGE;
    const section = event.target.closest("[data-repertoire-211]");
    if (section) peindreListe(section);
  });
  document.addEventListener("keydown", (event) => {
    // La recherche ne doit jamais envoyer un formulaire.
    if (event.key === "Enter" && event.target.closest?.("[data-filtre-211]")) event.preventDefault();
  });
  document.addEventListener("click", (event) => {
    const puce = event.target.closest?.("md-filter-chip[data-categorie]");
    const section = event.target.closest?.("[data-repertoire-211]");
    if (puce && section) {
      // Un seul choix à la fois : une puce déjà choisie qu’on touche de nouveau revient à « Tout ».
      categorie = puce.selected ? puce.dataset.categorie : "";
      section.querySelectorAll("md-filter-chip[data-categorie]").forEach((p) => { p.selected = p.dataset.categorie === categorie; });
      affichees = PAR_PAGE;
      peindreListe(section);
      return;
    }
    const bouton = event.target.closest?.("[data-plus-211]");
    if (!bouton || !section) return;
    affichees += PAR_PAGE;
    peindreListe(section);
  });
}

let materiel = null;
function chargerPuces() {
  materiel ??= import("../vendor/material-web/material-web.js").then(() => true, () => false);
  return materiel;
}

// Appelée après chaque rendu : charge une seule fois, puis repeint la section si elle est à l’écran.
export async function preparerRepertoire211() {
  if (!document.querySelector("[data-repertoire-211]")) return;
  brancherEcouteurs();
  await chargerPuces();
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
