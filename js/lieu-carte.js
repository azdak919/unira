/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Petite carte d’un lieu : MapLibre GL JS (BSD-3-Clause) et tuiles OpenFreeMap
   (OpenMapTiles, données © les contributeurs d’OpenStreetMap, ODbL), servies par Unira.
   Importé dynamiquement à l’ouverture d’un lieu : rien au chargement de la page.
   Pas de zoom à la molette ; au toucher, deux doigts pour bouger la carte ; + et − pour zoomer. */

import { adresseDepuisJs, chargerMaplibreClassique } from "./bibliotheques.js";

const ATTRIBUTION = `<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">© OpenMapTiles</a> Données de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© les contributeurs d’OpenStreetMap</a>`;

const COULEURS = {
  clair: { fond: "#f5f2ee", eau: "#b7d0e3", parc: "#d9e8cc", batiment: "#e2dcd3", route: "#ffffff", bordure: "#d3ccc2", grande: "#fbe2b4", texte: "#3b3440", halo: "#ffffff", repere: "#6b2a5f" },
  sombre: { fond: "#1d1a20", eau: "#1f3247", parc: "#22301f", batiment: "#2c2830", route: "#3b3641", bordure: "#151217", grande: "#5b4a33", texte: "#ece6ee", halo: "#1d1a20", repere: "#e7b4d8" },
};

const LOCALE_FR = {
  "NavigationControl.ZoomIn": "Rapprocher",
  "NavigationControl.ZoomOut": "Éloigner",
  "AttributionControl.ToggleAttribution": "Sources de la carte",
  "CooperativeGesturesHandler.WindowsHelpText": "Ctrl + molette pour zoomer",
  "CooperativeGesturesHandler.MacHelpText": "⌘ + molette pour zoomer",
  "CooperativeGesturesHandler.MobileHelpText": "Deux doigts pour bouger la carte",
  "Marker.Title": "Repère",
  "Map.Title": "Carte",
};

/** Style minimal (schéma OpenMapTiles) : eau, parcs, bâtiments, rues et leurs noms. Pas d’icônes. */
export function styleCarte(origine, sombre = false) {
  const c = sombre ? COULEURS.sombre : COULEURS.clair;
  const rue = (classes) => ["match", ["get", "class"], classes, true, false];
  return {
    version: 8,
    glyphs: `${origine}/api/carte/polices/{fontstack}/{range}.pbf`,
    sources: {
      osm: { type: "vector", tiles: [`${origine}/api/carte/tuiles/{z}/{x}/{y}.pbf`], minzoom: 0, maxzoom: 14, attribution: ATTRIBUTION },
    },
    layers: [
      { id: "fond", type: "background", paint: { "background-color": c.fond } },
      { id: "parcs", type: "fill", source: "osm", "source-layer": "park", paint: { "fill-color": c.parc } },
      { id: "verdure", type: "fill", source: "osm", "source-layer": "landcover", filter: ["in", ["get", "class"], ["literal", ["grass", "wood"]]], paint: { "fill-color": c.parc, "fill-opacity": 0.6 } },
      { id: "eau", type: "fill", source: "osm", "source-layer": "water", paint: { "fill-color": c.eau } },
      { id: "batiments", type: "fill", source: "osm", "source-layer": "building", minzoom: 14, paint: { "fill-color": c.batiment } },
      { id: "rues-bordure", type: "line", source: "osm", "source-layer": "transportation", filter: rue(["minor", "service", "tertiary", "secondary", "primary", "trunk", "motorway"]), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.bordure, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.5, 17, 12] } },
      { id: "rues", type: "line", source: "osm", "source-layer": "transportation", filter: rue(["minor", "service", "tertiary"]), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.route, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.75, 17, 9] } },
      { id: "grandes-rues", type: "line", source: "osm", "source-layer": "transportation", filter: rue(["secondary", "primary", "trunk", "motorway"]), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.grande, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.25, 17, 11] } },
      { id: "noms-rues", type: "symbol", source: "osm", "source-layer": "transportation_name", minzoom: 14, layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:fr"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 12 }, paint: { "text-color": c.texte, "text-halo-color": c.halo, "text-halo-width": 1.5 } },
    ],
  };
}

let module = null;
function chargerCss(doc) {
  if (doc.querySelector("link[data-maplibre]")) return;
  const lien = doc.createElement("link");
  lien.rel = "stylesheet";
  lien.href = adresseDepuisJs("../vendor/maplibre-gl/maplibre-gl.css");
  lien.dataset.maplibre = "1";
  doc.head.append(lien);
}

/** Dessine la carte dans `conteneur`. Rejette si WebGL ou le chargement échoue. */
export async function afficherCarte(conteneur, { lat, lon, sombre = false, origine }) {
  const doc = conteneur.ownerDocument;
  chargerCss(doc);
  module ||= await chargerMaplibreClassique();
  const maplibregl = module.default || module;
  const couleur = sombre ? COULEURS.sombre.repere : COULEURS.clair.repere;
  return new Promise((resoudre, rejeter) => {
    let carte;
    try {
      carte = new maplibregl.Map({
        container: conteneur,
        style: styleCarte(origine, sombre),
        center: [lon, lat],
        zoom: 15.5,
        maxZoom: 18,
        scrollZoom: false,
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        keyboard: false,
        attributionControl: { compact: false },
        locale: LOCALE_FR,
      });
    } catch (erreur) {
      rejeter(erreur);
      return;
    }
    carte.touchZoomRotate?.disableRotation?.();
    carte.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    new maplibregl.Marker({ color: couleur }).setLngLat([lon, lat]).addTo(carte);
    // La toile n’est pas un piège pour la tabulation : la description est sur le conteneur.
    carte.getCanvas().setAttribute("aria-hidden", "true");
    carte.getCanvas().setAttribute("tabindex", "-1");
    carte.once("load", () => resoudre(carte));
    carte.on("error", (evenement) => {
      // Une tuile qui manque n’arrête rien ; un style ou WebGL en panne, si.
      if (!carte.loaded() && !evenement?.tile && !evenement?.sourceId) {
        carte.remove();
        rejeter(evenement?.error || new Error("carte"));
      }
    });
  });
}
