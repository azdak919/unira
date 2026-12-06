#!/usr/bin/env bash
# Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
# Branche l’envoi réel des courriels (Resend) : envoie RESEND_API_KEY, COURRIEL_EXPEDITEUR,
# COURRIEL_REPONSE (adresse de réponse, Reply-To) et ADMIN_COURRIEL dans les secrets du projet Cloudflare Pages. Le fichier source reste sur ton
# ordinateur, hors du dépôt ; les valeurs passent par l’entrée standard de wrangler.
#
#   bash scripts/secrets-courriel.sh                  # lit ~/.config/unira/courriel.env
#   bash scripts/secrets-courriel.sh autre-fichier.env
#
# Prend effet au prochain déploiement.
set -euo pipefail

fichier="${1:-$HOME/.config/unira/courriel.env}"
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

cle="$(lire RESEND_API_KEY)"
expediteur="$(lire COURRIEL_EXPEDITEUR)"
admin="$(lire ADMIN_COURRIEL)"
reponse="$(lire COURRIEL_REPONSE)"

if [[ "$cle" != re_* ]]; then
  echo "RESEND_API_KEY doit commencer par « re_ » (clé créée dans Resend, API Keys)." >&2
  exit 1
fi
if [[ "$expediteur" != *@*.* ]]; then
  echo "COURRIEL_EXPEDITEUR doit contenir une adresse du domaine vérifié dans Resend, ex. Unira <avis@unira.le-radar.ca>." >&2
  exit 1
fi
if [[ "$admin" != *@*.* ]]; then
  echo "ADMIN_COURRIEL doit être l’adresse qui reçoit les avis de nouvelles demandes." >&2
  exit 1
fi

if [[ "$reponse" != *@*.* ]]; then
  echo "COURRIEL_REPONSE doit être l’adresse qui reçoit les réponses aux courriels d’Unira." >&2
  exit 1
fi

printf '%s' "$cle" | npx --yes wrangler pages secret put RESEND_API_KEY --project-name "$projet"
printf '%s' "$expediteur" | npx --yes wrangler pages secret put COURRIEL_EXPEDITEUR --project-name "$projet"
printf '%s' "$admin" | npx --yes wrangler pages secret put ADMIN_COURRIEL --project-name "$projet"
printf '%s' "$reponse" | npx --yes wrangler pages secret put COURRIEL_REPONSE --project-name "$projet"
echo "Envoi des courriels branché sur le projet $projet. Il prend effet au prochain déploiement."
