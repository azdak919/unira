/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Registre unique des modules : menus, cases d’administration et masquage
   en démonstration. Pour en ajouter un, l’inscrire ici. S’il est
   désactivable, il apparaît automatiquement dans les réglages. */

// Identifiants des modules d’accès (js/acces-modules.js) vers l’id de démonstration.
export const ACCES_VERS_DEMO = {
  courriel: "courriel",
  textos: "textos",
  telephone: "telephone",
  coffre: "documents",
  courrier: "courrier",
  agenda: "agenda",
  demarches: "demarches",
};

export const MODULES_APP = [
  {
    id: "accueil",
    libelle: "Accueil",
    symbole: "accueil",
    menus: { membre: 10 },
    desactivable: false,
    motif: "point d’entrée de l’usager ; le masquer empêcherait d’ouvrir la session",
  },
  {
    id: "tableau",
    libelle: "Usagers",
    symbole: "personnes",
    menus: { intervenant: 10 },
    desactivable: false,
    motif: "point d’entrée de l’intervenant ; le masquer empêcherait d’ouvrir un dossier",
  },
  {
    id: "agenda",
    libelle: "Agenda",
    symbole: "agenda",
    menus: { membre: 20 },
    desactivable: true,
    ordreAdmin: 10,
  },
  {
    id: "courriel",
    libelle: "Courriel",
    symbole: "courriel",
    menus: { membre: 30 },
    chemin: "messages/courriel",
    desactivable: true,
    ordreAdmin: 20,
  },
  {
    id: "textos",
    libelle: "Messagerie texte",
    symbole: "textos",
    menus: { membre: 40 },
    chemin: "messages/textos",
    desactivable: true,
    ordreAdmin: 30,
  },
  {
    id: "telephone",
    libelle: "Téléphone",
    symbole: "telephone",
    menus: { membre: 50 },
    chemin: "messages/telephone",
    desactivable: true,
    ordreAdmin: 40,
  },
  {
    id: "papiers",
    libelle: "Courrier et documents",
    symbole: "papiers",
    menus: { membre: 60 },
    desactivable: false,
    motif: "rubrique dont l’affichage suit ses onglets (Coffre-fort, Courrier, Formulaires)",
    enfants: ["documents", "courrier", "formulaires"],
  },
  {
    id: "documents",
    libelle: "Coffre-fort",
    symbole: "coffre",
    parent: "papiers",
    desactivable: true,
    ordreAdmin: 50,
  },
  {
    id: "courrier",
    libelle: "Courrier",
    symbole: "courrier",
    parent: "papiers",
    desactivable: true,
    ordreAdmin: 60,
  },
  {
    id: "formulaires",
    libelle: "Formulaires",
    symbole: "demarches",
    menus: { intervenant: 30 },
    parent: "papiers",
    desactivable: true,
    ordreAdmin: 70,
  },
  {
    id: "actions",
    libelle: "Actions à prendre",
    symbole: "actions",
    menus: { membre: 67 },
    desactivable: false,
    motif: "ce que l’équipe attend de la personne (questions, propositions, accès à décider) ; le masquer bloquerait ses réponses",
  },
  {
    id: "parcours",
    libelle: "Mon parcours",
    symbole: "parcours",
    menus: { membre: 70 },
    desactivable: true,
    ordreAdmin: 80,
  },
  {
    id: "notes",
    libelle: "Notes",
    symbole: "notes",
    desactivable: false,
    retireEnCours: true,
    motif: "retiré de l’interface ; les données déjà enregistrées sont conservées",
  },
  {
    id: "acces",
    libelle: "Accès",
    symbole: "acces",
    menus: { membre: 90 },
    desactivable: true,
    ordreAdmin: 90,
    aliasPublic: "demandes",
    aliasCle: "module_demandes",
  },
  {
    id: "ressources",
    libelle: "Ressources",
    symbole: "ressources",
    menus: { membre: 100, intervenant: 50 },
    desactivable: true,
    ordreAdmin: 100,
  },
  {
    id: "support",
    libelle: "Support",
    symbole: "support",
    menus: { membre: 110, intervenant: 70 },
    desactivable: true,
    ordreAdmin: 110,
  },
  {
    id: "demarches",
    libelle: "Démarches",
    symbole: "demarches",
    menus: { membre: 65 },
    desactivable: true,
    ordreAdmin: 120,
  },
];

export const MODULES_DESACTIVABLES = MODULES_APP
  .filter((module) => module.desactivable)
  .sort((a, b) => (a.ordreAdmin ?? 99) - (b.ordreAdmin ?? 99));

export const MODULES_EXCLUS = MODULES_APP.filter((module) => !module.desactivable);

export function trouverModule(id) {
  return MODULES_APP.find((module) => module.id === id) || null;
}

export function cleReglage(id) {
  return `module_${id}`;
}

export function idDemoPourAcces(id) {
  return ACCES_VERS_DEMO[id] || id;
}

export function entreeMenu(module) {
  return module.chemin
    ? [module.id, module.libelle, module.symbole, module.chemin]
    : [module.id, module.libelle, module.symbole];
}

export function navigationPour(role) {
  return MODULES_APP
    .filter((module) => module.menus?.[role] != null)
    .sort((a, b) => a.menus[role] - b.menus[role])
    .map(entreeMenu);
}

export const NAV = {
  membre: navigationPour("membre"),
  intervenant: navigationPour("intervenant"),
};

export const CLES_MODULE_HERITAGE = {
  messagerie: ["courriel", "textos", "telephone"],
  demandes: ["acces"],
};
