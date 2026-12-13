/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Maquettes 100 % originales. Aucun logo officiel, aucune armoirie,
   aucune photo d’une personne réelle. */

import { echapper, formaterDateLongue, formaterMoment, htmlLigneAdresse, lignesAdresse } from "./texte.js";

const BANDEAU = "SPÉCIMEN — DONNÉES FICTIVES";

function bandeau() {
  return `<p class="specimen-bandeau">${BANDEAU}</p>`;
}

function portrait() {
  return `<svg class="portrait" viewBox="0 0 160 200" role="img" aria-label="Portrait illustré fictif">
    <rect width="160" height="200" fill="#d7e4ea"/>
    <ellipse cx="80" cy="214" rx="58" ry="46" fill="#2f4f62"/>
    <path d="M46 168c6-28 18-42 34-42s28 14 34 42" fill="#3d6b80"/>
    <ellipse cx="80" cy="92" rx="38" ry="46" fill="#e6b898"/>
    <path d="M42 88c2-36 18-58 38-58s36 22 38 58c-8-10-18-8-28-2 4-16-8-28-18-22-8 4-14 16-12 28-8-6-16-8-18-4z" fill="#3a2a22"/>
    <path d="M48 78c8-6 16-4 22 2M90 80c6-6 14-8 22-2" fill="none" stroke="#3a2a22" stroke-width="2"/>
    <ellipse cx="66" cy="98" rx="5" ry="3.4" fill="#2c241c"/>
    <ellipse cx="96" cy="98" rx="5" ry="3.4" fill="#2c241c"/>
    <path d="M78 108c2 6 8 8 12 4" fill="none" stroke="#c48b74" stroke-width="2" stroke-linecap="round"/>
    <path d="M68 124c8 8 18 8 26 0" fill="none" stroke="#a85b52" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M58 112c10 8 34 8 46 0" fill="none" stroke="#c9a08a" stroke-width="1" opacity="0.7"/>
  </svg>`;
}

function signature(nom) {
  const legende = nom
    ? `<text x="8" y="40" font-size="11" fill="#1c3a4a" font-family="cursive">${echapper(nom)}</text>`
    : "";
  return `<svg class="signature" viewBox="0 0 180 42" aria-hidden="true">
    <path d="M6 28c10-16 16 2 22 2 7 0-6 10 6 4 12-6 16 6 26 0 7-4 8 8 18 2 9-6 16 4 24-2 7-5 12 6 20 0" fill="none" stroke="#1c3a4a" stroke-width="1.6" stroke-linecap="round"/>
    ${legende}
  </svg>`;
}

function codeBarres() {
  const barres = [2, 1, 3, 1, 1, 4, 2, 1, 3, 2, 1, 2, 4, 1, 3, 1, 2, 1, 4, 2, 1, 3, 1, 2];
  let x = 0;
  const traits = barres.map((largeur) => {
    const morceau = `<rect x="${x}" y="0" width="${largeur}" height="28" fill="#1c1917"/>`;
    x += largeur + 1.4;
    return morceau;
  }).join("");
  return `<svg class="code-barres" viewBox="0 0 ${x} 28" aria-hidden="true">${traits}</svg>`;
}

function codeMatrice() {
  const cases = [];
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const plein = (x * 3 + y * 5) % 4 !== 1;
      if (plein) cases.push(`<rect x="${x * 5}" y="${y * 5}" width="4" height="4" fill="#1c3344"/>`);
    }
  }
  return `<svg class="code-matrice" viewBox="0 0 40 40" aria-hidden="true">${cases.join("")}</svg>`;
}

let motifGuilloche = 0;

function fondGuilloche(couleur) {
  motifGuilloche += 1;
  const id = `ondes-${motifGuilloche}`;
  return `<svg class="guilloche" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="${id}" width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M0 14c7-10 21-10 28 0s21 10 28 0" fill="none" stroke="${couleur}" stroke-width="0.6"/>
        <circle cx="14" cy="14" r="6" fill="none" stroke="${couleur}" stroke-width="0.45"/>
      </pattern>
    </defs>
    <rect width="400" height="260" fill="url(#${id})"/>
  </svg>`;
}

function soleil() {
  return `<svg class="soleil" viewBox="0 0 80 80" aria-hidden="true">
    <g fill="none" stroke="#e2b34d" stroke-width="3" stroke-linecap="round">
      <path d="M40 8v10M40 62v10M8 40h10M62 40h10M16 16l7 7M57 57l7 7M64 16l-7 7M23 57l-7 7"/>
    </g>
    <circle cx="40" cy="40" r="16" fill="#f3d36b"/>
    <circle cx="40" cy="40" r="8" fill="none" stroke="#e2b34d" stroke-width="2"/>
  </svg>`;
}

function sceau(legende) {
  return `<svg class="sceau" viewBox="0 0 120 120" role="img" aria-label="${echapper(legende)}">
    <circle cx="60" cy="60" r="54" fill="none" stroke="#6b2b2b" stroke-width="2"/>
    <circle cx="60" cy="60" r="46" fill="none" stroke="#6b2b2b" stroke-width="1"/>
    <path d="M60 28l6 14h15l-12 9 5 15-14-9-14 9 5-15-12-9h15z" fill="none" stroke="#6b2b2b" stroke-width="1.4"/>
    <text x="60" y="108" text-anchor="middle" font-size="8" fill="#6b2b2b" font-family="sans-serif">${echapper(legende)}</text>
  </svg>`;
}

function nomCourt(personne) {
  return `${echapper(personne.prenom)} ${echapper(personne.nom)}`;
}

function plastiqueSante(document, personne) {
  const naissance = formaterMoment(personne.naissance || "1992-04-18");
  const expiration = document.expiration ? formaterMoment(document.expiration) : "";
  return `<article class="specimen plastique">
    <div class="plastique-face plastique-sante">
      ${fondGuilloche("#7d9a96")}
      ${soleil()}
      <p class="plastique-bandeau">${BANDEAU}</p>
      <header class="plastique-entete">
        <p>Assurance maladie</p>
        <p>Carte fictive</p>
      </header>
      <div class="plastique-corps">
        ${portrait()}
        <div>
          <p class="plastique-nom">${nomCourt(personne)}</p>
          <p><span>Numéro</span> ${echapper(document.numeroFictif)}</p>
          <p><span>Naissance</span> ${echapper(naissance)}</p>
          <p><span>Sexe</span> M</p>
          <p><span>Expiration</span> ${echapper(expiration)}</p>
        </div>
      </div>
      <div class="plastique-bas">
        ${signature("M. Bérubé")}
        ${codeBarres()}
      </div>
    </div>
  </article>`;
}

function plastiquePermis(document, personne) {
  const expiration = document.expiration ? formaterMoment(document.expiration) : "";
  return `<article class="specimen plastique">
    <div class="plastique-face plastique-permis">
      ${fondGuilloche("#8ea0b5")}
      <p class="plastique-bandeau">${BANDEAU}</p>
      <header class="plastique-entete">
        <p>Permis de conduire</p>
        <p>Classe ${echapper(document.detail || "5")}</p>
      </header>
      <div class="plastique-corps">
        ${portrait()}
        <div>
          <span class="medaillon">${portrait()}</span>
          <p class="plastique-nom">${nomCourt(personne)}</p>
          <p><span>Numéro</span> ${echapper(document.numeroFictif)}</p>
          <p><span>Expiration</span> ${echapper(expiration)}</p>
          <p><span>Sexe</span> M</p>
        </div>
      </div>
      <div class="plastique-bas">
        ${signature("M. Bérubé")}
        ${codeMatrice()}
      </div>
    </div>
  </article>`;
}

function certificatNaissance(document, personne) {
  const naissance = formaterMoment(personne.naissance || "1992-04-18");
  return `<article class="specimen certificat">
    ${bandeau()}
    <div class="certificat-cadre">
      ${sceau("REGISTRE FICTIF — SPÉCIMEN")}
      <header>
        <p class="feuille-org">Registre fictif de l’état civil</p>
        <p class="feuille-type">Certificat de naissance</p>
      </header>
      <dl class="certificat-champs">
        <div><dt>Nom</dt><dd>${echapper(personne.nom)}</dd></div>
        <div><dt>Prénom</dt><dd>${echapper(personne.prenom)}</dd></div>
        <div><dt>Sexe</dt><dd>M</dd></div>
        <div><dt>Date de naissance</dt><dd>${echapper(naissance)}</dd></div>
        <div><dt>Lieu de naissance</dt><dd>Québec</dd></div>
        <div><dt>Numéro d’inscription</dt><dd>${echapper(document.numeroFictif)}</dd></div>
        <div><dt>Parent fictif</dt><dd>Hélène Lavoie</dd></div>
        <div><dt>Parent fictif</dt><dd>Marc Bérubé</dd></div>
      </dl>
      <p class="specimen-note">Maquette fictive — ne remplace aucun original.</p>
    </div>
  </article>`;
}

function feuille(document, personne, corps) {
  return `<article class="specimen feuille">
    ${bandeau()}
    <header class="feuille-entete">
      <div>
        <p class="feuille-org">${echapper(document.organisme || "Unira")}</p>
        ${document.service ? `<p class="feuille-service">${echapper(document.service)}</p>` : ""}
        <p class="feuille-type">${echapper(document.nom)}</p>
      </div>
      ${sceau("MAQUETTE FICTIVE")}
    </header>
    <p class="feuille-date">${echapper(formaterDateLongue(document.date))}</p>
    <div class="feuille-fenetre">
      <p>${nomCourt(personne)}</p>
      ${lignesAdresse(personne).map((ligne) => `<p>${htmlLigneAdresse(ligne)}</p>`).join("")}
    </div>
    ${corps}
    <footer class="feuille-bas">
      <div>
        <p>Le secrétariat fictif</p>
        ${signature()}
      </div>
      <p class="specimen-note">Maquette fictive — ne remplace aucun original.</p>
    </footer>
  </article>`;
}

function tableau(lignes) {
  const rangees = lignes.map(([libelle, valeur]) => `<tr><th>${echapper(libelle)}</th><td>${echapper(valeur)}</td></tr>`).join("");
  return `<table class="feuille-tableau"><tbody>${rangees}</tbody></table>`;
}

const STYLE_ATTESTATION = `
  body { margin: 2rem auto; max-width: 42rem; color: #1c1917; font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  button { font: inherit; margin: 0 0 1rem; padding: 0.5rem 0.9rem; }
  .specimen { border: 1px solid #d6d3d1; padding: 1.25rem; }
  .specimen-bandeau { background: #9b2335; color: #fff; text-align: center; font-weight: 700; letter-spacing: 0.04em; padding: 0.35rem; }
  .feuille-entete, .feuille-bas { display: flex; justify-content: space-between; gap: 1rem; }
  .feuille-org { font-weight: 700; margin: 0; }
  .feuille-type { margin: 0.2rem 0 0; }
  .feuille-fenetre { margin: 1rem 0; }
  .feuille-tableau { width: 100%; border-collapse: collapse; margin: 1rem 0; }
  .feuille-tableau th, .feuille-tableau td { border-bottom: 1px solid #e7e5e4; text-align: left; padding: 0.35rem 0; }
  .signature { width: 9rem; height: auto; }
  .specimen-note { color: #57534e; font-size: 0.9rem; }
  @media print {
    button { display: none; }
    body { margin: 0; }
    .specimen { border: 0; }
  }
`;

export function renduAttestation(personne, aujourdhui) {
  const depuis = "2026-09-01";
  return `<article class="specimen feuille attestation" id="attestation">
    ${bandeau()}
    <header class="feuille-entete">
      <div>
        <p class="feuille-org">Unira</p>
        <p class="feuille-service">Service du courrier</p>
        <p class="feuille-type">Attestation de domiciliation</p>
      </div>
      ${sceau("MAQUETTE FICTIVE")}
    </header>
    <p class="feuille-date">Québec, le ${echapper(formaterDateLongue(aujourdhui))}</p>
    <div class="feuille-fenetre">
      <p>${nomCourt(personne)}</p>
      ${lignesAdresse(personne).map((ligne) => `<p>${htmlLigneAdresse(ligne)}</p>`).join("")}
    </div>
    <p>Unira atteste que ${echapper(nomCourt(personne))} reçoit son courrier à cette adresse depuis le ${echapper(formaterDateLongue(depuis))}.</p>
    <p>Cette adresse de correspondance a l’apparence d’une adresse civique. Elle ne révèle pas le lieu de vie de la personne.</p>
    ${personne.domiciliation?.echeance ? `<p><strong>Valide jusqu’au ${echapper(formaterDateLongue(personne.domiciliation.echeance))}.</strong></p>` : ""}
    <p>Code de vérification : UNIRA-2026-8419</p>
    ${tableau([
      ["Adresse", lignesAdresse(personne).join(", ").replace(/-/g, "\u2011")],
    ])}
    <p>Maquette destinée à une demande auprès de la Régie de l’assurance maladie, de la Société de l’assurance automobile, de l’aide sociale ou d’une institution financière.</p>
    <footer class="feuille-bas">
      <div>
        <p>Le responsable du courrier</p>
        ${signature()}
        <p>Secrétariat fictif d’Unira</p>
      </div>
      <p class="specimen-note">Maquette fictive — ne remplace aucun original.</p>
    </footer>
  </article>`;
}

export function htmlAttestation(personne, aujourdhui) {
  return `<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>Attestation de domiciliation — spécimen</title><style>${STYLE_ATTESTATION}</style></head><body><button type="button" onclick="window.print()">Imprimer</button>${renduAttestation(personne, aujourdhui)}</body></html>`;
}

export function renduAttestationResidence(personne, aujourdhui) {
  const echeance = personne.domiciliation?.echeance
    ? `<p>Domiciliation inscrite jusqu’au ${echapper(formaterDateLongue(personne.domiciliation.echeance))}.</p>`
    : "";
  return `<article class="specimen feuille attestation" id="attestation-residence">
    ${bandeau()}
    <header class="feuille-entete">
      <div>
        <p class="feuille-org">Unira</p>
        <p class="feuille-service">Pour l’organisme d’accompagnement</p>
        <p class="feuille-type">Attestation de résidence</p>
      </div>
      ${sceau("MAQUETTE FICTIVE")}
    </header>
    <p class="feuille-date">Québec, le ${echapper(formaterDateLongue(aujourdhui))}</p>
    <div class="feuille-fenetre">
      <p>${nomCourt(personne)}</p>
      ${lignesAdresse(personne).map((ligne) => `<p>${htmlLigneAdresse(ligne)}</p>`).join("")}
    </div>
    <p>Unira atteste que ${nomCourt(personne)} reçoit son courrier à cette adresse de correspondance.</p>
    <p>Cette attestation peut être montrée au comptoir de Services Québec ou de l’Office municipal d’habitation de Québec. Le ministère de l’Emploi et de la Solidarité sociale accepte une attestation d’organisme comme preuve de résidence.</p>
    <p><strong>La voie papier existe toujours.</strong> Tu peux imprimer ce spécimen ou le présenter en personne.</p>
    <p>Cette adresse ne révèle pas le lieu de vie.</p>
    ${echeance}
    <footer class="feuille-bas">
      <div>
        <p>Le responsable du courrier</p>
        ${signature()}
        <p>Secrétariat fictif d’Unira</p>
      </div>
      <p class="specimen-note">Maquette fictive — ne remplace aucun original.</p>
    </footer>
  </article>`;
}

export function htmlAttestationResidence(personne, aujourdhui) {
  return `<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>Attestation de résidence — spécimen</title><style>${STYLE_ATTESTATION}</style></head><body><button type="button" onclick="window.print()">Imprimer</button>${renduAttestationResidence(personne, aujourdhui)}</body></html>`;
}

const estImage = (valeur) => typeof valeur === "string" && valeur.startsWith("data:image/");

/*
 * Un fichier ou une photo que la personne a déposé : montré tel quel, sans lettre fictive autour
 * ni bandeau « données fictives » (ce n’en sont pas). Recto et verso si la numérisation en a deux.
 */
function ficheNeutre(document) {
  const faces = [[document.image, document.verso ? "Recto" : "Aperçu du fichier déposé"], [document.verso, "Verso"]]
    .filter(([src]) => estImage(src))
    .map(([src, alt]) => `<img class="specimen-image" alt="${alt}" src="${src.replace(/"/g, "")}">`);
  const image = faces.length
    ? `<div class="fiche-faces">${faces.join("")}</div>`
    : `<svg class="icone-document" viewBox="0 0 64 80" aria-hidden="true"><path d="M8 4h32l16 16v56H8z" fill="#f5f5f4" stroke="#44403c" stroke-width="2"/><path d="M40 4v16h16" fill="none" stroke="#44403c" stroke-width="2"/></svg>`;
  const par = document.deposePar === "intervenant" ? "Déposé par l’équipe d’accompagnement" : "Déposé par la personne";
  const types = { identite: "Identité", impots: "Impôts", sante: "Santé", logement: "Logement", aide: "Aide financière", justice: "Justice", autre: "Autre" };
  const type = types[document.categorie] || "Document";
  const numerise = document.origine === "telephone" ? "<p>Numérisé avec le téléphone. Transfert chiffré, métadonnées retirées.</p>" : "";
  return `<article class="specimen fiche-neutre">
    ${image}
    <h2>${echapper(document.nom)}</h2>
    <p>${echapper(type)}</p>
    <p>Fichier : ${echapper(document.fichier || "—")}</p>
    <p>${par}</p>
    ${numerise}
  </article>`;
}

export function renduSpecimen(document, personne) {
  const expiration = document.expiration ? formaterMoment(document.expiration) : "";
  switch (document.specimen) {
    case "ramq":
      return plastiqueSante(document, personne);
    case "saaq":
      return plastiquePermis(document, personne);
    case "naissance":
      return certificatNaissance(document, personne);
    case "federal":
      return feuille(document, personne, `
        <p>Cette lettre fictive concerne le crédit d’impôt pour solidarité. Une adresse temporaire est acceptée.</p>
        ${tableau([
          ["Référence", document.numeroFictif || "000-000-000"],
          ["Numéro affiché", "000-000-000"],
          ["Transmission", "Aucune"],
        ])}
        <p>Unira ne transmet pas ce document à un autre organisme.</p>
      `);
    case "revenu":
      return feuille(document, personne, `
        <p>${echapper(document.detail || "Avis reçu, à classer avec la déclaration.")}</p>
        ${tableau([
          ["Référence", document.numeroFictif || "RQ-0000-0000"],
          ["Année", "2025"],
          ["Revenu fictif", "00 000 $"],
          ["Cotisation fictive", "0 $"],
          ["Somme encaissée par Unira", "Aucune"],
        ])}
        <p>Aucun montant n’est encaissé par Unira. Les chiffres du tableau sont fictifs.</p>
      `);
    case "convocation":
      return feuille(document, personne, `
        ${tableau([
          ["Rendez-vous", formaterMoment(document.dateRdv, document.heureRdv)],
          ["Lieu", document.lieu || "Clinique du Quai, local 12, Québec"],
          ["Référence", document.numeroFictif || "CL-0000"],
        ])}
        <p>${echapper(document.detail || "Apporter cette convocation et une pièce d’identité.")}</p>
      `);
    case "pacam":
      return feuille(document, personne, `
        <p><strong>Valide 45 jours.</strong> À présenter au point de service d’authentification${expiration ? ` avant le ${echapper(expiration)}` : ""}.</p>
        <p>La photo est gratuite au point de service. Pour les personnes de 18 ans et plus sans domicile fixe, l’obtention de la carte est gratuite.</p>
        ${tableau([
          ["Formulaire", "4622"],
          ["Échéance", expiration || "45 jours"],
          ["Info-Social", "811"],
        ])}
      `);
    case "residence":
      return renduAttestationResidence(personne, document.date || "");
    case "logement":
      return feuille(document, personne, `
        ${tableau([
          ["Dossier", document.numeroFictif || "0000"],
          ["État", "Demande reçue"],
          ["Offre de logement", "Aucune"],
        ])}
        <p>${echapper(document.detail || "La demande de logement est reçue. Aucune offre n’est confirmée.")}</p>
        <p>Cette lettre ne donne pas d’adresse de logement.</p>
      `);
    case "suivi":
      return feuille(document, personne, `
        <p>Nous attestons que la personne nommée ci-dessus est accompagnée par notre organisme pour ses démarches administratives.</p>
        ${tableau([
          ["Suivi depuis", document.depuis || "septembre 2026"],
          ["Nature du suivi", "Administratif (logement, papiers)"],
          ["Personne-ressource", document.contact || "Samira Nguyen, intervenante"],
          ["Référence", document.numeroFictif || "ATT-0000"],
        ])}
        <p>Cette attestation ne constitue pas un dossier clinique et ne donne aucun renseignement de santé.</p>
      `);
    case "services-quebec":
      return feuille(document, personne, `
        <p>Objet : votre demande d’aide financière de dernier recours.</p>
        <p>Pour poursuivre l’étude de votre demande, veuillez nous transmettre les pièces suivantes d’ici 15 jours :</p>
        <ul class="feuille-liste">
          <li>une preuve d’identité (certificat de naissance ou carte d’assurance maladie) ;</li>
          <li>une preuve d’adresse ou une attestation de résidence ;</li>
          <li>vos relevés bancaires des trois derniers mois, s’il y a lieu.</li>
        </ul>
        ${tableau([
          ["Numéro de dossier", document.numeroFictif || "0000 0000"],
          ["Agente", "Agente fictive, centre local d’emploi"],
          ["Montant", "Aucun montant dans cette lettre"],
        ])}
        <p>Vous pouvez déposer ces pièces au centre local d’emploi ou demander l’aide de votre intervenante.</p>
      `);
    case "constat":
      return feuille(document, personne, `
        ${tableau([
          ["Numéro du constat", document.numeroFictif || "000 000 000"],
          ["Infraction", "Règlement municipal fictif, article 0"],
          ["Date de l’infraction", "2026-11-02"],
          ["Amende et frais (fictifs)", "00 $"],
          ["Délai pour répondre", "30 jours"],
        ])}
        <p>Vous pouvez plaider coupable et payer, plaider non coupable, ou demander une entente. Une démarche d’accompagnement (PAJIC) peut aussi régler ce constat.</p>
        <p>Document privé par défaut : il n’est montré à personne sans ton accord.</p>
      `);
    case "pajic":
      return feuille(document, personne, `
        <p>Votre demande de participation au Programme d’accompagnement justice et intervention communautaire (PAJIC) est reçue.</p>
        ${tableau([
          ["Dossier", document.numeroFictif || "PAJIC-0000"],
          ["Constats visés", "1 constat municipal"],
          ["Démarches convenues", "Suivi avec l’intervenante, 3 rencontres"],
          ["Prochaine étape", "Rencontre avec la procureure"],
        ])}
        <p>Les démarches accomplies peuvent remplacer le paiement des amendes visées.</p>
      `);
    case "nas":
      return feuille(document, personne, `
        <p>Le présent document confirme votre numéro d’assurance sociale. Les cartes plastiques ne sont plus émises.</p>
        ${tableau([
          ["Numéro d’assurance sociale", "*** *** 000"],
          ["Date d’émission", formaterMoment(document.date)],
          ["Statut", "Actif"],
        ])}
        <p>Ne transmettez votre numéro qu’aux organismes qui en ont besoin (employeur, impôts, aide financière). Unira n’affiche jamais le numéro complet.</p>
      `);
    case "carnet":
      return feuille(document, personne, `
        <p>Présentez ce carnet à la pharmacie ou chez le dentiste pour les services couverts. Il est valide pour le mois indiqué.</p>
        ${tableau([
          ["Mois de validité", "décembre 2026"],
          ["Numéro d’assurance maladie", "XXXX 0000 0000"],
          ["Couverture", "Médicaments et services couverts (fictif)"],
          ["Somme encaissée par Unira", "Aucune"],
        ])}
      `);
    case "repondant":
      return feuille(document, personne, `
        <p>Je déclare connaître la personne nommée ci-dessus depuis au moins un an et confirme son identité.</p>
        ${tableau([
          ["Répondante", "Samira Nguyen (fictif)"],
          ["Lien", "Intervenante, Maison des Berges"],
          ["Connue depuis", "2025"],
          ["Usage", "Demande de certificat de naissance sans pièce avec photo"],
        ])}
        <p>Une copie numérique n’est pas acceptée comme pièce d’identité avec photo.</p>
      `);
    default: {
      if (document.origine === "televerse" || document.origine === "telephone") return ficheNeutre(document);
      const image = typeof document.image === "string" && document.image.startsWith("data:image/")
        ? `<img class="specimen-image" alt="Aperçu du fichier déposé" src="${document.image.replace(/"/g, "")}">`
        : "";
      const fichier = document.fichier ? `<p class="meta">Fichier : ${echapper(document.fichier)}</p>` : "";
      return feuille(document, personne, `${image}${fichier}<p>${echapper(document.texte || "Fichier déposé dans ce navigateur. Rien n’a été envoyé.")}</p>`);
    }
  }
}
