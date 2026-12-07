/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Réglages de la démonstration. Valeurs courtes, aucun secret. */

import { CLES_MODULE_HERITAGE, MODULES_DESACTIVABLES, cleReglage } from "../../js/modules-app.js";
import { etatLocal } from "./etat.js";
import { assainirTexte } from "./journal.js";
import { modeStockageAdmin } from "./migration-admin.js";

function defautsModules() {
  const valeurs = {};
  for (const module of MODULES_DESACTIVABLES) valeurs[cleReglage(module.id)] = "1";
  valeurs.module_messagerie = "1";
  valeurs.module_demandes = "1";
  return valeurs;
}

export const REGLAGES_DEFAUT = {
  bandeau_actif: "0",
  bandeau_texte: "",
  inscriptions_ouvertes: "1",
  ...defautsModules(),
};

const CLES = Object.keys(REGLAGES_DEFAUT);

function copierDefauts() {
  return { ...REGLAGES_DEFAUT };
}

function appliquerHeritage(reglages, presentes) {
  for (const id of CLES_MODULE_HERITAGE.messagerie) {
    const cle = cleReglage(id);
    if (!presentes.has(cle) && presentes.has("module_messagerie")) {
      reglages[cle] = reglages.module_messagerie;
    }
  }
  if (!presentes.has("module_acces") && presentes.has("module_demandes")) {
    reglages.module_acces = reglages.module_demandes;
  }
  return reglages;
}

function fusionner(lignes) {
  const reglages = copierDefauts();
  const presentes = new Set();
  for (const ligne of lignes) {
    if (!ligne || !CLES.includes(ligne.cle)) continue;
    reglages[ligne.cle] = String(ligne.valeur ?? "");
    presentes.add(ligne.cle);
  }
  return appliquerHeritage(reglages, presentes);
}

function reglagesMemoire(map) {
  return {
    async lireTout() {
      return fusionner([...map.entries()].map(([cle, valeur]) => ({ cle, valeur })));
    },
    async enregistrer(valeurs) {
      for (const cle of CLES) {
        if (valeurs[cle] != null) map.set(cle, String(valeurs[cle]));
      }
    },
    async reinitialiser() {
      map.clear();
    },
  };
}

function reglagesD1(db) {
  return {
    async lireTout() {
      const resultat = await db.prepare("SELECT cle, valeur FROM reglages_demo").all();
      return fusionner(resultat?.results ?? []);
    },
    async enregistrer(valeurs) {
      for (const cle of CLES) {
        if (valeurs[cle] == null) continue;
        await db.prepare(
          "INSERT INTO reglages_demo (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur",
        ).bind(cle, String(valeurs[cle])).run();
      }
    },
    async reinitialiser() {
      await db.prepare("DELETE FROM reglages_demo").run();
    },
  };
}

async function stockReglages(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return reglagesD1(env.UNIRA_DB);
  return reglagesMemoire(etatLocal(env).reglages);
}

export async function lireReglages(env) {
  try {
    return await (await stockReglages(env)).lireTout();
  } catch {
    return copierDefauts();
  }
}

export async function demandesOuvertes(env) {
  const reglages = await lireReglages(env);
  return reglages.inscriptions_ouvertes !== "0";
}

function moduleAllume(source, id) {
  return source[cleReglage(id)] !== "0";
}

export function reglagesPublics(reglages) {
  const source = reglages || REGLAGES_DEFAUT;
  const texte = assainirTexte(source.bandeau_texte, 180);
  const modules = {};
  for (const module of MODULES_DESACTIVABLES) {
    modules[module.id] = moduleAllume(source, module.id);
  }
  modules.messagerie = CLES_MODULE_HERITAGE.messagerie.some((id) => modules[id]);
  modules.demandes = modules.acces;
  return {
    bandeauActif: source.bandeau_actif === "1" && texte.length > 0,
    bandeauTexte: texte,
    modules,
  };
}

export function normaliserSaisie(formulaire) {
  const caseCochee = (nom) => String(formulaire.get(nom) ?? "") === "1";
  const valeurs = {
    bandeau_actif: caseCochee("bandeau_actif") ? "1" : "0",
    bandeau_texte: assainirTexte(formulaire.get("bandeau_texte"), 180),
    inscriptions_ouvertes: caseCochee("inscriptions_ouvertes") ? "1" : "0",
  };
  for (const module of MODULES_DESACTIVABLES) {
    const cle = cleReglage(module.id);
    const alias = module.aliasCle;
    valeurs[cle] = caseCochee(cle) || (alias && caseCochee(alias)) ? "1" : "0";
  }
  valeurs.module_messagerie = CLES_MODULE_HERITAGE.messagerie.some((id) => valeurs[cleReglage(id)] === "1") ? "1" : "0";
  valeurs.module_demandes = valeurs.module_acces;
  return valeurs;
}

export function decrireChangements(avant, apres) {
  const phrases = [];
  if (avant.bandeau_actif !== apres.bandeau_actif) {
    phrases.push(apres.bandeau_actif === "1" ? "Bandeau activé" : "Bandeau désactivé");
  }
  if (avant.bandeau_texte !== apres.bandeau_texte) phrases.push("Texte du bandeau modifié");
  if (avant.inscriptions_ouvertes !== apres.inscriptions_ouvertes) {
    phrases.push(apres.inscriptions_ouvertes === "1" ? "Inscriptions ouvertes" : "Inscriptions fermées");
  }
  for (const module of MODULES_DESACTIVABLES) {
    const cle = cleReglage(module.id);
    if (avant[cle] === apres[cle]) continue;
    phrases.push(apres[cle] === "0" ? `Masqué : ${module.libelle}` : `Affiché : ${module.libelle}`);
  }
  return phrases;
}

export async function enregistrerReglages(env, valeurs) {
  const stock = await stockReglages(env);
  await stock.enregistrer(valeurs);
}

export async function reinitialiserReglages(env) {
  const stock = await stockReglages(env);
  await stock.reinitialiser();
}
