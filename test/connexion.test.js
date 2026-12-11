import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { onRequest } from "../functions/_middleware.js";
import { htmlConnexion } from "../functions/lib/pages.js";
import { avecCaptcha } from "./aide-captcha.js";

const ORIGINE = "https://unira.exemple";
const env = { DEMO_USER: "porte-demo", DEMO_PASS: "phrase-secrete-de-demonstration" };

function contexte(chemin, { method = "GET", env: milieu = env, cookie = "", champs, headers = {} } = {}) {
  const entetes = new Headers(headers);
  if (cookie) entetes.set("Cookie", cookie);
  let body;
  if (champs) {
    body = new URLSearchParams(champs);
    entetes.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const request = new Request(`${ORIGINE}${chemin}`, { method, headers: entetes, body });
  let suivi = false;
  const next = async () => {
    suivi = true;
    return new Response("demo ouverte", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  return {
    contexte: { request, env: milieu, next },
    aSuivi: () => suivi,
  };
}

async function appel(chemin, brutes = {}) {
  const options = await avecCaptcha(chemin, brutes, brutes.env || env);
  const prepare = contexte(chemin, options);
  const reponse = await onRequest(prepare.contexte);
  return { reponse, texte: await reponse.text(), aSuivi: prepare.aSuivi() };
}

function cookieEmis(reponse) {
  const brut = reponse.headers.get("set-cookie") || "";
  return brut.split(";")[0];
}

test("sans identifiants serveur, la démo reste fermée", async () => {
  const sansPasse = await appel("/", { env: { DEMO_USER: "porte-demo" } });
  assert.equal(sansPasse.reponse.status, 503);
  assert.match(sansPasse.texte, /Accès de démonstration non configuré/);
  assert.equal(sansPasse.aSuivi, false);

  const sansNom = await appel("/connexion", { env: { DEMO_PASS: "phrase-secrete-de-demonstration" } });
  assert.equal(sansNom.reponse.status, 503);
  assert.equal(sansNom.aSuivi, false);

  const vides = await appel("/js/app.js", { env: { DEMO_USER: "  ", DEMO_PASS: "  " } });
  assert.equal(vides.reponse.status, 503);
});

test("sans cookie, un document redirige vers la connexion et un fichier reste fermé", async () => {
  const accueil = await appel("/");
  assert.equal(accueil.reponse.status, 302);
  assert.equal(accueil.reponse.headers.get("location"), "/connexion");
  assert.match(accueil.reponse.headers.get("x-robots-tag"), /noindex/);
  assert.match(accueil.reponse.headers.get("cache-control"), /no-store/);
  assert.equal(accueil.aSuivi, false);

  const script = await appel("/js/app.js");
  assert.equal(script.reponse.status, 401);
  assert.match(script.texte, /Se connecter/);
  assert.doesNotMatch(script.texte, /rue des Berges/);
  assert.equal(script.aSuivi, false);

  const page = await appel("/connexion");
  assert.equal(page.reponse.status, 200);
  assert.doesNotMatch(page.texte, /Accès usager<\/strong>|Accès intervenant<\/strong>/);
  assert.match(page.texte, />Identifiant ou courriel/);
  assert.doesNotMatch(page.texte, /Un intervenant peut le créer avec vous/);
  assert.doesNotMatch(page.texte, /Protection antirobot : vérifiée/);
  assert.doesNotMatch(page.texte, /Stockage temporaire/);
  assert.doesNotMatch(page.texte, /mémoire de cette instance/);
  const identifiant = page.texte.match(/<input[^>]*id="identifiant-connexion"[^>]*>/)?.[0] || "";
  assert.match(identifiant, /autocomplete="off"/);
  assert.match(identifiant, /data-bwignore="true"/);
  assert.doesNotMatch(page.texte, /Espace personnel de Mathieu Bérubé/);
  assert.doesNotMatch(page.texte, /Espace d’accompagnement — Maison des Berges/);
  assert.match(page.texte, /<details class="autres">/);
  assert.doesNotMatch(page.texte, /<details class="autres"[^>]*\sopen[\s>]/);
  const carte = page.texte.slice(0, page.texte.indexOf("</main>"));
  const organismes = page.texte.slice(page.texte.indexOf("</main>"));
  assert.doesNotMatch(carte, /Autres types de connexion/);
  assert.match(organismes, /Autres types de connexion/);
  assert.ok(organismes.indexOf("Autres types de connexion") < organismes.indexOf('<details class="normes">'));
  // Les deux encadrés du bas ont la largeur de la carte, ouverts ou fermés, et le même style.
  assert.match(page.texte, /\.pour-organismes \{[^}]*width: min\(28rem, 100%\);/);
  assert.match(page.texte, /\.pour-organismes > details \{ width: 100%;/);
  assert.match(page.texte, /\.pour-organismes \.autres \{[^}]*box-shadow: var\(--ombre\);/);
  assert.match(organismes, /<summary>\s*<span><strong>Autres types de connexion<\/strong> <small>Pour les organismes<\/small><\/span>/);
  const autres = organismes;
  assert.match(autres, /Tiers autorisé/);
  assert.match(autres, /limité aux seuls documents partagés avec lui/);
  assert.match(autres, /Direction d’organisme/);
  assert.match(autres, /Gestion des comptes intervenants et consultation des journaux d’accès\./);
  assert.doesNotMatch(autres, /double clé|co-validation/);
  assert.match(autres, /Administration technique Unira/);
  assert.match(autres, /sans aucun accès au contenu des dossiers/);
  assert.match(autres, /On ne peut pas les choisir ici/);
  // Plus de « Type d’accès » : le rôle du compte décide de l’espace ; un seul champ caché.
  assert.doesNotMatch(carte, /Type d’accès<\/legend>/);
  assert.equal((carte.match(/name="espace"/g) || []).length, 1);
  assert.match(carte, /<input type="hidden" name="espace" value="membre">/);
  assert.doesNotMatch(carte, /acces-secours/);
  assert.doesNotMatch(page.texte, /ne touche pas à l’argent/);
  assert.doesNotMatch(page.texte, /vous appartiennent/);
});

test("le NIP enregistré devient le bouton principal, et « Se connecter » n’apparaît qu’une fois", () => {
  const sans = htmlConnexion({});
  const carteSans = sans.slice(0, sans.indexOf("</main>"));
  assert.doesNotMatch(sans, /Déverrouiller avec mon NIP/);
  assert.doesNotMatch(sans, /Utiliser mon mot de passe/);
  assert.doesNotMatch(sans, /Un intervenant peut le créer avec vous/);
  assert.doesNotMatch(sans, /Première fois dans l’application/);
  assert.doesNotMatch(sans, /Protection antirobot : vérifiée/);
  assert.equal([...carteSans.matchAll(/>Se connecter</g)].length, 1);
  assert.match(carteSans, /id="onglet-connexion"[^>]*>Connexion</);
  assert.match(carteSans, /<button type="submit">Se connecter<\/button>/);
  assert.match(sans, /\.onglets \{[^}]*grid-template-columns: 1fr 1fr;/);
  assert.doesNotMatch(sans, /@media \(max-width: 40rem\)[\s\S]*\.onglets \{[^}]*grid-template-columns: 1fr/);

  const avec = htmlConnexion({ nipDisponible: true });
  const avantFormulaire = avec.slice(0, avec.indexOf('id="formulaire-connexion"'));
  assert.match(avantFormulaire, /class="lien-bouton bouton-nip"/);
  assert.match(avantFormulaire, /Déverrouiller avec mon NIP/);
  assert.ok(avantFormulaire.indexOf("Déverrouiller avec mon NIP") < avantFormulaire.indexOf("Utiliser mon mot de passe"));
  assert.match(avec, /<details class="repli-identifiants">/);
  assert.doesNotMatch(avec, /<details class="repli-identifiants"[^>]*\sopen[\s>]/);
  assert.match(avec, /<button type="submit">Se connecter<\/button>/);
  assert.equal([...avec.slice(0, avec.indexOf("</main>")).matchAll(/>Se connecter</g)].length, 1);

  const ouvert = htmlConnexion({ nipDisponible: true, erreur: "identifiants" });
  assert.match(ouvert, /<details class="repli-identifiants" open>/);
  const demande = htmlConnexion({ nipDisponible: true, vue: "demande" });
  assert.match(demande, /<details class="repli-identifiants" open>/);
  assert.match(demande, /Déverrouiller avec mon NIP/);
});

test("le tiroir des normes est fermé sous la carte et explique chaque repère", async () => {
  const page = await appel("/connexion");
  const html = page.texte;
  const finCarte = html.indexOf("</main>");
  const tiroir = html.indexOf('<details class="normes">');
  assert.ok(finCarte > 0 && tiroir > finCarte);
  assert.doesNotMatch(html, /<details class="normes"[^>]*\sopen[\s>]/);
  assert.doesNotMatch(html.slice(0, finCarte), /AGPL|OWASP|WCAG|Loi 25/);
  assert.match(html, /Normes, sécurité et licences libres/);
  assert.match(html, /Le détail pour les partenaires/);
  assert.match(html, /Ce n’est pas une certification déjà délivrée/);
  assert.match(html, /aucune certification ISO n’est revendiquée/);
  const liens = [
    ["https://www.gnu.org/licenses/agpl-3.0.fr.html", "GNU AGPL-3.0", "En place"],
    ["https://openfontlicense.org/", "SIL Open Font License 1.1", "En place"],
    ["https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25", "Loi 25 du Québec", "Cadre visé"],
    ["https://owasp.org/www-project-application-security-verification-standard/", "OWASP ASVS", "Cadre visé"],
    ["https://www.w3.org/TR/WCAG21/", "WCAG 2.1 AA", "Cadre visé"],
    ["https://www.quebec.ca/gouvernement/ministeres-organismes/cybersecurite-numerique/publications/standard-accessibilite-sites-web", "SGQRI 008", "Cadre visé"],
  ];
  for (const [url, nom, pastille] of liens) {
    assert.match(html, new RegExp(`href="${url}" target="_blank" rel="noopener noreferrer">${nom}`));
    const voisin = html.slice(html.indexOf(`>${nom}<`), html.indexOf(`>${nom}<`) + 180);
    assert.match(voisin, new RegExp(pastille));
  }
  const asvs = html.slice(html.indexOf(">OWASP ASVS<"), html.indexOf(">WCAG 2.1 AA<"));
  assert.match(asvs, /Cadre visé/);
  assert.match(asvs, /chiffrement des données en transit \(TLS\) et au repos/);
  assert.match(asvs, /un intervenant actif au dossier vérifie l’identité en personne/);
  assert.match(asvs, /inscrite au journal que la personne consulte/);
  assert.doesNotMatch(asvs, /double clé|co-valider/);
  assert.match(asvs, /ne gère pas d’argent/);
  assert.match(asvs, /dossier clinique/);
  assert.match(html, /Inter/);
  assert.match(html, /Fraunces/);
  assert.match(html, /pastille horizon">Horizon/);
  const audit = html.slice(html.indexOf('<p class="ligne">Audit indépendant'), html.indexOf("À mesure du déploiement national"));
  assert.match(audit, /<p class="ligne">Audit indépendant <span class="pastille horizon">Horizon<\/span><\/p>/);
  assert.match(audit, /<p class="normes-liens"><a href="https:\/\/www\.aicpa-cima\.com\/topic\/audit-assurance\/audit-and-assurance-greater-than-soc-2" target="_blank" rel="noopener noreferrer">SOC 2 Type II<\/a> <span aria-hidden="true">·<\/span> <a href="https:\/\/www\.iso\.org\/standard\/27001" target="_blank" rel="noopener noreferrer">ISO\/IEC 27001<\/a><\/p>/);
  assert.doesNotMatch(audit, /[()]/);
  assert.doesNotMatch(audit, /<\/a>\s*\/\s*<a/);
  assert.match(html, /\.normes a \{[^}]*white-space:\s*nowrap/);
  assert.match(html, /\.normes a \{ color: var\(--md-sys-color-primary\)/);
  assert.match(html, /--md-sys-color-primary: var\(--prune\);/);
  assert.match(html, /--md-sys-color-primary: #f0c4e4;/);
  assert.match(html, /objectif futur : aucune certification n’est revendiquée aujourd’hui/);
  const hebergement = html.slice(
    html.indexOf('<p class="ligne">Hébergement hybride'),
    html.indexOf("La démo actuelle reste entièrement chez Cloudflare") + "La démo actuelle reste entièrement chez Cloudflare.".length,
  );
  assert.match(hebergement, /<p class="ligne">Hébergement hybride <span class="pastille cible">Cible de production<\/span><\/p>/);
  assert.match(hebergement, /Unira prévoit de garder les dossiers, les courriels, les textos et les journaux d’accès sur un serveur au Québec/);
  assert.match(hebergement, /logiciel libre qu’on peut vérifier, sans logiciel propriétaire au cœur du système/);
  assert.match(hebergement, /Cloudflare servirait seulement de bouclier contre les attaques et d’accélérateur pour le site/);
  assert.match(hebergement, /les échanges seraient chiffrés, et aucune donnée personnelle n’y serait conservée/);
  assert.match(hebergement, /Les sauvegardes, elles aussi chiffrées, resteraient au Canada/);
  assert.match(hebergement, /résidence des données prévue par la Loi 25/);
  assert.match(hebergement, /il n’y a pas de licences à payer, sans rien céder sur la sécurité/);
  assert.match(hebergement, /chiffrement, sauvegardes, mises à jour et protection contre les attaques/);
  assert.match(hebergement, /La démo actuelle reste entièrement chez Cloudflare/);
  assert.match(html, /\.pastille\.horizon,\s*\n\s*\.pastille\.cible \{/);
  assert.match(html, /\.pastille \{[^}]*white-space:\s*nowrap/);
  assert.doesNotMatch(hebergement, /backup/i);
  assert.doesNotMatch(hebergement, /encrypt/i);
  assert.doesNotMatch(html, /encrypt/i);
  assert.doesNotMatch(html, /tison\.pro/i);
  assert.doesNotMatch(html, /certifié ISO|nous sommes certifiés/i);
});

test("un mauvais mot de passe refuse l’accès, sans réafficher de choix d’espace", async () => {
  const refus = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: "mauvais", espace: "intervenant" },
  });
  assert.equal(refus.reponse.status, 401);
  assert.match(refus.texte, /Identifiant ou mot de passe incorrect/);
  assert.match(refus.texte, /<input type="hidden" name="espace" value="membre">/);
  assert.equal(refus.reponse.headers.get("set-cookie"), null);
  assert.equal(refus.aSuivi, false);
});

test("la connexion usager pose un cookie HttpOnly et ouvre l’accueil membre", async () => {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/membre/accueil");
  const pose = entree.reponse.headers.get("set-cookie");
  assert.match(pose, /HttpOnly/);
  assert.match(pose, /Secure/);
  assert.match(pose, /SameSite=Lax/);
  assert.match(pose, /Path=\//);
  assert.match(pose, /Max-Age=180/);

  const suite = await appel("/", { cookie: cookieEmis(entree.reponse) });
  assert.equal(suite.reponse.status, 200);
  assert.equal(suite.texte, "demo ouverte");
  assert.equal(suite.aSuivi, true);
  assert.match(suite.reponse.headers.get("cache-control"), /no-store/);
});

test("la connexion intervenant ouvre le tableau, puis la déconnexion et un cookie falsifié ferment", async () => {
  const entree = await appel("/connexion", {
    method: "POST",
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "intervenant" },
  });
  assert.equal(entree.reponse.status, 303);
  assert.equal(entree.reponse.headers.get("location"), "/#/intervenant/tableau");
  const cookie = cookieEmis(entree.reponse);

  const ouvert = await appel("/data/scenario.json", { cookie });
  assert.equal(ouvert.reponse.status, 200);
  assert.equal(ouvert.aSuivi, true);

  const sortie = await appel("/deconnexion", { method: "POST", cookie });
  assert.equal(sortie.reponse.status, 303);
  assert.equal(sortie.reponse.headers.get("location"), "/connexion");
  assert.match(sortie.reponse.headers.get("set-cookie"), /Max-Age=0/);

  const apres = await appel("/");
  assert.equal(apres.reponse.status, 302);
  assert.equal(apres.reponse.headers.get("location"), "/connexion");
  assert.equal(apres.aSuivi, false);

  const valeur = cookie.split("=").slice(1).join("=");
  const point = valeur.lastIndexOf(".");
  const indice = point + 1;
  const remplace = valeur[indice] === "A" ? "B" : "A";
  const falsifie = `unira_session=${valeur.slice(0, indice)}${remplace}${valeur.slice(indice + 1)}`;
  const forge = await appel("/", { cookie: falsifie });
  assert.equal(forge.reponse.status, 302);
  assert.equal(forge.aSuivi, false);
});

test("le bouton de déconnexion est dans la barre, et le secret explicite est distinct du repli", async () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /id="deconnecter"/);
  assert.match(page, /Se déconnecter/);

  const avecSecret = { ...env, SESSION_SECRET: "secret-de-session-fictif" };
  const entree = await appel("/connexion", {
    method: "POST",
    env: avecSecret,
    champs: { identifiant: env.DEMO_USER, mot_de_passe: env.DEMO_PASS, espace: "membre" },
  });
  const cookie = cookieEmis(entree.reponse);
  const bon = await appel("/index.html", { env: avecSecret, cookie });
  assert.equal(bon.aSuivi, true);
  const autreSecret = await appel("/index.html", { env: { ...avecSecret, SESSION_SECRET: "autre-secret" }, cookie });
  assert.equal(autreSecret.aSuivi, false);
  assert.equal(autreSecret.reponse.status, 302);
});

function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const canal = (valeur) => {
    const c = valeur / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(avant, arriere) {
  const haut = Math.max(luminance(avant), luminance(arriere));
  const bas = Math.min(luminance(avant), luminance(arriere));
  return (haut + 0.05) / (bas + 0.05);
}

test("les liens en mode sombre atteignent le contraste AA, le mode clair reste prune", async () => {
  const page = await appel("/connexion");
  const html = page.texte;
  assert.match(html, /\.normes a \{ color: var\(--md-sys-color-primary\)/);
  const clair = html.slice(html.indexOf(":root"), html.indexOf("html.dark"));
  assert.match(clair, /--md-sys-color-primary: var\(--prune\);/);
  assert.doesNotMatch(clair, /--md-sys-color-primary: #f0c4e4/);
  const primaire = "#f0c4e4";
  const carte = html.match(/html\.dark[\s\S]*?--card:\s*(#[0-9a-fA-F]{6})/)[1];
  const fond = html.match(/html\.dark[\s\S]*?--background:\s*(#[0-9a-fA-F]{6})/)[1];
  assert.equal(primaire, html.match(/--md-sys-color-primary:\s*(#[0-9a-fA-F]{6})/)[1]);
  assert.ok(contraste(primaire, fond) >= 4.5);
  assert.ok(contraste(primaire, carte) >= 4.5);
});

test("connexion : ?acces=admin garde la porte de secours, sans choix de type d’accès", () => {
  const html = htmlConnexion({ espace: "admin" });
  assert.match(html, /<input type="hidden" name="espace" value="admin">/);
  assert.match(html, /class="notice acces-secours" role="note">Accès d’administration de secours/);
  assert.match(html, /<a href="\/connexion">Connexion ordinaire<\/a>/);
  assert.doesNotMatch(html, /type="radio" name="espace"/);
  // Une erreur après un essai intervenant ne recrée pas de choix : le champ caché reste « membre ».
  assert.match(htmlConnexion({ espace: "intervenant", erreur: "identifiants" }), /<input type="hidden" name="espace" value="membre">/);
});

test("sélecteur d’espace : « Administration » caché sauf pour un compte administrateur, sur ordinateur et dans le panneau du téléphone", () => {
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const boutons = index.match(/<button type="button" role="radio" data-basculer="admin"[^>]*hidden>/g) || [];
  assert.equal(boutons.length, 2, "en-tête et panneau du téléphone");
  assert.doesNotMatch(index, /id="lien-admin/);
  // Panneau « Toutes les applis » du téléphone : le sélecteur est tout en haut, avant la grille.
  const feuille = index.slice(index.indexOf('id="feuille-plus"'));
  assert.ok(feuille.indexOf("vue-switch-haut") > 0 && feuille.indexOf("vue-switch-haut") < feuille.indexOf('id="grille-applis"'));
  const script = readFileSync(new URL("../js/compte-lien.js", import.meta.url), "utf8");
  assert.match(script, /if \(!etat\.admin\) return;[\s\S]*document\.querySelectorAll\('\.vue-switch \[data-basculer="admin"\]'\)/);
});
