import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  appliquerFiltreCalendrier,
  destinationRendezVous,
  elementsApercu,
  etatCalendrierInitial,
  heureActuelle,
  htmlCalendrierApercu,
  lieuCourt,
  rendezVousTries,
  selectionRendezVous,
  semaineCivile,
} from "../js/calendrier-apercu.js";
import { ajouterRendezVous, evenementsAgenda, personnesInitiales, trouverPersonne } from "../js/store.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const source = readFileSync(new URL("../js/calendrier-apercu.js", import.meta.url), "utf8");
const reglages = readFileSync(new URL("../js/reglages-demo.js", import.meta.url), "utf8");

function mathieu() {
  return trouverPersonne(personnesInitiales(scenario), "mathieu");
}

function apercu(etat, rendezvous = mathieu().rendezvous) {
  return htmlCalendrierApercu({
    rendezvous,
    aujourdhui: scenario.aujourdhui,
    etat,
  });
}

function boutonJour(html, iso) {
  const motif = new RegExp(`<button[^>]*data-cal-jour="${iso}"[\\s\\S]*?</button>`);
  const trouve = html.match(motif);
  assert.ok(trouve, iso);
  return trouve[0];
}

function contraste(avant, arriere) {
  const canal = (valeur) => {
    const c = valeur / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    const r = canal((n >> 16) & 255);
    const g = canal((n >> 8) & 255);
    const b = canal(n & 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const haut = Math.max(luminance(avant), luminance(arriere));
  const bas = Math.min(luminance(avant), luminance(arriere));
  return (haut + 0.05) / (bas + 0.05);
}

test("le ruban montre les sept jours, teinte les jours occupés et la date du jour en gros", () => {
  assert.deepEqual(semaineCivile("2026-12-03"), [
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
    "2026-12-06",
  ]);
  const html = apercu(etatCalendrierInitial());
  assert.equal(html.match(/data-cal-jour="/g).length, 7);
  assert.match(html, /id="calendrier-titre">Calendrier</);
  assert.match(html, /Voir l’agenda/);
  assert.match(html, /id="cal-ajout"[\s\S]*?class="pilule-texte">Rappel<\/span>/);
  assert.match(html, /class="icone-ajouter"/);
  assert.doesNotMatch(html, /data-cal-portee|calendrier-puce|calendrier-portee/);
  assert.match(html, /aria-label="Semaine du 30 novembre 2026 au 6 décembre 2026"/);
  const jeudi = boutonJour(html, "2026-12-03");
  assert.match(jeudi, /aujourdhui/);
  assert.match(jeudi, /a-rendez-vous/);
  assert.match(jeudi, /aujourd’hui/);
  assert.match(jeudi, />3</);
  assert.doesNotMatch(html, /calendrier-pastille/);
  assert.match(html, /class="calendrier-date-jour" aria-label="Aujourd’hui : 3 décembre 2026"/);
  assert.match(html, /calendrier-gros-chiffre" aria-hidden="true">3</);
  assert.match(html, /<strong>jeudi<\/strong><span>décembre 2026<\/span>/);
  assert.match(html, /<time class="calendrier-horloge" data-horloge aria-label="Heure : \d{1,2}\u00a0h(?:\u00a0\d{2})?">/);
  assert.equal(heureActuelle(new Date(2026, 11, 4, 22, 0)), "22\u00a0h");
  assert.equal(heureActuelle(new Date(2026, 11, 4, 9, 5)), "9\u00a0h\u00a005");
  assert.doesNotMatch(boutonJour(html, "2026-12-01"), /a-rendez-vous/);
  const samedi = boutonJour(html, "2026-12-05");
  assert.match(samedi, /fin de semaine/);
  assert.match(samedi, /a-rendez-vous/);
  assert.match(boutonJour(html, "2026-12-06"), /fin de semaine/);
  assert.doesNotMatch(html, /aria-pressed="true"/);
});

test("l’accueil montre tout ce qui vient d’ici dimanche, groupé par jour, et le jour se filtre au clic", () => {
  const personne = mathieu();
  const prochains = selectionRendezVous(personne.rendezvous, scenario.aujourdhui, etatCalendrierInitial());
  assert.deepEqual(prochains.map((rdv) => rdv.id), ["rdv-samira", "rdv-clsc", "rdv-identite", "rdv-comptoir"]);
  const html = apercu(etatCalendrierInitial());
  assert.equal(html.match(/class="calendrier-rdv/g).length, 4);
  assert.deepEqual([...html.matchAll(/data-cal-groupe="([^"]+)"/g)].map((m) => m[1]), ["2026-12-03", "2026-12-04", "2026-12-05"]);
  assert.match(html, /<h3 class="calendrier-groupe-titre">Aujourd’hui <span>jeudi 3 décembre<\/span><\/h3>/);
  assert.match(html, /<h3 class="calendrier-groupe-titre">Demain <span>vendredi 4 décembre<\/span><\/h3>/);
  assert.match(html, /<h3 class="calendrier-groupe-titre">Samedi 5 décembre<\/h3>/);
  assert.match(html, /Rencontre avec Samira Nguyen/);
  assert.match(html, /Rendez-vous en clinique de proximité/);
  assert.match(html, /Suivi pour le renouvellement de la carte d’assurance maladie/);
  assert.match(html, /Récupération du courrier à la Maison des Berges/);
  assert.match(html, /10\u00a0h\u00a030/);
  assert.match(html, /9\u00a0h\u00a015/);
  assert.doesNotMatch(html, /Dépôt de pièces à Services Québec/, "rien après dimanche");
  assert.doesNotMatch(html, /Appel de suivi/);
  // « Voir plus » existe, caché jusqu’à la mesure (ordinateur et tablette).
  assert.match(html, /<button type="button" class="btn calendrier-plus" id="cal-plus" data-cal-plus aria-expanded="false" hidden>Voir plus<\/button>/);
  assert.match(apercu({ ...etatCalendrierInitial(), tout: true }), /aria-expanded="true" hidden>Voir moins</);
  assert.deepEqual(selectionRendezVous(personne.rendezvous, "2026-12-07", etatCalendrierInitial()).map((rdv) => rdv.id), ["rdv-sq", "rdv-video", "rdv-impot", "rdv-omh-maj"]);
  // Semaine vide : les deux suivants, échéances comprises.
  const elements = elementsApercu(evenementsAgenda(personne));
  assert.deepEqual(selectionRendezVous(elements, "2026-12-17", etatCalendrierInitial()).map((rdv) => rdv.id), ["pli-pli-rigide", "exp-doc-piece"]);
  assert.equal(lieuCourt("CLSC de la Haute-Ville, local 2, Québec"), "CLSC de la Haute-Ville");

  let etat = appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-12-04" });
  assert.equal(etat.portee, "jour");
  assert.equal(etat.jour, "2026-12-04");
  const vendredi = apercu(etat);
  assert.match(vendredi, /data-cal-jour="2026-12-04"[^>]*aria-pressed="true"/);
  assert.match(vendredi, /Rendez-vous en clinique de proximité/);
  assert.match(vendredi, /carte d’assurance maladie/);
  assert.doesNotMatch(vendredi, /Rencontre avec Samira Nguyen/);
  etat = appliquerFiltreCalendrier(etat, { type: "jour", jour: "2026-12-04" });
  assert.equal(etat.portee, "prochains");
  assert.equal(etat.jour, "");

  etat = appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-12-05" });
  const samedi = apercu(etat);
  assert.match(samedi, /Récupération du courrier à la Maison des Berges/);
  assert.match(samedi, /Maison des Berges/);
  assert.equal(samedi.match(/class="calendrier-rdv/g).length, 1);

  const passe = apercu(appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-11-30" }));
  assert.match(passe, /Appel de suivi/);
  assert.match(passe, /calendrier-rdv passe/);

  const vide = apercu(appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-12-01" }));
  assert.match(vide, /Rien à cette date/);
});

test("toucher un rendez-vous l’ouvre sur place ; son statut est rangé avec les pastilles de mode", () => {
  const personne = mathieu();
  const clsc = personne.rendezvous.find((rdv) => rdv.id === "rdv-clsc");
  const identite = personne.rendezvous.find((rdv) => rdv.id === "rdv-identite");
  const comptoir = personne.rendezvous.find((rdv) => rdv.id === "rdv-comptoir");
  assert.equal(destinationRendezVous(clsc).jour, "2026-12-04");
  assert.equal(destinationRendezVous(identite).href, "#/membre/papiers/documents");
  assert.equal(destinationRendezVous(comptoir).href, "#/membre/papiers/courrier");

  const html = apercu(etatCalendrierInitial());
  // Plus de volet déplié ni de lien « Ouvrir dans l’agenda » : la ligne ouvre la fiche.
  assert.doesNotMatch(html, /aria-expanded="(true|false)"[^>]*data-cal|calendrier-detail|Ouvrir dans l’agenda/);
  assert.match(html, /id="cal-rdv-rdv-clsc" data-cal-fiche="rdv-clsc" data-cal-href="#\/membre\/agenda" aria-haspopup="dialog"/);
  const ligne = html.slice(html.indexOf('id="cal-rdv-rdv-clsc"'), html.indexOf("</li>", html.indexOf('id="cal-rdv-rdv-clsc"')));
  assert.match(ligne, /<span class="modes-rencontre">[^]*?<span class="pill pill-recue">À confirmer<\/span><\/span>/);

  const samedi = apercu(appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-12-05" }));
  assert.match(samedi, /id="cal-rdv-rdv-comptoir" data-cal-href="#\/membre\/papiers\/courrier" aria-haspopup="false"/);
  assert.match(samedi, /<span class="pill pill-repondue">Confirmé<\/span>/);

  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /closest\("\[data-cal-fiche\], \[data-cal-href\]"\)/);
  assert.match(app, /route\.vue === "agenda" \|\| route\.vue === "accueil"\)\) return "membre"/);
});

test("un rappel ajouté dans la démo reste dans l’état local et réapparaît dans l’aperçu", () => {
  const personnes = personnesInitiales(scenario);
  const avant = rendezVousTries(trouverPersonne(personnes, "mathieu").rendezvous).length;
  const resultat = ajouterRendezVous(personnes, "mathieu", {
    objet: "Rappel : passer au comptoir",
    date: "2026-12-06",
    heure: "11:00",
    lieu: "Comptoir postal, Québec",
    organisme: "Unira",
  });
  assert.equal(resultat.ok, true);
  assert.equal(rendezVousTries(resultat.personne.rendezvous).length, avant + 1);
  const etat = appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "jour", jour: "2026-12-06" });
  const html = apercu(etat, resultat.personne.rendezvous);
  assert.match(html, /Rappel : passer au comptoir/);
  assert.match(html, />11\u00a0h</);
  assert.match(html, /Comptoir postal/);
  const ajout = appliquerFiltreCalendrier(etatCalendrierInitial(), { type: "ajout" });
  assert.equal(ajout.ajout, true);
  const formulaire = apercu(ajout);
  assert.match(formulaire, /id="rappel-accueil"/);
  assert.match(formulaire, /Enregistrer le rappel/);
  // Par-dessus la page : une fenêtre modale, avec Annuler et un bouton Fermer.
  assert.match(formulaire, /<dialog class="fenetre-rappel" id="rappel-fenetre"/);
  assert.match(formulaire, /data-fermer-rappel aria-label="Fermer"/);
  assert.match(formulaire, /value="2026-12-03"/);
  assert.equal(appliquerFiltreCalendrier(ajout, { type: "ajout" }).ajout, false);
  assert.equal(ajouterRendezVous(personnes, "mathieu", { objet: "", date: "2026-12-06", heure: "11:00" }).ok, false);
});

test("l’aperçu reste sur l’accueil sans nouveau module dans les réglages", () => {
  const debut = app.indexOf("function vueAccueil");
  const fin = app.indexOf("function vueCourrielMembre");
  const accueil = app.slice(debut, fin);
  assert.match(accueil, /htmlCalendrierApercu/);
  assert.match(accueil, /accueil-grille/);
  assert.match(accueil, /accueil-calendrier/);
  assert.match(accueil, /accueil-col-secondaire/);
  assert.match(accueil, /etiquette">Ton courriel Unira/);
  assert.match(accueil, /formaterAdresse\(personne\.courriel\)/);
  assert.match(accueil, /banniereADecider\(personne\)/);
  assert.match(app, /classerAcces\(personne\)\.attente/);
  assert.doesNotMatch(accueil, /reglagesDemo\.calendrier/);
  assert.match(app, /form\.dataset\.action === "rappel-accueil"/);
  assert.match(app, /appliquerFiltreCalendrier\(apercuCal, \{ type: "jour"/);
  assert.match(app, /ajouterRendezVous\(personnes, scenario\.membreDemo/);
  assert.doesNotMatch(reglages, /calendrier/);
  assert.doesNotMatch(`${source}\n${accueil}`, /weekend|e-mail|courriel électronique|\bSMS\b|\bemail\b/i);
  assert.match(source, /fin de semaine/);
  assert.match(source, /Ajouter un rappel/);
  assert.match(source, /class="pilule-texte">Rappel<\/span>/);
  assert.match(source, /class="icone-ajouter"/);
  assert.match(source, /Voir l’agenda/);
  assert.doesNotMatch(source, /data-cal-portee|calendrier-puce/);
});

test("le ruban fin et les heures restent alignés dans les deux thèmes", () => {
  assert.match(css, /\.accueil-grille \{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@media \(min-width: 60rem\) \{[\s\S]*\.accueil-grille \{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s*minmax\(18rem,\s*1fr\)/);
  assert.match(css, /\.accueil-calendrier \{ grid-area: calendrier; \}/);
  assert.match(css, /\.accueil-col-secondaire \{ grid-area: secondaire; \}/);
  assert.match(css, /"calendrier secondaire"/);
  assert.match(css, /\.calendrier-ruban[\s\S]*grid-template-columns:\s*repeat\(7,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.calendrier-jour[\s\S]*min-height:\s*2\.75rem/);
  assert.match(css, /\.calendrier-jour[\s\S]*flex-direction:\s*row/);
  assert.match(css, /\.calendrier-heure[\s\S]*font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.calendrier-jour-num[\s\S]*font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.calendrier-liste[\s\S]*--rayon-imbrique:/);
  assert.match(css, /\.calendrier-ajout[\s\S]*--rayon-imbrique:/);
  assert.doesNotMatch(css, /\.calendrier-puce/);
  assert.doesNotMatch(css, /\.calendrier-portee/);
  assert.doesNotMatch(css, /\.calendrier-pastille/);
  // Jours occupés : marche neutre (variables des deux thèmes) ; le prune est réservé à aujourd’hui.
  assert.match(css, /\.calendrier-jour\.a-rendez-vous \.calendrier-jour-num \{ background: var\(--muted\); color: var\(--foreground\); \}/);
  assert.match(css, /\.calendrier-jour\.aujourdhui \.calendrier-jour-num \{ background: var\(--prune\)/);
  assert.match(css, /\.calendrier-jour\.aujourdhui \.calendrier-jour-num \{ background: var\(--prune\); color: #fff; \}/);
  assert.match(css, /\.calendrier-gros-chiffre \{[\s\S]*font-size: 2\.625rem/);
  assert.match(css, /html\.dark \.calendrier-jour\.aujourdhui[\s\S]*#e7b4d8/);
  assert.match(css, /@media \(forced-colors: active\)[\s\S]*\.calendrier-jour\.a-rendez-vous \.calendrier-jour-num/);
  assert.match(css, /\.calendrier-ajout input \{ min-width: 0; \}/);
  assert.ok(contraste("#1c1917", "#ffffff") >= 4.5);
  assert.ok(contraste("#5c5460", "#ffffff") >= 4.5);
  assert.ok(contraste("#faf7f8", "#241c22") >= 4.5);
  assert.ok(contraste("#c9c0c6", "#241c22") >= 4.5);
  assert.ok(contraste("#4a1544", "#f7eef5") >= 4.5);
  assert.ok(contraste("#f6e9f3", "#3a2a38") >= 4.5);
  assert.ok(contraste("#6c2163", "#ffffff") >= 3);
  assert.ok(contraste("#6c2163", "#f7eef5") >= 3);
  assert.ok(contraste("#f0c4e4", "#241c22") >= 3);
  assert.ok(contraste("#f0c4e4", "#3a2a38") >= 3);
  assert.ok(contraste("#e7b4d8", "#241c22") >= 3);
});

test("accueil : le calendrier, sans cartes ; l’aide, le numéro et le courriel dans la colonne de droite", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const accueil = app.slice(app.indexOf("function vueAccueil("), app.indexOf("function vueCourrielMembre"));
  const cal = accueil.indexOf("htmlCalendrierApercu(");
  assert.ok(cal > 0);
  assert.doesNotMatch(accueil, /cartes-action|accueil-actions/);
  assert.match(accueil, /<a class="btn primary btn-aide" href="#\/membre\/support\/nouvelle">\$\{icone\("support"\)\}<span>Poser une question<\/span><\/a>/);
  assert.doesNotMatch(accueil, /Quelques mots suffisent/);
  assert.match(accueil, /const secondaire = `<div class="accueil-col accueil-col-secondaire">\$\{banniere\}\$\{suggestions\}\$\{aide\}\$\{faits\}<\/div>`;/);
  assert.match(accueil, /<div class="accueil-calendrier">\$\{calendrier\}<\/div>/);
});

test("téléphone : l’aide passe sous le calendrier, les actions à prendre restent en haut", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const regle = css.slice(css.lastIndexOf("@container contenu (max-width: 45.999rem)"));
  assert.match(regle, /grid-template-areas: "banniere" "suggestions" "calendrier" "aide" "faits" "note";/);
  assert.match(regle, /\.suggestions-agenda \{ grid-area: suggestions; \}/);
  assert.match(regle, /\.accueil-col-secondaire \{ display: contents; \}/);
  assert.match(regle, /\.accueil-aide \{ grid-area: aide; \}/);
  assert.match(regle, /\.faits \{ grid-area: faits; \}/);
});

test("rendez-vous et échéances : la bande marque les jours occupés par une forme, la ligne dit « Échéance »", () => {
  const evenements = [
    { id: "r1", type: "rendez-vous", date: "2026-12-04", heure: "09:15", titre: "Clinique", lieu: "CLSC, local 2", statut: "confirme" },
    { id: "e1", type: "echeance", date: "2026-12-05", heure: "", titre: "Limite du casier", lieu: "" },
  ];
  const html = htmlCalendrierApercu({ evenements, aujourdhui: scenario.aujourdhui, etat: etatCalendrierInitial() });
  const vendredi = boutonJour(html, "2026-12-04");
  assert.match(vendredi, /calendrier-marque-rdv/);
  assert.match(vendredi, /1 rendez-vous/);
  const samedi = boutonJour(html, "2026-12-05");
  assert.match(samedi, /calendrier-marque-echeance/);
  assert.match(samedi, /1 échéance/);
  assert.match(boutonJour(html, "2026-12-01"), /rien de prévu/);
  assert.match(html, /<span class="calendrier-genre"><span class="calendrier-marque calendrier-marque-echeance" aria-hidden="true"><\/span>Échéance<\/span>/);
  assert.match(css, /\.calendrier-marque-rdv \{[^}]*border-radius: 50%/);
  assert.match(css, /\.calendrier-marque-echeance \{[^}]*border: /);
  assert.match(css, /\.calendrier-apercu \{[^}]*max-width: 44rem/);
  assert.match(app, /evenements: evenementsAgenda\(personne\)/);
  assert.match(app, /ajusterApercu\(document, \{ actif: !window\.matchMedia\(MEDIA_PETIT_ECRAN\)\.matches \}\)/);
});
