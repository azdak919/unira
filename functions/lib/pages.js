/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Pages de connexion, de demande de compte et d’approbation. */

const CHAINES_ALTCHA = {
  label: "Je ne suis pas un robot",
  verifying: "Vérification…",
  verified: "Vérifié",
  error: "Échec de la vérification. Réessayez.",
  expired: "La vérification a expiré. Réessayez.",
  loading: "Chargement…",
  verify: "Vérifier",
  verificationRequired: "Vérification requise.",
  waitAlert: "Vérification en cours. Veuillez patienter.",
  reload: "Recharger",
  enterCode: "Entrez le code",
  enterCodeAria: "Entrez le code que vous entendez. Appuyez sur la barre d’espace pour écouter l’audio.",
  getAudioChallenge: "Obtenir un défi audio",
  ariaLinkLabel: "ALTCHA",
  footer: "",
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

function libelleRole(role) {
  return role === "intervenant" ? "Intervenant" : "Membre";
}

const STYLE = `
    :root {
      color-scheme: light;
      --prune: #6c2163;
      --prune-fonce: #581a52;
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
        --ombre: 0 1px 2px rgb(0 0 0 / 40%), 0 12px 32px rgb(0 0 0 / 35%);
        --altcha-color-base: #241c22;
        --altcha-color-text: #faf7f8;
        --altcha-color-border: rgb(255 255 255 / 22%);
        --altcha-color-border-focus: #e7b4d8;
        --altcha-color-active: #a85b9c;
        --altcha-color-error-text: #fecdd3;
      }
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
      font-family: Inter;
      font-style: normal;
      font-weight: 700;
      font-display: swap;
      src: url("/fonts/inter-latin-700-normal.woff2") format("woff2");
    }
    @font-face {
      font-family: Fraunces;
      font-style: normal;
      font-weight: 600;
      font-display: swap;
      src: url("/fonts/fraunces-latin-600-normal.woff2") format("woff2");
    }
    * { box-sizing: border-box; }
    html { overflow-x: clip; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.25rem;
      padding: 1.5rem 1.25rem 2rem;
      background: var(--background);
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: 1rem;
      line-height: 1.45;
      position: relative;
    }
    body::before,
    body::after {
      content: "";
      position: fixed;
      border-radius: 50%;
      pointer-events: none;
      z-index: 0;
    }
    body::before {
      width: min(34rem, 120vw);
      height: min(34rem, 120vw);
      top: -12rem;
      right: -12rem;
      background: radial-gradient(circle, transparent 42%, rgb(108 33 99 / 9%) 42.5% 43.4%, transparent 43.8% 62%, rgb(108 33 99 / 7%) 62.5% 63.4%, transparent 63.8% 80%, rgb(108 33 99 / 5%) 80.5% 81.4%, transparent 81.8%);
    }
    body::after {
      width: min(22rem, 90vw);
      height: min(22rem, 90vw);
      bottom: -8rem;
      left: -8rem;
      background: radial-gradient(circle, transparent 46%, rgb(108 33 99 / 8%) 46.6% 47.8%, transparent 48.2% 68%, rgb(108 33 99 / 5%) 68.6% 69.8%, transparent 70.2%);
    }
    @media (prefers-color-scheme: dark) {
      body::before {
        background: radial-gradient(circle, transparent 42%, rgb(231 180 216 / 16%) 42.5% 43.4%, transparent 43.8% 62%, rgb(231 180 216 / 12%) 62.5% 63.4%, transparent 63.8% 80%, rgb(231 180 216 / 8%) 80.5% 81.4%, transparent 81.8%);
      }
      body::after {
        background: radial-gradient(circle, transparent 46%, rgb(231 180 216 / 14%) 46.6% 47.8%, transparent 48.2% 68%, rgb(231 180 216 / 9%) 68.6% 69.8%, transparent 70.2%);
      }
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
    .carte { padding: 1.5rem 1.35rem 1.25rem; }
    .marque {
      margin: 0;
      color: var(--prune);
      font-family: var(--font-serif);
      font-size: 1.85rem;
      font-weight: 600;
      letter-spacing: -0.03em;
    }
    .mention, .aide, .bandeau, small { color: var(--muted-foreground); }
    .mention { margin: 0.2rem 0 1rem; font-size: 0.92rem; }
    h1 { margin: 0 0 1rem; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; }
    h2 { margin: 1.15rem 0 0.35rem; font-size: 1.05rem; }
    fieldset { margin: 0 0 0.55rem; padding: 0; border: 0; min-width: 0; }
    legend { margin-bottom: 0.45rem; font-weight: 700; }
    .choix {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.7rem;
      align-items: center;
      margin: 0 0 0.5rem;
      padding: 0.75rem 0.8rem;
      border: 1px solid var(--border);
      border-radius: var(--rayon-controle);
      background: var(--card);
      cursor: pointer;
    }
    .choix:has(input:checked) { border-color: var(--prune); background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    .choix input { width: 1.15rem; height: 1.15rem; accent-color: var(--prune); }
    .choix strong, .choix small { display: block; }
    .autres, .repli {
      margin: 0 0 0.9rem;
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
      padding: 0.45rem 0.7rem;
      cursor: pointer;
      list-style: none;
      color: var(--foreground);
      font-size: 0.95rem;
      font-weight: 700;
    }
    .repli summary { padding-inline: 0; }
    .autres summary::-webkit-details-marker, .repli summary::-webkit-details-marker,
    .normes summary::-webkit-details-marker { display: none; }
    .autres summary::marker, .repli summary::marker, .normes summary::marker { content: ""; }
    .autres .chevron, .repli .chevron { width: 0.95rem; height: 0.95rem; flex: none; }
    .autres[open] .chevron, .repli[open] .chevron, .normes[open] .chevron { transform: rotate(180deg); }
    .autres-corps { padding: 0 0.75rem 0.7rem; }
    .autres-note { margin: 0 0 0.35rem; color: var(--muted-foreground); font-size: 0.82rem; font-weight: 450; }
    .autres ul { list-style: none; margin: 0; padding: 0; }
    .autres li { margin: 0.5rem 0 0; font-size: 0.88rem; font-weight: 450; overflow-wrap: anywhere; }
    .autres li strong { display: block; font-size: 0.92rem; }
    label.champ { display: grid; gap: 0.3rem; margin: 0 0 0.8rem; font-weight: 700; min-width: 0; }
    .aide { font-size: 0.82rem; font-weight: 450; }
    input[type="text"], input[type="password"], textarea {
      width: 100%;
      max-width: 100%;
      min-height: 2.75rem;
      padding: 0.45rem 0.7rem;
      border: 1px solid var(--input);
      border-radius: var(--rayon-champ);
      background: var(--card);
      color: inherit;
      font: inherit;
      font-weight: 450;
    }
    textarea { min-height: 5.5rem; resize: vertical; padding-top: 0.55rem; }
    button, .lien-bouton {
      width: 100%;
      min-height: 2.75rem;
      margin-top: 0.2rem;
      border: 0;
      border-radius: 999px;
      background: var(--prune);
      color: #fff;
      font: inherit;
      font-weight: 700;
      line-height: 1.25;
      padding: 0.55rem 0.9rem;
      cursor: pointer;
      text-align: center;
      text-decoration: none;
    }
    button:hover, .lien-bouton:hover { background: var(--prune-fonce); }
    button.secondaire, button.danger {
      background: transparent;
      color: var(--prune);
      border: 1px solid var(--prune);
    }
    button.danger { color: var(--destructive); border-color: var(--destructive); }
    button.secondaire:hover { background: color-mix(in srgb, var(--prune) 8%, var(--card)); }
    button.danger:hover { background: var(--erreur-fond); }
    .onglets {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.4rem;
      margin: 0 0 1rem;
    }
    .onglets button {
      margin: 0;
      background: transparent;
      color: var(--foreground);
      border: 1px solid var(--border);
      white-space: normal;
      font-size: 0.92rem;
    }
    .onglets button[aria-selected="true"] {
      background: var(--prune);
      color: #fff;
      border-color: var(--prune);
    }
    .erreur, .succes, [data-retour]:not(:empty) {
      margin: 0 0 0.85rem;
      padding: 0.65rem 0.75rem;
      border-radius: var(--rayon-champ);
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .erreur, [data-retour]:not(:empty) { background: var(--erreur-fond); color: var(--erreur-texte); }
    .succes { background: var(--succes-fond); color: var(--succes-texte); }
    [data-retour]:empty { display: none; }
    .bandeau {
      margin: 1rem 0 0;
      padding: 0.5rem 0.7rem;
      border-radius: var(--rayon-champ);
      background: var(--muted);
      font-size: 0.82rem;
      font-weight: 450;
    }
    .note { margin: 0.8rem 0 0; font-size: 0.86rem; }
    altcha-widget { display: block; width: 100%; margin: 0 0 0.9rem; }
    .altcha { max-width: 100%; width: 100%; border-radius: 0.75rem; }
    .normes summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.8rem 1rem;
      cursor: pointer;
      list-style: none;
    }
    .normes summary strong { display: block; font-size: 0.98rem; }
    .normes summary small { display: block; font-size: 0.84rem; font-weight: 450; }
    .chevron { width: 1.1rem; height: 1.1rem; flex: none; color: var(--prune); }
    .normes-corps { padding: 0 1rem 0.95rem; border-top: 1px solid var(--border); }
    .normes-note { margin: 0.75rem 0 0; color: var(--muted-foreground); font-size: 0.86rem; }
    .normes ul { list-style: none; margin: 0.35rem 0 0; padding: 0; }
    .normes li { margin: 0; padding: 0.75rem 0; border-top: 1px solid var(--border); }
    .normes li:first-child { border-top: 0; }
    .normes .ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0; }
    .normes a { color: var(--prune); font-weight: 700; }
    .pastille {
      display: inline-block;
      padding: 0.08rem 0.45rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
    }
    .pastille.en-place { background: color-mix(in srgb, var(--prune) 14%, var(--card)); color: var(--prune); }
    .pastille.vise { background: var(--muted); color: var(--foreground); }
    .pastille.horizon { background: transparent; color: var(--muted-foreground); border: 1px solid var(--input); }
    .normes li p + p { margin: 0.28rem 0 0; font-size: 0.92rem; }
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
      padding: 0.95rem 0;
      border-top: 1px solid var(--border);
    }
    .fiche-texte { min-width: 0; flex: 1 1 16rem; }
    .fiche-texte strong { display: block; }
    .identifiant, .meta { display: block; overflow-wrap: anywhere; }
    .identifiant { color: var(--foreground); font-weight: 450; }
    .meta { color: var(--muted-foreground); font-size: 0.88rem; margin-top: 0.15rem; }
    time.meta { white-space: nowrap; }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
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
      padding: 0.55rem 1rem;
      border: 1px solid var(--destructive);
      border-radius: 999px;
      background: transparent;
      color: var(--destructive);
      font-weight: 700;
      list-style: none;
      cursor: pointer;
    }
    .confirmer summary::-webkit-details-marker { display: none; }
    .confirmer summary::marker { content: ""; }
    .confirmer[open] { flex-basis: 100%; }
    .confirmer[open] summary { margin-bottom: 0.35rem; }
    .confirmer p { margin: 0.35rem 0; color: var(--muted-foreground); font-size: 0.88rem; font-weight: 450; }
    .vide { margin: 0.4rem 0 0.8rem; color: var(--muted-foreground); }
    .compte-pastille {
      display: inline-block;
      margin-left: 0.35rem;
      padding: 0.05rem 0.45rem;
      border-radius: 999px;
      background: var(--muted);
      font-size: 0.78rem;
    }
    :focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
    @media (max-width: 40rem) {
      body { justify-content: flex-start; padding: 0.75rem 0.75rem 1.5rem; }
      .carte { padding: 1.15rem 1rem 1rem; }
      .onglets { grid-template-columns: 1fr; }
      .entete button, .actions button, .confirmer button, .confirmer summary { width: 100%; max-width: none; }
      .confirmer { flex-basis: 100%; }
    }
`;

function coquille({ titre, corps, feuilles = "", scripts = "" }) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#fffcfd" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1a1418" media="(prefers-color-scheme: dark)">
  <title>${echapper(titre)}</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  ${feuilles}
  <style>${STYLE}</style>
</head>
<body>
  ${corps}
  ${scripts}
</body>
</html>`;
}

function bandeau(stockageTemporaire) {
  if (!stockageTemporaire) return "";
  return `<p class="bandeau">Stockage temporaire : les demandes restent dans la mémoire de cette instance.</p>`;
}

function texteAlerte(erreur, vue) {
  if (erreur === "identifiants") return "Identifiant ou mot de passe incorrect.";
  if (erreur === "attente") return "Votre demande de compte est en attente d’approbation. Vous pourrez vous connecter ici dès qu’elle aura été approuvée.";
  if (erreur === "retire") return "Cet accès n’est plus disponible.";
  if (erreur === "limite" && vue === "demande") return "Trop de demandes ont été envoyées. Réessayez plus tard.";
  if (erreur === "limite") return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (erreur === "captcha") return "La vérification antirobot a échoué. Réessayez.";
  if (erreur === "champs") return "Vérifiez le nom, l’identifiant, le type d’accès et le mot de passe (10 caractères au minimum).";
  if (erreur === "origine") return "La demande n’a pas pu être envoyée depuis cette page. Rechargez-la, puis réessayez.";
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
          <p class="ligne"><a href="https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25" target="_blank" rel="noopener noreferrer">Loi 25 du Québec</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Loi québécoise sur la protection des renseignements personnels. Pour Unira, elle vise un consentement qu’on donne et qu’on retire point par point, le moins de données possible, un journal des accès et un hébergement au Canada.</p>
        </li>
        <li>
          <p class="ligne"><a href="https://owasp.org/www-project-application-security-verification-standard/" target="_blank" rel="noopener noreferrer">OWASP ASVS</a> <span class="pastille vise">Cadre visé</span></p>
          <p>Standard international pour vérifier la sécurité d’une application Web. Pour Unira, il oriente le chiffrement des données en transit (TLS) et au repos, le moindre privilège, et une récupération d’accès à double clé : deux personnes de l’équipe devraient la co-valider, afin qu’aucune personne, seule, ne puisse récupérer ni déverrouiller un dossier. Déjà, Unira ne gère pas d’argent et ne tient pas de dossier clinique.</p>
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
          <p class="ligne">Audit indépendant (<a href="https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2" target="_blank" rel="noopener noreferrer">SOC 2 Type II</a> / <a href="https://www.iso.org/standard/27001" target="_blank" rel="noopener noreferrer">ISO/IEC 27001</a>) <span class="pastille horizon">Horizon</span></p>
          <p>À mesure du déploiement national, Unira vise un audit indépendant de ses contrôles de sécurité et de gouvernance. C’est un objectif futur : aucune certification n’est revendiquée aujourd’hui.</p>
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
  vue = "connexion",
  valeurs = {},
  origine = "",
  stockageTemporaire = false,
} = {}) {
  const vueDemande = vue === "demande";
  const membre = espace !== "intervenant";
  const role = valeurs.role === "intervenant" ? "intervenant" : valeurs.role === "membre" ? "membre" : "";
  const texte = lienInvalide
    ? "Ce lien d’accès temporaire a expiré ou n’est plus valide. Demandez-en un nouveau, ou connectez-vous avec l’identifiant de la démonstration."
    : texteAlerte(erreur, vueDemande ? "demande" : "connexion");
  const alerte = texte ? `<p class="erreur" role="alert">${texte}</p>` : "";
  const succes = !texte && demandeEnregistree
    ? `<p class="succes" role="status">Demande enregistrée. Vous pourrez vous connecter ici dès qu’elle aura été approuvée.</p>`
    : "";
  const chaines = echapper(JSON.stringify(CHAINES_ALTCHA));
  const worker = echapper(`${origine}/vendor/altcha/worker.js`);
  const corps = `<main class="carte">
    <p class="marque">Unira</p>
    <p class="mention">Démonstration protégée — données fictives</p>
    <h1 id="titre-connexion">${vueDemande ? "Demander un compte" : "Connexion"}</h1>
    ${alerte}${succes}
    <div class="onglets" role="tablist" aria-label="Connexion ou demande de compte">
      <button type="button" id="onglet-connexion" role="tab" aria-selected="${vueDemande ? "false" : "true"}" aria-controls="panneau-connexion">Se connecter</button>
      <button type="button" id="onglet-demande" role="tab" aria-selected="${vueDemande ? "true" : "false"}" aria-controls="panneau-demande">Demander un compte</button>
    </div>
    <div id="panneau-connexion" role="tabpanel" aria-labelledby="onglet-connexion"${vueDemande ? " hidden" : ""}>
      <form id="formulaire-connexion" method="post" action="/connexion">
        <fieldset>
          <legend>Type d’accès</legend>
          <label class="choix">
            <input type="radio" name="espace" value="membre"${membre ? " checked" : ""}>
            <span><strong>Accès usager</strong></span>
          </label>
          <label class="choix">
            <input type="radio" name="espace" value="intervenant"${membre ? "" : " checked"}>
            <span><strong>Accès intervenant</strong></span>
          </label>
        </fieldset>
        <details class="autres">
          <summary>
            <span>Autres types de connexion</span>
            <svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </summary>
          <div class="autres-corps">
            <p class="autres-note">Prévus hors de cette démonstration. On ne peut pas les choisir ici.</p>
            <ul>
              <li><strong>Tiers autorisé</strong> Proche aidant, comptable, avocat ou mandataire invité par l’usager, limité aux seuls documents partagés avec lui.</li>
              <li><strong>Direction d’organisme</strong> Gestion des comptes intervenants, consultation des journaux d’accès et co-validation de la récupération à double clé.</li>
              <li><strong>Administration technique Unira</strong> Portail séparé pour la disponibilité des services et le soutien aux organismes, sans aucun accès au contenu des dossiers.</li>
            </ul>
          </div>
        </details>
        <label class="champ">Courriel
          <input id="identifiant-connexion" name="identifiant" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
        </label>
        <label class="champ">Mot de passe
          <input id="mot-connexion" name="mot_de_passe" type="password" autocomplete="current-password" required>
        </label>
        <p data-retour role="status"></p>
        <button type="submit">Se connecter</button>
      </form>
      <noscript><p class="note">La demande de compte a besoin de JavaScript. Le compte de démonstration se connecte sans.</p></noscript>
    </div>
    <div id="panneau-demande" role="tabpanel" aria-labelledby="onglet-demande"${vueDemande ? "" : " hidden"}>
      <form id="formulaire-demande" method="post" action="/connexion/demande">
        <label class="champ">Nom d’affichage
          <input id="nom-demande" name="nom" type="text" autocomplete="name" maxlength="80" value="${echapper(valeurs.nom ?? "")}" required>
        </label>
        <label class="champ">Identifiant ou courriel
          <input id="identifiant-demande" name="identifiant" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="120" value="${echapper(valeurs.identifiant ?? "")}" required>
        </label>
        <fieldset>
          <legend>Type d’accès demandé</legend>
          <label class="choix">
            <input type="radio" name="role" value="membre"${role === "membre" ? " checked" : ""} required>
            <span><strong>Membre</strong></span>
          </label>
          <label class="choix">
            <input type="radio" name="role" value="intervenant"${role === "intervenant" ? " checked" : ""} required>
            <span><strong>Intervenant</strong></span>
          </label>
        </fieldset>
        <label class="champ">Mot de passe choisi
          <input id="mot-demande" type="password" autocomplete="new-password" minlength="10" required>
          <span class="aide">Au moins 10 caractères.</span>
        </label>
        <label class="champ">Confirmer le mot de passe
          <input id="confirmation-demande" type="password" autocomplete="new-password" minlength="10" required>
        </label>
        <label class="champ">Motif ou organisme <span class="aide">Facultatif</span>
          <textarea name="motif" maxlength="400">${echapper(valeurs.motif ?? "")}</textarea>
        </label>
        <altcha-widget challengeurl="/captcha" workerurl="${worker}" workers="1" hidefooter hidelogo name="altcha" strings="${chaines}"></altcha-widget>
        <p data-retour role="status"></p>
        <button type="submit">Envoyer la demande</button>
      </form>
    </div>
    ${bandeau(stockageTemporaire)}
  </main>
  ${normes()}`;
  return coquille({
    titre: "Connexion — Unira",
    corps,
    feuilles: `<link rel="stylesheet" href="/vendor/altcha/altcha.css">`,
    scripts: `<script type="module" src="/vendor/altcha/altcha.js"></script>
  <script type="module" src="/js/connexion-compte.js"></script>`,
  });
}

function fiche(compte, jeton, actions) {
  const motif = compte.motif ? ` · ${echapper(compte.motif)}` : "";
  return `<article class="fiche">
    <div class="fiche-texte">
      <strong>${echapper(compte.nom)}</strong>
      <span class="identifiant">${echapper(compte.identifiant)}</span>
      <span class="meta">${libelleRole(compte.role)}${motif}</span>
      <time class="meta">${echapper(formaterDate(compte.cree_le))}</time>
    </div>
    <form class="actions" method="post" action="/approbation">
      <input type="hidden" name="jeton" value="${echapper(jeton)}">
      <input type="hidden" name="id" value="${echapper(compte.id)}">
      ${actions}
    </form>
  </article>`;
}

function listeOuVide(comptes, rendu) {
  if (!comptes.length) return `<p class="vide">Aucun compte dans cette liste.</p>`;
  return comptes.map(rendu).join("");
}

export function htmlApprobation({
  session = null,
  erreur = "",
  comptes = [],
  stockageTemporaire = false,
} = {}) {
  if (!session) {
    const alerte = erreur === "limite"
      ? `<p class="erreur" role="alert">Trop de tentatives. Réessayez dans quelques minutes.</p>`
      : erreur
        ? `<p class="erreur" role="alert">Mot de passe incorrect.</p>`
        : "";
    const corps = `<main class="carte">
      <p class="marque">Unira</p>
      <p class="mention">Réservé à la personne responsable des comptes</p>
      <h1>Approbation des comptes</h1>
      <form method="post" action="/approbation">
        <label class="champ">Mot de passe d’approbation
          <input name="mot_de_passe" type="password" autocomplete="current-password" required>
        </label>
        ${alerte}
        <button type="submit">Ouvrir</button>
      </form>
      ${bandeau(stockageTemporaire)}
    </main>`;
    return coquille({ titre: "Approbation des comptes — Unira", corps });
  }

  const attente = comptes.filter((compte) => compte.statut === "en_attente");
  const approuves = comptes.filter((compte) => compte.statut === "approuve");
  const archives = comptes.filter((compte) => compte.statut === "refuse" || compte.statut === "revoque");
  const jeton = session.csrf;
  const corps = `<main class="carte large">
    <div class="entete">
      <div>
        <p class="marque">Unira</p>
        <h1>Approbation des comptes</h1>
      </div>
      <form method="post" action="/approbation">
        <input type="hidden" name="jeton" value="${echapper(jeton)}">
        <button class="secondaire" type="submit" name="action" value="deconnexion">Se déconnecter</button>
      </form>
    </div>
    <p class="mention">Les mots de passe ne sont pas visibles. Seuls le nom, l’identifiant et le motif servent à décider.</p>
    ${bandeau(stockageTemporaire)}
    <h2>Demandes en attente</h2>
    ${listeOuVide(attente, (compte) => fiche(compte, jeton, `
      <button type="submit" name="action" value="approuver">Approuver</button>
      <button class="secondaire" type="submit" name="action" value="refuser">Refuser</button>
    `))}
    <h2>Comptes approuvés</h2>
    ${listeOuVide(approuves, (compte) => fiche(compte, jeton, `
      <details class="confirmer">
        <summary>Révoquer</summary>
        <p>Cette personne ne pourra plus ouvrir son espace.</p>
        <button class="danger" type="submit" name="action" value="revoquer">Confirmer la révocation</button>
      </details>
    `))}
    <details class="repli large">
      <summary>
        <span>Refusés ou révoqués <span class="compte-pastille">${archives.length}</span></span>
        <svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </summary>
      ${listeOuVide(archives, (compte) => fiche(compte, jeton, `
        <button type="submit" name="action" value="reapprouver">Approuver de nouveau</button>
      `))}
    </details>
  </main>`;
  return coquille({ titre: "Approbation des comptes — Unira", corps });
}

export function htmlMessage({ titre, message, lien, libelleLien }) {
  const aller = lien
    ? `<p><a class="lien-bouton" href="${echapper(lien)}">${echapper(libelleLien || "Continuer")}</a></p>`
    : "";
  const corps = `<main class="carte">
    <p class="marque">Unira</p>
    <h1>${echapper(titre)}</h1>
    <p>${echapper(message)}</p>
    ${aller}
  </main>`;
  return coquille({ titre: `${titre} — Unira`, corps });
}
