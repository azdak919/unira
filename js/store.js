/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Les deux écrans lisent le même tableau de personnes. */

export const CLE_STOCKAGE = "unira-demo-v1";

let compteur = 0;

export function nouvelId(prefixe) {
  compteur += 1;
  return `${prefixe}-${Date.now().toString(36)}-${compteur}`;
}

export function personnesInitiales(scenario) {
  return structuredClone(scenario.personnes);
}

export function lirePersonnes(scenario, stockage) {
  if (stockage) {
    try {
      const brut = stockage.getItem(CLE_STOCKAGE);
      if (brut) {
        const lu = JSON.parse(brut);
        if (lu && lu.version === 1 && Array.isArray(lu.personnes) && lu.personnes.length > 0) {
          return lu.personnes;
        }
      }
    } catch {
      /* stockage illisible : on repart du scénario fictif */
    }
  }
  return personnesInitiales(scenario);
}

export function ecrirePersonnes(personnes, stockage) {
  try {
    stockage.setItem(CLE_STOCKAGE, JSON.stringify({ version: 1, personnes }));
  } catch {
    /* le navigateur refuse le stockage : la visite en cours continue */
  }
}

export function effacerPersonnes(stockage) {
  try {
    stockage.removeItem(CLE_STOCKAGE);
  } catch {
    /* rien à effacer */
  }
}

export function trouverPersonne(personnes, id) {
  return personnes.find((personne) => personne.id === id) ?? null;
}

export function peutVoir(personne, champ) {
  const consentement = personne.consentement;
  if (!consentement || !consentement.date) return false;
  return Boolean(consentement[champ]);
}

function centimes(montant) {
  return Math.round(Number(montant) * 100);
}

function depuisCentimes(valeur) {
  return valeur / 100;
}

export function choixEpargne(personne, objectif) {
  const reste = centimes(objectif.cible) - centimes(objectif.misDeCote);
  const solde = centimes(personne.solde);
  if (reste <= 0) return { etat: "atteint", choix: [] };
  const choix = [1000, 500].filter((montant) => montant <= reste && montant <= solde);
  if (choix.length === 0 && reste <= solde) choix.push(reste);
  if (choix.length === 0) return { etat: "insuffisant", choix: [] };
  return { etat: "ok", choix };
}

export function ajouterDemande(personnes, personneId, texte, moment) {
  const propre = String(texte ?? "").trim();
  if (!propre) return { ok: false, erreur: "vide" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const demande = {
    id: nouvelId("demande"),
    texte: propre,
    date: moment.date,
    heure: moment.heure,
    etat: "recue",
  };
  personne.demandes.unshift(demande);
  return { ok: true, demande };
}

const ORDRE_ETATS = ["recue", "en-cours", "repondue"];

export function changerEtatDemande(personnes, demandeId, etat) {
  if (!ORDRE_ETATS.includes(etat)) return { ok: false, erreur: "etat" };
  for (const personne of personnes) {
    const demande = personne.demandes.find((item) => item.id === demandeId);
    if (!demande) continue;
    if (ORDRE_ETATS.indexOf(etat) !== ORDRE_ETATS.indexOf(demande.etat) + 1) {
      return { ok: false, erreur: "retour" };
    }
    demande.etat = etat;
    return { ok: true, demande, personne };
  }
  return { ok: false, erreur: "introuvable" };
}

export function ajouterMessage(personnes, personneId, de, texte, moment) {
  const propre = String(texte ?? "").trim();
  if (!propre) return { ok: false, erreur: "vide" };
  if (de !== "membre" && de !== "intervenant") return { ok: false, erreur: "auteur" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const message = {
    id: nouvelId("message"),
    de,
    texte: propre,
    date: moment.date,
    heure: moment.heure,
  };
  personne.messages.push(message);
  return { ok: true, message };
}

export function ajouterNote(personnes, personneId, texte, moment) {
  const propre = String(texte ?? "").trim();
  if (!propre) return { ok: false, erreur: "vide" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const note = {
    id: nouvelId("note"),
    date: moment.date,
    heure: moment.heure,
    texte: propre,
  };
  personne.notes.unshift(note);
  return { ok: true, note };
}

export function mettreDeCote(personnes, personneId, objectifId, montant, moment) {
  const montantC = centimes(montant);
  if (!Number.isFinite(montantC) || montantC <= 0) return { ok: false, erreur: "montant" };
  const personne = trouverPersonne(personnes, personneId);
  if (!personne) return { ok: false, erreur: "personne" };
  const objectif = personne.objectifs.find((item) => item.id === objectifId);
  if (!objectif) return { ok: false, erreur: "objectif" };
  if (montantC > centimes(personne.solde)) return { ok: false, erreur: "solde" };
  const reste = centimes(objectif.cible) - centimes(objectif.misDeCote);
  if (montantC > reste) return { ok: false, erreur: "reste" };
  personne.solde = depuisCentimes(centimes(personne.solde) - montantC);
  objectif.misDeCote = depuisCentimes(centimes(objectif.misDeCote) + montantC);
  const operation = {
    id: nouvelId("operation"),
    date: moment.date,
    heure: moment.heure,
    libelle: `Épargne — ${objectif.libelle}`,
    montant: depuisCentimes(-montantC),
  };
  personne.operations.unshift(operation);
  return { ok: true, operation };
}

export function demandesOuvertes(personnes) {
  const liste = [];
  for (const personne of personnes) {
    for (const demande of personne.demandes) {
      if (demande.etat !== "repondue") liste.push({ personne, demande });
    }
  }
  liste.sort((a, b) => `${b.demande.date}T${b.demande.heure}`.localeCompare(`${a.demande.date}T${a.demande.heure}`));
  return liste;
}

export function rendezVousAVenir(personnes, aujourdhui) {
  const liste = [];
  for (const personne of personnes) {
    for (const rdv of personne.rendezVous) {
      if (rdv.date >= aujourdhui) liste.push({ personne, rdv });
    }
  }
  liste.sort((a, b) => `${a.rdv.date}T${a.rdv.heure}`.localeCompare(`${b.rdv.date}T${b.rdv.heure}`));
  return liste;
}

export function rendezVousPasses(personnes, aujourdhui) {
  const liste = [];
  for (const personne of personnes) {
    for (const rdv of personne.rendezVous) {
      if (rdv.date < aujourdhui) liste.push({ personne, rdv });
    }
  }
  liste.sort((a, b) => `${b.rdv.date}T${b.rdv.heure}`.localeCompare(`${a.rdv.date}T${a.rdv.heure}`));
  return liste;
}

export function objectifsEnCours(personnes) {
  let nombre = 0;
  for (const personne of personnes) {
    for (const objectif of personne.objectifs) {
      if (centimes(objectif.misDeCote) < centimes(objectif.cible)) nombre += 1;
    }
  }
  return nombre;
}

export function momentDemo(scenario, date = new Date()) {
  const heures = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return { date: scenario.aujourdhui, heure: `${heures}:${minutes}` };
}
