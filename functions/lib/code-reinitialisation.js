/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Émission d’un code de réinitialisation par un intervenant actif ayant accès au dossier.
   Le code (8 caractères, 24 h, une seule fois) n’est renvoyé qu’à cet appel. */

import { emettreCodeComptoir } from "./confirmation-courriel.js";
import { noterCompte } from "./journal-compte.js";
import { noterJournal } from "./journal.js";
import { aLienDossier } from "./liens-dossier.js";
import { normaliserIdentifiant } from "./mots-de-passe.js";
import { creerStockage } from "./stockage.js";

function propre(valeur, max) {
  return [...String(valeur ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").normalize("NFC").trim().replace(/\s+/g, " ")].slice(0, max).join("");
}

function nomNorme(valeur) {
  return propre(valeur, 120).toLocaleLowerCase("fr");
}

function intervenantActif(compte) {
  return Boolean(compte && compte.statut === "approuve" && (compte.role === "intervenant" || compte.role === "organisme"));
}

async function trouverUsager(env, { identifiant, prenom, nom, naissance }) {
  const stockage = creerStockage(env);
  const brut = String(identifiant ?? "").trim().slice(0, 254);
  const id = normaliserIdentifiant(brut) || brut;
  if (id) {
    const compte = await stockage.parIdentifiant(id);
    if (compte && compte.statut === "approuve" && compte.role === "membre") return compte;
    return null;
  }
  const date = String(naissance ?? "").trim();
  const compose = nomNorme([prenom, nom].filter(Boolean).join(" "));
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || compose.length < 3) return null;
  const candidats = (await stockage.lister()).filter((compte) => (
    compte.statut === "approuve"
    && compte.role === "membre"
    && compte.date_naissance === date
    && nomNorme(compte.nom || `${compte.prenom || ""} ${compte.nom_famille || ""}`) === compose
  ));
  return candidats.length === 1 ? candidats[0] : null;
}

/**
 * Même effet que l’émission par l’administration : le mot de passe actuel et la
 * double authentification tombent, un code de 8 caractères est remis une fois.
 * 403 si l’intervenant n’est pas actif ou n’a pas de lien avec le dossier.
 */
export async function emettreCodeParIntervenant(env, intervenant, cible, maintenant = Date.now()) {
  if (!intervenantActif(intervenant)) return { ok: false, statut: 403 };
  const usager = await trouverUsager(env, cible || {});
  if (!usager) return { ok: false, statut: 403 };
  if (!(await aLienDossier(env, intervenant.id, usager.id))) return { ok: false, statut: 403 };
  const stockage = creerStockage(env);
  await stockage.desactiverTotp(usager.id);
  const code = await emettreCodeComptoir(env, usager, maintenant);
  const fixe = await stockage.parId(usager.id);
  await stockage.changerMotDePasse(usager.id, { sel: fixe.sel, iterations: fixe.iterations, passe_hmac: `reinitialise:${crypto.randomUUID()}` });
  const auteur = propre(intervenant.nom, 80);
  await noterCompte(env, usager.id, "code_comptoir", auteur ? `Par ${auteur}` : "Par un intervenant", maintenant);
  await noterJournal(env, {
    auteur,
    categorie: "compte",
    evenement: "acces_reinitialise",
    sujet: usager.identifiant,
    detail: "Code de réinitialisation remis en personne",
    cree_le: maintenant,
  });
  return { ok: true, code, usagerId: usager.id };
}
