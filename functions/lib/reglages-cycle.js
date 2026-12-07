/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Délais d’inactivité et décompte des comptes facturés, par organisme.
   Lecture et écriture réservées à l’administration Unira. */

import { SCENARIO_CYCLE } from "./jeu-cycle-demo.js";
import {
  REGLAGES_CYCLE_DEFAUT,
  appliquerTransition,
  assurerCycle,
  estFacturable,
  normaliserReglages,
  transitionsAFaire,
} from "../../js/cycle-vie.js";
import { etatLocal } from "./etat.js";
import { assainirTexte } from "./journal.js";
import { modeStockageAdmin } from "./migration-admin.js";

export const ORGANISME_DEMO = "Maison des Berges";

export function nomOrganisme(valeur) {
  return assainirTexte(valeur, 80);
}

export function saisieReglagesCycle(champs) {
  const lu = (nom) => (champs && typeof champs.get === "function" ? champs.get(nom) : champs?.[nom]);
  return {
    organisme: nomOrganisme(lu("organisme")),
    reglages: normaliserReglages({
      rappelJours: lu("rappelJours"),
      desactivationJours: lu("desactivationJours"),
      archivageMois: lu("archivageMois"),
    }),
  };
}

function lignesDe(resultat) {
  if (Array.isArray(resultat?.results)) return resultat.results;
  if (Array.isArray(resultat)) return resultat;
  return [];
}

function stockMemoire(map) {
  return {
    async lireTout() {
      return [...map.entries()].map(([organisme, reglages]) => ({ organisme, ...normaliserReglages(reglages) }));
    },
    async enregistrer(organisme, reglages) {
      map.set(organisme, normaliserReglages(reglages));
    },
  };
}

function stockD1(db) {
  return {
    async lireTout() {
      const resultat = await db.prepare(
        "SELECT organisme, rappel_jours, desactivation_jours, archivage_mois FROM reglages_cycle",
      ).all();
      return lignesDe(resultat).map((ligne) => ({
        organisme: ligne.organisme,
        ...normaliserReglages({
          rappelJours: ligne.rappel_jours,
          desactivationJours: ligne.desactivation_jours,
          archivageMois: ligne.archivage_mois,
        }),
      }));
    },
    async enregistrer(organisme, reglages) {
      const r = normaliserReglages(reglages);
      await db.prepare(
        `INSERT INTO reglages_cycle (organisme, rappel_jours, desactivation_jours, archivage_mois)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(organisme) DO UPDATE SET
           rappel_jours = excluded.rappel_jours,
           desactivation_jours = excluded.desactivation_jours,
           archivage_mois = excluded.archivage_mois`,
      ).bind(organisme, r.rappelJours, r.desactivationJours, r.archivageMois).run();
    },
  };
}

async function stock(env) {
  const mode = await modeStockageAdmin(env);
  if (mode === "d1") return stockD1(env.UNIRA_DB);
  return stockMemoire(etatLocal(env).reglagesCycle);
}

export async function lireReglagesCycle(env) {
  try {
    const lignes = (await (await stock(env)).lireTout()).filter((ligne) => nomOrganisme(ligne.organisme));
    const parNom = new Map(lignes.map((ligne) => [ligne.organisme, ligne]));
    const noms = [ORGANISME_DEMO, ...lignes.map((ligne) => ligne.organisme).filter((nom) => nom !== ORGANISME_DEMO)];
    return noms.map((organisme) => ({ organisme, ...normaliserReglages(parNom.get(organisme) || REGLAGES_CYCLE_DEFAUT) }));
  } catch {
    return [{ organisme: ORGANISME_DEMO, ...REGLAGES_CYCLE_DEFAUT }];
  }
}

export async function enregistrerReglagesCycle(env, organisme, reglages) {
  const nom = nomOrganisme(organisme);
  if (!nom) return { ok: false, erreur: "organisme" };
  const normalises = normaliserReglages(reglages);
  await (await stock(env)).enregistrer(nom, normalises);
  return { ok: true, organisme: nom, reglages: normalises };
}

/** Décompte du jeu de démonstration, après application du cycle à la date du scénario. */
export function decompteFacturationDemo(organisme, reglagesParOrganisme = {}, aujourdhui, jeu = SCENARIO_CYCLE) {
  const nom = nomOrganisme(organisme) || ORGANISME_DEMO;
  const defaut = jeu?.organisme?.nom || ORGANISME_DEMO;
  const quand = aujourdhui || jeu?.aujourdhui;
  const personnes = structuredClone(jeu.personnes || []);
  for (const personne of personnes) {
    if (!personne.organismeCreateur) personne.organismeCreateur = defaut;
    assurerCycle(personne, quand);
    const r = normaliserReglages(reglagesParOrganisme[personne.organismeCreateur] || REGLAGES_CYCLE_DEFAUT);
    for (const transition of transitionsAFaire(personne, quand, r)) {
      appliquerTransition(personne, transition, { date: quand, heure: "12:00" }, "Unira");
    }
  }
  const liste = personnes.filter((personne) => (personne.organismeCreateur || defaut) === nom);
  return { facturables: liste.filter(estFacturable).length, total: liste.length };
}

export function enrichirDecompte(liste) {
  const parOrg = Object.fromEntries((liste || []).map((item) => [item.organisme, item]));
  return (liste || []).map((item) => ({ ...item, ...decompteFacturationDemo(item.organisme, parOrg) }));
}

export function decrireReglagesCycle(reglages) {
  const r = normaliserReglages(reglages);
  return `Désactivation ${r.desactivationJours} j, rappel ${r.rappelJours} j, archivage ${r.archivageMois} mois`;
}
