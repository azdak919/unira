/*
 * Types de documents du coffre. Module à part, sans donnée : la page du téléphone (/numeriser,
 * lisible sans session) s’en sert pour nommer ce qu’on photographie (« Carte d’assurance maladie
 * (RAMQ) — Recto »), sans charger tout store.js.
 */
export const TYPES_DOCUMENT = [
  // carte : une carte avec un recto et un verso (sinon des pages : le verso devient « Deuxième page »).
  // expiration : « mois » si la pièce n’indique que le mois et l’année (carte RAMQ, valide jusqu’au
  // dernier jour du mois inscrit) ; « aucune » si elle n’expire pas ; sinon la date complète.
  { id: "ramq", libelle: "Carte d’assurance maladie (RAMQ)", categorie: "identite", classe: "piece", genre: "f", expiration: "mois", carte: true },
  { id: "pacam-4622", libelle: "Confirmation d’identité et de domicile (formulaire 4622 — PACAM)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "permis", libelle: "Permis de conduire ou carte d’identité", categorie: "identite", classe: "piece", genre: "m", carte: true },
  { id: "naissance", libelle: "Certificat de naissance", categorie: "identite", classe: "piece", genre: "m", expiration: "aucune" },
  { id: "repondant", libelle: "Déclaration du répondant (Directeur de l’état civil)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "nas", libelle: "Confirmation de numéro d’assurance sociale (NAS)", categorie: "identite", classe: "piece", genre: "f" },
  { id: "impots", libelle: "Avis de cotisation (impôts)", categorie: "impots", classe: "courrier", genre: "m" },
  { id: "aide-sociale", libelle: "Lettre d’aide sociale ou de solidarité sociale", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "services-quebec", libelle: "Lettre de Services Québec", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "carnet-reclamation", libelle: "Carnet de réclamation", categorie: "aide", classe: "courrier", genre: "m" },
  { id: "attestation-residence", libelle: "Attestation de résidence", categorie: "aide", classe: "courrier", genre: "f" },
  { id: "logement", libelle: "Bail ou lettre de logement", categorie: "logement", classe: "courrier", genre: "m" },
  { id: "registre-logement", libelle: "Avis d’inscription au registre des demandes de logement", categorie: "logement", classe: "courrier", genre: "m" },
  { id: "domiciliation", libelle: "Attestation de domiciliation", categorie: "logement", classe: "courrier", genre: "f" },
  { id: "medical", libelle: "Ordonnance ou document médical", categorie: "sante", classe: "courrier", genre: "f" },
  { id: "revenu", libelle: "Relevé d’emploi ou preuve de revenu", categorie: "impots", classe: "courrier", genre: "m" },
  { id: "organisme", libelle: "Lettre d’un organisme ou d’un service public", categorie: "logement", classe: "courrier", genre: "f" },
  { id: "constat", libelle: "Constat d’infraction municipal", categorie: "justice", classe: "courrier", genre: "m" },
  { id: "pajic", libelle: "Avis de démarche d’accompagnement justice", categorie: "justice", classe: "courrier", genre: "m" },
  { id: "autre", libelle: "Autre", categorie: "autre", classe: "autre", genre: "m" },
];

/** Le type d’après son identifiant ; null s’il est inconnu (lien ancien ou abîmé). */
export function typeDocument(id) {
  return TYPES_DOCUMENT.find((type) => type.id === id) || null;
}

/**
 * Comment nommer les faces sur le téléphone. Une carte : recto puis verso (attendu). Une lettre, un
 * formulaire : première page, puis deuxième page facultative. Type inconnu : les deux à la fois.
 */
export function facesDocument(id) {
  const type = typeDocument(id);
  if (!type) return { document: "", recto: "Recto ou première page", verso: "Verso ou deuxième page", sansVerso: "Envoyer sans verso" };
  const document = type.id === "autre" ? "" : type.libelle;
  return type.carte
    ? { document, recto: "Recto", verso: "Verso", sansVerso: "Envoyer sans verso" }
    : { document, recto: "Première page", verso: "Deuxième page", sansVerso: "Envoyer une seule page" };
}
