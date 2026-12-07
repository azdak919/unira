# Material Web (copie locale)

`material-web.js` est un paquet unique des composants Material Web 2.5.0 utilisés par les écrans Téléphone, Textos et Courriel sur petit écran, et par l’espace d’administration
(`md-tabs`, `md-primary-tab`, `md-fab`, `md-list`, `md-list-item`, `md-icon-button`, `md-filled-icon-button`,
`md-filled-tonal-icon-button`, `md-outlined-select` et `md-select-option` (menu Durée des accès, sur tout écran), `md-outlined-button`, `md-filled-button`, `md-text-button`, `md-menu`, `md-menu-item`, `md-divider`, `md-linear-progress`, `md-chip-set`, `md-input-chip`, `md-ripple`, `md-checkbox`, `md-switch`). Rien n’est chargé chez un tiers.

Licences : `LICENSE` (Material Web, Apache-2.0) et `LICENSE-lit` (Lit, BSD-3-Clause). tslib est sous 0BSD.

## Refaire le paquet

```sh
mkdir mw && cd mw && cp ../vendor/material-web/entree.js .
npm init -y && npm i @material/web@2.5.0 esbuild
npx esbuild entree.js --bundle --minify --format=esm --target=es2022 --legal-comments=none --outfile=material-web.js
```

Le module est importé à la demande par `js/app.js` : sur petit écran (`max-width: 47.99rem`) pour les pages Téléphone, Textos et Courriel, et sur tout écran dès qu’un menu Durée (`md-outlined-select`) s’affiche. Si le chargement échoue,
les pages Téléphone, Textos et Courriel reprennent la mise en page de bureau. Les jetons `--md-sys-color-*` et `--md-*` sont définis dans `css/unira.css`.
