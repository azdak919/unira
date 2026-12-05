/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Coffre-fort : le mot de passe est redemandé à chaque entrée.
   Démo : le mot de passe est fictif et déjà inscrit ; on exige seulement qu’il soit présent. */

export const MOT_DE_PASSE_DEMO = "demo-unira-2026";

// Le coffre reste ouvert tant qu’on est dans Courrier et documents › Coffre-fort, du même côté.
// Ailleurs (autre onglet, autre section, autre vue), il se referme.
// Côté usager, l’onglet par défaut est le coffre ; côté intervenant, c’est le courrier.
export function coffreResteOuvert(route, roleOuvert = route?.role) {
  if (!route || route.vue !== "papiers" || route.role !== roleOuvert) return false;
  const parDefaut = route.role === "membre" ? "documents" : "courrier";
  return (route.sous || parDefaut) === "documents";
}

export function htmlCoffreVerrouille(role = "membre") {
  const texte = role === "intervenant"
    ? "Les documents que les personnes vous ont partagés sont protégés. Entrez votre mot de passe pour ouvrir le coffre."
    : "Vos pièces d’identité et vos lettres sont protégées. Entrez votre mot de passe pour ouvrir le coffre.";
  return `<section class="panel coffre-verrou" aria-labelledby="coffre-titre">
    <div class="coffre-cadenas" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor"/></svg>
    </div>
    <h2 id="coffre-titre">Coffre-fort verrouillé</h2>
    <p>${texte}</p>
    <form class="coffre-form" id="coffre-form" data-action="coffre" novalidate>
      <div class="field">
        <label for="coffre-mot">Mot de passe</label>
        <input id="coffre-mot" name="mot" type="password" value="${MOT_DE_PASSE_DEMO}" autocomplete="off" spellcheck="false" aria-describedby="coffre-note">
        <p class="meta" id="coffre-note">Démo : un mot de passe fictif est déjà inscrit.</p>
        <span class="field-error" id="erreur-coffre" hidden></span>
      </div>
      <div class="actions"><button class="btn primary" type="submit">Ouvrir le coffre</button></div>
    </form>
    <p class="meta coffre-pied">Le coffre se referme dès que vous en sortez.</p>
  </section>`;
}

// Démo : le mot de passe est fictif ; on exige seulement qu’il soit présent.
export function motFourni(valeur) {
  return String(valeur ?? "").trim().length > 0;
}
