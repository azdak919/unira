#!/usr/bin/env bash
# Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
# Prototype local : transcrit un message vocal avec whisper.cpp, sur cette machine seulement,
# puis le convertit au format de la boîte vocale d’Unira (mots incertains entre [[ ]]).
# Les fichiers intermédiaires sont dans un dossier temporaire effacé à la fin.
#
# Utilisation : scripts/transcription/transcrire.sh message.(wav|mp3|ogg|m4a) [seuil]
# Variables : WHISPER_DIR (défaut ~/.cache/unira-transcription/whisper.cpp), MODELE (défaut small).
set -euo pipefail

audio="${1:?Utilisation : transcrire.sh message.wav [seuil]}"
seuil="${2:-0.35}"
whisper_dir="${WHISPER_DIR:-$HOME/.cache/unira-transcription/whisper.cpp}"
modele="${MODELE:-small}"
cli="$whisper_dir/build/bin/whisper-cli"
poids="$whisper_dir/models/ggml-$modele.bin"
ici="$(cd "$(dirname "$0")" && pwd)"

[[ -f "$audio" ]] || { echo "Fichier introuvable : $audio" >&2; exit 1; }
[[ -x "$cli" ]] || { echo "whisper-cli introuvable : $cli (voir README)" >&2; exit 1; }
[[ -f "$poids" ]] || { echo "Modèle introuvable : $poids (voir README)" >&2; exit 1; }
command -v ffmpeg >/dev/null || { echo "ffmpeg est requis." >&2; exit 1; }

temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT

# whisper.cpp attend du WAV 16 kHz mono.
ffmpeg -loglevel error -y -i "$audio" -ar 16000 -ac 1 -c:a pcm_s16le "$temp/message.wav"
"$cli" -m "$poids" -f "$temp/message.wav" -l fr -t "$(( $(nproc) > 6 ? 6 : $(nproc) ))" -ojf -of "$temp/message" -np >/dev/null 2>&1
node "$ici/vers-unira.mjs" "$temp/message.json" --seuil "$seuil"
