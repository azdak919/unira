/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Défi ALTCHA (preuve de travail SHA-256) signé par HMAC. Le navigateur cherche
   le nombre ; le serveur ne calcule qu’un condensé et une signature. */

import { depuisHex, hmacHex, identique, sha256Hex } from "./codec.js";

// Difficulté : de l’ordre de 125 000 calculs SHA-256 en moyenne. Quelques secondes au plus
// sur un vieux téléphone ; coûteux pour un robot qui multiplie les essais. Le serveur, lui,
// ne vérifie qu’un seul calcul.
export const MAX_NUMBER = 250_000;
export const MAX_NUMBER_PLAFOND = 1_000_000;
const DUREE_MS = 5 * 60 * 1000;

async function secretAltcha(env) {
  const fourni = String(env?.ALTCHA_SECRET ?? "").trim();
  if (fourni) return fourni;
  const session = String(env?.SESSION_SECRET ?? "").trim();
  if (session) return hmacHex(session, "unira-altcha-v1");
  return hmacHex("unira-altcha-v1", String(env?.DEMO_PASS ?? ""));
}

function expirationDe(sel) {
  const coupure = String(sel ?? "").indexOf("?");
  if (coupure < 0) return null;
  const brut = new URLSearchParams(sel.slice(coupure + 1)).get("expires");
  const secondes = Number(brut);
  if (!Number.isFinite(secondes)) return null;
  return secondes;
}

export async function creerDefi(env, { maxnumber = MAX_NUMBER, maintenant = Date.now() } = {}) {
  const plafond = Math.min(Math.max(Number(maxnumber) || MAX_NUMBER, 1), MAX_NUMBER_PLAFOND);
  const alea = [...crypto.getRandomValues(new Uint8Array(12))].map((o) => o.toString(16).padStart(2, "0")).join("");
  const expire = Math.floor((maintenant + DUREE_MS) / 1000);
  const salt = `${alea}?expires=${expire}`;
  const nombre = crypto.getRandomValues(new Uint32Array(1))[0] % (plafond + 1);
  const challenge = await sha256Hex(salt + String(nombre));
  const signature = await hmacHex(await secretAltcha(env), challenge);
  return {
    algorithm: "SHA-256",
    challenge,
    maxnumber: plafond,
    salt,
    signature,
  };
}

function decoderPayload(payload) {
  if (payload && typeof payload === "object") return payload;
  const texte = String(payload ?? "");
  if (texte.length < 20 || texte.length > 4000) return null;
  try {
    const json = atob(texte.replaceAll("-", "+").replaceAll("_", "/"));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function verifierSolution(env, payload, { maintenant = Date.now(), antiRejeu } = {}) {
  const data = decoderPayload(payload);
  if (!data || data.algorithm !== "SHA-256") return { ok: false, raison: "invalide" };
  const { challenge, salt, signature, number } = data;
  if (typeof challenge !== "string" || !/^[0-9a-f]{64}$/i.test(challenge)) return { ok: false, raison: "invalide" };
  if (typeof salt !== "string" || salt.length < 8 || salt.length > 200) return { ok: false, raison: "invalide" };
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/i.test(signature)) return { ok: false, raison: "invalide" };
  if (!Number.isInteger(number) || number < 0 || number > MAX_NUMBER_PLAFOND) return { ok: false, raison: "invalide" };

  const attendue = await hmacHex(await secretAltcha(env), challenge.toLowerCase());
  const signatureOk = identique(depuisHex(signature), depuisHex(attendue));
  if (!signatureOk) return { ok: false, raison: "invalide" };

  const expiration = expirationDe(salt);
  if (expiration == null || expiration * 1000 <= maintenant) return { ok: false, raison: "expire" };

  const recalcul = await sha256Hex(salt + String(number));
  const solutionOk = identique(depuisHex(recalcul), depuisHex(challenge));
  if (!solutionOk) return { ok: false, raison: "invalide" };

  if (antiRejeu && await antiRejeu.dejaVu(signature.toLowerCase())) return { ok: false, raison: "rejeu" };
  return { ok: true, raison: "ok" };
}
