/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Pages de compte : vérification en deux étapes à la connexion, configuration obligatoire,
   Gérer votre compte (Renseignements personnels, Sécurité), activité du compte. */

import { SANS_GESTIONNAIRE } from "../../js/gestionnaires.js";
import { EVENEMENTS_COMPTE } from "./journal-compte.js";
import { coquille, echapper, htmlActionsCodes, htmlBlocDoubleFacteur, htmlEnteteCarte } from "./pages.js";
import { libelleRole } from "./roles.js";
import { LIBELLES_ETAT_COURRIEL, courrielConfirme, etatCourriel } from "./confirmation-courriel.js";

const STYLE_COMPTE = `
    .carte-compte { width: min(30rem, 100%); }
    .haut-compte { display: flex; align-items: center; gap: 0.25rem; margin: 0 0 0.75rem; }
    .haut-compte a { display: inline-flex; align-items: center; min-height: 2.75rem; gap: 0.25rem; font-weight: 600; text-decoration: none; }
    .haut-compte svg { width: 1.25rem; height: 1.25rem; }
    .carte-compte h1 { margin-bottom: 0.25rem; }
    .carte-compte h2 { margin: 1.5rem 0 0.5rem; font-size: 0.875rem; font-weight: 600; color: var(--muted-foreground); letter-spacing: 0.02em; }
    .rangees { margin: 0; padding: 0; list-style: none; border: 1px solid var(--border); border-radius: var(--rayon-controle); overflow: hidden; }
    .rangees li + li { border-top: 1px solid var(--border); }
    .rangee { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0.25rem 0.75rem; min-height: 3.5rem; padding: 0.625rem 0.875rem; color: var(--foreground); text-decoration: none; background: var(--card); }
    .rangee strong { font-weight: 600; }
    .rangee .valeur { grid-column: 1; color: var(--muted-foreground); font-size: 0.9375rem; overflow-wrap: anywhere; }
    .rangee svg { grid-column: 2; grid-row: 1 / span 2; width: 1.25rem; height: 1.25rem; color: var(--muted-foreground); }
    a.rangee:active { background: var(--muted); }
    @media (hover: hover) and (pointer: fine) { a.rangee:hover { background: var(--muted); } }
    .rangee:focus-visible { outline: 3px solid var(--ring); outline-offset: -3px; }
    .pastille { display: inline-block; padding: 0.0625rem 0.5rem; border-radius: 999px; font-size: 0.8125rem; font-weight: 600; background: var(--muted); color: var(--foreground); border: 1px solid var(--border); }
    .pastille.ok { background: var(--succes-fond); color: var(--succes-texte); border-color: transparent; }
    .valeur-courriel { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; }
    .actions-courriel { display: grid; gap: 0.5rem; margin: 0.75rem 0 0; }
    .actions-courriel form { margin: 0; }
    .actions-courriel button { margin-top: 0; }
    .lien-texte { width: auto; min-height: 2.75rem; margin: 0 0 0.5rem; padding: 0.25rem 0; background: none; color: var(--md-sys-color-primary); text-decoration: underline; border: 0; border-radius: 0; }
    .lien-texte:active, button.lien-texte:hover { background: none; color: var(--prune-fonce); }
    .journal-compte { margin: 0; padding: 0; list-style: none; border: 1px solid var(--border); border-radius: var(--rayon-controle); overflow: hidden; }
    .journal-compte li { padding: 0.625rem 0.875rem; background: var(--card); }
    .journal-compte li + li { border-top: 1px solid var(--border); }
    .journal-compte time { display: block; color: var(--muted-foreground); font-size: 0.875rem; }
    .vide { color: var(--muted-foreground); }
    .code-form { margin-top: 0.25rem; }
    .appareils { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.75rem; }
    .appareil { padding: 0.75rem 0.875rem; background: var(--card); border: 1px solid var(--border); border-radius: var(--rayon-controle); }
    .appareil.nouveau { border-color: var(--md-sys-color-primary); box-shadow: 0 0 0 1px var(--md-sys-color-primary); }
    .appareil h2 { margin: 0 0 0.25rem; font-size: 1rem; font-weight: 600; color: var(--foreground); letter-spacing: 0; }
    .appareil dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.125rem 0.75rem; margin: 0.5rem 0; font-size: 0.9375rem; }
    .appareil dt { color: var(--muted-foreground); }
    .appareil dd { margin: 0; overflow-wrap: anywhere; }
    .appareil form { margin: 0.5rem 0 0; }
    .lien-bouton.secondaire { background: transparent; color: var(--marque-couleur, var(--prune)); border: 1px solid var(--marque-couleur, var(--prune)); }
    .lien-bouton.secondaire:active { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    .pastille.revoque { background: var(--erreur-fond); color: var(--destructive); border-color: transparent; }
`;

const CHEVRON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const RETOUR = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ERREURS = {
  identifiants: "Mot de passe actuel incorrect.",
  code: "Code incorrect.",
  rejeu: "Ce code a déjà servi. Attendez le prochain code.",
  courriel: "Entrez un courriel valide.",
  renvoi: "Trop de renvois. Réessayez plus tard.",
  limite: "Trop de tentatives. Réessayez dans quelques minutes.",
  identifiant: "Courriel ou identifiant invalide.",
  pris: "Ce courriel ou cet identifiant est déjà utilisé.",
  faible: "Le mot de passe doit compter au moins 10 caractères.",
  champs: "Vérifiez les champs.",
  origine: "La demande n’a pas pu être envoyée depuis cette page. Rechargez-la, puis réessayez.",
  "2fa": "Le code est incorrect ou la configuration a expiré. Reprenez-la.",
  obligatoire: "La double authentification est obligatoire pour ce type de compte.",
  indisponible: "Service momentanément indisponible. Réessayez dans un instant.",
};

const SUCCES = {
  mot_de_passe: "Mot de passe modifié.",
  courriel: "Courriel modifié.",
  lien: "Lien de confirmation envoyé.",
  attente: "Lien envoyé à la nouvelle adresse.",
  annule: "Demande annulée.",
  active: "Double authentification activée.",
  desactivee: "Double authentification désactivée.",
  codes: "Nouveaux codes de secours créés.",
};

function alerte(erreur, succes) {
  if (erreur) return `<p class="erreur" role="alert">${echapper(ERREURS[erreur] || ERREURS.champs)}</p>`;
  if (succes) return `<p class="succes" role="status">${echapper(SUCCES[succes] || "")}</p>`;
  return "";
}

function pageCompte({ titre, corps, retour = "/compte", libelleRetour = "Gérer votre compte", scripts = "" }) {
  const haut = `<nav class="haut-compte" aria-label="Retour"><a href="${echapper(retour)}">${RETOUR}<span>${echapper(libelleRetour)}</span></a></nav>`;
  return coquille({
    titre: `${titre} — Unira`,
    corps: `<main class="carte carte-compte">${htmlEnteteCarte()}${haut}${corps}</main>`,
    feuilles: `<style>${STYLE_COMPTE}</style>`,
    scripts: `<script type="module" src="/js/compte.js"></script>${scripts}`,
  });
}

/** Champ du code de vérification. autocomplete="one-time-code" passe avant SANS_GESTIONNAIRE (le premier attribut l’emporte). */
function champCode({ nom = "code" } = {}) {
  return `<label class="champ"><span data-libelle-code>Code de vérification</span>
      <input name="${nom}" data-champ-code type="text" inputmode="numeric" maxlength="7" autocomplete="one-time-code" spellcheck="false" autocapitalize="none" required ${SANS_GESTIONNAIRE}>
    </label>
    <button type="button" class="lien-texte" data-bascule-secours>Utiliser un code de secours</button>`;
}

function formatDate(ms) {
  try {
    return new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

/* À la connexion : le code vient après le mot de passe ou le NIP. */
export function htmlCodeVerification({ erreur = "" } = {}) {
  const corps = `<h1>Vérification en deux étapes</h1>
    ${alerte(erreur, "")}
    <form method="post" action="/connexion/code" ${SANS_GESTIONNAIRE}>
      <label class="champ"><span data-libelle-code>Code de vérification</span>
        <input name="code" data-champ-code type="text" inputmode="numeric" maxlength="7" autocomplete="one-time-code" spellcheck="false" autocapitalize="none" required autofocus ${SANS_GESTIONNAIRE}>
      </label>
      <button type="button" class="lien-texte" data-bascule-secours>Utiliser un code de secours</button>
      <p data-retour role="status"></p>
      <button type="submit">Vérifier</button>
    </form>
    <p><a href="/connexion">Annuler</a></p>`;
  return coquille({
    titre: "Vérification — Unira",
    corps: `<main class="carte">${htmlEnteteCarte()}${corps}</main>`,
    feuilles: `<style>${STYLE_COMPTE}</style>`,
    scripts: `<script type="module" src="/js/compte.js"></script>`,
  });
}

/* Compte sans double authentification, alors qu’elle est obligatoire : configuration avant d’aller plus loin. */
export function htmlConfigurationObligatoire({ erreur = "", etiquette = "" } = {}) {
  const corps = `<h1>Double authentification</h1>
    ${alerte(erreur, "")}
    <form method="post" action="/connexion/2fa" ${SANS_GESTIONNAIRE}>
      ${htmlBlocDoubleFacteur({ auto: true, etiquette })}
      <p data-retour role="status"></p>
      <button type="submit">Activer</button>
    </form>
    <p><a href="/connexion">Annuler</a></p>`;
  return coquille({
    titre: "Double authentification — Unira",
    corps: `<main class="carte">${htmlEnteteCarte()}${corps}</main>`,
    feuilles: `<style>${STYLE_COMPTE}</style>`,
    scripts: `<script type="module" src="/js/double-facteur-ui.js"></script>`,
  });
}

function pastilleCourriel(etat) {
  return `<span class="pastille${etat === "confirme" ? " ok" : ""}" data-etat-courriel="${etat}">${echapper(LIBELLES_ETAT_COURRIEL[etat])}</span>`;
}

export function htmlGererCompte({ compte, doubleFacteur, admin, confirmation = false }) {
  const type = `${libelleRole(compte.role)}${admin ? " · Administrateur" : ""}`;
  const rangee = (lien, titre, valeur) => `<li><a class="rangee" href="${lien}"><strong>${titre}</strong>${valeur ? `<span class="valeur">${valeur}</span>` : ""}${CHEVRON}</a></li>`;
  const statutDf = doubleFacteur
    ? `<span class="pastille ok">Activée</span>`
    : `<span class="pastille">Désactivée</span>`;
  const corps = `<h1>Gérer votre compte</h1>
    <h2>Renseignements personnels</h2>
    <ul class="rangees">
      <li><div class="rangee"><strong>Nom</strong><span class="valeur">${echapper(compte.nom)}</span></div></li>
      ${rangee("/compte/courriel", "Courriel", confirmation
        ? `<span class="valeur-courriel"><span>${echapper(compte.identifiant)}</span>${pastilleCourriel(etatCourriel(compte))}</span>`
        : echapper(compte.identifiant))}
      <li><div class="rangee"><strong>Type de compte</strong><span class="valeur">${echapper(type)}</span></div></li>
    </ul>
    <h2>Sécurité</h2>
    <ul class="rangees">
      ${rangee("/compte/mot-de-passe", "Mot de passe", "")}
      ${rangee("/compte/double-facteur", "Double authentification", statutDf)}
      ${rangee("/compte/appareils", "Mes appareils", "NIP et appareils enregistrés")}
      ${rangee("/compte/activite", "Activité du compte", "")}
    </ul>
    ${admin ? `<h2>Administration</h2><ul class="rangees">${rangee("/admin", "Administration", "")}</ul>` : ""}`;
  return pageCompte({ titre: "Gérer votre compte", corps, retour: "/", libelleRetour: "Unira" });
}

/* Tous sauf usager (comme dans Le Socle) : état du courriel, nouvelle adresse en attente, Renvoyer le lien,
   Annuler la demande. La nouvelle adresse n’est appliquée qu’au clic sur le lien qu’elle reçoit. */
export function htmlCompteCourriel({ compte, doubleFacteur, confirmation = false, erreur = "", succes = "" }) {
  const attente = confirmation && compte.courriel_attente;
  const etatActuel = courrielConfirme(compte) ? "confirme" : "non_confirme";
  const actionCourriel = (action, libelle, classe) => `<form method="post" action="/compte/courriel" ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="action" value="${action}">
        <button type="submit" class="${classe}">${libelle}</button>
      </form>`;
  const etat = confirmation
    ? `<ul class="rangees">
      <li><div class="rangee"><strong>Adresse actuelle</strong><span class="valeur valeur-courriel"><span>${echapper(compte.identifiant)}</span>${pastilleCourriel(etatActuel)}</span></div></li>
      ${attente ? `<li><div class="rangee"><strong>Nouvelle adresse</strong><span class="valeur valeur-courriel"><span>${echapper(compte.courriel_attente)}</span>${pastilleCourriel("attente")}</span></div></li>` : ""}
    </ul>
    ${attente || etatActuel !== "confirme" ? `<div class="actions-courriel">
      ${actionCourriel("renvoyer", "Renvoyer le lien", "secondaire")}
      ${attente ? actionCourriel("annuler", "Annuler la demande", "texte") : ""}
    </div>` : ""}`
    : "";
  const formulaire = attente ? "" : `${confirmation ? "<h2>Changer de courriel</h2>" : ""}
    <form method="post" action="/compte/courriel" data-derivation data-sel="${echapper(compte.sel)}" ${SANS_GESTIONNAIRE}>
      <label class="champ">${confirmation ? "Nouveau courriel" : "Courriel ou identifiant"}
        <input name="identifiant" type="${confirmation ? "email" : "text"}" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="120" value="${confirmation ? "" : echapper(compte.identifiant)}" required ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Mot de passe actuel
        <input data-mdp-actuel type="password" required ${SANS_GESTIONNAIRE}>
      </label>
      ${doubleFacteur ? champCode() : ""}
      <p data-retour role="status"></p>
      <button type="submit">Enregistrer</button>
    </form>`;
  const corps = `<h1>Courriel</h1>
    ${alerte(erreur, succes)}
    ${etat}
    ${formulaire}`;
  return pageCompte({ titre: "Courriel", corps });
}

export function htmlCompteMotDePasse({ compte, doubleFacteur, erreur = "", succes = "" }) {
  const corps = `<h1>Mot de passe</h1>
    ${alerte(erreur, succes)}
    <form method="post" action="/compte/mot-de-passe" data-derivation data-sel="${echapper(compte.sel)}" ${SANS_GESTIONNAIRE}>
      <label class="champ">Mot de passe actuel
        <input data-mdp-actuel type="password" required ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Nouveau mot de passe
        <input data-mdp-nouveau type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
        <span class="aide">Au moins 10 caractères.</span>
      </label>
      <label class="champ">Confirmer le nouveau mot de passe
        <input data-mdp-confirmation type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
      </label>
      ${doubleFacteur ? champCode() : ""}
      <p data-retour role="status"></p>
      <button type="submit">Enregistrer</button>
    </form>`;
  return pageCompte({ titre: "Mot de passe", corps });
}

export function htmlCompteDoubleFacteur({ compte, active, obligatoire, erreur = "", succes = "", codes = null }) {
  let corps = `<h1>Double authentification</h1>${alerte(erreur, succes)}`;
  if (codes) {
    corps += `<section class="bloc-df" data-df-codes-fixes data-utilisateur="${echapper(compte.identifiant)}"><h2>Codes de secours</h2>
      <ul class="codes-df" data-df-codes>${codes.map((code) => `<li><code>${echapper(code)}</code></li>`).join("")}</ul>
      ${htmlActionsCodes()}</section>`;
  }
  if (!active) {
    corps += `<form method="post" action="/compte/double-facteur" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="action" value="activer">
      ${htmlBlocDoubleFacteur({ auto: true, etiquette: compte.identifiant })}
      <p data-retour role="status"></p>
      <button type="submit">Activer</button>
    </form>`;
  } else {
    corps += `<p><span class="pastille ok">Activée</span></p>
    <form class="code-form" method="post" action="/compte/double-facteur" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="action" value="renouveler">
      ${champCode()}
      <p data-retour role="status"></p>
      <button type="submit" class="secondaire">Nouveaux codes de secours</button>
    </form>`;
    if (!obligatoire) {
      corps += `<h2>Désactiver</h2>
      <form class="code-form" method="post" action="/compte/double-facteur" ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="action" value="desactiver">
        ${champCode()}
        <p data-retour role="status"></p>
        <button type="submit" class="danger">Désactiver</button>
      </form>`;
    }
  }
  return pageCompte({
    titre: "Double authentification",
    corps,
    scripts: `<script type="module" src="/js/double-facteur-ui.js"></script>`,
  });
}

export function htmlCompteActivite({ entrees }) {
  const liste = entrees.length
    ? `<ul class="journal-compte">${entrees.map((e) => `<li><span>${echapper(EVENEMENTS_COMPTE[e.evenement] || e.evenement)}${e.detail ? ` · ${echapper(e.detail)}` : ""}</span><time datetime="${new Date(e.cree_le).toISOString()}">${echapper(formatDate(e.cree_le))}</time></li>`).join("")}</ul>`
    : `<p class="vide">Aucune activité.</p>`;
  return pageCompte({ titre: "Activité du compte", corps: `<h1>Activité du compte</h1>${liste}` });
}

const ETATS_APPAREIL = { actif: ["Actif", "ok"], revoque: ["Révoqué", "revoque"], expire: ["Expiré", ""] };

/* « Mes appareils » : les appareils où le NIP est activé, avec révocation confirmée. Le NIP lui-même n’apparaît jamais. */
export function htmlCompteAppareils({ appareils, nouveau = "", confirmer = "", succes = "", erreur = "", maintenant = Date.now() }) {
  const etat = (a) => (a.revoque_le ? "revoque" : a.expire_le <= maintenant ? "expire" : "actif");
  const cible = confirmer ? appareils.find((a) => a.id === confirmer && etat(a) === "actif") : null;
  const avis = succes === "revoque"
    ? `<p class="succes" role="status">Appareil révoqué. Il ne pourra plus ouvrir Unira avec un NIP.</p>`
    : erreur ? `<p class="erreur" role="alert">${echapper(erreur)}</p>` : "";
  const alerte = nouveau && appareils.some((a) => a.id === nouveau && etat(a) === "actif")
    ? `<p class="mention" role="status">Un appareil a été enregistré récemment. Si ce n’était pas vous, révoquez-le ci-dessous.</p>`
    : "";
  const confirmation = cible
    ? `<section class="appareil nouveau" aria-labelledby="confirmer-titre">
        <h2 id="confirmer-titre">Révoquer cet appareil ?</h2>
        <p>${echapper(cible.nom)} ne pourra plus ouvrir Unira avec un NIP. Il faudra de nouveau votre mot de passe et votre code.</p>
        <form method="post" action="/compte/appareils" ${SANS_GESTIONNAIRE}>
          <input type="hidden" name="action" value="revoquer"><input type="hidden" name="id" value="${echapper(cible.id)}">
          <button type="submit" class="danger">Révoquer l’appareil</button>
        </form>
        <p><a class="lien-texte" href="/compte/appareils">Annuler</a></p>
      </section>`
    : "";
  const cartes = appareils.map((a) => {
    const [libelle, classe] = ETATS_APPAREIL[etat(a)];
    return `<li class="appareil${a.id === nouveau ? " nouveau" : ""}">
      <h2>${echapper(a.nom)} <span class="pastille ${classe}">${libelle}</span></h2>
      <dl>
        <dt>Enregistré</dt><dd>${echapper(formatDate(a.cree_le))}</dd>
        <dt>Dernière ouverture</dt><dd>${a.derniere_utilisation ? echapper(formatDate(a.derniere_utilisation)) : "Jamais"}</dd>
        ${a.ville ? `<dt>Lieu approximatif</dt><dd>${echapper(a.ville)}</dd>` : ""}
        <dt>NIP</dt><dd>${etat(a) === "actif" ? "Activé" : "Désactivé"}</dd>
        ${a.revoque_le ? `<dt>Révoqué</dt><dd>${echapper(formatDate(a.revoque_le))}</dd>` : ""}
      </dl>
      ${etat(a) === "actif" ? `<a class="lien-bouton secondaire" href="/compte/appareils?revoquer=${encodeURIComponent(a.id)}">Révoquer</a>` : ""}
    </li>`;
  }).join("");
  const corps = `<h1>Mes appareils</h1>
    <p>Un appareil enregistré ouvre Unira avec votre NIP. Révoquez celui que vous ne reconnaissez pas ou que vous n’utilisez plus.</p>
    ${avis}${alerte}${confirmation}
    ${appareils.length ? `<ul class="appareils">${cartes}</ul>` : `<p class="vide">Aucun appareil enregistré. Activez le NIP depuis l’application installée.</p>`}`;
  return pageCompte({ titre: "Mes appareils", corps });
}
