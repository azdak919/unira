/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Composant « Lieu » et mandataire /api/lieux, /api/carte. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  _reinitialiser,
  analyserCheminCarte,
  lieuxDeNominatim,
  lieuxDePhoton,
  rechercherLieux,
  requeteSortante,
  servirCarte,
  urlNominatim,
  urlPhoton,
} from "../functions/lib/lieux.js";
import { adresseComplete, composerLieu, htmlBoutonCarte, htmlBoutonCopier, htmlChampsLieu, htmlZoneAdresse, lieuCartographiable, lienItineraire } from "../js/lieu.js";
import { styleCarte } from "../js/lieu-carte.js";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const PHOTON = { features: [{ type: "Feature", geometry: { type: "Point", coordinates: [-71.2278668, 46.8060804] }, properties: { name: "CLSC de la Haute-Ville", housenumber: "55", street: "Chemin Sainte-Foy", city: "Québec", postcode: "g1r 2r8", state: "Québec" } }] };

beforeEach(() => _reinitialiser());

function requeteNavigateur(url) {
  return new Request(url, { headers: { Cookie: "unira=secret", "CF-Connecting-IP": "203.0.113.9", "X-Forwarded-For": "203.0.113.9", "User-Agent": "Navigateur de l'usager", Referer: "https://unira.le-radar.ca/#/membre/agenda" } });
}

test("Photon : Québec d’abord, en français, 5 résultats au plus", () => {
  const url = new URL(urlPhoton("CLSC", 50));
  assert.equal(url.origin + url.pathname, "https://photon.komoot.io/api/");
  assert.equal(url.searchParams.get("lang"), "fr");
  assert.equal(url.searchParams.get("limit"), "5");
  assert.ok(url.searchParams.get("bbox"));
  assert.equal(url.searchParams.get("lat"), "46.8139");
});

test("rien de l’usager ne part chez le tiers : ni cookie, ni IP, ni agent, ni page d’origine", async () => {
  let envoyee;
  const reponse = await rechercherLieux(requeteNavigateur("https://unira.test/api/lieux?q=CLSC%20Haute-Ville"), {
    fetch: async (requete) => { envoyee = requete; return new Response(JSON.stringify(PHOTON), { status: 200 }); },
  });
  assert.equal(reponse.status, 200);
  for (const entete of ["cookie", "cf-connecting-ip", "x-forwarded-for", "referer"]) assert.equal(envoyee.headers.get(entete), null, entete);
  assert.match(envoyee.headers.get("user-agent"), /^Unira-demo/);
  assert.deepEqual([...new URL(envoyee.url).searchParams.keys()].sort(), ["bbox", "lang", "lat", "limit", "lon", "q"]);
  const { lieux } = await reponse.json();
  assert.deepEqual(lieux[0], { nom: "CLSC de la Haute-Ville", adresse: "55, Chemin Sainte-Foy", ville: "Québec", codePostal: "G1R 2R8", province: "Québec", lat: 46.80608, lon: -71.227867 });
  assert.equal(reponse.headers.get("cache-control"), "no-store");
  assert.equal(requeteSortante("https://photon.komoot.io/api/?q=x").headers.get("cookie"), null);
});

test("recherche : trop courte, rien ne part ; limite par personne, puis plafond global", async () => {
  let appels = 0;
  const chercher = async () => { appels += 1; return new Response(JSON.stringify(PHOTON)); };
  const courte = await rechercherLieux(new Request("https://unira.test/api/lieux?q=ab"), { fetch: chercher });
  assert.deepEqual(await courte.json(), { lieux: [] });
  assert.equal(appels, 0);
  const sature = { sature: async () => true, noter: async () => {} };
  assert.equal((await rechercherLieux(new Request("https://unira.test/api/lieux?q=CLSC"), { fetch: chercher, limiteur: sature })).status, 429);
  assert.equal(appels, 0);
  for (let i = 0; i < 30; i += 1) await rechercherLieux(new Request(`https://unira.test/api/lieux?q=lieu${i}`), { fetch: chercher });
  assert.equal(appels, 30);
  assert.equal((await rechercherLieux(new Request("https://unira.test/api/lieux?q=encore"), { fetch: chercher })).status, 503);
  assert.equal(appels, 30);
});

test("Photon en panne : 502 et un message court, rien ne casse", async () => {
  const reponse = await rechercherLieux(new Request("https://unira.test/api/lieux?q=CLSC"), { fetch: async () => new Response("", { status: 500 }) });
  assert.equal(reponse.status, 502);
  assert.deepEqual(await reponse.json(), { erreur: "Recherche indisponible.", amont: 500, valider: true }, "le code de Photon aide au diagnostic ; Entrée peut chercher");
  _reinitialiser();
  const reseau = await rechercherLieux(new Request("https://unira.test/api/lieux?q=CLSC"), { fetch: async () => { throw new Error("réseau"); } });
  assert.equal(reseau.status, 502);
});

const NOMINATIM = [{ lat: "46.8060804", lon: "-71.2278668", name: "CLSC de la Haute-Ville", address: { house_number: "55", road: "Chemin Sainte-Foy", city: "Québec", postcode: "G1R 2R8", state: "Québec" } }, { lat: "x", lon: "1" }];

test("Nominatim : seulement sur un geste explicite, Québec d’abord, en français, sans rien de l’usager", async () => {
  const url = new URL(urlNominatim("55 chemin Sainte-Foy", 9));
  assert.equal(url.origin, "https://nominatim.openstreetmap.org");
  assert.equal(url.searchParams.get("limit"), "5");
  assert.equal(url.searchParams.get("countrycodes"), "ca");
  assert.equal(url.searchParams.get("bounded"), "1");
  assert.equal(url.searchParams.get("accept-language"), "fr");
  assert.deepEqual(lieuxDeNominatim(NOMINATIM), [{ nom: "CLSC de la Haute-Ville", adresse: "55, Chemin Sainte-Foy", ville: "Québec", codePostal: "G1R 2R8", province: "Québec", lat: 46.80608, lon: -71.227867 }]);
  const envoyees = [];
  const chercher = async (requete) => {
    envoyees.push(requete);
    return requete.url.startsWith("https://photon.") ? new Response("", { status: 521 }) : new Response(JSON.stringify(NOMINATIM));
  };
  // En tapant : jamais Nominatim (sa politique interdit la recherche lettre par lettre).
  const frappe = await rechercherLieux(requeteNavigateur("https://unira.test/api/lieux?q=CLSC"), { fetch: chercher });
  assert.equal(frappe.status, 502);
  assert.equal((await frappe.json()).valider, true);
  assert.equal(envoyees.filter((r) => r.url.includes("nominatim")).length, 0);
  // Entrée : Photon est en pause après sa panne, Nominatim répond.
  const entree = await rechercherLieux(requeteNavigateur("https://unira.test/api/lieux?q=CLSC&valide=1"), { fetch: chercher });
  assert.equal(entree.status, 200);
  const corps = await entree.json();
  assert.equal(corps.source, "nominatim");
  assert.equal(corps.lieux[0].nom, "CLSC de la Haute-Ville");
  assert.equal(envoyees.filter((r) => r.url.startsWith("https://photon.")).length, 1, "Photon en pause après une panne");
  const sortante = envoyees.at(-1);
  assert.match(sortante.headers.get("user-agent"), /^Unira-demo\//);
  for (const entete of ["cookie", "referer", "cf-connecting-ip", "x-forwarded-for"]) assert.equal(sortante.headers.get(entete), null, entete);
  // Une requête par seconde au plus vers Nominatim.
  const tropTot = await rechercherLieux(new Request("https://unira.test/api/lieux?q=autre%20lieu&valide=1"), { fetch: chercher });
  assert.equal(tropTot.status, 503);
  assert.equal(envoyees.filter((r) => r.url.includes("nominatim")).length, 1);
});

test("lieux de Photon : dédoublonnés, sans coordonnées invalides", () => {
  const lieux = lieuxDePhoton({ features: [...PHOTON.features, ...PHOTON.features, { geometry: { coordinates: ["x", 1] }, properties: { name: "Rien" } }] });
  assert.equal(lieux.length, 1);
});

test("carte : seules les tuiles, jusqu’au zoom 14, et les polices permises partent vers OpenFreeMap", () => {
  assert.deepEqual(analyserCheminCarte("/api/carte/tuiles/14/4853/5820.pbf"), { type: "tuile", z: 14, x: 4853, y: 5820 });
  assert.equal(analyserCheminCarte("/api/carte/tuiles/15/1/1.pbf"), null);
  assert.equal(analyserCheminCarte("/api/carte/tuiles/2/4/1.pbf"), null);
  assert.deepEqual(analyserCheminCarte("/api/carte/polices/Noto%20Sans%20Regular/0-255.pbf"), { type: "police", pile: "Noto Sans Regular", plage: "0-255" });
  assert.equal(analyserCheminCarte("/api/carte/polices/Comic%20Sans/0-255.pbf"), null);
  assert.equal(analyserCheminCarte("/api/carte/polices/Noto%20Sans%20Regular/1-256.pbf"), null);
  assert.equal(analyserCheminCarte("/api/carte/../../etc/passwd"), null);
});

test("carte : la tuile vient du gabarit d’OpenFreeMap ; une tuile vide donne 204", async () => {
  const vues = [];
  const chercher = async (requete) => {
    vues.push(requete.url);
    assert.equal(requete.headers.get("cookie"), null);
    if (requete.url === "https://tiles.openfreemap.org/planet") return new Response(JSON.stringify({ tiles: ["https://tiles.openfreemap.org/planet/20261122_pt/{z}/{x}/{y}.pbf"] }));
    if (requete.url.endsWith("/14/1/1.pbf")) return new Response(null, { status: 204 });
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  };
  const tuile = await servirCarte(requeteNavigateur("https://unira.test/api/carte/tuiles/14/4853/5820.pbf"), "/api/carte/tuiles/14/4853/5820.pbf", { fetch: chercher });
  assert.equal(tuile.status, 200);
  assert.equal(tuile.headers.get("content-type"), "application/vnd.mapbox-vector-tile");
  assert.deepEqual([...new Uint8Array(await tuile.arrayBuffer())], [1, 2, 3]);
  assert.deepEqual(vues, ["https://tiles.openfreemap.org/planet", "https://tiles.openfreemap.org/planet/20261122_pt/14/4853/5820.pbf"]);
  const vide = await servirCarte(new Request("https://unira.test/api/carte/tuiles/14/1/1.pbf"), "/api/carte/tuiles/14/1/1.pbf", { fetch: chercher });
  assert.equal(vide.status, 204);
  assert.equal((await servirCarte(new Request("https://unira.test/x", { method: "POST" }), "/api/carte/tuiles/1/0/0.pbf", { fetch: chercher })).status, 405);
});

test("le middleware sert /api/lieux et /api/carte derrière la connexion, avec la limite « lieux »", () => {
  const middleware = lire("functions/_middleware.js");
  const bloc = middleware.slice(middleware.indexOf('if (chemin === "/api/lieux"'), middleware.indexOf("if (lecture.session) return proteger(await next());"));
  assert.match(bloc, /if \(!lecture\.session\) return reponseJson\(\{ erreur: "Connexion requise\." \}, 401\);/);
  assert.match(bloc, /creerLimiteur\(env\)/);
  assert.match(lire("functions/lib/limite.js"), /lieux: \{ max: 40, fenetre: 60 \}/);
  // La politique de sécurité ne s’ouvre à aucun hôte : tout passe par Unira.
  assert.match(middleware, /"connect-src 'self'"/);
  assert.doesNotMatch(middleware, /openfreemap|photon\.komoot/i);
});

test("composant Lieu : un champ par valeur, recherche accessible, texte enregistré inchangé", () => {
  const html = htmlChampsLieu({ prefixe: "rdv-lieu" });
  for (const [id, libelle] of [["nom", "Nom du lieu"], ["adresse", "Adresse"], ["ville", "Ville"], ["code", "Code postal"], ["salle", "Salle ou local"]]) {
    assert.match(html, new RegExp(`<label for="rdv-lieu-${id}">${libelle}</label><input id="rdv-lieu-${id}" name="rdv-lieu-${id}"`));
  }
  assert.match(html, /role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="rdv-lieu-suggestions"/);
  assert.match(html, /role="listbox"/);
  const donnees = new Map(Object.entries({ "rdv-lieu-nom": "CLSC", "rdv-lieu-salle": "local 2", "rdv-lieu-adresse": "55, chemin Sainte-Foy", "rdv-lieu-ville": "Québec", "rdv-lieu-code": "g1r 2r8" }));
  assert.equal(composerLieu(donnees, "rdv-lieu"), "CLSC, local 2, 55, chemin Sainte-Foy, Québec, G1R 2R8");
  assert.equal(composerLieu(new Map(), "rdv-lieu"), "");
  assert.equal(adresseComplete({ nom: "Québec", ville: "Québec" }), "Québec");
});

test("Voir sur la carte : pas pour « Au téléphone » ni « En ligne » ; Copier reste discret", () => {
  assert.equal(lieuCartographiable("Au téléphone, avec le numéro stable"), false);
  assert.equal(lieuCartographiable("En ligne"), false);
  assert.equal(lieuCartographiable(""), false);
  assert.equal(htmlBoutonCarte({ adresse: "Au téléphone" }), "");
  assert.match(htmlBoutonCarte({ nom: "CLSC", adresse: "12, rue Fictive" }), /data-lieu-carte data-lieu-nom="CLSC" data-lieu-adresse="12, rue Fictive" aria-haspopup="dialog">.*<span>Voir sur la carte<\/span>/s);
  assert.match(htmlBoutonCopier("418 555-0162", "le numéro"), /class="btn btn-discret btn-avec-icone btn-copier" data-copier="418 555-0162" aria-label="Copier le numéro">.*<span>Copier<\/span>/s);
  const zone = htmlZoneAdresse({ nom: "Café", adresse: "796, rue Saint-Joseph Est, Québec" });
  assert.ok(zone.indexOf("Voir sur la carte") < zone.indexOf("Copier"));
});

test("Itinéraire : geo: sur Android, Plans sur iPhone, OpenStreetMap ailleurs", () => {
  const lieu = { nom: "CLSC", adresse: "55, chemin Sainte-Foy", lat: 46.8, lon: -71.2 };
  assert.equal(lienItineraire(lieu, "Mozilla/5.0 (Linux; Android 14)"), "geo:46.8,-71.2?q=46.8,-71.2(CLSC)");
  assert.match(lienItineraire(lieu, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"), /^https:\/\/maps\.apple\.com\/\?daddr=46\.8,-71\.2/);
  // Ordinateur : Google Maps, itinéraire vers le lieu.
  assert.equal(lienItineraire(lieu, "Mozilla/5.0 (X11; Linux x86_64)"), "https://www.google.com/maps/dir/?api=1&destination=46.8%2C-71.2");
  assert.equal(lienItineraire({ adresse: "55, chemin Sainte-Foy" }, "X11"), "https://www.google.com/maps/dir/?api=1&destination=55%2C%20chemin%20Sainte-Foy");
  assert.equal(lienItineraire({ adresse: "55, chemin Sainte-Foy" }, "Android"), "geo:0,0?q=55%2C%20chemin%20Sainte-Foy");
});

test("style de carte : tout passe par Unira, attribution OpenStreetMap, clair et sombre", () => {
  const clair = styleCarte("https://unira.test");
  const sombre = styleCarte("https://unira.test", true);
  assert.equal(clair.sources.osm.tiles[0], "https://unira.test/api/carte/tuiles/{z}/{x}/{y}.pbf");
  assert.equal(clair.glyphs, "https://unira.test/api/carte/polices/{fontstack}/{range}.pbf");
  assert.match(clair.sources.osm.attribution, /OpenFreeMap.*OpenMapTiles.*contributeurs d’OpenStreetMap/s);
  assert.notEqual(clair.layers[0].paint["background-color"], sombre.layers[0].paint["background-color"]);
  assert.ok(clair.layers.every((couche) => couche.type !== "symbol" || couche.layout["text-font"].every((police) => police === "Noto Sans Regular")));
});

test("rien de lourd au chargement : la carte et la recherche sont importées au premier geste", () => {
  const app = lire("js/app.js");
  const lieu = lire("js/lieu.js");
  const fenetre = lire("js/lieu-fenetre.js");
  const carte = lire("js/lieu-carte.js");
  assert.doesNotMatch(app, /from "\.\/lieu-(fenetre|carte|recherche)\.js"/);
  assert.doesNotMatch(app + lieu + fenetre, /from "[^"]*maplibre/);
  assert.match(lieu, /import\("\.\/lieu-fenetre\.js"\)/);
  assert.match(lieu, /import\("\.\/lieu-recherche\.js"\)/);
  assert.match(fenetre, /import\("\.\/lieu-carte\.js"\)/);
  // MapLibre est chargé au premier geste, en script classique (version classique générée).
  assert.match(carte, /module \|\|= await chargerMaplibreClassique\(\)/);
  assert.match(lire("js/bibliotheques.js"), /maplibre-classique\.js/);
  assert.doesNotMatch(carte, /^import .*maplibre-gl\.mjs/m);
  assert.match(carte, /scrollZoom: false/);
  assert.match(carte, /cooperativeGestures: true/);
  assert.doesNotMatch(lire("index.html"), /maplibre/);
});

test("licences : MapLibre, OpenFreeMap, OpenMapTiles et OpenStreetMap sont nommés", () => {
  const tiers = lire("THIRD_PARTY.md");
  const licences = lire("licences/index.html");
  for (const nom of ["MapLibre GL JS", "OpenFreeMap", "OpenMapTiles", "OpenStreetMap", "Photon", "Nominatim"]) {
    assert.ok(tiers.includes(nom), `THIRD_PARTY.md : ${nom}`);
    assert.ok(licences.includes(nom), `licences : ${nom}`);
  }
  assert.match(lire("vendor/maplibre-gl/LICENSE.txt"), /MapLibre contributors/);
});

test("lieux de la démo : la carte s’ouvre sans recherche (coordonnées connues), une autre adresse garde la recherche", async () => {
  const { htmlBoutonCarte, coordonneesDemo } = await import("../js/lieu.js");
  assert.match(htmlBoutonCarte({ nom: "Maison des Berges", adresse: "Maison des Berges, salle 2, 120, rue des Berges, Québec" }), /data-lieu-lat="46\.8178" data-lieu-lon="-71\.2262"/);
  assert.match(htmlBoutonCarte({ nom: "CLSC", adresse: "CLSC de la Haute-Ville, local 2, 55, chemin Sainte-Foy, Québec" }), /data-lieu-lat="46\.806017"/);
  assert.equal(coordonneesDemo("12, rue Inconnue, Lévis"), null);
  assert.doesNotMatch(htmlBoutonCarte({ nom: "X", adresse: "12, rue Inconnue, Lévis" }), /data-lieu-lat/);
  // Des coordonnées fournies l’emportent sur la table.
  assert.match(htmlBoutonCarte({ nom: "X", adresse: "120, rue des Berges, Québec", lat: "1", lon: "2" }), /data-lieu-lat="1" data-lieu-lon="2"/);
});

test("adresse de la carte en deux lignes : la rue, puis la ville et le code postal, jamais coupé", async () => {
  const { adresseEnDeuxLignes } = await import("../js/lieu.js");
  assert.deepEqual(adresseEnDeuxLignes("Denis-Giguère, 305, rue Racine, SS-113, Québec, QC, Canada G2B 1E7"), ["Denis-Giguère, 305, rue Racine, SS-113", "Québec, QC, Canada G2B 1E7"]);
  assert.deepEqual(adresseEnDeuxLignes("120, rue des Berges, Québec"), ["120, rue des Berges", "Québec"]);
  assert.deepEqual(adresseEnDeuxLignes("55, chemin Sainte-Foy, Québec, G1R 2R8"), ["55, chemin Sainte-Foy", "Québec, G1R 2R8"]);
  assert.deepEqual(adresseEnDeuxLignes("Québec"), ["Québec"]);
  assert.deepEqual(adresseEnDeuxLignes("120, rue des Berges"), ["120, rue des Berges"]);
  assert.deepEqual(adresseEnDeuxLignes("12B, rue du Quai, Québec"), ["12B, rue du Quai", "Québec"]);
  assert.deepEqual(adresseEnDeuxLignes(""), [""]);
});
