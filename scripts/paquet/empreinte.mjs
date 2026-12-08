/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Empreinte des sources du paquet classique intégré. Utilisée par scripts/construire-paquet.mjs
   et par test/paquet-classique.test.js : si une source change sans reconstruction, le test échoue. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("../..", import.meta.url));

// Bibliothèques tierces dont une version classique est générée.
export const TIERCES = [
  { entree: "vendor/pdfjs/pdf.min.js", sortie: "vendor/pdfjs/pdf-classique.js", global: "UniraPdfjs", base: ["__UNIRA_BASE_PDFJS__", '""'] },
  { entree: "vendor/maplibre-gl/maplibre-gl.mjs", sortie: "vendor/maplibre-gl/maplibre-classique.js", global: "UniraMaplibre", base: ["__UNIRA_BASE_MAPLIBRE__", 'new URL("/vendor/maplibre-gl/maplibre-gl.mjs",location.href).href'] },
  { entree: "vendor/material-web/material-web.js", sortie: "vendor/material-web/material-web-classique.js" },
  { entree: "vendor/altcha/altcha.js", sortie: "vendor/altcha/altcha-classique.js" },
];

function fichiersSous(dossier) {
  const sortie = [];
  for (const nom of readdirSync(join(RACINE, dossier))) {
    const chemin = join(dossier, nom);
    if (statSync(join(RACINE, chemin)).isDirectory()) sortie.push(...fichiersSous(chemin));
    else sortie.push(chemin);
  }
  return sortie;
}

function gabaritIndex() {
  let gabarit = readFileSync(join(RACINE, "index.html"), "utf8");
  for (const nom of ["secours", "scenario", "paquet"]) {
    const debut = `<!-- unira:${nom}:debut -->`;
    const fin = `<!-- unira:${nom}:fin -->`;
    const d = gabarit.indexOf(debut);
    const f = gabarit.indexOf(fin);
    if (d < 0 || f < d) throw new Error(`Repères unira:${nom} absents de index.html`);
    gabarit = gabarit.slice(0, d) + debut + fin + gabarit.slice(f + fin.length);
  }
  return gabarit;
}

export function empreinteSources() {
  const sources = new Set([
    ...fichiersSous("js"),
    ...fichiersSous("scripts/paquet"),
    "scripts/construire-paquet.mjs",
    "data/scenario.json",
    "vendor/qrcode/qrcode.js",
    "vendor/modern-screenshot/modern-screenshot.mjs",
    ...TIERCES.map((t) => t.entree),
  ]);
  const empreinte = createHash("sha256");
  for (const f of [...sources].sort()) {
    empreinte.update(f);
    empreinte.update("\0");
    empreinte.update(readFileSync(join(RACINE, f)));
    empreinte.update("\0");
  }
  empreinte.update(gabaritIndex());
  return empreinte.digest("hex").slice(0, 16);
}
