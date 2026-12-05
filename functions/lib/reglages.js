/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Réglages de la démonstration. Valeurs courtes, aucun secret. */

import { etatLocal } from "./etat.js";
import { assainirTexte } from "./journal.js";
import { modeStockageAdmin } from "./migration-admin.js";

export const REGLAGES_DEFAUT = {
  bandeau_actif: "0",
  bandeau_texte: "",
  inscriptions_ouvertes: "1",
  module_messagerie: "1",
  module_documents: "1",
  module_demandes: "1",
  module_formulaires: "1",
};

const CLES = Object.keys(REGLAGES_DEFAUT);

function copierDefauts() {
  return { ...REGLAGES_DEFAUT };
}

function fusionner(lignes) {
  const reglages = copierDefauts();
  for (const ligne of lignes) {
    if (!ligne || !CLES.includes(ligne.cle)) continue;
    reglages[ligne.cle] = String(ligne.valeur ?? "");
  }
  return reglages;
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

export function reglagesPublics(reglages) {
  const source = reglages || REGLAGES_DEFAUT;
  const texte = assainirTexte(source.bandeau_texte, 180);
  return {
    bandeauActif: source.bandeau_actif === "1" && texte.length > 0,
    bandeauTexte: texte,
    modules: {
      messagerie: source.module_messagerie !== "0",
      documents: source.module_documents !== "0",
      demandes: source.module_demandes !== "0",
      formulaires: source.module_formulaires !== "0",
    },
  };
}

export function normaliserSaisie(formulaire) {
  const caseCochee = (nom) => String(formulaire.get(nom) ?? "") === "1";
  return {
    bandeau_actif: caseCochee("bandeau_actif") ? "1" : "0",
    bandeau_texte: assainirTexte(formulaire.get("bandeau_texte"), 180),
    inscriptions_ouvertes: caseCochee("inscriptions_ouvertes") ? "1" : "0",
    module_messagerie: caseCochee("module_messagerie") ? "1" : "0",
    module_documents: caseCochee("module_documents") ? "1" : "0",
    module_demandes: caseCochee("module_demandes") ? "1" : "0",
    module_formulaires: caseCochee("module_formulaires") ? "1" : "0",
  };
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
  const modules = [
    ["module_messagerie", "Messagerie masquée", "Messagerie affichée"],
    ["module_documents", "Documents masqués", "Documents affichés"],
    ["module_demandes", "Demandes d’accès masquées", "Demandes d’accès affichées"],
    ["module_formulaires", "Formulaires masqués", "Formulaires affichés"],
  ];
  for (const [cle, masque, affiche] of modules) {
    if (avant[cle] === apres[cle]) continue;
    phrases.push(apres[cle] === "0" ? masque : affiche);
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
