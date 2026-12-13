/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Session fermée après un temps SANS ACTIVITÉ : côté usager, 3 minutes dans un navigateur (ce peut
   être un ordinateur public) et 5 minutes dans l’application installée (son propre téléphone,
   NIP) ; 15 minutes côté intervenant. Toucher, cliquer ou taper la renouvelle. Pause pendant un
   appel ; pendant la rédaction d’un message seulement dans l’application (au plus 30 minutes sans
   frappe) : sur un poste public, un message à moitié écrit ne doit pas garder la session ouverte.
   Un plafond absolu ferme la session quoi qu’il arrive (4 h usager, 10 h intervenant).
   Pratiques retenues (sécurité et bien-être) :
   - aucun compte à rebours visible en temps normal : un minuteur affiché crée de l’anxiété et fait
     croire à une limite pour finir la tâche (recherche du Home Office britannique) ;
   - un avertissement calme, 30 secondes avant (au moins 20 s exigées par WCAG 2.2.1), sans rouge
     ni clignotement, avec une seule action simple pour rester connecté (pas de mot de passe) ;
   - le travail en cours est gardé, et le message le dit.
   Sur Cloudflare Pages, le serveur fait foi (/session, /session/activite) : le cookie expire de
   lui-même si l’onglet se tait. En copie locale, sans serveur, le minuteur reste une démonstration. */

export const DUREE_MS = 3 * 60 * 1000;
export const DUREE_APPLI_MS = 5 * 60 * 1000;
export const DUREE_INTERVENANT_MS = 15 * 60 * 1000;
export const PLAFOND_MS = 4 * 60 * 60 * 1000;
export const PLAFOND_INTERVENANT_MS = 10 * 60 * 60 * 1000;
// Au plus une requête d’activité toutes les 15 s : le serveur ne retarde jamais de plus de 15 s sur
// le navigateur, donc l’avertissement (30 s avant) s’ouvre toujours avant la fermeture serveur.
export const INTERVALLE_ACTIVITE_MS = 15 * 1000;
// Rédaction : la pause tient tant qu’on a tapé dans les 30 dernières minutes.
export const PAUSE_REDACTION_MAX_MS = 30 * 60 * 1000;
// Numérisation par le téléphone : la pause tient tant que la fenêtre est ouverte, au plus 10 minutes
// sans activité (un poste public laissé sur le code QR ne reste pas ouvert indéfiniment).
export const PAUSE_NUMERISATION_MAX_MS = 10 * 60 * 1000;
// L’avertissement s’ouvre 30 secondes avant la fermeture : assez pour réagir (WCAG 2.2.1 : au
// moins 20 s), assez court pour qu’un écran laissé ouvert ne reste pas exposé. L’écran est masqué
// dès l’ouverture de l’avertissement.
export const SEUIL_AVERTIR_MS = 30 * 1000;
export const SEUIL_URGENT_MS = 10 * 1000;
export const CLE_EXPIRATION_LOCALE = "unira-session-exp";
export const CLE_PLAFOND_LOCAL = "unira-session-lim";
export const URL_EXPIREE = "/connexion?session=expiree";
// Pas « scroll » : un défilement automatique (texte qui défile) compterait comme une présence.
const EVENEMENTS_ACTIVITE = ["pointerdown", "keydown", "wheel", "touchstart", "input"];

// La durée suit l’espace ouvert à la connexion : basculer de vue ne l’allonge pas.
export function dureeEspace(espace, appli = false) {
  if (espace === "intervenant") return DUREE_INTERVENANT_MS;
  return appli ? DUREE_APPLI_MS : DUREE_MS;
}

/**
 * Durée appliquée : la plus courte entre celle du compte (serveur) et celle de l’espace affiché.
 * Un compte d’intervenant (15 min) qui regarde l’espace Usager se ferme comme un usager (3 min) ;
 * revenir à l’espace Intervenant ne dépasse jamais la durée du compte.
 */
export function dureeEffective(dureeServeur, espace, appli = false) {
  const vue = dureeEspace(espace, appli);
  return Number.isFinite(dureeServeur) && dureeServeur > 0 ? Math.min(dureeServeur, vue) : vue;
}

function estAppli() {
  try { return document.documentElement.classList.contains("appli"); } catch { return false; }
}

export function plafondEspace(espace) {
  return espace === "intervenant" ? PLAFOND_INTERVENANT_MS : PLAFOND_MS;
}

export function espaceDepuisAdresse(hash) {
  return /^#\/intervenant\//.test(String(hash || "")) ? "intervenant" : "membre";
}

export function etatMinuteur(exp, maintenant) {
  const restant = Math.max(0, Math.round(Number(exp) - Number(maintenant)) || 0);
  return {
    restant,
    expire: restant <= 0,
    avertir: restant > 0 && restant <= SEUIL_AVERTIR_MS,
    urgent: restant > 0 && restant <= SEUIL_URGENT_MS,
  };
}

/** Échéance d’inactivité : la dernière activité plus la durée, jamais au-delà du plafond. */
export function echeanceInactivite(derniereActivite, duree, lim = Infinity) {
  return Math.min(Number(derniereActivite) + Number(duree), Number.isFinite(lim) ? lim : Infinity);
}

/** Faut-il prévenir le serveur ? Seulement si son échéance a pris plus d’une minute de retard. */
export function doitSignalerActivite(expServeur, maintenant, duree) {
  return Number(expServeur) < Number(maintenant) + Number(duree) - INTERVALLE_ACTIVITE_MS;
}

/**
 * Pause : « appel » tient tout l’appel ; « redaction » tient tant qu’on a tapé dans les 30 dernières
 * minutes ; « numerisation » tient pendant la prise de photo avec le téléphone, au plus 10 minutes
 * sans activité. Le plafond absolu s’applique toujours.
 */
export function pauseActive(raison, derniereActivite, maintenant, appli = true) {
  if (raison === "appel") return true;
  // Rédaction : seulement dans l’application installée (son propre téléphone).
  if (raison === "redaction") return appli && Number(maintenant) - Number(derniereActivite) < PAUSE_REDACTION_MAX_MS;
  // Numérisation : navigateur ou application. Sur l’ordinateur, la personne a le téléphone en main.
  if (raison === "numerisation") return Number(maintenant) - Number(derniereActivite) < PAUSE_NUMERISATION_MAX_MS;
  return false;
}

export function libellePause(raison) {
  if (raison === "appel") return "En pause : appel en cours";
  if (raison === "redaction") return "En pause : rédaction en cours";
  if (raison === "numerisation") return "En pause : numérisation en cours";
  return "";
}

export function formaterRestant(ms) {
  const secondes = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(secondes / 60);
  return `${minutes}:${String(secondes % 60).padStart(2, "0")}`;
}

export function libelleRestant(ms) {
  const secondes = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(secondes / 60);
  const reste = secondes % 60;
  if (!minutes) return `${reste} s`;
  return reste ? `${minutes} min ${reste} s` : `${minutes} min`;
}

// Annonce au lecteur d’écran : une seule fois, à l’ouverture de l’avertissement. Ni secondes ni décompte
// (décision du 6 décembre 2026).
export function annoncePalier(avant, apres) {
  if (avant > SEUIL_AVERTIR_MS && apres <= SEUIL_AVERTIR_MS && apres > 0) {
    return "Toujours là ? Votre session va bientôt se fermer. Choisissez Je suis là pour continuer.";
  }
  return "";
}

function lireReponse(donnees) {
  if (!Number.isFinite(donnees?.exp) || !Number.isFinite(donnees?.maintenant)) return null;
  // L’horloge du téléphone peut être décalée : on se cale sur celle du serveur.
  const ecart = donnees.maintenant - Date.now();
  return {
    exp: donnees.exp - ecart,
    lim: Number.isFinite(donnees.lim) ? donnees.lim - ecart : Infinity,
    duree: Number.isFinite(donnees.duree) ? donnees.duree * 1000 : null,
  };
}

async function lireServeur() {
  try {
    const reponse = await fetch("/session", {
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      redirect: "manual",
    });
    if (reponse.status === 401 || reponse.type === "opaqueredirect") return { mode: "serveur", expire: true };
    const type = reponse.headers.get("Content-Type") || "";
    if (!reponse.ok || !type.includes("application/json")) return { mode: "local" };
    const lu = lireReponse(await reponse.json());
    return lu ? { mode: "serveur", ...lu } : { mode: "local" };
  } catch {
    return { mode: "local" };
  }
}

function lireNombre(stockage, cle) {
  try { return Number(stockage?.getItem(cle)); } catch { return NaN; }
}

function ecrireNombre(stockage, cle, valeur) {
  try { stockage?.setItem(cle, String(valeur)); } catch { /* minuteur en mémoire seulement */ }
}

export function demarrerMinuteur({ toast = () => {}, avantDeconnexion = () => {}, apresFermeture = () => {}, raisonPause = () => "" } = {}) {
  // Les brouillons partent avant toute déconnexion ; une erreur ici ne bloque jamais la sortie.
  const garder = () => { try { avantDeconnexion(); } catch { /* la déconnexion continue */ } };
  const lirePause = () => { try { return raisonPause() || ""; } catch { return ""; } };
  const annonce = document.getElementById("minuteur-annonce");
  const dialogue = document.getElementById("prolonger-dialogue");
  const formulaire = document.getElementById("prolonger-form");
  let mode = "local";
  let pret = false;
  let fini = false;
  let horloge = 0;
  let precedent = Infinity;
  let dureeServeur = NaN;
  const recalculer = () => { duree = dureeEffective(dureeServeur, espaceDepuisAdresse(location.hash), estAppli()); };
  let duree = dureeEspace(espaceDepuisAdresse(location.hash), estAppli());
  let lim = Infinity;
  let expServeur = 0;
  // derniereActivite : départ du décompte. derniereFrappe : vraie activité, pour borner la pause de rédaction.
  let derniereActivite = Date.now();
  let derniereFrappe = Date.now();
  let envoiEnCours = false;
  let dernierePause = "";

  // Échéance : depuis la dernière activité, ou repoussée tant qu’une pause tient.
  const echeance = () => {
    const raison = lirePause();
    const enPause = pauseActive(raison, derniereFrappe, Date.now(), estAppli());
    const depart = enPause ? Date.now() : derniereActivite;
    return { exp: echeanceInactivite(depart, duree, lim), enPause, raison: enPause ? raison : "" };
  };

  const signaler = async (force = false) => {
    if (fini || !pret) return;
    const maintenant = Date.now();
    if (!force && !doitSignalerActivite(expServeur, maintenant, duree)) return;
    if (mode !== "serveur") {
      expServeur = echeanceInactivite(maintenant, duree, lim);
      ecrireNombre(window.sessionStorage, CLE_EXPIRATION_LOCALE, expServeur);
      return;
    }
    if (envoiEnCours) return;
    envoiEnCours = true;
    try {
      const reponse = await fetch("/session/activite", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (reponse.status === 401) { expirer(); return; }
      const lu = lireReponse(await reponse.json().catch(() => ({})));
      if (lu) {
        expServeur = lu.exp;
        lim = lu.lim;
        if (lu.duree) { dureeServeur = lu.duree; recalculer(); }
      }
    } catch {
      /* hors ligne : on réessaiera à la prochaine activité */
    } finally {
      envoiEnCours = false;
    }
  };

  const activite = () => {
    if (fini) return;
    // Pendant l’avertissement, bouger ne suffit pas : on attend le bouton, pour être sûr que quelqu’un est là.
    if (dialogue?.open) return;
    derniereActivite = Date.now();
    derniereFrappe = derniereActivite;
    signaler();
  };

  const rester = async () => {
    derniereActivite = Date.now();
    derniereFrappe = derniereActivite;
    precedent = Infinity;
    await signaler(true);
    if (fini) return;
    if (dialogue?.open) dialogue.close();
    toast("Vous êtes toujours connecté.");
    if (annonce) annonce.textContent = "Vous êtes toujours connecté.";
  };

  const peindre = () => {
    if (fini || !pret) return;
    const maintenant = Date.now();
    let { exp, enPause, raison } = echeance();
    // Fin d’une pause : le décompte repart de maintenant, pas d’avant l’appel.
    if (dernierePause && !raison) {
      derniereActivite = maintenant;
      ({ exp, enPause, raison } = echeance());
    }
    dernierePause = raison;
    // Lisible par les tests (et l’inspecteur) : la raison de la pause en cours, ou rien.
    document.documentElement.dataset.sessionPause = raison;
    // Une pause garde le serveur éveillé ; sinon il fermerait la session dans son coin.
    if (enPause) signaler();
    const etat = etatMinuteur(exp, maintenant);
    if (!enPause) {
      const texte = annoncePalier(precedent, etat.restant);
      if (texte && annonce) annonce.textContent = texte;
    }
    if (dialogue) {
      if (!enPause && etat.avertir && !dialogue.open) {
        garder();
        dialogue.showModal();
        document.getElementById("prolonger-confirmer")?.focus();
      } else if ((enPause || !etat.avertir) && dialogue.open) {
        dialogue.close();
      }
    }
    precedent = enPause ? Infinity : etat.restant;
    if (etat.expire) expirer(lim <= maintenant ? "plafond" : "inactivite");
  };

  const fermer = (vers, titre, texte) => {
    if (fini) return;
    garder();
    // Navigateur : rien de personnel ne reste sur ce poste (voir app.js, oublierSurCePoste).
    try { apresFermeture(); } catch { /* la fermeture continue */ }
    fini = true;
    window.clearInterval(horloge);
    if (dialogue?.open) dialogue.close();
    if (mode === "serveur") {
      fetch("/deconnexion", { method: "POST", credentials: "same-origin", redirect: "manual", keepalive: true })
        .catch(() => {})
        .finally(() => location.replace(vers));
      return;
    }
    try {
      sessionStorage.removeItem(CLE_EXPIRATION_LOCALE);
      sessionStorage.removeItem(CLE_PLAFOND_LOCAL);
    } catch { /* rien à effacer */ }
    afficherExpirationLocale({ titre, texte });
  };

  const expirer = (pourquoi = "inactivite") => {
    // Application installée : l’écran du NIP rouvre la session ; sinon, la page de connexion.
    const vers = document.documentElement.classList.contains("appli") ? "/app/?raison=expiree" : URL_EXPIREE;
    const brouillons = estAppli() ? "Vos brouillons sont gardés." : "Ce que vous écriviez a été effacé de cet appareil.";
    fermer(vers, "Vous avez été déconnecté", pourquoi === "plafond"
      ? `Pour protéger vos informations, une session ne reste pas ouverte plus de quelques heures. ${brouillons} Reconnectez-vous pour continuer.`
      : `Pour protéger vos informations, la session s’est fermée après un moment sans activité. ${brouillons} Reconnectez-vous pour continuer.`);
  };

  formulaire?.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    evenement.stopPropagation();
    rester();
  });
  // Échap est aussi une action simple : il garde la session ouverte.
  dialogue?.addEventListener("cancel", (evenement) => {
    evenement.preventDefault();
    rester();
  });

  const synchroniser = async () => {
    const lu = await lireServeur();
    mode = lu.mode;
    pret = true;
    if (lu.expire) { expirer(); return; }
    if (mode === "serveur") {
      if (lu.duree) { dureeServeur = lu.duree; recalculer(); }
      expServeur = lu.exp;
      lim = lu.lim;
      // L’échéance du serveur dit quand a eu lieu la dernière activité connue.
      // Avec la durée du compte : c’est elle qui a fixé l’échéance du serveur.
      derniereActivite = Math.min(Date.now(), expServeur - (Number.isFinite(dureeServeur) ? dureeServeur : duree));
    } else {
      const stockage = window.sessionStorage;
      const limLue = lireNombre(stockage, CLE_PLAFOND_LOCAL);
      lim = Number.isFinite(limLue) && limLue > Date.now() ? limLue : Date.now() + plafondEspace(espaceDepuisAdresse(location.hash));
      ecrireNombre(stockage, CLE_PLAFOND_LOCAL, lim);
      const expLue = lireNombre(stockage, CLE_EXPIRATION_LOCALE);
      expServeur = Number.isFinite(expLue) && expLue > Date.now() ? expLue : echeanceInactivite(Date.now(), duree, lim);
      ecrireNombre(stockage, CLE_EXPIRATION_LOCALE, expServeur);
      // Avec la durée du compte : c’est elle qui a fixé l’échéance du serveur.
      derniereActivite = Math.min(Date.now(), expServeur - (Number.isFinite(dureeServeur) ? dureeServeur : duree));
    }
    derniereFrappe = derniereActivite;
    peindre();
  };

  for (const type of EVENEMENTS_ACTIVITE) {
    window.addEventListener(type, activite, { capture: true, passive: true });
  }
  // Changer d’espace (Usager, Intervenant) change la durée appliquée, sans jamais dépasser celle du compte.
  window.addEventListener("hashchange", recalculer);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || fini) return;
    // Un autre onglet a pu garder la session ouverte : on relit le serveur.
    if (mode === "serveur") synchroniser();
    else peindre();
  });

  synchroniser().then(() => {
    horloge = window.setInterval(peindre, 1000);
  });
}

function afficherExpirationLocale({
  titre = "Vous avez été déconnecté",
  texte = "Pour protéger vos informations, la session s’est fermée. Reconnectez-vous pour continuer.",
} = {}) {
  const cadre = document.querySelector(".admin-cadre");
  if (cadre) cadre.inert = true;
  const voile = document.createElement("div");
  voile.className = "session-expiree";
  voile.setAttribute("role", "alertdialog");
  voile.setAttribute("aria-modal", "true");
  voile.setAttribute("aria-labelledby", "session-expiree-titre");
  voile.innerHTML = `<div class="panel session-expiree-carte">
    <h2 id="session-expiree-titre">${titre}</h2>
    <p>${texte}</p>
    <p class="meta">Copie locale : il n’y a pas de serveur de connexion ici.</p>
    <div class="actions"><button type="button" class="btn primary" id="session-reprendre">Se reconnecter</button></div>
  </div>`;
  document.body.append(voile);
  const reprendre = voile.querySelector("#session-reprendre");
  reprendre.addEventListener("click", () => location.reload());
  reprendre.focus();
}
