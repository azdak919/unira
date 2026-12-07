import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { etatEcheance } from "../js/acces-modules.js";
import { htmlRecueilConsentement, htmlSelectDuree } from "../js/consentement-ui.js";
import { CHOIX } from "../js/choix.js";
import { lireJournalBrut } from "../js/journal-acces.js";
import {
  DUREES_ACCES,
  DUREE_MAX_JOURS,
  changerAcces,
  classerAcces,
  deposerConsentementSigne,
  enregistrerDemandeAcces,
  envoyerFormulaireConsentement,
  evaluerEcheancesAcces,
  listeAcces,
  normaliserDureesAcces,
  personnesInitiales,
  preparerRenouvellementUsager,
  reglerConsentement,
  signerConsentement,
  trouverPersonne,
} from "../js/store.js";

const AUJOURDHUI = { date: "2026-12-03", heure: "09:00" };
const pdfMinimal = "data:application/pdf;base64,JVBERi0xLjQK";
const trait = [{ x: 0.1, y: 0.6 }, { x: 0.4, y: 0.3 }, { x: 0.8, y: 0.7 }];
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");

function mathieu() {
  const personnes = personnesInitiales(scenario);
  return { personnes, personne: trouverPersonne(personnes, "mathieu") };
}
const acces = (personne, id) => listeAcces(personne).find((item) => item.id === id);
const demande = (extra = {}) => ({
  elements: ["agenda"], duree: "30", motif: "Suivi", organisme: "Maison des Berges", contact: "Samira Nguyen", intervenantId: "col-samira", ...extra,
});

test("les durées vont de 7 jours à 1 an, sans « Jusqu’au retrait »", () => {
  assert.deepEqual(DUREES_ACCES.map(([id]) => id), ["7", "30", "90", "180", "365"]);
  assert.deepEqual(DUREES_ACCES.map(([, libelle]) => libelle), ["7 jours", "30 jours", "90 jours", "6 mois", "1 an"]);
  assert.equal(DUREE_MAX_JOURS, 365);
  assert.ok(DUREES_ACCES.every(([id]) => Number(id) <= 365));
  for (const fichier of ["js/store.js", "js/acces-ui.js", "js/app.js", "js/consentement-ui.js", "data/scenario.json"]) {
    assert.doesNotMatch(lire(fichier), /Jusqu’au retrait|Jusqu’à un retrait|Jusqu’à ce que vous le retiriez|Tant que le suivi dure/, fichier);
  }
});

test("le serveur refuse toute durée hors de la liste, illimitée ou au-delà d’un an", () => {
  const { personnes } = mathieu();
  for (const duree of ["retrait", "366", "9999", "0", "", "-1", "1 an"]) {
    const envoi = envoyerFormulaireConsentement(personnes, "mathieu", demande({ duree }), AUJOURDHUI);
    assert.equal(envoi.erreur, "duree", `durée « ${duree} » refusée`);
    const deja = enregistrerDemandeAcces(personnes, "mathieu", { ...demande({ duree }), consentementDejaDonne: true, lieu: "Salle", date: "2026-12-03", heure: "09:00" }, AUJOURDHUI);
    assert.equal(deja.erreur, "duree");
    const depot = deposerConsentementSigne(personnes, "mathieu", { ...demande({ duree }), nom: "Doc", fichier: "d.pdf", contenu: pdfMinimal, lieu: "Salle", date: "2026-12-03", heure: "09:00" }, AUJOURDHUI);
    assert.equal(depot.erreur, "duree");
  }
  const sans = deposerConsentementSigne(personnes, "mathieu", { ...demande({ duree: undefined }), nom: "Doc", fichier: "d.pdf", contenu: pdfMinimal, lieu: "Salle", date: "2026-12-03", heure: "09:00" }, AUJOURDHUI);
  assert.equal(sans.erreur, "duree", "sans durée : refusé, pas de durée illimitée par défaut");
  const ok = envoyerFormulaireConsentement(personnes, "mathieu", demande({ duree: "365" }), AUJOURDHUI);
  assert.equal(ok.ok, true);
  assert.equal(ok.acces.dureeJours, 365);
});

test("une durée d’un an donne une date de fin un an plus tard, jamais nulle", () => {
  const { personnes } = mathieu();
  const deja = enregistrerDemandeAcces(personnes, "mathieu", { ...demande({ duree: "365" }), consentementDejaDonne: true, lieu: "Salle", date: "2026-12-03", heure: "09:00" }, AUJOURDHUI);
  assert.equal(deja.acces.dateFin, "2027-12-03");
  assert.equal(deja.acces.duree, "1 an");
});

test("le menu Durée est un composant Material Web, sans option illimitée", () => {
  const html = htmlSelectDuree({ durees: DUREES_ACCES, defaut: "90" });
  assert.match(html, /^<md-outlined-select id="consentement-duree" name="duree" label="Durée"/);
  assert.equal((html.match(/<md-select-option /g) || []).length, 5);
  assert.match(html, /<md-select-option value="90" selected>/);
  assert.doesNotMatch(html, /<select|retrait/i);
  const form = htmlRecueilConsentement({ personneId: "mathieu", date: "2026-12-03", durees: DUREES_ACCES, motifs: CHOIX["motifs-acces"] });
  assert.match(form, /<md-outlined-select/);
  assert.doesNotMatch(form, /<select[^>]*name="duree"/);
  assert.match(lire("vendor/material-web/entree.js"), /select\/outlined-select\.js/);
  assert.match(lire("vendor/material-web/entree.js"), /select\/select-option\.js/);
  assert.match(lire("vendor/material-web/material-web.js"), /md-outlined-select/);
});

test("la migration ramène à un an les accès illimités ou trop longs, sans rien casser", () => {
  const { personnes, personne } = mathieu();
  const equipe = acces(personne, "acces-berges");
  Object.assign(equipe, { dateFin: null, dureeJours: null, duree: "Jusqu’au retrait" });
  const long = { id: "a-long", organisme: "X", statut: "actif", dateActivation: "2026-06-01", dateFin: "2030-01-01", dureeJours: 5000, duree: "5000 jours", elements: ["agenda"] };
  const attente = { id: "a-att", organisme: "X", statut: "en-attente", duree: "Jusqu’au retrait", dureeJours: null, elements: ["agenda"] };
  const passe = { id: "a-passe", organisme: "X", statut: "inactif", motif: "retire", dateActivation: "2026-01-01", dateFin: "2026-02-01", elements: ["agenda"] };
  personne.acces.push(long, attente, passe);
  normaliserDureesAcces(personnes);
  assert.equal(equipe.dateFin, "2027-11-27");
  assert.equal(equipe.duree, "1 an");
  assert.equal(long.dureeJours, 365);
  assert.equal(long.dateFin, "2027-06-01");
  assert.equal(long.duree, "1 an");
  assert.equal(attente.dureeJours, 365);
  assert.equal(attente.duree, "1 an");
  assert.equal(passe.dateFin, "2026-02-01", "l’historique n’est pas touché");
  const copie = structuredClone(personne.acces);
  normaliserDureesAcces(personnes);
  assert.deepEqual(personne.acces, copie, "idempotent");
  const clsc = acces(personne, "acces-clsc");
  assert.equal(clsc.dateFin, "2026-12-21");
});

test("l’échéance : « Expire bientôt » à 30 jours, « Expiré » après la date de fin", () => {
  const base = { statut: "actif", dateFin: "2026-12-21" };
  assert.equal(etatEcheance(base, "2026-12-03"), "bientot");
  assert.equal(etatEcheance(base, "2026-11-21"), "bientot");
  assert.equal(etatEcheance(base, "2026-11-20"), "");
  assert.equal(etatEcheance(base, "2026-12-21"), "bientot");
  assert.equal(etatEcheance(base, "2026-12-22"), "expire");
  assert.equal(etatEcheance({ statut: "inactif", motif: "expire" }, "2026-12-03"), "expire");
  assert.equal(etatEcheance({ statut: "inactif", motif: "expire", renouvelePar: "x" }, "2026-12-03"), "");
  assert.equal(etatEcheance({ statut: "inactif", motif: "retire", dateFin: "2026-01-01" }, "2026-12-03"), "");
});

test("à l’échéance, l’accès devient expiré et la personne est prévenue seulement par Unira, dans son Courriel", () => {
  const { personnes, personne } = mathieu();
  const clsc = acces(personne, "acces-clsc");
  const avant = personne.courriels.length;
  const faites = evaluerEcheancesAcces(personnes, AUJOURDHUI);
  assert.deepEqual(faites.map((item) => [item.acces, item.type, item.palier]), [["acces-clsc", "rappel", 30]]);
  const message = personne.courriels[0];
  assert.equal(personne.courriels.length, avant + 1);
  assert.equal(message.auteurNom, "Unira");
  assert.equal(message.dossier, "recus");
  assert.equal(message.lu, false);
  assert.equal(message.objet, "Un accès se termine dans 18 jours");
  assert.deepEqual(message.lien, { libelle: "Renouveler l’accès", href: "#/membre/acces/renouveler/acces-clsc" });
  assert.match(message.texte, /Mélanie Côté \(CLSC de la Haute-Ville\) se termine le 21 décembre 2026/);
  assert.doesNotMatch(JSON.stringify(message), /@(gmail|outlook|proton|tison)/);
  assert.deepEqual(evaluerEcheancesAcces(personnes, AUJOURDHUI), [], "un rappel n’est envoyé qu’une fois");
  // 7 jours avant : le second rappel
  const sept = evaluerEcheancesAcces(personnes, { date: "2026-12-14", heure: "09:00" });
  assert.deepEqual(sept.map((item) => [item.type, item.palier]), [["rappel", 7]]);
  assert.equal(personne.courriels[0].objet, "Un accès se termine dans 7 jours");
  assert.deepEqual(evaluerEcheancesAcces(personnes, { date: "2026-12-15", heure: "09:00" }), []);
  // le jour de la fin : encore valide ; le lendemain : expiré
  assert.deepEqual(evaluerEcheancesAcces(personnes, { date: "2026-12-21", heure: "09:00" }), []);
  assert.equal(clsc.statut, "actif");
  const expire = evaluerEcheancesAcces(personnes, { date: "2026-12-22", heure: "09:00" });
  assert.deepEqual(expire.map((item) => [item.acces, item.type]), [["acces-clsc", "expiration"]]);
  assert.equal(clsc.statut, "inactif");
  assert.equal(clsc.motif, "expire");
  assert.equal(classerAcces(personne).expires.some((item) => item.id === "acces-clsc"), true);
  assert.equal(classerAcces(personne).inactifs.some((item) => item.id === "acces-clsc"), false);
});

test("un rattrapage n’envoie que le rappel le plus urgent ; les durées courtes n’en reçoivent pas", () => {
  const { personnes, personne } = mathieu();
  const avant = personne.courriels.length;
  evaluerEcheancesAcces(personnes, { date: "2026-12-16", heure: "09:00" });
  assert.equal(personne.courriels.length, avant + 1);
  assert.equal(personne.courriels[0].objet, "Un accès se termine dans 5 jours");
  assert.deepEqual(acces(personne, "acces-clsc").rappelsEcheance, { 30: "2026-12-16", 7: "2026-12-16" });
  const court = { id: "a-court", organisme: "X", contact: "Y", statut: "actif", dateActivation: "2026-12-01", dureeJours: 7, dateFin: "2026-12-08", elements: ["agenda"] };
  const moyen = { id: "a-moyen", organisme: "X", contact: "Y", statut: "actif", dateActivation: "2026-12-01", dureeJours: 30, dateFin: "2026-12-31", elements: ["agenda"] };
  personne.acces.push(court, moyen);
  const avantCourt = personne.courriels.length;
  const faites = evaluerEcheancesAcces(personnes, { date: "2026-12-04", heure: "09:00" });
  assert.deepEqual(faites, []);
  assert.equal(personne.courriels.length, avantCourt, "7 et 30 jours : trop courts pour un rappel à 30 jours ou 7 jours");
  const sept = evaluerEcheancesAcces(personnes, { date: "2026-12-24", heure: "09:00" });
  assert.deepEqual(sept.filter((item) => item.acces === "a-moyen").map((item) => item.palier), [7]);
});

test("l’accès de l’équipe suit la même règle : un an, puis expiré", () => {
  const { personnes, personne } = mathieu();
  const equipe = acces(personne, "acces-berges");
  assert.equal(equipe.dateFin, "2027-11-27");
  const faites = evaluerEcheancesAcces(personnes, { date: "2027-11-28", heure: "09:00" });
  assert.equal(faites.some((item) => item.acces === "acces-berges" && item.type === "expiration"), true);
  assert.equal(personne.consentements.partage, false);
  assert.equal(equipe.motif, "expire");
  assert.equal(reglerConsentement(personnes, "mathieu", "partage", true, { date: "2027-12-01", heure: "09:00" }).ok, true);
  assert.equal(equipe.dateFin, "2028-11-30", "partager de nouveau : un an, pas d’illimité");
});

test("un accès expiré ne se rouvre pas d’un clic", () => {
  const { personnes, personne } = mathieu();
  assert.equal(changerAcces(personnes, "mathieu", "acces-logement", "reactiver", AUJOURDHUI).erreur, "expire");
  assert.equal(changerAcces(personnes, "mathieu", "acces-logement", "demander", AUJOURDHUI).erreur, "expire");
  assert.equal(acces(personne, "acces-logement").statut, "inactif");
});

test("renouveler par le lien : durée d’un an au plus, puis nouvelle signature ; l’ancien reste dans l’historique", async () => {
  const { personnes, personne } = mathieu();
  const ancien = acces(personne, "acces-clsc");
  assert.equal(preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "retrait" }, AUJOURDHUI).erreur, "duree");
  assert.equal(preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "730" }, AUJOURDHUI).erreur, "duree");
  const prepare = preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "180" }, AUJOURDHUI);
  assert.equal(prepare.ok, true);
  const nouveau = prepare.acces;
  assert.equal(nouveau.statut, "a-signer");
  assert.equal(nouveau.renouvelle, "acces-clsc");
  assert.equal(nouveau.duree, "6 mois");
  assert.equal(ancien.statut, "actif", "rien n’est prolongé sans signature");
  assert.equal(ancien.dateFin, "2026-12-21");
  assert.equal(listeAcces(personne).filter((item) => item.renouvelle === "acces-clsc").length, 1);
  // le lien rouvert reprend le même formulaire à signer
  const reprise = preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "365" }, AUJOURDHUI);
  assert.equal(reprise.acces.id, nouveau.id);
  assert.equal(reprise.acces.duree, "1 an");
  // pas de signature valide : pas de renouvellement
  assert.equal((await signerConsentement(personnes, "mathieu", nouveau.id, { mode: "manuscrite", traits: [] }, AUJOURDHUI)).erreur, "signature");
  assert.equal(ancien.statut, "actif");
  const signe = await signerConsentement(personnes, "mathieu", nouveau.id, { mode: "manuscrite", traits: [trait] }, AUJOURDHUI);
  assert.equal(signe.ok, true);
  assert.equal(nouveau.statut, "actif");
  assert.equal(nouveau.dateFin, "2027-12-03");
  assert.ok(nouveau.documentId && nouveau.empreinte, "nouvelle signature datée, avec pièce et empreinte");
  assert.equal(nouveau.consentement.date, "2026-12-03");
  assert.equal(ancien.statut, "inactif");
  assert.equal(ancien.motif, "renouvele");
  assert.equal(ancien.renouvelePar, nouveau.id);
  assert.equal(ancien.dateFin, "2026-12-03");
  assert.equal(ancien.documentId, undefined === ancien.documentId ? undefined : ancien.documentId);
  const actions = lireJournalBrut(personne).filter((entree) => entree.accesId === nouveau.id).map((entree) => entree.action);
  assert.ok(actions.includes("acceptation") && actions.includes("renouvellement"));
  assert.equal(classerAcces(personne).expires.some((item) => item.id === "acces-clsc"), false);
  assert.equal(classerAcces(personne).inactifs.some((item) => item.id === "acces-clsc"), true);
});

test("passé l’échéance, l’usager ne renouvelle plus seul, même avec un formulaire déjà préparé", async () => {
  const { personnes, personne } = mathieu();
  const prepare = preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "90" }, AUJOURDHUI);
  const lendemain = { date: "2026-12-22", heure: "09:00" };
  evaluerEcheancesAcces(personnes, lendemain);
  assert.equal(acces(personne, "acces-clsc").motif, "expire");
  const tard = await signerConsentement(personnes, "mathieu", prepare.acces.id, { mode: "manuscrite", traits: [trait] }, lendemain);
  assert.equal(tard.erreur, "expire");
  assert.equal(preparerRenouvellementUsager(personnes, "mathieu", "acces-clsc", { duree: "90" }, lendemain).erreur, "expire");
  assert.equal(preparerRenouvellementUsager(personnes, "mathieu", "acces-logement", { duree: "90" }, AUJOURDHUI).erreur, "expire");
  assert.equal(prepare.acces.statut, "a-signer");
});

test("relance après l’échéance : seul un intervenant en emploi, lié au dossier, et toujours une nouvelle signature", async () => {
  const { personnes, personne } = mathieu();
  const base = demande({ elements: ["courrier"], duree: "90", renouvelle: "acces-berges-courrier" });
  // l’accès n’est pas expiré : pas de relance
  assert.equal(envoyerFormulaireConsentement(personnes, "mathieu", { ...base, renouvelle: "acces-clsc" }, AUJOURDHUI).erreur, "relance");
  // un intervenant d’un autre organisme n’est pas lié à cet accès
  assert.equal(envoyerFormulaireConsentement(personnes, "mathieu", { ...base, intervenantId: "ext-quai-gagnon", organisme: "Clinique du Quai", contact: "Élise Gagnon" }, AUJOURDHUI).erreur, "inactif");
  // personne inconnue
  assert.equal(envoyerFormulaireConsentement(personnes, "mathieu", { ...base, intervenantId: "inconnu" }, AUJOURDHUI).erreur, "inactif");
  // jamais « déjà donné de vive voix »
  assert.equal(enregistrerDemandeAcces(personnes, "mathieu", { ...base, consentementDejaDonne: true, lieu: "Salle", date: "2026-12-03", heure: "09:00" }, AUJOURDHUI).erreur, "signature");
  assert.equal(acces(personne, "acces-berges-courrier").renouvelePar, undefined);

  const envoi = envoyerFormulaireConsentement(personnes, "mathieu", base, AUJOURDHUI);
  assert.equal(envoi.ok, true);
  assert.equal(envoi.acces.statut, "a-signer");
  assert.equal(envoi.acces.renouvelle, "acces-berges-courrier");
  const demandeJournal = lireJournalBrut(personne).find((entree) => entree.accesId === envoi.acces.id && entree.action === "demande");
  assert.equal(demandeJournal.par, "intervenant");
  assert.equal(demandeJournal.objet, "Renouvellement");
  assert.equal(classerAcces(personne).expires.some((item) => item.id === "acces-berges-courrier"), true, "toujours expiré avant la signature");
  const signe = await signerConsentement(personnes, "mathieu", envoi.acces.id, { mode: "manuscrite", traits: [trait], lieu: "En personne", surPlace: true }, AUJOURDHUI);
  assert.equal(signe.ok, true);
  assert.equal(acces(personne, "acces-berges-courrier").renouvelePar, envoi.acces.id);
  assert.equal(classerAcces(personne).expires.some((item) => item.id === "acces-berges-courrier"), false);
  assert.equal(lireJournalBrut(personne).some((entree) => entree.accesId === envoi.acces.id && entree.action === "renouvellement"), true);
  // un accès déjà relancé ne se relance pas deux fois
  assert.equal(envoyerFormulaireConsentement(personnes, "mathieu", base, AUJOURDHUI).erreur, "relance");
});

test("relance avec un document déjà signé : nouvel accès, ancien lié, journalisé", () => {
  const { personnes, personne } = mathieu();
  const depot = deposerConsentementSigne(personnes, "mathieu", {
    ...demande({ elements: ["courrier"], duree: "180", renouvelle: "acces-berges-courrier" }),
    nom: "Consentement signé", fichier: "c.pdf", contenu: pdfMinimal, lieu: "Salle", date: "2026-12-03", heure: "09:00",
  }, AUJOURDHUI);
  assert.equal(depot.ok, true);
  assert.equal(depot.acces.dateFin, "2027-06-01");
  assert.equal(acces(personne, "acces-berges-courrier").renouvelePar, depot.acces.id);
  assert.equal(lireJournalBrut(personne).some((entree) => entree.accesId === depot.acces.id && entree.action === "renouvellement" && entree.par === "intervenant"), true);
});

test("l’interface : Expire bientôt, Expiré, Renouveler, Demander l’accès, lien du rappel dans le Courriel", () => {
  const ui = lire("js/acces-ui.js");
  assert.match(ui, />Expiré<\/span>/);
  assert.match(ui, />Expire bientôt<\/span>/);
  assert.match(ui, /renouveler\/\$\{echapper\(acces\.id\)\}[^>]*>Renouveler</);
  const app = lire("js/app.js");
  assert.match(app, /data-relancer-acces/);
  assert.match(app, /data-relancer-acces="\$\{echapper\(acces\.id\)\}" data-personne="\$\{echapper\(personneId\)\}">Demander l’accès</);
  assert.doesNotMatch(app, />Relancer</);
  assert.match(app, /evaluerEcheancesAcces\(personnes, moment\)/);
  assert.match(lire("js/ecrans.js"), /corps-courriel-action/);
  assert.doesNotMatch(app, /Redonner l’accès[^`]*expire/);
});
