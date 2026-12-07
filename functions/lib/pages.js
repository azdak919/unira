/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Pages de connexion et de demande de compte. */

import { attributsChamp, CHAMP_NOM_FAMILLE, CHAMP_PRENOM, SANS_GESTIONNAIRE } from "../../js/gestionnaires.js";
import { CHAMPS_JOINDRE, MOYENS_JOINDRE } from "../../js/joindre.js";
import { MESSAGES_NAISSANCE } from "../../js/identite-demande.js";

const MOIS_NAISSANCE = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const CHAINES_ALTCHA = {
  label: "Je ne suis pas un robot",
  verifying: "Vérification…",
  verified: "Vérifié",
  error: "Échec de la vérification. Réessayez.",
  expired: "La vérification a expiré. Réessayez.",
  loading: "Chargement…",
  verify: "Vérifier",
  verificationRequired: "Vérification requise.",
  waitAlert: "", // vide : pas d’alerte native ; la page affiche l’état sous le champ
  reload: "Recharger",
  enterCode: "Entrez le code",
  enterCodeAria: "Entrez le code que vous entendez. Appuyez sur la barre d’espace pour écouter l’audio.",
  getAudioChallenge: "Obtenir un défi audio",
  ariaLinkLabel: "ALTCHA",
  footer: "",
};

// À la connexion, l’antirobot est automatique : une ligne d’état, pas une case à cocher.
const CHAINES_ALTCHA_CONNEXION = {
  ...CHAINES_ALTCHA,
  // Libellés d’état vides : le widget reste actif, sans ligne « vérifiée » à l’écran.
  label: "",
  verifying: "",
  verified: "",
  error: "La vérification antirobot a échoué. Rechargez la page.",
  expired: "La vérification antirobot a expiré. Rechargez la page.",
};

const VARS_SOMBRE = `
        --marque-couleur: #f0c4e4;
        --md-sys-color-primary: #f0c4e4;
        color-scheme: dark;
        --background: #1a1418;
        --foreground: #faf7f8;
        --card: #241c22;
        --muted: #2e2630;
        --muted-foreground: #e7e5e4;
        --border: rgb(255 255 255 / 14%);
        --input: rgb(255 255 255 / 22%);
        --ring: #e7b4d8;
        --destructive: #fecdd3;
        --succes-fond: #14532d;
        --succes-texte: #d1fae5;
        --erreur-fond: #4c1d2a;
        --erreur-texte: #fecdd3;
        --accent: #3a2a38;
        --ombre: 0 1px 2px rgb(0 0 0 / 40%), 0 12px 32px rgb(0 0 0 / 35%);
        --altcha-color-base: #241c22;
        --altcha-color-text: #faf7f8;
        --altcha-color-border: rgb(255 255 255 / 22%);
        --altcha-color-border-focus: #e7b4d8;
        --altcha-color-active: #a85b9c;
        --altcha-color-error-text: #fecdd3;
`;

const ICONE_CADENAS = `<svg class="icone-nip" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="11" width="18" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const ICONE_LUNE = `<svg class="icone-theme icone-lune" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
const ICONE_SOLEIL = `<svg class="icone-theme icone-soleil" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2.4v2.2M12 19.4v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.4 12h2.2M19.4 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6"/></svg>`;

export function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[caractere]));
}

export const STYLE = `
    :root {
      color-scheme: light;
      --prune: #6c2163;
      --prune-fonce: #581a52;
      --md-sys-color-primary: var(--prune);
      --background: #fffcfd;
      --foreground: #1c1917;
      --card: #ffffff;
      --muted: #f4f1f3;
      --muted-foreground: #57534e;
      --border: #e4dce2;
      --input: #d9d0d6;
      --ring: #8a3d7e;
      --destructive: #9f1239;
      --succes-fond: #ecfdf3;
      --succes-texte: #14532d;
      --erreur-fond: #fde8ee;
      --erreur-texte: #9f1239;
      --rayon-carte: 1.125rem;
      --rayon-controle: 0.75rem;
      --rayon-champ: 0.625rem;
      --rayon-encart: 0.75rem;
      --accent: #f7eef5;
      --ombre: 0 1px 2px rgb(28 25 23 / 6%), 0 12px 32px rgb(88 26 82 / 8%);
      --altcha-max-width: 100%;
      --altcha-border-radius: 0.75rem;
      --altcha-color-base: #fff;
      --altcha-color-text: #1c1917;
      --altcha-color-border: #d9d0d6;
      --altcha-color-border-focus: #6c2163;
      --altcha-color-active: #6c2163;
      --altcha-color-error-text: #9f1239;
      --font-sans: Inter, "Segoe UI", sans-serif;
      --font-serif: Fraunces, Georgia, "Times New Roman", serif;
      --reserve-quitter: calc(2.75rem + 2.5rem + env(safe-area-inset-bottom, 0px));
    }
    /* Sombre : choisi avec le bouton (html.dark), ou suivi du système si rien n’est choisi (html.clair l’empêche). */
    html.dark { ${VARS_SOMBRE} }
    @media (prefers-color-scheme: dark) {
      html:not(.clair) { ${VARS_SOMBRE} }
    }
    @font-face {
      font-family: Inter;
      font-style: normal;
      font-weight: 400;
      font-display: swap;
      src: url("/fonts/inter-latin-400-normal.woff2") format("woff2");
    }
    @font-face {
      font-family: Inter;
      font-style: normal;
      font-weight: 600;
      font-display: swap;
      src: url("/fonts/inter-latin-600-normal.woff2") format("woff2");
    }
    @font-face {
      font-family: Fraunces;
      font-style: normal;
      font-weight: 600;
      font-display: swap;
      src: url("/fonts/fraunces-latin-600-normal.woff2") format("woff2");
    }
    * { box-sizing: border-box; }
    html { overflow-x: clip; scroll-padding-bottom: var(--reserve-quitter); }
    html, body { width: 100%; max-width: 100%; }
    html { -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.25rem;
      padding: clamp(0.75rem, 4vw, 1.5rem) clamp(0.75rem, 4vw, 1.25rem) calc(var(--reserve-quitter) + 1rem);
      background: var(--background);
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: 1rem;
      line-height: 1.45;
      position: relative;
    }
    .carte, .normes, .repli {
      position: relative;
      z-index: 1;
      width: min(28rem, 100%);
      max-width: 100%;
    }
    .carte.large, .repli.large { width: min(44rem, 100%); }
    .carte, .normes {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--rayon-carte);
      box-shadow: var(--ombre);
    }
    .carte { padding: 1.5rem 1.25rem 1.25rem; }
    .marque {
      margin: 0;
      color: var(--marque-couleur, var(--prune));
      font-family: var(--font-serif);
      font-size: 1.75rem;
      font-weight: 600;
      letter-spacing: -0.03em;
    }
    .mention, .aide, small { color: var(--muted-foreground); }
    a { color: var(--md-sys-color-primary); }
    .pied-licence { margin: 0; color: var(--muted-foreground); font-size: 0.75rem; text-align: center; }
    .pied-licence a { color: inherit; display: inline-flex; align-items: center; min-height: 2.75rem; }
    .symbole-copyleft { display: inline-block; transform: scaleX(-1); }
    .mention { margin: 0.25rem 0 1rem; font-size: 0.9375rem; }
    h1 { margin: 0 0 1rem; font-size: 1.375rem; font-weight: 600; letter-spacing: -0.02em; }
    h2 { margin: 1.25rem 0 0.375rem; font-size: 1rem; }
    fieldset { margin: 0 0 0.5rem; padding: 0; border: 0; min-width: 0; }
    legend { margin-bottom: 0.5rem; font-weight: 600; }
    .choix {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.75rem;
      align-items: center;
      margin: 0 0 0.5rem;
      padding: 0.75rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: var(--rayon-controle);
      background: var(--card);
      cursor: pointer;
    }
    .choix:has(input:checked) { border-color: var(--prune); background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    .choix input { width: 1.15rem; height: 1.15rem; accent-color: var(--prune); }
    .choix strong, .choix small { display: block; }
    .autres, .repli {
      margin: 0 0 1rem;
      border: 1px solid var(--border);
      border-radius: var(--rayon-controle);
      background: var(--muted);
    }
    .repli { background: var(--card); box-shadow: var(--ombre); padding: 0 1rem; }
    .autres summary, .repli summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 2.75rem;
      padding: 0.5rem 0.75rem;
      cursor: pointer;
      list-style: none;
      color: var(--foreground);
      font-size: 0.9375rem;
      font-weight: 600;
    }
    .repli summary { padding-inline: 0; }
    .autres summary::-webkit-details-marker, .repli summary::-webkit-details-marker,
    .normes summary::-webkit-details-marker { display: none; }
    .autres summary::marker, .repli summary::marker, .normes summary::marker { content: ""; }
    .autres .chevron, .repli .chevron { width: 0.95rem; height: 0.95rem; flex: none; }
    .autres[open] .chevron, .repli[open] .chevron, .normes[open] .chevron { transform: rotate(180deg); }
    .autres-corps { padding: 0 0.75rem 0.75rem; }
    .autres-note { margin: 0 0 0.375rem; color: var(--muted-foreground); font-size: 0.8125rem; font-weight: 400; }
    .autres ul { list-style: none; margin: 0; padding: 0; }
    .autres li { margin: 0.5rem 0 0; font-size: 0.875rem; font-weight: 400; overflow-wrap: anywhere; }
    .autres li strong { display: block; font-size: 0.9375rem; }
    label.champ { display: grid; gap: 0.25rem; margin: 0 0 0.75rem; font-weight: 600; min-width: 0; }
    .aide { font-size: 0.8125rem; font-weight: 400; color: var(--muted-foreground); }
    .notice {
  --icone-info: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%20-960%20960%20960%22%3E%3Cpath%20fill%3D%22black%22%20d%3D%22M453-280h60v-240h-60v240Zm50.5-323.2q9.5-9.2%209.5-22.8%200-14.45-9.48-24.22-9.48-9.78-23.5-9.78t-23.52%209.78Q447-640.45%20447-626q0%2013.6%209.48%2022.8%209.48%209.2%2023.5%209.2t23.52-9.2ZM480.27-80q-82.74%200-155.5-31.5Q252-143%20197.5-197.5t-86-127.34Q80-397.68%2080-480.5t31.5-155.66Q143-709%20197.5-763t127.34-85.5Q397.68-880%20480.5-880t155.66%2031.5Q709-817%20763-763t85.5%20127Q880-563%20880-480.27q0%2082.74-31.5%20155.5Q817-252%20763-197.68q-54%2054.31-127%2086Q563-80%20480.27-80Zm.23-60Q622-140%20721-239.5t99-241Q820-622%20721.19-721T480-820q-141%200-240.5%2098.81T140-480q0%20141%2099.5%20240.5t241%2099.5Zm-.5-340Z%22%2F%3E%3C%2Fsvg%3E");
  margin: 0.75rem 0;
  padding: 0.75rem 1rem 0.75rem calc(1rem + 1.25rem + 0.75rem);
  border-radius: var(--rayon-encart, 0.75rem);
  background: var(--accent, var(--muted));
  color: var(--foreground);
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.35;
  position: relative;
}
.notice::before {
  content: "";
  position: absolute;
  inset-inline-start: 1rem;
  inset-block-start: calc(0.75rem + (1lh - 1.25rem) / 2);
  width: 1.25rem;
  height: 1.25rem;
  background-color: currentColor;
  -webkit-mask: var(--icone-info) center / contain no-repeat;
  mask: var(--icone-info) center / contain no-repeat;
    }
    input[type="text"], input[type="password"], input[type="email"], input[type="tel"], textarea, .date-naissance select {
      width: 100%;
      max-width: 100%;
      min-height: 2.75rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--input);
      border-radius: var(--rayon-champ);
      background: var(--card);
      color: inherit;
      font: inherit;
      font-weight: 400;
    }
    textarea { min-height: 5.5rem; resize: vertical; padding-top: 0.5rem; }
    button, .lien-bouton {
      width: 100%;
      min-height: 2.75rem;
      margin-top: 0.25rem;
      border: 0;
      border-radius: 999px;
      background: var(--prune);
      color: #fff;
      font: inherit;
      font-weight: 600;
      line-height: 1.25;
      padding: 0.5rem 1rem;
      cursor: pointer;
      text-align: center;
      text-decoration: none;
    }
    .lien-bouton { display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
    button, .lien-bouton, .bouton-theme, a {
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    button:active, .lien-bouton:active { background: var(--prune-fonce); }
    button.secondaire, button.danger {
      background: transparent;
      color: var(--marque-couleur, var(--prune));
      border: 1px solid var(--marque-couleur, var(--prune));
    }
    button.danger { color: var(--destructive); border-color: var(--destructive); }
    button.secondaire:active { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    button.danger:active { background: var(--erreur-fond); }
    @media (hover: hover) and (pointer: fine) {
      button:hover, .lien-bouton:hover { background: var(--prune-fonce); }
      button.secondaire:hover { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
      button.danger:hover { background: var(--erreur-fond); }
      .bouton-theme:hover { background: var(--muted); color: var(--foreground); }
      .onglets button:hover { background: color-mix(in srgb, var(--foreground) 6%, transparent); color: var(--foreground); }
      .onglets button[aria-selected="true"]:hover { background: color-mix(in srgb, var(--foreground) 10%, var(--muted)); }
    }
    @media (prefers-reduced-motion: reduce) {
      button, .lien-bouton, .bouton-theme { transition: none; }
    }
    /* Sélecteur segmenté : un seul encadré, deux segments côte à côte, même sur petit écran. */
    .onglets {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0;
      margin: 0 0 1rem;
      padding: 0.25rem;
      border: 1px solid var(--border);
      border-radius: var(--rayon-controle);
      background: var(--muted);
    }
    .onglets button {
      margin: 0;
      min-width: 0;
      padding: 0.5rem 0.5rem;
      background: transparent;
      color: var(--muted-foreground);
      border: 0;
      border-radius: 0.5rem;
      white-space: normal;
      font-size: 0.875rem;
    }
    /* L’onglet choisi est une marche de surface : le prune reste au bouton d’envoi. */
    .onglets button[aria-selected="true"] {
      background: color-mix(in srgb, var(--foreground) 10%, var(--muted));
      color: var(--foreground);
      border-color: transparent;
    }
    .onglets button:active { background: color-mix(in srgb, var(--foreground) 6%, transparent); color: var(--foreground); }
    .onglets button[aria-selected="true"]:active { background: color-mix(in srgb, var(--foreground) 10%, var(--muted)); }
    .bouton-nip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin: 0 0 1.25rem;
      padding-inline: 1.25rem;
    }
    .bouton-nip svg {
      width: 1.25rem;
      height: 1.25rem;
      flex: none;
      margin-inline-start: 0.25rem;
    }
    .bouton-nip span { margin-inline-end: 0.25rem; }
    .repli-identifiants { margin: 0; border: 0; background: transparent; }
    .repli-identifiants > summary {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 2.75rem;
      margin: 0;
      padding: 0.5rem 1.25rem;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: var(--muted);
      color: var(--foreground);
      font-weight: 600;
      list-style: none;
      cursor: pointer;
      text-align: center;
    }
    .repli-identifiants > summary::-webkit-details-marker { display: none; }
    .repli-identifiants > summary::marker { content: ""; }
    .repli-identifiants[open] > summary { margin-bottom: 1rem; }
    .erreur, .succes, [data-retour]:not(:empty) {
      margin: 0 0 0.75rem;
      padding: 0.75rem 0.75rem;
      border-radius: var(--rayon-champ);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .erreur, [data-retour]:not(:empty) { background: var(--erreur-fond); color: var(--erreur-texte); }
    .succes { background: var(--succes-fond); color: var(--succes-texte); }
    [data-retour]:empty { display: none; }
    .avis {
      margin: 1rem 0 0;
      padding: 0.5rem 0.75rem;
      border-radius: var(--rayon-champ);
      background: var(--muted);
      font-size: 0.9375rem;
      font-weight: 400;
    }
    .avis { margin: 0 0 0.75rem; font-weight: 600; }
    .note { margin: 0.75rem 0 0; font-size: 0.875rem; }
    altcha-widget { display: block; width: 100%; margin: 0 0 1rem; }
    .altcha { max-width: 100%; width: 100%; border-radius: 0.75rem; }
    /* Connexion : widget actif mais hors écran ; les erreurs s’affichent sous le formulaire. */
    .altcha-discret {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    .altcha-discret .altcha-checkbox { display: none; }
    .normes summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      cursor: pointer;
      list-style: none;
    }
    .normes summary strong { display: block; font-size: 1rem; }
    .normes summary small { display: block; font-size: 0.8125rem; font-weight: 400; }
    .chevron { width: 1.1rem; height: 1.1rem; flex: none; color: var(--prune); }
    .normes-corps { padding: 0 1rem 1rem; border-top: 1px solid var(--border); }
    .normes-note { margin: 0.75rem 0 0; color: var(--muted-foreground); font-size: 0.875rem; }
    .normes ul { list-style: none; margin: 0.375rem 0 0; padding: 0; }
    .normes li { margin: 0; padding: 0.75rem 0; border-top: 1px solid var(--border); }
    .normes li:first-child { border-top: 0; }
    .normes .ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; margin: 0; font-weight: 600; }
    .normes a { color: var(--md-sys-color-primary); font-weight: 600; display: inline-flex; align-items: center; min-height: 44px; white-space: nowrap; }
    .normes-liens { display: flex; flex-wrap: wrap; align-items: center; column-gap: 0.5rem; }
    .autres summary small { display: block; font-size: 0.8125rem; font-weight: 400; }
    /* Même largeur que la carte, ouvert ou fermé : rien ne saute à l’ouverture. */
    .pour-organismes {
      position: relative;
      z-index: 1;
      display: grid;
      gap: 0.75rem;
      width: min(28rem, 100%);
      max-width: 100%;
    }
    .pour-organismes > details { width: 100%; min-width: 0; margin: 0; }
    .pour-organismes .autres {
      background: var(--card);
      border-radius: var(--rayon-carte);
      box-shadow: var(--ombre);
    }
    .pour-organismes .autres summary { padding: 0.75rem 1rem; }
    .pour-organismes .autres summary > span { display: block; }
    .pour-organismes .autres summary strong { display: block; font-size: 1rem; }
    .pour-organismes .autres .chevron { width: 1.1rem; height: 1.1rem; }
    .pour-organismes .autres-corps { padding: 0.75rem 1rem 1rem; border-top: 1px solid var(--border); }
    .pastille {
      display: inline-block;
      padding: 0.125rem 0.5rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .pastille.en-place { background: color-mix(in srgb, var(--prune) 14%, var(--card)); color: var(--prune); }
    .pastille.vise { background: var(--muted); color: var(--foreground); }
    .pastille.horizon,
    .pastille.cible { background: transparent; color: var(--muted-foreground); border: 1px solid var(--input); }
    .normes li p + p { margin: 0.25rem 0 0; font-size: 0.9375rem; }
    .entete {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.25rem;
    }
    .entete h1 { margin: 0; }
    .entete form { margin: 0; flex: 0 1 auto; }
    .entete button { width: auto; min-width: 9.5rem; margin: 0; }
    .fiche {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem 1.25rem;
      padding: 1rem 0;
      border-top: 1px solid var(--border);
    }
    .fiche-texte { min-width: 0; flex: 1 1 16rem; }
    .fiche-texte strong { display: block; }
    .identifiant, .meta { display: block; overflow-wrap: anywhere; }
    .identifiant { color: var(--foreground); font-weight: 400; }
    .meta { color: var(--muted-foreground); font-size: 0.875rem; margin-top: 0.125rem; }
    time.meta { white-space: nowrap; }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0;
      flex: 1 1 15rem;
      justify-content: flex-end;
      align-items: center;
    }
    .actions button { width: auto; flex: 1 1 7.5rem; margin: 0; max-width: 11rem; }
    .confirmer { flex: 0 0 auto; margin: 0; }
    .confirmer summary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2.75rem;
      margin: 0;
      padding: 0.5rem 1rem;
      border: 1px solid var(--destructive);
      border-radius: 999px;
      background: transparent;
      color: var(--destructive);
      font-weight: 600;
      list-style: none;
      cursor: pointer;
    }
    .confirmer summary::-webkit-details-marker { display: none; }
    .confirmer summary::marker { content: ""; }
    .confirmer[open] { flex-basis: 100%; }
    .confirmer[open] summary { margin-bottom: 0.375rem; }
    .confirmer p { margin: 0.375rem 0; color: var(--muted-foreground); font-size: 0.875rem; font-weight: 400; }
    .vide { margin: 0.375rem 0 0.75rem; color: var(--muted-foreground); }
    .compte-pastille {
      display: inline-block;
      margin-left: 0.375rem;
      padding: 0.125rem 0.5rem;
      border-radius: 999px;
      background: var(--muted);
      font-size: 0.75rem;
    }
    :focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
    @media (max-width: 40rem) {
      body {
        justify-content: flex-start;
        padding: calc(env(safe-area-inset-top, 0px) + 0.5rem) max(0.5rem, env(safe-area-inset-right, 0px)) calc(1.5rem + env(safe-area-inset-bottom, 0px)) max(0.5rem, env(safe-area-inset-left, 0px));
      }
      .carte { padding: 1.25rem clamp(0.75rem, 3vw, 1rem) 1rem; }
      .entete button, .actions button, .confirmer button, .confirmer summary { width: 100%; max-width: none; }
      .confirmer { flex-basis: 100%; }
    }
    /* Bouton clair / sombre : dans la carte, sur la ligne de la marque. */
    .entete-carte {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin: 0 0 0.25rem;
    }
    .entete-carte .marque { margin: 0; min-width: 0; }
    .bouton-theme {
      position: static;
      z-index: 5;
      flex: none;
      display: inline-grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      min-width: 2.75rem;
      min-height: 2.75rem;
      margin: 0;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: var(--muted);
      color: var(--foreground);
      box-shadow: none;
      cursor: pointer;
    }
    .bouton-theme:active { background: var(--muted); color: var(--foreground); }
    .bouton-theme:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
    .bouton-theme svg { width: 1.2rem; height: 1.2rem; }
    .bouton-theme .icone-soleil { display: none; }
    html.dark .bouton-theme .icone-soleil { display: block; }
    html.dark .bouton-theme .icone-lune { display: none; }
    @media (prefers-color-scheme: dark) {
      html:not(.clair) .bouton-theme .icone-soleil { display: block; }
      html:not(.clair) .bouton-theme .icone-lune { display: none; }
    }
`;

export function htmlEnteteCarte() {
  return `<div class="entete-carte">
    <p class="marque">Unira</p>
    <button type="button" class="bouton-theme" id="theme-connexion" aria-pressed="false" aria-label="Activer le thème sombre" title="Activer le thème sombre">${ICONE_LUNE}${ICONE_SOLEIL}</button>
  </div>`;
}

export const MENTION_COPYLEFT = `<span class="symbole-copyleft" aria-label="Copyleft">©</span>&nbsp;2026&nbsp;Charles Tison`;

export function htmlPiedLicence({ barre = false } = {}) {
  if (barre) {
    return `<p class="pied-licence"><span class="nav-libelle">Logiciel libre · </span><a href="/licences/">AGPL-3.0</a><span class="nav-libelle"><br>${MENTION_COPYLEFT}<br><a href="/confidentialite/">Confidentialité</a> · <a href="/conditions/">Conditions</a></span></p>`;
  }
  return `<p class="pied-licence">Logiciel libre · <a href="/licences/">AGPL-3.0</a> · ${MENTION_COPYLEFT}<br><a href="/confidentialite/">Confidentialité</a> · <a href="/conditions/">Conditions</a></p>`;
}

export const STYLE_DF = `
    .bloc-df { margin: 0 0 1rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--rayon-controle); background: var(--muted); }
    .bloc-df[hidden] { display: none; }
    .bloc-df h2 { margin: 0 0 0.25rem; }
    .etape-df { margin: 0.75rem 0 0.5rem; font-weight: 600; }
    .qr { display: flex; justify-content: center; min-height: 4rem; }
    .qr svg { width: min(12rem, 60vw); height: auto; border-radius: 0.5rem; }
    .cle-df { display: grid; gap: 0.25rem; justify-items: center; margin: 0.75rem 0 0; }
    .cle-df code { font: 600 1rem/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.06em; overflow-wrap: anywhere; text-align: center; }
    .date-naissance { margin: 0 0 0.75rem; padding: 0; border: 0; min-width: 0; }
    .date-naissance legend { padding: 0; margin: 0 0 0.25rem; font-weight: 600; }
    .date-naissance-champs { display: grid; grid-template-columns: minmax(0, 5rem) minmax(0, 1fr) minmax(0, 6rem); gap: 0.5rem; }
    .date-naissance .champ { margin: 0; font-weight: 400; }
    .date-naissance select { width: 100%; min-height: 2.75rem; }
    fieldset.joindre .champ-joindre { display: none; }
    fieldset.joindre:has(input[name="moyen"]:checked) .champ-joindre { display: grid; }
    .select-materiel { display: grid; position: relative; min-width: 0; width: 100%; }
    .select-materiel > .select-natif-masque {
      position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; pointer-events: none;
    }
    .select-materiel md-outlined-select {
      width: 100%; min-width: 0;
      --md-outlined-select-text-field-container-shape: var(--rayon-champ);
      --md-outlined-select-text-field-input-text-color: var(--foreground);
      --md-outlined-select-text-field-input-text-size: 1rem;
      --md-outlined-select-text-field-outline-color: var(--input);
      --md-outlined-field-container-shape: var(--rayon-champ);
      --md-outlined-field-top-space: 0.5rem;
      --md-outlined-field-bottom-space: 0.5rem;
      --md-outlined-field-leading-space: 0.75rem;
      --md-outlined-field-trailing-space: 0.75rem;
      --md-outlined-field-content-size: 1rem;
      --md-outlined-field-outline-color: var(--input);
      --md-sys-color-on-surface: var(--foreground);
      --md-sys-color-on-surface-variant: var(--muted-foreground);
      --md-sys-color-outline: var(--input);
      --md-sys-color-outline-variant: var(--border);
      --md-sys-color-surface: var(--card);
      --md-sys-color-surface-container: var(--card);
      --md-sys-color-surface-container-highest: var(--muted);
      --md-menu-container-color: var(--card);
    }
    .intitule { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
    .codes-df { list-style: none; margin: 0 0 0.5rem; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0.25rem 0.75rem; }
    .codes-df code { font: 400 0.9375rem/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; }
    .choix-df { margin-top: 0.5rem; }
    .actions-df { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin: 0 0 0.5rem; }
    .actions-df button { margin-top: 0; padding-inline: 0.25rem; font-size: 0.875rem; }
    @media (max-width: 22.5rem) { .actions-df { grid-template-columns: 1fr; } }
    .bloc-df > button[data-df-copier-cle] { margin-top: 0.5rem; }
    .snackbar {
      position: fixed; z-index: 30; left: 50%; bottom: max(1rem, env(safe-area-inset-bottom));
      transform: translate(-50%, 1rem); opacity: 0; pointer-events: none;
      box-sizing: border-box; width: max-content; max-width: calc(100vw - 2rem); min-height: 3rem; display: flex; align-items: center;
      padding: 0.5rem 1rem; border-radius: 0.25rem; background: var(--foreground); color: var(--background);
      font-size: 0.875rem; line-height: 1.43; box-shadow: 0 3px 5px -1px rgba(0,0,0,.2), 0 6px 10px rgba(0,0,0,.14), 0 1px 18px rgba(0,0,0,.12);
      transition: opacity 150ms ease, transform 150ms ease;
    }
    .snackbar.visible { opacity: 1; transform: translate(-50%, 0); }
    @media (prefers-reduced-motion: reduce) { .snackbar { transition: none; } }
    .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .assistant .etape[hidden], .df-etapes[hidden] { display: none; }
    .assistant .etape h2 { margin: 0 0 1rem; font-size: 1.125rem; font-weight: 600; letter-spacing: -0.01em; }
    .assistant .etape h2:focus { outline: none; }
    .assistant .etape h2:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; border-radius: 0.25rem; }
    .assistant .etape .etape-df { margin: -0.5rem 0 0.75rem; font-weight: 400; color: var(--muted-foreground); }
    .assistant .df-etapes .qr svg { width: min(13rem, 62vw); }
    .progression { height: 0.25rem; margin: 0 0 1.25rem; border-radius: 999px; background: var(--muted); overflow: hidden; }
    .progression[hidden] { display: none; }
    .progression span { display: block; height: 100%; width: var(--avance, 0%); border-radius: inherit; background: var(--marque-couleur, var(--prune)); transition: width 200ms ease-out; }
    @media (prefers-reduced-motion: reduce) { .progression span { transition: none; } }
    .nav-etapes { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-top: 0.75rem; }
    .nav-etapes button { width: auto; min-width: 6.5rem; margin: 0; }
    .nav-etapes button[hidden] { display: none; }
    .nav-etapes [data-suivant], .nav-etapes [data-envoyer] { margin-inline-start: auto; }
    button.texte { min-width: 0; padding-inline: 0.75rem; background: transparent; color: var(--marque-couleur, var(--prune)); }
    button.texte:active { background: color-mix(in srgb, var(--marque-couleur, var(--prune)) 10%, transparent); }
    @media (hover: hover) and (pointer: fine) { button.texte:hover { background: color-mix(in srgb, var(--marque-couleur, var(--prune)) 10%, transparent); } }
    .applis-df { margin: 0.75rem 0 0; border: 1px solid var(--border); border-radius: var(--rayon-champ); background: var(--card); }
    .applis-df summary { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-height: 2.75rem; padding: 0.5rem 0.75rem; cursor: pointer; font-weight: 600; list-style: none; }
    .applis-df summary::-webkit-details-marker { display: none; }
    .applis-df summary::marker { content: ""; }
    .applis-df .chevron { width: 0.95rem; height: 0.95rem; color: var(--muted-foreground); }
    .applis-df[open] .chevron { transform: rotate(180deg); }
    .applis-df ul { list-style: none; margin: 0; padding: 0 0.75rem 0.25rem; }
    .applis-df li { display: grid; gap: 0; padding: 0.5rem 0 0; border-top: 1px solid var(--border); }
    .nom-appli { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; }
    .pastille-libre { padding: 0.125rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: var(--succes-fond); color: var(--succes-texte); }
    .liens-appli { display: flex; flex-wrap: wrap; column-gap: 1.25rem; }
    .liens-appli a { display: inline-flex; align-items: center; min-height: 2.75rem; font-weight: 600; }
    .renvoi-lien { margin: 0 0 1rem; }
    .liens-aide { display: flex; flex-direction: column; gap: 0.25rem; margin: 1rem 0 0; text-align: center; }
    .liens-aide a { display: inline-block; padding: 0.5rem; color: var(--prune, #6c2163); font-weight: 600; }
    .aide-carte { margin: 0 0 1rem; }
    .etat-ligne { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 0.75rem; margin: 0 0 0.25rem; font-weight: 600; }
    .pastille-etat { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 999px; font-size: 0.8125rem; font-weight: 600; border: 1px solid var(--border); background: var(--muted); color: var(--foreground); }
    .pastille-etat[data-etat="confirme"] { background: var(--succes-fond); color: var(--succes-texte); border-color: transparent; }
    .adresse-confirmee { margin: 0 0 1rem; color: var(--muted-foreground); overflow-wrap: anywhere; }
    .feuille-impression { display: none; }
    @media print {
      @page { margin: 12mm; }
      body > *:not(.feuille-impression) { display: none !important; }
      html, body { background: #fff !important; color: #000 !important; }
      .feuille-impression { display: block; color: #000; background: #fff; font-family: system-ui, sans-serif; }
      .feuille-impression h1 { font-size: 20pt; margin: 0 0 12pt; color: #000; }
      .feuille-impression p { font-size: 12pt; margin: 0 0 4pt; }
      .feuille-codes { list-style: none; margin: 18pt 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(130pt, 1fr)); gap: 10pt 18pt; }
      .feuille-codes li { display: flex; align-items: center; gap: 8pt; break-inside: avoid; }
      .feuille-codes code { font: 600 14pt/1.4 ui-monospace, Menlo, Consolas, monospace; color: #000; letter-spacing: 0.02em; white-space: nowrap; }
      .feuille-codes .case { flex: none; width: 11pt; height: 11pt; border: 1.5pt solid #000; border-radius: 2pt; }
    }
`;

export function coquille({ titre, corps, feuilles = "", scripts = "" }) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="author" content="Charles Tison">
  <meta name="theme-color" content="#fffcfd" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1a1418" media="(prefers-color-scheme: dark)">
  <title>${echapper(titre)}</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/icones/apple-touch-icon.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Unira">
  <script src="/js/theme-connexion.js"></script>
  ${feuilles}
  <style>${STYLE}${STYLE_DF}</style>
</head>
<body ${SANS_GESTIONNAIRE}>
  ${corps}
  ${htmlPiedLicence()}
  ${scripts}
</body>
</html>`;
}

function texteAlerte(erreur, vue) {
  if (erreur === "identifiants") return "Identifiant ou mot de passe incorrect.";
  if (erreur === "attente") return "Votre demande de compte est en attente d’approbation. Vous pourrez vous connecter ici dès qu’elle aura été approuvée.";
  if (erreur === "retire") return "Cet accès n’est plus disponible.";
  if (erreur === "limite" && vue === "demande") return "Trop de demandes ont été envoyées. Réessayez plus tard.";
  if (erreur === "limite") return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (erreur === "admin-inactif") return "L’accès administrateur n’est pas encore configuré sur ce serveur.";
  if (erreur === "captcha") return "La vérification antirobot a échoué. Réessayez.";
  if (erreur === "2fa") return "Le code de double authentification est incorrect ou a expiré. Reprenez la configuration.";
  if (erreur === "champs") return "Vérifiez le nom, l’identifiant, le type d’accès et le mot de passe (10 caractères au minimum).";
  if (erreur === "origine") return "La demande n’a pas pu être envoyée depuis cette page. Rechargez-la, puis réessayez.";
  if (erreur === "nip-bloque") return "Trop d’essais : par sécurité, le NIP de ce téléphone est effacé. Connectez-vous avec votre mot de passe, puis choisissez un nouveau NIP.";
  if (erreur === "courriel") return "Entrez un courriel valide.";
  if (String(erreur).startsWith("naissance-")) return MESSAGES_NAISSANCE[String(erreur).slice(10)] ?? MESSAGES_NAISSANCE.invalide;
  if (erreur === "age") return MESSAGES_NAISSANCE.case;
  if (erreur === "nom") return "Entrez votre prénom et votre nom, en lettres (traits d’union et apostrophes permis).";
  if (erreur === "lien-session") return "Reconnectez-vous pour renvoyer le lien.";
  if (erreur === "nip-efface") return "Le NIP de ce téléphone n’est plus valide. Connectez-vous avec votre mot de passe, puis choisissez un nouveau NIP.";
  return "";
}

function normes() {
  return `<details class="normes">
    <summary>
      <span>
        <strong>Normes, sécurité et licences libres</strong>
        <small>Le détail pour les partenaires</small>
      </span>
      <svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </summary>
    <div class="normes-corps">
      <p class="normes-note">Le cadre visé guide le déploiement en production. Ce n’est pas une certification déjà délivrée, et aucune certification ISO n’est revendiquée.</p>
      <ul>
        <li>
          <p class="ligne"><a href="https://www.gnu.org/licenses/agpl-3.0.fr.html" target="_blank" rel="noopener noreferrer">GNU AGPL-3.0</a> <span class="pastille en-place">En place</span></p>
          <p>Licence libre forte du code d’Unira. Elle le laisse public et auditable : un partenaire peut le lire, et le projet ne peut pas être enfermé chez un fournisseur privé.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://openfontlicense.org/" target="_blank" rel="noopener noreferrer">SIL Open Font License 1.1</a> <span class="pastille en-place">En place</span></p>
          <p>Licence libre des polices Inter et Fraunces de l’interface. On peut les utiliser et les modifier sans redevance ni logiciel propriétaire.</p>
        </li>
        <li>
          <p class="ligne">PDF.js, qrcode-generator, ALTCHA <span class="pastille en-place">En place</span></p>
          <p>Briques libres (Apache-2.0 et MIT), servies par Unira : aucun script ni aucune police n’est chargé chez un tiers. <a href="/licences/">Voir toutes les licences</a>.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25" target="_blank" rel="noopener noreferrer">Loi 25 du Québec</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Loi québécoise sur la protection des renseignements personnels. Pour Unira, elle vise un consentement qu’on donne et qu’on retire point par point, le moins de données possible, un journal des accès et un hébergement au Canada.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://owasp.org/www-project-application-security-verification-standard/" target="_blank" rel="noopener noreferrer">OWASP ASVS</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Standard international pour vérifier la sécurité d’une application Web. Pour Unira, il oriente le chiffrement des données en transit (TLS) et au repos, le moindre privilège et la récupération d’accès : un intervenant actif au dossier vérifie l’identité en personne, et chaque récupération est inscrite au journal que la personne consulte. Unira ne gère pas d’argent et ne tient pas de dossier clinique.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://www.w3.org/TR/WCAG21/" target="_blank" rel="noopener noreferrer">WCAG 2.1 AA</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Référence internationale d’accessibilité Web. Elle sert à rendre Unira lisible et utilisable au clavier comme avec un lecteur d’écran, avec un contraste suffisant.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://www.quebec.ca/gouvernement/ministeres-organismes/cybersecurite-numerique/publications/standard-accessibilite-sites-web" target="_blank" rel="noopener noreferrer">SGQRI 008</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Standard d’accessibilité Web du gouvernement du Québec. Il reprend les règles du WCAG pour les services publics ; Unira s’en sert comme repère, sans attestation déjà délivrée.</p>
        </li>
        <li>
          <p class="ligne">Audit indépendant <span class="pastille horizon">Horizon</span></p>
          <p class="normes-liens"><a href="https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2" target="_blank" rel="noopener noreferrer">SOC 2 Type II</a> <span aria-hidden="true">·</span> <a href="https://www.iso.org/standard/27001" target="_blank" rel="noopener noreferrer">ISO/IEC 27001</a></p>
          <p>À mesure du déploiement national, Unira vise un audit indépendant de ses contrôles de sécurité et de gouvernance. C’est un objectif futur : aucune certification n’est revendiquée aujourd’hui.</p>
        </li>
        <li>
          <p class="ligne">Hébergement hybride <span class="pastille cible">Cible de production</span></p>
          <p>Unira prévoit de garder les dossiers, les courriels, les textos et les journaux d’accès sur un serveur au Québec, avec du logiciel libre qu’on peut vérifier, sans logiciel propriétaire au cœur du système. Entre la personne et ce serveur, Cloudflare servirait seulement de bouclier contre les attaques et d’accélérateur pour le site : les échanges seraient chiffrés, et aucune donnée personnelle n’y serait conservée. Les sauvegardes, elles aussi chiffrées, resteraient au Canada. Ce choix vise la résidence des données prévue par la Loi 25. Grâce au logiciel libre, il n’y a pas de licences à payer, sans rien céder sur la sécurité : chiffrement, sauvegardes, mises à jour et protection contre les attaques. La démo actuelle reste entièrement chez Cloudflare.</p>
        </li>
      </ul>
    </div>
  </details>`;
}

export function htmlConnexion({
  erreur = "",
  demandeEnregistree = false,
  espace = "membre",
  lienInvalide = false,
  sessionExpiree = false,
  vue = "connexion",
  valeurs = {},
  origine = "",
  inscriptionsOuvertes = true,
  appli = false,
  avisNip = "",
  nipDisponible = false,
  renvoiCourriel = false,
  avisRenvoi = "",
} = {}) {
  const vueDemande = vue === "demande";
  if (!erreur && avisNip === "bloque") erreur = "nip-bloque";
  if (!erreur && avisNip === "efface") erreur = "nip-efface";
  const choixEspace = ["membre", "intervenant", "admin"].includes(espace) ? espace : "membre";
  const role = valeurs.role === "intervenant" ? "intervenant" : valeurs.role === "membre" ? "membre" : "";
  const texte = lienInvalide
    ? "Ce lien d’accès temporaire a expiré ou n’est plus valide. Demandez-en un nouveau, ou connectez-vous avec l’identifiant de la démonstration."
    : texteAlerte(erreur, vueDemande ? "demande" : "connexion");
  const alerte = texte ? `<p class="erreur" role="alert">${texte}</p>` : "";
  const avisSession = !texte && sessionExpiree
    ? `<p class="succes" role="status">Vous avez été déconnecté pour protéger vos informations. Ce que vous écriviez a été effacé de cet appareil. Reconnectez-vous pour continuer.</p>`
    : "";
  const avisOublie = !texte && avisNip === "oublie"
    ? `<p class="succes" role="status">Ce téléphone a oublié votre NIP. Connectez-vous avec votre mot de passe.</p>`
    : "";
  const boutonNip = nipDisponible
    ? `<a class="lien-bouton bouton-nip" href="/app/">${ICONE_CADENAS}<span>Déverrouiller avec mon NIP</span></a>`
    : "";
  const ouvrirIdentifiants = Boolean(texte || sessionExpiree || avisNip || demandeEnregistree || vueDemande);
  const succes = !texte && demandeEnregistree
    ? `<p class="succes" role="status">${demandeEnregistree === "courriel"
      ? "Demande enregistrée. Confirmez votre courriel avec le lien reçu."
      : "Demande enregistrée. Vous pourrez vous connecter ici dès qu’elle aura été approuvée."}</p>`
    : "";
  // Demande en attente, courriel non confirmé : renvoi du lien après le bon mot de passe.
  const avisLien = avisRenvoi === "envoye"
    ? `<p class="succes" role="status">Lien de confirmation renvoyé.</p>`
    : avisRenvoi === "limite" ? `<p class="erreur" role="alert">Trop de renvois. Réessayez plus tard.</p>` : "";
  const renvoi = renvoiCourriel
    ? `${avisLien}<form class="renvoi-lien" method="post" action="/connexion/renvoyer-lien" ${SANS_GESTIONNAIRE}>
        <p class="etat-ligne"><span>Courriel</span><span class="pastille-etat" data-etat="non_confirme">Non confirmé</span></p>
        <button type="submit" class="secondaire">Renvoyer le lien</button>
      </form>`
    : "";
  const chainesConnexion = echapper(JSON.stringify(CHAINES_ALTCHA_CONNEXION));
  const worker = echapper(`${origine}/vendor/altcha/worker.js`);
  // Assistant par étapes : une action par écran, la double authentification à la fin (tous sauf usager).
  const etapeInitiale = !erreur ? "nom"
    : erreur === "courriel" ? "identifiant"
    : erreur === "nom" ? "nom"
    : String(erreur).startsWith("naissance-") ? (role === "intervenant" ? "age" : "naissance")
    : valeurs.nom && valeurs.identifiant && role ? "mot"
    : "nom";
  const estCourriel = role === "intervenant";
  const naissance = {
    jour: valeurs.naissance?.jour ?? valeurs.naissance_jour ?? "",
    mois: valeurs.naissance?.mois ?? valeurs.naissance_mois ?? "",
    annee: valeurs.naissance?.annee ?? valeurs.naissance_annee ?? "",
  };
  const formulaireDemande = inscriptionsOuvertes
    ? `<form id="formulaire-demande" class="assistant" method="post" action="/connexion/demande" novalidate data-etape-initiale="${etapeInitiale}" ${SANS_GESTIONNAIRE}>
        <div class="progression" role="progressbar" aria-label="Progression de la demande" aria-valuemin="1" aria-valuemax="5" aria-valuenow="1" hidden><span></span></div>
        <section class="etape" data-etape="nom" aria-labelledby="titre-etape-nom">
          <h2 id="titre-etape-nom" tabindex="-1">Prénom et nom</h2>
          <p class="aide">Tels qu’ils figurent sur vos pièces d’identité.</p>
          <label class="champ">Prénom
            <input id="prenom-demande" name="prenom" type="text" autocapitalize="words" spellcheck="false" maxlength="50" value="${echapper(valeurs.prenom ?? "")}" required ${CHAMP_PRENOM}>
          </label>
          <label class="champ">Nom
            <input id="nom-famille-demande" name="nom_famille" type="text" autocapitalize="words" spellcheck="false" maxlength="50" value="${echapper(valeurs.nomFamille ?? valeurs.nom_famille ?? "")}" required ${CHAMP_NOM_FAMILLE}>
          </label>
        </section>
        <section class="etape" data-etape="type" aria-labelledby="titre-etape-type">
          <h2 id="titre-etape-type" tabindex="-1">Type d’accès</h2>
          <fieldset>
            <legend class="sr-only">Type d’accès demandé</legend>
            <label class="choix">
              <input type="radio" name="role" value="membre"${role === "membre" ? " checked" : ""} required>
              <span><strong>Usager</strong></span>
            </label>
            <label class="choix">
              <input type="radio" name="role" value="intervenant"${role === "intervenant" ? " checked" : ""} required>
              <span><strong>Intervenant</strong></span>
            </label>
          </fieldset>
        </section>
        <section class="etape" data-etape="naissance" data-usager aria-labelledby="titre-etape-naissance">
          <h2 id="titre-etape-naissance" tabindex="-1">Date de naissance</h2>
          <p class="notice" role="note">Sous 14 ans, la loi exige l’accord d’un parent.</p>
          <fieldset class="date-naissance">
            <legend class="sr-only">Date de naissance</legend>
            <div class="date-naissance-champs">
            <label class="champ">Jour
              <input id="naissance-jour" name="naissance_jour" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${echapper(naissance.jour)}" ${SANS_GESTIONNAIRE}>
            </label>
            <label class="champ">Mois
              <select id="naissance-mois" name="naissance_mois" ${SANS_GESTIONNAIRE}>
                <option value="">—</option>
                ${MOIS_NAISSANCE.map((libelle, rang) => `<option value="${rang + 1}"${String(naissance.mois) === String(rang + 1) ? " selected" : ""}>${libelle}</option>`).join("")}
              </select>
            </label>
            <label class="champ">Année
              <input id="naissance-annee" name="naissance_annee" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${echapper(naissance.annee)}" ${SANS_GESTIONNAIRE}>
            </label>
            </div>
          </fieldset>
        </section>
        <section class="etape" data-etape="age" data-intervenant aria-labelledby="titre-etape-age">
          <h2 id="titre-etape-age" tabindex="-1">Âge</h2>
          <label class="choix">
            <input id="age14-demande" type="checkbox" name="age14" value="oui"${valeurs.age14 === "oui" ? " checked" : ""} ${SANS_GESTIONNAIRE}>
            <span>J’ai 14 ans ou plus</span>
          </label>
          <p class="notice" role="note">Sous 14 ans, la loi exige l’accord d’un parent.</p>
        </section>
        <section class="etape" data-etape="identifiant" aria-labelledby="titre-etape-identifiant">
          <h2 id="titre-etape-identifiant" tabindex="-1" data-titre-identifiant>${estCourriel ? "Votre courriel" : "Votre identifiant"}</h2>
          <label class="champ"><span data-libelle-identifiant>${estCourriel ? "Courriel" : "Identifiant ou courriel"}</span>
            <input id="identifiant-demande" name="identifiant" type="${estCourriel ? "email" : "text"}" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="120" value="${echapper(valeurs.identifiant ?? "")}" required ${SANS_GESTIONNAIRE}>
          </label>
        </section>
        <section class="etape" data-etape="mot" aria-labelledby="titre-etape-mot">
          <h2 id="titre-etape-mot" tabindex="-1">Mot de passe</h2>
          <label class="champ">Mot de passe choisi
            <input id="mot-demande" type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
            <span class="aide">Au moins 10 caractères.</span>
          </label>
          <label class="champ">Confirmer le mot de passe
            <input id="confirmation-demande" type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
          </label>
        </section>
        <section class="etape" data-etape="motif" aria-labelledby="titre-etape-motif">
          <h2 id="titre-etape-motif" tabindex="-1">Motif ou organisme</h2>
          <label class="champ"><span><span class="sr-only">Motif ou organisme </span><span class="aide">Facultatif</span></span>
            <textarea name="motif" maxlength="400" ${SANS_GESTIONNAIRE}>${echapper(valeurs.motif ?? "")}</textarea>
          </label>
        </section>
        ${htmlBlocDoubleFacteur({ etapes: true, masque: !estCourriel })}
        <altcha-widget class="altcha-discret" challengeurl="/captcha" workerurl="${worker}" workers="1" hidefooter hidelogo name="altcha" strings="${chainesConnexion}"></altcha-widget>
        <p data-retour role="status"></p>
        <div class="nav-etapes">
          <button type="button" class="texte" data-precedent hidden>Retour</button>
          <button type="button" data-suivant>Suivant</button>
          <button type="submit" data-envoyer>Envoyer la demande</button>
        </div>
      </form>`
    : `<p class="notice" role="note">Les demandes de compte sont temporairement fermées. Vous pourrez envoyer une demande lorsque l’ouverture sera rétablie.</p>`;
  const corps = `<main class="carte">
    ${htmlEnteteCarte()}
    <p class="mention">Démonstration protégée — données fictives</p>
    <h1 id="titre-connexion">${vueDemande ? "Demander un compte" : "Connexion"}</h1>
    ${alerte}${renvoi}${avisSession}${avisOublie}${succes}
    ${boutonNip}
    ${nipDisponible ? `<details class="repli-identifiants"${ouvrirIdentifiants ? " open" : ""}><summary>Utiliser mon mot de passe</summary><div class="repli-corps">` : ""}
    <div class="onglets" role="tablist" aria-label="Connexion ou demande de compte">
      <button type="button" id="onglet-connexion" role="tab" aria-selected="${vueDemande ? "false" : "true"}" aria-controls="panneau-connexion">Connexion</button>
      <button type="button" id="onglet-demande" role="tab" aria-selected="${vueDemande ? "true" : "false"}" aria-controls="panneau-demande">Demander un compte</button>
    </div>
    <div id="panneau-connexion" role="tabpanel" aria-labelledby="onglet-connexion"${vueDemande ? " hidden" : ""}>
      <form id="formulaire-connexion" method="post" action="/connexion" novalidate ${SANS_GESTIONNAIRE}>
        ${choixEspace === "admin"
          ? `<p class="notice acces-secours" role="note">Accès d’administration de secours, par l’identifiant d’administration. Un compte administrateur se connecte normalement. <a href="/connexion">Connexion ordinaire</a></p>`
          : ""}
        <input type="hidden" name="espace" value="${choixEspace === "admin" ? "admin" : "membre"}">
        <label class="champ">Identifiant ou courriel
          <input id="identifiant-connexion" name="identifiant" type="text" autocapitalize="none" spellcheck="false" required ${SANS_GESTIONNAIRE}>
        </label>
        <label class="champ">Mot de passe
          <input id="mot-connexion" name="mot_de_passe" type="password" required ${SANS_GESTIONNAIRE}>
        </label>
        <altcha-widget id="altcha-connexion" class="altcha-discret" auto="onload" challengeurl="/captcha" workerurl="${worker}" workers="1" hidefooter hidelogo name="altcha" strings="${chainesConnexion}"></altcha-widget>
        <p data-retour role="status"></p>
        <button type="submit">Se connecter</button>
      </form>
      ${choixEspace === "admin" ? "" : `<p class="liens-aide"><a href="/connexion/oubli">Mot de passe oublié ?</a><a href="/connexion/aide">Courriel oublié ou plus de téléphone ?</a></p>`}
      <noscript><p class="notice" role="note">La connexion et la demande de compte ont besoin de JavaScript : la vérification antirobot se fait dans le navigateur.</p></noscript>
    </div>
    <div id="panneau-demande" role="tabpanel" aria-labelledby="onglet-demande"${vueDemande ? "" : " hidden"}>
      ${formulaireDemande}
    </div>
    ${nipDisponible ? "</div></details>" : ""}
  </main>
  <div class="pour-organismes">
    <details class="autres">
      <summary>
        <span><strong>Autres types de connexion</strong> <small>Pour les organismes</small></span>
        <svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </summary>
      <div class="autres-corps">
        <p class="autres-note">Prévus hors de cette démonstration. On ne peut pas les choisir ici.</p>
        <ul>
          <li><strong>Tiers autorisé</strong> Proche aidant, comptable, avocat ou mandataire invité par l’usager, limité aux seuls documents partagés avec lui.</li>
          <li><strong>Direction d’organisme</strong> Gestion des comptes intervenants et consultation des journaux d’accès.</li>
          <li><strong>Administration technique Unira</strong> Portail séparé pour la disponibilité des services et le soutien aux organismes, sans aucun accès au contenu des dossiers.</li>
        </ul>
      </div>
    </details>
    ${normes()}
  </div>`;
  return coquille({
    titre: "Connexion — Unira",
    corps,
    feuilles: `<link rel="stylesheet" href="/vendor/altcha/altcha.css">`,
    scripts: `<script type="module" src="/vendor/altcha/altcha.js"></script>
  <script type="module" src="/js/connexion-compte.js"></script>
  <script type="module" src="/js/champs-publics.js"></script>`,
  });
}

/* Applications d’authentification proposées à qui n’en a pas : la libre d’abord (Ente Auth, code
   ouvert, Android et iOS), puis les plus connues. Liens officiels vérifiés le 6 décembre 2026. */
export const APPLIS_AUTHENTIFICATION = [
  {
    nom: "Ente Auth",
    libre: true,
    liens: [
      ["Android", "https://play.google.com/store/apps/details?id=io.ente.auth"],
      ["iPhone", "https://apps.apple.com/ca/app/ente-auth/id6444121398"],
      ["Site", "https://ente.io/auth"],
    ],
  },
  {
    nom: "Google Authenticator",
    liens: [
      ["Android", "https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"],
      ["iPhone", "https://apps.apple.com/ca/app/google-authenticator/id388497605"],
    ],
  },
  {
    nom: "Microsoft Authenticator",
    liens: [
      ["Android", "https://play.google.com/store/apps/details?id=com.azure.authenticator"],
      ["iPhone", "https://apps.apple.com/ca/app/microsoft-authenticator/id983156458"],
    ],
  },
];

export function htmlApplisAuthentification() {
  const lignes = APPLIS_AUTHENTIFICATION.map((appli) => `<li>
          <span class="nom-appli"><strong>${echapper(appli.nom)}</strong>${appli.libre ? `<span class="pastille-libre">Libre</span>` : ""}</span>
          <span class="liens-appli">${appli.liens.map(([libelle, url]) => `<a href="${echapper(url)}" target="_blank" rel="noopener noreferrer" aria-label="${echapper(`${appli.nom}, ${libelle}`)}">${echapper(libelle)}</a>`).join("")}</span>
        </li>`).join("");
  return `<details class="applis-df">
        <summary><span>Pas d’application ?</span><svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
        <ul>${lignes}</ul>
      </details>`;
}

/** Copier, télécharger (.txt) et imprimer les codes de secours. Branché par js/codes-secours.js. */
export function htmlActionsCodes() {
  return `<div class="actions-df" role="group" aria-label="Codes de secours">
        <button type="button" class="secondaire" data-df-copier>Copier</button>
        <button type="button" class="secondaire" data-df-telecharger>Télécharger</button>
        <button type="button" class="secondaire" data-df-imprimer>Imprimer</button>
      </div>`;
}

/** Bloc de configuration de la double authentification (QR, clé à saisir, codes de secours, code de confirmation).
 *  Rempli par js/double-facteur-ui.js. Les champs portent jeton_2fa et code_2fa.
 *  etapes : trois écrans de l’assistant de demande (code QR, code à 6 chiffres vérifié, puis codes de secours). */
export function htmlBlocDoubleFacteur({ auto = false, etiquette = "", masque = false, etapes = false } = {}) {
  const qr = `<div class="qr" data-df-qr></div>
      ${htmlApplisAuthentification()}
      <p class="cle-df"><span class="aide">Clé à saisir</span><code data-df-cle></code></p>
      <button type="button" class="secondaire" data-df-copier-cle>Copier la clé</button>`;
  const codes = `<ul class="codes-df" data-df-codes></ul>
      ${htmlActionsCodes()}
      <label class="choix choix-df"><input type="checkbox" name="conserve" value="oui" data-df-conserve><span>J’ai conservé mes codes de secours</span></label>`;
  const champ = `<input type="hidden" name="jeton_2fa" data-df-jeton>
      <label class="champ"><span>Code de vérification</span>
        <input name="code_2fa" data-df-code type="text" inputmode="numeric" maxlength="7" autocomplete="one-time-code" spellcheck="false" autocapitalize="off" ${SANS_GESTIONNAIRE}>
      </label>`;
  if (etapes) {
    return `<div class="df-etapes" data-df${masque ? " hidden" : ""} data-etiquette="${echapper(etiquette)}">
      <section class="etape" data-etape="qr" aria-labelledby="titre-etape-qr">
        <h2 id="titre-etape-qr" tabindex="-1">Double authentification</h2>
        <p class="etape-df">Scannez le code avec votre application</p>
        ${qr}
      </section>
      <section class="etape" data-etape="code" aria-labelledby="titre-etape-code">
        <h2 id="titre-etape-code" tabindex="-1">Code à 6 chiffres</h2>
        <p class="aide">Entrez le code affiché par votre application.</p>
        ${champ}
        <input type="hidden" name="preuve_2fa" data-df-preuve>
      </section>
      <section class="etape" data-etape="codes" aria-labelledby="titre-etape-codes">
        <h2 id="titre-etape-codes" tabindex="-1">Codes de secours</h2>
        <p class="notice" role="note">Votre application fonctionne. Gardez ces codes en lieu sûr : ils servent si vous perdez votre téléphone.</p>
        ${codes}
      </section>
    </div>`;
  }
  return `<section class="bloc-df" data-df${auto ? " data-auto" : ""}${masque ? " hidden" : ""} data-etiquette="${echapper(etiquette)}" aria-labelledby="titre-df">
      <h2 id="titre-df">Double authentification</h2>
      <p class="etape-df">1. Scannez le code avec votre application</p>
      ${qr}
      <p class="etape-df">2. Conservez vos codes de secours</p>
      ${codes}
      <p class="etape-df">3. Entrez le code à 6 chiffres</p>
      ${champ}
    </section>`;
}

/* Page du lien de confirmation du courriel. Le jeton arrive dans le fragment (#) et part par POST. */
export function htmlConfirmationCourriel({ etat = "", adresse = "" } = {}) {
  const seConnecter = `<a class="lien-bouton" href="/connexion">Se connecter</a>`;
  const resultats = {
    confirme: ["Courriel confirmé", adresse, seConnecter],
    change: ["Courriel modifié", adresse, seConnecter],
    invalide: ["Lien expiré ou déjà utilisé", "", seConnecter],
    pris: ["Ce courriel est déjà utilisé", "", seConnecter],
    limite: ["Trop de tentatives", "Réessayez dans quelques minutes.", ""],
    indisponible: ["Service momentanément indisponible", "Réessayez dans un instant.", ""],
  };
  let corps;
  if (resultats[etat]) {
    const [titre, texte, action] = resultats[etat];
    corps = `<h1>${echapper(titre)}</h1>${texte ? `<p class="adresse-confirmee">${echapper(texte)}</p>` : ""}${action}`;
  } else {
    corps = `<h1>Confirmer votre courriel</h1>
    <form id="formulaire-confirmation" method="post" action="/confirmer-courriel" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="jeton" data-jeton>
      <button type="submit">Confirmer</button>
    </form>
    <div data-sans-jeton hidden><p class="erreur" role="alert">Lien expiré ou déjà utilisé.</p>${seConnecter}</div>`;
  }
  return coquille({
    titre: "Confirmer votre courriel — Unira",
    corps: `<main class="carte carte-confirmation">${htmlEnteteCarte()}${corps}</main>`,
    scripts: etat ? "" : `<script type="module" src="/js/confirmer-courriel.js"></script>`,
  });
}

/* Lien de réinitialisation de l’accès : le jeton arrive dans le fragment (#), le mot de passe est
   dérivé dans le navigateur (PBKDF2) ; seuls le sel et l’empreinte partent par POST. */
export function htmlReinitialisation({ etat = "", erreur = "" } = {}) {
  const seConnecter = `<a class="lien-bouton" href="/connexion">Se connecter</a>`;
  const resultats = {
    fait: ["Mot de passe enregistré", "Connectez-vous avec ce mot de passe. Vous configurerez ensuite la double authentification.", seConnecter],
    invalide: ["Lien expiré ou déjà utilisé", "Demandez un nouveau lien à l’administration.", seConnecter],
    limite: ["Trop de tentatives", "Réessayez dans quelques minutes.", ""],
    indisponible: ["Service momentanément indisponible", "Réessayez dans un instant.", ""],
  };
  let corps;
  if (resultats[etat]) {
    const [titre, texte, action] = resultats[etat];
    corps = `<h1>${echapper(titre)}</h1><p>${echapper(texte)}</p>${action}`;
  } else {
    const alerte = erreur === "faible" ? `<p class="erreur" role="alert">Choisissez un autre mot de passe, d’au moins 10 caractères.</p>` : "";
    corps = `<h1>Nouveau mot de passe</h1>${alerte}
    <form id="formulaire-confirmation" method="post" action="/reinitialiser-acces" data-derivation novalidate ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="jeton" data-jeton>
      <label class="champ">Nouveau mot de passe
        <input data-mdp-nouveau type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
        <span class="aide">Au moins 10 caractères.</span>
      </label>
      <label class="champ">Confirmer le nouveau mot de passe
        <input data-mdp-confirmation type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
      </label>
      <p data-retour role="status"></p>
      <button type="submit">Enregistrer</button>
    </form>
    <div data-sans-jeton hidden><p class="erreur" role="alert">Lien expiré ou déjà utilisé.</p>${seConnecter}</div>`;
  }
  return coquille({
    titre: "Nouveau mot de passe — Unira",
    corps: `<main class="carte carte-confirmation">${htmlEnteteCarte()}${corps}</main>`,
    scripts: etat ? "" : `<script type="module" src="/js/confirmer-courriel.js"></script><script type="module" src="/js/compte.js"></script>`,
  });
}

/* Code de réinitialisation : identifiant, code remis par un intervenant, nouveau mot de passe. */
function formulaireCodeReinitialisation(identifiant, alerte = "") {
  return `${alerte}
    <form method="post" action="/connexion/code-reinitialisation" data-derivation novalidate ${SANS_GESTIONNAIRE}>
      <label class="champ">Identifiant ou courriel
        <input name="identifiant" type="text" autocapitalize="none" spellcheck="false" required maxlength="254" value="${echapper(identifiant)}" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Code de réinitialisation
        <input name="code" type="text" inputmode="text" autocapitalize="characters" spellcheck="false" required maxlength="12" placeholder="ABCD-2345" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Nouveau mot de passe
        <input data-mdp-nouveau type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
        <span class="aide">Au moins 10 caractères.</span>
      </label>
      <label class="champ">Confirmer le nouveau mot de passe
        <input data-mdp-confirmation type="password" minlength="10" required ${SANS_GESTIONNAIRE}>
      </label>
      <p data-retour role="status"></p>
      <button type="submit">Enregistrer</button>
    </form>`;
}

function liensRecoursOubli() {
  return `<p class="liens-aide"><a href="/connexion/oubli/courriel">Recevoir un lien par courriel</a><a href="/connexion/support">Ouvrir un billet de support</a></p>`;
}

export function htmlCodeComptoir(opts = {}) {
  return htmlOubli(opts);
}

const SCRIPT_CHAMPS = `<script type="module" src="/js/champs-publics.js"></script>`;

function pageAide({ titre, corps, origine, scripts = "" }) {
  const worker = echapper(`${origine}/vendor/altcha/worker.js`);
  const chaines = echapper(JSON.stringify(CHAINES_ALTCHA_CONNEXION));
  return coquille({
    titre: `${titre} — Unira`,
    corps: `<main class="carte">${htmlEnteteCarte()}${corps.replace("<!--antirobot-->", `<altcha-widget class="altcha-discret" auto="onload" challengeurl="/captcha" workerurl="${worker}" workers="1" hidefooter hidelogo name="altcha" strings="${chaines}"></altcha-widget>`)}
      <p class="liens-aide"><a href="/connexion">Retour à la connexion</a></p></main>`,
    feuilles: `<link rel="stylesheet" href="/vendor/altcha/altcha.css">`,
    scripts: `<script type="module" src="/vendor/altcha/altcha.js"></script>${scripts}`,
  });
}

const ERREURS_AIDE = {
  captcha: "La vérification antirobot n’était pas terminée. Patientez un instant, puis réessayez.",
  limite: "Trop de demandes. Réessayez dans une heure.",
  champs: "Remplissez les champs demandés.",
  origine: "La demande n’a pas pu être envoyée depuis cette page. Rechargez-la, puis réessayez.",
  faible: "Choisissez un autre mot de passe, d’au moins 10 caractères.",
  invalide: "Identifiant ou code incorrect, expiré ou déjà utilisé. Vérifiez-les, ou demandez un nouveau code à un intervenant.",
};

/* Mot de passe oublié : le code remis par un intervenant est l’action principale.
   Le lien par courriel et le billet de support restent des recours discrets.
   La réponse du courriel est la même, que le compte existe ou non. */
export function htmlOubli({ envoye = false, erreur = "", origine = "", identifiant = "", etat = "", volet = "" } = {}) {
  const seConnecter = `<a class="lien-bouton" href="/connexion">Se connecter</a>`;
  const resultats = {
    fait: ["Mot de passe enregistré", "Connectez-vous avec ce mot de passe.", seConnecter],
    limite: ["Trop de tentatives", "Réessayez dans quelques minutes.", ""],
    indisponible: ["Service momentanément indisponible", "Réessayez dans un instant.", ""],
  };
  if (resultats[etat]) {
    const [titre, texte, action] = resultats[etat];
    return coquille({
      titre: "Mot de passe oublié — Unira",
      corps: `<main class="carte carte-confirmation">${htmlEnteteCarte()}<h1>${echapper(titre)}</h1><p>${echapper(texte)}</p>${action}<p class="liens-aide"><a href="/connexion">Retour à la connexion</a></p></main>`,
    });
  }
  if (volet === "courriel") {
    if (envoye) {
      return pageAide({ origine, titre: "Mot de passe oublié", corps: `<h1>Lien demandé</h1>
        <p class="succes" role="status">Si un compte Unira utilise cette adresse, un lien pour choisir un nouveau mot de passe vient d’y partir. Il est valable 24 heures.</p>` });
    }
    const alerte = ERREURS_AIDE[erreur] ? `<p class="erreur" role="alert">${ERREURS_AIDE[erreur]}</p>` : "";
    return pageAide({ origine, titre: "Mot de passe oublié", corps: `<h1>Recevoir un lien par courriel</h1>${alerte}
      <form method="post" action="/connexion/oubli/courriel" novalidate ${SANS_GESTIONNAIRE}>
        <label class="champ">Courriel
          <input name="courriel" type="email" inputmode="email" autocapitalize="none" spellcheck="false" required maxlength="254" ${SANS_GESTIONNAIRE}>
        </label>
        <!--antirobot-->
        <button type="submit">Recevoir le lien</button>
      </form>
      <p class="liens-aide"><a href="/connexion/oubli">J’ai un code de réinitialisation</a><a href="/connexion/support">Ouvrir un billet de support</a></p>` });
  }
  const alerte = ERREURS_AIDE[erreur] ? `<p class="erreur" role="alert">${ERREURS_AIDE[erreur]}</p>` : "";
  const corps = `<h1>Mot de passe oublié</h1>
    <p class="notice" role="note">Demandez un code de réinitialisation à un intervenant qui vous accompagne.</p>
    ${formulaireCodeReinitialisation(identifiant, alerte)}
    ${liensRecoursOubli()}`;
  return pageAide({
    origine,
    titre: "Mot de passe oublié",
    corps,
    scripts: `<script type="module" src="/js/compte.js"></script>`,
  });
}


function htmlChampsIdentite(valeurs = {}) {
  const v = (nom) => echapper(String(valeurs[nom] ?? ""));
  return `<label class="champ">Prénom
        <input name="prenom" type="text" autocapitalize="words" spellcheck="false" maxlength="50" value="${v("prenom")}" required ${CHAMP_PRENOM}>
      </label>
      <label class="champ">Nom
        <input name="nom_famille" type="text" autocapitalize="words" spellcheck="false" maxlength="50" value="${v("nom_famille")}" required ${CHAMP_NOM_FAMILLE}>
      </label>`;
}

function htmlChampsJoindre(valeurs = {}, { facultatif = false } = {}) {
  const v = (nom) => echapper(String(valeurs[nom] ?? ""));
  const moyen = MOYENS_JOINDRE.some(([id]) => id === valeurs.moyen) ? valeurs.moyen : "";
  const conf = CHAMPS_JOINDRE[moyen];
  const choix = (id, libelle) => `<label class="choix"><input type="radio" name="moyen" value="${id}"${facultatif ? "" : " required"}${moyen === id ? " checked" : ""}><span>${libelle}</span></label>`;
  const legend = facultatif
    ? `<legend><span class="intitule">Comment vous joindre <span class="aide">Facultatif</span></span></legend>`
    : `<legend>Comment vous joindre</legend>`;
  const type = conf?.type ?? "text";
  const mode = conf ? ` inputmode="${conf.inputmode}"` : "";
  const requis = !facultatif && conf ? " required" : "";
  return `<fieldset class="joindre"${facultatif ? "" : ' data-joindre-requis="oui"'}>
      ${legend}
      ${MOYENS_JOINDRE.map(([id, libelle]) => choix(id, libelle)).join("")}
      <label class="champ champ-joindre">
        <span data-libelle-joindre>${echapper(conf?.libelle ?? "")}</span>
        <input name="joindre" type="${type}" maxlength="120" value="${v("joindre")}"${mode}${requis} ${conf ? attributsChamp(conf.autocomplete) : SANS_GESTIONNAIRE}>
      </label>
    </fieldset>`;
}

/* Courriel oublié, téléphone perdu : une demande à l’administration, qui vérifie l’identité avant d’agir. */
export function htmlAideAcces({ envoye = false, erreur = "", origine = "", valeurs = {} } = {}) {
  if (envoye) {
    return pageAide({ origine, titre: "Aide pour se connecter", corps: `<h1>Demande envoyée</h1>
      <p class="succes" role="status">L’administration vous joindra par le moyen indiqué. Pour protéger votre compte, elle vérifiera votre identité avant de réinitialiser l’accès.</p>` });
  }
  const alerte = ERREURS_AIDE[erreur] ? `<p class="erreur" role="alert">${ERREURS_AIDE[erreur]}</p>` : "";
  const v = (nom) => echapper(String(valeurs[nom] ?? ""));
  const situation = ["courriel", "telephone", "autre"].includes(valeurs.situation) ? valeurs.situation : "";
  const choix = (valeur, libelle) => `<label class="choix"><input type="radio" name="situation" value="${valeur}"${situation === valeur ? " checked" : ""} required><span>${libelle}</span></label>`;
  return pageAide({ origine, titre: "Aide pour se connecter", corps: `<h1>Aide pour se connecter</h1>${alerte}
    <p class="notice" role="note">Vous avez encore votre mot de passe mais pas votre application ? Utilisez un <strong>code de secours</strong> à l’étape du code. Sinon, décrivez la situation : l’administration vous recontacte.</p>
    <form method="post" action="/connexion/aide" novalidate ${SANS_GESTIONNAIRE}>
      <fieldset>
        <legend>Ce qui se passe</legend>
        ${choix("courriel", "Je ne me souviens plus de mon courriel ou de mon identifiant")}
        ${choix("telephone", "Je n’ai plus mon téléphone ni mes codes de secours")}
        ${choix("autre", "Autre problème pour me connecter")}
      </fieldset>
      ${htmlChampsIdentite(valeurs)}
      ${htmlChampsJoindre(valeurs)}
      <label class="champ"><span class="intitule">Précision <span class="aide">Facultatif</span></span>
        <input name="precision" type="text" maxlength="120" value="${v("precision")}" ${SANS_GESTIONNAIRE}>
      </label>
      <!--antirobot-->
      <button type="submit">Envoyer la demande</button>
    </form>
    <p class="liens-aide"><a href="/connexion/oubli">J’ai un code de réinitialisation</a><a href="/connexion/support">Ouvrir un billet de support</a></p>`, scripts: SCRIPT_CHAMPS });
}

/* Dernier recours, sans session : nom tel qu’au compte, date de naissance, contact facultatif, message. */
export function htmlBilletSupport({ envoye = false, erreur = "", origine = "", valeurs = {} } = {}) {
  if (envoye) {
    return pageAide({ origine, titre: "Billet de support", corps: `<h1>Billet reçu</h1>
      <p class="succes" role="status">Votre message a été reçu.</p>` });
  }
  const alerte = ERREURS_AIDE[erreur] ? `<p class="erreur" role="alert">${ERREURS_AIDE[erreur]}</p>` : "";
  const v = (nom) => echapper(String(valeurs[nom] ?? ""));
  const naissance = valeurs.naissance || {};
  return pageAide({ origine, titre: "Billet de support", corps: `<h1>Ouvrir un billet de support</h1>
    <p class="notice" role="note">Dernier recours si vous n’avez pas de code ni de courriel.</p>${alerte}
    <form method="post" action="/connexion/support" novalidate ${SANS_GESTIONNAIRE}>
      ${htmlChampsIdentite(valeurs)}
      <fieldset class="date-naissance">
        <legend>Date de naissance</legend>
        <div class="date-naissance-champs">
        <label class="champ">Jour
          <input name="naissance_jour" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${echapper(naissance.jour ?? "")}" required ${SANS_GESTIONNAIRE}>
        </label>
        <label class="champ">Mois
          <select name="naissance_mois" required ${SANS_GESTIONNAIRE}>
            <option value="">—</option>
            ${MOIS_NAISSANCE.map((libelle, rang) => `<option value="${rang + 1}"${String(naissance.mois) === String(rang + 1) ? " selected" : ""}>${libelle}</option>`).join("")}
          </select>
        </label>
        <label class="champ">Année
          <input name="naissance_annee" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${echapper(naissance.annee ?? "")}" required ${SANS_GESTIONNAIRE}>
        </label>
        </div>
      </fieldset>
      ${htmlChampsJoindre(valeurs, { facultatif: true })}
      <label class="champ">Message
        <textarea name="message" required maxlength="1000" rows="5" ${SANS_GESTIONNAIRE}>${v("message")}</textarea>
      </label>
      <!--antirobot-->
      <button type="submit">Envoyer le billet</button>
    </form>
    <p class="liens-aide"><a href="/connexion/oubli">J’ai un code de réinitialisation</a><a href="/connexion/oubli/courriel">Recevoir un lien par courriel</a></p>`, scripts: SCRIPT_CHAMPS });
}

export function htmlMessage({ titre, message, lien, libelleLien }) {
  const aller = lien
    ? `<p><a class="lien-bouton" href="${echapper(lien)}">${echapper(libelleLien || "Continuer")}</a></p>`
    : "";
  const corps = `<main class="carte">
    ${htmlEnteteCarte()}
    <h1>${echapper(titre)}</h1>
    <p>${echapper(message)}</p>
    ${aller}
  </main>`;
  return coquille({ titre: `${titre} — Unira`, corps });
}

/* Page d’entrée d’un lien d’invitation : un seul bouton, qui ouvre la session par un POST.
   Lien expiré ou invalide : un message clair, jamais une page blanche. */
export function htmlInvitation({ jeton = "", invalide = false } = {}) {
  const corps = invalide
    ? `<main class="carte">
    ${htmlEnteteCarte()}
    <h1>Lien expiré ou invalide</h1>
    <p class="erreur" role="alert">Ce lien d’accès n’est plus valide. Demandez-en un nouveau.</p>
  </main>`
    : `<main class="carte">
    ${htmlEnteteCarte()}
    <h1>Démonstration Unira</h1>
    <form method="post" action="/connexion/invitation" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="jeton" value="${echapper(jeton)}">
      <button type="submit">Entrer dans la démo</button>
    </form>
  </main>`;
  return coquille({ titre: "Démonstration — Unira", corps });
}

/* Écran de déverrouillage de l’application installée : 6 points, un pavé numérique, comme un
   téléphone. Sans JavaScript, le champ suffit. */
const STYLE_NIP = `
    .carte-nip { text-align: center; }
    .carte-nip h1 { margin-bottom: 0.25rem; }
    .carte-nip .sous-titre { margin: 0 0 1.25rem; color: var(--muted-foreground); }
    .points { display: flex; justify-content: center; gap: 0.875rem; margin: 0.5rem 0 1rem; }
    .points span { width: 0.875rem; height: 0.875rem; border-radius: 999px; border: 2px solid var(--foreground); }
    .points span.plein { background: var(--foreground); }
    .champ-nip input { width: 100%; text-align: center; font-size: 1.5rem; letter-spacing: 0.5em; padding: 0.5rem; -webkit-text-security: disc; }
    .js .champ-nip { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .pave { display: none; grid-template-columns: repeat(3, 4.5rem); gap: 1rem 1.5rem; justify-content: center; margin: 0.5rem 0 1.25rem; }
    .js .pave { display: grid; }
    .pave button {
      width: 4.5rem; height: 4.5rem; border-radius: 999px; border: 1px solid var(--border);
      background: var(--muted); color: var(--foreground); font: 400 1.75rem/1 var(--font-sans); cursor: pointer;
      touch-action: manipulation;
    }
    .pave button:active { background: var(--border); }
    .pave button:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
    .pave .effacer { background: transparent; border-color: transparent; font-size: 1rem; }
    .js .envoyer-nip { display: none; }
    .liens-nip { display: grid; gap: 0.25rem; justify-items: center; }
    .liens-nip a, .liens-nip button { min-height: 2.75rem; display: inline-flex; align-items: center; }
    .liens-nip a { color: var(--md-sys-color-primary); font-weight: 600; }
    .liens-nip button { background: none; border: 0; color: var(--muted-foreground); font: inherit; text-decoration: underline; cursor: pointer; }
    .points.secoue { animation: secoue 0.35s; }
    @keyframes secoue { 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } }
    @media (prefers-reduced-motion: reduce) { .points.secoue { animation: none; } }
`;

export function htmlNip({ espace = "membre", restants = 5, erreur = "", avis = "" } = {}) {
  const libelleEspace = espace === "intervenant" ? "Accès intervenant" : "Accès usager";
  const texteErreur = erreur === "nip"
    ? `NIP incorrect. ${restants > 1 ? `Encore ${restants} essais` : "Dernier essai"} avant qu’il soit effacé.`
    : erreur === "limite"
    ? "Trop d’essais depuis ce réseau. Réessayez dans quelques minutes."
    : "";
  const alerte = texteErreur ? `<p class="erreur" role="alert">${texteErreur}</p>` : "";
  const texteAvis = avis === "expiree"
    ? "Unira s’est verrouillée après un moment sans activité. Vos brouillons sont gardés."
    : avis === "verrou"
    ? "Unira s’est verrouillée pendant votre absence."
    : "";
  const info = !alerte && texteAvis ? `<p class="succes" role="status">${texteAvis}</p>` : "";
  const touches = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
    .map((chiffre) => `<button type="button" data-chiffre="${chiffre}">${chiffre}</button>`).join("");
  const corps = `<main class="carte carte-nip">
    ${htmlEnteteCarte()}
    <h1 id="titre-nip">Entrez votre NIP</h1>
    <p class="sous-titre">${libelleEspace} · ce téléphone</p>
    ${alerte}${info}
    <form id="formulaire-nip" method="post" action="/appareil/deverrouiller" aria-labelledby="titre-nip" ${SANS_GESTIONNAIRE}>
      <div class="points" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
      <label class="champ champ-nip">NIP à 6 chiffres
        <input id="nip" name="nip" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autofocus spellcheck="false" autocapitalize="off" ${SANS_GESTIONNAIRE}>
      </label>
      <div class="pave" role="group" aria-label="Pavé numérique">
        ${touches}<span></span><button type="button" data-chiffre="0">0</button><button type="button" class="effacer" data-effacer aria-label="Effacer le dernier chiffre">Effacer</button>
      </div>
      <button type="submit" class="envoyer-nip">Déverrouiller</button>
    </form>
    <div class="liens-nip">
      <a href="/connexion?app=1">Utiliser mon mot de passe</a>
      <form method="post" action="/appareil/oublier" ${SANS_GESTIONNAIRE}><button type="submit">Oublier ce téléphone</button></form>
    </div>
  </main>`;
  return coquille({
    titre: "Déverrouiller — Unira",
    corps,
    feuilles: `<style>${STYLE_NIP}</style>`,
    scripts: `<script type="module" src="/js/nip.js"></script>`,
  });
}
