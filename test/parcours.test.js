import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { ancrerScenario, personnesInitiales } from "../js/store.js";
import {
  DOMAINES,
  DOMAINES_FACULTATIFS,
  MODELES_QUESTIONS,
  STADES,
  assurerParcours,
  declinerQuestion,
  envoyerQuestion,
  frise,
  historiqueDomaine,
  peutVoirParcours,
  placerStade,
  preparerQuestion,
  prochainesEtapes,
  proposerStade,
  questionsEnAttente,
  questionsTraitees,
  reglerDomainesSuivis,
  reglerPartageParcours,
  repondreQuestion,
  retirerQuestion,
  sensChangement,
  stadeActuel,
} from "../js/parcours.js";
import { SOURCES, htmlCarteDomaine, htmlEchelle, htmlFrise, htmlLigne, htmlQuestionMembre } from "../js/parcours-ui.js";

const SAMIRA = { nom: "Samira Nguyen", organisme: "Maison des Berges", role: "intervenant" };
const AUTRE_ORGANISME = { nom: "Léa Roy", organisme: "Clinique du Quai", role: "intervenant" };
const MOMENT = { date: "2026-12-03", heure: "10:00" };
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const logique = readFileSync(new URL("../js/parcours.js", import.meta.url), "utf8");

function monde() {
  return personnesInitiales(scenario);
}

test("échelle : cinq stades en mots, jamais de pourcentage ni de score", () => {
  assert.equal(STADES.length, 5);
  for (const item of STADES) {
    assert.doesNotMatch(item.nom, /\d|%/);
    assert.doesNotMatch(item.sens, /%|score|points?\b/i);
  }
  // Libellés de l’Outcomes Star (protégés) : aucun n’est repris, en anglais ni traduit.
  const noms = STADES.map((item) => item.nom.toLowerCase()).join(" ");
  for (const interdit of ["stuck", "accepting help", "believing", "learning", "self-reliance", "coincé", "autonomie", "accepte de l’aide"]) {
    assert.ok(!noms.includes(interdit), interdit);
  }
  const personne = monde().find((item) => item.id === "mathieu");
  const carte = htmlCarteDomaine(personne, DOMAINES[0], { role: "membre", personneId: "mathieu", prenom: "Mathieu" });
  assert.doesNotMatch(carte, /\d+\s?%|\b\d\s?\/\s?5\b|score/i);
  assert.match(carte, /Ça avance/);
  const emploi = DOMAINES.find((item) => item.id === "emploi");
  const vuePersonne = htmlCarteDomaine(personne, emploi, { role: "membre", personneId: "mathieu", prenom: "Mathieu" });
  const vueEquipe = htmlCarteDomaine(personne, emploi, { role: "intervenant", personneId: "mathieu", prenom: "Mathieu" });
  assert.match(vuePersonne, /à ton rythme/);
  assert.doesNotMatch(vuePersonne, /\b(vous|votre|vos)\b/i);
  assert.doesNotMatch(vueEquipe, /à ton rythme|si tu le veux|\b(tu|ton|ta|tes)\b/);
  assert.match(vueEquipe, /au rythme de la personne/);
  const revenu = htmlCarteDomaine(personne, DOMAINES.find((item) => item.id === "revenu"), { role: "membre", personneId: "mathieu", prenom: "Mathieu" });
  assert.match(revenu, /Avant «\u00A0Ça avance\u00A0»/);
  assert.doesNotMatch(revenu, /Retour depuis/);
  assert.doesNotMatch(revenu, /depuis « /);
});

test("domaines : dix domaines, justice et consommation facultatifs, logement sans prérequis", () => {
  assert.equal(DOMAINES.length, 10);
  assert.deepEqual(DOMAINES_FACULTATIFS, ["justice", "consommation"]);
  const nouvelle = { id: "x", prenom: "X", nom: "Y" };
  assurerParcours(nouvelle);
  assert.ok(!nouvelle.parcours.domainesSuivis.includes("consommation"));
  assert.ok(nouvelle.parcours.domainesSuivis.includes("logement"));
  const logement = DOMAINES.find((item) => item.id === "logement");
  assert.equal(logement.note, undefined);
  // Les étapes suggérées ne posent jamais de condition.
  for (const d of DOMAINES) {
    for (const liste of Object.values(d.etapes)) {
      for (const texte of liste) assert.doesNotMatch(texte, /\b(avant de pouvoir|il faut d’abord|condition|prérequis|obligatoire)\b/i, texte);
    }
  }
  assert.ok(prochainesEtapes("logement", 1).some((texte) => /aucune autre étape/.test(texte)));
  assert.equal(prochainesEtapes("logement", 0).length, 1);
});

test("stade actuel et historique : reculs reconnus, mais jamais marqués comme échec", () => {
  const personne = monde().find((item) => item.id === "mathieu");
  assert.equal(stadeActuel(personne, "logement").stade, 4);
  assert.equal(stadeActuel(personne, "revenu").stade, 3);
  const revenu = historiqueDomaine(personne, "revenu");
  assert.deepEqual(revenu.map((entree) => entree.sens), ["debut", "avance", "recul"]);
  assert.equal(revenu[2].de, 4);
  assert.equal(sensChangement(0, 3), "debut");
  assert.equal(sensChangement(3, 3), "pareil");
  const html = htmlFrise(personne, { role: "membre", limite: 50 });
  assert.match(html, /data-sens="recul"/);
  assert.match(html, /On reprend cette étape/);
  assert.doesNotMatch(html, /Retour en arrière/);
  assert.match(htmlFrise(personne, { role: "intervenant", limite: 50 }), /Étape à reprendre/);
  assert.doesNotMatch(html, /échec|régression|en baisse/i);
  // Le recul garde la couleur du parcours : pas de rouge d’alerte dans les styles de la frise.
  const styles = css.slice(css.indexOf("/* Frise"), css.indexOf("/* Questions tracées"));
  assert.doesNotMatch(styles, /destructive|#9f1239|#dc2626|red\b/);
});

test("chaque repère est posé ou validé par la personne", () => {
  const personne = monde().find((item) => item.id === "mathieu");
  for (const entree of personne.parcours.historique) assert.equal(entree.validePar, "Mathieu Bérubé", entree.id);
  assert.ok(frise(personne).length >= 15);
});

test("permissions : la personne voit tout, l’équipe seulement avec accès actif et partage", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  const alexis = personnes.find((item) => item.id === "alexis");
  assert.equal(peutVoirParcours(mathieu, "membre"), true);
  assert.equal(peutVoirParcours(mathieu, "intervenant", "Maison des Berges"), true);
  assert.equal(peutVoirParcours(mathieu, "intervenant", "Clinique du Quai"), false);
  assert.equal(peutVoirParcours(alexis, "intervenant", "Maison des Berges"), false);
  assert.equal(envoyerQuestion(personnes, "mathieu", { type: "texte", titre: "Une question ?" }, MOMENT, AUTRE_ORGANISME).erreur, "acces");
  // La personne retire le partage : l’équipe ne voit plus rien et ne peut plus questionner.
  assert.ok(reglerPartageParcours(personnes, "mathieu", "Maison des Berges", false, MOMENT).ok);
  assert.equal(peutVoirParcours(mathieu, "intervenant", "Maison des Berges"), false);
  assert.equal(envoyerQuestion(personnes, "mathieu", { type: "texte", titre: "Une question ?" }, MOMENT, SAMIRA).erreur, "acces");
  assert.equal(proposerStade(personnes, "mathieu", { domaine: "emploi", stade: 4 }, MOMENT, SAMIRA).erreur, "acces");
  assert.equal(mathieu.parcours.journal[0].action, "Parcours retiré à Maison des Berges");
  // On ne partage qu’avec un organisme qui a un accès actif.
  assert.equal(reglerPartageParcours(personnes, "mathieu", "Clinique du Quai", true, MOMENT).erreur, "organisme");
  // Un accès équipe fermé coupe aussi le parcours, même partagé.
  reglerPartageParcours(personnes, "mathieu", "Maison des Berges", true, MOMENT);
  mathieu.acces.find((acces) => acces.id === "acces-berges").statut = "inactif";
  assert.equal(peutVoirParcours(mathieu, "intervenant", "Maison des Berges"), false);
});

test("préparer une question : validation des types, des choix et de « Autre »", () => {
  assert.equal(preparerQuestion({ type: "sondage", titre: "Allô ?" }).erreur, "type");
  assert.equal(preparerQuestion({ type: "multiple", titre: "?" }).erreur, "titre");
  assert.equal(preparerQuestion({ type: "multiple", titre: "Quoi donc ?", options: "Un seul" }).erreur, "options");
  assert.ok(preparerQuestion({ type: "unique", titre: "Quoi donc ?", options: "Un seul", autre: true }).ok);
  assert.equal(preparerQuestion({ type: "multiple", titre: "Quoi donc ?", options: "a\nb", domaine: "astrologie" }).erreur, "domaine");
  const echelle = preparerQuestion({ type: "echelle", titre: "Comment ça va ?" });
  assert.equal(echelle.question.options.length, 5);
  const doublons = preparerQuestion({ type: "multiple", titre: "Quoi donc ?", options: "Oui\noui\n\nNon" });
  assert.deepEqual(doublons.question.options.map((option) => option.libelle), ["Oui", "Non"]);
  // Un modèle intact garde ses correspondances avec les stades ; modifié, il les perd.
  const modele = MODELES_QUESTIONS.find((item) => item.id === "dormir");
  const intact = preparerQuestion({ ...modele, modele: "dormir", options: modele.options.map(([libelle]) => libelle).join("\n") });
  assert.equal(intact.question.options[3].stade, 4);
  const change = preparerQuestion({ ...modele, modele: "dormir", options: "Ici\nLà" });
  assert.equal(change.question.options[0].stade, undefined);
});

test("une question envoyée arrive dans les actions à prendre, puis la réponse est tracée", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  const avant = questionsEnAttente(mathieu).length;
  const envoi = envoyerQuestion(personnes, "mathieu", {
    type: "multiple", titre: "Quels papiers avez-vous ?", options: "Acte de naissance\nPermis", autre: true, domaine: "papiers", contexte: "Pour la demande.",
  }, MOMENT, SAMIRA);
  assert.ok(envoi.ok);
  assert.equal(questionsEnAttente(mathieu).length, avant + 1);
  assert.match(app, /questionsEnAttente\(personne\)\.length;\n\}/, "le compteur « N actions à prendre » inclut les questions");
  const id = envoi.question.id;
  assert.equal(repondreQuestion(personnes, "mathieu", id, { valeurs: [] }, MOMENT).erreur, "vide");
  assert.equal(repondreQuestion(personnes, "mathieu", id, { valeurs: ["autre"], precision: " " }, MOMENT).erreur, "precision");
  const reponse = repondreQuestion(personnes, "mathieu", id, { valeurs: ["o1", "autre"], precision: "Certificat de baptême" }, { date: "2026-12-04", heure: "09:12" });
  assert.ok(reponse.ok);
  assert.equal(reponse.question.statut, "repondue");
  assert.deepEqual(reponse.question.reponse.libelles, ["Acte de naissance", "Certificat de baptême"]);
  assert.equal(reponse.question.reponse.date, "2026-12-04");
  assert.equal(reponse.question.auteur.nom, "Samira Nguyen");
  assert.equal(reponse.question.contexte, "Pour la demande.");
  assert.equal(repondreQuestion(personnes, "mathieu", id, { valeurs: ["o2"] }, MOMENT).erreur, "deja");
  assert.equal(questionsTraitees(mathieu)[0].id, id);
});

test("choix unique : un seul choix, et la réponse peut alimenter le stade si la personne le veut", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  const modele = MODELES_QUESTIONS.find((item) => item.id === "dormir");
  const champs = { ...modele, modele: "dormir", options: modele.options.map(([libelle]) => libelle) };
  const sans = envoyerQuestion(personnes, "mathieu", champs, MOMENT, SAMIRA).question;
  assert.equal(repondreQuestion(personnes, "mathieu", sans.id, { valeurs: ["o1", "o2"] }, MOMENT).erreur, "un-seul");
  const r1 = repondreQuestion(personnes, "mathieu", sans.id, { valeurs: ["o3"], majParcours: false }, MOMENT);
  assert.equal(r1.repere, null);
  assert.equal(stadeActuel(mathieu, "logement").stade, 4);
  const avec = envoyerQuestion(personnes, "mathieu", champs, MOMENT, SAMIRA).question;
  const r2 = repondreQuestion(personnes, "mathieu", avec.id, { valeurs: ["o5"], majParcours: true }, { date: "2026-12-04", heure: "11:00" });
  assert.equal(r2.repere.stade, 5);
  assert.equal(r2.repere.source.type, "reponse");
  assert.equal(stadeActuel(mathieu, "logement").stade, 5);
});

test("proposition de stade : rien ne change sans l’accord de la personne", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  assert.equal(proposerStade(personnes, "mathieu", { domaine: "emploi", stade: 4 }, MOMENT, SAMIRA).erreur, "deja");
  assert.equal(proposerStade(personnes, "mathieu", { domaine: "papiers", stade: 3 }, MOMENT, SAMIRA).erreur, "pareil");
  assert.equal(proposerStade(personnes, "mathieu", { domaine: "papiers", stade: 9 }, MOMENT, SAMIRA).erreur, "stade");
  assert.equal(proposerStade(personnes, "mathieu", { domaine: "consommation", stade: 2 }, MOMENT, SAMIRA).erreur, "domaine");
  const proposition = proposerStade(personnes, "mathieu", { domaine: "papiers", stade: 4, motif: "Carte reçue." }, MOMENT, SAMIRA);
  assert.ok(proposition.ok);
  assert.equal(stadeActuel(mathieu, "papiers").stade, 3, "toujours le même stade tant que la personne n’a pas répondu");
  assert.match(htmlQuestionMembre(proposition.question, mathieu), /Oui, je passe à/);
  assert.match(htmlQuestionMembre(proposition.question, mathieu), /Non, pas maintenant/);
  assert.match(htmlQuestionMembre(proposition.question, mathieu), /Je choisis un autre stade/);
  assert.doesNotMatch(htmlQuestionMembre(proposition.question, mathieu), /c’est juste|Pas tout à fait|pas pour le moment/);
  const oui = repondreQuestion(personnes, "mathieu", proposition.question.id, { decision: "oui" }, { date: "2026-12-04", heure: "08:00" });
  assert.equal(oui.repere.stade, 4);
  assert.equal(oui.repere.validePar, "Mathieu Bérubé");
  assert.equal(oui.repere.par.nom, "Samira Nguyen");
  assert.equal(stadeActuel(mathieu, "papiers").stade, 4);
  // « Non » : la trace reste, le stade ne bouge pas.
  const emploi = questionsEnAttente(mathieu).find((question) => question.type === "stade");
  const non = repondreQuestion(personnes, "mathieu", emploi.id, { decision: "non" }, MOMENT);
  assert.equal(non.repere, null);
  assert.equal(stadeActuel(mathieu, "emploi").stade, 2);
  assert.equal(non.question.reponse.texte, "Pas pour le moment");
  // « Pas tout à fait » : la personne choisit un autre stade.
  const autre = proposerStade(personnes, "mathieu", { domaine: "sante", stade: 5 }, MOMENT, SAMIRA).question;
  assert.equal(repondreQuestion(personnes, "mathieu", autre.id, { decision: "autre" }, MOMENT).erreur, "stade");
  const plutot = repondreQuestion(personnes, "mathieu", autre.id, { decision: "autre", stade: "4" }, MOMENT);
  assert.equal(plutot.repere.stade, 4);
});

test("la personne place elle-même un repère ; une proposition en attente est alors close", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  assert.equal(placerStade(personnes, "mathieu", { domaine: "emploi", stade: 2 }, MOMENT).erreur, "pareil");
  const place = placerStade(personnes, "mathieu", { domaine: "emploi", stade: 3, note: "Inscrit au cours." }, MOMENT);
  assert.ok(place.ok);
  assert.equal(place.repere.par.role, "membre");
  assert.equal(questionsEnAttente(mathieu).some((question) => question.type === "stade"), false);
});

test("décliner, retirer, domaines suivis", () => {
  const personnes = monde();
  const mathieu = personnes.find((item) => item.id === "mathieu");
  const q = questionsEnAttente(mathieu).find((question) => question.type === "multiple");
  assert.ok(declinerQuestion(personnes, "mathieu", q.id, MOMENT).ok);
  assert.equal(q.statut, "sans-reponse");
  const envoi = envoyerQuestion(personnes, "mathieu", { type: "texte", titre: "Quelque chose à dire ?" }, MOMENT, SAMIRA).question;
  assert.equal(retirerQuestion(personnes, "mathieu", envoi.id, AUTRE_ORGANISME).erreur, "acces");
  assert.ok(retirerQuestion(personnes, "mathieu", envoi.id, SAMIRA).ok);
  assert.equal(questionsEnAttente(mathieu).some((question) => question.id === envoi.id), false);
  assert.equal(reglerDomainesSuivis(personnes, "mathieu", []).erreur, "vide");
  assert.ok(reglerDomainesSuivis(personnes, "mathieu", ["logement", "consommation"]).ok);
  assert.deepEqual(frise(mathieu).map((entree) => entree.domaine).filter((id) => id !== "logement"), []);
  assert.ok(mathieu.parcours.historique.some((entree) => entree.domaine === "revenu"), "l’historique d’un domaine retiré est gardé");
});

test("démo : les dates du parcours suivent l’ancrage de la démo", () => {
  const decale = ancrerScenario(scenario, "2027-01-10");
  const mathieu = decale.personnes.find((item) => item.id === "mathieu");
  const original = scenario.personnes.find((item) => item.id === "mathieu");
  assert.notEqual(mathieu.parcours.historique[0].date, original.parcours.historique[0].date);
  assert.ok(mathieu.parcours.questions.filter((q) => q.statut === "en-attente").every((q) => q.date < decale.aujourdhui));
});

test("écran : ligne de progression doublée d’un texte, sources réelles et liens", () => {
  assert.match(htmlLigne(3), /aria-hidden="true"/);
  assert.equal((htmlLigne(3).match(/atteint/g) || []).length, 3);
  const echelle = htmlEchelle("#/membre/parcours");
  for (const source of SOURCES) assert.match(source.lien, /^https:\/\//);
  assert.ok(SOURCES.some((s) => /10\.1037\/0022-006X\.51\.3\.390/.test(s.lien)));
  assert.ok(SOURCES.some((s) => /10\.2105\/AJPH\.94\.4\.651/.test(s.lien)));
  assert.match(echelle, /Logement d’abord/);
  assert.match(echelle, /sans en copier les libellés/);
  assert.match(app, /"#\/membre\/parcours\/echelle"/);
  assert.match(logique, /Aucun domaine n’en débloque un autre/);
});

test("l’écran du parcours va droit aux questions, sans phrase d’accompagnement", () => {
  assert.doesNotMatch(app, /Où vous en êtes, domaine par domaine/);
  assert.doesNotMatch(app, /Répondez quand vous voulez/);
  assert.doesNotMatch(app, /Vos propositions attendent son accord/);
  assert.doesNotMatch(app, /id="a-repondre/, "les réponses ne sont plus dans Mon parcours : elles sont dans Actions à prendre");
  assert.match(app, /function vueActionsMembre[\s\S]*questionsEnAttente\(personne\)\.map\(\(question\) => htmlQuestionMembre\(question, personne\)\)/);
  assert.match(app, /actions: "Actions à prendre"/);
  assert.match(app, /<h2 id="parcours-domaines-titre">Mes domaines</);
});


test("questions : formulaire épuré, historique en trois lignes, zone réservée à l’équipe, réponse dans Actions à prendre", async () => {
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync(new URL("../js/parcours-ui.js", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /Elle arrive dans ses (choix à faire|actions à prendre)/);
  assert.doesNotMatch(ui, /Contexte : /);
  assert.match(ui, /data-zone-apercu hidden/);
  assert.match(ui, /data-parcours-modifier>Modifier</);
  assert.match(app, /<span>L’usager ne voit pas cette page<\/span>/);
  assert.doesNotMatch(app, /a-decider-questions/, "l’accueil n’affiche plus les questions : un rappel mène à Actions à prendre");
  assert.match(app, /href="#\/membre\/actions">Voir et décider</);
  const historique = ui.slice(ui.indexOf("export function htmlHistoriqueQuestions"), ui.indexOf("export function htmlAttenteIntervenant"));
  assert.doesNotMatch(historique, /libelleType|Posée par|d\.nom\)\}<\/p>/);
  assert.match(historique, /deLOrganisme/);
  const attente = ui.slice(ui.indexOf("export function htmlAttenteIntervenant"), ui.indexOf("export function htmlComposer"));
  assert.doesNotMatch(attente, /libelleType/);
});

test("barre du parcours : aucune animation, les segments restent fixes", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /parcours-balayage/);
  assert.doesNotMatch(css, /\.parcours-segment[^{]*\{[^}]*(animation|transition)/);
  assert.match(css, /\.parcours-segment\.atteint \{ background: var\(--prune\); \}/);
});

test("Actions à prendre : une page du menu avec compteur, un rappel compact sur l’accueil", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const registre = readFileSync(new URL("../js/modules-app.js", import.meta.url), "utf8");
  assert.match(registre, /id: "actions",\s*libelle: "Actions à prendre"/);
  assert.match(app, /vue === "actions" \? nombreADecider\(membreDemo\(\)\)/, "compteur du menu et des onglets");
  assert.match(app, /VUES_MEMBRE = \[[^\]]*"actions"/);
  assert.match(app, /C’est tout pour aujourd’hui\u202f!/);
  assert.doesNotMatch(app, /veut dire : /, "pas de phrase explicative sur les propositions de stade");
  const accueil = app.slice(app.indexOf("function banniereADecider"), app.indexOf("function vueAccueil"));
  assert.doesNotMatch(accueil, /htmlQuestionMembre/);
});

test("Mon parcours : pas de texte explicatif, la proposition s’ouvre par-dessus, sans quitter la page", async () => {
  const { htmlPrincipes } = await import("../js/parcours-ui.js");
  const html = htmlPrincipes("#/membre/parcours/echelle");
  assert.match(html, /^<p class="parcours-principes"><a href="#\/membre\/parcours\/echelle">Sur quoi repose cette échelle<\/a><\/p>$/);
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync(new URL("../js/parcours-ui.js", import.meta.url), "utf8");
  assert.match(ui, /data-ouvrir-dialogue="\$\{echapper\(dialogueId\)\}" aria-haspopup="dialog">Voir la proposition<\/button>/);
  assert.match(ui, /<dialog class="fenetre-modale"[\s\S]*?\$\{htmlQuestionMembre\(enAttente, personne\)\}/);
  assert.doesNotMatch(ui, /href="#\/membre\/actions">Proposition à regarder/);
  assert.doesNotMatch(ui, /Pas de note ni de pourcentage|parcours-note/);
});

test("grand texte (200 %) : le titre passe à la ligne et la barre du bas garde ses libellés entiers", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /html\.texte-agrandi #titre, html\.texte-agrandi #titre\.titre-comme-menu \{[^}]*white-space: normal;[^}]*text-overflow: clip;/);
  assert.match(css, /html\.texte-agrandi \.barre-onglets \{ grid-auto-flow: row; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /html\.texte-agrandi \.onglet-libelle \{ overflow: visible; text-overflow: clip; white-space: normal;/);
});

test("grand texte à 320 px : Quitter et Signaler gardent leur rangée, le titre et le numéro passent dessous", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const bloc = css.slice(css.indexOf("@media (max-width: 22.5rem) {\n  html.texte-agrandi .admin-header,"));
  assert.match(bloc.slice(0, 600), /"retour \. actions"\s+"title title title"\s+"sous sous sous"/);
  assert.match(bloc.slice(0, 700), /html\.texte-agrandi \.titre-sous \{ white-space: normal; \}/);
  assert.ok(css.indexOf("@media (max-width: 22.5rem) {\n  html.texte-agrandi") < css.indexOf("/* Démarches : barre d’outils"), "le bloc Démarches reste en dernier");
});

test("Démarches : le statut s’affiche en pastille, côté usager comme côté équipe", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const resume = app.slice(app.indexOf("function htmlResumeDemarche"), app.indexOf("// Trace de la dernière modification"));
  assert.match(resume, /class="pill \$\{classe\}" data-statut-demarche=/);
  assert.match(resume, /termine: "pill-repondue"/);
});

test("grand texte : les onglets du Téléphone gardent leur libellé et le bouton Clavier reste dans la page", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const bloc = css.slice(css.indexOf("/* Grand texte (200 %) : Téléphone."), css.indexOf("/* Démarches : le statut est une pastille"));
  assert.match(bloc, /\.tel-onglet \{[^}]*white-space: normal;/);
  assert.match(bloc, /\.tel-bouton-clavier \{[^}]*position: static;[^}]*order: -1;/);
  assert.ok(css.indexOf("/* Grand texte (200 %) : Téléphone.") < css.indexOf("/* Démarches : barre d’outils"), "le bloc Démarches reste en dernier");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /classList\.contains\("texte-agrandi"\) \|\| \(assezLarge/);
});

test("Mon parcours : « Les cinq stades » vient avant les cartes, visible, des deux côtés", async () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const membre = app.slice(app.indexOf("function vueParcoursMembre"), app.indexOf("function vueParcoursIntervenant"));
  const equipe = app.slice(app.indexOf("function vueParcoursIntervenant"));
  assert.ok(membre.indexOf("htmlLegende()") > -1 && membre.indexOf("htmlLegende()") < membre.indexOf("htmlCartes("));
  assert.ok(equipe.indexOf("htmlLegende(\"intervenant\")") > -1 && equipe.indexOf("htmlLegende(\"intervenant\")") < equipe.indexOf("htmlCartes("));
  const { htmlLegende } = await import("../js/parcours-ui.js");
  const html = htmlLegende();
  assert.doesNotMatch(html, /<details/);
  assert.equal((html.match(/<li>/g) || []).length, 5);
});

test("fenêtre Material Web : Mettre à jour s’ouvre au-dessus de la page, titre = domaine, même composante partout", async () => {
  const { htmlFeuille } = await import("../js/feuille.js");
  const html = htmlFeuille({ id: "essai", titre: "Logement", ouvrir: "Mettre à jour", action: "parcours-placer", corps: "<p>x</p>" });
  assert.match(html, /<md-dialog class="feuille-materiel" id="essai"/);
  assert.match(html, /slot="headline" id="essai-titre">Logement</);
  assert.match(html, /<md-filled-button type="submit" form="essai-formulaire">Enregistrer</);
  assert.match(html, /<md-text-button type="button" data-feuille-fermer>Annuler</);
  assert.match(html, /id="essai-ouvrir" data-feuille-ouvrir="essai"/);
  const ui = readFileSync(new URL("../js/parcours-ui.js", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /<details class="doc-details parcours-modifier">/);
  assert.match(ui, /ouvrir: "Mettre à jour"/);
  assert.match(ui, /ouvrir: "Proposer un changement"/);
  assert.match(ui, /ouvrir: "Choisir les domaines suivis"/);
  const entree = readFileSync(new URL("../vendor/material-web/entree.js", import.meta.url), "utf8");
  assert.match(entree, /dialog\/dialog\.js/);
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /md-dialog:not\(:defined\) \{ display: none; \}/);
  assert.match(css, /--md-dialog-container-shape: 1\.75rem 1\.75rem 0 0;/);
  const maconnerie = readFileSync(new URL("../js/maconnerie.js", import.meta.url), "utf8");
  assert.match(maconnerie, /for \(const carte of grille\.children\) observateur\.observe\(carte\)/);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /md-dialog\[open\]/);
  assert.match(app, /stade-membre-\$\{resultat\.repere\.domaine\}-ouvrir/);

});

test("largeur de lecture : une variable partagée, des questions au féminin côté usager", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(css, /:root \{ --largeur-lecture: 44rem; --largeur-tableau: 80rem; --largeur-formulaire: 32rem; \}/);
  assert.match(css, /\.colonne-lecture,[^{]*\{ max-width: var\(--largeur-lecture\); \}/);
  assert.match(css, /\.espace-usager,[^{]*\.grille-usagers \{ max-width: var\(--largeur-tableau\); \}/);
  // Support : la liste en demi-écran ; avec la place, la liste et la question ouverte côte à côte.
  assert.match(app, /if \(route\.vue === "support"\) return vueSupport\("membre"\);/);
  assert.match(css, /\.support-membre \{ max-width: var\(--largeur-lecture\); \}/);
  assert.match(app, /\["tous", "Toutes"\], \["actifs", "Ouvertes"\], \["regles", "Réglées"\]/);
  assert.match(app, /STATUTS_QUESTION = \{ ouvert: "Ouverte", "en-cours": "En cours", regle: "Réglée" \}/);
  assert.doesNotMatch(app, /Toutes mes demandes|Retour à mes demandes|Rouvrir la demande/);
});

test("barre de gauche : modules principaux, le reste sous Plus (menu Material avec pastille), panneau Démo opaque, menu du compte", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(app, /membre: \["accueil", "actions", "agenda", "courriel", "textos", "telephone", "papiers"\]/);
  assert.match(app, /<md-menu class="nav-plus-menu"/);
  assert.match(app, /const total = reste\.reduce\(/);
  assert.match(css, /\.admin-nav \.nav-plus,/);
  assert.match(css, /\.nav-plus-menu \{[^}]*--md-menu-container-color: var\(--card\)/);
  assert.doesNotMatch(index, /<details class="outils-demo"/);
  assert.match(index, /<md-dialog class="feuille-materiel" id="outils-demo-fenetre"/);
  // En demi-écran, l’en-tête garde ses actions en pictogrammes (nom lu, infobulle) : pas de menu « … ».
  assert.doesNotMatch(index, /menu-compte-liste/);
  assert.match(index, /id="quitter" title="Cacher l’écran"><svg class="icone-entete"/);
  assert.doesNotMatch(index, /Gérer votre compte/);
  assert.match(css, /\.admin-header-actions \.outils \.texte-entete \{ position: absolute;/);
  const mobile = readFileSync(new URL("../js/barre-mobile.js", import.meta.url), "utf8");
  assert.match(mobile, /parcours: "Parcours"/);
});
