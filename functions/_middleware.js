/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Porte d’entrée Cloudflare Pages : compte de démonstration, lien temporaire,
   demandes de compte et approbation. Aucun secret dans le dépôt. */

import { SITUATIONS_AIDE, avertirCompte, courrielValide, destinatairesAdmin, envoyerCourriel, fournisseurCourriel, messageAideAcces, messageDemande } from "./lib/courriel.js";
import { auditEnCsv, lireAudit } from "./lib/audit.js";
import { balayerComptes } from "./lib/cycle-comptes.js";
import { CHEMIN_CODE_COMPTOIR, CHEMIN_CODE_REINITIALISATION, CHEMIN_CONFIRMATION, CHEMIN_REINITIALISATION, demanderOubli, reinitialiserParCode, reinitialiserParLien, annulerChangement, confirmationRequise, confirmerLien, courrielConfirme, demanderChangement, emettreLien, liensDemoParCompte, renvoyerLien } from "./lib/confirmation-courriel.js";
import { appliquerActionAdmin } from "./lib/admin-actions.js";
import { DUREE_APPAREIL_SECONDES, ESSAIS_NIP_MAX, NOM_COOKIE_APPAREIL, essaisRestants, formeNip, raisonNipRefuse } from "./lib/appareil.js";
import { appareilDuJeton, avertirNouvelAppareil, csvJournalAppareils, lireJournalAppareils, purgerJournalAppareils, JOURNAL_APPAREILS_PAR_PAGE, creerAppareil, listerAppareils, lireValeurCookieAppareil, nipRemplaceCode, noterAppareil, revoquerAppareil, valeurCookieAppareil, verifierNipAppareil, villeApproximative } from "./lib/appareils.js";
import { htmlEspaceAdmin } from "./lib/admin-page.js";
import { creerDefi, verifierSolution } from "./lib/altcha.js";
import { amorcer, confirmerAmorce, ouvrirPreuveAmorce, verifierAmorce, doubleFacteurActive, doubleFacteurExigee, empreinteCodeSecours, enregistrementTotp, genererCodesSecours, verifierSecondFacteur } from "./lib/double-facteur.js";
import { lireJournal, noterJournal, sujetIdentifiable } from "./lib/journal.js";
import { lireCompte, noterCompte } from "./lib/journal-compte.js";
import { autoriserLien, chercherLiens, criteresLiens, lireLiens } from "./lib/liens.js";
import { creerAntiRejeu, creerLimiteur } from "./lib/limite.js";
import { modeStockageAdmin } from "./lib/migration-admin.js";
import { comparerHmac, forceSuffisante, identifiantRecevable, normaliserIdentifiant, scellerEmpreinte, selFactice, selValide, validerDemande, ITERATIONS } from "./lib/mots-de-passe.js";
import { htmlConfirmationCourriel, htmlConnexion, htmlMessage, htmlAideAcces, htmlBilletSupport, htmlNip, htmlOubli, htmlReinitialisation } from "./lib/pages.js";
import { htmlCodeVerification, htmlCompteActivite, htmlCompteAppareils, htmlCompteCourriel, htmlCompteDoubleFacteur, htmlCompteMotDePasse, htmlConfigurationObligatoire, htmlGererCompte } from "./lib/pages-compte.js";
import { demandesOuvertes, reglagesPublics, lireReglages } from "./lib/reglages.js";
import { enrichirDecompte, lireReglagesCycle, saisieReglagesCycle, enregistrerReglagesCycle, decrireReglagesCycle } from "./lib/reglages-cycle.js";
import { espaceDuRole } from "./lib/roles.js";
import { CORPS_OCTETS_MAX, traiterBillet } from "./lib/billets.js";
import { deposerBilletSupport, lireDateCalendrier, lireIdentitePublique, listerBilletsPourIntervenant, listerBilletsSupport } from "./lib/billets-support.js";
import { emettreCodeParIntervenant } from "./lib/code-reinitialisation.js";
import { chercherSignalements, criteresSignalements, lireCapture, lireSignalements } from "./lib/signalements.js";
import { COMPTES_PAR_PAGE, baseReliee, creerStockage, criteresComptes } from "./lib/stockage.js";
import { traiterRessources211 } from "./lib/ressources-211.js";
import { traiterLieux } from "./lib/lieux.js";

const NOM_COOKIE = "unira_session";
const NOM_COOKIE_ADMIN = "unira_admin";
const NOM_COOKIE_ETAPE = "unira_etape";
// Entre le mot de passe (ou le NIP) et le code de la double authentification : 10 minutes.
const DUREE_ETAPE_SECONDES = 10 * 60;
// La session se ferme après un temps SANS ACTIVITÉ. Côté usager, dans un navigateur : 3 minutes,
// car ce peut être un ordinateur public, avec du monde autour (OWASP : 2 à 5 minutes pour des
// données sensibles). Dans l’application installée, déverrouillée par NIP sur son propre
// téléphone : 5 minutes. Côté intervenant (poste de travail) : 15 minutes (PCI DSS, NIST AAL3).
// Chaque activité la renouvelle (/session/activite). Un plafond absolu la ferme quoi qu’il
// arrive : 4 h côté usager, 10 h côté intervenant, jamais au-delà d’un lien d’accès.
export const DUREE_SECONDES = 3 * 60;
export const DUREE_APPLI_SECONDES = 5 * 60;
export const DUREE_INTERVENANT_SECONDES = 15 * 60;
export const PLAFOND_SECONDES = 4 * 60 * 60;
export const PLAFOND_INTERVENANT_SECONDES = 10 * 60 * 60;

// appli : session ouverte dans l’application installée (NIP créé ou NIP saisi sur ce téléphone).
export function dureeSession(espace, appli = false) {
  if (espace === "intervenant") return DUREE_INTERVENANT_SECONDES;
  return appli ? DUREE_APPLI_SECONDES : DUREE_SECONDES;
}

export function plafondSession(espace) {
  return espace === "intervenant" ? PLAFOND_INTERVENANT_SECONDES : PLAFOND_SECONDES;
}
// Administration : 15 minutes sans activité (comme l’espace intervenant), 8 heures au plus.
const DUREE_ADMIN = 8 * 60 * 60;
const INACTIVITE_ADMIN = 15 * 60;
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");
// Politique des pages de l’application (après la connexion). Elle est un peu plus large que celle
// des pages de connexion : images tirées de fichiers choisis (blob:), polices et images intégrées
// par la capture d’écran (data:). Aucun hôte tiers. Les scripts en ligne sont admis un par un,
// par empreinte, calculée sur la page réellement servie (voir politiqueApplication).
// base-uri 'self' (et non 'none') : la capture d’écran résout des adresses relatives dans un
// document détaché, ce qui exige une base du même domaine.
const CSP_APPLICATION_BASE = [
  "default-src 'none'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
];
// Capteurs et API inutiles à Unira, refusés. Le micro (essai audio), le choix de sortie et la caméra restent permis à Unira seul.
const PERMISSIONS = "accelerometer=(), browsing-topics=(), camera=(self), display-capture=(), geolocation=(), gyroscope=(), interest-cohort=(), magnetometer=(), microphone=(self), payment=(), speaker-selection=(self), usb=()";
// Un an, sans includeSubDomains ni preload : le domaine parent héberge d’autres projets.
const HSTS = "max-age=31536000";
const CONTEXTE_HMAC = "unira-demo-session-v1";
const CONTEXTE_LIEN = "lien-acces-v1";
const DUREE_LIEN_DEFAUT_HEURES = 12;
const DUREE_LIEN_MAX_MS = 366 * 24 * 60 * 60 * 1000;

export async function onRequest(contexte) {
  const { request, env, next } = contexte;
  if (!identifiantsPresents(env)) return pageNonConfiguree();

  const url = new URL(request.url);
  const chemin = url.pathname.replace(/\/+$/, "") || "/";
  planifierCycle(contexte, url.origin);
  const pageCompte = async (extra) => pageConnexion({ ...(await contextePage(request, env)), ...extra });

  if (chemin === "/deconnexion" && (request.method === "POST" || request.method === "GET")) {
    // ?tout=1 (Quitter rapidement) efface aussi le NIP de ce téléphone.
    return reponseDeconnexion(url.searchParams.get("tout") === "1");
  }

  // Application installée : /app est son point de départ (start_url du manifeste).
  if (chemin === "/app") return traiterApp(url, request, env);
  if (chemin === "/appareil/deverrouiller") {
    if (request.method !== "POST") return redirection("/app/", null, 303);
    return traiterDeverrouiller(request, env);
  }
  if (chemin === "/appareil/oublier") {
    if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
    if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
    const effacer = enteteCookieAppareil("", 0);
    if ((request.headers.get("Accept") || "").includes("text/html")) return redirection("/connexion?app=1&nip=oublie", effacer, 303);
    const reponse = reponseJson({ ok: true });
    reponse.headers.set("Set-Cookie", effacer);
    return reponse;
  }

  if (chemin === "/captcha") {
    if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseJson(await creerDefi(env));
  }

  if (chemin === "/connexion/sel") {
    if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseSel(url, env);
  }

  if (chemin === "/connexion/demande") {
    if (request.method !== "POST") return pageCompte({ statut: 405 });
    return traiterDemande(contexte);
  }

  if (chemin === "/connexion/2fa/amorce") return traiterAmorce(request, env);
  if (chemin === "/connexion/2fa/verifier") return traiterVerificationAmorce(request, env);
  if (chemin === "/connexion/renvoyer-lien") return traiterRenvoiAttente(contexte);
  if (chemin === CHEMIN_CONFIRMATION) return traiterConfirmationCourriel(request, env);
  if (chemin === CHEMIN_REINITIALISATION) return traiterReinitialisation(contexte);
  if (chemin === "/connexion/oubli") return traiterOubli(contexte);
  if (chemin === "/connexion/oubli/courriel") return traiterOubliCourriel(contexte);
  if (chemin === CHEMIN_CODE_COMPTOIR) {
    if (request.method === "GET" || request.method === "HEAD") {
      return redirection(`${CHEMIN_CODE_REINITIALISATION}${url.search}`, null, 302);
    }
    return traiterCodeComptoir(contexte);
  }
  if (chemin === CHEMIN_CODE_REINITIALISATION) return traiterCodeComptoir(contexte);
  if (chemin === "/connexion/aide") return traiterAideAcces(contexte);
  if (chemin === "/connexion/support") return traiterBilletSupport(contexte);
  if (chemin === "/connexion/code") return traiterCodeConnexion(request, env);
  if (chemin === "/connexion/2fa") return traiterConfigurationObligatoire(request, env);

  if (chemin === "/connexion" && request.method === "GET") return traiterArrivee(url, request, env);
  if (chemin === "/connexion" && request.method === "POST") return traiterConnexion(request, env);
  if (chemin === "/approbation") {
    return redirection(`/admin${url.search}`, null, 302);
  }
  if (chemin === "/admin") return traiterAdmin(contexte);
  if (chemin === "/admin/cycle") return traiterCycleAdmin(contexte);
  if (chemin === "/admin/capture") return traiterCaptureAdmin(contexte);
  if (chemin === "/demo/reglages") return reponseReglagesDemo(request, env);
  if (chemin === "/api/signalements" || chemin === "/api/suggestions") return traiterSignalement(request, env, chemin);

  if (estActifPublic(chemin) || estPageSortie(chemin)) {
    const reponse = await proteger(await next());
    // Icônes : rien de personnel. Un cache d’un jour laisse le navigateur garder le favicon (favoris).
    if (reponse.ok && estIcone(chemin)) reponse.headers.set("Cache-Control", "public, max-age=86400");
    return reponse;
  }

  const lecture = await sessionActive(request, env);
  if (lecture.indisponible) {
    return reponseHtml(htmlMessage({
      titre: "Comptes indisponibles",
      message: "Les comptes ne peuvent pas être vérifiés pour le moment. Réessayez dans un instant.",
    }), 503);
  }
  if (lecture.revoque) {
    const cookie = enteteCookie("", 0);
    if (estNavigation(request, chemin)) return redirection("/connexion", cookie, 302);
    return pageCompte({ statut: 401, cookie });
  }
  if (chemin === "/compte" || chemin.startsWith("/compte/")) return traiterCompte(request, env, chemin, lecture, contexte);
  // /session/prolonger reste accepté : un onglet ouvert avant la mise à jour s’en sert encore.
  if (chemin === "/session" || chemin === "/session/activite" || chemin === "/session/prolonger") {
    if (!lecture.session) return reponseJson({ erreur: "Session expirée." }, 401);
    return traiterSession(request, env, chemin, lecture.session);
  }
  if (chemin === "/appareil" || chemin === "/appareil/nip") {
    if (!lecture.session) return reponseJson({ erreur: "Session expirée." }, 401);
    return traiterAppareil(request, env, chemin, lecture.session);
  }
  // Au-delà du seuil d’envois du jour, chaque courriel passe par l’antirobot (une solution = un envoi).
  if (chemin === "/courriel/verification") {
    if (!lecture.session) return reponseJson({ erreur: "Session expirée." }, 401);
    return traiterVerificationEnvoi(request, env);
  }
  if (chemin === "/api/code-reinitialisation" || chemin === "/api/billets-support") {
    if (!lecture.session) return reponseJson({ erreur: "Connexion requise." }, 401);
    if (chemin === "/api/code-reinitialisation") return traiterCodeReinitIntervenant(request, env, lecture);
    return traiterListeBilletsIntervenant(request, env, lecture);
  }
  if (chemin === "/api/ressources-211") {
    if (!lecture.session) return reponseJson({ erreur: "Connexion requise." }, 401);
    return proteger(await traiterRessources211(request, env));
  }
  // Lieux et carte : le navigateur ne parle qu’à Unira (voir functions/lib/lieux.js).
  if (chemin === "/api/lieux" || chemin.startsWith("/api/carte/")) {
    if (!lecture.session) return reponseJson({ erreur: "Connexion requise." }, 401);
    const reponse = await proteger(await traiterLieux(request, chemin, { limiteur: creerLimiteur(env) }));
    // Les tuiles ne disent rien de l’usager : le navigateur peut les garder un jour.
    if (chemin.startsWith("/api/carte/") && reponse.status === 200) reponse.headers.set("Cache-Control", "private, max-age=86400");
    return reponse;
  }
  if (lecture.session) return proteger(await next());

  if (estNavigation(request, chemin)) return redirection("/connexion", null, 302);
  return pageCompte({ statut: 401 });
}

function identifiantsPresents(env) {
  return Boolean(String(env?.DEMO_USER ?? "").trim() && String(env?.DEMO_PASS ?? "").trim());
}

function estPageSortie(chemin) {
  return chemin === "/sortie" || chemin === "/sortie/index.html"
    // Les licences sont publiques : l’AGPL veut qu’on puisse les lire sans compte.
    || chemin === "/licences" || chemin === "/licences/" || chemin === "/licences/index.html"
    // Politique de confidentialité (art. 8.2 de la Loi P-39.1) et conditions : lisibles avant de demander un compte.
    || chemin === "/confidentialite" || chemin === "/confidentialite/" || chemin === "/confidentialite/index.html"
    || chemin === "/conditions" || chemin === "/conditions/" || chemin === "/conditions/index.html";
}

function estIcone(chemin) {
  return chemin === "/favicon.ico" || chemin === "/favicon.svg" || /^\/icones\/[a-z0-9.-]+\.png$/i.test(chemin);
}

function estActifPublic(chemin) {
  if (chemin.includes("..") || chemin.includes("%") || chemin.includes("\\")) return false;
  if (chemin === "/js/connexion-compte.js" || chemin === "/js/confirmer-courriel.js" || chemin === "/js/theme-connexion.js" || chemin === "/js/admin.js" || chemin === "/js/champs-publics.js" || chemin === "/js/select-materiel.js" || chemin === "/js/joindre.js" || chemin === "/favicon.svg" || chemin === "/favicon.ico") return true;
  // Double authentification et réglages du compte : scripts de la page de connexion et de /compte.
  if (chemin === "/js/derivation.js" || chemin === "/js/identite-demande.js" || chemin === "/js/double-facteur-ui.js" || chemin === "/js/codes-secours.js" || chemin === "/js/compte.js" || chemin === "/vendor/qrcode/qrcode.js") return true;
  // Application installée : le navigateur lit le manifeste et les icônes sans cookie ;
  // le service worker et la page du NIP doivent se charger avant toute session.
  if (chemin === "/manifest.webmanifest" || chemin === "/sw.js" || chemin === "/js/nip.js") return true;
  if (/^\/icones\/[a-z0-9.-]+\.png$/i.test(chemin)) return true;
  if (/^\/vendor\/altcha\/[a-z0-9.-]+$/i.test(chemin)) return true;
  if (/^\/vendor\/material-web\/[a-z0-9.-]+$/i.test(chemin)) return true;
  if (/^\/fonts\/[a-z0-9.-]+$/i.test(chemin)) return true;
  return false;
}

function estNavigation(request, chemin) {
  const destination = request.headers.get("Sec-Fetch-Dest");
  const mode = request.headers.get("Sec-Fetch-Mode");
  const accept = request.headers.get("Accept") || "";
  if (destination === "document" || mode === "navigate" || accept.includes("text/html")) return true;
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (chemin === "/" || chemin === "/index.html") return true;
  return !/\.[a-z0-9]+$/i.test(chemin);
}

function optionsPage(request, env) {
  return {
    origine: new URL(request.url).origin,
  };
}

async function contextePage(request, env) {
  let inscriptionsOuvertes = true;
  try {
    inscriptionsOuvertes = await demandesOuvertes(env);
  } catch {
    inscriptionsOuvertes = true;
  }
  return { ...optionsPage(request, env), inscriptionsOuvertes };
}

function origineFiable(request) {
  let attendue;
  try {
    attendue = new URL(request.url).origin;
  } catch {
    return false;
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== "null") return origin === attendue;
  // Avec Referrer-Policy: no-referrer, un formulaire envoie « Origin: null ». Sec-Fetch-Site
  // est posé par le navigateur lui-même : une page étrangère ne peut pas l’imiter.
  const site = request.headers.get("Sec-Fetch-Site");
  if (site) return site === "same-origin";
  if (origin === "null") return false;
  const referer = request.headers.get("Referer");
  if (!referer) return false;
  try {
    return new URL(referer).origin === attendue;
  } catch {
    return false;
  }
}

/* Connexion : seul un envoi que le navigateur dit venir d’un AUTRE site est refusé (CSRF de connexion :
   un site tiers ne doit pas ouvrir, chez quelqu’un, la session d’un autre compte). Un client sans en-tête
   Origin ni Sec-Fetch-Site n’est pas un navigateur qui obéit à une page étrangère : l’antirobot s’applique. */
export function origineContestee(request) {
  let attendue;
  try {
    attendue = new URL(request.url).origin;
  } catch {
    return true;
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== "null") return origin !== attendue;
  const site = request.headers.get("Sec-Fetch-Site");
  if (site) return site !== "same-origin" && site !== "none";
  return false;
}

function adminActif(env) {
  const admin = String(env?.ADMIN_PASS ?? "").trim();
  const demo = String(env?.DEMO_PASS ?? "").trim();
  return Boolean(admin) && admin !== demo;
}

async function traiterArrivee(url, request, env) {
  if (url.searchParams.has("jeton")) {
    const maintenant = Date.now();
    const acces = await verifierJetonAcces(url.searchParams.get("jeton"), env, maintenant);
    const session = acces ? expirationSession(acces.expiration, maintenant, acces.espace) : null;
    if (!acces || session.maxAge < 1) return redirection("/connexion?lien=expire", null, 302);
    const cookie = await emettreCookie(env, acces.espace, session);
    const lieu = acces.espace === "intervenant" ? "/#/intervenant/tableau" : "/#/membre/accueil";
    return redirection(lieu, cookie, 302);
  }
  return pageConnexion({
    statut: 200,
    ...(url.searchParams.get("acces") === "admin" ? { espace: "admin" } : {}),
    lienInvalide: url.searchParams.get("lien") === "expire",
    sessionExpiree: url.searchParams.get("session") === "expiree",
    demandeEnregistree: url.searchParams.get("demande") === "enregistree",
    appli: url.searchParams.get("app") === "1",
    avisNip: ["bloque", "oublie", "efface"].includes(url.searchParams.get("nip")) ? url.searchParams.get("nip") : "",
    nipDisponible: Boolean(await lireAppareil(request, env)),
    ...(await contextePage(request, env)),
  });
}

/* ---------- Application installée et NIP ---------- */

const ACCUEIL_ESPACE = { membre: "/#/membre/accueil", intervenant: "/#/intervenant/tableau" };

async function traiterApp(url, request, env) {
  const lecture = await sessionActive(request, env);
  if (lecture.session) return redirection(ACCUEIL_ESPACE[lecture.session.espace], null, 302);
  const appareil = await lireAppareil(request, env);
  if (!appareil) return redirection("/connexion?app=1", null, 302);
  const raison = url.searchParams.get("raison");
  return reponseHtml(htmlNip({
    espace: appareil.espace,
    restants: essaisRestants(appareil),
    avis: raison === "expiree" ? "expiree" : raison === "verrou" ? "verrou" : "",
  }));
}

async function traiterDeverrouiller(request, env) {
  if (!origineFiable(request)) return reponseHtml(htmlMessage({ titre: "Demande refusée", message: "Rechargez l’application, puis réessayez.", lien: "/app/", libelleLien: "Recharger" }), 403);
  const appareil = await lireAppareil(request, env);
  if (!appareil) return redirection("/connexion?app=1&nip=efface", enteteCookieAppareil("", 0), 303);
  const limiteur = creerLimiteur(env);
  // Le compteur du cookie se remet à zéro en rejouant un ancien cookie : le compte des refus se fait aussi
  // côté serveur, par appareil (identifiant signé dans le cookie) et par adresse.
  if ((await limiteur.sature("nip", request)) || (await limiteur.saturePour("nip-appareil", request, appareil.id))) {
    return reponseHtml(htmlNip({ espace: appareil.espace, restants: essaisRestants(appareil), erreur: "limite" }), 429);
  }
  let nip = "";
  try {
    nip = String((await request.formData()).get("nip") ?? "");
  } catch {
    nip = "";
  }
  let bon = false;
  let verdictServeur = null;
  if (appareil.v2) {
    // NIP vérifié avec le secret propre à l’appareil ; essais comptés et révocation côté serveur.
    verdictServeur = await verifierNipAppareil(env, { cleServeur: await cleSession(env), appareil: appareil.enregistre, jeton: appareil.jeton, nip });
    bon = verdictServeur.ok;
  } else {
    const attendu = await verificateurNip(env, appareil.id, nip);
    bon = formeNip(nip) && identique(depuisBase64Url(appareil.v), depuisBase64Url(attendu));
  }
  if (bon) {
    if (appareil.compte) {
      let compte = null;
      try {
        compte = await creerStockage(env).parId(appareil.compte);
      } catch {
        return reponseHtml(htmlMessage({ titre: "Comptes indisponibles", message: "Les comptes ne peuvent pas être vérifiés pour le moment. Réessayez dans un instant.", lien: "/app/", libelleLien: "Réessayer" }), 503);
      }
      if (!compte || compte.statut !== "approuve" || espaceDuRole(compte.role) !== appareil.espace) {
        return redirection("/connexion?app=1&nip=efface", enteteCookieAppareil("", 0), 303);
      }
      if (appareil.v2 && (compte.version_session || 0) !== (appareil.enregistre.version_session || 0)) {
        // Mot de passe, courriel ou accès réinitialisés depuis l’enregistrement : l’appareil ne vaut plus.
        await revoquerAppareil(env, appareil.id, "système", { motif: "accès du compte modifié" });
        return redirection("/connexion?app=1&nip=efface", enteteCookieAppareil("", 0), 303);
      }
    }
    let compteNip = null;
    if (appareil.compte) {
      compteNip = await creerStockage(env).parId(appareil.compte);
      // Appareil enregistré + NIP = deux facteurs : un intervenant n’a pas à redonner le code. Un administrateur,
      // lui, le redonne toujours.
      const sansCode = appareil.v2 && doubleFacteurActive(compteNip) && nipRemplaceCode(compteNip, appareil.enregistre);
      const etape = sansCode ? null : await etapeSuivante(env, compteNip, { appli: true });
      if (etape) {
        if (appareil.v2 && doubleFacteurActive(compteNip)) await noterAppareil(env, "double_facteur_demande", { appareil: appareil.enregistre, acteur: compteNip.id, detail: compteNip.admin ? "administrateur" : "code requis" });
        return etape;
      }
      if (appareil.v2) await noterAppareil(env, "connexion_nip", { appareil: appareil.enregistre, acteur: compteNip.id, detail: sansCode ? "appareil + NIP, sans code" : "NIP" });
    }
    await noterJournal(env, {
      categorie: "connexion",
      evenement: "connexion_reussie",
      sujet: appareil.compte ? "Compte (application)" : "Compte de démonstration",
      detail: `${appareil.espace === "intervenant" ? "Accès intervenant" : "Accès usager"}, NIP de l’application`,
    });
    if (compteNip) await noterCompte(env, compteNip.id, "connexion", "NIP de l’application");
    const headers = entetes({ Location: ACCUEIL_ESPACE[appareil.espace] });
    headers.append("Set-Cookie", await emettreCookie(env, appareil.espace, null, appareil.compte || null, true, compteNip?.version_session || 0));
    if (appareil.essais && !appareil.v2) headers.append("Set-Cookie", await emettreAppareil(env, { ...appareil, essais: 0 }));
    return new Response(null, { status: 303, headers });
  }
  await limiteur.noter("nip", request);
  await limiteur.noterPour("nip-appareil", request, appareil.id);
  if (appareil.v2) {
    await noterJournal(env, { categorie: "connexion", evenement: "connexion_echouee", sujet: "Application", detail: verdictServeur.bloque ? "NIP refusé, appareil révoqué" : "NIP refusé" });
    if (verdictServeur.bloque) return redirection("/connexion?app=1&nip=bloque", enteteCookieAppareil("", 0), 303);
    return reponseHtml(htmlNip({ espace: appareil.espace, restants: verdictServeur.restants, erreur: "nip" }), 401);
  }
  const essais = (appareil.essais || 0) + 1;
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_echouee",
    sujet: "Application",
    detail: essais >= ESSAIS_NIP_MAX ? "NIP refusé, NIP effacé" : "NIP refusé",
  });
  if (essais >= ESSAIS_NIP_MAX) return redirection("/connexion?app=1&nip=bloque", enteteCookieAppareil("", 0), 303);
  const suivant = { ...appareil, essais };
  return reponseHtml(
    htmlNip({ espace: appareil.espace, restants: essaisRestants(suivant), erreur: "nip" }),
    401,
    await emettreAppareil(env, suivant),
  );
}

async function traiterAppareil(request, env, chemin, session) {
  const appareil = await lireAppareil(request, env);
  const lie = Boolean(appareil && appareil.espace === session.espace && (appareil.compte || null) === (session.compte || null));
  if (chemin === "/appareil") {
    if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseJson({ nip: lie, expire: lie ? appareil.exp : null });
  }
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  let donnees = {};
  try {
    donnees = await request.json();
  } catch {
    donnees = {};
  }
  const nip = String(donnees?.nip ?? "");
  const confirmation = String(donnees?.confirmation ?? "");
  const raison = raisonNipRefuse(nip);
  if (raison) return reponseJson({ erreur: raison }, 400);
  if (nip !== confirmation) return reponseJson({ erreur: "Les deux NIP ne sont pas pareils. Recommencez." }, 400);
  if (session.compte) {
    // Compte réel : appareil enregistré côté serveur (jeton secret, NIP propre à l’appareil, révocable).
    if (session.app === 1 && !lie) {
      return reponseJson({ erreur: "Pour activer le NIP sur un nouvel appareil, ouvrez d’abord une session avec votre mot de passe et votre code." }, 403);
    }
    let compte = null;
    try {
      compte = await creerStockage(env).parId(session.compte);
    } catch {
      return reponseJson({ erreur: "Les comptes sont indisponibles. Réessayez." }, 503);
    }
    if (!compte || compte.statut !== "approuve") return reponseJson({ erreur: "Compte introuvable." }, 403);
    const { appareil: neuf, jeton } = await creerAppareil(env, {
      cleServeur: await cleSession(env),
      compte,
      espace: session.espace,
      nip,
      userAgent: request.headers.get("User-Agent") || "",
      ville: villeApproximative(request),
    });
    // Le NIP de cet appareil est remplacé : l’ancien enregistrement ne sert plus.
    if (lie && appareil?.v2) await revoquerAppareil(env, appareil.id, compte.id, { motif: "NIP remplacé sur le même appareil" });
    await avertirNouvelAppareil(env, globalThis.fetch, { compte, appareil: neuf, origine: new URL(request.url).origin });
    const reponseServeur = reponseJson({ ok: true, expire: neuf.expire_le, duree: dureeSession(session.espace, true) });
    reponseServeur.headers.append("Set-Cookie", enteteCookieAppareil(valeurCookieAppareil(neuf, jeton), DUREE_APPAREIL_SECONDES));
    const maintenantServeur = Date.now();
    const expServeur = Math.min(maintenantServeur + dureeSession(session.espace, true) * 1000, Number.isFinite(session.lim) ? session.lim : Infinity);
    reponseServeur.headers.append("Set-Cookie", await emettreCookie(env, session.espace, {
      exp: expServeur,
      maxAge: Math.floor((expServeur - maintenantServeur) / 1000),
      lim: session.lim,
    }, session.compte, true, session.v || 0));
    return reponseServeur;
  }
  const id = versBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const appareilNeuf = {
    id,
    v: await verificateurNip(env, id, nip),
    espace: session.espace,
    essais: 0,
    exp: Date.now() + DUREE_APPAREIL_SECONDES * 1000,
  };
  if (session.compte) appareilNeuf.compte = session.compte;
  const reponse = reponseJson({ ok: true, expire: appareilNeuf.exp, duree: dureeSession(session.espace, true) });
  reponse.headers.append("Set-Cookie", await emettreAppareil(env, appareilNeuf));
  // Ce téléphone a maintenant un NIP : la session devient celle de l’application (5 minutes).
  const maintenant = Date.now();
  const exp = Math.min(maintenant + dureeSession(session.espace, true) * 1000, Number.isFinite(session.lim) ? session.lim : Infinity);
  reponse.headers.append("Set-Cookie", await emettreCookie(env, session.espace, {
    exp,
    maxAge: Math.floor((exp - maintenant) / 1000),
    lim: session.lim,
  }, session.compte || null, true, session.v || 0));
  return reponse;
}

async function verificateurNip(env, id, nip) {
  return versBase64Url(await signer(await cleSession(env), `nip-v1.${id}.${nip}`));
}

async function emettreAppareil(env, appareil) {
  const { id, v, espace, essais, exp, compte } = appareil;
  const chargeUtile = { id, v, espace, essais, exp };
  if (compte) chargeUtile.compte = compte;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify(chargeUtile)));
  const signature = versBase64Url(await signer(await cleSession(env), `appareil-v1.${charge}`));
  // Durée fixe depuis la création : le mot de passe revient au moins une fois par mois.
  return enteteCookieAppareil(`${charge}.${signature}`, Math.max(0, Math.floor((exp - Date.now()) / 1000)));
}

async function lireAppareil(request, env) {
  const valeur = lireCookie(request, NOM_COOKIE_APPAREIL);
  if (!valeur || !valeur.includes(".")) return null;
  if (valeur.startsWith("v2.")) return lireAppareilServeur(env, valeur);
  const point = valeur.lastIndexOf(".");
  const charge = valeur.slice(0, point);
  let signatureRecue;
  try {
    signatureRecue = depuisBase64Url(valeur.slice(point + 1));
  } catch {
    return null;
  }
  const attendue = await signer(await cleSession(env), `appareil-v1.${charge}`);
  if (!identique(signatureRecue, attendue)) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.id !== "string" || !/^[A-Za-z0-9_-]{16,40}$/.test(donnees.id)) return null;
  if (typeof donnees.v !== "string" || !/^[A-Za-z0-9_-]{40,50}$/.test(donnees.v)) return null;
  if (donnees.espace !== "membre" && donnees.espace !== "intervenant") return null;
  if (!Number.isInteger(donnees.essais) || donnees.essais < 0 || donnees.essais >= ESSAIS_NIP_MAX) return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= Date.now()) return null;
  if (donnees.compte != null && (typeof donnees.compte !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(donnees.compte))) return null;
  return donnees;
}

/* Appareil enregistré côté serveur (v2) : le cookie ne porte qu’un jeton secret ; l’état (révocation,
   essais, expiration) est ici. Sert à tous les comptes. L’appareil de démonstration sans compte reste en v1. */
async function lireAppareilServeur(env, valeur) {
  const jeton = lireValeurCookieAppareil(valeur);
  if (!jeton) return null;
  let enregistre = null;
  try {
    enregistre = await appareilDuJeton(env, jeton);
  } catch {
    return null;
  }
  if (!enregistre) return null;
  return {
    id: enregistre.id,
    v2: true,
    jeton: jeton.jeton,
    enregistre,
    espace: enregistre.espace,
    compte: enregistre.compte_id,
    essais: enregistre.essais,
    exp: enregistre.expire_le,
  };
}

function enteteCookieAppareil(valeur, maxAge) {
  // Strict : jamais envoyé depuis un autre site ; /app et le déverrouillage sont sur la même origine.
  return `${NOM_COOKIE_APPAREIL}=${valeur}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

async function traiterConnexion(request, env) {
  const page = async (extra) => pageConnexion({ ...(await contextePage(request, env)), ...extra });
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return page({ statut: 401, erreur: true, espace: "membre" });
  }
  const identifiant = String(formulaire.get("identifiant") ?? "");
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "");
  const empreinte = String(formulaire.get("empreinte") ?? "");
  const espaceBrut = String(formulaire.get("espace") ?? "");
  const espace = espaceBrut === "intervenant" ? "intervenant" : "membre";
  const choixValide = espaceBrut === "membre" || espaceBrut === "intervenant";
  if (origineContestee(request)) return page({ statut: 403, erreur: "origine", espace });
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("connexion", request)) {
    return page({ statut: 429, erreur: "limite", espace });
  }
  const sujetCompte = normaliserIdentifiant(identifiant) || identifiant;
  if (await limiteur.saturePour("compte", request, sujetCompte)) {
    return page({ statut: 429, erreur: "limite", espace });
  }
  // Antirobot à chaque connexion. Le navigateur le résout pendant la saisie (aucun clic).
  const captcha = await verifierSolution(env, formulaire.get("altcha"), {
    antiRejeu: creerAntiRejeu(env, new URL(request.url).origin),
  });
  if (!captcha.ok) {
    await limiteur.noter("connexion", request);
    return page({ statut: 400, erreur: "captcha", espace: espaceBrut === "admin" ? "admin" : espace });
  }
  if (espaceBrut === "admin") {
    return connecterAdminDepuisConnexion(request, env, { identifiant, motDePasse, limiteur, sujetCompte, page });
  }
  const identifiantOk = await empreintesEgales(identifiant, env.DEMO_USER);
  const motDePasseOk = await empreintesEgales(motDePasse, env.DEMO_PASS);
  if (identifiantOk && motDePasseOk && choixValide) {
    await noterJournal(env, {
      categorie: "connexion",
      evenement: "connexion_reussie",
      sujet: "Compte de démonstration",
      detail: espace === "intervenant" ? "Accès intervenant" : "Accès usager",
    });
    const cookie = await emettreCookie(env, espace);
    return redirection(espace === "intervenant" ? "/#/intervenant/tableau" : "/#/membre/accueil", cookie);
  }
  const resultat = await verifierCompte(env, identifiant, empreinte);
  if (resultat.ok) {
    const etape = await etapeSuivante(env, resultat.compte, { appli: false });
    if (etape) return etape;
    return finaliserConnexion(env, resultat.compte, { via: "Mot de passe" });
  }
  if (resultat.id && resultat.erreur === "identifiants") {
    await noterCompte(env, resultat.id, "connexion_refusee", "Mot de passe refusé");
  }
  // Bon mot de passe, demande en attente, courriel non confirmé : le lien peut être renvoyé d’ici.
  if (resultat.erreur === "attente" && confirmationRequise(resultat.compte) && !courrielConfirme(resultat.compte)) {
    await noterJournal(env, { categorie: "connexion", evenement: "connexion_echouee", sujet: sujetIdentifiable(env, identifiant), detail: detailEchec("attente") });
    return page({
      statut: 401,
      erreur: "attente",
      espace,
      renvoiCourriel: true,
      cookie: await emettreCookieEtape(env, { compte: resultat.compte.id, etape: "renvoi" }),
    });
  }
  await limiteur.noter("connexion", request);
  await limiteur.noterPour("compte", request, sujetCompte);
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_echouee",
    sujet: sujetIdentifiable(env, identifiant),
    detail: detailEchec(resultat.erreur),
  });
  return page({ statut: 401, erreur: resultat.erreur, espace });
}

function detailEchec(erreur) {
  if (erreur === "attente") return "Compte en attente";
  if (erreur === "retire") return "Accès retiré";
  return "Identifiant ou mot de passe refusé";
}

async function verifierCompte(env, identifiant, empreinte) {
  const empreinteValide = /^[0-9a-f]{64}$/i.test(empreinte);
  const propre = empreinteValide ? empreinte.toLowerCase() : "0".repeat(64);
  const scelle = await scellerEmpreinte(env, propre);
  const bidon = await scellerEmpreinte(env, "f".repeat(64));
  const compte = await creerStockage(env).parIdentifiant(normaliserIdentifiant(identifiant));
  const cible = compte?.passe_hmac || bidon;
  const motOk = comparerHmac(scelle, cible) && Boolean(compte) && empreinteValide;
  if (!motOk) return { ok: false, erreur: "identifiants", id: compte?.id || null };
  if (compte.statut === "en_attente") return { ok: false, erreur: "attente", compte };
  const espaceCompte = espaceDuRole(compte.role);
  if (compte.statut !== "approuve" || !espaceCompte) return { ok: false, erreur: "retire" };
  return { ok: true, espace: espaceCompte, id: compte.id, compte };
}

async function reponseSel(url, env) {
  const brut = String(url.searchParams.get("identifiant") ?? "").slice(0, 200);
  const identifiant = normaliserIdentifiant(brut);
  const factice = await selFactice(env, identifiant);
  const estDemo = await empreintesEgales(brut, env.DEMO_USER);
  const compte = await creerStockage(env).parIdentifiant(identifiant);
  if (estDemo) return reponseJson({ demo: true, sel: factice, iterations: ITERATIONS });
  return reponseJson({
    sel: compte?.sel || factice,
    iterations: Number.isInteger(compte?.iterations) ? compte.iterations : ITERATIONS,
  });
}

async function traiterDemande(contexte) {
  const { request, env } = contexte;
  const page = async (extra) => pageConnexion({ ...(await contextePage(request, env)), vue: "demande", ...extra });
  if (!origineFiable(request)) return page({ statut: 403, erreur: "origine" });
  if (!(await demandesOuvertes(env))) return page({ statut: 403 });
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("demande", request)) return page({ statut: 429, erreur: "limite" });
  await limiteur.noter("demande", request);
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return page({ statut: 400, erreur: "champs" });
  }
  const captcha = await verifierSolution(env, formulaire.get("altcha"), {
    antiRejeu: creerAntiRejeu(env, new URL(request.url).origin),
  });
  const valeursSaisies = {
    prenom: formulaire.get("prenom"),
    nom_famille: formulaire.get("nom_famille"),
    naissance_jour: formulaire.get("naissance_jour"),
    naissance_mois: formulaire.get("naissance_mois"),
    naissance_annee: formulaire.get("naissance_annee"),
    age14: formulaire.get("age14"),
    identifiant: formulaire.get("identifiant"),
    role: formulaire.get("role"),
    motif: formulaire.get("motif"),
  };
  if (!captcha.ok) return page({ statut: 400, erreur: "captcha", valeurs: valeursSaisies });
  const validation = validerDemande({
    ...valeursSaisies,
    sel: formulaire.get("sel"),
    empreinte: formulaire.get("empreinte"),
    iterations: formulaire.get("iterations"),
  });
  if (!validation.ok) return page({ statut: 400, erreur: !validation.nomOk ? "nom" : validation.naissanceErreur ? `naissance-${validation.naissanceErreur}` : "champs", valeurs: validation.valeurs });
  const { valeurs } = validation;
  // Tout type de compte sauf usager : l’identifiant est un courriel, à confirmer par un lien.
  if (valeurs.role !== "membre" && !courrielValide(valeurs.identifiant)) return page({ statut: 400, erreur: "courriel", valeurs });
  // Tout type de compte sauf usager : la double authentification fait partie de la création.
  let secondFacteur = null;
  if (valeurs.role !== "membre") {
    // Preuve du code déjà vérifié par l’assistant ; sinon (sans JavaScript), jeton et code.
    const preuve = String(formulaire.get("preuve_2fa") ?? "");
    secondFacteur = formulaire.get("conserve") !== "oui" ? null
      : preuve ? await ouvrirPreuveAmorce(env, preuve)
      : await confirmerAmorce(env, String(formulaire.get("jeton_2fa") ?? ""), String(formulaire.get("code_2fa") ?? ""));
    if (!secondFacteur) return page({ statut: 400, erreur: "2fa", valeurs });
  }
  const activerSecondFacteur = async (id) => {
    if (!secondFacteur) return;
    await stockage.activerTotp(id, { ...(await enregistrementTotp(env, secondFacteur.cle, secondFacteur.empreintes)), compteur: secondFacteur.compteur });
  };
  const brut = String(formulaire.get("identifiant") ?? "");
  const demoSaisi = await empreintesEgales(brut, env.DEMO_USER);
  const demoNormalise = await empreintesEgales(valeurs.identifiant, normaliserIdentifiant(env.DEMO_USER));
  const stockage = creerStockage(env);
  const succes = () => pageConnexion({
    ...optionsPage(request, env),
    statut: 200,
    demandeEnregistree: valeurs.role !== "membre" ? "courriel" : true,
    vue: "connexion",
  });
  // L’identifiant de la porte de secours est réservé, comme à un changement de courriel.
  const adminSaisi = compteAdminConfigure(env) && (
    await empreintesEgales(valeurs.identifiant, normaliserIdentifiant(env.ADMIN_USER))
    || await empreintesEgales(brut.trim(), String(env.ADMIN_USER).trim())
  );
  if (demoSaisi || demoNormalise || adminSaisi) return succes();
  const passe = await scellerEmpreinte(env, valeurs.empreinte);
  const maintenant = Date.now();
  const existant = await stockage.parIdentifiant(valeurs.identifiant);
  if (existant && (existant.statut === "en_attente" || existant.statut === "approuve")) return succes();
  if (existant) {
    await stockage.rouvrir({
      id: existant.id,
      nom: valeurs.nom,
      prenom: valeurs.prenom,
      nom_famille: valeurs.nomFamille,
      date_naissance: valeurs.dateNaissance,
      role: valeurs.role,
      motif: valeurs.motif,
      sel: valeurs.sel,
      iterations: valeurs.iterations,
      passe_hmac: passe,
      cree_le: maintenant,
    });
    await activerSecondFacteur(existant.id);
    await lienInscription(contexte, existant.id);
    notifierDemande(contexte, valeurs, stockage);
    await noterJournal(env, {
      categorie: "compte",
      evenement: "demande_compte",
      sujet: valeurs.identifiant,
      detail: valeurs.nom,
    });
    return succes();
  }
  const idNeuf = crypto.randomUUID();
  try {
    await stockage.inserer({
      id: idNeuf,
      nom: valeurs.nom,
      prenom: valeurs.prenom,
      nom_famille: valeurs.nomFamille,
      date_naissance: valeurs.dateNaissance,
      identifiant: valeurs.identifiant,
      role: valeurs.role,
      motif: valeurs.motif,
      sel: valeurs.sel,
      iterations: valeurs.iterations,
      passe_hmac: passe,
      statut: "en_attente",
      cree_le: maintenant,
      decide_le: null,
    });
    await activerSecondFacteur(idNeuf);
    await lienInscription(contexte, idNeuf);
  } catch {
    const encore = await stockage.parIdentifiant(valeurs.identifiant);
    if (encore && (encore.statut === "en_attente" || encore.statut === "approuve")) return succes();
    return page({ statut: 503, erreur: "champs", valeurs });
  }
  notifierDemande(contexte, valeurs, stockage);
  await noterJournal(env, {
    categorie: "compte",
    evenement: "demande_compte",
    sujet: valeurs.identifiant,
    detail: valeurs.nom,
  });
  return succes();
}

// Lien de confirmation du courriel à la demande (tous sauf usager). Il ne bloque pas la fin de l’inscription.
async function lienInscription(contexte, id) {
  try {
    const compte = await creerStockage(contexte.env).parId(id);
    if (!confirmationRequise(compte)) return;
    await emettreLien(contexte.env, {
      compte,
      origine: new URL(contexte.request.url).origin,
      effectuer: typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch,
      limiter: false,
    });
  } catch {
    // La demande reste enregistrée ; le lien se renvoie depuis la connexion ou le profil.
  }
}

/* Compte en attente dont le courriel n’est pas confirmé : après le bon mot de passe, un renvoi est
   possible depuis la page de connexion (cookie d’étape signé, 10 minutes). */
async function traiterRenvoiAttente(contexte) {
  const { request, env } = contexte;
  const page = async (extra) => pageConnexion({ ...(await contextePage(request, env)), ...extra });
  if (request.method !== "POST") return redirection("/connexion", null, 303);
  if (!origineFiable(request)) return page({ statut: 403, erreur: "origine" });
  const etape = await lireEtape(request, env);
  if (!etape || etape.etape !== "renvoi") return page({ statut: 401, erreur: "lien-session" });
  const compte = await creerStockage(env).parId(etape.compte);
  if (!compte || compte.statut !== "en_attente" || !confirmationRequise(compte) || courrielConfirme(compte)) {
    return page({ statut: 400, erreur: "attente", cookie: enteteCookieEtape("", 0) });
  }
  const resultat = await renvoyerLien(env, {
    compte,
    origine: new URL(request.url).origin,
    effectuer: typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch,
  });
  if (!resultat.ok) return page({ statut: 429, erreur: "attente", renvoiCourriel: true, avisRenvoi: "limite" });
  return page({ statut: 200, erreur: "attente", renvoiCourriel: true, avisRenvoi: "envoye" });
}

async function traiterConfirmationCourriel(request, env) {
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlConfirmationCourriel({}));
  if (request.method !== "POST") return reponseHtml(htmlConfirmationCourriel({ etat: "invalide" }), 405);
  if (!origineFiable(request)) return reponseHtml(htmlConfirmationCourriel({ etat: "invalide" }), 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("lien", request)) return reponseHtml(htmlConfirmationCourriel({ etat: "limite" }), 429);
  await limiteur.noter("lien", request);
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return reponseHtml(htmlConfirmationCourriel({ etat: "invalide" }), 400);
  }
  let resultat;
  try {
    resultat = await confirmerLien(env, String(formulaire.get("jeton") ?? ""));
  } catch {
    return reponseHtml(htmlConfirmationCourriel({ etat: "indisponible" }), 503);
  }
  if (!resultat.ok) return reponseHtml(htmlConfirmationCourriel({ etat: resultat.erreur }), 400);
  return reponseHtml(htmlConfirmationCourriel({ etat: resultat.genre === "changement" ? "change" : "confirme", adresse: resultat.compte?.identifiant || "" }));
}

async function lireFormulairePublic(contexte, regle) {
  const { request, env } = contexte;
  if (!origineFiable(request)) return { erreur: "origine", statut: 403 };
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature(regle, request)) return { erreur: "limite", statut: 429 };
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return { erreur: "champs", statut: 400 };
  }
  const captcha = await verifierSolution(env, formulaire.get("altcha"), {
    antiRejeu: creerAntiRejeu(env, new URL(request.url).origin),
  });
  if (!captcha.ok) return { erreur: "captcha", statut: 400, formulaire };
  await limiteur.noter(regle, request);
  return { formulaire };
}

async function traiterOubli(contexte) {
  const { request, env } = contexte;
  const origine = new URL(request.url).origin;
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlOubli({ origine }));
  if (request.method !== "POST") return reponseHtml(htmlOubli({ origine }), 405);
  return redirection("/connexion/code-reinitialisation", null, 303);
}

async function traiterOubliCourriel(contexte) {
  const { request, env } = contexte;
  const origine = new URL(request.url).origin;
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlOubli({ origine, volet: "courriel" }));
  if (request.method !== "POST") return reponseHtml(htmlOubli({ origine, volet: "courriel" }), 405);
  const lu = await lireFormulairePublic(contexte, "oubli");
  if (lu.erreur) return reponseHtml(htmlOubli({ origine, volet: "courriel", erreur: lu.erreur }), lu.statut);
  const adresse = normaliserIdentifiant(lu.formulaire.get("courriel"));
  try {
    await demanderOubli(env, { adresse, origine, effectuer: typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch });
  } catch {
    // Même réponse dans tous les cas : rien ne dit si le compte existe.
  }
  return reponseHtml(htmlOubli({ origine, volet: "courriel", envoye: true }));
}

async function traiterAideAcces(contexte) {
  const { request, env } = contexte;
  const origine = new URL(request.url).origin;
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlAideAcces({ origine }));
  if (request.method !== "POST") return reponseHtml(htmlAideAcces({ origine }), 405);
  const lu = await lireFormulairePublic(contexte, "aide");
  const brut = (nom, max) => String(lu.formulaire?.get(nom) ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  const identite = lireIdentitePublique({
    prenom: brut("prenom", 50),
    nom_famille: brut("nom_famille", 50),
    moyen: brut("moyen", 20),
    joindre: brut("joindre", 120),
  });
  const valeurs = {
    prenom: identite.prenom,
    nom_famille: identite.nomFamille,
    nom: identite.nom,
    moyen: identite.moyen,
    joindre: identite.joindre,
    precision: brut("precision", 120),
    situation: brut("situation", 20),
  };
  if (lu.erreur) return reponseHtml(htmlAideAcces({ origine, erreur: lu.erreur, valeurs }), lu.statut);
  if (!identite.ok || !identite.moyen || identite.joindre.length < 3 || !SITUATIONS_AIDE[valeurs.situation]) {
    return reponseHtml(htmlAideAcces({ origine, erreur: "champs", valeurs }), 400);
  }
  try {
    const destinataires = await destinatairesAdmin(env, creerStockage(env));
    await envoyerCourriel(env, typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch, destinataires, messageAideAcces({ ...valeurs, lien: `${origine}/admin` }));
  } catch {
    // Le journal garde la demande même si l’envoi échoue.
  }
  await noterJournal(env, { categorie: "connexion", evenement: "demande_aide_acces", sujet: valeurs.nom, detail: `${SITUATIONS_AIDE[valeurs.situation]} · ${valeurs.joindre}` });
  return reponseHtml(htmlAideAcces({ origine, envoye: true }));
}

async function traiterCodeComptoir(contexte) {
  const { request, env } = contexte;
  const origine = new URL(request.url).origin;
  const page = (extra = {}, statut) => reponseHtml(htmlOubli({ origine, ...extra }), statut);
  if (request.method === "GET" || request.method === "HEAD") return page();
  if (request.method !== "POST") return page({}, 405);
  if (!origineFiable(request)) return page({ erreur: "invalide" }, 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("lien", request)) return page({ etat: "limite" }, 429);
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return page({ erreur: "invalide" }, 400);
  }
  const brut = String(formulaire.get("identifiant") ?? "").trim().slice(0, 254);
  const identifiant = normaliserIdentifiant(brut) || brut;
  // Par compte aussi : changer d’adresse IP ne donne pas plus d’essais sur un même code.
  if (identifiant && await limiteur.saturePour("compte", request, identifiant)) return page({ etat: "limite" }, 429);
  const sel = String(formulaire.get("sel_nouveau") ?? "").trim();
  const nouvelle = String(formulaire.get("empreinte_nouvelle") ?? "").trim().toLowerCase();
  const iterations = Number(formulaire.get("iterations"));
  if (!selValide(sel) || iterations !== ITERATIONS || !/^[0-9a-f]{64}$/.test(nouvelle)) {
    return page({ erreur: "faible", identifiant: brut }, 400);
  }
  let resultat;
  try {
    const passe = await scellerEmpreinte(env, nouvelle);
    resultat = await reinitialiserParCode(env, { identifiant, code: formulaire.get("code") }, { sel, iterations: ITERATIONS, passe_hmac: passe });
  } catch {
    return page({ etat: "indisponible" }, 503);
  }
  if (!resultat.ok) {
    await limiteur.noter("lien", request);
    if (identifiant) await limiteur.noterPour("compte", request, identifiant);
    return page({ erreur: "invalide", identifiant: brut }, 400);
  }
  await avertirCompte(env, typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch, resultat.compte, "mot_de_passe");
  return page({ etat: "fait" });
}

async function traiterBilletSupport(contexte) {
  const { request, env } = contexte;
  const origine = new URL(request.url).origin;
  const page = (extra = {}, statut) => reponseHtml(htmlBilletSupport({ origine, ...extra }), statut);
  if (request.method === "GET" || request.method === "HEAD") return page();
  if (request.method !== "POST") return page({}, 405);
  const lu = await lireFormulairePublic(contexte, "support");
  const brut = (nom, max) => String(lu.formulaire?.get(nom) ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  const identite = lireIdentitePublique({
    prenom: brut("prenom", 50),
    nom_famille: brut("nom_famille", 50),
    moyen: brut("moyen", 20),
    joindre: brut("joindre", 120),
  });
  const valeurs = {
    prenom: identite.prenom,
    nom_famille: identite.nomFamille,
    moyen: identite.moyen,
    joindre: identite.joindre,
    message: brut("message", 1000),
    naissance: {
      jour: brut("naissance_jour", 2),
      mois: brut("naissance_mois", 2),
      annee: brut("naissance_annee", 4),
    },
  };
  if (lu.erreur) return page({ erreur: lu.erreur, valeurs }, lu.statut);
  const date = lireDateCalendrier(valeurs.naissance);
  if (!identite.ok || date.erreur || valeurs.message.length < 3 || (identite.joindre && !identite.moyen)) {
    return page({ erreur: "champs", valeurs }, 400);
  }
  try {
    await deposerBilletSupport(env, {
      prenom: identite.prenom,
      nom_famille: identite.nomFamille,
      naissance: date.iso,
      moyen: identite.moyen,
      joindre: identite.joindre,
      message: valeurs.message,
    });
  } catch {
    // Même réponse, que le dépôt ait réussi ou non : rien ne dit si un compte existe.
  }
  return page({ envoye: true });
}

async function lireCibleReinit(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    const corps = await request.json().catch(() => ({}));
    return {
      identifiant: String(corps.identifiant ?? "").trim(),
      prenom: String(corps.prenom ?? "").trim(),
      nom: String(corps.nom ?? "").trim(),
      naissance: String(corps.naissance ?? "").trim(),
    };
  }
  const formulaire = await request.formData();
  return {
    identifiant: String(formulaire.get("identifiant") ?? "").trim(),
    prenom: String(formulaire.get("prenom") ?? "").trim(),
    nom: String(formulaire.get("nom") ?? "").trim(),
    naissance: String(formulaire.get("naissance") ?? "").trim(),
  };
}

async function traiterCodeReinitIntervenant(request, env, lecture) {
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  const intervenant = lecture.compte;
  if (!intervenant) return reponseJson({ erreur: "Action refusée." }, 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("reinit", request) || await limiteur.saturePour("reinit", request, intervenant.id)) {
    return reponseJson({ erreur: "Trop de demandes. Réessayez plus tard." }, 429);
  }
  let cible;
  try {
    cible = await lireCibleReinit(request);
  } catch {
    return reponseJson({ erreur: "Action refusée." }, 400);
  }
  await limiteur.noter("reinit", request);
  await limiteur.noterPour("reinit", request, intervenant.id);
  try {
    const resultat = await emettreCodeParIntervenant(env, intervenant, cible);
    if (!resultat.ok) return reponseJson({ erreur: "Action refusée." }, resultat.statut || 403);
    return reponseJson({ ok: true, code: resultat.code });
  } catch {
    return reponseJson({ erreur: "Service momentanément indisponible." }, 503);
  }
}

async function traiterListeBilletsIntervenant(request, env, lecture) {
  if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
  const intervenant = lecture.compte;
  if (!intervenant || (intervenant.role !== "intervenant" && intervenant.role !== "organisme")) {
    return reponseJson({ erreur: "Action refusée." }, 403);
  }
  const billets = await listerBilletsPourIntervenant(env, intervenant.id);
  return reponseJson({
    billets: billets.map((billet) => ({
      id: billet.id,
      cree_le: billet.cree_le,
      nom: billet.nom,
      prenom: billet.prenom || "",
      nom_famille: billet.nom_famille || "",
      moyen: billet.moyen || "",
      joindre: billet.joindre || "",
      message: billet.message,
    })),
  });
}

async function traiterReinitialisation(contexte) {
  const { request, env } = contexte;
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlReinitialisation({}));
  if (request.method !== "POST") return reponseHtml(htmlReinitialisation({ etat: "invalide" }), 405);
  if (!origineFiable(request)) return reponseHtml(htmlReinitialisation({ etat: "invalide" }), 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("lien", request)) return reponseHtml(htmlReinitialisation({ etat: "limite" }), 429);
  await limiteur.noter("lien", request);
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return reponseHtml(htmlReinitialisation({ etat: "invalide" }), 400);
  }
  const sel = String(formulaire.get("sel_nouveau") ?? "").trim();
  const nouvelle = String(formulaire.get("empreinte_nouvelle") ?? "").trim().toLowerCase();
  const iterations = Number(formulaire.get("iterations"));
  if (!selValide(sel) || iterations !== ITERATIONS || !/^[0-9a-f]{64}$/.test(nouvelle)) {
    return reponseHtml(htmlReinitialisation({ erreur: "faible" }), 400);
  }
  let resultat;
  try {
    const passe = await scellerEmpreinte(env, nouvelle);
    resultat = await reinitialiserParLien(env, String(formulaire.get("jeton") ?? ""), { sel, iterations: ITERATIONS, passe_hmac: passe });
  } catch {
    return reponseHtml(htmlReinitialisation({ etat: "indisponible" }), 503);
  }
  if (!resultat.ok) return reponseHtml(htmlReinitialisation({ etat: "invalide" }), 400);
  await avertirCompte(env, typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch, resultat.compte, "mot_de_passe");
  return reponseHtml(htmlReinitialisation({ etat: "fait" }));
}

function notifierDemande(contexte, valeurs, stockage) {
  const env = contexte.env ?? {};
  const effectuer = typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch;
  const lien = new URL("/admin", contexte.request.url).href;
  const taches = [];
  const url = String(env.ADMIN_WEBHOOK_URL ?? "").trim();
  if (url) {
    taches.push(Promise.resolve().then(() => effectuer(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        evenement: "demande_compte",
        nom: valeurs.nom,
        role: valeurs.role,
        lien,
      }),
    })).then(() => {}, () => {}));
  }
  if (fournisseurCourriel(env)) {
    taches.push((async () => {
      const destinataires = await destinatairesAdmin(env, stockage);
      await envoyerCourriel(env, effectuer, destinataires, messageDemande({ nom: valeurs.nom, role: valeurs.role, lien }));
    })().then(() => {}, () => {}));
  }
  if (!taches.length) return;
  const tache = Promise.all(taches);
  if (typeof contexte.waitUntil === "function") contexte.waitUntil(tache);
}

async function traiterVerificationEnvoi(request, env) {
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  let donnees;
  try {
    donnees = await request.json();
  } catch {
    return reponseJson({ ok: false, erreur: "invalide" }, 400);
  }
  const resultat = await verifierSolution(env, donnees?.altcha, {
    antiRejeu: creerAntiRejeu(env, new URL(request.url).origin),
  });
  if (!resultat.ok) return reponseJson({ ok: false, erreur: resultat.raison }, 400);
  return reponseJson({ ok: true });
}

async function traiterSession(request, env, chemin, session) {
  const maintenant = Date.now();
  const infos = (exp) => ({
    exp,
    maintenant,
    duree: dureeSession(session.espace, session.app === 1),
    lim: Number.isFinite(session.lim) ? session.lim : null,
  });
  if (chemin === "/session") {
    if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseJson(infos(session.exp));
  }
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  const renouvelee = renouvelerSession(session, maintenant);
  if (!renouvelee.ok) return reponseJson({ ...infos(session.exp), erreur: renouvelee.erreur }, 409);
  const cookie = await emettreCookie(env, session.espace, {
    exp: renouvelee.exp,
    maxAge: Math.floor((renouvelee.exp - maintenant) / 1000),
    lim: session.lim,
  }, session.compte || null, session.app === 1, session.v || 0);
  const reponse = reponseJson(infos(renouvelee.exp));
  reponse.headers.set("Set-Cookie", cookie);
  return reponse;
}

/* ---------- Double authentification et gestion du compte ---------- */

function enteteCookieEtape(valeur, maxAge) {
  return `${NOM_COOKIE_ETAPE}=${valeur}; HttpOnly; Secure; SameSite=Lax; Path=/connexion; Max-Age=${maxAge}`;
}

async function emettreCookieEtape(env, donnees) {
  const exp = Date.now() + DUREE_ETAPE_SECONDES * 1000;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify({ ...donnees, exp })));
  const signature = versBase64Url(await signer(await cleSession(env), `etape-v1.${charge}`));
  return enteteCookieEtape(`${charge}.${signature}`, DUREE_ETAPE_SECONDES);
}

async function lireEtape(request, env) {
  const valeur = lireCookie(request, NOM_COOKIE_ETAPE);
  if (!valeur || !valeur.includes(".")) return null;
  const point = valeur.lastIndexOf(".");
  const charge = valeur.slice(0, point);
  let signatureRecue;
  try {
    signatureRecue = depuisBase64Url(valeur.slice(point + 1));
  } catch {
    return null;
  }
  if (!identique(signatureRecue, await signer(await cleSession(env), `etape-v1.${charge}`))) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.compte !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(donnees.compte)) return null;
  if (donnees.etape !== "code" && donnees.etape !== "config" && donnees.etape !== "renvoi") return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= Date.now()) return null;
  return donnees;
}

// Après le mot de passe (ou le NIP) : le code si la double authentification est active, sa configuration si elle
// est obligatoire et absente, sinon rien (la session s’ouvre).
async function etapeSuivante(env, compte, { appli }) {
  if (!compte) return null;
  if (doubleFacteurActive(compte)) {
    return redirection("/connexion/code", await emettreCookieEtape(env, { compte: compte.id, etape: "code", appli: Boolean(appli) }), 303);
  }
  if (doubleFacteurExigee(compte)) {
    return redirection("/connexion/2fa", await emettreCookieEtape(env, { compte: compte.id, etape: "config", appli: Boolean(appli) }), 303);
  }
  return null;
}

async function finaliserConnexion(env, compte, { via, appli = false, double = "" }) {
  const stockage = creerStockage(env);
  const espace = espaceDuRole(compte.role);
  try {
    await stockage.noterConnexion(compte.id, Date.now());
  } catch {
    // L’horodatage manque si la colonne n’est pas encore là. La session reste ouverte.
  }
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_reussie",
    sujet: sujetIdentifiable(env, compte.identifiant),
    detail: `${espace === "intervenant" ? "Accès intervenant" : "Accès usager"}${double ? `, ${double}` : ""}`,
  });
  await noterCompte(env, compte.id, "connexion", `${via}${double ? `, ${double}` : ""}`);
  const headers = entetes({ Location: ACCUEIL_ESPACE[espace] });
  headers.append("Set-Cookie", await emettreCookie(env, espace, null, compte.id, appli, compte.version_session || 0));
  headers.append("Set-Cookie", enteteCookieEtape("", 0));
  return new Response(null, { status: 303, headers });
}

async function traiterAmorce(request, env) {
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("amorce", request)) return reponseJson({ erreur: "limite" }, 429);
  await limiteur.noter("amorce", request);
  const { cle, codes, jeton } = await amorcer(env, "Unira");
  return reponseJson({ cle, codes, jeton });
}

// Demande de compte : le code à 6 chiffres est vérifié avant d’afficher les codes de secours.
async function traiterVerificationAmorce(request, env) {
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("verification", request)) return reponseJson({ erreur: "limite" }, 429);
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return reponseJson({ erreur: "champs" }, 400);
  }
  const preuve = await verifierAmorce(env, String(formulaire.get("jeton_2fa") ?? ""), String(formulaire.get("code_2fa") ?? ""));
  if (!preuve) {
    await limiteur.noter("verification", request);
    return reponseJson({ erreur: "code" }, 400);
  }
  return reponseJson({ preuve });
}

async function traiterCodeConnexion(request, env) {
  const etape = await lireEtape(request, env);
  if (!etape || etape.etape !== "code") return redirection("/connexion", enteteCookieEtape("", 0), 303);
  if (request.method === "GET" || request.method === "HEAD") return reponseHtml(htmlCodeVerification());
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseHtml(htmlCodeVerification({ erreur: "origine" }), 403);
  const stockage = creerStockage(env);
  let compte;
  try {
    compte = await stockage.parId(etape.compte);
  } catch {
    return reponseHtml(htmlCodeVerification({ erreur: "indisponible" }), 503);
  }
  if (!compte || compte.statut !== "approuve" || !espaceDuRole(compte.role) || !doubleFacteurActive(compte)) {
    return redirection("/connexion", enteteCookieEtape("", 0), 303);
  }
  const limiteur = creerLimiteur(env);
  if ((await limiteur.sature("code", request)) || (await limiteur.saturePour("code", request, compte.id))) {
    return reponseHtml(htmlCodeVerification({ erreur: "limite" }), 429);
  }
  let saisi = "";
  try {
    saisi = String((await request.formData()).get("code") ?? "");
  } catch {
    saisi = "";
  }
  const verification = await verifierSecondFacteur(env, stockage, compte, saisi);
  if (verification.ok) {
    if (verification.genre === "secours") {
      await noterCompte(env, compte.id, "code_secours_utilise", `${verification.restants} restant${verification.restants > 1 ? "s" : ""}`);
    }
    return finaliserConnexion(env, compte, {
      via: etape.appli ? "NIP de l’application" : "Mot de passe",
      appli: Boolean(etape.appli),
      double: verification.genre === "secours" ? "code de secours" : "code de vérification",
    });
  }
  await limiteur.noter("code", request);
  await limiteur.noterPour("code", request, compte.id);
  await noterCompte(env, compte.id, "code_refuse", "Connexion");
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_echouee",
    sujet: sujetIdentifiable(env, compte.identifiant),
    detail: "Code de vérification refusé",
  });
  return reponseHtml(htmlCodeVerification({ erreur: verification.rejeu ? "rejeu" : "code" }), 401);
}

async function traiterConfigurationObligatoire(request, env) {
  const etape = await lireEtape(request, env);
  if (!etape || etape.etape !== "config") return redirection("/connexion", enteteCookieEtape("", 0), 303);
  const stockage = creerStockage(env);
  let compte;
  try {
    compte = await stockage.parId(etape.compte);
  } catch {
    return reponseHtml(htmlMessage({ titre: "Comptes indisponibles", message: "Les comptes ne peuvent pas être vérifiés pour le moment. Réessayez dans un instant.", lien: "/connexion", libelleLien: "Réessayer" }), 503);
  }
  if (!compte || compte.statut !== "approuve" || !espaceDuRole(compte.role) || !doubleFacteurExigee(compte)) {
    return redirection("/connexion", enteteCookieEtape("", 0), 303);
  }
  if (doubleFacteurActive(compte)) return redirection("/connexion/code", null, 303);
  if (request.method === "GET" || request.method === "HEAD") {
    return reponseHtml(htmlConfigurationObligatoire({ etiquette: compte.identifiant }));
  }
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!origineFiable(request)) return reponseHtml(htmlConfigurationObligatoire({ etiquette: compte.identifiant, erreur: "origine" }), 403);
  const limiteur = creerLimiteur(env);
  if ((await limiteur.sature("code", request)) || (await limiteur.saturePour("code", request, compte.id))) {
    return reponseHtml(htmlConfigurationObligatoire({ etiquette: compte.identifiant, erreur: "limite" }), 429);
  }
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    formulaire = new FormData();
  }
  const confirme = formulaire.get("conserve") === "oui"
    ? await confirmerAmorce(env, String(formulaire.get("jeton_2fa") ?? ""), String(formulaire.get("code_2fa") ?? ""))
    : null;
  if (!confirme) {
    await limiteur.noter("code", request);
    await limiteur.noterPour("code", request, compte.id);
    return reponseHtml(htmlConfigurationObligatoire({ etiquette: compte.identifiant, erreur: "2fa" }), 400);
  }
  const enregistrement = await enregistrementTotp(env, confirme.cle, confirme.empreintes);
  await stockage.activerTotp(compte.id, { ...enregistrement, compteur: confirme.compteur });
  await noterCompte(env, compte.id, "double_facteur_activee", "À la connexion");
  const actif = await stockage.parId(compte.id);
  return finaliserConnexion(env, actif, { via: etape.appli ? "NIP de l’application" : "Mot de passe", appli: Boolean(etape.appli), double: "double authentification configurée" });
}

/* ---------- Gérer votre compte ---------- */

async function motDePasseActuelValide(env, compte, empreinteBrute) {
  const forme = /^[0-9a-f]{64}$/i.test(String(empreinteBrute ?? ""));
  const scelle = await scellerEmpreinte(env, forme ? String(empreinteBrute).toLowerCase() : "0".repeat(64));
  return comparerHmac(scelle, compte.passe_hmac) && forme;
}

async function cookieSessionCompte(env, session, compte) {
  const maintenant = Date.now();
  return emettreCookie(env, session.espace, {
    exp: session.exp,
    maxAge: Math.max(1, Math.floor((session.exp - maintenant) / 1000)),
    lim: session.lim,
  }, compte.id, session.app === 1, compte.version_session || 0);
}

async function traiterCompte(request, env, chemin, lecture, contexte = {}) {
  const session = lecture.session;
  const compte = lecture.compte;
  const apercu = chemin === "/compte/etat";
  if (!session || !compte) {
    if (apercu) return reponseJson({ compte: false });
    return redirection(session ? "/" : "/connexion", null, 302);
  }
  const stockage = creerStockage(env);
  const exige = doubleFacteurExigee(compte);
  const active = doubleFacteurActive(compte);
  if (apercu) return reponseJson({ compte: true, admin: Boolean(compte.admin), doubleFacteur: active });
  const lecturePage = request.method === "GET" || request.method === "HEAD";
  if (!lecturePage && request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!lecturePage && !origineFiable(request)) return reponseHtml(htmlMessage({ titre: "Demande refusée", message: "Rechargez la page, puis réessayez.", lien: "/compte", libelleLien: "Gérer votre compte" }), 403);

  if (chemin === "/compte") {
    if (!lecturePage) return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseHtml(htmlGererCompte({ compte, doubleFacteur: active, admin: Boolean(compte.admin), confirmation: confirmationRequise(compte) }));
  }
  if (chemin === "/compte/appareils") {
    const demande = new URL(request.url).searchParams;
    const rendre = async (extra = {}, statut = 200) => reponseHtml(htmlCompteAppareils({ appareils: await listerAppareils(env, { compte: compte.id }), nouveau: String(demande.get("nouveau") ?? ""), confirmer: String(demande.get("revoquer") ?? ""), ...extra }), statut);
    if (lecturePage) return rendre();
    let formulaireAppareil;
    try {
      formulaireAppareil = await request.formData();
    } catch {
      return rendre({ erreur: "Vérifiez la demande." }, 400);
    }
    const id = String(formulaireAppareil.get("id") ?? "");
    const possede = (await listerAppareils(env, { compte: compte.id })).find((a) => a.id === id);
    if (String(formulaireAppareil.get("action") ?? "") !== "revoquer" || !possede) return rendre({ erreur: "Appareil introuvable." }, 404);
    await revoquerAppareil(env, id, compte.id, { motif: "par la personne" });
    return rendre({ succes: "revoque", confirmer: "" });
  }
  if (chemin === "/compte/activite") {
    if (!lecturePage) return reponseJson({ erreur: "Méthode refusée." }, 405);
    return reponseHtml(htmlCompteActivite({ entrees: await lireCompte(env, compte.id) }));
  }

  const pages = {
    "/compte/courriel": (extra = {}) => htmlCompteCourriel({ compte: extra.compte || compte, doubleFacteur: active, confirmation: confirmationRequise(extra.compte || compte), ...extra }),
    "/compte/mot-de-passe": (extra = {}) => htmlCompteMotDePasse({ compte: extra.compte || compte, doubleFacteur: active, ...extra }),
    "/compte/double-facteur": (extra = {}) => htmlCompteDoubleFacteur({ compte: extra.compte || compte, active: extra.active ?? active, obligatoire: exige, ...extra }),
  };
  const rendre = pages[chemin];
  if (!rendre) return reponseHtml(htmlMessage({ titre: "Page introuvable", message: "Cette page n’existe pas.", lien: "/compte", libelleLien: "Gérer votre compte" }), 404);
  if (lecturePage) return reponseHtml(rendre());

  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return reponseHtml(rendre({ erreur: "champs" }), 400);
  }
  const limiteur = creerLimiteur(env);
  const sujet = `modif:${compte.id}`;
  const action = chemin === "/compte/double-facteur" || chemin === "/compte/courriel" ? String(formulaire.get("action") ?? "") : "";
  const effectuer = typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch;
  const origine = new URL(request.url).origin;

  // Renvoyer le lien ou annuler la demande : la session suffit ; les renvois sont limités.
  if (chemin === "/compte/courriel" && (action === "renvoyer" || action === "annuler")) {
    if (!confirmationRequise(compte)) return reponseHtml(rendre({ erreur: "champs" }), 400);
    if (action === "annuler") {
      await annulerChangement(env, compte);
      return reponseHtml(rendre({ compte: await stockage.parId(compte.id), succes: "annule" }));
    }
    const resultat = await renvoyerLien(env, { compte, origine, effectuer });
    if (!resultat.ok) return reponseHtml(rendre({ erreur: resultat.erreur === "limite" ? "renvoi" : "champs" }), resultat.erreur === "limite" ? 429 : 400);
    return reponseHtml(rendre({ compte: await stockage.parId(compte.id), succes: "lien" }));
  }

  // Activation d’un second facteur : le jeton scellé et le code confirment la clé. Aucun autre secret n’est demandé.
  if (action === "activer") {
    if (active) return reponseHtml(rendre({ erreur: "champs" }), 400);
    if ((await limiteur.sature("code", request)) || (await limiteur.saturePour("code", request, compte.id))) {
      return reponseHtml(rendre({ erreur: "limite" }), 429);
    }
    const confirme = formulaire.get("conserve") === "oui"
      ? await confirmerAmorce(env, String(formulaire.get("jeton_2fa") ?? ""), String(formulaire.get("code_2fa") ?? ""))
      : null;
    if (!confirme) {
      await limiteur.noter("code", request);
      await limiteur.noterPour("code", request, compte.id);
      return reponseHtml(rendre({ erreur: "2fa" }), 400);
    }
    await stockage.activerTotp(compte.id, { ...(await enregistrementTotp(env, confirme.cle, confirme.empreintes)), compteur: confirme.compteur });
    await noterCompte(env, compte.id, "double_facteur_activee", "Gérer votre compte");
    const apres = await stockage.parId(compte.id);
    return reponseHtml(htmlCompteDoubleFacteur({ compte: apres, active: true, obligatoire: exige, succes: "active" }));
  }

  // Tout le reste exige le mot de passe actuel (courriel, mot de passe) et le code si la double authentification est active.
  if ((await limiteur.saturePour("compte", request, sujet)) || (active && ((await limiteur.sature("code", request)) || (await limiteur.saturePour("code", request, compte.id))))) {
    return reponseHtml(rendre({ erreur: "limite" }), 429);
  }
  if (chemin !== "/compte/double-facteur") {
    if (!(await motDePasseActuelValide(env, compte, formulaire.get("empreinte_actuelle")))) {
      await limiteur.noterPour("compte", request, sujet);
      await noterCompte(env, compte.id, "connexion_refusee", "Mot de passe actuel refusé (réglages)");
      return reponseHtml(rendre({ erreur: "identifiants" }), 401);
    }
  }
  let verification = { ok: true };
  if (active) {
    verification = await verifierSecondFacteur(env, stockage, compte, String(formulaire.get("code") ?? ""));
    if (!verification.ok) {
      await limiteur.noter("code", request);
      await limiteur.noterPour("code", request, compte.id);
      await noterCompte(env, compte.id, "code_refuse", "Réglages du compte");
      return reponseHtml(rendre({ erreur: verification.rejeu ? "rejeu" : "code" }), 401);
    }
    if (verification.genre === "secours") {
      await noterCompte(env, compte.id, "code_secours_utilise", "Réglages du compte");
    }
  }

  if (chemin === "/compte/courriel") {
    const nouveau = normaliserIdentifiant(formulaire.get("identifiant"));
    if (!identifiantRecevable(nouveau)) return reponseHtml(rendre({ erreur: "identifiant" }), 400);
    if (nouveau === compte.identifiant) return reponseHtml(rendre());
    const parLien = confirmationRequise(compte);
    if (parLien && !courrielValide(nouveau)) return reponseHtml(rendre({ erreur: "courriel" }), 400);
    const reserve = (await empreintesEgales(nouveau, normaliserIdentifiant(env.DEMO_USER)))
      || (await empreintesEgales(nouveau, normaliserIdentifiant(env.ADMIN_USER)));
    if (reserve) return reponseHtml(rendre({ erreur: "pris" }), 409);
    // Tous sauf usager : la nouvelle adresse n’est appliquée qu’au clic sur le lien qu’elle reçoit.
    if (parLien) {
      try {
        if (await stockage.parIdentifiant(nouveau)) return reponseHtml(rendre({ erreur: "pris" }), 409);
        const resultat = await demanderChangement(env, { compte, nouvelle: nouveau, origine, effectuer });
        if (!resultat.ok) return reponseHtml(rendre({ erreur: resultat.erreur === "limite" ? "renvoi" : "courriel" }), resultat.erreur === "limite" ? 429 : 400);
      } catch {
        return reponseHtml(rendre({ erreur: "indisponible" }), 503);
      }
      return reponseHtml(rendre({ compte: await stockage.parId(compte.id), succes: "attente" }));
    }
    try {
      if (await stockage.parIdentifiant(nouveau)) return reponseHtml(rendre({ erreur: "pris" }), 409);
      await stockage.changerIdentifiant(compte.id, nouveau);
    } catch (erreur) {
      if (erreur?.code === "UNIQUE" || /unique/i.test(String(erreur?.message || ""))) return reponseHtml(rendre({ erreur: "pris" }), 409);
      return reponseHtml(rendre({ erreur: "indisponible" }), 503);
    }
    await noterCompte(env, compte.id, "courriel_modifie", `${compte.identifiant} → ${nouveau}`);
    const apres = await stockage.parId(compte.id);
    // Les autres sessions tombent (version de session) ; celle-ci reçoit la nouvelle version.
    return reponseHtml(htmlCompteCourriel({ compte: apres, doubleFacteur: active, confirmation: false, succes: "courriel" }), 200, await cookieSessionCompte(env, session, apres));
  }

  if (chemin === "/compte/mot-de-passe") {
    const sel = String(formulaire.get("sel_nouveau") ?? "").trim();
    const nouvelle = String(formulaire.get("empreinte_nouvelle") ?? "").trim().toLowerCase();
    const iterations = Number(formulaire.get("iterations"));
    if (!selValide(sel) || iterations !== ITERATIONS || !/^[0-9a-f]{64}$/.test(nouvelle)) {
      return reponseHtml(rendre({ erreur: "faible" }), 400);
    }
    const passe = await scellerEmpreinte(env, nouvelle);
    if (comparerHmac(passe, compte.passe_hmac)) return reponseHtml(rendre({ erreur: "faible" }), 400);
    await stockage.changerMotDePasse(compte.id, { sel, iterations: ITERATIONS, passe_hmac: passe });
    await noterCompte(env, compte.id, "mot_de_passe_modifie", "Les autres sessions sont fermées");
    await avertirCompte(env, effectuer, compte, "mot_de_passe");
    const apres = await stockage.parId(compte.id);
    return reponseHtml(htmlCompteMotDePasse({ compte: apres, doubleFacteur: active, succes: "mot_de_passe" }), 200, await cookieSessionCompte(env, session, apres));
  }

  // /compte/double-facteur : renouveler les codes de secours, ou désactiver (usager seulement).
  if (action === "renouveler" && active) {
    const { codes, empreintes } = await nouveauxCodesSecours(env);
    await stockage.remplacerCodesSecours(compte.id, JSON.stringify(empreintes));
    await noterCompte(env, compte.id, "codes_secours_renouveles", "");
    return reponseHtml(htmlCompteDoubleFacteur({ compte, active: true, obligatoire: exige, succes: "codes", codes }));
  }
  if (action === "desactiver" && active) {
    if (exige) return reponseHtml(rendre({ erreur: "obligatoire" }), 403);
    await stockage.desactiverTotp(compte.id);
    await noterCompte(env, compte.id, "double_facteur_desactivee", "Gérer votre compte");
    await avertirCompte(env, effectuer, compte, "double_facteur");
    const apres = await stockage.parId(compte.id);
    return reponseHtml(htmlCompteDoubleFacteur({ compte: apres, active: false, obligatoire: exige, succes: "desactivee" }));
  }
  return reponseHtml(rendre({ erreur: "champs" }), 400);
}

async function nouveauxCodesSecours(env) {
  const codes = genererCodesSecours();
  const empreintes = [];
  for (const code of codes) empreintes.push(await empreinteCodeSecours(env, code));
  return { codes, empreintes };
}

// Activité : l’échéance repart de maintenant, sans jamais reculer ni dépasser le plafond.
export function renouvelerSession(session, maintenant = Date.now()) {
  if (!(session.exp - maintenant > 0)) return { ok: false, erreur: "expiree" };
  const plafond = Number.isFinite(session.lim) ? session.lim : Infinity;
  if (!(plafond - maintenant > 0)) return { ok: false, erreur: "plafond" };
  const exp = Math.max(session.exp, Math.min(maintenant + dureeSession(session.espace, session.app === 1) * 1000, plafond));
  return { ok: true, exp };
}

async function sessionActive(request, env) {
  const session = await lireSession(request, env);
  if (!session) return { session: null };
  if (!session.compte) return { session };
  let compte;
  try {
    compte = await creerStockage(env).parId(session.compte);
  } catch {
    return { session: null, indisponible: true };
  }
  if (!compte || compte.statut !== "approuve" || espaceDuRole(compte.role) !== session.espace) {
    return { session: null, revoque: true };
  }
  // Mot de passe ou courriel changé ailleurs : cette session n’est plus la bonne.
  if ((session.v || 0) !== (compte.version_session || 0)) return { session: null, revoque: true };
  // Double authentification exigée mais absente : retour à la connexion, où elle se configure.
  if (doubleFacteurExigee(compte) && !doubleFacteurActive(compte)) return { session: null, revoque: true };
  return { session, compte };
}


async function sessionAdminUnira(request, env) {
  const session = await lireSessionAdmin(request, env);
  if (session?.compte) {
    let titulaire = null;
    try {
      titulaire = await creerStockage(env).parId(session.compte);
    } catch {
      return { interdit: true };
    }
    if (!titulaire || !titulaire.admin || titulaire.statut !== "approuve" || !doubleFacteurActive(titulaire)) {
      return { interdit: true };
    }
    return { session, auteur: titulaire.nom };
  }
  if (session) return { session, auteur: "Accès de secours" };
  const lecture = await sessionActive(request, env);
  if (lecture.session?.compte && lecture.compte?.admin && lecture.compte.statut === "approuve" && doubleFacteurActive(lecture.compte)) {
    return { session: { csrf: "", compte: lecture.compte.id }, auteur: lecture.compte.nom, viaCompte: true };
  }
  return { interdit: true };
}

function reponseCycleInterdite() {
  return reponseJson({ erreur: "interdit" }, 403);
}

async function traiterCycleAdmin(contexte) {
  const { request, env } = contexte;
  if (!adminActif(env)) return reponseCycleInterdite();
  const acces = await sessionAdminUnira(request, env);
  if (acces.interdit) return reponseCycleInterdite();
  const prolonger = async (reponse) => {
    if (acces.session?.csrf) {
      reponse.headers.append("Set-Cookie", await emettreCookieAdmin(env, acces.session.csrf, acces.session.compte ?? null, acces.session.debut));
    }
    return reponse;
  };
  if (request.method === "GET" || request.method === "HEAD") {
    const liste = enrichirDecompte(await lireReglagesCycle(env));
    return prolonger(reponseJson({ organismes: liste }));
  }
  if (request.method !== "POST") {
    return reponseJson({ erreur: "methode" }, 405);
  }
  if (acces.viaCompte || !acces.session?.csrf) return reponseCycleInterdite();
  if (!origineFiable(request)) return reponseCycleInterdite();
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return reponseCycleInterdite();
  }
  const jetonOk = await empreintesEgales(String(formulaire.get("jeton") ?? ""), acces.session.csrf);
  if (!jetonOk) return reponseCycleInterdite();
  const { organisme, reglages } = saisieReglagesCycle(formulaire);
  if (!organisme) return reponseJson({ erreur: "organisme" }, 400);
  const resultat = await enregistrerReglagesCycle(env, organisme, reglages);
  if (!resultat.ok) return reponseJson({ erreur: resultat.erreur || "indisponible" }, 400);
  await noterJournal(env, {
    auteur: acces.auteur,
    categorie: "reglages",
    evenement: "reglages_cycle_modifies",
    sujet: resultat.organisme,
    detail: decrireReglagesCycle(resultat.reglages),
  });
  const [item] = enrichirDecompte([{ organisme: resultat.organisme, ...resultat.reglages }]);
  return prolonger(reponseJson({ ok: true, ...item }));
}

async function traiterAdmin(contexte) {
  const { request, env } = contexte;
  if (!adminActif(env)) {
    return reponseHtml(htmlMessage({
      titre: "Gestion des comptes",
      message: "La gestion des comptes n’est pas encore activée. Un mot de passe d’approbation, distinct de celui de la démonstration, doit être configuré.",
      lien: "/connexion",
      libelleLien: "Retour à la connexion",
    }), 503);
  }
  const url = new URL(request.url);
  const etatAdmin = await etatSessionAdmin(request, env);
  let session = etatAdmin.session;
  // Compte administrateur connecté (double authentification faite à la connexion) : accès sans seconde connexion.
  const lecture = await sessionActive(request, env);
  const compteAdmin = Boolean(lecture.session?.compte && lecture.compte?.admin && doubleFacteurActive(lecture.compte));
  // Ouverte par un compte : elle se ferme avec la session de ce compte (déconnexion, inactivité).
  const compteFerme = Boolean(session?.compte && lecture.compte?.id !== session.compte);
  if ((etatAdmin.expiree || compteFerme) && !compteAdmin) {
    const reponse = redirection(session?.compte || compteFerme ? "/connexion?session=expiree" : "/connexion?acces=admin&session=expiree", null, 303);
    reponse.headers.append("Set-Cookie", enteteCookieAdmin("", 0));
    return reponse;
  }
  if (compteFerme) session = null;
  if (!session) {
    if (compteAdmin) {
      const csrf = versBase64Url(crypto.getRandomValues(new Uint8Array(16)));
      await noterJournal(env, {
        categorie: "connexion",
        evenement: "connexion_reussie",
        sujet: sujetIdentifiable(env, lecture.compte.identifiant),
        detail: "Accès administrateur (compte)",
      });
      return redirection(`/admin${url.search}`, await emettreCookieAdmin(env, csrf, lecture.compte.id), 303);
    }
  }
  // Sans session, l’administration s’ouvre depuis la page de connexion (identifiant + mot de passe).
  if (!session && (request.method === "GET" || request.method === "HEAD")) return redirection("/connexion?acces=admin", null, 303);
  // Session ouverte par un compte : il doit être encore administrateur (rôle retiré, compte révoqué → dehors).
  let auteur = "Accès de secours";
  if (session?.compte) {
    let titulaire = null;
    try {
      titulaire = await creerStockage(env).parId(session.compte);
    } catch {
      return reponseHtml(htmlMessage({ titre: "Comptes indisponibles", message: "Les comptes ne peuvent pas être vérifiés pour le moment. Réessayez dans un instant." }), 503);
    }
    if (!titulaire || !titulaire.admin || titulaire.statut !== "approuve" || !doubleFacteurActive(titulaire)) {
      const reponse = redirection("/connexion?acces=admin", null, 303);
      reponse.headers.append("Set-Cookie", enteteCookieAdmin("", 0));
      return reponse;
    }
    auteur = titulaire.nom;
  }
  // Le sélecteur d’espace (Usager, Intervenant, Administration) suit le compte administrateur.
  const vues = compteAdmin;
  // Chaque requête prolonge la session de 15 minutes, sans dépasser 8 heures depuis l’ouverture.
  const prolonger = async (reponse) => {
    reponse.headers.append("Set-Cookie", await emettreCookieAdmin(env, session.csrf, session.compte ?? null, session.debut));
    return reponse;
  };
  if ((request.method === "GET" || request.method === "HEAD") && url.searchParams.get("onglet") === "audit" && url.searchParams.get("format") === "csv") {
    return prolonger(await exporterAudit(env, url));
  }
  if ((request.method === "GET" || request.method === "HEAD") && url.searchParams.get("onglet") === "appareils" && url.searchParams.get("format") === "csv") {
    return prolonger(await exporterAppareils(env, url));
  }
  if (request.method === "GET" || request.method === "HEAD") return prolonger(await renduAdmin(env, session, url, { vues }));
  if (request.method !== "POST") {
    return reponseHtml(htmlMessage({ titre: "Méthode refusée", message: "Cette action n’est pas disponible." }), 405);
  }
  if (!origineFiable(request)) return pageAdminRefusee();
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return renduAdmin(env, session, url, { erreur: "identifiants" });
  }
  if (!session) return redirection("/connexion?acces=admin", null, 303);
  const jetonOk = await empreintesEgales(String(formulaire.get("jeton") ?? ""), session.csrf);
  if (!jetonOk) return pageAdminRefusee();
  if (String(formulaire.get("action") ?? "") === "deconnexion") return deconnexionAdmin();
  if (String(formulaire.get("action") ?? "") === "revoquer_appareil") {
    const id = String(formulaire.get("id") ?? "");
    const existe = (await listerAppareils(env, { tous: true })).some((a) => a.id === id);
    if (!existe) return prolonger(await renduAdmin(env, session, new URL("/admin?onglet=appareils", url.origin), { statut: 404 }));
    await revoquerAppareil(env, id, `admin : ${auteur || "administration"}`, { motif: "par l’administration" });
    return prolonger(redirection("/admin?onglet=appareils&avis=appareil_revoque", null, 303));
  }
  const resultat = await appliquerActionAdmin(env, formulaire, {
    origine: url.origin,
    genererJeton: genererJetonAcces,
    auteur,
    effectuer: typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch,
  });
  if (resultat.erreursChamps) return prolonger(await renduAdmin(env, session, url, { ...resultat, statut: 400, vues }));
  if (resultat.lienCree || resultat.erreur || resultat.reinitialise || resultat.supprime) {
    const statut = resultat.erreur && resultat.erreur !== "indisponible" ? 400 : 200;
    // Action sur un compte : le résultat (code de comptoir, lien, erreur) s’affiche sur sa fiche.
    const idFormulaire = String(formulaire.get("id") ?? "");
    const fiche = resultat.fiche || (resultat.onglet === "comptes" && !resultat.supprime && idFormulaire ? idFormulaire : "");
    return prolonger(await renduAdmin(env, session, url, { ...resultat, fiche, statut, vues }));
  }
  const onglet = ["comptes", "liens", "journal", "audit", "appareils", "reglages", "signalements"].includes(resultat.onglet) ? resultat.onglet : "comptes";
  // Retour à la page d’où vient l’action (filtres, page, fiche), avec un avis de résultat.
  const retourBrut = String(formulaire.get("retour") ?? "");
  const retour = /^\/admin\?[^#\s]{0,600}$/.test(retourBrut) ? new URL(retourBrut, url.origin) : new URL(`/admin?onglet=${onglet}`, url.origin);
  for (const cle of ["avis", "op", "faits", "ignores", "echecs"]) retour.searchParams.delete(cle);
  if (resultat.groupe) {
    const g = resultat.groupe;
    for (const [cle, valeur] of [["avis", "groupe"], ["op", g.operation], ["faits", g.faits], ["ignores", g.ignores], ["echecs", g.echecs]]) retour.searchParams.set(cle, String(valeur));
    // Supprimés : la page courante peut ne plus exister ; le rendu ramène à la dernière.
  } else if (Number.isInteger(resultat.purge)) {
    retour.searchParams.set("avis", "purge");
    retour.searchParams.set("faits", String(resultat.purge));
  } else if (resultat.modifie === "fait" || resultat.modifie === "courriel") {
    retour.searchParams.set("avis", resultat.modifie === "courriel" ? "courriel" : "modifie");
  }
  // Réglages : on revient sur l’organisme qu’on venait d’enregistrer.
  retour.searchParams.delete("organisme");
  const organisme = onglet === "reglages" && resultat.organisme ? `${retour.search ? "&" : "?"}organisme=${encodeURIComponent(resultat.organisme)}` : "";
  return prolonger(redirection(`${retour.pathname}${retour.search}${organisme}`, null, 303));
}

async function reponseReglagesDemo(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return reponseJson({ erreur: "Méthode refusée." }, 405);
  }
  const lecture = await sessionActive(request, env);
  if (lecture.indisponible) return reponseJson({ erreur: "Comptes indisponibles." }, 503);
  if (!lecture.session) return reponseJson({ erreur: "Connexion requise." }, 401);
  const reglages = await lireReglages(env);
  return reponseJson(reglagesPublics(reglages));
}

async function traiterSignalement(request, env, chemin) {
  if (request.method !== "POST") return reponseJson({ erreur: "Méthode refusée." }, 405);
  const lecture = await sessionActive(request, env);
  if (lecture.indisponible) return reponseJson({ erreur: "Comptes indisponibles." }, 503);
  if (!lecture.session) return reponseJson({ erreur: "Connexion requise." }, 401);
  if (!origineFiable(request)) return reponseJson({ erreur: "Origine refusée." }, 403);
  // Chaque signalement peut porter une image : limites de débit et de taille. L’usager est déjà
  // connecté ; l’antirobot de la connexion n’ajouterait rien ici.
  const limiteur = creerLimiteur(env);
  if (await limiteur.sature("signalement", request)) return reponseJson({ erreur: "Trop de signalements. Réessayez plus tard." }, 429);
  const annonce = Number(request.headers.get("Content-Length") ?? 0);
  if (annonce > CORPS_OCTETS_MAX) return reponseJson({ erreur: "Signalement trop volumineux." }, 413);
  let corps;
  try {
    const texte = await request.text();
    if (texte.length > CORPS_OCTETS_MAX) return reponseJson({ erreur: "Signalement trop volumineux." }, 413);
    corps = JSON.parse(texte);
  } catch {
    return reponseJson({ erreur: "Message illisible." }, 400);
  }
  if (!corps || typeof corps !== "object" || Array.isArray(corps)) return reponseJson({ erreur: "Message illisible." }, 400);
  await limiteur.noter("signalement", request);
  const genre = chemin === "/api/suggestions" ? "autre" : "bogue";
  const resultat = await traiterBillet(env, { ...corps, genre });
  if (!resultat.ok) return reponseJson({ erreur: "Le signalement est incomplet." }, 400);
  return reponseJson({ ok: true });
}

// Image jointe à un signalement : réservée à la session d’administration.
async function traiterCaptureAdmin(contexte) {
  const { request, env } = contexte;
  if (request.method !== "GET" && request.method !== "HEAD") return reponseJson({ erreur: "Méthode refusée." }, 405);
  if (!adminActif(env)) return reponseJson({ erreur: "Administration indisponible." }, 503);
  const session = await lireSessionAdmin(request, env);
  if (!session) return reponseJson({ erreur: "Connexion requise." }, 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const capture = await lireCapture(env, id);
  if (!capture) return reponseJson({ erreur: "Capture introuvable." }, 404);
  const binaire = Uint8Array.from(atob(capture.base64), (c) => c.charCodeAt(0));
  return new Response(request.method === "HEAD" ? null : binaire, {
    status: 200,
    headers: entetes({
      "Content-Type": capture.type === "image/webp" ? "image/webp" : "image/jpeg",
      "Content-Security-Policy": "default-src 'none'",
      "Content-Disposition": "inline; filename=\"capture.jpg\"",
    }),
  });
}

function pageAdminRefusee() {
  return reponseHtml(htmlMessage({
    titre: "Session expirée",
    message: "La session d’administration a expiré ou la page d’origine ne correspond pas. Reconnectez-vous.",
    lien: "/admin",
    libelleLien: "Revenir à l’espace d’administration",
  }), 403);
}

function ongletDemande(url, impose) {
  const valeur = impose || url.searchParams.get("onglet") || "comptes";
  return ["comptes", "liens", "journal", "audit", "appareils", "reglages", "signalements"].includes(valeur) ? valeur : "comptes";
}

function filtresAppareils(parametres) {
  const jour = (texte, finDeJour) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texte ?? ""));
    if (!m) return { texte: "", valeur: NaN };
    // Jour en heure du Québec (America/Toronto) : le décalage (−5 h ou −4 h) est lu à midi ce jour-là.
    const midi = new Date(`${m[0]}T12:00:00Z`);
    const zone = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", timeZoneName: "shortOffset" }).formatToParts(midi).find((p) => p.type === "timeZoneName")?.value ?? "GMT-5";
    const heures = Number((/GMT([+-]\d+)/.exec(zone) ?? [])[1] ?? -5);
    const debut = Date.parse(`${m[0]}T00:00:00Z`) - heures * 3600 * 1000;
    return { texte: m[0], valeur: Number.isFinite(debut) ? (finDeJour ? debut + 24 * 3600 * 1000 - 1 : debut) : NaN };
  };
  const du = jour(parametres.get("du"), false);
  const au = jour(parametres.get("au"), true);
  const compte = String(parametres.get("compte") ?? "").trim().slice(0, 80);
  return {
    evenement: String(parametres.get("evenement") ?? ""),
    compte: /^[A-Za-z0-9-]{0,80}$/.test(compte) ? compte : "",
    duTexte: du.texte,
    auTexte: au.texte,
    depuis: du.valeur,
    jusqua: au.valeur,
  };
}

async function exporterAppareils(env, url) {
  const f = filtresAppareils(url.searchParams);
  const entrees = await lireJournalAppareils(env, f, { limite: 5000 });
  let noms = new Map();
  try {
    noms = new Map((await creerStockage(env).lister()).map((c) => [c.id, c.nom]));
  } catch {
    // Sans les noms, le CSV garde les identifiants.
  }
  const jour = new Date().toISOString().slice(0, 10);
  return new Response(csvJournalAppareils(entrees, noms), {
    status: 200,
    headers: entetes({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="appareils-unira-${jour}.csv"`,
    }),
  });
}

/* Export CSV de l’audit, avec les filtres de la page. Ouvrable dans un tableur, sans formule exécutée. */
async function exporterAudit(env, url) {
  const resultat = await lireAudit(env, url.searchParams, { tout: true });
  if (resultat.erreur) return reponseHtml(htmlMessage({ titre: "Audit indisponible", message: "Le journal d’audit ne peut pas être lu pour le moment. Réessayez dans un instant.", lien: "/admin?onglet=audit", libelleLien: "Réessayer" }), 503);
  const jour = new Date().toISOString().slice(0, 10);
  return new Response(auditEnCsv(resultat.lignes), {
    status: 200,
    headers: entetes({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="audit-unira-${jour}.csv"`,
    }),
  });
}

// En production (Pages), le cycle de vie passe au plus une fois l’heure par isolat, après la réponse.
const DERNIER_CYCLE = { quand: 0 };
function planifierCycle(contexte, origine) {
  const env = contexte.env ?? {};
  if (!(env.CF_PAGES === "1" || env.CF_PAGES === 1) || typeof contexte.waitUntil !== "function") return;
  const maintenant = Date.now();
  if (maintenant - DERNIER_CYCLE.quand < 60 * 60 * 1000) return;
  DERNIER_CYCLE.quand = maintenant;
  const effectuer = typeof contexte.fetch === "function" ? contexte.fetch : globalThis.fetch;
  contexte.waitUntil(balayerComptes(env, { origine, effectuer, maintenant }).catch(() => {}));
}

async function renduAdmin(env, session, url, extra = {}) {
  const erreur = extra.erreur || "";
  if (!session) {
    const statut = extra.statut || (erreur === "limite" ? 429 : erreur ? 401 : 200);
    return reponseHtml(htmlEspaceAdmin({ erreur }), statut);
  }
  const onglet = ongletDemande(url, extra.onglet);
  const categorie = ["compte", "connexion", "lien", "reglages", "signalement"].includes(url.searchParams.get("categorie"))
    ? url.searchParams.get("categorie")
    : "";
  let comptes = [];
  let comptesIndisponibles = false;
  // Le cycle de vie s’applique avant d’afficher la liste : elle montre toujours l’état réel.
  try { await balayerComptes(env, { origine: url.origin, effectuer: extra.effectuer }); } catch { /* le balayage reprendra */ }
  try {
    comptes = await creerStockage(env).lister();
  } catch {
    comptesIndisponibles = true;
  }
  const audit = onglet === "audit" ? await lireAudit(env, url.searchParams) : null;
  let appareils = null;
  if (onglet === "appareils") {
    const f = filtresAppareils(url.searchParams);
    const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
    try {
      await purgerJournalAppareils(env);
      appareils = {
        appareils: await listerAppareils(env, { tous: true }),
        journal: await lireJournalAppareils(env, f, { limite: JOURNAL_APPAREILS_PAR_PAGE, decalage: (page - 1) * JOURNAL_APPAREILS_PAR_PAGE }),
        filtres: f,
        page,
        confirmer: String(url.searchParams.get("revoquer") ?? ""),
        avis: String(url.searchParams.get("avis") ?? ""),
        maintenant: Date.now(),
        noms: new Map(comptes.map((c) => [c.id, c.nom])),
      };
    } catch {
      appareils = { erreur: true };
    }
  }
  // Volet Comptes : une fiche (?compte=), sinon le tableau paginé et trié côté serveur.
  let tableau = null;
  let fiche = null;
  if (onglet === "comptes" && !comptesIndisponibles) {
    const ficheId = extra.supprime ? "" : String(extra.fiche || url.searchParams.get("compte") || "");
    try {
      const stockage = creerStockage(env);
      if (ficheId) {
        const compte = /^[A-Za-z0-9-]{8,80}$/.test(ficheId) ? await stockage.parId(ficheId) : null;
        fiche = compte ? { compte, journal: await lireCompte(env, compte.id, 20) } : { introuvable: true };
      } else {
        const criteres = criteresComptes(url.searchParams);
        const options = { exclureAttente: !criteres.statut };
        let resultat = await stockage.chercher(criteres, options);
        const pages = Math.max(1, Math.ceil(resultat.total / COMPTES_PAR_PAGE));
        if (criteres.page > pages) {
          criteres.page = pages;
          resultat = await stockage.chercher(criteres, options);
        }
        tableau = { ...resultat, criteres, pages };
      }
    } catch {
      comptesIndisponibles = true;
    }
  }
  const p = url.searchParams;
  const tableauLiens = onglet === "liens" ? await chercherLiens(env, criteresLiens(p)) : null;
  const tableauSignalements = onglet === "signalements" ? await chercherSignalements(env, criteresSignalements(p)) : null;
  const avis = ["groupe", "modifie", "courriel", "purge"].includes(p.get("avis"))
    ? { code: p.get("avis"), operation: p.get("op") || "", faits: Number(p.get("faits")) || 0, ignores: Number(p.get("ignores")) || 0, echecs: Number(p.get("echecs")) || 0 }
    : null;
  const [liens, journal, reglages, mode, signalements, liensCourriel, cycleBrut, billets] = await Promise.all([
    lireLiens(env),
    lireJournal(env, onglet === "journal" ? categorie : ""),
    lireReglages(env),
    modeStockageAdmin(env),
    lireSignalements(env),
    // Liens gardés seulement en mode démo ou quand le service a refusé l’envoi.
    liensDemoParCompte(env),
    lireReglagesCycle(env),
    onglet === "journal" ? listerBilletsSupport(env) : Promise.resolve([]),
  ]);
  const cycle = enrichirDecompte(cycleBrut);
  const statut = extra.statut || 200;
  return reponseHtml(htmlEspaceAdmin({
    session,
    erreur,
    onglet,
    comptes,
    liens,
    journal,
    signalements,
    billets,
    reglages,
    filtre: {
      q: url.searchParams.get("q") || "",
      statut: url.searchParams.get("statut") || "",
    },
    lienCree: extra.lienCree || null,
    tableauLiens,
    tableauSignalements,
    succes: extra.reinitialise || (extra.supprime ? "supprime" : ""),
    codeComptoir: extra.codeComptoir || "",
    audit,
    appareils,
    tableau,
    fiche,
    avis,
    erreursChamps: extra.erreursChamps || null,
    saisie: extra.saisie || null,
    mode,
    comptesIndisponibles,
    liensCourriel,
    categorie: onglet === "journal" ? categorie : "",
    vues: Boolean(extra.vues),
    cycle,
    organismeCourant: url.searchParams.get("organisme") || "",
  }), statut);
}

// Compte administrateur : ADMIN_USER + ADMIN_PASS (secrets du serveur). Une seule porte :
// la page de connexion, avec l’antirobot et les limites d’essais.
export function compteAdminConfigure(env) {
  return adminActif(env) && Boolean(String(env?.ADMIN_USER ?? "").trim());
}

async function connecterAdminDepuisConnexion(request, env, { identifiant, motDePasse, limiteur, sujetCompte, page }) {
  if (!compteAdminConfigure(env)) return page({ statut: 503, erreur: "admin-inactif", espace: "admin" });
  if (await limiteur.sature("admin", request)) return page({ statut: 429, erreur: "limite", espace: "admin" });
  const identifiantOk = await empreintesEgales(identifiant.trim(), String(env.ADMIN_USER).trim());
  const motOk = await empreintesEgales(motDePasse, env.ADMIN_PASS);
  const estDemo = await empreintesEgales(motDePasse, env.DEMO_PASS);
  if (identifiantOk && motOk && !estDemo) {
    await noterJournal(env, {
      categorie: "connexion",
      evenement: "connexion_reussie",
      sujet: "Administration",
      detail: "Accès administrateur",
    });
    const csrf = versBase64Url(crypto.getRandomValues(new Uint8Array(16)));
    return redirection("/admin", await emettreCookieAdmin(env, csrf), 303);
  }
  await limiteur.noter("admin", request);
  await limiteur.noter("connexion", request);
  await limiteur.noterPour("compte", request, sujetCompte);
  await noterJournal(env, {
    categorie: "connexion",
    evenement: "connexion_echouee",
    sujet: "Administration",
    detail: "Identifiant ou mot de passe administrateur refusé",
  });
  return page({ statut: 401, erreur: "identifiants", espace: "admin" });
}

function deconnexionAdmin() {
  const headers = entetes({ Location: "/admin" });
  headers.set("Set-Cookie", enteteCookieAdmin("", 0));
  return new Response(null, { status: 303, headers });
}

async function empreintesEgales(saisi, attendu) {
  const gauche = await empreinte(saisi);
  const droite = await empreinte(attendu);
  return identique(gauche, droite);
}

async function empreinte(valeur) {
  const octets = new TextEncoder().encode(String(valeur));
  return new Uint8Array(await crypto.subtle.digest("SHA-256", octets));
}

function identique(gauche, droite) {
  const longueur = Math.max(gauche.length, droite.length);
  let difference = gauche.length === droite.length ? 0 : 1;
  for (let i = 0; i < longueur; i += 1) {
    difference |= (gauche[i] ?? 0) ^ (droite[i] ?? 0);
  }
  return difference === 0;
}

async function cleSession(env) {
  const fourni = String(env.SESSION_SECRET ?? "").trim();
  if (fourni) return new TextEncoder().encode(fourni);
  const cle = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(CONTEXTE_HMAC),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(String(env.DEMO_PASS)));
  return new Uint8Array(signature);
}

async function signer(cleBrute, texte) {
  const cle = await crypto.subtle.importKey(
    "raw",
    cleBrute,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(texte)));
}

async function emettreCookie(env, espace, session = null, compte = null, appli = false, version = 0) {
  const maintenant = Date.now();
  const exp = session?.exp ?? (maintenant + dureeSession(espace, appli) * 1000);
  const maxAge = session?.maxAge ?? dureeSession(espace, appli);
  const chargeUtile = { exp, espace };
  if (compte) {
    chargeUtile.compte = compte;
    // Version de session du compte : un changement de courriel ou de mot de passe invalide les autres sessions.
    chargeUtile.v = Number.isInteger(version) ? version : 0;
  }
  if (appli) chargeUtile.app = 1;
  // Toute session a un plafond absolu, posé à la connexion et gardé ensuite.
  chargeUtile.lim = Number.isFinite(session?.lim) ? session.lim : maintenant + plafondSession(espace) * 1000;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify(chargeUtile)));
  const signature = versBase64Url(await signer(await cleSession(env), charge));
  return enteteCookie(`${charge}.${signature}`, maxAge);
}

export function expirationSession(expirationLien, maintenant = Date.now(), espace = "membre") {
  const exp = Math.min(maintenant + dureeSession(espace) * 1000, expirationLien);
  // lim : l’activité ne mène jamais au-delà du lien d’accès ni du plafond de l’espace.
  const lim = Math.min(expirationLien, maintenant + plafondSession(espace) * 1000);
  return { exp, maxAge: Math.floor((exp - maintenant) / 1000), lim };
}

export async function genererJetonAcces(env, {
  heures = DUREE_LIEN_DEFAUT_HEURES,
  espace = "membre",
  maintenant = Date.now(),
  nonce,
  jti,
} = {}) {
  if (espace !== "membre" && espace !== "intervenant") throw new Error("Espace inconnu.");
  if (nonce != null && (typeof nonce !== "string" || nonce.length < 8 || nonce.length > 128)) {
    throw new Error("Identifiant invalide.");
  }
  if (jti != null && (typeof jti !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(jti))) {
    throw new Error("Identifiant invalide.");
  }
  if (!Number.isFinite(heures) || heures <= 0) throw new Error("Durée invalide.");
  const dureeMs = Math.round(heures * 60 * 60 * 1000);
  if (dureeMs < 1000 || dureeMs > DUREE_LIEN_MAX_MS) throw new Error("Durée invalide.");
  const identifiant = nonce ?? versBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const expiration = maintenant + dureeMs;
  const chargeUtile = { exp: expiration, n: identifiant, espace };
  if (jti) chargeUtile.jti = jti;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify(chargeUtile)));
  const signature = versBase64Url(await signer(await cleSession(env), `${CONTEXTE_LIEN}.${charge}`));
  return { jeton: `${charge}.${signature}`, expiration, espace };
}

export async function verifierJetonAcces(jeton, env, maintenant = Date.now()) {
  if (typeof jeton !== "string" || jeton.length < 16 || jeton.length > 2000) return null;
  const point = jeton.lastIndexOf(".");
  const forme = point > 0 && point < jeton.length - 1;
  const charge = forme ? jeton.slice(0, point) : jeton;
  let signatureRecue = new Uint8Array();
  if (forme) {
    try {
      signatureRecue = depuisBase64Url(jeton.slice(point + 1));
    } catch {
      signatureRecue = new Uint8Array();
    }
  }
  const attendue = await signer(await cleSession(env), `${CONTEXTE_LIEN}.${charge}`);
  const signatureOk = identique(signatureRecue, attendue);
  if (!forme || !signatureOk) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.n !== "string" || donnees.n.length < 8 || donnees.n.length > 128) return null;
  if (donnees.espace != null && donnees.espace !== "membre" && donnees.espace !== "intervenant") return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= maintenant) return null;
  if (donnees.jti != null && (typeof donnees.jti !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(donnees.jti))) {
    return null;
  }
  if (donnees.jti && !(await autoriserLien(env, donnees.jti, maintenant))) return null;
  return {
    expiration: donnees.exp,
    espace: donnees.espace === "intervenant" ? "intervenant" : "membre",
    nonce: donnees.n,
    jti: donnees.jti || null,
  };
}

async function lireSession(request, env) {
  const valeur = lireCookie(request, NOM_COOKIE);
  if (!valeur || !valeur.includes(".")) return null;
  const point = valeur.lastIndexOf(".");
  const charge = valeur.slice(0, point);
  const signature = valeur.slice(point + 1);
  let signatureRecue;
  try {
    signatureRecue = depuisBase64Url(signature);
  } catch {
    return null;
  }
  const attendue = await signer(await cleSession(env), charge);
  if (!identique(signatureRecue, attendue)) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || (donnees.espace !== "membre" && donnees.espace !== "intervenant")) return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= Date.now()) return null;
  if (donnees.lim != null && !Number.isFinite(donnees.lim)) return null;
  if (donnees.app != null && donnees.app !== 1) return null;
  if (donnees.v != null && !Number.isInteger(donnees.v)) return null;
  if (donnees.compte != null && (typeof donnees.compte !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(donnees.compte))) {
    return null;
  }
  return donnees;
}

function lireCookie(request, nom) {
  const brut = request.headers.get("Cookie") || "";
  for (const morceau of brut.split(";")) {
    const [cle, ...reste] = morceau.trim().split("=");
    if (cle === nom) return reste.join("=");
  }
  return "";
}

function enteteCookie(valeur, maxAge) {
  return `${NOM_COOKIE}=${valeur}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function versBase64Url(octets) {
  let binaire = "";
  for (const octet of octets) binaire += String.fromCharCode(octet);
  return btoa(binaire).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function depuisBase64Url(texte) {
  const remplissage = texte.length % 4 === 0 ? "" : "=".repeat(4 - (texte.length % 4));
  const binaire = atob(texte.replaceAll("-", "+").replaceAll("_", "/") + remplissage);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);
  return octets;
}

// En-têtes communs à toutes les réponses : aucun référent, aucun cache, aucune indexation,
// HTTPS imposé, API du navigateur inutiles refusées.
function appliquerEntetesCommuns(headers) {
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Strict-Transport-Security", HSTS);
  headers.set("Permissions-Policy", PERMISSIONS);
  return headers;
}

function entetes(supplémentaires = {}) {
  return appliquerEntetesCommuns(new Headers(supplémentaires));
}

function redirection(lieu, cookie, statut = 303) {
  const headers = entetes({ Location: lieu });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(null, { status: statut, headers });
}

function reponseDeconnexion(tout = false) {
  const headers = entetes({ Location: "/connexion" });
  headers.append("Set-Cookie", enteteCookie("", 0));
  if (tout) headers.append("Set-Cookie", enteteCookieAppareil("", 0));
  return new Response(null, { status: 303, headers });
}

function pageNonConfiguree() {
  const html = `<!doctype html><html lang="fr-CA"><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Accès de démonstration non configuré</title><body><p>Accès de démonstration non configuré.</p></body></html>`;
  return new Response(html, {
    status: 503,
    headers: entetes({ "Content-Type": "text/html; charset=utf-8" }),
  });
}

function reponseHtml(html, statut = 200, cookie = null) {
  const headers = entetes({
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": CSP,
  });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(html, { status: statut, headers });
}

function reponseJson(donnees, statut = 200) {
  return new Response(JSON.stringify(donnees), {
    status: statut,
    headers: entetes({ "Content-Type": "application/json; charset=utf-8" }),
  });
}

/* Le gabarit servi ici garde « Autres types de connexion »
   et « Normes, sécurité et licences libres ». */
function pageConnexion({
  statut = 200,
  erreur = false,
  espace = "membre",
  lienInvalide = false,
  sessionExpiree = false,
  vue = "connexion",
  valeurs,
  demandeEnregistree = false,
  origine = "",
  inscriptionsOuvertes = true,
  cookie = null,
  appli = false,
  avisNip = "",
  nipDisponible = false,
  renvoiCourriel = false,
  avisRenvoi = "",
} = {}) {
  const code = erreur === true ? "identifiants" : (erreur || "");
  return reponseHtml(htmlConnexion({
    erreur: code,
    espace,
    lienInvalide,
    sessionExpiree,
    vue,
    valeurs,
    demandeEnregistree,
    origine,
    inscriptionsOuvertes,
    appli,
    avisNip,
    nipDisponible,
    renvoiCourriel,
    avisRenvoi,
  }), statut, cookie);
}

async function cleAdmin(env) {
  // Avec SESSION_SECRET : la clé dépend d’un secret fort que personne d’autre ne connaît. Sans lui (milieu
  // d’essai), elle ne dépend que d’ADMIN_PASS : un cookie observé permettrait alors de deviner ce mot de passe
  // hors ligne. Dans les deux cas, changer ADMIN_PASS ferme les sessions ouvertes.
  const secret = String(env.SESSION_SECRET ?? "").trim();
  const cle = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret || "unira-admin-session-v1"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const message = secret ? `unira-admin-session-v2:${String(env.ADMIN_PASS)}` : String(env.ADMIN_PASS);
  const signature = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(message));
  return new Uint8Array(signature);
}

function enteteCookieAdmin(valeur, maxAge) {
  return `${NOM_COOKIE_ADMIN}=${valeur}; HttpOnly; Secure; SameSite=Lax; Path=/admin; Max-Age=${maxAge}`;
}

async function emettreCookieAdmin(env, csrf, compte = null, debut = Date.now()) {
  const exp = Math.min(debut + DUREE_ADMIN * 1000, Date.now() + INACTIVITE_ADMIN * 1000);
  // compte : l’administrateur connecté par son propre compte, pour attribuer ses actions au journal.
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify(compte ? { exp, debut, csrf, compte } : { exp, debut, csrf })));
  const signature = versBase64Url(await signer(await cleAdmin(env), charge));
  return enteteCookieAdmin(`${charge}.${signature}`, DUREE_ADMIN);
}

async function lireSessionAdmin(request, env) {
  return (await etatSessionAdmin(request, env)).session;
}

/* Session d’administration : { session } valide, ou { expiree: true } si le cookie est authentique mais échu. */
async function etatSessionAdmin(request, env) {
  const brute = await lireChargeAdmin(request, env);
  if (!brute) return { session: null, expiree: false };
  if (!Number.isFinite(brute.exp) || brute.exp <= Date.now()) return { session: null, expiree: true };
  if (!Number.isFinite(brute.debut)) brute.debut = brute.exp - DUREE_ADMIN * 1000;
  return { session: brute, expiree: false };
}

async function lireChargeAdmin(request, env) {
  const valeur = lireCookie(request, NOM_COOKIE_ADMIN);
  if (!valeur || !valeur.includes(".")) return null;
  const point = valeur.lastIndexOf(".");
  const charge = valeur.slice(0, point);
  let signatureRecue;
  try {
    signatureRecue = depuisBase64Url(valeur.slice(point + 1));
  } catch {
    return null;
  }
  const attendue = await signer(await cleAdmin(env), charge);
  if (!identique(signatureRecue, attendue)) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.csrf !== "string" || donnees.csrf.length < 8) return null;
  return donnees;
}

async function empreinteScript(texte) {
  const octets = new TextEncoder().encode(texte);
  const condense = new Uint8Array(await crypto.subtle.digest("SHA-256", octets));
  let binaire = "";
  for (const octet of condense) binaire += String.fromCharCode(octet);
  return `'sha256-${btoa(binaire)}'`;
}

// Scripts en ligne exécutables d’une page : ni src, ni bloc de données (type autre que JavaScript).
export async function politiqueApplication(html) {
  const empreintes = new Set();
  for (const trouvaille of String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attributs = trouvaille[1];
    if (/\bsrc\s*=/i.test(attributs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attributs)?.[1]?.toLowerCase();
    if (type && type !== "text/javascript" && type !== "module") continue;
    empreintes.add(await empreinteScript(trouvaille[2]));
  }
  return [`script-src 'self'${[...empreintes].map((e) => ` ${e}`).join("")}`, ...CSP_APPLICATION_BASE].join("; ");
}

async function proteger(reponse) {
  const headers = appliquerEntetesCommuns(new Headers(reponse.headers));
  // Pages la rend lisible depuis n’importe quel site ; aucun besoin ici, tout est du même domaine.
  headers.delete("Access-Control-Allow-Origin");
  const type = headers.get("Content-Type") || "";
  if (/text\/html/i.test(type) && !headers.has("Content-Security-Policy")) {
    const html = await reponse.text();
    headers.set("Content-Security-Policy", await politiqueApplication(html));
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.delete("Content-Length");
    return new Response(html, { status: reponse.status, statusText: reponse.statusText, headers });
  }
  return new Response(reponse.body, { status: reponse.status, statusText: reponse.statusText, headers });
}
