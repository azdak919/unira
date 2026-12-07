/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lien « Mon compte » et choix « Administration » du sélecteur d’espace : visibles seulement pour une session ouverte
   avec un vrai compte (pas la démonstration). Le serveur décide, ce script ne fait que montrer. */

async function afficherLiens() {
  let etat;
  try {
    const reponse = await fetch("/compte/etat", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!reponse.ok) return;
    etat = await reponse.json();
  } catch {
    return;
  }
  if (!etat?.compte) return;
  for (const id of ["lien-compte", "lien-compte-feuille", "lien-compte-menu"]) {
    const lien = document.getElementById(id);
    if (lien) lien.hidden = false;
  }
  if (!etat.admin) return;
  // Compte administrateur : le sélecteur d’espace gagne « Administration », pour voir l’interface
  // de chaque type de compte. /admin vérifie de nouveau le rôle et la double authentification.
  for (const bouton of document.querySelectorAll('.vue-switch [data-basculer="admin"]')) {
    bouton.hidden = false;
    bouton.closest(".vue-switch")?.classList.add("avec-admin");
  }
}

afficherLiens();
