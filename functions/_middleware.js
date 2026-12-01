/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Azdak.
   Porte d’entrée Cloudflare Pages : identifiant, mot de passe, cookie signé.
   Aucune base, aucun secret dans le dépôt. */

const NOM_COOKIE = "unira_session";
const DUREE_SECONDES = 12 * 60 * 60;
const CONTEXTE_HMAC = "unira-demo-session-v1";

export async function onRequest(contexte) {
  const { request, env, next } = contexte;
  if (!identifiantsPresents(env)) return pageNonConfiguree();

  const url = new URL(request.url);
  const chemin = url.pathname.replace(/\/+$/, "") || "/";

  if (chemin === "/deconnexion" && (request.method === "POST" || request.method === "GET")) {
    return reponseDeconnexion();
  }

  if (chemin === "/connexion" && request.method === "GET") {
    return pageConnexion({ statut: 200 });
  }

  if (chemin === "/connexion" && request.method === "POST") {
    return traiterConnexion(request, env);
  }

  const session = await lireSession(request, env);
  if (session) return proteger(await next());

  if (estNavigation(request, chemin)) return redirection("/connexion", null, 302);
  return pageConnexion({ statut: 401 });
}

function identifiantsPresents(env) {
  return Boolean(String(env?.DEMO_USER ?? "").trim() && String(env?.DEMO_PASS ?? "").trim());
}

function estNavigation(request, chemin) {
  const destination = request.headers.get("Sec-Fetch-Dest");
  const mode = request.headers.get("Sec-Fetch-Mode");
  if (destination === "document" || mode === "navigate") return true;
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (chemin === "/" || chemin === "/index.html") return true;
  return !/\.[a-z0-9]+$/i.test(chemin);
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

async function emettreCookie(env, espace) {
  const charge = versBase64Url(new TextEncoder().encode(JSON.stringify({
    exp: Date.now() + DUREE_SECONDES * 1000,
    espace,
  })));
  const signature = versBase64Url(await signer(await cleSession(env), charge));
  return enteteCookie(`${charge}.${signature}`, DUREE_SECONDES);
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

function pageConnexion({ statut, erreur = false, espace = "membre" }) {
  const membre = espace !== "intervenant";
  const alerte = erreur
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
    fieldset { margin: 0 0 1rem; padding: 0; border: 0; }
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
    .reperes { width: min(46rem, 100%); }
    .reperes h2 {
      margin: 0 0 0.3rem;
      color: #5b1d54;
      font-size: 1.05rem;
    }
    .reperes > p { margin: 0 0 0.8rem; color: #57534e; font-size: 0.92rem; }
    .reperes-grille {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }
    .reperes article {
      margin: 0;
      padding: 0.85rem 0.95rem 0.95rem;
      background: #fff;
      border: 1px solid #e7e0db;
      border-radius: 0.8rem;
    }
    .reperes h3 { margin: 0 0 0.35rem; font-size: 1rem; }
    .reperes h4 {
      margin: 0.55rem 0 0.15rem;
      color: #5b1d54;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .reperes article p { margin: 0; font-size: 0.92rem; }
    :focus-visible { outline: 2px solid #5b1d54; outline-offset: 2px; }
    @media (max-width: 40rem) {
      body { justify-content: flex-start; padding: 0.75rem 0.75rem 1.25rem; }
      .carte { padding: 1.15rem 1rem 1rem; }
      .reperes-grille { grid-template-columns: 1fr; }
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
          <span><strong>Accès usager</strong><small>Espace personnel de Mathieu Bérubé</small></span>
        </label>
        <label class="choix">
          <input type="radio" name="espace" value="intervenant"${membre ? "" : " checked"}>
          <span><strong>Accès intervenant</strong><small>Espace d’accompagnement — Maison des Berges</small></span>
        </label>
      </fieldset>
      <label class="champ">Identifiant
        <input name="identifiant" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      </label>
      <label class="champ">Mot de passe
        <input name="mot_de_passe" type="password" autocomplete="current-password" required>
      </label>
      ${alerte}
      <button type="submit">Se connecter</button>
    </form>
  </main>
  <section class="reperes" aria-labelledby="reperes-titre">
    <h2 id="reperes-titre">Repères pour les partenaires</h2>
    <p>Ce qui est déjà dans le dépôt, puis le cadre visé pour un déploiement. Ce n’est pas une certification, ni un audit déjà rendu.</p>
    <div class="reperes-grille">
      <article>
        <h3>Licences libres</h3>
        <h4>Déjà établi</h4>
        <p>Le code d’Unira est sous licence GNU AGPL-3.0 ou ultérieure. Il peut être lu, modifié et redistribué : pas de captivité fournisseur. Les polices Inter et Fraunces, dans l’interface de démonstration, sont sous SIL Open Font License 1.1. Le dépôt n’embarque aucune autre bibliothèque.</p>
      </article>
      <article>
        <h3>Confidentialité</h3>
        <h4>Déjà établi</h4>
        <p>Chaque choix se retire : partage d’un document, textos, ouverture du courrier. Le contenu d’un courriel ne sort pas vers l’équipe.</p>
        <h4>Cadre visé</h4>
        <p>Loi 25 (Québec) : consentement granulaire et révocable, minimisation des données, journal des accès, hébergement au Canada.</p>
      </article>
      <article>
        <h3>Sécurité de l’information</h3>
        <h4>Déjà établi</h4>
        <p>Unira ne gère pas d’argent et ne tient pas de dossier clinique. L’accès à cette démonstration repose sur un identifiant, un mot de passe et un cookie signé.</p>
        <h4>Cadre visé</h4>
        <p>Référence de travail OWASP ASVS, chiffrement des données en transit (TLS) et au repos, moindre privilège. La récupération d’un accès reposerait sur une double clé : deux intervenants devraient la co-valider. Aucun intervenant, seul, ne pourrait récupérer ni déverrouiller un dossier, ce qui écarte une fraude ou un accès unilatéral. Aucune certification ISO n’est revendiquée.</p>
      </article>
      <article>
        <h3>Accessibilité et langue</h3>
        <h4>Déjà établi</h4>
        <p>Le texte est en français du Québec, rédigé pour être compris. Les écrans sont prévus pour le téléphone comme pour le bureau.</p>
        <h4>Cadre visé</h4>
        <p>WCAG 2.1 niveau AA et standard québécois SGQRI 008. Aucune attestation de conformité n’a été délivrée.</p>
      </article>
    </div>
  </section>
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
