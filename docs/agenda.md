# Agenda

## Choix : construit sur place, sans bibliothèque de calendrier

Deux bibliothèques libres ont été évaluées le 7 décembre 2026 (paquets npm, minifiés et compressés gzip -9, avec la vue mois et la vue liste).

| Critère | Schedule-X 4.9 (MIT) | FullCalendar 6.1 (MIT) | Sur place |
| --- | --- | --- | --- |
| Licence compatible AGPL | oui | oui | oui |
| Poids sur 3G | ≈ 70 Ko de JS + 6 Ko de CSS (Preact, @preact/signals, polyfill Temporal) | ≈ 61 Ko de JS | ≈ 3 Ko (`js/agenda-vues.js`) |
| Lecteur d’écran | grille de cases, à compléter | grille en tableau, rôles à compléter | listes et titres natifs, `aria-pressed`, `aria-current="date"` |
| Français canadien, lundi | locale à charger | locale `fr-ca` à charger | formats OQLF déjà dans `js/texte.js` |
| Clair et sombre | thème propre à Schedule-X | variables CSS propres | variables d’Unira |
| Material Web | style « Material » maison, pas Material Web | aucun lien | mêmes boutons, pastilles et dialogues qu’ailleurs |

Les deux bibliothèques visent surtout la grille horaire de la semaine. Unira n’a que quelques rendez-vous par semaine et ses usagers lisent mieux une liste que des cases. Une bibliothèque doublerait presque le poids de la page (voir #32) pour une vue qu’on ne montre pas d’abord. Le choix est donc de garder l’agenda sur place et de reprendre les bonnes pratiques des applications appréciées.

## Repris de Google Agenda et de Proton Calendar

- La vue Liste (« Planning » chez Google, « Liste » chez Proton) est la vue par défaut, aujourd’hui en premier, puis un groupe par jour.
- La carte d’aujourd’hui est complète, avec « Rejoindre la rencontre » bien visible. Les jours suivants sont des lignes : heure, titre, lieu, genre.
- Une ligne ouvre la fiche par-dessus la page. « Planifier une rencontre » s’ouvre de la même façon. Sur téléphone, c’est une feuille du bas.
- Semaine (du lundi au dimanche, fin de semaine comprise) et Mois viennent en second, avec Précédent, Aujourd’hui et Suivant.
- Rendez-vous et Échéance se distinguent par une icône et un mot dans la liste, par un rond plein ou un carré vide dans le mois.

## Côtés

- Usager : tutoiement, aucune phrase d’aide.
- Intervenant : vouvoiement. La fiche d’un rendez-vous garde « Envoyer le rappel texto », « Marquer confirmé » et « Reporter d’une semaine ». Les éléments passés sont dans un repli « Passés ».

## Tests

- `test/agenda-vues.test.js` : semaine, groupes par jour, genre, liste, fenêtre.
- `e2e/agenda.mjs` : liste par défaut, fiche et planification par-dessus la page, focus rendu, semaine, mois (1280 et 412 px).
