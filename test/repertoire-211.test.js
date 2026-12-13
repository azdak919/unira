/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Répertoire du 211 dans Ressources : lecture des pages, import D1, route protégée, affichage.
   Les pages ci-dessous sont fictives : elles imitent seulement la structure d’OpenCIOC. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { lireRepertoire211 } from "../functions/lib/ressources-211.js";
import {
  ATTRIBUTION_211,
  CATEGORIES_211,
  dateIso,
  decoder,
  estPresDeQuebec,
  ficheUtile,
  lireFiche,
  lireListe,
  sqlImport,
} from "../scripts/ressources-211/analyse.js";
import { carte211, categories211, decouperTelephone, filtrer211 } from "../js/repertoire-211.js";
import { avecCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";

function ligneListe({ num, nom, ville, lat, lon }) {
  const info = lat == null
    ? `{&quot;num&quot;: &quot;${num}&quot;}`
    : `{&quot;num&quot;: &quot;${num}&quot;, &quot;latitude&quot;: &quot;${String(lat).replace(".", ",")}&quot;, &quot;longitude&quot;: &quot;${String(lon).replace(".", ",")}&quot;, &quot;mappin&quot;: 1}`;
  return `<tr valign="top" data-facets="{}">
    <td class="MobileShowField"><h3><a class="DetailsLink" data-num="${num}" id="details_link_${num}" href="/record/${num}?Number=0">${nom}</a></h3></td>
    <td id="map_column_${num}" class="MapColumn MobileHideField"><a class="MapLink" id="map_link_${num}" href="javascript:void(0);" data-num="${num}" data-info="${info}"></a></td><td ><a class="DetailsLink" data-num="${num}" href="/record/${num}?Number=0">${num}</a></td><td class="MobileHideField">${nom}</td><td >${ville}</td>
    <td >Description fictive</td><td >418-555-0100</td></tr>`;
}

const LISTE = `<table>${[
  { num: "QBC0001", nom: "Cuisine fictive du Centre", ville: "1-2- Saint-Roch (Quartier)", lat: 46.8155, lon: -71.2260 },
  { num: "QBC0002", nom: "Garde-manger d&#39;exemple", ville: "Sainte-Claire", lat: 46.598783, lon: -70.868896 },
  { num: "QBC0003", nom: "Dépannage sans carte", ville: "6-1- Lairet (Quartier)", lat: null, lon: null },
  { num: "QBC0001", nom: "Doublon", ville: "Québec", lat: 46.8, lon: -71.2 },
].map(ligneListe).join("")}</table>`;

const FICHE = `<html><head><title>Cuisine fictive du Centre</title></head><body>
  <div class="RecordDetailsHeader TitleBox"><div class="row"><div class="col-sm-12"><h2>Cuisine fictive du Centre</h2></div></div></div>
  <div class="col-sm-4 col-md-3 record-details-admin-fields"><strong>Dernière mise à jour complète :</strong>
    <span class="NoWrap">3 déc 2026</span></div>
  <table>
    <tr><td class="field-label-cell">Adresse et carte</td>
      <td class="field-data-cell"><div class="address-mapped">12, rue de l&#39;Exemple<br>Québec, QC     G1K 0A1<br>&nbsp;<br><a href="http://maps.google.ca/">Visualiser la carte Google</a></div><div id="map_canvas" class="NotVisible DetailsMapCanvas" latitude="46.8155000" longitude="-71.2260000"></div></td>
    </tr>
    <tr><td class="field-label-cell">Transport en commun</td><td class="field-data-cell">Autobus 800 * arrêt Saint-Joseph</td></tr>
    <tr><td class="field-label-cell">Tél. de bureau</td><td class="field-data-cell">418-555-0100</td></tr>
    <tr><td class="field-label-cell">Clientèle desservie</td><td class="field-data-cell">Âges : 18 an(s) et plus&nbsp;<br>&nbsp;<br>Personnes à faible revenu * personnes seules</td></tr>
    <tr><td class="field-label-cell">Modalité de demande et documents</td><td class="field-data-cell">Sans rendez-vous<br>Preuve de résidence <script>alert(1)</script></td></tr>
    <tr><td class="field-label-cell">Frais</td><td class="field-data-cell">Gratuit</td></tr>
    <tr><td class="field-label-cell">Heures d'ouverture</td><td class="field-data-cell">Lun-ven 11 h 30-13 h</td></tr>
  </table></body></html>`;

function emballerSqlite(db) {
  return {
    prepare(sql) {
      const fabriquer = (params) => ({
        bind(...nouveaux) { return fabriquer(nouveaux); },
        async run() { const info = db.prepare(sql).run(...params); return { success: true, meta: { changes: info.changes } }; },
        async first() { return db.prepare(sql).get(...params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...params) }; },
      });
      return fabriquer([]);
    },
  };
}

test("la liste du 211 donne numéro, nom, ville et coordonnées, sans doublon", () => {
  const liste = lireListe(LISTE);
  assert.deepEqual(liste.map((d) => d.num), ["QBC0001", "QBC0002", "QBC0003"]);
  assert.equal(liste[1].nom, "Garde-manger d'exemple");
  assert.equal(liste[0].ville, "1-2- Saint-Roch (Quartier)");
  assert.equal(liste[0].lat, 46.8155);
  assert.equal(liste[2].lat, null);
});

test("seules les ressources proches de Québec sont gardées ; sans coordonnées, le quartier décide", () => {
  const [centre, loin, sansCoord] = lireListe(LISTE);
  assert.equal(estPresDeQuebec(centre, 12), true);
  assert.equal(estPresDeQuebec(loin, 12), false);
  assert.equal(estPresDeQuebec(sansCoord, 12), true);
  assert.equal(estPresDeQuebec({ ville: "Granby", lat: null, lon: null }, 12), false);
});

test("une fiche du 211 devient une ressource d’Unira, texte brut seulement", () => {
  const fiche = lireFiche(FICHE, "QBC0001", "Aide alimentaire");
  assert.equal(fiche.id, "211-QBC0001");
  assert.equal(fiche.nom, "Cuisine fictive du Centre");
  assert.equal(fiche.lieu, "12, rue de l'Exemple, Québec, QC G1K 0A1");
  assert.equal(fiche.telephone, "418-555-0100");
  assert.equal(fiche.horaire, "Lun-ven 11 h 30-13 h");
  assert.equal(fiche.public, "Âges : 18 an(s) et plus. Personnes à faible revenu ; personnes seules");
  assert.equal(fiche.apporter, "Sans rendez-vous. Preuve de résidence");
  assert.equal(fiche.maj, "2026-12-03");
  assert.equal(fiche.url, "https://www.211quebecregions.ca/record/QBC0001");
  assert.equal(fiche.lat, 46.8155);
  assert.equal(fiche.acces, "Autobus 800 ; arrêt Saint-Joseph");
  assert.equal(fiche.avis, "");
  assert.equal(ficheUtile(fiche), true);
  assert.equal(lireFiche(FICHE, "QBC0001", "Aide alimentaire", "Cuisine fictive du Centre, point de service Est").nom, "Cuisine fictive du Centre, point de service Est");
  assert.equal(lireFiche(FICHE, "QBC0001", "Aide alimentaire", "Autre nom").nom, "Cuisine fictive du Centre");
  assert.equal(ficheUtile(lireFiche("<html></html>", "QBC0009", "Logement")), false);
});

test("entités HTML et dates françaises", () => {
  assert.equal(decoder("l&#39;&Eacute;t&#233; &amp; &nbsp;x"), "l'&Eacute;té &  x");
  assert.equal(dateIso("15 sept 2025"), "2025-09-15");
  assert.equal(dateIso("1 août 2026"), "2026-08-01");
  assert.equal(dateIso("bientôt"), "");
});

test("l’import SQL remplace le répertoire dans D1, apostrophes comprises, et la route le relit", async () => {
  const db = new DatabaseSync(":memory:");
  const env = { UNIRA_DB: emballerSqlite(db) };
  assert.deepEqual(await lireRepertoire211(env), { disponible: false, ressources: [] });

  db.exec(readFileSync(new URL("../schema/012_ressources_211.sql", import.meta.url), "utf8"));
  db.exec("INSERT INTO ressources_211 VALUES ('ANC0001', 'Logement', 'Ancienne', '{}')");
  const fiche = lireFiche(FICHE, "QBC0001", "Aide alimentaire");
  const repertoire = { attribution: ATTRIBUTION_211, genere_le: "2026-12-07T08:00:00.000Z", ressources: [fiche, { ...fiche, num: "QBC0004", id: "211-QBC0004", nom: "L'Autre'); DROP TABLE ressources_211;--", url: "https://www.211quebecregions.ca/record/QBC0004" }] };
  db.exec(sqlImport(repertoire));

  const lu = await lireRepertoire211(env);
  assert.equal(lu.disponible, true);
  assert.equal(lu.genere_le, "2026-12-07T08:00:00.000Z");
  assert.equal(lu.attribution, ATTRIBUTION_211);
  assert.deepEqual(lu.ressources.map((r) => r.nom).sort(), ["Cuisine fictive du Centre", "L'Autre'); DROP TABLE ressources_211;--"]);
  // Les coordonnées (publiques, celles de l’organisme) passent : la carte s’ouvre sans chercher l’adresse.
  const centre = lu.ressources.find((r) => r.nom === "Cuisine fictive du Centre");
  if (fiche.lat != null) assert.deepEqual([centre.lat, centre.lon], [fiche.lat, fiche.lon]);
  else assert.equal("lat" in centre, false);
});

test("carte d’une fiche du 211 : les coordonnées de l’API vont sur le bouton, sinon rien (pas de 0,0)", async () => {
  const { coordonnees211 } = await import("../js/repertoire-211.js");
  assert.deepEqual(coordonnees211({ lat: 46.81, lon: -71.22 }), { lat: "46.81", lon: "-71.22" });
  assert.deepEqual(coordonnees211({ lat: null, lon: null }), {});
  assert.deepEqual(coordonnees211({}), {});
  const html = carte211({ id: "211-A", nom: "Y", categorie: "Logement", lieu: "1, rue X, Québec", telephone: "418-555-0100", url: "https://www.211quebecregions.ca/record/QBC0001", lat: 46.81, lon: -71.22 });
  assert.match(html, /data-lieu-lat="46\.81" data-lieu-lon="-71\.22"/);
  // Fiche réduite à la ville, sans coordonnées : pas de bouton qui mènerait à « Carte indisponible ».
  const ville = carte211({ id: "211-B", nom: "Z", categorie: "Logement", lieu: "Québec", telephone: "418-555-0100", url: "https://www.211quebecregions.ca/record/QBC0002" });
  assert.doesNotMatch(ville, /data-lieu-carte/);
  const villeSituee = carte211({ id: "211-C", nom: "Z", categorie: "Logement", lieu: "Québec", telephone: "418-555-0100", url: "https://www.211quebecregions.ca/record/QBC0003", lat: 46.8, lon: -71.2 });
  assert.match(villeSituee, /data-lieu-carte/);
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/012_ressources_211.sql", import.meta.url), "utf8"));
  const base = { nom: "Avec coordonnées", categorie: "Logement", url: "https://www.211quebecregions.ca/record/QBC0009" };
  db.prepare("INSERT INTO ressources_211 VALUES (?, ?, ?, ?)").run("QBC0009", "Logement", "A", JSON.stringify({ ...base, lat: 46.8, lon: -71.2 }));
  db.prepare("INSERT INTO ressources_211 VALUES (?, ?, ?, ?)").run("QBC0010", "Logement", "B", JSON.stringify({ ...base, nom: "Coordonnées fausses", url: "https://www.211quebecregions.ca/record/QBC0010", lat: "abc", lon: 500 }));
  const lu = await lireRepertoire211({ UNIRA_DB: emballerSqlite(db) });
  assert.deepEqual(lu.ressources.map((r) => [r.nom, r.lat, r.lon]), [["Avec coordonnées", 46.8, -71.2], ["Coordonnées fausses", undefined, undefined]]);
});

test("la route n’accepte pas un lien hors du 211 glissé dans D1", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema/012_ressources_211.sql", import.meta.url), "utf8"));
  const piege = { nom: "Piège", categorie: "Logement", url: "javascript:alert(1)" };
  db.prepare("INSERT INTO ressources_211 VALUES (?, ?, ?, ?)").run("QBC0005", "Logement", "Piège", JSON.stringify(piege));
  const lu = await lireRepertoire211({ UNIRA_DB: emballerSqlite(db) });
  assert.equal(lu.disponible, false);
  assert.equal(lu.ressources.length, 0);
});

async function appel(chemin, { env, cookie = "", champs, method = "GET" } = {}) {
  const options = await avecCaptcha(chemin, { env, champs, method }, env);
  const entetes = new Headers({ Origin: ORIGINE });
  if (cookie) entetes.set("Cookie", cookie);
  let body;
  if (options.champs) {
    body = new URLSearchParams(options.champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method: options.method || method, headers: entetes, body });
  return onRequest({ request, env, next: async () => new Response("demo ouverte"), waitUntil: () => {} });
}

test("/api/ressources-211 demande une connexion, puis sert le répertoire en JSON sans cache", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(sqlImport({ attribution: ATTRIBUTION_211, genere_le: "2026-12-07T08:00:00.000Z", ressources: [lireFiche(FICHE, "QBC0001", "Aide alimentaire")] }));
  const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration", UNIRA_DB: emballerSqlite(db) };

  const anonyme = await appel("/api/ressources-211", { env });
  assert.equal(anonyme.status, 401);

  const entree = await appel("/connexion", { env, method: "POST", champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" } });
  const cookie = (entree.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(cookie);
  const reponse = await appel("/api/ressources-211", { env, cookie });
  assert.equal(reponse.status, 200);
  assert.match(reponse.headers.get("cache-control"), /no-store/);
  const corps = await reponse.json();
  assert.equal(corps.disponible, true);
  assert.equal(corps.ressources[0].nom, "Cuisine fictive du Centre");

  const ecriture = await appel("/api/ressources-211", { env, cookie, method: "POST" });
  assert.equal(ecriture.status, 405);
});

test("la fiche compacte du 211 échappe tout, appelle dans le Téléphone d’Unira et garde les détails pour la fenêtre", async () => {
  const r = {
    id: "211-X", nom: "<img src=x onerror=alert(1)>", categorie: "Logement", horaire: "Lun 9 h", telephone: "418-555-0100 poste 2",
    lieu: "1, rue Fictive, Québec", acces: "Autobus 800", avis: "Fermé le 25 décembre", public: "Adultes", apporter: "", frais: "", maj: "2026-12-03",
    url: "https://www.211quebecregions.ca/record/QBC0001",
  };
  const html = carte211(r);
  assert.doesNotMatch(html, /<img/);
  // Fiche compacte : nom, étiquette, adresse, heures courtes, « Appeler » (module Téléphone), « Voir sur la carte », « Voir les détails ».
  assert.match(html, /class="btn primary btn-avec-icone btn-appeler" data-composer-numero="418 555-0100"/);
  // Le numéro reste visible sur le bouton (au cas où le téléphone d’Unira ne sert pas).
  assert.match(html, /<span>418 555-0100 <span class="poste-211">poste 2<\/span><\/span>/);
  assert.match(html, /data-lieu-carte/);
  assert.match(html, /data-details-211="211-X"/);
  assert.doesNotMatch(html, /href="tel:/);
  assert.doesNotMatch(html, /data-copier=/, "pas de « Copier » sur la fiche");
  assert.match(html, /class="ressource-heures">Lun 9\u00a0h\u00a000</);
  // Les rubriques sont dans la fenêtre de détails, seulement avec une donnée du 211.
  const { detailsRessource211 } = await import("../js/repertoire-211.js");
  const details = detailsRessource211(r);
  assert.doesNotMatch(details, /<img/);
  assert.match(details, /<span>Heures<\/span>/);
  assert.match(details, /<li>Autobus 800<\/li>/);
  assert.match(details, /<span>Pour qui<\/span>/);
  assert.match(details, /<li>Adultes<\/li>/);
  assert.doesNotMatch(details, /<span>À apporter<\/span>/, "rubrique absente sans donnée");
  assert.doesNotMatch(details, /<span>Coût<\/span>/);
  assert.match(details, /Copier l’adresse/);
  assert.match(details, /Centre d’information et de référence \(CIR\)/);
  assert.doesNotMatch(details, /href="tel:/);
});

test("la fiche sans numéro, sans heures utiles ni adresse reste honnête", () => {
  const html = carte211({ nom: "X", categorie: "Logement", horaire: "Voir la fiche du 211", telephone: "Par courriel seulement", lieu: "", url: "https://www.211quebecregions.ca/record/QBC0001" });
  assert.doesNotMatch(html, /ressource-heures|btn-appeler|data-lieu-carte|ressource-adresse/);
  const mini = carte211({ id: "211-A", nom: "Y", categorie: "Logement", telephone: "418-555-0100" }, { choix: true });
  assert.match(mini, /name="ressource" value="211-A" form="mini-liste"/);
});

test("adresse courte et ponctuation propre, sans rien inventer", async () => {
  const { adresseCourte, ponctuationPropre } = await import("../js/repertoire-211.js");
  assert.equal(adresseCourte("277, rue Racine, Québec, QC, Canada G2B 1E7", "X"), "277, rue Racine, Québec, G2B 1E7");
  assert.equal(ponctuationPropre("Paniers de Noël. ; inscription 8 h ;"), "Paniers de Noël. inscription 8 h");
});

test("les catégories des puces viennent des fiches, sans liste écrite à la main", () => {
  assert.deepEqual(categories211([{ categorie: "Logement" }, { categorie: "Aide alimentaire" }, { categorie: "Logement" }]), ["Aide alimentaire", "Logement"]);
  assert.deepEqual(categories211([]), []);
  const src = readFileSync(new URL("../js/repertoire-211.js", import.meta.url), "utf8");
  assert.match(src, /md-filter-chip/);
  assert.match(src, /Voir plus/);
  assert.doesNotMatch(src, /<select|ressources, \$\{affichees\} affichées|Afficher plus/);
  assert.doesNotMatch(src, /Répertoire du 211<\/h2>/);
});

test("Ressources n’a plus de fiche écrite à la main et appelle le 211 par un bouton discret", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /TELEPHONES_RESSOURCE|carteRessource|scenario\.ressources/);
  const src = readFileSync(new URL("../js/repertoire-211.js", import.meta.url), "utf8");
  // « Appeler le 211 » ouvre le Téléphone d’Unira, jamais un lien tel:.
  assert.match(src, /data-composer-numero="211"[^>]*>.*Appeler le 211/s);
  assert.doesNotMatch(src, /href="tel:/);
  assert.match(src, /appelle avant d’y aller/);
  assert.match(src, /formaterDateLongue/);
});

test("la recherche ignore accents et majuscules, et filtre par catégorie", () => {
  const ressources = [
    { nom: "Dépannage Saint-Roch", categorie: "Aide alimentaire", lieu: "Québec", public: "", secteurs: "" },
    { nom: "Maison d'hébergement", categorie: "Logement", lieu: "Limoilou, Québec", public: "Femmes", secteurs: "" },
  ];
  assert.deepEqual(filtrer211(ressources, "depannage", "").map((r) => r.nom), ["Dépannage Saint-Roch"]);
  assert.deepEqual(filtrer211(ressources, "LIMOILOU femmes", "").map((r) => r.nom), ["Maison d'hébergement"]);
  assert.deepEqual(filtrer211(ressources, "", "Logement").map((r) => r.nom), ["Maison d'hébergement"]);
  assert.equal(filtrer211(ressources, "", "").length, 2);
});

test("le numéro est séparé de son libellé et de son poste", () => {
  assert.deepEqual(decouperTelephone("Aide alimentaire - famille 418-641-0050 poste 227"), {
    libelle: "Aide alimentaire - famille", numero: "418 641-0050", poste: "poste 227", href: "tel:+14186410050",
  });
  assert.deepEqual(decouperTelephone("(418) 555-0100"), { libelle: "", numero: "418 555-0100", poste: "", href: "tel:+14185550100" });
  assert.equal(decouperTelephone("Par courriel seulement").numero, "");

});

test("les catégories du 211 sont peu nombreuses, en mots simples, et une fiche reste filtrable sous chacune", () => {
  const puces = [...new Set(Object.values(CATEGORIES_211))];
  assert.deepEqual(puces, ["Hébergement d’urgence", "Santé", "Droits et justice", "Repas", "Hygiène et douches", "Vêtements et articles de base", "Logement"]);
  assert.ok(puces.length <= 7, "pas plus de sept puces");
  for (const code of Object.keys(CATEGORIES_211)) assert.match(code, /^[A-Z]{2}(-\d{4}(\.\d{4})?)?$/);
  const fiche = lireFiche("", "QBC0001", "Repas", "Café fictif", ["Repas", "Vêtements et articles de base"]);
  assert.deepEqual(fiche.categories, ["Repas", "Vêtements et articles de base"]);
  assert.equal(fiche.categorie, "Repas");
  const ressources = [fiche, { nom: "Clinique fictive", categorie: "Santé", lieu: "", public: "", secteurs: "" }];
  assert.deepEqual(filtrer211(ressources, "", "Vêtements et articles de base").map((r) => r.nom), ["Café fictif"]);
  assert.deepEqual(filtrer211(ressources, "", "Santé").map((r) => r.nom), ["Clinique fictive"], "une ancienne fiche sans liste garde sa catégorie");
  assert.deepEqual(categories211(ressources), ["Repas", "Santé", "Vêtements et articles de base"]);
});

test("le serveur garde la liste des catégories d’une fiche", async () => {
  const db = new DatabaseSync(":memory:");
  const fiche = lireFiche("", "QBC0001", "Repas", "Cuisine fictive", ["Repas", "Logement"]);
  fiche.url = "https://www.211quebecregions.ca/record/QBC0001";
  db.exec(sqlImport({ attribution: ATTRIBUTION_211, genere_le: "2026-12-07T08:00:00.000Z", ressources: [fiche] }));
  const lu = await lireRepertoire211({ UNIRA_DB: emballerSqlite(db) });

  assert.deepEqual(lu.ressources[0].categories, ["Repas", "Logement"]);
});

test("Affiner : filtres lus dans les fiches (déjeuner, dîner, souper…), seulement s’ils existent", async () => {
  const { filtrer211, filtresPrecisPresents, FILTRES_PRECIS_211 } = await import("../js/repertoire-211.js");
  const fiches = [
    { id: "a", nom: "Soupe populaire", categorie: "Repas", horaire: "Dîner lun-ven 11 h 30-13 h ; souper sam-dim 17 h", public: "Adultes", frais: "Gratuit" },
    { id: "b", nom: "Café du matin", categorie: "Repas", horaire: "Petit-déjeuner lun-ven 7 h-9 h", public: "Familles et enfants" },
    { id: "c", nom: "Comptoir", categorie: "Repas", horaire: "Dépannage alimentaire mar 9 h-midi, sur rendez-vous seulement", public: "Femmes" },
  ];
  const ids = filtresPrecisPresents(fiches).map((f) => f.id);
  assert.ok(ids.includes("dejeuner") && ids.includes("diner") && ids.includes("souper") && ids.includes("depannage"));
  assert.ok(!ids.includes("aines"), "aucune fiche pour aînés : pas de puce");
  // « midi » dans des heures n’est pas un dîner.
  assert.deepEqual(filtrer211(fiches, "", "", new Set(["diner"])).map((r) => r.id), ["a"]);
  // Même groupe : OU ; groupes différents : ET.
  assert.deepEqual(filtrer211(fiches, "", "", new Set(["dejeuner", "souper"])).map((r) => r.id), ["a", "b"]);
  assert.deepEqual(filtrer211(fiches, "", "", new Set(["souper", "fin-semaine"])).map((r) => r.id), ["a"]);
  assert.deepEqual(filtrer211(fiches, "", "", new Set(["depannage", "femmes"])).map((r) => r.id), ["c"]);
  assert.equal(filtresPrecisPresents(fiches).find((f) => f.id === "souper").nombre, 1);
  assert.ok(FILTRES_PRECIS_211.every((f) => f.motif instanceof RegExp && f.groupe && f.libelle));
});

test("Quand : en semaine, fin de semaine, matin, après-midi, soir, lus dans les plages de l’horaire", async () => {
  const { filtrer211, plagesHoraire } = await import("../js/repertoire-211.js");
  assert.deepEqual(plagesHoraire("Lun-ven 9 h-16 h"), [[9, 16]]);
  assert.deepEqual(plagesHoraire("11 h 30 à 13 h ; souper 17 h"), [[11.5, 13], [17, 18]]);
  assert.deepEqual(plagesHoraire("Hébergement 22 h-7 h"), [[22, 31]]);
  assert.deepEqual(plagesHoraire("mar 9 h-midi"), [[9, 12]]);
  const fiches = [
    { id: "bureau", horaire: "Lun-ven 9 h-18 h" },
    { id: "dejeuner", horaire: "Lun-ven 7 h-9 h" },
    { id: "nuit", horaire: "7 jours, 21 h-7 h" },
    { id: "samedi", horaire: "Sam 13 h-16 h" },
  ];
  const ids = (filtre) => filtrer211(fiches, "", "", new Set([filtre])).map((r) => r.id);
  assert.deepEqual(ids("soir"), ["nuit"], "fermer à 18 h n’est pas du soir");
  assert.deepEqual(ids("matin"), ["bureau", "dejeuner"]);
  assert.deepEqual(ids("apres-midi"), ["bureau", "samedi"]);
  assert.deepEqual(ids("semaine"), ["bureau", "dejeuner", "nuit"]);
  assert.deepEqual(ids("fin-semaine"), ["nuit", "samedi"]);
});

test("filtres fins : toujours visibles, pas de section « Affiner » à ouvrir", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../js/repertoire-211.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /<details class="ressources-affiner"/);
  assert.match(source, /<section class="ressources-affiner" aria-label="Filtres">/);
});

test("Pour qui et Accès : hommes, femmes (pas « hommes et femmes »), immigrants, autochtones ; sans rendez-vous et gratuit élargis", async () => {
  const { filtrer211 } = await import("../js/repertoire-211.js");
  const fiches = [
    { id: "h", public: "Hommes de 18 ans et plus" },
    { id: "f", public: "Femmes et leurs enfants" },
    { id: "tous", public: "Adultes, hommes et femmes" },
    { id: "imm", public: "Personnes immigrantes et réfugiées" },
    { id: "aut", public: "Membres des Premières Nations et Inuit" },
    { id: "rdv", apporter: "Se présenter sur place avec une pièce d’identité" },
    { id: "frais", frais: "Aucun coût" },
  ];
  const ids = (filtre) => filtrer211(fiches, "", "", new Set([filtre])).map((r) => r.id);
  assert.deepEqual(ids("hommes"), ["h"]);
  assert.deepEqual(ids("femmes"), ["f"]);
  assert.deepEqual(ids("immigrants"), ["imm"]);
  assert.deepEqual(ids("autochtones"), ["aut"]);
  assert.deepEqual(ids("sans-rdv"), ["rdv"]);
  assert.deepEqual(ids("gratuit"), ["frais"]);
});

test("Quoi ? : se laver ou faire sa lessive (douches, buanderie), et la catégorie Hygiène et douches du 211", async () => {
  const { FILTRES_PRECIS_211, repond211 } = await import("../js/repertoire-211.js");
  const filtre = FILTRES_PRECIS_211.find((f) => f.id === "hygiene");
  assert.equal(filtre.groupe, "Quoi ?");
  assert.equal(repond211({ nom: "Halte", horaire: "", avis: "Douches et buanderie sur place", public: "", apporter: "", frais: "" }, filtre), true);
  assert.equal(repond211({ nom: "Comptoir", horaire: "", avis: "Paniers de nourriture", public: "", apporter: "", frais: "" }, filtre), false);
  // La catégorie du 211 répond aussi, même sans le mot « douche » dans la fiche ; elle n’a pas sa propre puce.
  assert.equal(repond211({ nom: "Projet L.U.N.E.", categorie: "Hygiène et douches", horaire: "", avis: "", public: "", apporter: "", frais: "" }, filtre), true);
  const { filtresPrecisPresents } = await import("../js/repertoire-211.js");
  const presents = filtresPrecisPresents([{ nom: "L.U.N.E.", categorie: "Hygiène et douches", avis: "" }, { nom: "Comptoir", categorie: "Repas", avis: "" }]);
  assert.deepEqual(presents.filter((f) => f.groupe === "Quoi ?").map((f) => `${f.libelle} (${f.nombre})`), ["Repas (1)", "Se laver, faire sa lessive (1)"]);
  assert.equal(CATEGORIES_211["BM-6500.6500"], "Hygiène et douches");
  // La sous-catégorie passe avant BM-6500 : une fiche trouvée sous les deux garde l’étiquette Hygiène.
  const codes = Object.keys(CATEGORIES_211);
  assert.ok(codes.indexOf("BM-6500.6500") < codes.indexOf("BM-6500"));
});
