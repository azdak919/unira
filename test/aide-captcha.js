/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Aide de test : résout un défi ALTCHA facile, signé avec le secret du milieu de test,
   pour que les tests de connexion passent la vérification antirobot comme un navigateur. */

import { createHash } from "node:crypto";

import { creerDefi } from "../functions/lib/altcha.js";

export async function solutionCaptcha(env, maxnumber = 50) {
  const defi = await creerDefi(env, { maxnumber });
  for (let nombre = 0; nombre <= defi.maxnumber; nombre += 1) {
    const essai = createHash("sha256").update(defi.salt + String(nombre)).digest("hex");
    if (essai === defi.challenge) {
      const charge = { algorithm: defi.algorithm, challenge: defi.challenge, number: nombre, salt: defi.salt, signature: defi.signature };
      return Buffer.from(JSON.stringify(charge)).toString("base64");
    }
  }
  throw new Error("défi introuvable");
}

// Ajoute le champ altcha à un POST /connexion qui n’en a pas.
export async function avecCaptcha(chemin, options, env) {
  const methode = String(options?.method || "GET").toUpperCase();
  if (String(chemin).split("?")[0] !== "/connexion" || methode !== "POST" || !options?.champs) return options;
  if ("altcha" in options.champs) return options;
  return { ...options, champs: { ...options.champs, altcha: await solutionCaptcha(env) } };
}

// « Prénom Nom de famille » → champs prenom et nom_famille du formulaire de demande,
// plus une date de naissance d’adulte (exigée de l’usager, ignorée pour les autres).
// age14 : case « J’ai 14 ans ou plus » de l’intervenant (ignorée pour un usager, qui donne sa date de naissance).
export function champsNom(nom, naissance = { jour: "15", mois: "6", annee: "1990" }, { age14 = "oui" } = {}) {
  const [prenom = "", ...reste] = String(nom ?? "").trim().split(/\s+/);
  return {
    prenom,
    nom_famille: reste.join(" "),
    naissance_jour: naissance.jour,
    naissance_mois: naissance.mois,
    naissance_annee: naissance.annee,
    ...(age14 ? { age14 } : {}),
  };
}
