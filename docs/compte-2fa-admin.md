# Compte, double authentification et administrateur

## Demande de compte par étapes

La demande suit le modèle de l’inscription Google : un écran par action, boutons **Retour** et **Suivant**, barre de progression discrète (`role="progressbar"`, « Étape n sur N »). Chaque étape est validée avant de passer ; un retour en arrière garde les saisies ; Entrée passe à l’étape suivante.

| Étape | Contenu |
| --- | --- |
| 1. Prénom et nom | prénom, nom de famille (lettres, traits d’union, apostrophes) |
| 2. Type d’accès | usager ou intervenant |
| 3. Date de naissance | usager seulement : jour, mois, année ; 14 ans et plus |
| 4. Votre courriel / Votre identifiant | un courriel valide est exigé pour tout type sauf usager |
| 5. Mot de passe | mot de passe et confirmation |
| 6. Motif ou organisme | facultatif ; dernière étape pour l’usager |
| 7. Double authentification | code QR, **Pas d’application ?**, clé à saisir et **Copier la clé** |
| 8. Code à 6 chiffres | code de l’application, vérifié par le serveur (`/connexion/2fa/verifier`) avant de continuer |
| 9. Codes de secours | affichés seulement après un code valide : Copier, Télécharger, Imprimer, case « J’ai conservé mes codes de secours », puis **Envoyer la demande** |

La double authentification vient en dernier ; l’usager s’arrête à l’étape 5 (elle reste facultative pour lui, avec la récupération habituelle). L’antirobot (ALTCHA) est discret : il se résout en arrière-plan à l’arrivée sur la dernière étape. Sans JavaScript, le formulaire reste un seul formulaire classique.

### Applications d’authentification

Le menu **Pas d’application ?** de l’étape du code QR (et des réglages) propose, avec leurs liens officiels :

| Application | Liens |
| --- | --- |
| **Ente Auth** (pastille « Libre », mise en avant) | [Android](https://play.google.com/store/apps/details?id=io.ente.auth) · [iPhone](https://apps.apple.com/ca/app/ente-auth/id6444121398) · [Site](https://ente.io/auth) |
| Google Authenticator | [Android](https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2) · [iPhone](https://apps.apple.com/ca/app/google-authenticator/id388497605) |
| Microsoft Authenticator | [Android](https://play.google.com/store/apps/details?id=com.azure.authenticator) · [iPhone](https://apps.apple.com/ca/app/microsoft-authenticator/id983156458) |

Ente Auth est retenue comme application libre par défaut : code source ouvert (AGPL-3.0), gratuite, sans publicité, offerte sur Android, iPhone, F-Droid et ordinateur, avec sauvegarde chiffrée de bout en bout facultative qui permet de retrouver ses codes après la perte ou le changement d’un téléphone (cas fréquent pour la clientèle visée). Ce ne sont que des liens : aucune dépendance n’est ajoutée.

## Confirmation du courriel

Tout compte autre qu’usager (et tout administrateur) confirme son courriel par un lien.

- Jeton aléatoire de 32 octets (base64url), à usage unique, valable 24 h. Seule son empreinte HMAC (clé dérivée du poivre) est gardée dans D1 (`jetons_courriel`) ; un nouveau lien rend les précédents caducs ; les jetons de plus de 7 jours sont purgés.
- Le jeton voyage dans le fragment de l’adresse (`/confirmer-courriel#…`) : il n’atteint ni le serveur ni les journaux à l’ouverture, et `js/confirmer-courriel.js` l’efface de la barre d’adresse. La confirmation demande un clic sur **Confirmer** (POST), ce qui protège des analyseurs de liens des messageries.
- La confirmation ne bloque pas la fin de la demande. En revanche, l’administration ne peut pas approuver une demande dont le courriel n’est pas confirmé : le bouton **Approuver** est désactivé, le serveur refuse aussi, et l’état (**Non confirmé**, **Confirmé**, nouvelle adresse en attente) est affiché dans la liste.
- Renvois limités : 60 s entre deux liens vers la même adresse, au plus 3 liens non utilisés par heure et par compte ; essais de jetons limités par adresse (règle `lien`).
- Une demande en attente ne peut pas ouvrir de session : après le bon mot de passe, la page de connexion montre l’état du courriel et **Renvoyer le lien** (témoin d’étape signé, sans session).
- **Gérer votre compte** affiche l’état du courriel ; la page **Courriel** offre **Renvoyer le lien**.
- Journal du compte : lien envoyé, courriel confirmé.

### Changement de courriel

Pour ces comptes, la nouvelle adresse ne s’applique qu’au clic sur son lien ; l’ancienne reste active d’ici là. Le profil affiche « En attente de confirmation » avec **Renvoyer le lien** et **Annuler la demande**. Un avis part à l’ancienne adresse au moment de la demande (si l’envoi est configuré). À la confirmation, l’adresse change, `version_session` est incrémentée (toutes les sessions tombent, reconnexion avec la nouvelle adresse). Demande, annulation et changement confirmé sont consignés dans le journal du compte. L’usager garde le changement immédiat (pas de lien).

### Envoi des courriels et mode démo

L’envoi passe par le même service que l’avis d’une demande de compte (voir plus bas) : Cloudflare Email Sending ou Resend, gratuits. **Sans fournisseur configuré, le mécanisme fonctionne en mode démo** : le lien est conservé (`lien_demo`) et affiché seulement dans la liste de l’administration (« Lien de confirmation »), jamais à la personne. Dès qu’un fournisseur est configuré, le lien part par courriel et `lien_demo` reste vide ; si le service refuse l’envoi, le lien est gardé dans l’administration.

Pour activer l’envoi réel, au choix :

1. **Resend (gratuit, 3 000 courriels par mois)**, retenu pour la démo :
   1. Créer un compte gratuit sur resend.com.
   2. **Domains → Add Domain** : `unira.le-radar.ca`, région la plus proche. Copier les enregistrements DNS affichés (DKIM `resend._domainkey`, MX et TXT SPF sur `send`) chez l’hébergeur DNS de `le-radar.ca`, puis **Verify**.
   3. **API Keys → Create API Key**, permission « Sending access », limitée à ce domaine.
   4. Remplir `~/.config/unira/courriel.env` (privé, `chmod 600`) : `RESEND_API_KEY`, `COURRIEL_EXPEDITEUR` (ex. `Unira <avis@unira.le-radar.ca>`), `COURRIEL_REPONSE` (adresse de réponse, Reply-To : on peut répondre aux courriels, la réponse arrive à une boîte surveillée ; pas de « ne pas répondre »), `ADMIN_COURRIEL` (reçoit l’avis de chaque demande).
   5. `bash scripts/secrets-courriel.sh`, puis redéployer.

   Sans domaine vérifié, Resend n’écrit qu’au titulaire du compte : un envoi refusé garde le lien de confirmation dans l’administration, comme en mode démo. À la migration vers les serveurs d’Unira, Stalwart remplacera Resend (même interface : un expéditeur et une clé).
2. **Cloudflare Email Sending** : exige un domaine dont la zone DNS est dans Cloudflare (`le-radar.ca` est servi par d’autres serveurs de noms). Puis `CF_EMAIL_API_TOKEN` (secret, permission Email Sending : Edit), `CF_ACCOUNT_ID` et `COURRIEL_EXPEDITEUR`.

Migration : `schema/004_courriel.sql`, appliquée aussi automatiquement au premier usage.

## Gérer votre compte

`/compte` (lien **Gérer votre compte** dans l’en-tête et dans Plus) regroupe deux sections :

- **Renseignements personnels** : nom, courriel (identifiant), type de compte.
- **Sécurité** : mot de passe, double authentification, activité du compte.

Les changements sont enregistrés côté serveur (D1, repli mémoire sans base).

| Action | Exigé |
| --- | --- |
| Changer le courriel | mot de passe actuel, code de double authentification si elle est active ; identifiant unique ; `DEMO_USER` et `ADMIN_USER` ne peuvent pas être pris ; lien de confirmation à la nouvelle adresse (tous sauf usager) |
| Changer le mot de passe | mot de passe actuel, mêmes règles de robustesse qu’à la création, code si double authentification active |
| Activer, renouveler, désactiver la double authentification (usager) | mot de passe de la session ouverte, code pour désactiver |

Un changement de courriel ou de mot de passe incrémente `version_session` : les autres sessions tombent, la session courante est reconduite. Les appareils enregistrés pour le NIP sont révoqués (leur `version_session` ne correspond plus) : le mot de passe et le code reviennent.

## NIP et double authentification

| Compte | Appareil enregistré avec NIP | Code demandé à la réouverture par NIP |
| --- | --- | --- |
| Administrateur | oui ou non | **toujours** |
| Intervenant, organisme | oui, valide (non révoqué, non expiré, `version_session` à jour) | **non** : l’appareil et le NIP sont les deux facteurs |
| Intervenant, organisme | non, révoqué, expiré ou nouvel appareil | **oui** (mot de passe + code ; le NIP s’active ensuite sur cet appareil) |
| Usager | peu importe | seulement si la double authentification est activée |

Le NIP ne compte comme second facteur que s’il est vérifié avec le secret propre à l’appareil (`HMAC(HMAC(secret du serveur, jeton de l’appareil), NIP)`). Une session ouverte par NIP ne peut pas enregistrer un autre appareil. Les champs de code portent `inputmode="numeric"` et `autocomplete="one-time-code"`.

Le mot de passe est dérivé dans le navigateur (PBKDF2-SHA256, 100 000 itérations) puis scellé par HMAC avec le poivre ; le serveur ne reçoit jamais le mot de passe en clair.

Le courriel de confirmation, le lien à la nouvelle adresse et l’avis à l’ancienne sont décrits dans « Confirmation du courriel » ci-dessus.

## Double authentification

- **Obligatoire** pour tous les types de compte sauf l’usager (intervenant, organisme, administrateur…) ; **facultative** pour l’usager (membre, visiteur), qui garde la récupération par un intervenant ou une personne de confiance.
- Méthode ouverte : TOTP, RFC 6238 (HMAC-SHA1, 6 chiffres, période de 30 s), calculé avec Web Crypto, sans bibliothèque. Compatible avec toute application TOTP (Ente Auth, Google Authenticator, Microsoft Authenticator…). Code QR dessiné dans le navigateur par qrcode-generator (MIT), et clé à saisir à la main.
- Tolérance de ± 1 période. Un code déjà accepté ne sert pas deux fois (garde atomique `totp_dernier`).
- Dix codes de secours à usage unique, affichés une seule fois, conservés sous forme d’empreintes HMAC.
- Conservation des codes (étape du code QR à la demande de compte, activation et renouvellement dans Gérer votre compte) : **Copier**, **Télécharger** (`.txt`) et **Imprimer** (feuille propre via `@media print` : titre, nom d’utilisateur, date, codes avec une case à cocher ; tout le reste de la page est masqué, noir sur blanc même en thème sombre). La clé à saisir a son bouton **Copier la clé**. La copie passe par l’API Clipboard (repli `execCommand` hors contexte sécurisé) et une confirmation brève de type snackbar Material (zone de statut `aria-live="polite"`). Tout est fait dans le navigateur (`js/codes-secours.js`) : rien ne transite par le serveur, aucune dépendance ajoutée.
- Pas d’archive chiffrée (ZIP) : voir « Pourquoi pas d’archive chiffrée » ci-dessous.
- Le secret TOTP est chiffré (AES-GCM) avec une clé dérivée du poivre ; il n’apparaît ni en clair dans la base ni dans les journaux.
- Essais limités par `functions/lib/limite.js` (règles `code` et `amorce`).
- À la demande de compte, l’étape fait partie de la création et ne peut pas être sautée. Un compte existant qui l’exige sans l’avoir configurée la configure à sa prochaine connexion, avant tout le reste.
- Journal visible par la personne (**Activité du compte**, chaîne SHA-256 par compte) : activation, désactivation, renouvellement, code de secours utilisé, connexion, connexion refusée, changement de courriel (demandé, annulé, confirmé) et de mot de passe, lien de confirmation envoyé, courriel confirmé, accès administrateur.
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
