# AGENTS.md — Unira

Instructions pour les agents IA (Claude Code, Codex, Cursor, OpenCode, Grok…).
Les chantiers en cours et la passation entre IA sont dans [CHANTIERS.md](CHANTIERS.md).

## Règles obligatoires pour les agents

- Faire uniquement ce que demande l’issue, sans remaniement non demandé. Travailler sur une branche et ouvrir une pull request vers `main` ; ne jamais pousser directement sur `main`.
- Chaque commit est signé **Charles Tison** avec `git commit -s` (ligne `Signed-off-by`). Configurer `user.name` et `user.email` localement en reprenant l’identité des commits récents de Charles Tison sur `main`. Cette adresse sert uniquement à signer les commits : ne pas l’écrire dans les fichiers.
- Ne jamais afficher le courriel personnel de l’auteur (celui utilisé pour signer les commits) dans l’interface ou les pages publiques.
- Ne jamais faire de push forcé ni réécrire un historique déjà poussé. Ajouter explicitement les fichiers voulus (`git add chemin/vers/fichier`) ; jamais `git add -A` ni `git add .`.
- Ne jamais désactiver un workflow ou un test pour faire taire un échec : corriger la cause.
- Ne toucher à aucun secret, notamment `DEMO_PASS` et `SESSION_SECRET`. Ne jamais versionner de jeton ni de secret.
- Quand un chantier change, mettre à jour [CHANTIERS.md](CHANTIERS.md) dans la même pull request, selon ses conventions. Chaque chantier ouvert correspond à une seule issue GitHub portant l’étiquette « chantier ».
- Rédiger l’interface et les textes en français, avec les termes de l’OQLF. Utiliser Material Web plutôt que du CSS entièrement fait à la main.

## Autres règles propres à Unira

- Un seul champ par valeur dans les formulaires (par exemple, Prénom et Nom séparés).
- Ne jamais demander ni afficher le numéro de téléphone ou le courriel d’un usager. Seuls les intervenants et les personnes de confiance ont des coordonnées.
- Aucun jargon juridique et aucun texte explicatif ou rassurant sur la confidentialité dans l’interface.
- Tutoyer (« tu ») côté usager et vouvoyer (« vous ») côté intervenant.

## Git et tests

Source de vérité, quand le clone est sous `VisualCode/` : `../GIT-AND-TEST-SAFETY.md`.

- Jamais de commit ni de push non testé sur `main` sans ordre explicite du propriétaire.
- `git fetch` puis branche depuis `origin/main` à jour : d’autres outils poussent aussi sur ce dépôt.
  Une session = une branche.
- Vérification locale avant push : `npm test`, puis le ou les scripts `node e2e/<nom>.mjs`
  qui couvrent l’écran touché (Playwright). Rouge = stop.
- Push, PR, puis lien cliquable de la PR dans la réponse.
- Fusion (`gh pr merge <N> --merge --delete-branch`, checks verts) seulement sur
  « merge and delete ». Exception : une PR qui ne touche que des tests, CI vert,
  se fusionne sans attendre.
- Workflow : `.github/workflows/verification.yml`, nom **Vérification**, job requis **`test`**.

## Conventions du produit

- **Aucun service tiers côté navigateur.** Code libre seulement, copié dans `vendor/`
  et cité dans [THIRD_PARTY.md](THIRD_PARTY.md). Avant d’écrire une fonction, chercher
  un projet libre réutilisable (licence, date de mise à jour, aucun appel réseau).
- **Transcription vocale** : whisper.cpp hébergé par Unira, jamais une API tierce.
- **Visibilité** : tout réglage de qui voit ou touche quoi (« Qui voit mon parcours »,
  « Qui touche à mon courrier ») va dans la page **Accès**, au plus un lien ailleurs.
- **Heures** : toujours avec les minutes, « 10 h 00 », via `formaterHeure` (`js/texte.js`).
  Les durées restent « 1 h 30 ».
- **Dossier de base** : inscription minimale (prénom, nom, date de naissance) ; le reste
  se remplit plus tard, un champ facultatif à la fois. RAMQ et NAS sont prévus comme
  champs activables sous autorisation : ne jamais les exclure du modèle.
- **Démo** : elle ne montre jamais l’espace Administration. Son sélecteur d’espace
  n’offre que Usager et Intervenant, sur téléphone comme sur ordinateur. Hors démo,
  seuls les comptes administrateur voient Administration.
- Tout est fictif dans la démo, et le bandeau le rappelle.
