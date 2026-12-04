/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Minuteur de session : 10 minutes, puis il faut se reconnecter (appareil partagé).
   « +5 min » n’apparaît que s’il reste 5 minutes ou moins, et demande le mot de passe
   (fictif et déjà inscrit dans la démo) sur un écran assombri.
   Sur Cloudflare Pages, le serveur fait foi (/session, /session/prolonger) : le cookie
   expire de lui-même. En copie locale, sans serveur, le minuteur reste une démonstration. */

export const DUREE_MS = 10 * 60 * 1000;
export const PROLONGATION_MS = 5 * 60 * 1000;
export const SEUIL_PROLONGER_MS = 5 * 60 * 1000;
export const SEUIL_URGENT_MS = 60 * 1000;
export const CLE_EXPIRATION_LOCALE = "unira-session-exp";
export const URL_EXPIREE = "/connexion?session=expiree";

export function etatMinuteur(exp, maintenant, seuil = SEUIL_PROLONGER_MS) {
  const restant = Math.max(0, Math.round(Number(exp) - Number(maintenant)) || 0);
  return {
    restant,
    expire: restant <= 0,
    peutProlonger: restant > 0 && restant <= seuil,
    urgent: restant > 0 && restant <= SEUIL_URGENT_MS,
  };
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

// Même règle que le serveur : seulement s’il reste 5 minutes ou moins, et pas après l’échéance.
export function prolongerLocal(exp, maintenant) {
  const etat = etatMinuteur(exp, maintenant);
  if (etat.expire) return { ok: false, erreur: "expiree", exp };
  if (!etat.peutProlonger) return { ok: false, erreur: "trop-tot", exp };
  return { ok: true, exp: exp + PROLONGATION_MS };
}

// Démo : le mot de passe est fictif ; on exige seulement qu’il soit présent.
export function motFourni(valeur) {
  return String(valeur ?? "").trim().length > 0;
}

// Annonce au lecteur d’écran au passage des paliers, pas à chaque seconde.
export function annoncePalier(avant, apres) {
  if (avant > SEUIL_PROLONGER_MS && apres <= SEUIL_PROLONGER_MS && apres > SEUIL_URGENT_MS) {
    return "Il reste 5 minutes à la session. Vous pouvez la prolonger de 5 minutes.";
  }
  if (avant > SEUIL_URGENT_MS && apres <= SEUIL_URGENT_MS && apres > 0) {
    return "Il reste 1 minute à la session.";
  }
  return "";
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
    const donnees = await reponse.json();
    if (!Number.isFinite(donnees.exp) || !Number.isFinite(donnees.maintenant)) return { mode: "local" };
    // L’horloge du téléphone peut être décalée : on se cale sur celle du serveur.
    return { mode: "serveur", exp: donnees.exp - (donnees.maintenant - Date.now()) };
  } catch {
    return { mode: "local" };
  }
}

function expirationLocale(stockage) {
  const lue = Number(stockage?.getItem(CLE_EXPIRATION_LOCALE));
  if (Number.isFinite(lue) && lue > Date.now()) return lue;
  const exp = Date.now() + DUREE_MS;
  try { stockage?.setItem(CLE_EXPIRATION_LOCALE, String(exp)); } catch { /* minuteur en mémoire seulement */ }
  return exp;
}

export function demarrerMinuteur({ toast = () => {} } = {}) {
  const zone = document.getElementById("minuteur-session");
  const temps = document.getElementById("minuteur-temps");
  const bouton = document.getElementById("prolonger-session");
  const annonce = document.getElementById("minuteur-annonce");
  const dialogue = document.getElementById("prolonger-dialogue");
  const formulaire = document.getElementById("prolonger-form");
  const champMot = document.getElementById("prolonger-mot");
  const erreurMot = document.getElementById("prolonger-erreur");
  const restantDialogue = document.getElementById("prolonger-restant");
  if (!zone || !temps || !bouton) return;
  let mode = "local";
  let exp = 0;
  let precedent = Infinity;
  let fini = false;
  let horloge = 0;

  const peindre = () => {
    if (fini || !exp) return;
    const etat = etatMinuteur(exp, Date.now());
    temps.textContent = formaterRestant(etat.restant);
    temps.setAttribute("datetime", `PT${Math.ceil(etat.restant / 1000)}S`);
    zone.title = `Session : il reste ${libelleRestant(etat.restant)}. Par sécurité, elle se ferme après 10 minutes.`;
    zone.classList.toggle("bientot", etat.peutProlonger);
    zone.classList.toggle("urgent", etat.urgent);
    bouton.hidden = !etat.peutProlonger;
    const texte = annoncePalier(precedent, etat.restant);
    if (texte && annonce) annonce.textContent = texte;
    if (restantDialogue) restantDialogue.textContent = formaterRestant(etat.restant);
    precedent = etat.restant;
    if (etat.expire) expirer();
  };

  const expirer = () => {
    if (fini) return;
    fini = true;
    window.clearInterval(horloge);
    temps.textContent = "0:00";
    bouton.hidden = true;
    if (dialogue?.open) dialogue.close();
    if (mode === "serveur") {
      fetch("/deconnexion", { method: "POST", credentials: "same-origin", redirect: "manual", keepalive: true })
        .catch(() => {})
        .finally(() => location.replace(URL_EXPIREE));
      return;
    }
    try { sessionStorage.removeItem(CLE_EXPIRATION_LOCALE); } catch { /* rien à effacer */ }
    afficherExpirationLocale();
  };

  const prolonger = async () => {
    if (bouton.disabled) return false;
    bouton.disabled = true;
    try {
      if (mode === "serveur") {
        const reponse = await fetch("/session/prolonger", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (reponse.status === 401) { expirer(); return false; }
        const donnees = await reponse.json().catch(() => ({}));
        if (!reponse.ok || !Number.isFinite(donnees.exp)) {
          toast(donnees.erreur === "plafond"
            ? "Le lien d’accès arrive à échéance : la session ne peut pas aller plus loin."
            : "La session n’a pas pu être prolongée.");
          return false;
        }
        exp = donnees.exp - (donnees.maintenant - Date.now());
      } else {
        const resultat = prolongerLocal(exp, Date.now());
        if (!resultat.ok) return false;
        exp = resultat.exp;
        try { sessionStorage.setItem(CLE_EXPIRATION_LOCALE, String(exp)); } catch { /* en mémoire */ }
      }
      precedent = Infinity;
      toast("Session prolongée de 5 minutes.");
      if (annonce) annonce.textContent = "Session prolongée de 5 minutes.";
      peindre();
      return true;
    } catch {
      toast("La session n’a pas pu être prolongée.");
      return false;
    } finally {
      bouton.disabled = false;
    }
  };

  // Sans la boîte (vieux gabarit), on prolonge directement.
  bouton.addEventListener("click", () => {
    if (!dialogue || !formulaire || !champMot) { prolonger(); return; }
    if (erreurMot) erreurMot.hidden = true;
    champMot.removeAttribute("aria-invalid");
    peindre();
    dialogue.showModal();
    champMot.focus();
    champMot.select();
  });
  document.getElementById("prolonger-annuler")?.addEventListener("click", () => dialogue.close());
  formulaire?.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    evenement.stopPropagation();
    if (!motFourni(champMot.value)) {
      champMot.setAttribute("aria-invalid", "true");
      if (erreurMot) {
        erreurMot.textContent = "Entrez votre mot de passe.";
        erreurMot.hidden = false;
      }
      champMot.focus();
      return;
    }
    const ok = await prolonger();
    if (ok && dialogue.open) {
      dialogue.close();
      bouton.focus?.();
    }
  });

  const synchroniser = async () => {
    const lu = await lireServeur();
    mode = lu.mode;
    if (lu.expire) { exp = Date.now(); peindre(); return; }
    exp = lu.mode === "serveur" ? lu.exp : expirationLocale(window.sessionStorage);
    zone.hidden = false;
    peindre();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || fini) return;
    // Une autre fenêtre a pu prolonger : on relit le serveur.
    if (mode === "serveur") synchroniser();
    else peindre();
  });

  synchroniser().then(() => {
    horloge = window.setInterval(peindre, 1000);
  });
}

function afficherExpirationLocale() {
  const cadre = document.querySelector(".admin-cadre");
  if (cadre) cadre.inert = true;
  const voile = document.createElement("div");
  voile.className = "session-expiree";
  voile.setAttribute("role", "alertdialog");
  voile.setAttribute("aria-modal", "true");
  voile.setAttribute("aria-labelledby", "session-expiree-titre");
  voile.innerHTML = `<div class="panel session-expiree-carte">
    <h2 id="session-expiree-titre">Session expirée</h2>
    <p>Par sécurité, la session se ferme après 10 minutes. Reconnectez-vous pour continuer.</p>
    <p class="meta">Copie locale : il n’y a pas de serveur de connexion ici.</p>
    <div class="actions"><button type="button" class="btn primary" id="session-reprendre">Se reconnecter</button></div>
  </div>`;
  document.body.append(voile);
  const reprendre = voile.querySelector("#session-reprendre");
  reprendre.addEventListener("click", () => location.reload());
  reprendre.focus();
}
