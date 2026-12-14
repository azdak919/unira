# AGENTS.md — Unira

Instructions pour les agents IA (Claude Code, Codex, Cursor, OpenCode, Grok…).
Les chantiers en cours et la passation entre IA sont dans [CHANTIERS.md](CHANTIERS.md).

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
- **Démo** : tout compte garde le sélecteur Usager / Intervenant en haut ; Administration
  en plus pour un compte `admin=1`. Ne restreindre qu’au vrai logiciel.
- Tout est fictif dans la démo, et le bandeau le rappelle.
