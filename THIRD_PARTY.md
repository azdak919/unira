# Code et polices tiers

La démo est sous GNU AGPL-3.0 ou ultérieure. Ce qui est repris ci-dessous l’est sous une licence compatible, ou sous la même licence.

| Élément | Licence | Usage | Fichiers |
| --- | --- | --- | --- |
| Espace de rédaction du [Socle](https://github.com/azdak919/le-socle), © Charles Tison | AGPL-3.0-or-later | Coquille adaptée : barre latérale, en-tête, cartes, pastilles, boutons, jeton prune (`#6c2163`), rayon `0.625rem`, largeur de barre `15.5rem`. La brique et les fichiers du Socle ne sont pas copiés. | `css/unira.css`, `index.html` |
| [Inter](https://github.com/rsms/inter)  latin, fichiers de `@fontsource/inter` 5.2.8, © 2016 The Inter Project Authors | SIL Open Font License 1.1 | Texte de l’interface | `fonts/inter-latin-400-normal.woff2`, `fonts/inter-latin-600-normal.woff2`, `fonts/OFL-Inter.txt` |
| [Fraunces](https://github.com/undercasetype/Fraunces) latin, fichier de `@fontsource/fraunces` 5.2.8, © 2018 The Fraunces Project Authors | SIL Open Font License 1.1 | Le mot « Unira », l’en-tête des documents et l’icône de l’application (glyphe U vectorisé) | `fonts/fraunces-latin-600-normal.woff2`, `fonts/OFL-Fraunces.txt`, `favicon.svg`, `favicon.ico`, `icones/` |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, © 2009 Kazuhiko Arase | MIT | Code QR dessiné dans le navigateur, sans service externe (aussi pour la clé de la double authentification ; le TOTP, RFC 6238, est écrit dans le dépôt avec Web Crypto) | `vendor/qrcode/qrcode.js`, `vendor/qrcode/LICENSE` |
| [PDF.js](https://github.com/mozilla/pdf.js) 4.10.38, © Mozilla Foundation et contributeurs | Apache-2.0 | Visionneuse PDF locale (rendu canvas). Polices standard jointes : Foxit (BSD-3-Clause, © PDFium Authors, `LICENSE_FOXIT`) et Liberation (SIL OFL 1.1, `LICENSE_LIBERATION`) | `vendor/pdfjs/pdf.min.js`, `vendor/pdfjs/pdf.worker.min.js`, `vendor/pdfjs/standard_fonts/`, `vendor/pdfjs/LICENSE` |
| [modern-screenshot](https://github.com/qq15725/modern-screenshot) 4.7.0, © 2021-présent wxm | MIT | Capture de la fenêtre visible pour un signalement de bogue : le navigateur redessine le DOM, sans partage d’écran et sans service externe. Copie non modifiée du module ES (`dist/index.mjs`) | `vendor/modern-screenshot/modern-screenshot.mjs`, `vendor/modern-screenshot/LICENSE` |
| [ALTCHA](https://github.com/altcha-org/altcha) 2.3.0, © 2023 Daniel Regeci, BAU Software s.r.o. | MIT | Widget antirobot auto-hébergé. Le défi est produit par Unira ; aucun service externe n’est appelé | `vendor/altcha/altcha.js`, `vendor/altcha/worker.js`, `vendor/altcha/altcha.css`, `vendor/altcha/LICENSE` |
| [Material Web](https://github.com/material-components/material-web) 2.5.0, © 2024 Google LLC | Apache-2.0 | Composants Material 3 des écrans Téléphone, Textos et Courriel sur petit écran, et de l’espace d’administration : onglets primaires, liste, boutons, bouton plein « Appeler », boutons-icônes, menu, séparateur, bouton d’action flottant étendu, barre de progression, pastilles de destinataire (puces de saisie), ondulation des touches du clavier, cases, interrupteurs et menus de sélection (listes déroulantes). Empaquetés avec esbuild (voir `vendor/material-web/README.md`) avec [Lit](https://github.com/lit/lit) 3.3.3 (BSD-3-Clause, © 2017 Google LLC, `LICENSE-lit`) et tslib 2.9.1 (0BSD). Les jetons `--md-sys-color-*` sont reliés aux jetons d’Unira dans `css/unira.css`. | `vendor/material-web/material-web.js`, `vendor/material-web/entree.js`, `vendor/material-web/LICENSE`, `vendor/material-web/LICENSE-lit` |
| [Material Symbols](https://github.com/marella/material-symbols) (Outlined, graisse 400), paquet `@material-symbols/svg-400` 0.50.0, © Google LLC | Apache-2.0 | Icônes du Courriel sur petit écran (menu, recherche, crayon, corbeille, courriel non lu, déplacer, répondre, transférer, envoyer, plus, flèche, pièce jointe, dossiers, coche). Seuls les tracés SVG utilisés sont copiés dans `js/ecrans.js` (`SYMBOLES_COURRIEL`). | `js/ecrans.js` |
| [Lucide](https://lucide.dev) `key-round`, © Lucide Icons and Contributors | ISC | Pictogramme Accès : tracé officiel, tourné de −45° pour une clé verticale (tête en haut), au trait des autres icônes | `js/app.js` (`ICONES.acces`), `vendor/lucide/key-round.svg`, `vendor/lucide/LICENSE` |
| Signe de sortie (dessin E002), [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:ISO_7010_E002.svg), MaxxL | Domaine public | Pictogramme de la page de confirmation. Le tracé est repris tel quel. | `sortie/index.html` |

## Données tierces

| Source | Autorisation | Usage | Où |
| --- | --- | --- | --- |
| Répertoire du [211 Québec et régions](https://www.211quebecregions.ca/), © Centre d’information et de référence (CIR) Québec et régions (logiciel OpenCIOC) | Autorisation du CIR | Fiches de ressources dans Près d’ici, avec la source et la date de chaque fiche. Les données ne sont pas dans ce dépôt : elles sont importées dans D1 (voir `docs/repertoire-211.md`). | `scripts/ressources-211/`, `functions/lib/ressources-211.js`, `js/repertoire-211.js` |

Aucune autre police n’est distribuée. Les polices sont servies depuis ce dépôt : pas de feuille chargée chez un tiers.

Le sous-ensemble latin couvre le français, y compris œ, l’apostrophe typographique et l’espace insécable.

La liste est aussi publiée dans la démo, sans connexion : `/licences/` (lien sur la page de connexion et en bas de la barre de navigation).
