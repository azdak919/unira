/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lieux et carte, par mandataire : le navigateur ne parle qu’à Unira.
   - /api/lieux?q=… : recherche d’adresses chez Photon (komoot, données OpenStreetMap).
   - /api/carte/tuiles/{z}/{x}/{y}.pbf et /api/carte/polices/{police}/{plage}.pbf : OpenFreeMap.
   Rien de l’usager ne part chez le tiers : ni adresse IP, ni cookie, ni en-tête du navigateur.
   Seule la recherche tapée (ou les coordonnées d’une tuile) quitte Unira.
   Politique de Photon : usage raisonnable. D’où un cache court, une limite par personne
   et un plafond global par isolat. Aucune clé, aucun compte : forfait gratuit. */

const PHOTON = "https://photon.komoot.io/api/";
const OPENFREEMAP = "https://tiles.openfreemap.org";
const AGENT = "Unira-demo/1.0 (+https://unira.le-radar.ca/licences)";
// Le Québec d’abord : la recherche est centrée sur Québec et bornée à la province.
const CENTRE = { lat: 46.8139, lon: -71.208 };
const BOITE_QUEBEC = "-79.77,44.99,-57.10,62.59";
export const POLICES = ["Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic"];
export const ZOOM_MAX_TUILES = 14;
const DUREE_RECHERCHE_S = 60 * 60;
const DUREE_TUILE_S = 24 * 60 * 60;
const DUREE_GABARIT_S = 6 * 60 * 60;
// Plafond global vers Photon, par isolat : 30 recherches par minute au plus.
const PLAFOND_PHOTON = { max: 30, fenetreMs: 60 * 1000 };

const etat = { photon: { n: 0, debut: 0 }, gabarit: null };

function json(corps, statut = 200, cache = "no-store") {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache },
  });
}

function cacheDefaut() {
  try {
    return typeof caches !== "undefined" && caches?.default ? caches.default : null;
  } catch {
    return null;
  }
}

/** La requête sortante : l’adresse seule, avec un agent qui nomme Unira. Aucun en-tête du navigateur. */
export function requeteSortante(url) {
  return new Request(url, { method: "GET", headers: { "User-Agent": AGENT, Accept: "application/json, application/x-protobuf, */*" }, redirect: "follow" });
}

export function nettoyerRecherche(texte) {
  return String(texte || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}

export function urlPhoton(q, limite = 5) {
  const url = new URL(PHOTON);
  url.searchParams.set("q", q);
  url.searchParams.set("lang", "fr");
  url.searchParams.set("limit", String(Math.min(Math.max(Number(limite) || 5, 1), 5)));
  url.searchParams.set("lat", String(CENTRE.lat));
  url.searchParams.set("lon", String(CENTRE.lon));
  url.searchParams.set("bbox", BOITE_QUEBEC);
  return url.toString();
}

/** Une réponse Photon devient des lieux à champs séparés : nom, adresse, ville, code postal. */
export function lieuxDePhoton(donnees) {
  const vus = new Set();
  const lieux = [];
  for (const entite of donnees?.features || []) {
    const p = entite?.properties || {};
    const [lon, lat] = entite?.geometry?.coordinates || [];
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    // Au Québec, on écrit « 485, rue du Pont ».
    const adresse = p.street ? (p.housenumber ? `${p.housenumber}, ${p.street}` : String(p.street)) : "";
    const ville = String(p.city || p.town || p.village || p.locality || p.county || "");
    const nom = p.name && p.name !== p.street ? String(p.name) : "";
    const lieu = {
      nom: nom.slice(0, 120),
      adresse: adresse.slice(0, 160),
      ville: ville.slice(0, 80),
      codePostal: String(p.postcode || "").toUpperCase().slice(0, 10),
      province: String(p.state || "").slice(0, 40),
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
    };
    const cle = `${lieu.nom}|${lieu.adresse}|${lieu.ville}`;
    if (vus.has(cle) || (!lieu.nom && !lieu.adresse && !lieu.ville)) continue;
    vus.add(cle);
    lieux.push(lieu);
  }
  return lieux;
}

function plafondAtteint(maintenant = Date.now()) {
  const compteur = etat.photon;
  if (maintenant - compteur.debut >= PLAFOND_PHOTON.fenetreMs) {
    compteur.n = 0;
    compteur.debut = maintenant;
  }
  if (compteur.n >= PLAFOND_PHOTON.max) return true;
  compteur.n += 1;
  return false;
}

export function _reinitialiser() {
  etat.photon = { n: 0, debut: 0 };
  etat.gabarit = null;
}

async function depuisCache(cle, produire, dureeS) {
  const cache = cacheDefaut();
  const requete = new Request(cle, { method: "GET" });
  if (cache) {
    const existant = await cache.match(requete).catch(() => null);
    if (existant) return existant;
  }
  const reponse = await produire();
  if (cache && reponse.ok) {
    const copie = new Response(reponse.clone().body, reponse);
    copie.headers.set("Cache-Control", `public, max-age=${dureeS}`);
    await cache.put(requete, copie).catch(() => {});
  }
  return reponse;
}

export async function rechercherLieux(request, { fetch: chercher = fetch, limiteur = null } = {}) {
  const url = new URL(request.url);
  const q = nettoyerRecherche(url.searchParams.get("q"));
  if (q.length < 3) return json({ lieux: [] });
  if (limiteur) {
    if (await limiteur.sature("lieux", request)) return json({ erreur: "Trop de recherches. Réessaie dans une minute." }, 429);
    await limiteur.noter("lieux", request);
  }
  const limite = url.searchParams.get("limite") || "5";
  const cle = `${url.origin}/__unira_lieux/${encodeURIComponent(q.toLocaleLowerCase("fr-CA"))}/${limite}`;
  try {
    const reponse = await depuisCache(cle, async () => {
      if (plafondAtteint()) return json({ erreur: "Recherche occupée. Réessaie dans une minute." }, 503);
      const amont = await chercher(requeteSortante(urlPhoton(q, limite)));
      // Le code de Photon (403, 429…) aide à comprendre une panne ; il ne dit rien de l’usager.
      if (!amont.ok) return json({ erreur: "Recherche indisponible.", amont: amont.status }, 502);
      return json({ lieux: lieuxDePhoton(await amont.json()) });
    }, DUREE_RECHERCHE_S);
    const corps = await reponse.text();
    return new Response(corps, { status: reponse.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (erreur) {
    return json({ erreur: "Recherche indisponible.", amont: String(erreur?.name || "erreur").slice(0, 40) }, 502);
  }
}

async function gabaritTuiles(chercher) {
  const maintenant = Date.now();
  if (etat.gabarit && maintenant - etat.gabarit.lu < DUREE_GABARIT_S * 1000) return etat.gabarit.url;
  const reponse = await chercher(requeteSortante(`${OPENFREEMAP}/planet`));
  if (!reponse.ok) throw new Error("gabarit");
  const donnees = await reponse.json();
  const modele = String(donnees?.tiles?.[0] || "");
  if (!modele.startsWith(`${OPENFREEMAP}/planet/`) || !modele.includes("{z}")) throw new Error("gabarit");
  etat.gabarit = { url: modele, lu: maintenant };
  return modele;
}

/** Chemins acceptés : rien d’autre ne part vers OpenFreeMap. */
export function analyserCheminCarte(chemin) {
  const tuile = /^\/api\/carte\/tuiles\/(\d{1,2})\/(\d{1,5})\/(\d{1,5})\.pbf$/.exec(chemin);
  if (tuile) {
    const [z, x, y] = tuile.slice(1).map(Number);
    const n = 2 ** z;
    if (z > ZOOM_MAX_TUILES || x >= n || y >= n) return null;
    return { type: "tuile", z, x, y };
  }
  const police = /^\/api\/carte\/polices\/([^/]+)\/(\d{1,5})-(\d{1,5})\.pbf$/.exec(chemin);
  if (police) {
    let pile;
    try { pile = decodeURIComponent(police[1]); } catch { return null; }
    const debut = Number(police[2]);
    const fin = Number(police[3]);
    const premiere = pile.split(",")[0].trim();
    if (!POLICES.includes(premiere) || debut % 256 !== 0 || fin !== debut + 255 || fin > 65535) return null;
    return { type: "police", pile: premiere, plage: `${debut}-${fin}` };
  }
  return null;
}

export async function servirCarte(request, chemin, { fetch: chercher = fetch } = {}) {
  if (request.method !== "GET" && request.method !== "HEAD") return json({ erreur: "Méthode refusée." }, 405);
  const cible = analyserCheminCarte(chemin);
  if (!cible) return json({ erreur: "Introuvable." }, 404);
  const origine = new URL(request.url).origin;
  try {
    const cle = `${origine}/__unira_carte${chemin}`;
    const reponse = await depuisCache(cle, async () => {
      const url = cible.type === "tuile"
        ? (await gabaritTuiles(chercher)).replace("{z}", cible.z).replace("{x}", cible.x).replace("{y}", cible.y)
        : `${OPENFREEMAP}/fonts/${encodeURIComponent(cible.pile)}/${cible.plage}.pbf`;
      const amont = await chercher(requeteSortante(url));
      // Une tuile vide (mer, hors carte) : 204, la carte continue.
      if (amont.status === 204 || amont.status === 404) return new Response(null, { status: 204 });
      if (!amont.ok) return new Response(null, { status: 502 });
      return new Response(await amont.arrayBuffer(), { status: 200, headers: { "Content-Type": cible.type === "tuile" ? "application/vnd.mapbox-vector-tile" : "application/x-protobuf" } });
    }, DUREE_TUILE_S);
    const entetes = new Headers({ "Content-Type": reponse.headers.get("Content-Type") || "application/octet-stream" });
    entetes.set("Cache-Control", reponse.ok && reponse.status === 200 ? `private, max-age=${DUREE_TUILE_S}` : "no-store");
    return new Response(reponse.status === 204 || request.method === "HEAD" ? null : reponse.body, { status: reponse.status, headers: entetes });
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

/** Entrée unique pour le middleware. */
export async function traiterLieux(request, chemin, options = {}) {
  if (chemin === "/api/lieux") {
    if (request.method !== "GET") return json({ erreur: "Méthode refusée." }, 405);
    return rechercherLieux(request, options);
  }
  return servirCarte(request, chemin, options);
}
