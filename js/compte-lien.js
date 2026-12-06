/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Liens « Gérer votre compte » et « Administration » : visibles seulement pour une session ouverte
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
  for (const id of ["lien-compte", "lien-compte-feuille"]) {
    const lien = document.getElementById(id);
    if (lien) lien.hidden = false;
  }
  if (!etat.admin) return;
  for (const id of ["lien-admin", "lien-admin-feuille"]) {
    const lien = document.getElementById(id);
    if (lien) lien.hidden = false;
  }
}

afficherLiens();
