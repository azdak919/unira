/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Espace d’administration : comptes, liens, journal et réglages. */

import { journalAUnContexte, texteContexteJournal, texteEntreesJournal } from "../../js/nettoyage-journal.js";
import { DUREES_LIEN, LIENS_PAR_PAGE } from "./liens.js";
import { SIGNALEMENTS_PAR_PAGE } from "./signalements.js";
import { libelleMode } from "./migration-admin.js";
import { MODULES_DESACTIVABLES, cleReglage } from "../../js/modules-app.js";
import { REGLAGES_DEFAUT } from "./reglages.js";
import { ORGANISME_DEMO } from "./reglages-cycle.js";
import { BORNES_CYCLE, REGLAGES_CYCLE_DEFAUT } from "../../js/cycle-vie.js";
import { libelleRole, ROLES_ASSIGNABLES } from "./roles.js";
import { SANS_GESTIONNAIRE } from "../../js/gestionnaires.js";
import { courrielValide } from "./courriel.js";
import { EVENEMENTS_COMPTE } from "./journal-compte.js";
import { COMPTES_PAR_PAGE } from "./stockage.js";
import { EVENEMENTS_APPAREIL, JOURNAL_APPAREILS_PAR_PAGE, CONSERVATION_JOURNAL_APPAREILS_MS } from "./appareils.js";
import { ACTIONS_AUDIT, ENTITES_AUDIT, lignesChangements } from "./audit.js";
import { LIBELLES_ETAT_COURRIEL, confirmationRequise, courrielConfirme, etatCourriel } from "./confirmation-courriel.js";

const LIBELLES_EVENEMENT = {
  demande_compte: "Demande de compte",
  connexion_reussie: "Connexion réussie",
  connexion_echouee: "Échec de connexion",
  lien_cree: "Lien temporaire créé",
  lien_revoque: "Lien temporaire révoqué",
  approbation: "Compte approuvé",
  refus: "Demande refusée",
  revocation: "Compte révoqué",
  reactivation: "Compte réactivé",
  changement_role: "Rôle modifié",
  reglages_modifies: "Réglages modifiés",
  reglages_cycle_modifies: "Délais d’inactivité modifiés",
  reglages_reinitialises: "Réglages rétablis",
  signalement_retire: "Signalement retiré",
  signalement_traite: "Signalement marqué traité",
  signalement_rouvert: "Signalement remis à traiter",
  liens_purges: "Liens anciens purgés",
  role_admin_accorde: "Rôle d’administrateur accordé",
  role_admin_retire: "Rôle d’administrateur retiré",
  acces_reinitialise: "Accès réinitialisé",
  compte_supprime: "Compte supprimé",
  demande_aide_acces: "Demande d’aide pour se connecter",
  demande_billet_support: "Billet de support ouvert",
  desactivation_inactivite: "Désactivé faute d’utilisation",
  code_comptoir: "Code de réinitialisation remis",
  compte_modifie: "Compte modifié",
};

const LIBELLES_CATEGORIE = {
  compte: "Comptes",
  connexion: "Connexions",
  lien: "Liens",
  reglages: "Réglages",
  signalement: "Signalements",
};

const ONGLET = {
  comptes: "Comptes",
  liens: "Liens temporaires",
  journal: "Journal",
  audit: "Audit",
  appareils: "Appareils",
  signalements: "Signalements",
  reglages: "Réglages",
};

function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[caractere]));
}

function formaterDate(ms) {
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("fr-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Toronto",
  }).format(new Date(ms));
}

function formaterNombre(valeur) {
  if (valeur == null || valeur === "") return "—";
  return new Intl.NumberFormat("fr-CA").format(valeur);
}

const STYLE = `
    :root {
      color-scheme: light;
      --prune: #6c2163;
      --prune-fonce: #581a52;
      --md-sys-color-primary: var(--prune);
      --md-sys-color-on-primary: #ffffff;
      --md-sys-color-primary-container: var(--prune);
      --md-sys-color-on-primary-container: #ffffff;
      --md-sys-color-on-surface: var(--foreground);
      --md-sys-color-on-surface-variant: var(--muted-foreground);
      --md-sys-color-outline: var(--muted-foreground);
      --md-sys-color-outline-variant: var(--border);
      --md-sys-color-surface: var(--background);
      --md-sys-color-surface-container-highest: var(--muted);
      --md-focus-ring-color: var(--ring);
      --md-focus-ring-width: 3px;
      --secondaire: #6c2163;
      --marque: #6c2163;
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
      --danger-plein-texte: #fff;
      --r-ext: 1.125rem;
      --ecart: 1rem;
      --rayon-carte: var(--r-ext);
      --rayon-interne: max(calc(var(--r-ext) - var(--ecart)), calc(var(--r-ext) / 2));
      --rayon-champ: max(calc(var(--rayon-interne) - 0.15rem), 0.5rem);
      --ombre: 0 1px 2px rgb(28 25 23 / 6%), 0 12px 32px rgb(88 26 82 / 8%);
      --font-sans: Inter, "Segoe UI", sans-serif;
      --font-serif: Fraunces, Georgia, "Times New Roman", serif;
      --hauteur-pilule: 2.75rem;
      --compense-pilule: calc(var(--hauteur-pilule) / 2 * (1 - 3.14159265 / 4));
      --reserve-quitter: calc(2.75rem + 2.5rem + env(safe-area-inset-bottom, 0px));
    }
    @media (prefers-color-scheme: dark) {
      :root {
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
        --danger-plein-texte: #1a1418;
        --ombre: 0 1px 2px rgb(0 0 0 / 40%), 0 12px 32px rgb(0 0 0 / 35%);
        --secondaire: #f4d7ea;
        --marque: #f0c6e2;
        --md-sys-color-primary: #f0c4e4;
        --md-sys-color-on-primary: #3a0f35;
      }
    }
    html.clair {
      color-scheme: light;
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
      --danger-plein-texte: #fff;
      --ombre: 0 1px 2px rgb(28 25 23 / 6%), 0 12px 32px rgb(88 26 82 / 8%);
      --secondaire: #6c2163;
      --marque: #6c2163;
      --md-sys-color-primary: var(--prune);
      --md-sys-color-on-primary: #ffffff;
    }
    html.dark {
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
      --danger-plein-texte: #1a1418;
      --ombre: 0 1px 2px rgb(0 0 0 / 40%), 0 12px 32px rgb(0 0 0 / 35%);
      --secondaire: #f4d7ea;
      --marque: #f0c6e2;
      --md-sys-color-primary: #f0c4e4;
      --md-sys-color-on-primary: #3a0f35;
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
    body {
      margin: 0;
      min-height: 100dvh;
      padding: 1.25rem 1rem calc(var(--reserve-quitter) + 1rem);
      background: var(--background);
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: 1rem;
      line-height: 1.45;
    }
    body.porte {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cadre { width: 100%; margin: 0 auto; min-width: 0; }
    .carte, .porte-carte {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--rayon-carte);
      box-shadow: var(--ombre);
    }
    .porte-carte { width: min(28rem, 100%); padding: 1.5rem 1.25rem 1.25rem; }
    .carte { padding: var(--ecart); margin-top: 1rem; }
    .marque {
      margin: 0;
      color: var(--marque);
      font-family: var(--font-serif);
      font-size: 1.75rem;
      font-weight: 600;
      letter-spacing: -0.03em;
    }
    h1 { margin: 0.125rem 0 0; font-size: 1.375rem; font-weight: 600; letter-spacing: -0.02em; }
    h2 { margin: 1.25rem 0 0.375rem; font-size: 1rem; }
    a { color: var(--md-sys-color-primary); }
    .mention, .aide, .precision { color: var(--muted-foreground); }
    .mention { margin: 0.375rem 0 0; font-size: 0.9375rem; }
    .entete {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0.75rem 1rem;
    }
    .entete-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    .vues { display: flex; padding: 0.25rem; border: 2px solid var(--prune); border-radius: 999px; background: var(--card); }
    .vues a { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0.375rem 1rem; border-radius: 999px; color: var(--foreground); font-weight: 600; text-decoration: none; white-space: nowrap; }
    .vues a:hover { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    .vues a[aria-current="page"] { background: var(--prune); color: #fff; }
    .entete form { margin: 0; }
    .etat {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.5rem;
      margin: 1rem 0 0;
      padding: 0;
      list-style: none;
    }
    .etat li {
      min-width: 0;
      padding: 0.75rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: var(--rayon-interne);
      background: var(--muted);
    }
    .etat span, .etat strong { display: block; }
    .etat span { color: var(--muted-foreground); font-size: 0.8125rem; }
    .etat strong, .nombre, time, .compte-pastille { font-variant-numeric: tabular-nums; }
    .etat strong { margin-top: 0.125rem; font-size: 1.125rem; overflow-wrap: anywhere; }
    .precision { margin: 0.5rem 0 0; font-size: 0.875rem; }
    .barre-tableau { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; margin: 0.5rem 0; }
    .barre-tableau .mention { margin: 0; }
    .filtre-audit { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr)); gap: 0 0.75rem; align-items: end; }
    .filtre-audit .filtre-actions { grid-column: 1 / -1; }
    .filtre-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
    .lien-discret { color: var(--muted-foreground); font-size: 0.875rem; }
    .tableau-defilant { max-width: 100%; overflow-x: auto; border: 1px solid var(--border); border-radius: var(--rayon-interne); }
    .tableau { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    .tableau th, .tableau td { padding: 0.5rem 0.75rem; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }
    .tableau thead th { background: var(--muted); font-weight: 600; white-space: nowrap; }
    .tableau tbody tr:last-child td { border-bottom: 0; }
    .tableau time { white-space: nowrap; }
    .changements { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.125rem 0.5rem; margin: 0; }
    .changements dt { color: var(--muted-foreground); }
    .changements dd { margin: 0; overflow-wrap: anywhere; }
    .changements .avant { text-decoration: line-through; color: var(--muted-foreground); }
    .pagination { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1rem; margin: 1rem 0 0; font-size: 0.875rem; }
    .pagination a, .pagination span[aria-disabled] { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0 0.75rem; }
    .pagination span[aria-disabled] { color: var(--muted-foreground); }
    .filtre-comptes { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr)); gap: 0 0.75rem; align-items: end; }
    .filtre-comptes .champ-large { grid-column: span 2; }
    .filtre-comptes .filtre-actions { grid-column: 1 / -1; }
    .barre-groupe { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.5rem 0.75rem; margin: 0.5rem 0; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--rayon-interne); background: var(--muted); }
    .barre-groupe .mention { flex: 1 1 100%; margin: 0; }
    .barre-groupe .champ { margin: 0; }
    .barre-groupe .confirmer { flex: 1 1 16rem; }
    .col-case { width: 2.75rem; }
    .tableau-comptes td[data-libelle="2FA"], .tableau-comptes td[data-libelle="Statut"] { white-space: nowrap; }
    .case-fiche { width: 1.25rem; height: 1.25rem; margin-top: 0.25rem; flex: none; accent-color: var(--prune); }
    .fiche-signalement .fiche-entete { display: flex; gap: 0.75rem; align-items: flex-start; }
    .fiche-signalement .fiche-texte { flex: 1 1 12rem; min-width: 0; }
    .purge { margin: 0.5rem 0; }
    button.petit { min-height: 2.25rem; padding: 0.25rem 0.75rem; font-size: 0.875rem; }
    .tableau-liens td[data-libelle="État"] { white-space: nowrap; }
    @media (min-width: 40.0625rem) {
      .tableau-liens td[data-libelle="Créé"], .tableau-liens td[data-libelle="Expire"], .tableau-liens td[data-libelle="Révoqué"] { white-space: nowrap; }
    }
    .case-tout { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; font-weight: 600; }
    .case-tout[hidden] { display: none; }
    .case-tout input { width: 1.25rem; height: 1.25rem; accent-color: var(--prune); }
    .col-case input { width: 1.25rem; height: 1.25rem; accent-color: var(--prune); }
    .tableau th a { color: inherit; text-decoration: none; }
    .tableau th a:hover { text-decoration: underline; }
    .pastille-statut { display: inline-block; padding: 0 0.5rem; border-radius: 999px; font-size: 0.8125rem; font-weight: 600; background: var(--muted); white-space: nowrap; }
    .pastille-statut[data-statut="approuve"] { background: var(--succes-fond); color: var(--succes-texte); }
    .pastille-statut[data-statut="en_attente"] { background: color-mix(in srgb, var(--prune) 12%, var(--card)); }
    .pastille-statut[data-statut="refuse"], .pastille-statut[data-statut="revoque"] { background: var(--erreur-fond); color: var(--erreur-texte); }
    .retour-liste { margin: 0 0 0.5rem; font-size: 0.875rem; }
    .titre-fiche { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0; font-size: 1.125rem; }
    .section-fiche { margin-top: 1.5rem; padding-top: 0.5rem; border-top: 1px solid var(--border); }
    .form-modifier { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); gap: 0 0.75rem; align-items: start; }
    .form-modifier .aide, .form-modifier button { grid-column: 1 / -1; justify-self: start; }
    .erreur-champ { color: var(--erreur-texte); font-size: 0.8125rem; font-weight: 400; }
    input[aria-invalid="true"] { border-color: var(--destructive); }
    .journal-fiche { margin: 0; padding: 0; list-style: none; font-size: 0.875rem; }
    .journal-fiche li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem 1rem; padding: 0.375rem 0; border-bottom: 1px solid var(--border); }
    .journal-fiche time { color: var(--muted-foreground); white-space: nowrap; }
    @media (max-width: 40rem) {
      .tableau-defilant { border: 0; }
      .tableau thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .tableau, .tableau tbody, .tableau tr, .tableau td { display: block; }
      .tableau tr { padding: 0.5rem 0.75rem; border: 1px solid var(--border); border-radius: var(--rayon-interne); }
      .tableau tr + tr { margin-top: 0.5rem; }
      .tableau td { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: 0.5rem; padding: 0.25rem 0; border: 0; }
      .tableau td::before { content: attr(data-libelle); color: var(--muted-foreground); }
      .tableau td.col-case { display: block; width: auto; }
      .tableau td.col-case::before { content: none; }
      .tableau td > .pastille-statut { justify-self: start; }
      .filtre-comptes .champ-large { grid-column: auto; }
      .changements { grid-template-columns: minmax(0, 1fr); }
      .changements dt { margin-top: 0.25rem; }
    }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .disposition { min-width: 0; }
    .contenu { min-width: 0; }
    .ariane ol { display: flex; flex-wrap: wrap; gap: 0.25rem; margin: 1rem 0 0; padding: 0; list-style: none; font-size: 0.875rem; color: var(--muted-foreground); }
    .ariane li + li::before { content: "›"; margin-right: 0.25rem; }
    .ariane a { color: inherit; }
    .ariane [aria-current="page"] { color: var(--foreground); font-weight: 600; }
    .ariane + .carte { margin-top: 0.5rem; }
    .replier { min-height: 2.25rem; margin: 1rem 0 0; padding: 0.25rem 0.75rem; font-size: 0.875rem; }
    kbd { display: inline-block; padding: 0 0.25rem; border: 1px solid var(--border); border-radius: 0.3rem; font: 600 0.75rem var(--font-sans); color: var(--muted-foreground); }
    .bouton-palette kbd { margin-left: 0.375rem; }
    @media (pointer: coarse) { .bouton-palette kbd { display: none; } }
    .palette { width: min(36rem, calc(100% - 1.5rem)); margin: 12vh auto auto; padding: 0; border: 1px solid var(--border); border-radius: var(--rayon-carte); background: var(--card); color: var(--foreground); }
    .palette::backdrop { background: rgb(0 0 0 / 0.35); }
    .palette-cadre { margin: 0; }
    .palette-champ input { width: 100%; min-height: 3rem; padding: 0.75rem 1rem; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; font-size: 1rem; }
    .palette ul { max-height: 50vh; margin: 0; padding: 0.375rem; overflow-y: auto; list-style: none; }
    .palette li a { display: flex; justify-content: space-between; gap: 1rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-interne); color: var(--foreground); text-decoration: none; }
    .palette li[aria-selected="true"] a { background: color-mix(in srgb, var(--prune) 12%, var(--card)); }
    .palette-groupe { color: var(--muted-foreground); font-size: 0.8125rem; }
    .palette-vide, .palette-aide { margin: 0; padding: 0.5rem 1rem; color: var(--muted-foreground); font-size: 0.8125rem; }
    .palette-aide { border-top: 1px solid var(--border); }
    .palette-aide kbd { margin-right: 0.125rem; }
    @media (max-width: 63.99rem) { .replier { display: none; } }
    @media (min-width: 64rem) {
      .avec-menu .disposition { display: grid; grid-template-columns: 12rem minmax(0, 1fr); gap: 1.25rem; align-items: start; }
      .avec-menu.menu-replie .disposition { grid-template-columns: minmax(0, 1fr); }
      .menu-lateral { position: sticky; top: 1rem; }
      .avec-menu.menu-replie .menu-lateral { position: static; }
      .avec-menu.menu-replie .onglets-admin { display: none; }
      .avec-menu .onglets-admin { display: flex; flex-direction: column; gap: 0.25rem; margin-top: 0.75rem; }
      .avec-menu .onglets-admin a { justify-content: flex-start; min-height: 2.5rem; border-radius: var(--rayon-interne); border-color: transparent; text-align: left; }
      .avec-menu .onglets-admin a:not([aria-current="page"]):hover { background: var(--muted); }
    }
    .onglets-admin {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
      gap: 0.375rem;
      margin: 1rem 0 0;
    }
    .onglets-admin a {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
      min-height: var(--hauteur-pilule);
      padding: 0.375rem calc(0.5rem + var(--compense-pilule));
      border: 1px solid var(--border);
      border-radius: 999px;
      background: transparent;
      color: var(--foreground);
      font-weight: 600;
      font-size: 0.9375rem;
      line-height: 1.2;
      text-align: center;
      text-decoration: none;
      overflow-wrap: break-word;
      hyphens: auto;
    }
    .onglets-admin a[aria-current="page"] {
      background: var(--prune);
      border-color: var(--prune);
      color: #fff;
    }
    label.champ, .champ { display: grid; gap: 0.25rem; margin: 0 0 0.75rem; font-weight: 600; min-width: 0; }
    .aide { font-size: 0.8125rem; font-weight: 400; }
    .intitule { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
    input[type="text"], input[type="password"], input[type="search"], input[type="date"], input[type="number"], textarea, select {
      width: 100%;
      max-width: 100%;
      min-width: 0;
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
      min-height: var(--hauteur-pilule);
      border: 0;
      border-radius: 999px;
      background: var(--prune);
      color: #fff;
      font: inherit;
      font-weight: 600;
      line-height: 1.25;
      padding: 0.5rem calc(0.75rem + var(--compense-pilule));
      cursor: pointer;
      text-align: center;
      text-decoration: none;
    }
    button:hover, .lien-bouton:hover { background: var(--prune-fonce); }
    button.secondaire, a.lien-bouton.secondaire, button.danger, .pilule {
      background: transparent;
      color: var(--secondaire);
      border: 1px solid var(--secondaire);
    }
    button.danger { color: var(--destructive); border-color: var(--destructive); }
    button.secondaire:hover, a.lien-bouton.secondaire:hover, .pilule:hover { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    button.danger:hover { background: var(--erreur-fond); }
    button.icone {
      width: var(--hauteur-pilule);
      min-width: var(--hauteur-pilule);
      padding: 0;
      background: transparent;
      color: var(--foreground);
      border: 1px solid var(--border);
    }
    button.icone:hover { background: var(--muted); }
    .icone-theme { width: 1.25rem; height: 1.25rem; display: block; margin: 0 auto; }
    .icone-soleil { display: none; }
    @media (prefers-color-scheme: dark) {
      html:not(.clair) .icone-lune { display: none; }
      html:not(.clair) .icone-soleil { display: block; }
    }
    html.dark .icone-lune { display: none; }
    html.dark .icone-soleil { display: block; }
    html.clair .icone-lune { display: block; }
    html.clair .icone-soleil { display: none; }
    .erreur, .succes, .avis {
      margin: 0 0 0.75rem;
      padding: 0.75rem 0.75rem;
      border-radius: var(--rayon-champ);
      overflow-wrap: anywhere;
    }
    .erreur { background: var(--erreur-fond); color: var(--erreur-texte); font-weight: 600; }
    .succes { background: var(--succes-fond); color: var(--succes-texte); }
    .code-remis-bloc p { margin: 0 0 0.5rem; }
    .code-remis strong { font-size: 1.75rem; letter-spacing: 0.12em; font-variant-numeric: tabular-nums; }
    .avis { background: var(--muted); }
    .lien-brut {
      margin: 0.5rem 0;
      overflow-wrap: anywhere;
      word-break: break-word;
      font-size: 0.875rem;
      font-weight: 400;
    }
    .filtre, .ligne-form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 0.75rem;
      align-items: end;
      margin: 0 0 0.375rem;
    }
    .filtre .champ, .ligne-form .champ { flex: 1 1 12rem; margin: 0; }
    .filtre button, .ligne-form button { width: auto; }
    .fiche {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem 1.25rem;
      padding: 1rem 0;
      border-top: 1px solid var(--border);
      min-width: 0;
    }
    .fiche-entete {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.5rem 0.75rem;
      width: 100%;
      min-width: 0;
    }
    .fiche-texte { min-width: 0; flex: 1 1 12rem; }
    .fiche-entete .actions {
      flex: 0 0 auto;
      margin-left: auto;
      justify-content: flex-end;
      align-items: flex-start;
    }
    .fiche-entete .actions:has(.confirmer[open]) {
      flex: 1 1 100%;
      margin-left: 0;
    }
    .fiche-pieces { flex: 1 1 100%; display: grid; gap: 0.625rem; min-width: 0; }
    .fiche-capture { display: block; width: fit-content; max-width: 100%; border: 1px solid var(--border); border-radius: var(--rayon-interne); overflow: hidden; background: var(--card); }
    .fiche-capture img { display: block; max-width: 100%; max-height: 18rem; height: auto; }
    .fiche-journal h3 { margin: 0; font-size: inherit; font-weight: 600; }
    .fiche-journal .vide { margin: 0.5rem 0 0; }
    .fiche-journal pre {
      margin: 0.5rem 0 0;
      padding: 0.625rem 0.75rem;
      max-height: 16rem;
      overflow: auto;
      border: 1px solid var(--border);
      border-radius: var(--rayon-interne);
      background: var(--card);
      font: 0.75rem/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .fiche-texte strong { display: block; overflow-wrap: anywhere; }
    .identifiant, .meta { display: block; overflow-wrap: anywhere; }
    .identifiant { font-weight: 400; }
    .meta { color: var(--muted-foreground); font-size: 0.875rem; margin-top: 0.125rem; }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0;
      flex: 1 1 16rem;
      justify-content: flex-end;
      align-items: center;
      min-width: 0;
    }
    .actions button, .actions select { width: auto; flex: 1 1 8rem; margin: 0; max-width: 14rem; }
    .actions select { min-width: 0; }
    .confirmer { flex: 0 0 auto; margin: 0; min-width: 0; }
    .confirmer summary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: var(--hauteur-pilule);
      min-height: var(--hauteur-pilule);
      padding: 0.5rem calc(0.75rem + var(--compense-pilule));
      border: 1px solid var(--destructive);
      border-radius: 999px;
      background: transparent;
      color: var(--destructive);
      font-weight: 600;
      list-style: none;
      cursor: pointer;
    }
    .confirmer summary:hover, .confirmer summary:focus-visible { background: var(--erreur-fond); }
    .confirmer summary::-webkit-details-marker { display: none; }
    .confirmer summary::marker { content: ""; }
    .confirmer[open] { flex-basis: 100%; }
    .confirmer[open] > summary { display: none; }
    .confirmer p { margin: 0 0 0.5rem; color: var(--muted-foreground); font-size: 0.875rem; font-weight: 400; }
    .confirmer-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      justify-content: flex-end;
      align-items: center;
    }
    .confirmer-actions button {
      min-width: var(--hauteur-pilule);
      width: auto;
      flex: 0 0 auto;
    }
    .confirmer-actions button.danger {
      background: var(--destructive);
      border-color: var(--destructive);
      color: var(--danger-plein-texte);
    }
    .confirmer-actions button.danger:hover { background: var(--destructive); filter: brightness(0.92); }
    .vide { margin: 0.375rem 0 0.75rem; color: var(--muted-foreground); }
    .ligne-courriel { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.375rem; }
    .etat-courriel { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--border); background: var(--card); color: var(--foreground); }
    .etat-courriel[data-etat="confirme"] { background: var(--succes-fond); color: var(--succes-texte); border-color: transparent; }
    .lien-demo { display: inline-flex; align-items: center; min-height: 2.75rem; font-weight: 600; overflow-wrap: anywhere; }
    .actions button:disabled { opacity: 0.38; cursor: not-allowed; }
    .compte-pastille {
      display: inline-block;
      margin-left: 0.375rem;
      padding: 0.125rem 0.5rem;
      border-radius: 999px;
      background: var(--card);
      font-size: 0.75rem;
    }
    .repli { margin-top: 0.75rem; border: 1px solid var(--border); border-radius: var(--rayon-interne); padding: 0 1rem 0.25rem; }
    .repli summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 2.75rem;
      cursor: pointer;
      font-weight: 600;
      list-style: none;
    }
    .repli summary::-webkit-details-marker { display: none; }
    .repli summary::marker { content: ""; }
    .reglages-cycle { margin: 0 0 1.5rem; }
    .reglages-cycle .replie-corps { padding: 0 0 1rem; }
    .grille-cycle {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
      margin: 0 0 1rem;
    }
    @media (max-width: 40rem) {
      .grille-cycle { grid-template-columns: 1fr; }
    }
    .grille-cycle .champ { margin: 0; }
    .champ-libelle { font-weight: 600; }
    .champ-saisie {
      display: flex;
      align-items: center;
      min-height: 2.75rem;
      padding: 0 0.75rem 0 0;
      border: 1px solid var(--input);
      border-radius: var(--rayon-champ);
      background: var(--card);
    }
    .champ-saisie:focus-within { outline: 3px solid var(--ring); outline-offset: 2px; }
    .champ-saisie input[type="number"] {
      flex: 1 1 auto;
      width: 100%;
      min-width: 0;
      min-height: 2.5rem;
      margin: 0;
      padding: 0.5rem 0.5rem 0.5rem 0.75rem;
      border: 0;
      border-radius: var(--rayon-champ);
      background: transparent;
      box-shadow: none;
    }
    .champ-saisie input[type="number"]:focus, .champ-saisie input[type="number"]:focus-visible { outline: none; }
    .champ-saisie .suffixe {
      flex: 0 0 auto;
      color: var(--muted-foreground);
      font-weight: 400;
      font-variant-numeric: tabular-nums;
    }
    .compte-facturation { margin: 0.75rem 0 0; font-variant-numeric: tabular-nums; }
    .onglets-admin-cadre { position: relative; min-width: 0; }
    .onglet-court { display: none; }
    .durees {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.25rem;
      margin: 0 0 1rem;
      padding: 0.25rem;
      border: 2px solid var(--secondaire);
      border-radius: 999px;
      background: var(--card);
    }
    .durees label {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
      min-height: var(--hauteur-pilule);
      border-radius: 999px;
      font-weight: 600;
      cursor: pointer;
      overflow: hidden;
    }
    .durees input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
    .durees span { padding-inline: var(--compense-pilule); }
    .durees label:has(input:checked) { background: var(--prune); color: #fff; }
    .durees label:focus-within { outline: 3px solid var(--ring); outline-offset: 2px; }
    .grille-reglages {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0 1rem;
      margin: 0 0 0.75rem;
    }
    @media (max-width: 63.99rem) {
      .grille-reglages { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 40rem) {
      .grille-reglages { grid-template-columns: 1fr; }
    }
    .reglage {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 3rem;
      margin: 0;
      font-weight: 400;
      cursor: pointer;
    }
    .reglage md-switch, .reglage md-checkbox { flex: none; }
    .reglage span { min-width: 0; }
    fieldset { margin: 0 0 0.75rem; padding: 0; border: 0; min-width: 0; }
    legend { margin-bottom: 0.375rem; font-weight: 600; }
    .pistes { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0 0 0.75rem; }
    .pistes a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2.4rem;
      padding: 0.25rem calc(0.75rem + var(--compense-pilule));
      border: 1px solid var(--border);
      border-radius: 999px;
      color: inherit;
      font-weight: 600;
      font-size: 0.875rem;
      text-decoration: none;
    }
    .pistes a[aria-current="page"] { background: var(--prune); border-color: var(--prune); color: #fff; }
    .journal { list-style: none; margin: 0; padding: 0; }
    .journal li {
      display: grid;
      gap: 0.125rem;
      padding: 0.75rem 0;
      border-top: 1px solid var(--border);
      min-width: 0;
    }
    .journal strong, .journal span { overflow-wrap: anywhere; }
    .pastille {
      display: inline-block;
      margin-right: 0.375rem;
      padding: 0.125rem 0.5rem;
      border-radius: 999px;
      background: color-mix(in srgb, var(--prune) 14%, var(--card));
      color: var(--secondaire);
      font-size: 0.75rem;
      font-weight: 600;
    }
    :focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
    @media (max-width: 40rem) {
      body { padding: 0.75rem 0.75rem calc(var(--reserve-quitter) + 0.75rem); }
      .durees { grid-template-columns: 1fr 1fr; border-radius: var(--rayon-carte); }
      .onglets-admin {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.375rem;
        margin: 1rem 0 0;
        overflow: visible;
      }
      .onglets-admin a {
        min-height: var(--hauteur-pilule);
        height: auto;
        font-size: 0.8125rem;
        padding-inline: 0.375rem;
        white-space: normal;
        overflow-wrap: normal;
        hyphens: manual;
      }
      .onglet-long { display: none; }
      .onglet-court { display: inline; }
      .entete-actions { width: 100%; }
      .entete-actions form { flex: 1 1 auto; }
      .entete-actions form button { width: 100%; }
      .entete-actions .icone { flex: none; width: var(--hauteur-pilule); }
      .actions {
        justify-content: flex-end;
        align-items: stretch;
      }
      .actions .champ {
        flex: 1 1 100%;
        width: 100%;
        max-width: none;
        margin: 0;
        text-align: left;
      }
      .actions button, .actions select, .filtre button {
        width: 100%;
        max-width: none;
        flex-basis: 100%;
      }
      .confirmer, .confirmer-actions { flex-basis: 100%; width: 100%; }
      .confirmer-actions { justify-content: stretch; }
      .confirmer-actions button { flex: 1 1 100%; width: 100%; }
    }
    @media (max-width: 37.5rem) {
      .etat {
        grid-template-columns: 1fr;
        gap: 0;
        border: 1px solid var(--border);
        border-radius: var(--rayon-interne);
        background: var(--muted);
        overflow: hidden;
      }
      .etat li {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;
        box-sizing: border-box;
        min-height: 2.75rem;
        padding: 0.75rem;
        border: 0;
        border-top: 1px solid var(--border);
        border-radius: 0;
        background: transparent;
      }
      .etat li:first-child { border-top: 0; }
      .etat span, .etat strong {
        display: inline;
        margin: 0;
        font-size: 0.875rem;
        line-height: 1.25;
        overflow-wrap: normal;
        white-space: nowrap;
      }
      .etat strong { font-size: 0.875rem; }
    }
`;

/* Compte administrateur : passer d’un espace à l’autre pour voir l’interface de chaque type de compte. */
function selecteurVues() {
  return `<nav class="vues" aria-label="Choisir l’espace à afficher">
          <a href="/#/membre/accueil">Usager</a>
          <a href="/#/intervenant/tableau">Intervenant</a>
          <a href="/admin" aria-current="page">Administration</a>
        </nav>`;
}

function coquille({ titre, corps, porte = false, scripts = "" }) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#fffcfd" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1a1418" media="(prefers-color-scheme: dark)">
  <title>${echapper(titre)}</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <script src="/js/admin.js"></script>
  ${scripts}
  <style>${STYLE}</style>
</head>
<body class="${porte ? "porte" : ""}" ${SANS_GESTIONNAIRE}>
  ${corps}
</body>
</html>`;
}

function themeBouton() {
  return `<button type="button" class="icone" id="theme-admin" aria-pressed="false" aria-label="Activer le thème sombre">
    <svg class="icone-theme icone-lune" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
    <svg class="icone-theme icone-soleil" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2.4v2.2M12 19.4v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.4 12h2.2M19.4 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6"/></svg>
  </button>`;
}

function messageErreur(code) {
  if (code === "limite") return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (code === "identifiants") return "Mot de passe incorrect.";
  if (code === "indisponible") return "L’action n’a pas pu être enregistrée. Réessayez dans un instant.";
  if (code === "introuvable") return "Cet élément est introuvable : il a peut-être déjà été retiré.";
  if (code === "role") return "Ce rôle ne peut pas être attribué.";
  if (code === "duree") return "Choisissez une durée parmi celles proposées.";
  if (code === "libelle") return "Le libellé doit rester court, sans caractère de contrôle.";
  if (code === "comptes") return "Les comptes ne peuvent pas être lus pour le moment.";
  if (code === "courriel") return "Le courriel de ce compte n’est pas encore confirmé.";
  if (code === "admin_courriel") return "Un administrateur doit avoir un courriel confirmé comme identifiant.";
  if (code === "dernier_admin") return "C’est le dernier compte administrateur : donnez d’abord le rôle à une autre personne.";
  if (code === "reinit_courriel") return "Ce compte n’a pas de courriel : la réinitialisation se fait avec un code remis en personne.";
  if (code === "organisme") return "Indiquez l’organisme.";
  if (code === "admin_suppression") return "Retirez d’abord le rôle d’administrateur.";
  if (code === "selection") return "Cochez au moins un élément avant d’appliquer l’action.";
  if (code === "selection_trop") return "Au plus 100 éléments à la fois. Réduisez la sélection.";
  if (code === "operation") return "Cette action groupée n’existe pas. Choisissez-en une dans la liste.";
  if (code === "liens") return "Les liens ne peuvent pas être lus pour le moment.";
  if (code === "signalements") return "Les signalements ne peuvent pas être lus pour le moment.";
  return "";
}

const ONGLET_COURT = {
  liens: "Liens",
};

function onglets(courant) {
  const liens = Object.entries(ONGLET).map(([id, libelle]) => {
    const actuel = id === courant ? ` aria-current="page"` : "";
    const court = ONGLET_COURT[id];
    const texte = court
      ? `<span class="onglet-long">${libelle}</span><span class="onglet-court">${court}</span>`
      : libelle;
    const titre = court ? ` title="${libelle}"` : "";
    return `<a href="/admin?onglet=${id}"${actuel}${titre}>${texte}</a>`;
  }).join("");
  return `<div class="onglets-admin-cadre" data-onglets-cadre>
    <nav class="onglets-admin" id="menu-admin" aria-label="Volets de l’espace d’administration">${liens}</nav>
  </div>`;
}

/* Fil d’Ariane : Administration › volet (› élément, quand une fiche est ouverte). */
function filAriane(courant, element = "") {
  const volet = ONGLET[courant] || ONGLET.comptes;
  const etapes = [`<li><a href="/admin">Administration</a></li>`];
  etapes.push(element
    ? `<li><a href="/admin?onglet=${courant}">${echapper(volet)}</a></li><li aria-current="page">${echapper(element)}</li>`
    : `<li aria-current="page">${echapper(volet)}</li>`);
  return `<nav class="ariane" aria-label="Fil d’Ariane"><ol>${etapes.join("")}</ol></nav>`;
}

/* Palette de commandes (Ctrl/⌘ + K) : liens réels seulement. Le script ajoute « Chercher dans les comptes ». */
function palette() {
  const commandes = [
    ...Object.entries(ONGLET).map(([id, libelle]) => [`/admin?onglet=${id}`, libelle, "Volet"]),
    ["/admin?onglet=comptes&statut=en_attente", "Demandes en attente", "Comptes"],
    ["/admin?onglet=comptes&statut=approuve", "Comptes approuvés", "Comptes"],
    ["/admin?onglet=comptes&statut=revoque", "Comptes révoqués", "Comptes"],
    ["/admin?onglet=journal&categorie=compte", "Journal des comptes", "Journal"],
    ["/admin?onglet=journal&categorie=connexion", "Journal des connexions", "Journal"],
    ["/admin?onglet=audit&entite=compte", "Audit des comptes", "Audit"],
    ["/admin?onglet=audit&entite=reglages", "Audit des réglages", "Audit"],
  ];
  return `<dialog class="palette" id="palette" aria-label="Palette de commandes">
    <form method="dialog" class="palette-cadre" ${SANS_GESTIONNAIRE}>
      <label class="palette-champ"><span class="sr-only">Commande ou recherche</span>
        <input type="search" id="palette-saisie" placeholder="Aller à… ou chercher un compte" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palette-liste" ${SANS_GESTIONNAIRE}>
      </label>
      <ul id="palette-liste" role="listbox" aria-label="Commandes">
        ${commandes.map(([lien, libelle, groupe]) => `<li role="option" aria-selected="false"><a href="${echapper(lien)}" tabindex="-1"><span>${echapper(libelle)}</span><span class="palette-groupe">${echapper(groupe)}</span></a></li>`).join("")}
      </ul>
      <p class="palette-vide" hidden>Aucune commande. Entrée cherche dans les comptes.</p>
      <p class="palette-aide"><kbd>↑</kbd><kbd>↓</kbd> choisir · <kbd>Entrée</kbd> ouvrir · <kbd>Échap</kbd> fermer</p>
    </form>
  </dialog>`;
}

function etatSynthese({ mode, comptesActifs, liensActifs, comptesIndisponibles }) {
  return `<ul class="etat">
    <li><span>Données</span><strong>${echapper(libelleMode(mode))}</strong></li>
    <li><span>Comptes actifs</span><strong class="nombre">${echapper(comptesIndisponibles ? "—" : formaterNombre(comptesActifs))}</strong></li>
    <li><span>Liens temporaires actifs</span><strong class="nombre">${echapper(formaterNombre(liensActifs))}</strong></li>
  </ul>`;
}

function champsCaches(jeton, extra = "") {
  return `<input type="hidden" name="jeton" value="${echapper(jeton)}">${extra}`;
}

/* Tous sauf usager : état du courriel, et en mode démo (aucun service d’envoi) le lien de confirmation actif. */
function ligneCourriel(compte, liensCourriel) {
  if (!confirmationRequise(compte)) return "";
  const etat = etatCourriel(compte);
  const demo = liensCourriel?.get?.(compte.id);
  const attente = compte.courriel_attente ? ` <span class="identifiant">${echapper(compte.courriel_attente)}</span>` : "";
  return `<span class="meta ligne-courriel">Courriel <span class="etat-courriel" data-etat="${etat}">${echapper(LIBELLES_ETAT_COURRIEL[etat])}</span>${attente}</span>
      ${demo ? `<a class="lien-demo" href="${echapper(demo.lien)}" data-lien-demo>${demo.genre === "reinitialisation" || demo.genre === "oubli" ? "Lien de réinitialisation" : "Lien de confirmation"}</a>` : ""}`;
}

function ficheCompte(compte, jeton, corpsActions, liensCourriel, cible = "/admin") {
  const motif = compte.motif ? ` · ${echapper(compte.motif)}` : "";
  const connexion = compte.derniere_connexion_le
    ? `Dernière connexion : ${echapper(formaterDate(compte.derniere_connexion_le))}`
    : "Aucune connexion enregistrée";
  return `<article class="fiche">
    <div class="fiche-texte">
      <strong>${echapper(compte.nom)}</strong>
      <span class="identifiant">${echapper(compte.identifiant)}</span>
      <span class="meta">${echapper(libelleRole(compte.role))}${compte.admin ? ` · <span class="pastille">Administrateur</span>` : ""}${motif}</span>
      <time class="meta" datetime="${Number.isFinite(compte.cree_le) ? new Date(compte.cree_le).toISOString() : ""}">${echapper(formaterDate(compte.cree_le))}</time>
      <span class="meta">${connexion}</span>
      ${ligneCourriel(compte, liensCourriel)}
    </div>
    <form class="actions" method="post" action="${echapper(cible)}" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="onglet" value="comptes"><input type="hidden" name="id" value="${echapper(compte.id)}">`)}
      ${corpsActions}
    </form>
  </article>`;
}

function optionsRole(compte) {
  const roles = compte.role === "membre" ? ["membre", ...ROLES_ASSIGNABLES] : ROLES_ASSIGNABLES;
  return roles.map((role) => {
    const choisi = role === compte.role ? " selected" : "";
    return `<option value="${role}"${choisi}>${echapper(libelleRole(role))}</option>`;
  }).join("");
}

function listeOuVide(comptes, rendu) {
  if (!comptes.length) return `<p class="vide">Aucun compte dans cette liste.</p>`;
  return comptes.map(rendu).join("");
}

const LIBELLES_STATUT = { en_attente: "En attente", approuve: "Approuvé", refuse: "Refusé", revoque: "Révoqué" };
const LIBELLES_TRI = { recent: "Plus récents", ancien: "Plus anciens", nom: "Nom (A à Z)", connexion: "Connexion récente", inactif: "Inactifs d’abord" };

function urlComptes(criteres, change = {}) {
  const c = { ...criteres, ...change };
  const p = new URLSearchParams({ onglet: "comptes" });
  for (const cle of ["q", "statut", "role", "admin", "dfa"]) if (c[cle]) p.set(cle, c[cle]);
  if (c.tri && c.tri !== "recent") p.set("tri", c.tri);
  if (c.page > 1) p.set("page", String(c.page));
  return `/admin?${p}`;
}

function champRetour(retour) {
  return `<input type="hidden" name="retour" value="${echapper(retour)}">`;
}

/* Boutons d’action selon le statut : la même garde côté serveur décide. */
function actionsCompte(compte) {
  if (compte.statut === "en_attente") {
    return `<button type="submit" name="action" value="approuver"${confirmationRequise(compte) && !courrielConfirme(compte) ? " disabled" : ""}>Approuver</button>
      <button class="secondaire" type="submit" name="action" value="refuser">Refuser</button>`;
  }
  if (compte.statut === "approuve") {
    return `<label class="champ">Rôle
        <select name="role" ${SANS_GESTIONNAIRE}>${optionsRole(compte)}</select>
      </label>
      <button class="secondaire" type="submit" name="action" value="role">Enregistrer le rôle</button>
      ${compte.admin
        ? `<button class="secondaire" type="submit" name="action" value="retirer_admin">Retirer le rôle d’administrateur</button>`
        : `<button class="secondaire" type="submit" name="action" value="donner_admin"${courrielConfirme(compte) ? "" : " disabled"}>Donner le rôle d’administrateur</button>`}
      <details class="confirmer">
        <summary>Réinitialiser l’accès</summary>
        <p>Le mot de passe et la double authentification sont remis à zéro, et les sessions se ferment. ${courrielValide(compte.identifiant)
          ? "La personne reçoit un lien valable 24 h pour choisir un nouveau mot de passe, ou vous lui remettez un code de réinitialisation"
          : "Ce compte n’a pas de courriel : vous obtenez un code de 8 caractères à remettre en personne"} ; elle reconfigure la double authentification à la connexion.</p>
        <div class="confirmer-actions">
          ${courrielValide(compte.identifiant)
            ? `<button class="danger" type="submit" name="action" value="reinitialiser_acces">Envoyer le lien par courriel</button>
          <button class="danger" type="submit" name="action" value="reinitialiser_comptoir">Code de réinitialisation</button>`
            : `<button class="danger" type="submit" name="action" value="reinitialiser_acces">Obtenir le code de réinitialisation</button>`}
          <button class="secondaire" type="button" data-annuler>Annuler</button>
        </div>
      </details>
      <details class="confirmer">
        <summary>Révoquer</summary>
        <p>Cette personne ne pourra plus ouvrir son espace.</p>
        <div class="confirmer-actions">
          <button class="danger" type="submit" name="action" value="revoquer">Confirmer la révocation</button>
          <button class="secondaire" type="button" data-annuler>Annuler</button>
        </div>
      </details>`;
  }
  return `<button type="submit" name="action" value="reactiver">Réactiver</button>
    <details class="confirmer">
      <summary>Supprimer</summary>
      <p>Suppression définitive : le compte, son journal et ses liens. On ne peut pas l’annuler.</p>
      <div class="confirmer-actions">
        <button class="danger" type="submit" name="action" value="supprimer_compte">Supprimer définitivement</button>
        <button class="secondaire" type="button" data-annuler>Annuler</button>
      </div>
    </details>`;
}

function avisComptes(avis) {
  if (!avis) return "";
  if (avis.code === "modifie") return `<p class="succes" role="status">Compte modifié.</p>`;
  if (avis.code === "courriel") return `<p class="succes" role="status">Un lien de confirmation est parti à la nouvelle adresse. Le courriel changera quand la personne l’aura confirmé ; l’ancien reste actif d’ici là.</p>`;
  return avisGroupe(avis, "compte", "statut qui ne s’y prête pas, ou administrateur");
}

const VERBES_GROUPE = {
  approuver: "approuvé", refuser: "refusé", revoquer: "révoqué", reactiver: "réactivé", supprimer_compte: "supprimé",
  revoquer_lien: "révoqué", traiter_signalement: "marqué traité", rouvrir_signalement: "remis à traiter", supprimer_signalement: "retiré",
};

/* Bilan d’une action groupée, lu dans l’adresse après la redirection. */
function avisGroupe(avis, unite, raisonIgnore) {
  if (!avis || avis.code !== "groupe") return "";
  const pluriel = (n, mot) => `${mot}${n > 1 ? "s" : ""}`;
  const verbe = VERBES_GROUPE[avis.operation] || "traité";
  const accord = verbe.split(" ").map((mot, i) => (i === 0 ? pluriel(avis.faits, mot) : mot)).join(" ");
  const morceaux = [`${avis.faits} ${pluriel(avis.faits, unite)} ${accord}`];
  if (avis.ignores) morceaux.push(`${avis.ignores} ${pluriel(avis.ignores, "ignoré")} (${raisonIgnore})`);
  if (avis.echecs) morceaux.push(`${avis.echecs} en échec : réessayez`);
  return `<p class="${avis.echecs ? "erreur" : "succes"}" role="${avis.echecs ? "alert" : "status"}">${echapper(morceaux.join(" · "))}.</p>`;
}

/* Barre d’actions groupées : les cases cochées s’y rattachent par l’attribut form. */
function barreGroupe({ id, cible, jeton, retour, operations, resume, explication, singulier, pluriel }) {
  return `<form class="barre-groupe" id="${id}" method="post" action="/admin" data-groupe data-singulier="${echapper(singulier)}" data-pluriel="${echapper(pluriel)}" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="action" value="groupe"><input type="hidden" name="cible" value="${cible}">${champRetour(retour)}`)}
      <p class="mention" role="status"><span data-selection>Cochez des ${echapper(pluriel)}</span> · ${resume}</p>
      <label class="case-tout" hidden><input type="checkbox" data-tout ${SANS_GESTIONNAIRE}> Tout sélectionner sur cette page</label>
      <label class="champ">Pour la sélection
        <select name="operation" ${SANS_GESTIONNAIRE}>${operations.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
      </label>
      <details class="confirmer">
        <summary>Appliquer</summary>
        <p>L’action choisie s’applique <strong data-nombre>aux ${echapper(pluriel)} cochés</strong>. ${explication}</p>
        <div class="confirmer-actions">
          <button class="danger" type="submit">Confirmer</button>
          <button class="secondaire" type="button" data-annuler>Annuler</button>
        </div>
      </details>
    </form>`;
}

function navPages(page, pages, url, libelle) {
  if (pages <= 1) return "";
  return `<nav class="pagination" aria-label="${libelle}">
      ${page > 1 ? `<a href="${echapper(url(page - 1))}" rel="prev">Précédent</a>` : `<span aria-disabled="true">Précédent</span>`}
      <span>Page ${page} sur ${pages}</span>
      ${page < pages ? `<a href="${echapper(url(page + 1))}" rel="next">Suivant</a>` : `<span aria-disabled="true">Suivant</span>`}
    </nav>`;
}

function filtresComptes(c) {
  const option = (valeur, libelle, choisi) => `<option value="${valeur}"${valeur === choisi ? " selected" : ""}>${libelle}</option>`;
  const actif = c.q || c.statut || c.role || c.admin || c.dfa || c.tri !== "recent";
  return `<form class="filtre filtre-comptes" method="get" action="/admin" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="onglet" value="comptes">
      <label class="champ champ-large">Recherche
        <input name="q" type="search" value="${echapper(c.q)}" maxlength="80" placeholder="Nom, identifiant ou courriel" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Statut
        <select name="statut" ${SANS_GESTIONNAIRE}>
          ${option("", "Tous", c.statut)}${Object.entries(LIBELLES_STATUT).map(([v, l]) => option(v, l, c.statut)).join("")}
        </select>
      </label>
      <label class="champ">Rôle
        <select name="role" ${SANS_GESTIONNAIRE}>
          ${option("", "Tous", c.role)}${["membre", "visiteur", "intervenant", "organisme"].map((r) => option(r, echapper(libelleRole(r)), c.role)).join("")}
        </select>
      </label>
      <label class="champ">Administrateur
        <select name="admin" ${SANS_GESTIONNAIRE}>${option("", "Tous", c.admin)}${option("oui", "Oui", c.admin)}${option("non", "Non", c.admin)}</select>
      </label>
      <label class="champ">Double authentification
        <select name="dfa" ${SANS_GESTIONNAIRE}>${option("", "Tous", c.dfa)}${option("oui", "Active", c.dfa)}${option("non", "Inactive", c.dfa)}</select>
      </label>
      <label class="champ">Tri
        <select name="tri" ${SANS_GESTIONNAIRE}>${Object.entries(LIBELLES_TRI).map(([v, l]) => option(v, l, c.tri)).join("")}</select>
      </label>
      <div class="filtre-actions">
        <button class="secondaire" type="submit">Filtrer</button>
        ${actif ? `<a class="lien-discret" href="/admin?onglet=comptes">Effacer les filtres</a>` : ""}
      </div>
    </form>`;
}

function enteteTri(c, libelle, croissant, decroissant) {
  const actuel = c.tri === croissant ? "ascending" : c.tri === decroissant ? "descending" : "none";
  const prochain = c.tri === decroissant ? croissant : decroissant;
  const fleche = actuel === "ascending" ? " ↑" : actuel === "descending" ? " ↓" : "";
  return `<th scope="col" aria-sort="${actuel}"><a href="${echapper(urlComptes(c, { tri: prochain, page: 1 }))}">${libelle}${fleche}</a></th>`;
}

function tableauComptes({ tableau, jeton, retour }) {
  const c = tableau.criteres;
  const titre = c.statut === "en_attente" ? "Demandes en attente" : "Comptes";
  if (!tableau.comptes.length) {
    const filtre = c.q || c.statut || c.role || c.admin || c.dfa;
    return `<h2>${titre}</h2><p class="vide">${filtre
      ? `Aucun compte ne correspond. <a href="/admin?onglet=comptes">Effacer les filtres</a>`
      : `Aucun compte pour l’instant. Les demandes arrivent par la page <a href="/connexion">Demander un compte</a>, ou créez un <a href="/admin?onglet=liens">lien temporaire</a>.`}</p>`;
  }
  const debut = (c.page - 1) * COMPTES_PAR_PAGE + 1;
  const fin = debut + tableau.comptes.length - 1;
  const rangees = tableau.comptes.map((compte) => {
    const lienFiche = `/admin?onglet=comptes&compte=${encodeURIComponent(compte.id)}`;
    return `<tr>
      <td class="col-case"><input type="checkbox" name="ids" value="${echapper(compte.id)}" form="groupe-comptes" aria-label="Sélectionner ${echapper(compte.nom)}" ${SANS_GESTIONNAIRE}></td>
      <td data-libelle="Nom"><span><a href="${echapper(lienFiche)}">${echapper(compte.nom)}</a><br><span class="identifiant">${echapper(compte.identifiant)}</span></span></td>
      <td data-libelle="Rôle"><span>${echapper(libelleRole(compte.role))}${compte.admin ? ` <span class="pastille">Admin</span>` : ""}</span></td>
      <td data-libelle="Statut"><span class="pastille-statut" data-statut="${compte.statut}">${LIBELLES_STATUT[compte.statut] || echapper(compte.statut)}</span></td>
      <td data-libelle="Courriel">${confirmationRequise(compte) ? `<span class="etat-courriel" data-etat="${etatCourriel(compte)}">${echapper(LIBELLES_ETAT_COURRIEL[etatCourriel(compte)])}</span>` : `<span class="meta">—</span>`}</td>
      <td data-libelle="2FA">${compte.totp_actif ? "Active" : `<span class="meta">Inactive</span>`}</td>
      <td data-libelle="Connexion">${compte.derniere_connexion_le ? `<time datetime="${new Date(compte.derniere_connexion_le).toISOString()}">${echapper(formaterDate(compte.derniere_connexion_le))}</time>` : `<span class="meta">Jamais</span>`}</td>
    </tr>`;
  }).join("");
  const operations = c.statut === "en_attente"
    ? [["approuver", "Approuver"], ["refuser", "Refuser"]]
    : [["revoquer", "Révoquer"], ["reactiver", "Réactiver"], ["supprimer_compte", "Supprimer définitivement"]];
  const pagination = tableau.pages > 1 ? `<nav class="pagination" aria-label="Pages des comptes">
      ${c.page > 1 ? `<a href="${echapper(urlComptes(c, { page: c.page - 1 }))}" rel="prev">Précédent</a>` : `<span aria-disabled="true">Précédent</span>`}
      <span>Page ${c.page} sur ${tableau.pages}</span>
      ${c.page < tableau.pages ? `<a href="${echapper(urlComptes(c, { page: c.page + 1 }))}" rel="next">Suivant</a>` : `<span aria-disabled="true">Suivant</span>`}
    </nav>` : "";
  return `<h2>${titre}</h2>
    ${barreGroupe({
      id: "groupe-comptes", cible: "comptes", jeton, retour, operations, singulier: "compte", pluriel: "comptes",
      resume: `${debut} à ${fin} sur ${formaterNombre(tableau.total)}`,
      explication: "Ceux dont le statut ne s’y prête pas, et les administrateurs pour une révocation ou une suppression, sont ignorés. Une suppression est définitive.",
    })}
    <div class="tableau-defilant">
      <table class="tableau tableau-comptes">
        <caption class="sr-only">${titre}, ${formaterNombre(tableau.total)} au total, triés : ${LIBELLES_TRI[c.tri]}</caption>
        <thead><tr>
          <th scope="col" class="col-case"><span class="sr-only">Sélection</span></th>
          ${enteteTri(c, "Nom", "nom", "nom")}
          <th scope="col">Rôle</th><th scope="col">Statut</th><th scope="col">Courriel</th><th scope="col">2FA</th>
          ${enteteTri(c, "Dernière connexion", "inactif", "connexion")}
        </tr></thead>
        <tbody>${rangees}</tbody>
      </table>
    </div>
    ${pagination}`;
}

function panneauComptes({ comptes, tableau, fiche, jeton, comptesIndisponibles, liensCourriel, avis, erreursChamps, saisie }) {
  if (comptesIndisponibles) {
    return `<p class="erreur" role="alert">${messageErreur("comptes")}</p><p><a class="lien-bouton secondaire" href="/admin?onglet=comptes">Réessayer</a></p>`;
  }
  if (fiche) return panneauFiche({ fiche, jeton, liensCourriel, avis, erreursChamps, saisie });
  if (!tableau) return "";
  const c = tableau.criteres;
  const retour = urlComptes(c);
  // Demandes en attente : la file à traiter, en tête, avec les mêmes filtres (sauf quand on filtre déjà par statut).
  const attente = c.statut ? [] : comptes.filter((compte) => compte.statut === "en_attente"
    && (!c.role || compte.role === c.role)
    && (!c.q || `${compte.nom} ${compte.identifiant} ${compte.motif}`.toLocaleLowerCase("fr-CA").includes(c.q.toLocaleLowerCase("fr-CA"))));
  const file = c.statut ? "" : `<h2>Demandes en attente <span class="compte-pastille">${attente.length}</span></h2>
    ${listeOuVide(attente, (compte) => ficheCompte(compte, jeton, `${champRetour(retour)}${actionsCompte(compte)}
      <a class="lien-discret" href="/admin?onglet=comptes&amp;compte=${echapper(encodeURIComponent(compte.id))}">Ouvrir la fiche</a>`, liensCourriel))}`;
  return `${avisComptes(avis)}${filtresComptes(c)}${file}${tableauComptes({ tableau, jeton, retour })}`;
}

function champModification(nom, libelle, valeur, erreur, extra = "") {
  const idErreur = `erreur-${nom}`;
  return `<label class="champ">${libelle}
      <input name="${nom}" type="text" value="${echapper(valeur)}" required data-valider="${nom}"${erreur ? ` aria-invalid="true" aria-describedby="${idErreur}"` : ""} ${extra} ${SANS_GESTIONNAIRE}>
      <span class="erreur-champ" id="${idErreur}"${erreur ? "" : " hidden"}>${echapper(erreur || "")}</span>
    </label>`;
}

function panneauFiche({ fiche, jeton, liensCourriel, avis, erreursChamps, saisie }) {
  if (fiche.introuvable) {
    return `<p class="vide">Ce compte n’existe plus ou l’adresse est incomplète. <a href="/admin?onglet=comptes">Retour aux comptes</a></p>`;
  }
  const compte = fiche.compte;
  const ici = `/admin?onglet=comptes&compte=${encodeURIComponent(compte.id)}`;
  const [prenomDefaut, ...reste] = String(compte.nom).split(" ");
  const valeurs = saisie || { prenom: compte.prenom || prenomDefaut, nom_famille: compte.nom_famille || reste.join(" "), identifiant: compte.identifiant };
  const erreurs = erreursChamps || {};
  const courrielRequis = confirmationRequise(compte);
  const journal = fiche.journal.length
    ? `<ul class="journal-fiche">${fiche.journal.map((e) => `<li><span>${echapper(EVENEMENTS_COMPTE[e.evenement] || e.evenement)}${e.detail ? ` · ${echapper(e.detail)}` : ""}</span><time datetime="${new Date(e.cree_le).toISOString()}">${echapper(formaterDate(e.cree_le))}</time></li>`).join("")}</ul>`
    : `<p class="vide">Aucun événement pour ce compte.</p>`;
  return `${avisComptes(avis)}
    <p class="retour-liste"><a href="/admin?onglet=comptes">← Tous les comptes</a></p>
    <h2 class="titre-fiche">${echapper(compte.nom)} <span class="pastille-statut" data-statut="${compte.statut}">${LIBELLES_STATUT[compte.statut] || ""}</span></h2>
    ${ficheCompte(compte, jeton, `${champRetour(ici)}${actionsCompte(compte)}`, liensCourriel, ici)}
    <section class="section-fiche" aria-labelledby="titre-modifier">
      <h2 id="titre-modifier">Modifier</h2>
      ${Object.keys(erreurs).length ? `<p class="erreur" role="alert">Corrigez les champs signalés.</p>` : ""}
      <form class="form-modifier" method="post" action="${echapper(ici)}" novalidate data-modifier data-courriel-requis="${courrielRequis ? "1" : "0"}" ${SANS_GESTIONNAIRE}>
        ${champsCaches(jeton, `<input type="hidden" name="action" value="modifier_compte"><input type="hidden" name="id" value="${echapper(compte.id)}">${champRetour(ici)}`)}
        ${champModification("prenom", "Prénom", valeurs.prenom, erreurs.prenom, 'maxlength="50" autocomplete="off"')}
        ${champModification("nom_famille", "Nom", valeurs.nom_famille, erreurs.nom_famille, 'maxlength="50" autocomplete="off"')}
        ${champModification(courrielRequis ? "identifiant" : "identifiant", courrielRequis ? "Courriel (identifiant)" : "Identifiant", valeurs.identifiant, erreurs.identifiant, `maxlength="120" autocapitalize="none" spellcheck="false" inputmode="${courrielRequis ? "email" : "text"}"`)}
        <p class="aide">${courrielRequis ? "Un nouveau courriel reçoit un lien de confirmation ; l’ancien reste actif jusqu’à la confirmation." : "Changer l’identifiant ferme les sessions ouvertes de cette personne."}</p>
        <button type="submit">Enregistrer les modifications</button>
      </form>
    </section>
    <section class="section-fiche" aria-labelledby="titre-journal-compte">
      <h2 id="titre-journal-compte">Journal du compte</h2>
      ${journal}
      <p><a href="/admin?onglet=audit&amp;entite=compte">Voir l’audit des comptes</a></p>
    </section>`;
}

const LIBELLES_ETAT_LIEN = { actif: "Actif", expire: "Expiré", revoque: "Révoqué" };

function urlLiens(c, change = {}) {
  const x = { ...c, ...change };
  const p = new URLSearchParams({ onglet: "liens" });
  if (x.etat) p.set("etat", x.etat);
  if (x.q) p.set("q", x.q);
  if (x.page > 1) p.set("page", String(x.page));
  return `/admin?${p}`;
}

function etatDuLien(lien, maintenant) {
  return lien.revoque_le ? "revoque" : lien.expire_le <= maintenant ? "expire" : "actif";
}

function panneauLiens({ tableau, jeton, lienCree, maintenant, avis }) {
  const cree = lienCree ? `<div class="succes" role="status">
      <p><strong>Lien créé.</strong> Il n’est affiché qu’une fois. Copiez-le maintenant.</p>
      <p class="lien-brut" id="lien-cree">${echapper(lienCree.url)}</p>
      <button type="button" data-copier="${echapper(lienCree.url)}">Copier le lien</button>
      <p id="retour-copie" role="status"></p>
    </div>` : "";
  const durees = DUREES_LIEN.map((duree, index) => `<label><input type="radio" name="duree" value="${duree.heures}"${index === 0 ? " checked" : ""} required><span>${duree.libelle}</span></label>`).join("");
  const creation = `<form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="onglet" value="liens"><input type="hidden" name="action" value="creer_lien">`)}
      <fieldset>
        <legend>Durée</legend>
        <div class="durees" role="radiogroup" aria-label="Durée du lien">${durees}</div>
      </fieldset>
      <label class="champ"><span class="intitule">Libellé du destinataire <span class="aide">Facultatif</span></span>
        <input name="libelle" type="text" maxlength="80" ${SANS_GESTIONNAIRE}>
      </label>
      <fieldset>
        <legend>Type d’accès</legend>
        <label class="choix"><input type="radio" name="espace" value="membre" checked><span>Accès usager</span></label>
        <label class="choix"><input type="radio" name="espace" value="intervenant"><span>Accès intervenant</span></label>
      </fieldset>
      <button type="submit">Créer le lien</button>
    </form>`;
  const avisPurge = avis?.code === "purge"
    ? `<p class="succes" role="status">${avis.faits ? `${avis.faits} lien${avis.faits > 1 ? "s" : ""} ancien${avis.faits > 1 ? "s" : ""} effacé${avis.faits > 1 ? "s" : ""}.` : "Aucun lien à purger : rien n’a expiré ni n’a été révoqué depuis plus de 30 jours."}</p>`
    : "";
  if (!tableau) return `${cree}${creation}`;
  if (tableau.erreur) {
    return `${cree}${creation}<h2>Liens</h2><p class="erreur" role="alert">${messageErreur("liens")}</p><p><a class="lien-bouton secondaire" href="/admin?onglet=liens">Réessayer</a></p>`;
  }
  const c = tableau.criteres;
  const retour = urlLiens(c);
  const option = (v, l) => `<option value="${v}"${v === c.etat ? " selected" : ""}>${l}</option>`;
  const filtres = `<form class="filtre filtre-comptes" method="get" action="/admin" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="onglet" value="liens">
      <label class="champ champ-large">Recherche
        <input name="q" type="search" value="${echapper(c.q)}" maxlength="80" placeholder="Libellé du destinataire" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">État
        <select name="etat" ${SANS_GESTIONNAIRE}>${option("", "Tous")}${Object.entries(LIBELLES_ETAT_LIEN).map(([v, l]) => option(v, `${l}s`)).join("")}</select>
      </label>
      <div class="filtre-actions">
        <button class="secondaire" type="submit">Filtrer</button>
        ${c.q || c.etat ? `<a class="lien-discret" href="/admin?onglet=liens">Effacer les filtres</a>` : ""}
      </div>
    </form>`;
  const purge = `<form class="purge" method="post" action="/admin" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="onglet" value="liens"><input type="hidden" name="action" value="purger_liens">${champRetour(retour)}`)}
      <details class="confirmer">
        <summary>Purger les liens anciens</summary>
        <p>Efface les liens expirés ou révoqués depuis plus de 30 jours. Ils ne peuvent déjà plus servir ; leur trace reste dans l’audit et le journal.</p>
        <div class="confirmer-actions">
          <button class="danger" type="submit">Confirmer la purge</button>
          <button class="secondaire" type="button" data-annuler>Annuler</button>
        </div>
      </details>
    </form>`;
  let corps;
  if (!tableau.liens.length) {
    corps = `<p class="vide">${c.q || c.etat ? `Aucun lien ne correspond. <a href="/admin?onglet=liens">Effacer les filtres</a>` : "Aucun lien temporaire pour l’instant. Créez-en un avec le formulaire ci-dessus."}</p>`;
  } else {
    const debut = (c.page - 1) * LIENS_PAR_PAGE + 1;
    const fin = debut + tableau.liens.length - 1;
    const rangees = tableau.liens.map((lien) => {
      const etat = etatDuLien(lien, maintenant);
      const libelle = lien.libelle || "Sans libellé";
      return `<tr>
        <td class="col-case"><input type="checkbox" name="ids" value="${echapper(lien.id)}" form="groupe-liens" aria-label="Sélectionner ${echapper(libelle)}"${etat === "actif" ? "" : " disabled"} ${SANS_GESTIONNAIRE}></td>
        <td data-libelle="Libellé"><strong>${echapper(libelle)}</strong></td>
        <td data-libelle="État"><span class="pastille-statut" data-statut="${{ actif: "approuve", expire: "refuse", revoque: "revoque" }[etat]}">${LIBELLES_ETAT_LIEN[etat]}</span></td>
        <td data-libelle="Utilisations"><span>${formaterNombre(lien.utilisations)}${lien.derniere_utilisation_le ? `<br><span class="meta">Dernière : ${echapper(formaterDate(lien.derniere_utilisation_le))}</span>` : ""}</span></td>
        <td data-libelle="Créé">${echapper(formaterDate(lien.cree_le))}</td>
        <td data-libelle="${lien.revoque_le ? "Révoqué" : "Expire"}">${echapper(formaterDate(lien.revoque_le || lien.expire_le))}</td>
        <td data-libelle="Action">${etat === "actif" ? `<form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
          ${champsCaches(jeton, `<input type="hidden" name="onglet" value="liens"><input type="hidden" name="action" value="revoquer_lien"><input type="hidden" name="id" value="${echapper(lien.id)}">${champRetour(retour)}`)}
          <button class="danger petit" type="submit">Révoquer</button>
        </form>` : `<span class="meta">—</span>`}</td>
      </tr>`;
    }).join("");
    corps = `${barreGroupe({
      id: "groupe-liens", cible: "liens", jeton, retour, operations: [["revoquer_lien", "Révoquer"]], singulier: "lien", pluriel: "liens",
      resume: `${debut} à ${fin} sur ${formaterNombre(tableau.total)}`,
      explication: "La révocation est immédiate : le lien ne s’ouvre plus. Seuls les liens actifs peuvent être cochés.",
    })}
    <div class="tableau-defilant">
      <table class="tableau tableau-liens">
        <caption class="sr-only">Liens temporaires, ${formaterNombre(tableau.total)} au total, du plus récent au plus ancien</caption>
        <thead><tr><th scope="col" class="col-case"><span class="sr-only">Sélection</span></th><th scope="col">Libellé</th><th scope="col">État</th><th scope="col">Utilisations</th><th scope="col">Créé</th><th scope="col">Expire ou révoqué</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead>
        <tbody>${rangees}</tbody>
      </table>
    </div>
    ${navPages(c.page, tableau.pages, (page) => urlLiens(c, { page }), "Pages des liens")}`;
  }
  return `${cree}${avisGroupe(avis, "lien", "déjà expiré ou révoqué")}${avisPurge}${creation}
    <h2>Liens</h2>
    ${filtres}
    ${purge}
    ${corps}`;
}

const NOMS_FOURNISSEUR = { freescout: "FreeScout", courriel: "FreeScout par courriel" };

function blocJournalTechnique(journal) {
  const contexte = texteContexteJournal(journal);
  const aEntrees = Array.isArray(journal?.entrees) && journal.entrees.length > 0;
  if (!journalAUnContexte(journal) && !aEntrees) {
    return `<div class="fiche-journal"><h3>Journal technique</h3><p class="vide">Aucun journal joint.</p></div>`;
  }
  const texte = [contexte, texteEntreesJournal(journal)].filter(Boolean).join("\n\n");
  return `<div class="fiche-journal"><h3>Journal technique</h3><pre>${echapper(texte)}</pre></div>`;
}

function urlSignalements(c, change = {}) {
  const x = { ...c, ...change };
  const p = new URLSearchParams({ onglet: "signalements" });
  if (x.etat && x.etat !== "a_traiter") p.set("etat", x.etat);
  if (x.genre) p.set("genre", x.genre);
  if (x.q) p.set("q", x.q);
  if (x.page > 1) p.set("page", String(x.page));
  return `/admin?${p}`;
}

function panneauSignalements({ tableau, jeton, avis }) {
  if (!tableau) return "";
  if (tableau.erreur) {
    return `<p class="erreur" role="alert">${messageErreur("signalements")}</p><p><a class="lien-bouton secondaire" href="/admin?onglet=signalements">Réessayer</a></p>`;
  }
  const c = tableau.criteres;
  const retour = urlSignalements(c);
  const externe = (entree) => {
    if (!entree.fournisseur) return "";
    const nom = echapper(NOMS_FOURNISSEUR[entree.fournisseur] || entree.fournisseur);
    const ref = entree.reference ? echapper(entree.reference) : "";
    const suite = !ref ? "" : entree.fournisseur === "freescout" ? ` · billet n° ${ref}` : ` · réf. ${ref}`;
    return `<span class="meta">Transmis à ${nom}${suite}</span>`;
  };
  const pieces = (entree) => {
    const capture = entree.a_capture
      ? `<a class="fiche-capture" href="/admin/capture?id=${encodeURIComponent(entree.id)}" target="_blank" rel="noopener"><img src="/admin/capture?id=${encodeURIComponent(entree.id)}" alt="Capture de l’écran jointe au signalement, contenus privés brouillés" loading="lazy"></a>`
      : "";
    return `<div class="fiche-pieces">${capture}${blocJournalTechnique(entree.journal)}</div>`;
  };
  const carte = (entree) => {
    const titre = entree.types || entree.famille || "Précision";
    return `<article class="fiche fiche-signalement">
    <div class="fiche-entete">
      <input class="case-fiche" type="checkbox" name="ids" value="${echapper(entree.id)}" form="groupe-signalements" aria-label="Sélectionner : ${echapper(titre)}" ${SANS_GESTIONNAIRE}>
      <div class="fiche-texte">
        <strong>${echapper(titre)}</strong>
        <span class="meta"><span class="pastille-statut" data-statut="${entree.traite_le ? "approuve" : "en_attente"}">${entree.traite_le ? "Traité" : "À traiter"}</span> ${entree.genre === "autre" ? "Suggestion « Autre »" : "Problème"} · ${entree.ecran ? `${echapper(entree.ecran)} · ` : ""}${echapper(formaterDate(entree.cree_le))}</span>
        ${externe(entree)}
        ${entree.precision ? `<p>${echapper(entree.precision)}</p>` : ""}
        ${entree.description ? `<p>${echapper(entree.description)}</p>` : ""}
      </div>
      <form class="actions" method="post" action="/admin" ${SANS_GESTIONNAIRE}>
        ${champsCaches(jeton, `<input type="hidden" name="onglet" value="signalements"><input type="hidden" name="id" value="${echapper(entree.id)}">${champRetour(retour)}`)}
        ${entree.traite_le
          ? `<button class="secondaire" type="submit" name="action" value="rouvrir_signalement">Remettre à traiter</button>`
          : `<button type="submit" name="action" value="traiter_signalement">Marquer traité</button>`}
        <details class="confirmer">
          <summary>Retirer</summary>
          <p>Ce signalement, sa capture et son journal technique seront effacés. Cette action est définitive.</p>
          <div class="confirmer-actions">
            <button class="danger" type="submit" name="action" value="supprimer_signalement">Confirmer le retrait</button>
            <button class="secondaire" type="button" data-annuler>Annuler</button>
          </div>
        </details>
      </form>
    </div>
    ${pieces(entree)}
  </article>`;
  };
  const pistes = [["a_traiter", `À traiter (${formaterNombre(tableau.aTraiter)})`], ["traite", "Traités"], ["tous", "Tous"]]
    .map(([etat, libelle]) => `<a href="${echapper(urlSignalements(c, { etat, page: 1 }))}"${c.etat === etat ? ` aria-current="page"` : ""}>${libelle}</a>`).join("");
  const option = (v, l) => `<option value="${v}"${v === c.genre ? " selected" : ""}>${l}</option>`;
  const filtres = `<form class="filtre filtre-comptes" method="get" action="/admin" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="onglet" value="signalements">
      <input type="hidden" name="etat" value="${c.etat}">
      <label class="champ champ-large">Recherche
        <input name="q" type="search" value="${echapper(c.q)}" maxlength="80" placeholder="Écran, type ou description" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Genre
        <select name="genre" ${SANS_GESTIONNAIRE}>${option("", "Tous")}${option("bogue", "Problèmes")}${option("autre", "Suggestions « Autre »")}</select>
      </label>
      <div class="filtre-actions">
        <button class="secondaire" type="submit">Filtrer</button>
        ${c.q || c.genre ? `<a class="lien-discret" href="${echapper(urlSignalements({ etat: c.etat, page: 1 }))}">Effacer les filtres</a>` : ""}
      </div>
    </form>`;
  let corps;
  if (!tableau.signalements.length) {
    const vide = c.q || c.genre
      ? `Aucun signalement ne correspond. <a href="${echapper(urlSignalements({ etat: c.etat, page: 1 }))}">Effacer les filtres</a>`
      : c.etat === "a_traiter" ? "Rien à traiter pour le moment." : c.etat === "traite" ? "Aucun signalement traité." : "Aucun signalement pour le moment.";
    corps = `<p class="vide">${vide}</p>`;
  } else {
    const debut = (c.page - 1) * SIGNALEMENTS_PAR_PAGE + 1;
    const fin = debut + tableau.signalements.length - 1;
    corps = `${barreGroupe({
      id: "groupe-signalements", cible: "signalements", jeton, retour, singulier: "signalement", pluriel: "signalements",
      operations: [["traiter_signalement", "Marquer traité"], ["rouvrir_signalement", "Remettre à traiter"], ["supprimer_signalement", "Retirer définitivement"]],
      resume: `${debut} à ${fin} sur ${formaterNombre(tableau.total)}`,
      explication: "Ceux déjà dans l’état demandé sont ignorés. Un retrait efface aussi la capture et le journal technique : il est définitif.",
    })}
    ${tableau.signalements.map(carte).join("")}
    ${navPages(c.page, tableau.pages, (page) => urlSignalements(c, { page }), "Pages des signalements")}`;
  }
  return `${avisGroupe(avis, "signalement", "déjà dans cet état")}
    <p class="mention">Les signalements et les précisions « Autre » servent à ajuster les choix de la plateforme. Aucun mot de passe n’y figure. Une capture d’écran jointe a ses contenus privés brouillés avant l’envoi, et le journal technique ne contient rien de personnel.</p>
    <nav class="pistes" aria-label="Suivi des signalements">${pistes}</nav>
    ${filtres}
    ${corps}`;
}

function panneauJournal({ journal, categorie, billets = [] }) {
  const liens = [["", "Toutes"], ...Object.entries(LIBELLES_CATEGORIE)];
  const pistes = liens.map(([id, libelle]) => {
    const href = id ? `/admin?onglet=journal&categorie=${id}` : "/admin?onglet=journal";
    const actuel = categorie === id ? ` aria-current="page"` : "";
    return `<a href="${href}"${actuel}>${libelle}</a>`;
  }).join("");
  const lignes = journal.length ? `<ol class="journal">${journal.map((entree) => `<li>
      <span><span class="pastille">${echapper(LIBELLES_CATEGORIE[entree.categorie] || entree.categorie)}</span><strong>${echapper(LIBELLES_EVENEMENT[entree.evenement] || entree.evenement)}</strong></span>
      <span>${echapper(entree.sujet)}${entree.detail ? ` · ${echapper(entree.detail)}` : ""}${entree.auteur ? ` <span class="auteur">· par ${echapper(entree.auteur)}</span>` : ""}</span>
      <time class="meta" datetime="${Number.isFinite(entree.cree_le) ? new Date(entree.cree_le).toISOString() : ""}">${echapper(formaterDate(entree.cree_le))}</time>
    </li>`).join("")}</ol>` : `<p class="vide">Aucun événement dans cette catégorie.</p>`;
  const listeBillets = !categorie && billets.length
    ? `<h2>Billets de support</h2>
      <ol class="journal">${billets.map((billet) => `<li>
        <span><strong>${echapper((billet.prenom && billet.nom_famille) ? `${billet.prenom} ${billet.nom_famille}` : billet.nom)}</strong></span>
        <span>${echapper(billet.naissance)}${billet.moyen || billet.joindre ? ` · ${echapper([{"telephone":"Téléphone","courriel":"Courriel","autre":"Autre"}[billet.moyen] || "", billet.joindre].filter(Boolean).join(" · "))}` : ""}${billet.compte_id ? " · dossier rattaché" : ""} · ${echapper(billet.message)}</span>
        <time class="meta" datetime="${Number.isFinite(billet.cree_le) ? new Date(billet.cree_le).toISOString() : ""}">${echapper(formaterDate(billet.cree_le))}</time>
      </li>`).join("")}</ol>`
    : "";
  return `${listeBillets}<nav class="pistes" aria-label="Catégorie d’événement">${pistes}</nav>${lignes}`;
}

/* Audit : qui a modifié quoi et quand, avec les valeurs avant et après. Filtres et pages dans l’adresse. */
function panneauAudit(audit) {
  if (!audit) return "";
  if (audit.erreur) {
    return `<p class="erreur" role="alert">Le journal d’audit ne peut pas être lu pour le moment.</p>
      <p><a class="lien-bouton secondaire" href="/admin?onglet=audit">Réessayer</a></p>`;
  }
  const f = audit.filtres;
  const option = (valeur, libelle, choisi) => `<option value="${echapper(valeur)}"${valeur === choisi ? " selected" : ""}>${echapper(libelle)}</option>`;
  const params = new URLSearchParams({ onglet: "audit" });
  if (f.auteur) params.set("auteur", f.auteur);
  if (f.action) params.set("action", f.action);
  if (f.entite) params.set("entite", f.entite);
  if (f.duTexte) params.set("du", f.duTexte);
  if (f.auTexte) params.set("au", f.auTexte);
  const filtre = f.auteur || f.action || f.entite || f.duTexte || f.auTexte;
  const lien = (page) => { const p = new URLSearchParams(params); if (page > 1) p.set("page", String(page)); return `/admin?${p}`; };
  const csv = new URLSearchParams(params); csv.set("format", "csv");
  const formulaire = `<form class="filtre filtre-audit" method="get" action="/admin" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="onglet" value="audit">
      <label class="champ">Auteur
        <select name="auteur" ${SANS_GESTIONNAIRE}>${option("", "Tous", f.auteur)}${audit.auteurs.map((a) => option(a, a, f.auteur)).join("")}</select>
      </label>
      <label class="champ">Action
        <select name="action" ${SANS_GESTIONNAIRE}>${option("", "Toutes", f.action)}${Object.entries(ACTIONS_AUDIT).map(([v, l]) => option(v, l, f.action)).join("")}</select>
      </label>
      <label class="champ">Élément
        <select name="entite" ${SANS_GESTIONNAIRE}>${option("", "Tous", f.entite)}${Object.entries(ENTITES_AUDIT).map(([v, l]) => option(v, l, f.entite)).join("")}</select>
      </label>
      <label class="champ">Du
        <input type="date" name="du" value="${echapper(f.duTexte)}" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Au
        <input type="date" name="au" value="${echapper(f.auTexte)}" ${SANS_GESTIONNAIRE}>
      </label>
      <div class="filtre-actions">
        <button class="secondaire" type="submit">Filtrer</button>
        ${filtre ? `<a class="lien-discret" href="/admin?onglet=audit">Effacer les filtres</a>` : ""}
      </div>
    </form>`;
  const entete = `<div class="barre-tableau">
      <p class="mention" role="status">${audit.total ? `${formaterNombre(audit.total)} modification${audit.total > 1 ? "s" : ""}` : "Aucune modification"}${filtre ? " pour ces filtres" : ""} · conservées 12 mois</p>
      ${audit.total ? `<a class="lien-bouton secondaire" href="${echapper(`/admin?${csv}`)}" download>Exporter en CSV</a>` : ""}
    </div>`;
  if (!audit.lignes.length) {
    return `${formulaire}${entete}<p class="vide">${filtre
      ? `Aucune modification ne correspond. <a href="/admin?onglet=audit">Effacer les filtres</a>`
      : "Aucune modification enregistrée. Chaque action faite dans l’administration apparaîtra ici."}</p>`;
  }
  const rangees = audit.lignes.map((ligne) => {
    const changements = lignesChangements(ligne);
    return `<tr>
      <td data-libelle="Date"><time datetime="${new Date(ligne.cree_le).toISOString()}">${echapper(formaterDate(ligne.cree_le))}</time></td>
      <td data-libelle="Auteur">${echapper(ligne.auteur)}</td>
      <td data-libelle="Action">${echapper(ACTIONS_AUDIT[ligne.action] || ligne.action)}</td>
      <td data-libelle="Élément"><span>${echapper(ENTITES_AUDIT[ligne.entite] || ligne.entite)}${ligne.libelle ? `<br><span class="meta">${echapper(ligne.libelle)}</span>` : ""}</span></td>
      <td data-libelle="Changements">${changements.length ? `<dl class="changements">${changements.map((c) => `<dt>${echapper(c.champ)}</dt><dd><span class="avant">${echapper(c.avant)}</span> → <span class="apres">${echapper(c.apres)}</span></dd>`).join("")}</dl>` : "<span>—</span>"}</td>
    </tr>`;
  }).join("");
  const pagination = audit.pages > 1 ? `<nav class="pagination" aria-label="Pages de l’audit">
      ${audit.page > 1 ? `<a href="${echapper(lien(audit.page - 1))}" rel="prev">Précédent</a>` : `<span aria-disabled="true">Précédent</span>`}
      <span>Page ${audit.page} sur ${audit.pages}</span>
      ${audit.page < audit.pages ? `<a href="${echapper(lien(audit.page + 1))}" rel="next">Suivant</a>` : `<span aria-disabled="true">Suivant</span>`}
    </nav>` : "";
  return `${formulaire}${entete}
    <div class="tableau-defilant">
      <table class="tableau">
        <caption class="sr-only">Modifications faites dans l’administration, des plus récentes aux plus anciennes</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Auteur</th><th scope="col">Action</th><th scope="col">Élément</th><th scope="col">Changements</th></tr></thead>
        <tbody>${rangees}</tbody>
      </table>
    </div>
    ${pagination}`;
}

/* Appareils : registre des appareils où le NIP est activé (révocation confirmée) et journal en ajout seulement,
   avec filtres et export CSV. Aucun NIP, aucun jeton, aucun renseignement d’usager. */
function panneauAppareils(donnees, jeton) {
  if (!donnees) return "";
  if (donnees.erreur) {
    return `<p class="erreur" role="alert">Le registre des appareils ne peut pas être lu pour le moment.</p>
      <p><a class="lien-bouton secondaire" href="/admin?onglet=appareils">Réessayer</a></p>`;
  }
  const { appareils, journal, filtres: f, confirmer, page, maintenant, avis, noms = new Map() } = donnees;
  const compteLisible = (id) => `${noms.get(id) ? `${echapper(noms.get(id))}<br>` : ""}<span class="meta" title="${echapper(id)}">${echapper(String(id).slice(0, 8))}</span>`;
  const option = (valeur, libelle, choisi) => `<option value="${echapper(valeur)}"${valeur === choisi ? " selected" : ""}>${echapper(libelle)}</option>`;
  const etat = (a) => (a.revoque_le ? "Révoqué" : a.expire_le <= maintenant ? "Expiré" : "Actif");
  const cible = confirmer ? appareils.find((a) => a.id === confirmer && !a.revoque_le && a.expire_le > maintenant) : null;
  const params = new URLSearchParams({ onglet: "appareils" });
  for (const [cle, valeur] of Object.entries({ evenement: f.evenement, compte: f.compte, du: f.duTexte, au: f.auTexte })) if (valeur) params.set(cle, valeur);
  const filtre = f.evenement || f.compte || f.duTexte || f.auTexte;
  const lien = (p) => { const q = new URLSearchParams(params); if (p > 1) q.set("page", String(p)); return `/admin?${q}`; };
  const csv = new URLSearchParams(params); csv.set("format", "csv");
  const confirmation = cible
    ? `<section class="confirmation" aria-labelledby="revoquer-titre">
        <h3 id="revoquer-titre">Révoquer cet appareil ?</h3>
        <p>${echapper(cible.nom)}, compte de ${echapper(noms.get(cible.compte_id) || cible.compte_id)}. Cet appareil ne pourra plus ouvrir Unira avec un NIP ; la personne devra se reconnecter avec son mot de passe et son code.</p>
        <form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
          <input type="hidden" name="jeton" value="${echapper(jeton)}"><input type="hidden" name="action" value="revoquer_appareil"><input type="hidden" name="id" value="${echapper(cible.id)}">
          <button type="submit" class="danger">Révoquer l’appareil</button> <a class="lien-discret" href="/admin?onglet=appareils">Annuler</a>
        </form>
      </section>`
    : "";
  const registre = appareils.length
    ? `<div class="tableau-defilant"><table class="tableau">
        <caption class="sr-only">Appareils enregistrés, du plus récent au plus ancien</caption>
        <thead><tr><th scope="col">Appareil</th><th scope="col">Compte</th><th scope="col">Enregistré</th><th scope="col">Dernière ouverture</th><th scope="col">NIP</th><th scope="col">État</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead>
        <tbody>${appareils.map((a) => `<tr>
          <td data-libelle="Appareil">${echapper(a.nom)}${a.ville ? `<br><span class="meta">${echapper(a.ville)}</span>` : ""}</td>
          <td data-libelle="Compte">${compteLisible(a.compte_id)}${a.organisme ? `<br>${echapper(a.organisme)}` : ""}</td>
          <td data-libelle="Enregistré"><time datetime="${new Date(a.cree_le).toISOString()}">${echapper(formaterDate(a.cree_le))}</time></td>
          <td data-libelle="Dernière ouverture">${a.derniere_utilisation ? echapper(formaterDate(a.derniere_utilisation)) : "Jamais"}</td>
          <td data-libelle="NIP">${!a.revoque_le && a.nip_actif ? "Actif" : "Inactif"}</td>
          <td data-libelle="État">${etat(a)}${a.revoque_le ? `<br><span class="meta">par ${echapper(noms.get(a.revoque_par) || a.revoque_par || "?")}, ${echapper(formaterDate(a.revoque_le))}</span>` : ""}</td>
          <td>${etat(a) === "Actif" ? `<a class="lien-bouton secondaire" href="/admin?onglet=appareils&amp;revoquer=${encodeURIComponent(a.id)}">Révoquer</a>` : ""}</td>
        </tr>`).join("")}</tbody></table></div>`
    : `<p class="vide">Aucun appareil enregistré. Un appareil apparaît ici quand une personne active le NIP dans l’application installée.</p>`;
  const formulaire = `<form class="filtre filtre-audit" method="get" action="/admin" ${SANS_GESTIONNAIRE}>
      <input type="hidden" name="onglet" value="appareils">
      <label class="champ">Événement
        <select name="evenement" ${SANS_GESTIONNAIRE}>${option("", "Tous", f.evenement)}${Object.entries(EVENEMENTS_APPAREIL).map(([v, l]) => option(v, l, f.evenement)).join("")}</select>
      </label>
      <label class="champ">Compte
        <input type="text" name="compte" value="${echapper(f.compte)}" maxlength="80" autocomplete="off" spellcheck="false" ${SANS_GESTIONNAIRE}>
      </label>
      <label class="champ">Du <input type="date" name="du" value="${echapper(f.duTexte)}" ${SANS_GESTIONNAIRE}></label>
      <label class="champ">Au <input type="date" name="au" value="${echapper(f.auTexte)}" ${SANS_GESTIONNAIRE}></label>
      <div class="filtre-actions">
        <button class="secondaire" type="submit">Filtrer</button>
        ${filtre ? `<a class="lien-discret" href="/admin?onglet=appareils">Effacer les filtres</a>` : ""}
      </div>
    </form>`;
  const rangeesJournal = journal.map((e) => `<tr>
      <td data-libelle="Date"><time datetime="${new Date(e.cree_le).toISOString()}">${echapper(formaterDate(e.cree_le))}</time></td>
      <td data-libelle="Événement">${echapper(EVENEMENTS_APPAREIL[e.evenement] || e.evenement)}</td>
      <td data-libelle="Compte">${compteLisible(e.compte_id)}</td>
      <td data-libelle="Acteur">${echapper(noms.get(e.acteur) || e.acteur)}</td>
      <td data-libelle="Détail">${echapper(e.detail)}</td>
    </tr>`).join("");
  const pagination = page > 1 || journal.length >= JOURNAL_APPAREILS_PAR_PAGE
    ? `<nav class="pagination" aria-label="Pages du journal des appareils">
        ${page > 1 ? `<a href="${echapper(lien(page - 1))}" rel="prev">Précédent</a>` : `<span aria-disabled="true">Précédent</span>`}
        <span>Page ${page}</span>
        ${journal.length >= JOURNAL_APPAREILS_PAR_PAGE ? `<a href="${echapper(lien(page + 1))}" rel="next">Suivant</a>` : `<span aria-disabled="true">Suivant</span>`}
      </nav>`
    : "";
  const mois = Math.round(CONSERVATION_JOURNAL_APPAREILS_MS / (30 * 24 * 60 * 60 * 1000));
  return `${avis === "appareil_revoque" ? `<p class="succes" role="status">Appareil révoqué. L’événement est au journal.</p>` : ""}
    ${confirmation}
    <h2>Appareils enregistrés</h2>
    ${registre}
    <h2>Journal des appareils</h2>
    <p class="mention">En ajout seulement : aucune entrée ne se modifie ni ne s’efface avant ${mois} mois (la conservation). Aucun renseignement d’usager n’y entre.</p>
    ${formulaire}
    <div class="barre-tableau">
      <p class="mention" role="status">${journal.length ? `${journal.length}${journal.length >= JOURNAL_APPAREILS_PAR_PAGE ? " premiers" : ""} événement${journal.length > 1 ? "s" : ""}` : "Aucun événement"}${filtre ? " pour ces filtres" : ""}</p>
      <a class="lien-bouton secondaire" href="${echapper(`/admin?${csv}`)}" download>Exporter en CSV</a>
    </div>
    ${journal.length ? `<div class="tableau-defilant"><table class="tableau">
      <caption class="sr-only">Journal des appareils, des plus récents aux plus anciens</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">Événement</th><th scope="col">Compte</th><th scope="col">Acteur</th><th scope="col">Détail</th></tr></thead>
      <tbody>${rangeesJournal}</tbody></table></div>${pagination}` : `<p class="vide">${filtre ? `Aucun événement ne correspond. <a href="/admin?onglet=appareils">Effacer les filtres</a>` : "Aucun événement pour le moment."}</p>`}`;
}

function caseReglage(nom, libelle, coche) {
  return `<label class="reglage"><md-switch name="${nom}" value="1" touch-target="wrapper"${coche ? " selected" : ""}></md-switch><span>${libelle}</span></label>`;
}

function ancreOrganisme(nom) {
  const slug = String(nom || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug || "organisme";
}

function champCycle(nom, libelle, unite, valeur, ancre) {
  const [min, max] = BORNES_CYCLE[nom];
  return `<label class="champ champ-suffixe" for="cycle-${nom}-${ancre}">
    <span class="champ-libelle">${libelle}</span>
    <span class="champ-saisie">
      <input id="cycle-${nom}-${ancre}" name="${nom}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${echapper(valeur)}" ${SANS_GESTIONNAIRE}>
      <span class="suffixe">${unite}</span>
    </span>
  </label>`;
}

function blocCycle({ cycle = [], organismeCourant = "", mode = "memoire" }) {
  const liste = cycle.length ? cycle : [{ organisme: ORGANISME_DEMO, ...REGLAGES_CYCLE_DEFAUT }];
  const choisi = liste.find((item) => item.organisme === organismeCourant) || liste[0];
  const r = { ...REGLAGES_CYCLE_DEFAUT, ...choisi };
  const ancre = ancreOrganisme(choisi.organisme);
  const plusieurs = liste.length > 1;
  const selecteur = plusieurs
    ? `<form method="get" action="/admin" class="choix-organisme" ${SANS_GESTIONNAIRE}>
        <input type="hidden" name="onglet" value="reglages">
        <label class="champ" for="cycle-organisme">Organisme
          <select id="cycle-organisme" name="organisme" data-cycle-organisme ${SANS_GESTIONNAIRE}>
            ${liste.map((item) => `<option value="${echapper(item.organisme)}"${item.organisme === choisi.organisme ? " selected" : ""}>${echapper(item.organisme)}</option>`).join("")}
          </select>
        </label>
      </form>`
    : "";
  const decompte = mode === "d1" && Number.isFinite(choisi.facturables) && Number.isFinite(choisi.total)
    ? `<p class="compte-facturation">Comptes facturés : <strong>${echapper(choisi.facturables)}</strong> sur ${echapper(choisi.total)}</p>`
    : "";
  const titre = plusieurs ? "Inactivité des comptes" : `Inactivité des comptes · ${echapper(choisi.organisme)}`;
  return `<fieldset class="reglages-cycle" id="reglages-cycle-${ancre}">
    <legend>${titre}</legend>
    ${selecteur}
    <input type="hidden" name="organisme" value="${echapper(choisi.organisme)}">
    <div class="grille-cycle">
      ${champCycle("desactivationJours", "Désactivation après", "jours", r.desactivationJours, ancre)}
      ${champCycle("rappelJours", "Rappel à l’équipe", "jours", r.rappelJours, ancre)}
      ${champCycle("archivageMois", "Archivage après", "mois", r.archivageMois, ancre)}
    </div>
    ${decompte}
  </fieldset>`;
}

function panneauReglages({ reglages, jeton, cycle = [], organismeCourant = "", mode = "memoire" }) {
  const source = { ...REGLAGES_DEFAUT, ...reglages };
  return `<form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="onglet" value="reglages"><input type="hidden" name="action" value="enregistrer_reglages">`)}
      ${blocCycle({ cycle, organismeCourant, mode })}
      <fieldset>
        <legend>Bandeau d’accueil</legend>
        ${caseReglage("bandeau_actif", "Afficher un bandeau dans la démo", source.bandeau_actif === "1")}
        <label class="champ">Texte du bandeau
          <textarea name="bandeau_texte" maxlength="180" ${SANS_GESTIONNAIRE}>${echapper(source.bandeau_texte)}</textarea>
        </label>
      </fieldset>
      <fieldset>
        <legend>Demandes de compte</legend>
        ${caseReglage("inscriptions_ouvertes", "Accepter les nouvelles demandes", source.inscriptions_ouvertes === "1")}
      </fieldset>
      <fieldset>
        <legend>Modules de démonstration</legend>
        <div class="grille-reglages">
          ${MODULES_DESACTIVABLES.map((module) => caseReglage(cleReglage(module.id), module.libelle, source[cleReglage(module.id)] === "1")).join("")}
        </div>
      </fieldset>
      <button type="submit">Enregistrer</button>
    </form>
    <form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
      ${champsCaches(jeton, `<input type="hidden" name="onglet" value="reglages">`)}
      <button class="secondaire" type="submit" name="action" value="reinitialiser_reglages">Rétablir les valeurs par défaut</button>
    </form>`;
}

export function htmlEspaceAdmin({
  session = null,
  erreur = "",
  onglet = "comptes",
  comptes = [],
  liens = [],
  journal = [],
  signalements = [],
  billets = [],
  reglages = REGLAGES_DEFAUT,
  filtre = {},
  lienCree = null,
  succes = "",
  codeComptoir = "",
  audit = null,
  appareils = null,
  tableau = null,
  tableauLiens = null,
  tableauSignalements = null,
  fiche = null,
  avis = null,
  erreursChamps = null,
  saisie = null,
  mode = "memoire",
  comptesIndisponibles = false,
  liensCourriel = new Map(),
  categorie = "",
  maintenant = Date.now(),
  vues = false,
  cycle = [],
  organismeCourant = "",
} = {}) {
  if (!session) {
    const texte = messageErreur(erreur);
    const alerte = texte ? `<p class="erreur" role="alert">${texte}</p>` : "";
    const corps = `<main class="porte-carte">
      <p class="marque">Unira</p>
      <p class="mention">Espace d’administration</p>
      <h1>Ouverture</h1>
      <form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
        <label class="champ">Mot de passe d’approbation
          <input name="mot_de_passe" type="password" required ${SANS_GESTIONNAIRE}>
        </label>
        ${alerte}
        <button type="submit">Ouvrir</button>
      </form>
      <p class="entete-actions" style="margin-top:0.75rem">${themeBouton()}</p>
    </main>`;
    return coquille({ titre: "Espace d’administration — Unira", corps, porte: true });
  }

  const courant = ONGLET[onglet] ? onglet : "comptes";
  const comptesActifs = comptes.filter((compte) => compte.statut === "approuve").length;
  const liensActifs = liens.filter((lien) => !lien.revoque_le && lien.expire_le > maintenant).length;
  const texte = messageErreur(erreur);
  const reussite = {
    courriel: "Accès réinitialisé. Le lien pour choisir un nouveau mot de passe est parti par courriel.",
    fiche: "Accès réinitialisé. Le courriel n’a pas pu partir : le lien est dans la fiche du compte, à transmettre à la personne.",
    supprime: "Compte supprimé définitivement. Le journal garde seulement le rôle et la date de la demande.",
  }[succes] || "";
  const blocCode = succes === "comptoir" && codeComptoir
    ? `<div class="succes code-remis-bloc" role="status"><p>Accès réinitialisé. Remettez ce code à la personne, en main propre ou au téléphone après vérification de son identité :</p>
      <p class="code-remis"><strong>${echapper(codeComptoir)}</strong></p>
      <p>Valable 24 h, une seule fois. Elle l’entre à <strong>Connexion → Mot de passe oublié</strong>, avec son identifiant. Ce code ne sera plus affiché.</p></div>`
    : "";
  const alerte = texte ? `<p class="erreur" role="alert">${texte}</p>` : blocCode || (reussite ? `<p class="succes" role="status">${reussite}</p>` : "");
  let panneau = "";
  if (courant === "liens") panneau = panneauLiens({ tableau: tableauLiens, jeton: session.csrf, lienCree, maintenant, avis });
  else if (courant === "journal") panneau = panneauJournal({ journal, categorie, billets });
  else if (courant === "audit") panneau = panneauAudit(audit);
  else if (courant === "appareils") panneau = panneauAppareils(appareils, session.csrf);
  else if (courant === "signalements") panneau = panneauSignalements({ tableau: tableauSignalements, jeton: session.csrf, avis });
  else if (courant === "reglages") panneau = panneauReglages({ reglages, jeton: session.csrf, cycle, organismeCourant, mode });
  else panneau = panneauComptes({ comptes, tableau, fiche, jeton: session.csrf, comptesIndisponibles, liensCourriel, avis, erreursChamps, saisie });
  const corps = `<div class="cadre avec-menu">
    <header class="entete">
      <div>
        <p class="marque">Unira</p>
        <h1>Espace d’administration</h1>
      </div>
      <div class="entete-actions">
        ${vues ? selecteurVues() : ""}
        <button type="button" class="secondaire bouton-palette" data-palette hidden aria-keyshortcuts="Control+K Meta+K">Rechercher <kbd>Ctrl K</kbd></button>
        ${themeBouton()}
        <form method="post" action="/admin" ${SANS_GESTIONNAIRE}>
          ${champsCaches(session.csrf)}
          <button class="secondaire" type="submit" name="action" value="deconnexion">Se déconnecter</button>
        </form>
      </div>
    </header>
    ${etatSynthese({ mode, comptesActifs, liensActifs, comptesIndisponibles })}
    <div class="disposition">
      <aside class="menu-lateral">
        <button type="button" class="secondaire replier" data-replier aria-controls="menu-admin" aria-expanded="true" hidden>Réduire le menu</button>
        ${onglets(courant)}
      </aside>
      <main class="contenu">
        ${filAriane(courant, courant === "comptes" && fiche?.compte ? fiche.compte.nom : "")}
        <section class="carte" aria-label="${echapper(ONGLET[courant])}">
          ${alerte}
          ${panneau}
        </section>
      </main>
    </div>
  </div>
  ${palette()}`;
  return coquille({
    titre: "Espace d’administration — Unira",
    corps,
    // Validation en direct de la fiche : mêmes règles que le serveur (js/regles-compte-admin.js).
    scripts: `<script type="module" src="/vendor/material-web/material-web.js"></script>${courant === "comptes" ? `<script type="module" src="/js/admin-compte.js"></script>` : ""}`,
  });
}
