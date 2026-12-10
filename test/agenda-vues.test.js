/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Agenda : liste par jour d’abord, semaine du lundi au dimanche, genre lisible sans la couleur. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  MODES_AGENDA,
  dateLongue,
  grouperParJour,
  htmlGenre,
  htmlListeAgenda,
  htmlModesAgenda,
  htmlRangee,
  htmlSemaineAgenda,
  joursSemaine,
  libelleSemaine,
  lundiDe,
  titreJour,
} from "../js/agenda-vues.js";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const icone = (nom) => `<svg data-icone="${nom}"></svg>`;
const AUJ = "2026-12-07";
const evenements = [
  { id: "rdv-a", type: "rendez-vous", date: AUJ, heure: "10:30", titre: "Rencontre avec Samira", organisme: "Maison des Berges", lieu: "Maison des Berges, salle 2" },
  { id: "rdv-b", type: "rendez-vous", date: "2026-12-08", heure: "11:00", titre: "Suivi RAMQ", organisme: "RAMQ", lieu: "Point de service" },
  { id: "rdv-c", type: "rendez-vous", date: "2026-12-08", heure: "09:15", titre: "Clinique", organisme: "CLSC", lieu: "" },
  { id: "exp-d", type: "echeance", date: "2026-12-29", heure: "", titre: "Expiration · Carte", organisme: "", lieu: "" },
  { id: "rdv-p", type: "rendez-vous", date: "2026-12-01", heure: "13:00", titre: "Passé", organisme: "X", lieu: "" },
];

test("la semaine commence le lundi et finit le dimanche", () => {
  assert.equal(lundiDe("2026-12-13"), "2026-12-07");
  assert.equal(lundiDe("2026-12-07"), "2026-12-07");
  assert.deepEqual(joursSemaine("2026-12-31"), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(libelleSemaine("2026-12-09", AUJ), "Du 7 au 13 décembre");
  assert.equal(libelleSemaine("2026-12-31", AUJ), "Du 28 décembre au 3 janvier 2027");
});

test("les jours se lisent en mots simples : Aujourd’hui, Demain, puis le jour complet", () => {
  assert.deepEqual(titreJour(AUJ, AUJ), { principal: "Aujourd’hui", date: "lundi 7 décembre" });
  assert.deepEqual(titreJour("2026-12-08", AUJ), { principal: "Demain", date: "mardi 8 décembre" });
  assert.deepEqual(titreJour("2026-12-09", AUJ), { principal: "Mercredi 9 décembre", date: "" });
  assert.equal(dateLongue("2027-01-01", AUJ), "vendredi 1er janvier 2027");
});

test("les jours à venir sont groupés par jour, dans l’ordre de l’heure", () => {
  const groupes = grouperParJour(evenements, "2026-12-08");
  assert.deepEqual(groupes.map((groupe) => groupe.date), ["2026-12-08", "2026-12-29"]);
  assert.deepEqual(groupes[0].evenements.map((evenement) => evenement.id), ["rdv-c", "rdv-b"]);
  assert.deepEqual(grouperParJour(evenements, AUJ, { passes: true }).map((groupe) => groupe.date), ["2026-12-01"]);
});

test("rendez-vous et échéance : une icône et un mot, jamais la couleur seule", () => {
  assert.match(htmlGenre("rendez-vous", icone), /data-icone="rendezvous"[\s\S]*Rendez-vous/);
  assert.match(htmlGenre("echeance", icone), /data-icone="echeance"[\s\S]*Échéance/);
  const css = lire("css/unira.css");
  assert.match(css, /\.agenda-marque-rdv \{ border-radius: 50%;/);
  assert.match(css, /\.agenda-marque-echeance \{[^}]*mask: var\(--drapeau-echeance\)/);
  assert.match(css, /--drapeau-echeance: url\("data:image\/svg\+xml/);
});

test("la liste montre aujourd’hui en premier, en cartes complètes, puis des lignes par jour", () => {
  const html = htmlListeAgenda({
    evenements,
    reference: AUJ,
    carte: (evenement) => `<article data-carte="${evenement.id}"></article>`,
    icone,
    vide: { aujourdhui: "Rien aujourd’hui.", avenir: "Rien à venir." },
  });
  const ordre = ["Aujourd’hui", 'data-carte="rdv-a"', "Demain", 'id="agenda-ev-rdv-c"', 'id="agenda-ev-rdv-b"', "Mardi 29 décembre"].map((morceau) => html.indexOf(morceau));
  assert.ok(ordre.every((position) => position >= 0), "tous les morceaux sont là");
  assert.deepEqual([...ordre].sort((a, b) => a - b), ordre);
  assert.doesNotMatch(html, /rdv-p/, "les éléments passés ne sont pas dans la liste de l’usager");
  assert.doesNotMatch(html, /Passés/);
  const intervenant = htmlListeAgenda({ evenements, reference: AUJ, carte: () => "", icone, vide: { aujourdhui: "", avenir: "" }, avecPasses: true });
  assert.match(intervenant, /<details class="replie agenda-passes"><summary>Passés<\/summary>/);
  assert.match(intervenant, /agenda-ev-rdv-p/);
});

test("une ligne ouvre la fiche, et le lieu n’est pas répété", () => {
  const html = htmlRangee({ id: "x", type: "rendez-vous", date: AUJ, heure: "09:15", titre: "Clinique", organisme: "CLSC", lieu: "CLSC, local 2" }, { icone });
  assert.match(html, /data-agenda-ouvrir="x"/);
  assert.match(html, /9\u00a0h\u00a015/);
  assert.match(html, /<span class="meta agenda-ou" data-prive>CLSC, local 2<\/span>/);
  assert.match(htmlRangee({ id: "e", type: "echeance", date: AUJ, heure: "", titre: "Carte", organisme: "", lieu: "" }, { icone }), /Toute la journée/);
});

test("les modes : Liste, Semaine, Mois, avec un état annoncé", () => {
  assert.deepEqual(MODES_AGENDA.map(([id]) => id), ["liste", "semaine", "mois"]);
  const html = htmlModesAgenda("liste");
  assert.match(html, /role="group" aria-label="Affichage"/);
  assert.match(html, /data-agenda-mode="liste" aria-pressed="true"/);
  assert.match(html, /data-agenda-mode="mois" aria-pressed="false"/);
});

test("la semaine montre sept jours, la fin de semaine comprise, et marque aujourd’hui", () => {
  const html = htmlSemaineAgenda({ evenements, jour: AUJ, reference: AUJ, icone });
  assert.equal((html.match(/class="agenda-semaine-jour/g) || []).length, 7);
  assert.equal((html.match(/fin-de-semaine/g) || []).length, 2);
  assert.match(html, /aria-label="lundi 7 décembre"/);
  assert.match(html, /<span class="agenda-marque-jour">Aujourd’hui<\/span>/);
});

test("planifier s’ouvre par-dessus la page ; la garde du dossier couvre aussi la fenêtre", () => {
  const app = lire("js/app.js");
  const index = lire("index.html");
  assert.match(index, /<dialog id="agenda-fenetre"[^>]*>[\s\S]*data-fermer-agenda aria-label="Fermer"/);
  assert.match(app, /cible\.closest\("#admin-main, #agenda-fenetre"\)/);
  assert.match(app, /htmlPlanifier\(role, agenda\.fenetre\.personne \|\| "", \{ fenetre: true, jour: [^}]*aujourdhui \}\)/);
  assert.doesNotMatch(app, /planifier-replie/);
  // Les fonctions du rendez-vous côté intervenant restent dans la fiche.
  for (const attribut of ["data-texto-rdv", "data-confirmer-rdv", "data-reporter-rdv"]) assert.match(app, new RegExp(attribut));
});

test("l’agenda reste sans bibliothèque externe et sans vouvoiement côté usager", () => {
  const app = lire("js/app.js");
  assert.doesNotMatch(app, /schedule-x|fullcalendar/i);
  const vue = app.slice(app.indexOf("function vueAgenda("), app.indexOf("function vueAgendaMembre("));
  const sansRendezVous = (texte) => texte.replace(/Rendez-vous|rendez-vous/g, "");
  assert.doesNotMatch(sansRendezVous(vue), /Choisissez|\b(vous|votre|vos)\b/);
  assert.doesNotMatch(sansRendezVous(lire("js/agenda-vues.js")), /\b(vous|votre|vos)\b/);
});
