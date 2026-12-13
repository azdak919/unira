/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Remplace un <select> natif par md-outlined-select (Material Web 2.5),
   tout en gardant le select pour l’envoi du formulaire et l’absence de script. */

import { chargerMaterialWebClassique } from "./bibliotheques.js";

// Heures et fin d’une rencontre : listes natives (les libellés de fin suivent le début).
const IGNORES = new Set(["consentement-duree", "audio-micro", "audio-sortie", "rdv-heure", "rdv-duree", "rappel-heure", "deplacer-cible"]);

let pret = null;

function charger() {
  pret ??= chargerMaterialWebClassique();
  return pret;
}

function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[caractere]));
}

function texteEtiquette(select) {
  const aria = (select.getAttribute("aria-label") || "").trim();
  if (aria) return aria;
  if (select.id) {
    const liee = document.querySelector(`label[for="${CSS.escape(select.id)}"]`);
    if (liee) return premierTexte(liee);
  }
  const parent = select.closest("label");
  return parent ? premierTexte(parent) : "Choisir";
}

function premierTexte(element) {
  for (const noeud of element.childNodes) {
    if (noeud.nodeType === Node.TEXT_NODE) {
      const texte = noeud.textContent.replace(/\s+/g, " ").trim();
      if (texte) return texte;
    }
    if (noeud.nodeType === Node.ELEMENT_NODE && !noeud.matches("select, md-outlined-select, .select-materiel, .aide, .meta, .indice")) {
      const texte = noeud.textContent.replace(/\s+/g, " ").trim();
      if (texte) return texte;
    }
  }
  return element.textContent.replace(/\s+/g, " ").trim();
}

function optionsHtml(select) {
  return [...select.options].map((option) => {
    const choisi = option.selected ? " selected" : "";
    return `<md-select-option value="${echapper(option.value)}"${choisi}><div slot="headline">${echapper(option.textContent)}</div></md-select-option>`;
  }).join("");
}

function peindre(select) {
  // Le select natif devient caché : s’il avait le focus (afficher({ focus })), on le passe au menu.
  const avaitFocus = document.activeElement === select;
  let boite = select.closest(".select-materiel");
  if (!boite) {
    boite = document.createElement("span");
    boite.className = "select-materiel";
    select.replaceWith(boite);
    boite.append(select);
  }
  let menu = boite.querySelector("md-outlined-select");
  if (!menu) {
    menu = document.createElement("md-outlined-select");
    menu.className = "select-md";
    if (select.id) menu.id = `${select.id}-md`;
    menu.setAttribute("aria-label", texteEtiquette(select));
    menu.required = select.required;
    menu.disabled = select.disabled;
    select.classList.add("select-natif-masque");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    boite.append(menu);
    menu.addEventListener("change", () => {
      if (select.value === menu.value) return;
      select.value = menu.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    if (select.id) {
      const etiquette = document.querySelector(`label[for="${CSS.escape(select.id)}"]`);
      if (etiquette && menu.id) etiquette.setAttribute("for", menu.id);
    }
  }
  const html = optionsHtml(select);
  if (menu.dataset.options !== html) {
    menu.innerHTML = html;
    menu.dataset.options = html;
  }
  if (menu.value !== select.value) menu.value = select.value;
  if (avaitFocus) {
    const poser = () => menu.focus({ preventScroll: true });
    if (menu.updateComplete) menu.updateComplete.then(poser);
    else poser();
  }
}

export function ignorerSelectMateriel(select) {
  return IGNORES.has(select.id);
}

export async function ameliorerSelects(racine = document) {
  if (!await charger()) return;
  for (const select of racine.querySelectorAll("select")) {
    if (ignorerSelectMateriel(select)) continue;
    peindre(select);
  }
}
