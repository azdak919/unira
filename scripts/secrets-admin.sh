#!/usr/bin/env bash
# Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
# Envoie le compte administrateur (ADMIN_USER, ADMIN_PASS) dans les secrets du projet
# Cloudflare Pages. Le fichier source reste sur ton ordinateur, hors du dépôt.
# Les valeurs passent par l'entrée standard de wrangler : rien dans l'historique du shell.
#
#   bash scripts/secrets-admin.sh                  # lit ~/.config/unira/admin.env
#   bash scripts/secrets-admin.sh autre-fichier.env
#
# Wrangler demande de se connecter à Cloudflare la première fois (npx wrangler login).
set -euo pipefail

fichier="${1:-$HOME/.config/unira/admin.env}"
projet="${UNIRA_PAGES_PROJET:-unira-demo}"

if [[ ! -f "$fichier" ]]; then
  echo "Fichier introuvable : $fichier" >&2
  exit 1
fi
if [[ "$(stat -c %a "$fichier")" != "600" ]]; then
  echo "Le fichier doit être privé : chmod 600 $fichier" >&2
  exit 1
fi

lire() {
  # Valeur après le premier « = », sans guillemets autour ; les commentaires sont ignorés.
  local cle="$1" ligne
  ligne="$(grep -E "^${cle}=" "$fichier" | tail -n 1 || true)"
  ligne="${ligne#*=}"
  ligne="${ligne%\"}"; ligne="${ligne#\"}"
  printf '%s' "$ligne"
}

utilisateur="$(lire ADMIN_USER)"
mot="$(lire ADMIN_PASS)"

if [[ -z "$utilisateur" ]]; then
  echo "ADMIN_USER est vide dans $fichier." >&2
  exit 1
fi
if (( ${#mot} < 14 )); then
  echo "ADMIN_PASS doit compter au moins 14 caractères." >&2
  exit 1
fi

printf '%s' "$utilisateur" | npx --yes wrangler pages secret put ADMIN_USER --project-name "$projet"
printf '%s' "$mot" | npx --yes wrangler pages secret put ADMIN_PASS --project-name "$projet"
echo "Compte administrateur envoyé au projet $projet. Il prend effet au prochain déploiement."
