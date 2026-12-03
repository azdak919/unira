/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Porte d’entrée Cloudflare Pages : identifiant, mot de passe, cookie signé,
   et lien d’accès temporaire signé. Aucune base, aucun secret dans le dépôt. */

const NOM_COOKIE = "unira_session";
const DUREE_SECONDES = 12 * 60 * 60;
const CONTEXTE_HMAC = "unira-demo-session-v1";
const CONTEXTE_LIEN = "lien-acces-v1";
const DUREE_LIEN_DEFAUT_HEURES = 12;
const DUREE_LIEN_MAX_MS = 366 * 24 * 60 * 60 * 1000;

export async function onRequest(contexte) {
  const { request, env, next } = contexte;
  if (!identifiantsPresents(env)) return pageNonConfiguree();

  const url = new URL(request.url);
  const chemin = url.pathname.replace(/\/+$/, "") || "/";

  if (chemin === "/deconnexion" && (request.method === "POST" || request.method === "GET")) {
    return reponseDeconnexion();
  }

  if (chemin === "/connexion" && request.method === "GET") {
    return traiterArrivee(url, env);
  }

  if (chemin === "/connexion" && request.method === "POST") {
    return traiterConnexion(request, env);
  }

  if (estPageSortie(chemin)) return proteger(await next());

  const session = await lireSession(request, env);
  if (session) return proteger(await next());

  if (estNavigation(request, chemin)) return redirection("/connexion", null, 302);
  return pageConnexion({ statut: 401 });
}

function identifiantsPresents(env) {
  return Boolean(String(env?.DEMO_USER ?? "").trim() && String(env?.DEMO_PASS ?? "").trim());
}

function estPageSortie(chemin) {
  return chemin === "/sortie" || chemin === "/sortie/index.html";
}

function estNavigation(request, chemin) {
  const destination = request.headers.get("Sec-Fetch-Dest");
  const mode = request.headers.get("Sec-Fetch-Mode");
  if (destination === "document" || mode === "navigate") return true;
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (chemin === "/" || chemin === "/index.html") return true;
  return !/\.[a-z0-9]+$/i.test(chemin);
}

async function traiterArrivee(url, env) {
  if (url.searchParams.has("jeton")) {
    const maintenant = Date.now();
    const acces = await verifierJetonAcces(url.searchParams.get("jeton"), env, maintenant);
    const session = acces ? expirationSession(acces.expiration, maintenant) : null;
    if (!acces || session.maxAge < 1) return redirection("/connexion?lien=expire", null, 302);
    const cookie = await emettreCookie(env, acces.espace, session);
    const lieu = acces.espace === "intervenant" ? "/#/intervenant/tableau" : "/#/membre/accueil";
    return redirection(lieu, cookie, 302);
  }
  return pageConnexion({
    statut: 200,
    lienInvalide: url.searchParams.get("lien") === "expire",
  });
}

async function traiterConnexion(request, env) {
  let formulaire;
  try {
    formulaire = await request.formData();
  } catch {
    return pageConnexion({ statut: 401, erreur: true, espace: "membre" });
  }
  const identifiant = String(formulaire.get("identifiant") ?? "");
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "");
  const espaceBrut = String(formulaire.get("espace") ?? "");
  const espace = espaceBrut === "intervenant" ? "intervenant" : "membre";
  const choixValide = espaceBrut === "membre" || espaceBrut === "intervenant";
  const identifiantOk = await empreintesEgales(identifiant, env.DEMO_USER);
  const motDePasseOk = await empreintesEgales(motDePasse, env.DEMO_PASS);
  if (!identifiantOk || !motDePasseOk || !choixValide) {
    return pageConnexion({ statut: 401, erreur: true, espace });
  }
  const cookie = await emettreCookie(env, espace);
  return redirection(espace === "intervenant" ? "/#/intervenant/tableau" : "/#/membre/accueil", cookie);
}

async function empreintesEgales(saisi, attendu) {
  const gauche = await empreinte(saisi);
  const droite = await empreinte(attendu);
  return identique(gauche, droite);
}

async function empreinte(valeur) {
  const octets = new TextEncoder().encode(String(valeur));
  return new Uint8Array(await crypto.subtle.digest("SHA-256", octets));
}

function identique(gauche, droite) {
  const longueur = Math.max(gauche.length, droite.length);
  let difference = gauche.length === droite.length ? 0 : 1;
  for (let i = 0; i < longueur; i += 1) {
    difference |= (gauche[i] ?? 0) ^ (droite[i] ?? 0);
  }
  return difference === 0;
}

async function cleSession(env) {
  const fourni = String(env.SESSION_SECRET ?? "").trim();
  if (fourni) return new TextEncoder().encode(fourni);
  const cle = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(CONTEXTE_HMAC),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(String(env.DEMO_PASS)));
  return new Uint8Array(signature);
}

async function signer(cleBrute, texte) {
  const cle = await crypto.subtle.importKey(
    "raw",
    cleBrute,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(texte)));
}

async function emettreCookie(env, espace, session = null) {
  const exp = session?.exp ?? (Date.now() + DUREE_SECONDES * 1000);
  const maxAge = session?.maxAge ?? DUREE_SECONDES;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify({
    exp,
    espace,
  })));
  const signature = versBase64Url(await signer(await cleSession(env), charge));
  return enteteCookie(`${charge}.${signature}`, maxAge);
}

export function expirationSession(expirationLien, maintenant = Date.now()) {
  const plafond = maintenant + DUREE_SECONDES * 1000;
  const exp = Math.min(plafond, expirationLien);
  return { exp, maxAge: Math.floor((exp - maintenant) / 1000) };
}

export async function genererJetonAcces(env, {
  heures = DUREE_LIEN_DEFAUT_HEURES,
  espace = "membre",
  maintenant = Date.now(),
  nonce,
} = {}) {
  if (espace !== "membre" && espace !== "intervenant") throw new Error("Espace inconnu.");
  if (nonce != null && (typeof nonce !== "string" || nonce.length < 8 || nonce.length > 128)) {
    throw new Error("Identifiant invalide.");
  }
  if (!Number.isFinite(heures) || heures <= 0) throw new Error("Durée invalide.");
  const dureeMs = Math.round(heures * 60 * 60 * 1000);
  if (dureeMs < 1000 || dureeMs > DUREE_LIEN_MAX_MS) throw new Error("Durée invalide.");
  const identifiant = nonce ?? versBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const expiration = maintenant + dureeMs;
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify({
    exp: expiration,
    n: identifiant,
    espace,
  })));
  const signature = versBase64Url(await signer(await cleSession(env), `${CONTEXTE_LIEN}.${charge}`));
  return { jeton: `${charge}.${signature}`, expiration, espace };
}

export async function verifierJetonAcces(jeton, env, maintenant = Date.now()) {
  if (typeof jeton !== "string" || jeton.length < 16 || jeton.length > 2000) return null;
  const point = jeton.lastIndexOf(".");
  const forme = point > 0 && point < jeton.length - 1;
  const charge = forme ? jeton.slice(0, point) : jeton;
  let signatureRecue = new Uint8Array();
  if (forme) {
    try {
      signatureRecue = depuisBase64Url(jeton.slice(point + 1));
    } catch {
      signatureRecue = new Uint8Array();
    }
  }
  const attendue = await signer(await cleSession(env), `${CONTEXTE_LIEN}.${charge}`);
  const signatureOk = identique(signatureRecue, attendue);
  if (!forme || !signatureOk) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees.n !== "string" || donnees.n.length < 8 || donnees.n.length > 128) return null;
  if (donnees.espace != null && donnees.espace !== "membre" && donnees.espace !== "intervenant") return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= maintenant) return null;
  return {
    expiration: donnees.exp,
    espace: donnees.espace === "intervenant" ? "intervenant" : "membre",
    nonce: donnees.n,
  };
}

async function lireSession(request, env) {
  const valeur = lireCookie(request, NOM_COOKIE);
  if (!valeur || !valeur.includes(".")) return null;
  const point = valeur.lastIndexOf(".");
  const charge = valeur.slice(0, point);
  const signature = valeur.slice(point + 1);
  let signatureRecue;
  try {
    signatureRecue = depuisBase64Url(signature);
  } catch {
    return null;
  }
  const attendue = await signer(await cleSession(env), charge);
  if (!identique(signatureRecue, attendue)) return null;
  let donnees;
  try {
    donnees = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)));
  } catch {
    return null;
  }
  if (!donnees || (donnees.espace !== "membre" && donnees.espace !== "intervenant")) return null;
  if (!Number.isFinite(donnees.exp) || donnees.exp <= Date.now()) return null;
  return donnees;
}

function lireCookie(request, nom) {
  const brut = request.headers.get("Cookie") || "";
  for (const morceau of brut.split(";")) {
    const [cle, ...reste] = morceau.trim().split("=");
    if (cle === nom) return reste.join("=");
  }
  return "";
}

function enteteCookie(valeur, maxAge) {
  return `${NOM_COOKIE}=${valeur}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function versBase64Url(octets) {
  let binaire = "";
  for (const octet of octets) binaire += String.fromCharCode(octet);
  return btoa(binaire).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function depuisBase64Url(texte) {
  const remplissage = texte.length % 4 === 0 ? "" : "=".repeat(4 - (texte.length % 4));
  const binaire = atob(texte.replaceAll("-", "+").replaceAll("_", "/") + remplissage);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);
  return octets;
}

function entetes(supplémentaires = {}) {
  const headers = new Headers(supplémentaires);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  return headers;
}

function redirection(lieu, cookie, statut = 303) {
  const headers = entetes({ Location: lieu });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(null, { status: statut, headers });
}

function reponseDeconnexion() {
  const headers = entetes({ Location: "/connexion" });
  headers.set("Set-Cookie", enteteCookie("", 0));
  return new Response(null, { status: 303, headers });
}

function pageNonConfiguree() {
  const html = `<!doctype html><html lang="fr-CA"><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Accès de démonstration non configuré</title><body><p>Accès de démonstration non configuré.</p></body></html>`;
  return new Response(html, {
    status: 503,
    headers: entetes({ "Content-Type": "text/html; charset=utf-8" }),
  });
}

function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[caractere]));
}

function pageConnexion({ statut, erreur = false, espace = "membre", lienInvalide = false }) {
  const membre = espace !== "intervenant";
  const alerte = lienInvalide
    ? `<p class="erreur" role="alert">Ce lien d’accès temporaire a expiré ou n’est plus valide. Demandez-en un nouveau, ou connectez-vous avec l’identifiant de la démonstration.</p>`
    : erreur
      ? `<p class="erreur" role="alert">Identifiant ou mot de passe incorrect.</p>`
      : "";
  const html = `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#5b1d54">
  <title>Connexion — Unira</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.25rem;
      padding: 1.5rem 1.25rem 2rem;
      background: #f6f3f1;
      color: #1c1917;
      font-family: "Segoe UI", "Helvetica Neue", system-ui, sans-serif;
      line-height: 1.45;
    }
    .carte {
      width: min(28rem, 100%);
      background: #fff;
      border: 1px solid #e7e0db;
      border-radius: 1rem;
      padding: 1.5rem 1.35rem 1.25rem;
      box-shadow: 0 12px 40px rgb(28 25 23 / 6%);
    }
    .marque {
      margin: 0;
      color: #5b1d54;
      font-size: 1.7rem;
      font-weight: 700;
      letter-spacing: -0.03em;
    }
    .mention, small { color: #57534e; }
    .mention { margin: 0.2rem 0 1.1rem; font-size: 0.92rem; }
    h1 { margin: 0 0 1rem; font-size: 1.35rem; font-weight: 700; }
    fieldset { margin: 0 0 0.55rem; padding: 0; border: 0; }
    legend { margin-bottom: 0.45rem; font-weight: 700; }
    .choix {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.7rem;
      align-items: center;
      margin: 0 0 0.5rem;
      padding: 0.75rem 0.8rem;
      border: 1px solid #e7e0db;
      border-radius: 0.8rem;
      background: #fff;
      cursor: pointer;
    }
    .choix:has(input:checked) { border-color: #5b1d54; background: #f8f1f6; }
    .choix input { width: 1.15rem; height: 1.15rem; accent-color: #5b1d54; }
    .choix strong, .choix small { display: block; }
    .choix strong { font-size: 1rem; }
    .choix small { font-size: 0.88rem; }
    .autres {
      margin: 0 0 0.9rem;
      border: 1px solid #efeae6;
      border-radius: 0.7rem;
      background: #faf8f7;
    }
    .autres summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 2.4rem;
      padding: 0.4rem 0.7rem;
      cursor: pointer;
      list-style: none;
      color: #44403c;
      font-size: 0.9rem;
      font-weight: 700;
    }
    .autres summary::-webkit-details-marker { display: none; }
    .autres summary::marker { content: ""; }
    .autres .chevron { width: 0.95rem; height: 0.95rem; }
    .autres[open] .chevron { transform: rotate(180deg); }
    .autres-corps { padding: 0 0.75rem 0.7rem; }
    .autres-note { margin: 0 0 0.35rem; color: #57534e; font-size: 0.82rem; font-weight: 450; }
    .autres ul { list-style: none; margin: 0; padding: 0; }
    .autres li { margin: 0.5rem 0 0; font-size: 0.88rem; font-weight: 450; }
    .autres li strong { display: block; font-size: 0.92rem; }
    label.champ { display: grid; gap: 0.3rem; margin: 0 0 0.8rem; font-weight: 700; }
    input[type="text"], input[type="password"] {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.45rem 0.7rem;
      border: 1px solid #d6d3d1;
      border-radius: 0.65rem;
      background: #fff;
      color: inherit;
      font: inherit;
      font-weight: 450;
    }
    button {
      width: 100%;
      min-height: 2.75rem;
      margin-top: 0.2rem;
      border: 0;
      border-radius: 999px;
      background: #5b1d54;
      color: #fff;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    button:hover { background: #4a1745; }
    .erreur {
      margin: 0 0 0.8rem;
      padding: 0.65rem 0.75rem;
      border-radius: 0.65rem;
      background: #fde8ee;
      color: #9f1239;
      font-weight: 700;
    }
    .normes {
      width: min(28rem, 100%);
      background: #fff;
      border: 1px solid #e7e0db;
      border-radius: 1rem;
      box-shadow: 0 12px 40px rgb(28 25 23 / 6%);
    }
    .normes summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.8rem 1rem;
      cursor: pointer;
      list-style: none;
    }
    .normes summary::-webkit-details-marker { display: none; }
    .normes summary::marker { content: ""; }
    .normes summary strong { display: block; font-size: 0.98rem; }
    .normes summary small { display: block; font-size: 0.84rem; font-weight: 450; }
    .chevron {
      width: 1.1rem;
      height: 1.1rem;
      flex: none;
      color: #5b1d54;
    }
    .normes[open] .chevron { transform: rotate(180deg); }
    .normes-corps { padding: 0 1rem 0.95rem; border-top: 1px solid #efeae6; }
    .normes-note { margin: 0.75rem 0 0; color: #57534e; font-size: 0.86rem; }
    .normes ul { list-style: none; margin: 0.35rem 0 0; padding: 0; }
    .normes li { margin: 0; padding: 0.75rem 0; border-top: 1px solid #f0ebe7; }
    .normes li:first-child { border-top: 0; }
    .normes .ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0; }
    .normes a { color: #5b1d54; font-weight: 700; }
    .pastille {
      display: inline-block;
      padding: 0.08rem 0.45rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .pastille.en-place { background: #f3e8f1; color: #5b1d54; }
    .pastille.vise { background: #f5f5f4; color: #44403c; }
    .pastille.horizon { background: transparent; color: #57534e; border: 1px solid #d6d3d1; }
    .normes li p + p { margin: 0.28rem 0 0; font-size: 0.92rem; }
    :focus-visible { outline: 2px solid #5b1d54; outline-offset: 2px; }
    @media (max-width: 40rem) {
      body { justify-content: flex-start; padding: 0.75rem 0.75rem 1.25rem; }
      .carte { padding: 1.15rem 1rem 1rem; }
    }
  </style>
</head>
<body>
  <main class="carte">
    <p class="marque">Unira</p>
    <p class="mention">Démonstration protégée — données fictives</p>
    <h1>Connexion</h1>
    <form method="post" action="/connexion">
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
        <input name="identifiant" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      </label>
      <label class="champ">Mot de passe
        <input name="mot_de_passe" type="password" autocomplete="current-password" required>
      </label>
      ${alerte}
      <button type="submit">Se connecter</button>
    </form>
  </main>
  <details class="normes">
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
  </details>
</body>
</html>`;
  return new Response(html, {
    status: statut,
    headers: entetes({
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    }),
  });
}

async function proteger(reponse) {
  const headers = new Headers(reponse.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(reponse.body, { status: reponse.status, statusText: reponse.statusText, headers });
}
