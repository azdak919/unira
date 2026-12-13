/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Relais de numérisation : le téléphone dépose une photo pour l’ordinateur, sans session.

   Chiffré de bout en bout. L’ordinateur tire un jeton (128 bits) et une clé AES-GCM ; le code QR
   porte les deux dans le fragment de l’adresse (#jeton.clé), que le navigateur n’envoie jamais au
   serveur. Le serveur ne connaît que l’empreinte SHA-256 du jeton et ne reçoit que du chiffré.

   1. Ordinateur connecté : POST /api/numerisation { id } réserve l’empreinte, 10 minutes.
   2. Téléphone, sans session : POST /numeriser/depot { jeton, donnees } dépose une seule fois.
   3. Ordinateur : GET /api/numerisation?id= rend le chiffré une fois, puis l’efface.
   Rien n’est gardé au-delà de 10 minutes : chaque appel purge ce qui a expiré.
   Démo : la base D1 déjà en place, dans les quotas gratuits. */

export const DUREE_RELAIS_MS = 10 * 60 * 1000;
// Le chiffré tient dans une ligne D1 (2 Mo) : deux faces réduites à 1600 px tiennent bien en dessous.
export const TAILLE_MAX = 1_800_000;
// Au plus tant de réservations en même temps, toutes sessions confondues : la démo ne grossit pas.
export const RESERVATIONS_MAX = 200;

const ID = /^[0-9a-f]{64}$/;
const JETON = /^[0-9a-f]{32}$/;

function json(corps, statut = 200) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function idValide(id) {
  return ID.test(String(id || ""));
}

export function jetonValide(jeton) {
  return JETON.test(String(jeton || ""));
}

export async function empreinte(jeton) {
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(jeton)));
  return [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, "0")).join("");
}

/** Chiffré attendu : { iv, chiffre } en base64, rien d’autre, sous la taille maximale. */
export function donneesValides(donnees) {
  if (!donnees || typeof donnees !== "object") return false;
  const { iv, chiffre } = donnees;
  if (typeof iv !== "string" || !/^[A-Za-z0-9+/=]{16,24}$/.test(iv)) return false;
  if (typeof chiffre !== "string" || !/^[A-Za-z0-9+/=]+$/.test(chiffre)) return false;
  return iv.length + chiffre.length <= TAILLE_MAX;
}

async function assurerTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS numerisations (
    id TEXT PRIMARY KEY,
    expire INTEGER NOT NULL,
    donnees TEXT
  )`).run();
}

async function purger(db, maintenant) {
  await db.prepare("DELETE FROM numerisations WHERE expire <= ?").bind(maintenant).run();
}

async function lireCorps(request) {
  const texte = await request.text();
  if (texte.length > TAILLE_MAX + 4096) return null;
  try { return JSON.parse(texte); } catch { return null; }
}

/** /api/numerisation (session requise) : réserver (POST) ou récupérer une fois (GET). */
export async function traiterNumerisation(request, env, maintenant = Date.now()) {
  const db = env?.UNIRA_DB;
  if (typeof db?.prepare !== "function") return json({ erreur: "Relais indisponible." }, 503);
  await assurerTable(db);
  await purger(db, maintenant);
  if (request.method === "POST") {
    const corps = await lireCorps(request);
    if (!idValide(corps?.id)) return json({ erreur: "Jeton invalide." }, 400);
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM numerisations").first() || { n: 0 };
    if (n >= RESERVATIONS_MAX) return json({ erreur: "Relais occupé. Réessaie dans quelques minutes." }, 503);
    await db.prepare("INSERT OR IGNORE INTO numerisations (id, expire, donnees) VALUES (?, ?, NULL)")
      .bind(corps.id, maintenant + DUREE_RELAIS_MS).run();
    return json({ ok: true, expire: maintenant + DUREE_RELAIS_MS });
  }
  if (request.method === "GET") {
    const id = new URL(request.url).searchParams.get("id");
    if (!idValide(id)) return json({ erreur: "Jeton invalide." }, 400);
    const ligne = await db.prepare("SELECT donnees FROM numerisations WHERE id = ?").bind(id).first();
    if (!ligne) return json({ pret: false, inconnu: true });
    if (!ligne.donnees) return json({ pret: false });
    // Rendu une seule fois : effacé aussitôt.
    await db.prepare("DELETE FROM numerisations WHERE id = ?").bind(id).run();
    return json({ pret: true, donnees: JSON.parse(ligne.donnees) });
  }
  return json({ erreur: "Méthode refusée." }, 405);
}

/** /numeriser/depot (sans session) : le téléphone dépose le chiffré, une seule fois, sous un jeton réservé. */
export async function traiterDepotNumerisation(request, env, { limiteur } = {}, maintenant = Date.now()) {
  if (request.method !== "POST") return json({ erreur: "Méthode refusée." }, 405);
  const db = env?.UNIRA_DB;
  if (typeof db?.prepare !== "function") return json({ erreur: "Relais indisponible." }, 503);
  if (limiteur && await limiteur.sature("numerisation", request)) return json({ erreur: "Trop d’envois. Réessaie dans quelques minutes." }, 429);
  if (limiteur) await limiteur.noter("numerisation", request);
  const corps = await lireCorps(request);
  if (!jetonValide(corps?.jeton) || !donneesValides(corps?.donnees)) return json({ erreur: "Envoi invalide." }, 400);
  await assurerTable(db);
  await purger(db, maintenant);
  const id = await empreinte(corps.jeton);
  const resultat = await db.prepare("UPDATE numerisations SET donnees = ? WHERE id = ? AND donnees IS NULL AND expire > ?")
    .bind(JSON.stringify({ iv: corps.donnees.iv, chiffre: corps.donnees.chiffre }), id, maintenant).run();
  if (!resultat?.meta?.changes) return json({ erreur: "Code expiré ou déjà utilisé. Affiche un nouveau code sur l’ordinateur." }, 410);
  return json({ ok: true });
}
