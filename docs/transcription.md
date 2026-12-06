# Transcription des messages vocaux

Les messages vocaux arrivent aussi dans Textos, avec leur transcription et un lien qui ouvre ce message précis dans la boîte vocale.

## Démo

La démo n’appelle aucun moteur de transcription. Les textes sont fictifs, déjà dans les données, en français d’ici. Les mots incertains sont écrits `[[ainsi]]`, les passages non compris `[[inaudible]]`. L’interface les souligne ou les marque « inaudible ».

L’adaptateur côté code est `js/transcription.js` (`transcripteurDemo()`).

## Production

La transcription réelle se fait **sur le serveur au Québec**, avec du logiciel libre auto-hébergé : [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (licence MIT). L’audio et le texte restent au Québec, comme le reste des données personnelles.

Cloudflare reste une façade : pas de Workers AI, pas d’API cloud américaine, pas d’envoi de l’audio hors du Québec.

Le prototype local (`scripts/transcription/`, déjà dans le dépôt) convertit la sortie de whisper.cpp au format Unira. En production, le serveur québécois appellera ce flux, puis exposera le résultat à l’application par son API. L’interface à brancher est `transcripteurProduction(envoyerAuServeur)` dans `js/transcription.js`. Sans fonction d’envoi, l’adaptateur refuse l’appel, pour ne jamais sortir l’audio par erreur.

Le modèle `small` s’est montré utilisable lors des essais du 4 décembre 2026 ; le seuil de doute et le modèle exact devront être calibrés avec de vrais messages, enregistrés avec consentement. Détail des essais : [scripts/transcription/README.md](../scripts/transcription/README.md).
