#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Génère un lien d’accès temporaire. Aucune dépendance.
   Le secret vient de l’environnement, jamais du dépôt.
   La signature est celle de functions/_middleware.js. */

import path from "node:path";
import { pathToFileURL } from "node:url";

import { genererJetonAcces } from "../functions/_middleware.js";

const ORIGINE_DEFAUT = "https://unira.le-radar.ca";

export function formaterHeureMontreal(date) {
  const parties = new Intl.DateTimeFormat("fr-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const valeur = (type) => parties.find((partie) => partie.type === type)?.value ?? "";
  return `${valeur("day")} ${valeur("month")} ${valeur("year")} à ${valeur("hour")} h ${valeur("minute")} (heure de Montréal)`;
}

function afficherAide() {
  console.log(`Usage : node scripts/generer-lien-demo.mjs [--heures N] [--espace membre|intervenant] [--origine URL]

Génère un lien d’accès temporaire vers la démo Unira.
Durée par défaut : 12 heures. L’expiration est affichée pour America/Toronto.

Le secret est lu dans l’environnement, jamais écrit ici :
  SESSION_SECRET   secret qui signe les sessions, s’il est défini sur Pages
  DEMO_PASS        utilisé seulement si SESSION_SECRET est absent`);
}

export function lireOptions(args) {
  const options = { heures: 12, espace: "membre", origine: ORIGINE_DEFAUT, aide: false };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      options.aide = true;
    } else if (arg === "--heures") {
      options.heures = Number(args[i + 1]);
      i += 1;
    } else if (arg.startsWith("--heures=")) {
      options.heures = Number(arg.slice("--heures=".length));
    } else if (arg === "--espace") {
      options.espace = args[i + 1];
      i += 1;
    } else if (arg.startsWith("--espace=")) {
      options.espace = arg.slice("--espace=".length);
    } else if (arg === "--origine") {
      options.origine = args[i + 1];
      i += 1;
    } else if (arg.startsWith("--origine=")) {
      options.origine = arg.slice("--origine=".length);
    } else {
      throw new Error(`Option inconnue : ${arg}`);
    }
  }
  return options;
}

function milieu() {
  const secret = String(process.env.SESSION_SECRET ?? "").trim();
  const passe = String(process.env.DEMO_PASS ?? "").trim();
  if (!secret && !passe) {
    throw new Error("Indiquez SESSION_SECRET, ou DEMO_PASS si Pages n’a pas de SESSION_SECRET.");
  }
  return secret ? { SESSION_SECRET: secret, DEMO_PASS: passe } : { DEMO_PASS: passe };
}

function originePropre(valeur) {
  let url;
  try {
    url = new URL(valeur);
  } catch {
    throw new Error("L’option --origine doit être une adresse http ou https.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("L’option --origine doit être une adresse http ou https.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("L’option --origine ne doit contenir ni secret, ni requête, ni ancre.");
  }
  const chemin = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
  return `${url.origin}${chemin}`;
}

async function main() {
  let options;
  try {
    options = lireOptions(process.argv.slice(2));
  } catch (erreur) {
    console.error(erreur instanceof Error ? erreur.message : "Option invalide.");
    process.exitCode = 1;
    return;
  }
  if (options.aide) {
    afficherAide();
    return;
  }
  if (options.espace !== "membre" && options.espace !== "intervenant") {
    console.error("L’option --espace doit être membre ou intervenant.");
    process.exitCode = 1;
    return;
  }
  let origine;
  let env;
  try {
    origine = originePropre(options.origine);
    env = milieu();
  } catch (erreur) {
    console.error(erreur instanceof Error ? erreur.message : "Génération impossible.");
    process.exitCode = 1;
    return;
  }
  let cree;
  try {
    cree = await genererJetonAcces(env, { heures: options.heures, espace: options.espace });
  } catch {
    console.error("L’option --heures doit être un nombre d’heures plus grand que zéro, au plus 366 jours.");
    process.exitCode = 1;
    return;
  }
  console.log("Lien d’accès temporaire :");
  console.log(`${origine}/connexion?jeton=${cree.jeton}`);
  console.log("");
  console.log(`Il expire le ${formaterHeureMontreal(new Date(cree.expiration))}.`);
}

const argument = process.argv[1];
const direct = argument && import.meta.url === pathToFileURL(path.resolve(argument)).href;
if (direct) await main();
