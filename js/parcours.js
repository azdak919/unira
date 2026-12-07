/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Parcours : repères qualitatifs par domaine de vie, choix tracés et historique.

   L’échelle est propre à Unira. Elle s’inspire, sans en reprendre les libellés,
   de l’Outcomes Star (Homelessness Star), de la Self-Sufficiency Matrix, du modèle
   transthéorique de Prochaska et DiClemente, et de l’approche Logement d’abord
   (At Home/Chez Soi). Les sources sont dans docs/echelle-parcours.md.

   Trois règles tiennent toute la logique :
   1. Jamais de note ni de pourcentage : un stade est un mot, pas un chiffre.
   2. Rien ne change sans la personne : chaque repère est posé ou validé par elle.
   3. Aucun domaine n’en débloque un autre. Le logement ne dépend de rien. */

import { accesCompletActif, accesEquipeActif, listeAcces, nouvelId } from "./store.js";

export const STADES = [
  { id: 1, nom: "Ça presse", sens: "Un besoin urgent. On s’occupe d’abord de l’essentiel, avec de l’aide tout de suite." },
  { id: 2, nom: "On en parle", sens: "La situation pèse. On met des mots dessus et on regarde ce qui est possible, à votre rythme.", sensEquipe: "La situation pèse. On met des mots dessus et on regarde ce qui est possible, au rythme de la personne." },
  { id: 3, nom: "On s’organise", sens: "Un plan prend forme. On choisit une première étape et ce qu’il faut pour la faire." },
  { id: 4, nom: "Ça avance", sens: "Des démarches sont en cours et donnent des résultats. Il peut encore y avoir des hauts et des bas." },
  { id: 5, nom: "Ça tient", sens: "C’est stable pour le moment. On garde ce qui marche ; l’aide reste là au besoin." },
];

export const SANS_REPERE = { id: 0, nom: "Pas encore regardé", sens: "Rien n’est noté. On en parle seulement si vous le voulez.", sensEquipe: "Rien n’est noté. On en parle seulement si la personne le veut." };

// Domaines retenus après lecture de l’Outcomes Star (10 domaines), de la Self-Sufficiency
// Matrix (17 à 19 selon la version) et de sa version néerlandaise (11). Le domaine
// « motivation » de l’Outcomes Star est volontairement écarté : il juge la personne plutôt
// que sa situation.
export const DOMAINES = [
  {
    id: "logement",
    nom: "Logement",
    couvre: "Un endroit à soi, sûr, et les moyens de le garder.",
    note: "Le logement ne dépend d’aucun autre domaine (Logement d’abord).",
    etapes: {
      1: ["Trouver où dormir ce soir : refuge, hébergement d’urgence ou une personne de confiance.", "Demander un logement tout de suite : aucune autre étape n’est exigée avant."],
      2: ["Dire ce que vous voulez comme logement : quartier, loyer, avec ou sans colocation.", "Regarder les options : HLM, logement communautaire, supplément au loyer."],
      3: ["Déposer une demande à l’Office municipal d’habitation, avec l’adresse Unira.", "Rassembler les papiers souvent demandés : pièce d’identité, preuve de revenu."],
      4: ["Faire les visites et garder une trace des réponses.", "Préparer l’emménagement : bail, premier mois, meubles de base."],
      5: ["Garder le contact avec l’équipe si un souci arrive avec le bail.", "Connaître vos droits de locataire au Tribunal administratif du logement."],
    },
  },
  {
    id: "revenu",
    nom: "Revenu et budget",
    couvre: "L’argent qui rentre, celui qui sort, et les aides auxquelles vous avez droit.",
    etapes: {
      1: ["Trouver de l’aide alimentaire pour les prochains jours.", "Demander s’il existe une aide d’urgence pour votre situation."],
      2: ["Faire le point sur les revenus possibles : aide sociale, crédits d’impôt, travail.", "Faire votre déclaration de revenus, même sans revenu : elle ouvre des crédits."],
      3: ["Déposer la demande d’aide financière de dernier recours.", "Faire un budget simple, semaine par semaine."],
      4: ["Suivre les dépôts et répondre aux lettres à temps, avec un rappel.", "Ouvrir un compte bancaire, si ce n’est pas déjà fait."],
      5: ["Ranger les relevés au coffre-fort.", "Faire la déclaration de revenus chaque printemps."],
    },
  },
  {
    id: "emploi",
    nom: "Emploi, études et occupations",
    couvre: "Travail, études, bénévolat ou activités qui remplissent vos journées.",
    etapes: {
      1: ["Régler ce qui presse : paie non reçue, perte d’emploi, droits au travail."],
      2: ["Dire ce qui vous intéresse : un travail, des études, du bénévolat, une activité."],
      3: ["Rencontrer un service d’aide à l’emploi ou un centre de formation.", "Préparer un CV simple avec l’équipe."],
      4: ["Essayer un stage, un plateau de travail ou des études à temps partiel."],
      5: ["Garder un horaire qui laisse de la place au reste de votre vie."],
    },
  },
  {
    id: "sante",
    nom: "Santé physique",
    couvre: "Le corps, les soins, les dents, la vue, le sommeil.",
    etapes: {
      1: ["Consulter vite : CLSC, urgence ou Info-Santé au 811."],
      2: ["Dire ce qui vous gêne : douleur, sommeil, dents, lunettes."],
      3: ["Prendre un rendez-vous au CLSC ou en clinique, avec un rappel par texto."],
      4: ["Suivre les rendez-vous et les traitements, avec des rappels."],
      5: ["Vous inscrire au Guichet d’accès à un médecin de famille, si ce n’est pas fait."],
    },
  },
  {
    id: "bienEtre",
    nom: "Santé mentale et bien-être",
    couvre: "Le moral, le stress, ce qui vous fait du bien.",
    etapes: {
      1: ["Parler à quelqu’un tout de suite : Info-Social au 811 (option 2) ou le 9-8-8."],
      2: ["Dire comment vous allez, avec vos mots.", "Repérer ce qui fait du bien, même un peu."],
      3: ["Choisir un soutien : groupe d’entraide, personne intervenante, suivi au CLSC."],
      4: ["Garder les rencontres et noter ce qui aide."],
      5: ["Savoir à qui parler si ça redevient difficile."],
    },
  },
  {
    id: "papiers",
    nom: "Papiers d’identité et droits",
    couvre: "Pièces d’identité, carte d’assurance maladie, numéro d’assurance sociale, droits.",
    etapes: {
      1: ["Signaler la perte ou le vol des papiers et protéger votre identité."],
      2: ["Faire la liste des papiers qui manquent : acte de naissance, carte d’assurance maladie, NAS."],
      3: ["Demander les papiers manquants, avec l’adresse Unira pour la réponse."],
      4: ["Ranger chaque pièce reçue au coffre-fort."],
      5: ["Noter les dates d’expiration : Unira envoie un rappel."],
    },
  },
  {
    id: "reseau",
    nom: "Réseau social et famille",
    couvre: "Les personnes qui comptent pour vous, proches ou non.",
    etapes: {
      1: ["Être en sécurité d’abord. SOS violence conjugale : 1 800 363-9010."],
      2: ["Penser aux personnes qui comptent, de la famille ou non."],
      3: ["Reprendre contact avec une personne, si vous le voulez.", "Essayer un lieu de rencontre : centre de jour, groupe, activité."],
      4: ["Garder le lien : un appel, un café, une activité régulière."],
      5: ["Pouvoir compter sur quelques personnes, et être là pour elles."],
    },
  },
  {
    id: "justice",
    nom: "Justice",
    couvre: "Constats, amendes, dates de cour, dossiers ouverts.",
    etapes: {
      1: ["Joindre l’aide juridique sans attendre."],
      2: ["Faire la liste des dossiers ouverts : constats, amendes, dates de cour."],
      3: ["Demander l’aide juridique et voir si des travaux compensatoires peuvent remplacer une amende."],
      4: ["Aller aux rendez-vous à la cour, avec des rappels."],
      5: ["Ranger les papiers de fermeture de dossier au coffre-fort."],
    },
  },
  {
    id: "consommation",
    nom: "Consommation",
    couvre: "Alcool, drogues, jeu. Seulement si vous voulez en parler.",
    note: "Aucune étape ici n’est demandée pour un logement ou une aide.",
    etapes: {
      1: ["Réduire les risques tout de suite : matériel neuf, naloxone, ne pas consommer seul."],
      2: ["En parler sans jugement, si vous le voulez. Drogue : aide et référence : 1 800 265-2626."],
      3: ["Choisir un objectif à vous : réduire, changer ou arrêter."],
      4: ["Garder un soutien : groupe, suivi, ligne d’écoute."],
      5: ["Savoir quoi faire si ça redevient difficile, sans honte."],
    },
  },
  {
    id: "quotidien",
    nom: "Vie quotidienne",
    couvre: "Repas, hygiène, lavage, horaire, transport.",
    etapes: {
      1: ["Trouver un repas et un endroit pour vous laver aujourd’hui."],
      2: ["Repérer ce qui est difficile au quotidien : repas, lavage, horaire, transport."],
      3: ["Essayer un outil : agenda Unira, rappels par texto, cuisine collective."],
      4: ["Garder une routine qui marche pour vous."],
      5: ["Partager vos trucs avec d’autres, si vous le voulez."],
    },
  },
];

// Par défaut, deux domaines sensibles ne sont pas suivis : la personne les ajoute si elle veut.
export const DOMAINES_FACULTATIFS = ["justice", "consommation"];

export const TYPES_QUESTION = [
  ["multiple", "Cases à cocher"],
  ["unique", "Choix unique"],
  ["echelle", "Échelle"],
  ["texte", "Texte court"],
];

export const ECHELLE_RESSENTI = ["Pas bien du tout", "Pas très bien", "Correct", "Bien", "Très bien"];

export const LONGUEURS = { titre: 160, option: 80, contexte: 200, texte: 300, precision: 160, note: 200 };

export const MODELES_QUESTIONS = [
  {
    id: "dormir",
    nom: "Où dormez-vous ces temps-ci ?",
    type: "unique",
    domaine: "logement",
    titre: "Où dormez-vous ces temps-ci ?",
    contexte: "Pour savoir quoi préparer pour votre logement.",
    autre: true,
    options: [
      ["Dehors ou dans un endroit qui n’est pas fait pour dormir", 1],
      ["Au refuge ou en hébergement d’urgence", 1],
      ["Chez quelqu’un, pour un temps", 2],
      ["En logement transitoire ou en chambre", 4],
      ["Dans mon logement", 5],
    ],
  },
  {
    id: "logement-compte",
    nom: "Ce qui compte pour le prochain logement",
    type: "multiple",
    domaine: "logement",
    titre: "Pour votre prochain logement, qu’est-ce qui compte le plus pour vous ?",
    contexte: "Pour remplir la demande de logement avec vous.",
    autre: true,
    options: [["Un loyer que je peux payer"], ["Près du transport en commun"], ["Vivre seul ou seule"], ["Pouvoir garder un animal"], ["Près de mes proches"]],
  },
  {
    id: "revenus",
    nom: "Sources de revenu en ce moment",
    type: "multiple",
    domaine: "revenu",
    titre: "Quelles sources de revenu avez-vous en ce moment ?",
    contexte: "Pour vérifier les aides auxquelles vous avez droit.",
    autre: true,
    options: [["Aide sociale"], ["Travail"], ["Assurance-emploi"], ["Pension ou rente"], ["Aucune pour le moment"]],
  },
  {
    id: "papiers",
    nom: "Papiers en main",
    type: "multiple",
    domaine: "papiers",
    titre: "Quels papiers avez-vous en main ?",
    contexte: "Pour savoir lesquels demander, et ne pas vous les redemander.",
    autre: true,
    options: [["Acte de naissance"], ["Carte d’assurance maladie"], ["Numéro d’assurance sociale"], ["Permis de conduire"], ["Aucun pour le moment"]],
  },
  {
    id: "ressenti",
    nom: "Comment vous sentez-vous ?",
    type: "echelle",
    domaine: "bienEtre",
    titre: "Comment vous sentez-vous cette semaine ?",
    contexte: "Pour ajuster l’aide à ce que vous vivez.",
    autre: false,
    options: ECHELLE_RESSENTI.map((libelle) => [libelle]),
  },
  {
    id: "compter",
    nom: "Sur qui pouvez-vous compter ?",
    type: "multiple",
    domaine: "reseau",
    titre: "Sur qui pouvez-vous compter en ce moment ?",
    contexte: "Pour savoir qui joindre si vous le voulez.",
    autre: true,
    options: [["Ma famille"], ["Des amis ou amies"], ["Une personne intervenante"], ["Un groupe ou un lieu que je fréquente"], ["Personne pour le moment"]],
  },
  {
    id: "emploi",
    nom: "Ce qui aiderait pour l’emploi ou les études",
    type: "multiple",
    domaine: "emploi",
    titre: "Qu’est-ce qui vous aiderait pour l’emploi ou les études ?",
    contexte: "Pour vous orienter vers le bon service.",
    autre: true,
    options: [["Faire un CV"], ["Trouver une formation"], ["Du bénévolat pour commencer"], ["Rien pour le moment"]],
  },
  {
    id: "priorite",
    nom: "Priorité du mois",
    type: "unique",
    domaine: "",
    titre: "Sur quoi aimeriez-vous qu’on travaille ce mois-ci ?",
    contexte: "Pour choisir ensemble la prochaine étape.",
    autre: true,
    options: [["Le logement"], ["L’argent et le budget"], ["Les papiers"], ["La santé"], ["Le travail ou les études"]],
  },
  {
    id: "savoir",
    nom: "Ce que l’équipe devrait savoir",
    type: "texte",
    domaine: "",
    titre: "Y a-t-il quelque chose que l’équipe devrait savoir avant la prochaine rencontre ?",
    contexte: "Pour ne pas vous faire répéter votre histoire.",
    autre: false,
    options: [],
  },
];

export function stade(id) {
  return STADES.find((item) => item.id === Number(id)) || SANS_REPERE;
}

/** Description du stade : « vous » du côté de la personne, formulation d’équipe sinon. */
export function texteSens(repere, role = "membre") {
  if (role === "intervenant" && repere.sensEquipe) return repere.sensEquipe;
  return repere.sens;
}


export function domaine(id) {
  return DOMAINES.find((item) => item.id === id) || null;
}

export function stadeValide(valeur) {
  const n = Number(valeur);
  return Number.isInteger(n) && n >= 1 && n <= STADES.length;
}

function texte(valeur, max) {
  return String(valeur ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cle(entree) {
  return `${entree.date || ""}T${entree.heure || ""}`;
}

export function assurerParcours(personne) {
  if (!personne.parcours || typeof personne.parcours !== "object") personne.parcours = {};
  const parcours = personne.parcours;
  if (!Array.isArray(parcours.partage)) parcours.partage = [];
  if (!Array.isArray(parcours.domainesSuivis)) {
    parcours.domainesSuivis = DOMAINES.map((item) => item.id).filter((id) => !DOMAINES_FACULTATIFS.includes(id));
  }
  if (!Array.isArray(parcours.historique)) parcours.historique = [];
  if (!Array.isArray(parcours.questions)) parcours.questions = [];
  if (!Array.isArray(parcours.journal)) parcours.journal = [];
  return parcours;
}

function lireParcours(personne) {
  const p = personne?.parcours || {};
  return {
    partage: Array.isArray(p.partage) ? p.partage : [],
    domainesSuivis: Array.isArray(p.domainesSuivis) ? p.domainesSuivis : DOMAINES.map((item) => item.id).filter((id) => !DOMAINES_FACULTATIFS.includes(id)),
    historique: Array.isArray(p.historique) ? p.historique : [],
    questions: Array.isArray(p.questions) ? p.questions : [],
  };
}

export function domainesSuivis(personne) {
  const ids = lireParcours(personne).domainesSuivis;
  return DOMAINES.filter((item) => ids.includes(item.id));
}

/** Les organismes qui ont un accès actif : ce sont les seuls à qui on peut partager le parcours. */
export function organismesPartageables(personne) {
  const noms = listeAcces(personne).filter((acces) => acces.statut === "actif").map((acces) => acces.organisme).filter(Boolean);
  return [...new Set(noms)];
}

/**
 * Qui voit le parcours. La personne voit toujours le sien. Un intervenant le voit seulement
 * si l’accès de l’équipe est ouvert ET que la personne a partagé son parcours avec son
 * organisme (ou donné l’accès complet).
 */
export function peutVoirParcours(personne, role, organisme = "") {
  if (!personne) return false;
  if (role === "membre") return true;
  if (role !== "intervenant") return false;
  if (!accesEquipeActif(personne)) return false;
  if (accesCompletActif(personne)) return true;
  return Boolean(organisme) && lireParcours(personne).partage.includes(organisme);
}

/** Historique d’un domaine, du plus ancien au plus récent, avec le sens de chaque changement. */
export function historiqueDomaine(personne, domaineId) {
  const entrees = lireParcours(personne).historique
    .filter((entree) => entree.domaine === domaineId && stadeValide(entree.stade))
    .sort((a, b) => cle(a).localeCompare(cle(b)));
  let precedent = 0;
  return entrees.map((entree) => {
    const avec = { ...entree, de: precedent, sens: sensChangement(precedent, entree.stade) };
    precedent = Number(entree.stade);
    return avec;
  });
}

/** « debut », « avance », « recul » ou « pareil ». Un recul n’est jamais une erreur : c’est un mot neutre. */
export function sensChangement(de, vers) {
  const a = Number(de) || 0;
  const b = Number(vers) || 0;
  if (!a) return "debut";
  if (b > a) return "avance";
  if (b < a) return "recul";
  return "pareil";
}

export function stadeActuel(personne, domaineId) {
  const liste = historiqueDomaine(personne, domaineId);
  const derniere = liste[liste.length - 1];
  return derniere ? { stade: Number(derniere.stade), depuis: derniere.date, entree: derniere } : { stade: 0, depuis: "", entree: null };
}

/** Toute la frise, du plus récent au plus ancien, limitée aux domaines suivis. */
export function frise(personne) {
  const suivis = lireParcours(personne).domainesSuivis;
  return DOMAINES.filter((item) => suivis.includes(item.id))
    .flatMap((item) => historiqueDomaine(personne, item.id))
    .sort((a, b) => cle(b).localeCompare(cle(a)));
}

/** Prochaines étapes suggérées pour un stade : des idées, jamais des conditions. */
export function prochainesEtapes(domaineId, stadeId, max = 2) {
  const d = domaine(domaineId);
  if (!d) return [];
  if (!stadeValide(stadeId)) return ["Regarder ensemble où vous en êtes, seulement si vous le voulez."];
  return (d.etapes[Number(stadeId)] || []).slice(0, max);
}

export function questionsEnAttente(personne) {
  return lireParcours(personne).questions
    .filter((question) => question.statut === "en-attente")
    .sort((a, b) => cle(b).localeCompare(cle(a)));
}

export function questionsTraitees(personne) {
  return lireParcours(personne).questions
    .filter((question) => question.statut === "repondue" || question.statut === "sans-reponse")
    .sort((a, b) => cle(b.reponse || b).localeCompare(cle(a.reponse || a)));
}

export function propositionEnAttente(personne, domaineId) {
  return questionsEnAttente(personne).find((question) => question.type === "stade" && question.proposition?.domaine === domaineId) || null;
}

function trouver(personnes, personneId) {
  return (personnes || []).find((item) => item.id === personneId) || null;
}

function lignesOptions(options) {
  const brutes = Array.isArray(options) ? options : String(options ?? "").split(/\r?\n/);
  const vues = new Set();
  const liste = [];
  for (const brute of brutes) {
    const libelle = texte(Array.isArray(brute) ? brute[0] : (brute?.libelle ?? brute), LONGUEURS.option);
    if (!libelle || vues.has(libelle.toLocaleLowerCase("fr-CA"))) continue;
    vues.add(libelle.toLocaleLowerCase("fr-CA"));
    liste.push(libelle);
  }
  return liste;
}

/**
 * Prépare une question avant l’envoi. Renvoie { ok, question } ou { ok: false, erreur }.
 * Erreurs : « titre », « type », « options », « domaine ».
 */
export function preparerQuestion(champs = {}) {
  const type = String(champs.type || "");
  if (!TYPES_QUESTION.some(([id]) => id === type)) return { ok: false, erreur: "type" };
  const titre = texte(champs.titre, LONGUEURS.titre);
  if (titre.length < 3) return { ok: false, erreur: "titre" };
  const domaineId = String(champs.domaine || "");
  if (domaineId && !domaine(domaineId)) return { ok: false, erreur: "domaine" };
  let libelles = type === "texte" ? [] : lignesOptions(champs.options);
  if (type === "echelle" && !libelles.length) libelles = [...ECHELLE_RESSENTI];
  const autre = (type === "multiple" || type === "unique") && Boolean(champs.autre);
  if (type === "multiple" || type === "unique") {
    if (libelles.length + (autre ? 1 : 0) < 2 || libelles.length > 8) return { ok: false, erreur: "options" };
  }
  if (type === "echelle" && (libelles.length < 3 || libelles.length > 7)) return { ok: false, erreur: "options" };
  // Un modèle garde ses correspondances avec les stades si ses choix n’ont pas été modifiés.
  const modele = MODELES_QUESTIONS.find((item) => item.id === champs.modele);
  const memes = modele && modele.domaine === domaineId && modele.type === type
    && modele.options.length === libelles.length && modele.options.every(([libelle], index) => libelle === libelles[index]);
  const options = libelles.map((libelle, index) => {
    const option = { id: `o${index + 1}`, libelle };
    if (memes && stadeValide(modele.options[index][1])) option.stade = modele.options[index][1];
    return option;
  });
  return {
    ok: true,
    question: {
      type,
      titre,
      contexte: texte(champs.contexte, LONGUEURS.contexte),
      domaine: domaineId,
      options,
      autre,
      modele: memes ? modele.id : "",
    },
  };
}

function auteurValide(auteur) {
  return auteur && texte(auteur.nom, 80) && texte(auteur.organisme, 120);
}

/** L’intervenant envoie une question. Elle apparaît dans les actions à prendre de la personne. */
export function envoyerQuestion(personnes, personneId, champs, moment, auteur) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!auteurValide(auteur) || !peutVoirParcours(personne, "intervenant", auteur.organisme)) return { ok: false, erreur: "acces" };
  const prepare = preparerQuestion(champs);
  if (!prepare.ok) return prepare;
  const question = {
    id: nouvelId("q"),
    ...prepare.question,
    auteur: { nom: texte(auteur.nom, 80), organisme: texte(auteur.organisme, 120), role: "intervenant" },
    date: moment.date,
    heure: moment.heure,
    statut: "en-attente",
  };
  assurerParcours(personne).questions.push(question);
  return { ok: true, question };
}

/** L’intervenant propose un changement de stade. Il ne s’applique qu’après l’accord de la personne. */
export function proposerStade(personnes, personneId, champs, moment, auteur) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  if (!auteurValide(auteur) || !peutVoirParcours(personne, "intervenant", auteur.organisme)) return { ok: false, erreur: "acces" };
  const domaineId = String(champs.domaine || "");
  if (!domaine(domaineId)) return { ok: false, erreur: "domaine" };
  if (!lireParcours(personne).domainesSuivis.includes(domaineId)) return { ok: false, erreur: "domaine" };
  if (!stadeValide(champs.stade)) return { ok: false, erreur: "stade" };
  const actuel = stadeActuel(personne, domaineId).stade;
  const vers = Number(champs.stade);
  if (vers === actuel) return { ok: false, erreur: "pareil" };
  if (propositionEnAttente(personne, domaineId)) return { ok: false, erreur: "deja" };
  const question = {
    id: nouvelId("q"),
    type: "stade",
    titre: `${domaine(domaineId).nom} : passer à « ${stade(vers).nom} » ?`,
    contexte: texte(champs.motif, LONGUEURS.contexte),
    domaine: domaineId,
    options: [],
    autre: false,
    proposition: { domaine: domaineId, de: actuel, vers },
    auteur: { nom: texte(auteur.nom, 80), organisme: texte(auteur.organisme, 120), role: "intervenant" },
    date: moment.date,
    heure: moment.heure,
    statut: "en-attente",
  };
  assurerParcours(personne).questions.push(question);
  return { ok: true, question };
}

function ajouterRepere(personne, champs, moment) {
  const entree = {
    id: nouvelId("rep"),
    domaine: champs.domaine,
    stade: Number(champs.stade),
    date: moment.date,
    heure: moment.heure,
    par: champs.par,
    validePar: champs.validePar,
    source: champs.source,
    note: texte(champs.note, LONGUEURS.note),
  };
  assurerParcours(personne).historique.push(entree);
  return entree;
}

/**
 * La personne répond. `reponse` contient :
 * - pour une question : { valeurs: [ids d’options], precision, texte, majParcours }
 * - pour une proposition de stade : { decision: "oui" | "autre" | "non", stade }
 * Renvoie { ok, question, repere } ; repere est l’entrée ajoutée à l’historique, s’il y en a une.
 */
export function repondreQuestion(personnes, personneId, questionId, reponse, moment) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const question = lireParcours(personne).questions.find((item) => item.id === questionId);
  if (!question) return { ok: false, erreur: "question" };
  if (question.statut !== "en-attente") return { ok: false, erreur: "deja" };
  const nom = [personne.prenom, personne.nom].filter(Boolean).join(" ");
  const qui = { nom, role: "membre" };
  const base = { date: moment.date, heure: moment.heure };

  if (question.type === "stade") {
    const decision = String(reponse?.decision || "");
    if (!["oui", "autre", "non"].includes(decision)) return { ok: false, erreur: "vide" };
    const vers = decision === "oui" ? question.proposition.vers : decision === "autre" ? Number(reponse?.stade) : 0;
    if (decision === "autre" && !stadeValide(vers)) return { ok: false, erreur: "stade" };
    question.statut = "repondue";
    question.reponse = { ...base, decision, stade: decision === "non" ? 0 : vers, texte: decision === "non" ? "Pas pour le moment" : decision === "oui" ? `Oui, « ${stade(vers).nom} »` : `Plutôt « ${stade(vers).nom} »` };
    let repere = null;
    if (decision !== "non" && vers !== stadeActuel(personne, question.proposition.domaine).stade) {
      repere = ajouterRepere(personne, {
        domaine: question.proposition.domaine,
        stade: vers,
        par: { nom: question.auteur.nom, organisme: question.auteur.organisme, role: "intervenant" },
        validePar: nom,
        source: { type: "proposition", questionId: question.id },
        note: question.contexte,
      }, moment);
    }
    return { ok: true, question, repere };
  }

  const valeurs = Array.isArray(reponse?.valeurs) ? reponse.valeurs.map(String) : [];
  const connues = question.options.filter((option) => valeurs.includes(option.id));
  const autre = question.autre && valeurs.includes("autre");
  const precision = autre ? texte(reponse?.precision, LONGUEURS.precision) : "";
  if (question.type === "texte") {
    const libre = texte(reponse?.texte, LONGUEURS.texte);
    if (!libre) return { ok: false, erreur: "vide" };
    question.statut = "repondue";
    question.reponse = { ...base, valeurs: [], libelles: [], precision: "", texte: libre };
    return { ok: true, question, repere: null };
  }
  if (autre && !precision) return { ok: false, erreur: "precision" };
  if (!connues.length && !autre) return { ok: false, erreur: "vide" };
  if (question.type !== "multiple" && connues.length + (autre ? 1 : 0) > 1) return { ok: false, erreur: "un-seul" };
  const libelles = [...connues.map((option) => option.libelle), ...(precision ? [precision] : [])];
  question.statut = "repondue";
  question.reponse = { ...base, valeurs: [...connues.map((option) => option.id), ...(autre ? ["autre"] : [])], libelles, precision, texte: libelles.join(", ") };
  // Une réponse peut alimenter le parcours, si la personne le veut (case cochée par défaut).
  let repere = null;
  const suggere = question.type === "unique" ? connues[0]?.stade : null;
  if (reponse?.majParcours && question.domaine && stadeValide(suggere)
    && lireParcours(personne).domainesSuivis.includes(question.domaine)
    && suggere !== stadeActuel(personne, question.domaine).stade) {
    repere = ajouterRepere(personne, {
      domaine: question.domaine,
      stade: suggere,
      par: qui,
      validePar: nom,
      source: { type: "reponse", questionId: question.id },
      note: `Réponse à « ${question.titre} » : ${libelles.join(", ")}`,
    }, moment);
  }
  return { ok: true, question, repere };
}

/** « Je préfère ne pas répondre » : c’est aussi une réponse, gardée sans reproche. */
export function declinerQuestion(personnes, personneId, questionId, moment) {
  const personne = trouver(personnes, personneId);
  const question = lireParcours(personne).questions.find((item) => item.id === questionId);
  if (!question) return { ok: false, erreur: "question" };
  if (question.statut !== "en-attente") return { ok: false, erreur: "deja" };
  question.statut = "sans-reponse";
  question.reponse = { date: moment.date, heure: moment.heure, valeurs: [], libelles: [], precision: "", texte: "Préfère ne pas répondre" };
  return { ok: true, question };
}

/** L’intervenant retire une question encore sans réponse. */
export function retirerQuestion(personnes, personneId, questionId, auteur) {
  const personne = trouver(personnes, personneId);
  const question = lireParcours(personne).questions.find((item) => item.id === questionId);
  if (!question) return { ok: false, erreur: "question" };
  if (question.statut !== "en-attente") return { ok: false, erreur: "deja" };
  if (!auteurValide(auteur) || question.auteur?.organisme !== auteur.organisme) return { ok: false, erreur: "acces" };
  question.statut = "retiree";
  return { ok: true, question };
}

/** La personne place elle-même un repère. C’est son parcours : pas besoin d’autre validation. */
export function placerStade(personnes, personneId, champs, moment) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const domaineId = String(champs.domaine || "");
  if (!domaine(domaineId) || !lireParcours(personne).domainesSuivis.includes(domaineId)) return { ok: false, erreur: "domaine" };
  if (!stadeValide(champs.stade)) return { ok: false, erreur: "stade" };
  if (Number(champs.stade) === stadeActuel(personne, domaineId).stade) return { ok: false, erreur: "pareil" };
  const nom = [personne.prenom, personne.nom].filter(Boolean).join(" ");
  const repere = ajouterRepere(personne, {
    domaine: domaineId,
    stade: Number(champs.stade),
    par: { nom, role: "membre" },
    validePar: nom,
    source: { type: "membre" },
    note: champs.note,
  }, moment);
  // Une proposition en attente sur ce domaine n’a plus d’objet : la personne a tranché.
  const enAttente = propositionEnAttente(personne, domaineId);
  if (enAttente) {
    enAttente.statut = "repondue";
    enAttente.reponse = { date: moment.date, heure: moment.heure, decision: "autre", stade: Number(champs.stade), texte: `Repère placé par la personne : « ${stade(champs.stade).nom} »` };
  }
  return { ok: true, repere };
}

export function reglerPartageParcours(personnes, personneId, organisme, actif, moment) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const nom = texte(organisme, 120);
  if (actif && !organismesPartageables(personne).includes(nom)) return { ok: false, erreur: "organisme" };
  const parcours = assurerParcours(personne);
  const deja = parcours.partage.includes(nom);
  if (actif && !deja) parcours.partage.push(nom);
  if (!actif && deja) parcours.partage = parcours.partage.filter((item) => item !== nom);
  if (actif !== deja && moment) {
    parcours.journal.unshift({ date: moment.date, heure: moment.heure, action: actif ? `Parcours partagé avec ${nom}` : `Parcours retiré à ${nom}` });
  }
  return { ok: true, partage: [...parcours.partage] };
}

export function reglerDomainesSuivis(personnes, personneId, ids) {
  const personne = trouver(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const valides = DOMAINES.map((item) => item.id).filter((id) => (ids || []).includes(id));
  if (!valides.length) return { ok: false, erreur: "vide" };
  assurerParcours(personne).domainesSuivis = valides;
  return { ok: true, domainesSuivis: valides };
}

/** Texte lisible d’une réponse, pour l’historique. */
export function reponseLisible(question) {
  if (!question?.reponse) return "";
  return question.reponse.texte || "";
}

export function libelleType(type) {
  if (type === "stade") return "Changement de stade";
  return (TYPES_QUESTION.find(([id]) => id === type) || ["", ""])[1];
}
