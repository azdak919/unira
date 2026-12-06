# Compte, double authentification et administrateur

## Gérer votre compte

`/compte` (lien **Gérer votre compte** dans l’en-tête et dans Plus) regroupe deux sections :

- **Renseignements personnels** : nom, courriel (identifiant), type de compte.
- **Sécurité** : mot de passe, double authentification, activité du compte.

Les changements sont enregistrés côté serveur (D1, repli mémoire sans base).

| Action | Exigé |
| --- | --- |
| Changer le courriel | mot de passe actuel, code de double authentification si elle est active ; identifiant unique ; `DEMO_USER` et `ADMIN_USER` ne peuvent pas être pris |
| Changer le mot de passe | mot de passe actuel, mêmes règles de robustesse qu’à la création, code si double authentification active |
| Activer, renouveler, désactiver la double authentification (usager) | mot de passe de la session ouverte, code pour désactiver |

Un changement de courriel ou de mot de passe incrémente `version_session` : les autres sessions tombent, la session courante est reconduite. Le témoin d’appareil du NIP reste valable (il ne contient pas le mot de passe).

Le mot de passe est dérivé dans le navigateur (PBKDF2-SHA256, 100 000 itérations) puis scellé par HMAC avec le poivre ; le serveur ne reçoit jamais le mot de passe en clair.

Il n’y a pas d’envoi de courriel de confirmation à la nouvelle adresse : l’avis d’une demande de compte est le seul courriel sortant (voir plus bas). Le courriel de confirmation et l’avis à l’ancienne adresse restent à faire (issue #89).

## Double authentification

- **Obligatoire** pour tous les types de compte sauf l’usager (intervenant, organisme, administrateur…) ; **facultative** pour l’usager (membre, visiteur), qui garde la récupération par un intervenant ou une personne de confiance.
- Méthode ouverte : TOTP, RFC 6238 (HMAC-SHA1, 6 chiffres, période de 30 s), calculé avec Web Crypto, sans bibliothèque. Compatible avec Aegis, 2FAS, Google Authenticator, Bitwarden. Code QR dessiné dans le navigateur par qrcode-generator (MIT), et clé à saisir à la main.
- Tolérance de ± 1 période. Un code déjà accepté ne sert pas deux fois (garde atomique `totp_dernier`).
- Dix codes de secours à usage unique, affichés une seule fois, conservés sous forme d’empreintes HMAC.
- Conservation des codes (étape du code QR à la demande de compte, activation et renouvellement dans Gérer votre compte) : **Copier**, **Télécharger** (`.txt`) et **Imprimer** (feuille propre via `@media print` : titre, nom d’utilisateur, date, codes avec une case à cocher ; tout le reste de la page est masqué, noir sur blanc même en thème sombre). La clé à saisir a son bouton **Copier la clé**. La copie passe par l’API Clipboard (repli `execCommand` hors contexte sécurisé) et une confirmation brève de type snackbar Material (zone de statut `aria-live="polite"`). Tout est fait dans le navigateur (`js/codes-secours.js`) : rien ne transite par le serveur, aucune dépendance ajoutée.
- Pas d’archive chiffrée (ZIP) : voir « Pourquoi pas d’archive chiffrée » ci-dessous.
- Le secret TOTP est chiffré (AES-GCM) avec une clé dérivée du poivre ; il n’apparaît ni en clair dans la base ni dans les journaux.
- Essais limités par `functions/lib/limite.js` (règles `code` et `amorce`).
- À la demande de compte, l’étape fait partie de la création et ne peut pas être sautée. Un compte existant qui l’exige sans l’avoir configurée la configure à sa prochaine connexion, avant tout le reste.
- Journal visible par la personne (**Activité du compte**, chaîne SHA-256 par compte) : activation, désactivation, renouvellement, code de secours utilisé, connexion, connexion refusée, changement de courriel et de mot de passe, accès administrateur.
- Champs de code : `inputmode="numeric"`, `autocomplete="one-time-code"` ; les gestionnaires de mots de passe n’y proposent rien (voir `docs/gestionnaires.md`).

## Compte administrateur

Un compte approuvé dont `admin = 1` ouvre `/admin` depuis le lien **Administration** sans second identifiant, à condition d’avoir sa double authentification. L’entrée par `ADMIN_USER` / `ADMIN_PASS` reste en repli.

Désigner le premier administrateur (aucun secret à retaper, la commande ne contient que l’identifiant) :

```bash
npx wrangler d1 execute unira-comptes --remote --command "UPDATE comptes SET admin = 1 WHERE identifiant = 'courriel@exemple.ca' AND statut = 'approuve'"
```

Retirer le rôle :

```bash
npx wrangler d1 execute unira-comptes --remote --command "UPDATE comptes SET admin = 0 WHERE identifiant = 'courriel@exemple.ca'"
```

Migration : `schema/003_compte.sql`, appliquée aussi automatiquement au premier usage (colonnes ajoutées si absentes).

## Avis d’une demande de compte par courriel

À chaque demande, un courriel sobre (nom, type de compte, lien vers `/admin`) part vers les comptes administrateurs approuvés dont l’identifiant est un courriel ; à défaut, vers `ADMIN_COURRIEL`. L’avis par `ADMIN_WEBHOOK_URL` continue de partir. La liaison `send_email` de Workers n’est pas offerte aux Pages Functions : l’envoi passe par l’API REST.

| Variable | Rôle |
| --- | --- |
| `CF_EMAIL_API_TOKEN` | Secret. Jeton Cloudflare avec la permission **Email Sending : Edit**. |
| `CF_ACCOUNT_ID` | Identifiant du compte Cloudflare. |
| `COURRIEL_EXPEDITEUR` | Adresse d’un domaine configuré pour Email Sending dans Cloudflare. |
| `ADMIN_COURRIEL` | Repli de destination (adresse vérifiée dans Cloudflare). |
| `RESEND_API_KEY` | Autre voie gratuite : sans `COURRIEL_EXPEDITEUR`, l’expéditeur d’essai de Resend n’écrit qu’au titulaire du compte Resend. |

Cloudflare Email Sending est gratuit sur le forfait Workers Free pour les adresses de destination vérifiées du compte. Il exige un domaine dont la zone est dans Cloudflare : `le-radar.ca` est actuellement servi par d’autres serveurs de noms, donc Email Routing ne peut pas y être activé tel quel.

## Pourquoi pas d’archive chiffrée

Normes consultées : NIST SP 800-63B-4 (les codes de récupération sont des secrets à consulter, « look-up secrets », générés aléatoirement, à usage unique, conservés hachés côté serveur, remis dans une session authentifiée), OWASP Multifactor Authentication Cheat Sheet (prévoir une procédure sûre de réinitialisation ; les personnes se verrouillent quand elles perdent un facteur). Google, GitHub et Proton remettent les codes à copier, télécharger en `.txt` et imprimer.

Une archive ZIP chiffrée avec le mot de passe du compte n’est pas retenue :

- ZIP AES-256 : l’Explorateur de Windows 11 et Archive Utility (macOS) ne l’ouvrent pas ; Fichiers (iOS) ne gère pas les archives protégées ; Files by Google (Android) n’extrait que les ZIP sans mot de passe. Il faudrait installer 7-Zip, Keka ou ZArchiver, ce qui est hors de portée de la clientèle visée (itinérance, grande précarité, appareils prêtés ou partagés).
- ZipCrypto, le seul chiffrement ouvert nativement par Windows, est cassé depuis 1994.
- Les codes servent à récupérer l’accès quand le mot de passe est oublié : un fichier chiffré avec ce mot de passe serait alors illisible, au moment précis où il sert.

La feuille imprimée est le support le plus robuste pour cette clientèle : elle ne dépend ni d’un appareil, ni d’un mot de passe, ni d’un logiciel. Le `.txt` téléchargé reste en clair sur l’appareil : à éviter sur un appareil partagé, d’où l’impression.
