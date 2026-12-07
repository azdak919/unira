# Audit des connexions et des identifiants — 7 décembre 2026

Portée : `functions/_middleware.js`, `functions/lib/*`, `js/derivation.js`, `js/connexion-compte.js`.
Inspiration : failles publiques de longueur d’identifiant (troncature), de confusion Unicode, de session.
SAML n’est pas utilisé. Les attaques volumétriques (DDoS) sont absorbées par Cloudflare.

## Déjà correct

- **Aucune troncature du mot de passe.** Le navigateur dérive le mot de passe (PBKDF2-SHA256, 100 000
  itérations, sel aléatoire de 16 octets) ; le serveur ne reçoit qu’une empreinte de 64 caractères
  hexadécimaux, puis la scelle avec un poivre (HMAC). Pas de bcrypt, donc pas de limite de 72 octets ;
  l’identifiant n’entre jamais dans la dérivation (pas de concaténation identifiant + mot de passe).
- **Clés de limite d’essais** : HMAC de `catégorie:sujet`, sujets bornés ; un séparateur ne peut pas
  fabriquer deux sujets identiques. Aucune adresse ni identifiant gardé en clair.
- **Comparaisons en temps constant** (empreintes, jetons, TOTP) ; sel factice pour un compte inconnu ;
  réponses identiques pour un compte inconnu, en attente ou existant à l’inscription et au mot de passe
  oublié.
- **Limites** : par adresse et par compte (connexion, NIP, code, oubli, réinitialisation), antirobot
  ALTCHA signé et à usage unique, rejeu du TOTP refusé, codes de secours à usage unique.
- **Sessions** : cookies HttpOnly, Secure, SameSite (Lax ; Strict pour l’appareil), signés, avec
  expiration par inactivité et plafond absolu ; version de session invalidée au changement de mot de
  passe ou de courriel ; séparation des signatures par préfixe (`etape-v1`, `appareil-v1`, `nip-v1`,
  `lien-acces-v1`).
- **CSRF** : contrôle de l’origine (Origin, Sec-Fetch-Site, Referer) sur tous les envois sauf la
  connexion (corrigé ci-dessous) ; jeton CSRF en plus pour l’administration.
- **En-têtes** : CSP sans `unsafe-eval`, scripts en ligne admis par empreinte, HSTS, no-referrer,
  nosniff, `frame-ancestors 'none'`, Permissions-Policy.
- **D1** : toutes les valeurs passent par `bind()` ; les seuls fragments SQL interpolés viennent de
  listes blanches (tris, colonnes de migration).

## Corrigé

1. **Troncature silencieuse de l’identifiant à 120 caractères.** Un identifiant de 121 caractères et
   plus était réduit à 120 puis accepté : il visait le même compte qu’un autre identifiant. Il est
   maintenant refusé, jamais coupé (serveur, navigateur, modification par l’administration).
2. **Forme canonique de l’identifiant** : NFKC puis minuscules, la même dans le navigateur et sur le
   serveur (`js/identite-demande.js`). Signe Kelvin, pleine chasse, « ſ » et ligatures se replient sur
   la lettre de base ; le motif ASCII refuse ensuite homoglyphes, caractères invisibles et marques
   combinantes.
3. **Connexion contestée d’un autre site** : un envoi de connexion dont Origin ou Sec-Fetch-Site dit
   « autre site » est refusé (403). Un client sans ces en-têtes passe par l’antirobot comme avant.
4. **NIP de l’application** : le compteur de refus voyageait seulement dans le cookie, qu’on peut
   rejouer à zéro. Les refus sont aussi comptés côté serveur, par appareil (5 par heure). Pour un compte réel,
   le NIP est maintenant lié à un appareil enregistré côté serveur (jeton secret, essais et révocation en base,
   voir `docs/compte-2fa-admin.md`).
5. **Clé de la session d’administration** : elle ne dépendait que d’`ADMIN_PASS` (un cookie observé
   permettait de deviner le mot de passe hors ligne). Avec `SESSION_SECRET`, la clé en dépend aussi.
6. **Identifiant de la porte de secours** : réservé aussi à la demande de compte (déjà le cas au
   changement de courriel).
7. **Mot de passe en NFC** avant la dérivation : « é » en un ou deux caractères donne la même empreinte
   d’un appareil à l’autre. L’ASCII n’est pas touché.

## À décider

- **Itérations PBKDF2** : 100 000 (le poivre serveur protège une fuite de la base). OWASP recommande
  600 000 ; le surcoût est dans le navigateur, et le serveur garde déjà les itérations par compte.
- **Limites d’essais** : elles reposent sur le cache HTTP de Cloudflare (par centre de données) ou la
  mémoire de l’isolat. C’est un frein, pas un compteur global ; un compteur global demande un
  stockage partagé (D1 ou Durable Object).
- **`SESSION_SECRET`** doit être défini en production : sans lui, la clé de session se déduit de
  `DEMO_PASS`.
- **Déconnexion par GET** (`/deconnexion`, `?tout=1`) : un site tiers peut déconnecter quelqu’un. Gardé
  pour le bouton « Quitter rapidement » ; à revoir si un POST suffit.
- **Mots de passe créés avant ce changement avec un accent en deux caractères (e + accent)** : ils ne
  s’ouvriraient plus ; la réinitialisation par code règle le cas. Aucun compte réel n’existe encore.
