# Unira

Démo cliquable d’**Unira**, coopérative de solidarité qui fournit aux organismes une infrastructure commune : un numéro stable, une adresse de correspondance, un courriel, le courrier numérisé sur consentement, un dépôt de documents et des rappels par texto. Les organismes restent le point d’accueil. Unira ne touche pas à l’argent des personnes.

Tout est fictif. Le bandeau le rappelle.

L’interface reprend la coquille de l’[espace de rédaction du Socle](https://github.com/azdak919/le-socle) (barre latérale, en-tête, cartes, pastilles, boutons, couleur prune). Le mot **Unira** remplace la brique du Socle. Pas de PHP : une page statique suffit pour la démonstration.

## Ouvrir la démo

```bash
python3 -m http.server 8765
```

Puis ouvrez <http://127.0.0.1:8765/>. `npm start` fait la même chose. Ouvrir `index.html` directement peut échouer, parce que le navigateur bloque alors la lecture de `data/scenario.json`.

## Basculer de vue

Le sélecteur **Membre / Intervenant** est dans l’en-tête. Un clic, ou les flèches gauche et droite, change de côté.

- **Membre** : Mathieu Bérubé. Courriel, messagerie texte et téléphone (chacun dans le menu), coffre-fort, agenda, notes et accès. Le courriel a ses dossiers (réception, non lus, brouillons, envoyés, corbeille), répond, transfère, marque non lu et tient dans l’écran sans faire défiler la page.
- **Intervenant** : Samira Nguyen. Personnes accompagnées, agenda, notes de suivi, courrier et documents partagés. Elle ne lit pas les courriels.

**Cacher l’écran**, dans l’en-tête, masque tout de suite ce qui est personnel. Un seul Échap fait la même chose quand aucun dialogue n’est ouvert. C’est prévu pour un téléphone partagé. **Reprendre** ramène exactement à la vue d’avant. **Quitter rapidement**, le bouton rouge fixé en bas à droite, ou Échap une deuxième fois tout de suite, ferme la session et remplace la page par une confirmation neutre (`/sortie/`). Le bouton Précédent ne ramène pas à la démo. Le survol du bouton rappelle le raccourci. **Alléger l’affichage**, à côté de Revenir au début, enlève les effets visuels. La recherche qui a mené à ces ajouts, et ce qui a été écarté, est dans [docs/meilleures-pratiques.md](docs/meilleures-pratiques.md).

Le même scénario est des deux côtés. La convocation du 2026-12-02 à 14 h 30 est dans le dépôt de Mathieu et sur le tableau de bord de Samira, parce que Mathieu a accepté le partage de ce document. Un courriel envoyé par Mathieu augmente le compteur que Samira voit, sans en montrer le texte. **Revenir au début**, en bas de l’écran sur un téléphone et dans la barre sur un grand écran, efface les ajouts de ce navigateur.

## D’où viennent les modules

| Écran | Ce qu’il reprend |
| --- | --- |
| Courriel (lire, écrire, recevoir, quota) | Une page par phases ; Note de concept, services de base ; Architecture ouverte, courriel ; Sécurité, quotas d’envoi |
| Dépôt de documents (déposer, classer, partager, courrier numérisé) | Dossier unifié ; Note de concept ; Opérations postales ; Procuration et consentement ; EFVP |
| Numéro et boîte vocale | Une page par phases ; Note de concept ; Prétest simulé |
| Adresse et courrier | Note de concept (adresse de correspondance, pas un logement) ; Opérations postales (enveloppe rigide non ouverte, casier) ; Dossier unifié (remettre fermé) |
| Textos de rappel | Guide intervenant (48 h et 2 h avant) ; Procuration, finalité 2 ; Sécurité (texto sans contenu confidentiel) |
| Consentements séparés | Procuration et consentement ; EFVP ; Stratégie, règle « qui voit quoi » |
| Perte ou vol, objectif de 48 h | Guide intervenant |
| Démarches administratives | Dossier unifié ; Procuration et consentement |
| Rendez-vous et rappels | Guide intervenant ; Note de concept |
| Carte prépayée, mention « à venir » seulement | Une page par phases ; Dossier unifié ; Comparatif des fournisseurs (aucun émetteur n’est retenu) |

Les courriels et les messages vocaux restent à la personne : l’intervenante voit qu’ils existent, pas leur contenu. Une pièce officielle ne montre que son type et sa date d’expiration. Le numéro d’une pièce n’est pas enregistré.

## Protéger la démo sur Cloudflare Pages

Le fichier `functions/_middleware.js` ferme la démo derrière un identifiant et un mot de passe, sur le forfait gratuit de Cloudflare Pages. Il n’est exécuté que là : le serveur local et GitHub Pages servent les fichiers tels quels. Le compte de démonstration et le lien temporaire n’écrivent rien : Web Crypto signe un cookie `HttpOnly` valable 10 minutes côté usager et 30 minutes côté intervenant, selon l’accès choisi à la connexion. Un minuteur dans l’en-tête, entre le titre et le sélecteur, montre le temps restant ; neutre au départ, il passe au rouge plein à 5 minutes ou moins. **+5 min** ouvre alors une confirmation par mot de passe (fictif et déjà inscrit dans la démo), puis `POST /session/prolonger` repousse l’échéance de 5 minutes, sans jamais dépasser celle d’un lien d’accès temporaire. Dans les 15 dernières secondes, cette confirmation s’ouvre d’elle-même, avec un décompte et **Se déconnecter**. À zéro, la session est fermée et la page de connexion l’explique. Un courriel en cours de rédaction est enregistré en brouillon à la saisie, et avant toute déconnexion, automatique ou volontaire. **Quitter rapidement** efface tout, brouillons compris, comme prévu. Le **coffre-fort** redemande le mot de passe à chaque entrée, des deux côtés, et se referme dès qu’on en sort ou qu’on cache l’écran. Les demandes de compte, elles, utilisent D1 lorsque la liaison `UNIRA_DB` est présente. Aucun mot de passe n’est écrit dans le dépôt.

Dans le tableau de bord du projet Pages, sous **Settings → Environment variables**, définissez :

| Variable | Rôle |
| --- | --- |
| `DEMO_USER` | Identifiant de la démonstration |
| `DEMO_PASS` | Mot de passe de la démonstration |
| `SESSION_SECRET` | Facultatif. Secret qui signe le cookie. S’il est absent, un secret est dérivé par HMAC à partir de `DEMO_PASS`. |

Si `DEMO_USER` ou `DEMO_PASS` manque, la démo reste fermée et répond 503. La page `/connexion` propose **Accès usager** ou **Accès intervenant**. **Se déconnecter**, dans le pied de la barre latérale, efface le cookie. **Quitter rapidement** appelle la même déconnexion, puis ouvre `/sortie/` sans cookie. Cette page confirme que la session est fermée. `/` et les autres fichiers exigent toujours la session, avec `X-Robots-Tag: noindex, nofollow`. Avec `python3 -m http.server`, il n’y a pas de session serveur : **Se déconnecter** l’indique par un court message, et **Quitter rapidement** ouvre quand même la confirmation.

### Lien d’accès temporaire

Pour ouvrir la démo sans transmettre le mot de passe permanent, générez un lien signé. Il est valable 12 heures par défaut. Rien n’est enregistré : à l’ouverture, Pages vérifie la signature et la date d’expiration, pose le cookie de session, puis redirige vers l’application. Le jeton disparaît de l’adresse. La session se termine au plus tard à l’expiration du lien. S’il reste 3 heures, la session dure 3 heures.

Le script reprend le secret des sessions, déjà présent dans l’environnement du shell : `SESSION_SECRET` s’il est défini sur Pages, sinon la même dérivation à partir de `DEMO_PASS`. Il n’écrit ce secret nulle part.

```bash
node scripts/generer-lien-demo.mjs
node scripts/generer-lien-demo.mjs --heures 6 --espace intervenant
```

Il affiche une adresse `https://unira.le-radar.ca/connexion?jeton=…` et l’heure d’expiration à Montréal (`America/Toronto`). `--espace` vaut `membre` par défaut, ou `intervenant`. `--origine` change seulement l’adresse affichée. Un lien expiré ou modifié ramène à `/connexion` avec un message clair, sans détail technique. Le lien peut être rouvert tant qu’il n’est pas expiré. L’identifiant, le mot de passe, la page `/sortie` et **Quitter rapidement** restent les mêmes.

Les liens créés par ce script n’ont pas d’identifiant en base : ils ne peuvent pas être révoqués avant l’expiration. Ceux créés dans l’espace d’administration, eux, le peuvent.

## Demander un compte

La page `/connexion` propose aussi **Demander un compte**. La personne indique un nom, un identifiant ou un courriel, le type d’accès (membre ou intervenant), un mot de passe d’au moins 10 caractères et, au besoin, un motif. Un captcha [ALTCHA](https://altcha.org/) auto-hébergé (`vendor/altcha/`, licence MIT) confirme qu’il ne s’agit pas d’un robot. Aucun appel n’est fait à un service externe, et aucun témoin tiers n’est déposé.

Le mot de passe n’arrive jamais en clair. Le navigateur calcule PBKDF2-SHA256 (100 000 itérations, sel aléatoire de 16 octets) avec l’API Web Crypto. Le serveur ne conserve qu’un HMAC-SHA256 de ce résultat, poivré avec `PASSWORD_PEPPER` ou un secret dérivé. Ce partage laisse le calcul lourd hors du plafond de 10 ms de temps processeur du forfait gratuit.

La demande est enregistrée au statut `en_attente`. La personne ne peut pas ouvrir la démo tant qu’elle n’est pas approuvée. Si l’identifiant existe déjà, le message reste le même. Si `ADMIN_WEBHOOK_URL` est défini, une notification JSON part vers cette adresse avec le nom, le rôle et le lien `/admin`. Le mot de passe et le HMAC n’y figurent pas. Si les inscriptions sont fermées dans l’espace d’administration, l’onglet **Demander un compte** le dit clairement et le serveur refuse la demande.

Sans liaison D1, les demandes restent dans la mémoire de l’instance et un bandeau l’indique. Elles disparaissent au redémarrage.

### Secrets et base

Dans **Settings → Environment variables** du projet Pages :

| Variable | Rôle |
| --- | --- |
| `ADMIN_PASS` | Mot de passe de l’espace d’administration, distinct de `DEMO_PASS`. Sans lui, `/admin` répond 503. |
| `UNIRA_DB` | Liaison D1 nommée ainsi. Absente, le stockage est temporaire. |
| `SESSION_SECRET` | Secret des cookies de session. Facultatif : à défaut, il est dérivé de `DEMO_PASS`. |
| `PASSWORD_PEPPER` | Facultatif. Poivre du HMAC. Sinon, dérivé de `SESSION_SECRET` ou de `DEMO_PASS`. |
| `ALTCHA_SECRET` | Facultatif. Signature des défis. Sinon, dérivé de `SESSION_SECRET` ou de `DEMO_PASS`. |
| `ADMIN_WEBHOOK_URL` | Facultatif. Adresse qui reçoit l’avis d’une nouvelle demande. |

Les tables se créent toutes seules au premier usage. On peut aussi les appliquer explicitement, dans cet ordre :

```bash
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/comptes.sql
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/002_admin.sql
```

`NOM_DE_LA_BASE` est le nom de la base dans Wrangler. Dans Pages, la liaison doit s’appeler `UNIRA_DB`. `schema/002_admin.sql` est idempotent quand le Worker l’applique : les tables utilisent `IF NOT EXISTS`, et la colonne `derniere_connexion_le` n’est ajoutée que si elle manque. Sans D1, ou si la migration n’est pas encore appliquée, l’espace d’administration reste utilisable en repli mémoire.

### Espace d’administration

`/admin` est réservé à la personne responsable. Le mot de passe de démonstration n’y est pas accepté. Le cookie `unira_admin` est `HttpOnly`, `Secure`, `SameSite=Lax`, et limité au chemin `/admin`. `/approbation` redirige vers `/admin`.

Quatre volets :

- **Comptes** : approuver, refuser, révoquer, réactiver, et modifier le rôle (`visiteur`, `intervenant`, `organisme`). La date de dernière connexion est enregistrée à chaque connexion réussie.
- **Liens temporaires** : créer un lien signé (`?jeton=`) pour 2 h, 4 h, 24 h ou 7 jours, avec un libellé facultatif. Le secret n’est pas stocké. **Révoquer** l’invalide tout de suite. Les anciens liens sans identifiant `jti` restent valides jusqu’à leur expiration.
- **Journal** : demandes, connexions, liens et réglages. Jamais de mot de passe ni de jeton brut. Le journal est borné pour rester léger.
- **Réglages** : bandeau d’accueil, ouverture des demandes, affichage de la messagerie, des documents, des demandes d’accès et des formulaires. Un bouton rétablit les valeurs par défaut.

Le compte de démonstration partagé et les liens `?jeton=` continuent de fonctionner, y compris sans JavaScript pour le compte partagé.

## Publier

La démo est publiée par Cloudflare Pages, branché sur ce dépôt : chaque PR reçoit un aperçu et `main` est déployée. C’est là que `functions/_middleware.js` ferme la démo derrière une connexion. Il n’y a pas de publication GitHub Pages : elle servirait le site sans cette protection.

## Vérifier

```bash
node --test
```

Node 22 ou plus récent. Aucun paquet à installer.

## Licence

[GNU AGPL-3.0 ou ultérieure](LICENSE). Droits d’auteur : Azdak, 2026. Contact : [azdak-qc@proton.me](mailto:azdak-qc@proton.me).

Les polices et la charte reprise du Socle sont créditées dans [`THIRD_PARTY.md`](THIRD_PARTY.md).
