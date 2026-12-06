# Prototype local : transcription de la boîte vocale avec whisper.cpp

Ce prototype transcrit un message vocal **sur cette machine seulement**. Il le convertit ensuite au format de la boîte vocale d’Unira : les mots dont le modèle doute sont mis entre `[[ ]]`, et la page les souligne. Aucun fichier ne quitte l’ordinateur. Les fichiers intermédiaires sont effacés à la fin.

La démo n’appelle pas ce script : elle affiche des transcriptions fictives. En production, c’est le serveur au Québec qui l’exécutera (ou un service équivalent basé sur whisper.cpp), jamais un Worker Cloudflare ni un service américain. L’adaptateur à brancher est décrit dans [docs/transcription.md](../../docs/transcription.md).

## Installer (une fois)

```sh
mkdir -p ~/.cache/unira-transcription && cd ~/.cache/unira-transcription
git clone --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp.git
cd whisper.cpp
cmake -B build -DCMAKE_BUILD_TYPE=Release -DWHISPER_BUILD_TESTS=OFF
cmake --build build -j 6 --config Release
bash models/download-ggml-model.sh small
```

Prérequis : `git`, `cmake`, un compilateur C++, `ffmpeg` et Node.js 22 ou plus.

## Transcrire

```sh
scripts/transcription/transcrire.sh message.ogg          # seuil 0,35
scripts/transcription/transcrire.sh message.ogg 0.4      # seuil plus sévère
MODELE=base scripts/transcription/transcrire.sh message.wav
```

Le script accepte tout format lu par ffmpeg (wav, mp3, ogg, m4a). Il affiche un JSON de cette forme :

```json
{ "texte": "Bonjour, ici [[Adya]] de la clinique…", "incertains": 2, "seuil": 0.35, "langue": "fr", "dureeSecondes": 14 }
```

## Comment les doutes sont repérés

whisper.cpp donne une probabilité pour chaque jeton. `vers-unira.mjs` regroupe ces jetons en mots. La confiance d’un mot est celle de son jeton le moins sûr. La ponctuation **de fin de mot** n’est pas comptée : elle est souvent peu probable, sans conséquence. La ponctuation **au milieu** compte : dans un numéro lu chiffre par chiffre, un tiret peu sûr signale souvent un chiffre perdu. Un mot sous le seuil devient `[[mot]]`. Deux mots douteux de suite forment un seul passage.

## Ce qu’ont donné les essais (4 décembre 2026)

Les essais ont été faits sur un ordinateur portable à 12 fils d’exécution, avec 6 fils utilisés et une voix de synthèse espeak-ng en français. Le message durait 14 secondes.

| Modèle | Temps | Mémoire | Résultat |
|---|---|---|---|
| base (142 Mo) | 1,8 s | 290 Mo | Inutilisable : chiffres et phrases déformés. |
| **small (466 Mo)** | 5,1 s | 750 Mo | Presque juste. « Nadia » devient « Adya » et un « 1 » est perdu dans le numéro. Les deux erreurs sont soulignées, sans fausse alerte. |

Un deuxième essai, avec des noms propres (« Mathieu », « Maison des Berges », « Limoilou »), montre les limites. La voix robotique déforme les noms. La plupart des erreurs sont soulignées, mais pas toutes, et un mot juste l’est à tort.

## Limites et prochaines étapes

- **Une voix de synthèse n’est pas une vraie voix.** Le seuil de 0,35 est un point de départ. Il doit être calibré avec de vrais messages, enregistrés **avec consentement**, d’accents d’ici, au téléphone (son compressé à 8 kHz).
- **Essayer `whisper-large-v3-french`**, un modèle ajusté pour le français, après l’avoir converti au format ggml. Il demande plus de mémoire.
- **Le serveur** de transcription est le serveur d’Unira au Québec, dans le modèle d’hébergement hybride. Cloudflare ne fait que la façade, sans conserver l’audio ni le texte.

## Licences

whisper.cpp est sous licence MIT, tout comme les modèles Whisper d’OpenAI. Quelques fichiers d’exemple de whisper.cpp ont d’autres licences, mais ils ne sont ni utilisés ni redistribués ici. Rien de tout cela n’est copié dans ce dépôt : le script appelle une installation locale.
