/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Composant « Lieu », partie légère chargée avec la page : le bouton « Voir sur la carte »,
   les champs d’un lieu (un champ par valeur) et le lien « Itinéraire ».
   La fenêtre, la carte (MapLibre) et la recherche (Photon, par Unira) se chargent au premier geste. */

import { echapper } from "./texte.js";
import { SANS_GESTIONNAIRE } from "./gestionnaires.js";

export const CHAMPS_LIEU = [
  ["nom", "Nom du lieu", 120, "organization"],
  ["adresse", "Adresse", 160, "street-address"],
  ["ville", "Ville", 80, "address-level2"],
  ["code", "Code postal", 7, "postal-code"],
  ["salle", "Salle ou local", 60, "off"],
];

function nombre(valeur) {
  const n = Number.parseFloat(valeur);
  return Number.isFinite(n) ? n : null;
}

/** « Nom, salle, adresse, ville, code postal », sans morceau vide ni doublon. */
export function adresseComplete(lieu = {}) {
  const morceaux = [lieu.nom, lieu.salle, lieu.adresse, lieu.ville, lieu.code || lieu.codePostal]
    .map((morceau) => String(morceau || "").trim())
    .filter(Boolean);
  return morceaux.filter((morceau, i) => morceaux.indexOf(morceau) === i).join(", ");
}

/** Lieu tapé dans les champs séparés → le texte enregistré (le modèle de données ne change pas). */
export function composerLieu(donnees, prefixe = "lieu") {
  const lire = (cle) => String(donnees.get(`${prefixe}-${cle}`) || "").trim();
  return adresseComplete({ nom: lire("nom"), salle: lire("salle"), adresse: lire("adresse"), ville: lire("ville"), code: lire("code").toUpperCase() });
}

/** Ce qu’on peut montrer sur une carte : pas « Au téléphone », pas « En ligne », pas un lieu vide. */
export function lieuCartographiable(texte) {
  const lieu = String(texte || "").trim();
  if (!lieu) return false;
  return !/^(au|par) t[ée]l[ée]phone|^en ligne|^en visio|^en personne, avec/i.test(lieu);
}

/**
 * « Itinéraire » : l’application de cartes du téléphone (geo: sur Android, Plans sur iPhone),
 * sinon OpenStreetMap.
 */
export function lienItineraire({ adresse = "", nom = "", lat = null, lon = null } = {}, agent = globalThis.navigator?.userAgent || "") {
  const a = nombre(lat);
  const o = nombre(lon);
  const coords = a != null && o != null;
  const texte = encodeURIComponent(adresse || nom);
  if (/Android/i.test(agent)) return coords ? `geo:${a},${o}?q=${a},${o}(${encodeURIComponent(nom || adresse)})` : `geo:0,0?q=${texte}`;
  if (/iPhone|iPad|iPod/i.test(agent)) return coords ? `https://maps.apple.com/?daddr=${a},${o}&q=${encodeURIComponent(nom || adresse)}` : `https://maps.apple.com/?daddr=${texte}`;
  // Ordinateur : Google Maps, que les gens connaissent ; il trace l’itinéraire depuis leur position.
  return coords
    ? `https://www.google.com/maps/dir/?api=1&destination=${a}%2C${o}`
    : `https://www.google.com/maps/dir/?api=1&destination=${texte}`;
}

/** Le bouton qui ouvre la carte par-dessus la page. Rien n’est chargé avant le clic. */
export function htmlBoutonCarte({ nom = "", adresse = "", lat = "", lon = "", classe = "btn btn-avec-icone btn-carte" } = {}) {
  if (!lieuCartographiable(adresse)) return "";
  const coords = lat !== "" && lon !== "" ? ` data-lieu-lat="${echapper(lat)}" data-lieu-lon="${echapper(lon)}"` : "";
  const icone = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.25" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  return `<button type="button" class="${echapper(classe)}" data-lieu-carte data-lieu-nom="${echapper(nom)}" data-lieu-adresse="${echapper(adresse)}"${coords} aria-haspopup="dialog">${icone}<span>Voir sur la carte</span></button>`;
}

/**
 * Les champs d’un lieu : une recherche (Photon, par Unira), puis un champ par valeur.
 * La saisie à la main reste possible ; le choix d’une suggestion remplit les champs.
 */
export function htmlChampsLieu({ prefixe = "lieu", legende = "Lieu", valeurs = {}, compact = false } = {}) {
  const p = echapper(prefixe);
  const champs = CHAMPS_LIEU.map(([cle, libelle, max, auto]) => {
    const id = `${p}-${cle}`;
    const large = cle === "nom" || cle === "adresse" ? " lieu-champ-large" : "";
    return `<div class="field lieu-champ lieu-champ-${cle}${large}"><label for="${id}">${libelle}</label><input id="${id}" name="${id}" maxlength="${max}" autocomplete="${auto}" value="${echapper(valeurs[cle] || "")}" ${SANS_GESTIONNAIRE}></div>`;
  }).join("");
  // Compact (fenêtre « Planifier », à la Google Agenda) : une seule ligne « Ajouter un lieu » ;
  // les champs détaillés se déplient au choix d’une suggestion ou à la demande.
  const rempli = CHAMPS_LIEU.some(([cle]) => valeurs[cle]);
  const grille = compact
    ? `<details class="lieu-manuel"${rempli ? " open" : ""}><summary>Saisir l’adresse à la main</summary><div class="lieu-grille">${champs}</div></details>`
    : `<div class="lieu-grille">${champs}</div>`;
  return `<fieldset class="choix-groupe lieu-champs${compact ? " lieu-compact" : ""}" data-lieu-champs="${p}">
    <legend${compact ? ' class="sr-only"' : ""}>${echapper(legende)} <span class="aide">Facultatif</span></legend>
    <div class="field lieu-recherche">
      <label for="${p}-recherche"${compact ? ' class="sr-only"' : ""}>Chercher un lieu</label>
      <input id="${p}-recherche" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${p}-suggestions" autocomplete="off" enterkeyhint="search" maxlength="120" data-lieu-recherche="${p}" placeholder="${compact ? "Ajouter un lieu" : "Nom ou adresse"}" ${SANS_GESTIONNAIRE}>
      <ul class="lieu-suggestions" id="${p}-suggestions" role="listbox" aria-label="Lieux trouvés" hidden></ul>
      <p class="meta lieu-etat" id="${p}-etat" aria-live="polite"></p>
    </div>
    ${grille}
  </fieldset>`;
}

/** Délégation : la fenêtre et la recherche se chargent au premier geste seulement. */
export function brancherLieux(doc) {
  doc.addEventListener("click", (event) => {
    const bouton = event.target.closest?.("[data-lieu-carte]");
    if (!bouton) return;
    event.preventDefault();
    import("./lieu-fenetre.js")
      .then((module) => module.ouvrirLieu(doc, bouton))
      .catch(() => {
        // Même sans le module, l’adresse reste écrite sur la fiche ; on n’ouvre rien.
        bouton.dataset.lieuEchec = "1";
      });
  });
  const activer = (event) => {
    const champ = event.target.closest?.("[data-lieu-recherche]");
    if (!champ || champ.dataset.lieuActif) return;
    champ.dataset.lieuActif = "1";
    import("./lieu-recherche.js").then((module) => module.activerRecherche(doc, champ, event.type === "input")).catch(() => {
      delete champ.dataset.lieuActif;
    });
  };
  doc.addEventListener("focusin", activer);
  doc.addEventListener("input", activer);
}

/** « Copier » discret, à côté de l’action principale d’une zone ; le nom complet passe au lecteur d’écran. */
export function htmlBoutonCopier(valeur, quoi) {
  if (!valeur) return "";
  const icone = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  return `<button type="button" class="btn btn-discret btn-avec-icone btn-copier" data-copier="${echapper(valeur)}" aria-label="Copier ${echapper(quoi)}">${icone}<span>Copier</span></button>`;
}

/** Zone « Adresse » d’une fiche : l’adresse, puis « Voir sur la carte » (action principale) et « Copier ». */
export function htmlZoneAdresse({ nom = "", adresse = "" } = {}) {
  if (!adresse) return "";
  return `<span class="zone-valeur" data-prive>${echapper(adresse)}</span><span class="zone-actions">${htmlBoutonCarte({ nom, adresse })}${htmlBoutonCopier(adresse, "l’adresse")}</span>`;
}
