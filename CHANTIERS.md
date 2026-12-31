# Chantiers ouverts — unira

Fichier de passation entre IA (Claude Code, Codex, Cursor, OpenCode…). Détails dans les issues étiquetées `chantier`.

## Index
- [Hébergement de production hybride](https://github.com/azdak919/unira/issues/81)
- [Cycle de vie des comptes usagers](#cycle-de-vie-des-comptes-usagers) (PR #83)
- [Brouillons de courriel : du stockage de démo à l’API du serveur au Québec](#brouillons-de-courriel--du-stockage-de-démo-à-lapi-du-serveur-au-québec)
- [Courriel : fonctions reprises de Bulwark](#courriel--fonctions-reprises-de-bulwark)
- [Conformité Loi 25 et sécurité](#conformité-loi-25-et-sécurité) ([#89](https://github.com/azdak919/unira/issues/89))
- [Accès par module et journal des accès](#accès-par-module-et-journal-des-accès)
- [Espace intervenant, tiers et organisme : tout part d’un usager](#espace-intervenant-tiers-et-organisme--tout-part-dun-usager)
- [Module Notes (retiré)](#module-notes-retiré)
- [Téléphone de la démo (Web/PWA) et future appli officielle](docs/telephone-demo.md)
- [Gestionnaires de mots de passe](docs/gestionnaires.md)
- [Compte, double authentification et administrateur](docs/compte-2fa-admin.md)
- [Transcription des messages vocaux (serveur au Québec)](docs/transcription.md)
- [Lieux et carte en production](#lieux-et-carte-en-production) (et ce qui est propre à la démo)

## Règles de travail (obligatoires pour toute IA)
- Commits signés au nom de Charles Tison, avec l’identité git habituelle et `git commit -s`.
- Ajouter les fichiers un par un ; jamais `git add -A` ni `git add .`.
- Aucun force-push, aucune réécriture d’historique.
- Fusions en local avec `--no-ff`, puis poussée simple.
- Ne jamais fusionner si la CI est rouge.
- Ne jamais désactiver un test ni un flux de travail.
- Captures d’aperçu avant de fusionner une refonte visuelle.
- Ne rien présenter comme déjà en place s’il s’agit d’une cible (libellés « Cadre visé », « Horizon », « Cible de production »).
- Contenu juridique : sources officielles uniquement, jamais inventé.
- Secrets uniquement dans les secrets GitHub ou du serveur, jamais dans le code.
- Le nom Charles Tison peut figurer dans Unira (licences, pied de page, métadonnées). Le courriel personnel de l’auteur ne doit apparaître nulle part dans le site, les pages servies, les métadonnées publiques ou le répertoire publié. Il sert uniquement à signer les commits (identité git locale, pas dans les fichiers).
- Aucun dépôt rendu public sans l’accord du propriétaire.
- Ne pas toucher aux branches ou PR d’un autre agent en cours de travail.

## Tenir à jour
Quand un chantier avance ou se termine : cocher la liste de l’issue, fermer l’issue, et mettre à jour cet index dans le même PR.

## Hébergement de production hybride

> **Décision du 7 décembre 2026 :** tant qu’Unira reste une démo, le choix d’un hébergement réel n’est pas pertinent. Ce chantier reste ouvert comme cible, sans échéance ni travail prévu.

Issue : [#81](https://github.com/azdak919/unira/issues/81). Décision de Charles, 5 décembre 2026.

### Décision

Pour la production, Unira vise un modèle hybride :

- les données (dossiers, courriels, textos, brouillons, journaux d’accès) resteront sur un serveur au Québec, chez un fournisseur canadien (par exemple OVHcloud, centre de Beauharnois), avec du logiciel libre éprouvé ;
- Cloudflare restera devant, en forfait gratuit, uniquement comme façade : diffusion du site, cache des fichiers publics, protection contre les attaques par déni de service, pare-feu applicatif. Aucune donnée personnelle n’y sera conservée ; seulement du transit chiffré.

La raison est la résidence des données au Canada et la Loi 25, pas l’économie. Le logiciel libre évite toutefois les licences propriétaires, sans abaisser la barre de sécurité. La démo actuelle ([unira.le-radar.ca](https://unira.le-radar.ca)) reste entièrement sur Cloudflare Pages, avec les Functions et D1, jusqu’à la bascule de production.

### Schéma

```mermaid
flowchart LR
  P[Personnes et organismes] -->|Échanges chiffrés| CF[Cloudflare<br/>forfait gratuit]
  CF -->|Fichiers publics en cache<br/>Pare-feu et protection contre les attaques| APP[Application Unira<br/>serveur au Québec]
  APP --> PG[(PostgreSQL<br/>dossiers, brouillons,<br/>journaux d’accès)]
  APP --> MAIL[Stalwart<br/>courriel]
  PG --> SAV[Sauvegardes chiffrées<br/>hors site au Canada]
  MAIL --> SAV
```

### Composants libres visés

| Rôle | Logiciel visé | Notes |
| --- | --- | --- |
| Application | Unira (AGPL-3.0-or-later) | Aujourd’hui servie par Cloudflare Pages Functions pour la démo. En production, elle tournerait sur le serveur québécois. |
| Données de dossiers, comptes, journaux, brouillons | PostgreSQL | Logiciel libre éprouvé. Remplace D1 pour la production. |
| Courriel | Stalwart Mail Server, édition communautaire (AGPL-3.0) | Déjà retenu dans le README : SMTP, IMAP et JMAP ; l’interface reste celle d’Unira. À vérifier avant le déploiement : couverture des limites d’envoi par compte. |
| Système du serveur | Distribution GNU/Linux maintenue, à choisir | Mises à jour de sécurité à automatiser autant que possible. |
| Certificats | Let’s Encrypt ou équivalent libre | Chiffrement des échanges vers le serveur d’origine. |
| Sauvegardes | Outil libre à choisir (par ex. un outil de copie chiffrée vers un espace d’objets au Canada) | Chiffrées avant de quitter le serveur. Produit et offre : à confirmer. |
| Transcription des messages vocaux | whisper.cpp auto-hébergé (MIT) | Sur le serveur au Québec seulement. Jamais Workers AI ni un service américain. Voir [docs/transcription.md](docs/transcription.md). La démo garde des textes fictifs. |

Aucun logiciel propriétaire n’est prévu au cœur du système. Un choix de fournisseur d’hébergement (OVHcloud ou un autre fournisseur canadien) n’est pas un logiciel : il faudra le documenter dans l’EFVP et le contrat.

### Flux

1. La personne ouvre le site. Cloudflare sert les fichiers publics (mise en page, polices, scripts d’interface) depuis le cache, et bloque les attaques de masse.
2. Les pages et les actions authentifiées sont transmises, chiffrées, jusqu’au serveur québécois, qui exécute l’application.
3. L’application lit et écrit dans PostgreSQL (dossiers, brouillons, journaux) et dialogue avec Stalwart pour le courriel.
4. Les textos transactionnels, s’ils restent nécessaires, partent du serveur québécois vers le fournisseur de textos retenu (à documenter séparément dans l’EFVP).
5. La transcription d’un message vocal se fait sur ce même serveur, avec whisper.cpp, puis le texto correspondant (transcription et lien vers la boîte vocale) est enregistré au Québec.
6. Des sauvegardes chiffrées sont copiées hors site, toujours au Canada, selon un calendrier à définir.

### Chiffrement

- **En transit.** Entre la personne et Cloudflare, puis entre Cloudflare et le serveur d’origine, les échanges sont chiffrés (TLS, version minimale à figer au moment de l’installation). Le certificat d’origine est vérifié (mode « Full Strict » de Cloudflare, ou un tunnel équivalent).
- **Nuance à documenter dans l’EFVP.** Dans le modèle habituel, Cloudflare termine le chiffrement à son relais, puis le rétablit jusqu’au Québec. Les données ne sont pas conservées chez Cloudflare, mais elles transitent un instant dans la mémoire de ses relais. Ce point, et le fait que des relais puissent se trouver hors du Québec, doit figurer dans l’évaluation et le registre. Ce n’est pas une conclusion juridique : une personne compétente devra le revoir.
- **Au repos.** Disques du serveur chiffrés, base PostgreSQL chiffrée au repos (mécanisme exact à choisir à l’installation), sauvegardes chiffrées avec des clés que Cloudflare ne détient pas. Les clés de chiffrement des sauvegardes restent sous contrôle d’Unira, hors du serveur de production et hors de Cloudflare.

### Ce que Cloudflare voit, et ce qu’il ne voit pas

Cloudflare **peut voir**, le temps du transit : l’adresse IP de la personne, le nom d’hôte, les en-têtes nécessaires au relais, et — tant que le relais termine le TLS — le contenu de la requête. Il peut aussi conserver, selon les journaux activés, des métadonnées techniques (horaire, code de réponse, éventuellement l’adresse IP). Il faut n’activer que les journaux nécessaires, en fixer la durée, et les décrire dans l’EFVP.

Cloudflare **ne doit pas conserver** : le contenu des dossiers, courriels, textos, brouillons ou journaux d’accès. Le cache ne portera que des fichiers publics, jamais une page authentifiée ni une réponse contenant des renseignements personnels.

Cloudflare **ne doit pas exécuter** l’application de production ni héberger la base. C’est la différence avec la démo actuelle, où Pages Functions et D1 tournent chez Cloudflare.

### Sauvegardes et rétention

- Sauvegardes automatiques de PostgreSQL, de la configuration de Stalwart, et des boîtes courriel.
- Copie hors site au Canada (autre site ou autre fournisseur canadien), chiffrée avant le transfert.
- Durée de rétention : à définir avec l’EFVP et les obligations légales, puis à inscrire ici. Aucune durée n’est fixée pour le moment.
- Une restauration complète doit être testée avant l’ouverture de la production, puis à intervalle régulier (périodicité à définir). Un test non fait ne compte pas.

### Mises à jour

- Mises à jour de sécurité du système, de PostgreSQL, de Stalwart et de l’application, avec un journal de ce qui a été appliqué.
- Fenêtre et procédure de retour arrière à documenter avant la bascule.
- Veille sur les avis de sécurité des composants retenus.

### Surveillance

À mettre en place avant la bascule, avec des outils libres à choisir : disponibilité du site et du courriel, espace disque, échec d’une sauvegarde, expiration des certificats, file d’envoi des courriels, tentatives d’accès anormales. Les journaux de surveillance ne doivent pas recopier le contenu des dossiers. Les alertes partent vers l’équipe technique d’Unira, pas vers un outil qui conserverait des renseignements personnels hors du Canada sans que l’EFVP l’ait prévu.

### Plan de reprise

- Objectifs de temps de rétablissement et de perte de données maximale : à définir (aucune valeur n’est inventée ici).
- Procédure écrite : rétablir le serveur, restaurer la dernière sauvegarde vérifiée, contrôler le courriel, rouvrir Cloudflare vers l’origine.
- Un exercice de reprise précède la production.

### Loi 25

Avant d’ouvrir la production sur ce modèle, Unira doit notamment :

- rédiger (ou mettre à jour) l’évaluation des facteurs relatifs à la vie privée, en y traitant le transit par Cloudflare, le fournisseur d’hébergement au Québec, le lieu des sauvegardes, et tout fournisseur de textos ;
- tenir le registre des communications de renseignements personnels ;
- encadrer par contrat le fournisseur d’hébergement et, le cas échéant, Cloudflare, selon les exigences applicables ;
- limiter les données au nécessaire, journaliser les accès, et permettre le consentement et son retrait, déjà visés par la page d’accueil.

Les textes officiels à consulter : [Loi 25, principaux changements (CAI)](https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25). Ce fichier ne remplace pas un avis juridique.

### Étapes de migration depuis la démo

La démo reste sur Cloudflare jusqu’à nouvel ordre. Rien de ce qui suit n’est encore fait.

La version Web et PWA mobile actuelle est la démo, pas la future appli officielle (native). On en garde le comportement, y compris les limites d’audio : le haut-parleur monte seulement le volume (pas de bascule écouteur/haut-parleur matériel), et l’audio se débloque au premier toucher. L’appli officielle devra gérer la vraie sortie audio d’appel. Détail : [docs/telephone-demo.md](docs/telephone-demo.md).

1. Choisir le fournisseur et l’offre, en confirmant le centre de données au Québec.
2. Provisionner le serveur, le durcir, installer PostgreSQL, Stalwart et l’application.
3. Décrire le schéma PostgreSQL et le plan de passage depuis D1 (comptes, réglages, journaux, signalements, liens temporaires, pièces). L’espace d’administration est suivi dans [docs/migration-administration.md](docs/migration-administration.md).
4. Mettre en place le chiffrement, les sauvegardes et un test de restauration.
5. Brancher Cloudflare devant (cache public, pare-feu, protection contre les attaques), sans y laisser tourner l’application ni la base de production.
6. Faire une période de double marche, limitée et contrôlée, puis basculer le nom de production vers cette origine.
7. Couper D1 et les Pages Functions pour la production. La démo peut continuer à vivre sur Cloudflare, avec des données fictives.

### Risques

- **Transit hors Québec.** Voir la nuance TLS ci-dessus : à traiter dans l’EFVP, pas à ignorer.
- **Cache trop large.** Un mauvais réglage pourrait mettre en cache une page personnelle. Le cache doit être limité aux fichiers publics, avec des essais de contrôle.
- **Charge d’exploitation.** Un serveur à nous demande des mises à jour, des sauvegardes et une astreinte. Ce coût humain doit être prévu ; il ne doit pas conduire à relâcher la sécurité.
- **Courriel.** La réputation d’envoi (listes antipourriel, authentification des domaines) se construit ; à planifier avant d’ouvrir les boîtes.
- **Migration D1 vers PostgreSQL.** Les schémas diffèrent ; un plan de copie et de vérification est nécessaire, même si la démo ne contient que des données fictives.
- **Dépendance à un fournisseur d’hébergement.** Le choix d’une pile libre (PostgreSQL, Stalwart, Unira) vise à pouvoir changer de fournisseur canadien sans tout réécrire.

### Coûts à estimer

Aucun montant n’est inscrit ici : les tarifs changent, et ils doivent être lus à la source au moment de la commande.

| Poste | Source à consulter | Statut |
| --- | --- | --- |
| Serveur au Québec (VPS ou nuage public) | [Tarifs VPS OVHcloud Canada](https://www.ovhcloud.com/fr-ca/vps/) et [nuage public OVHcloud Canada](https://www.ovhcloud.com/fr-ca/public-cloud/) ; équivalent chez un autre fournisseur canadien si retenu | À vérifier, en confirmant le centre de Beauharnois ou un autre centre au Québec |
| Espace de sauvegarde hors site au Canada | Offre d’objets ou d’archives du même fournisseur, ou d’un second fournisseur canadien | À vérifier |
| Nom de domaine et courriel (authentification des domaines) | Registraire et documentation du serveur de courriel | À vérifier |
| Cloudflare, forfait gratuit | [Forfaits Cloudflare](https://www.cloudflare.com/plans/) et documentation du forfait gratuit | À vérifier : le modèle visé doit tenir dans le forfait gratuit ; un passage au payant n’est pas décidé |
| Logiciel (Unira, PostgreSQL, Stalwart communautaire, certificats Let’s Encrypt) | Licences de chaque projet | Pas de licence propriétaire prévue au cœur du système ; à confirmer pour l’édition de Stalwart réellement installée |
| Temps d’exploitation (mises à jour, surveillance, reprises) | Estimation interne, à faire avant la bascule | À évaluer : c’est souvent le vrai coût |

## Cycle de vie des comptes usagers

**Fait (démo)**

- **États** : Actif, En pause, Désactivé, Archivé. La logique est dans `js/cycle-vie.js`, un module pur et testé (`etapeCycleVie(compte, maintenant, reglages)`, `transitionsAFaire`, `appliquerTransition`, `poserPause`, `leverPause`, `restaurerCycle`). L’orchestration (permissions, destinataires, avis) est dans `js/store.js` (`evaluerCycleVie`, `restaurerCompte`, `mettreEnPause`, `reprendreCompte`).
- **Activité** : toute connexion de l’usager, toute action d’un intervenant ou du personnel actif au dossier, tout rendez-vous passé et toute note de suivi remettent le compteur à zéro. Une date future ne compte pas.
- **Délais par défaut**, réglables par l’administration Unira, par organisme (volet Réglages, « Inactivité des comptes ») :
  - rappel à l’équipe active 30 jours avant la désactivation ;
  - désactivation après 180 jours sans aucune activité ;
  - archivage 12 mois après la désactivation.
  Bornes : rappel de 7 à 90 jours, désactivation de 60 à 730 jours, archivage de 3 à 60 mois.
- **Pause** (hospitalisation, thérapie, détention ou autre, motif et fin prévue facultatifs) : posée par un intervenant actif au dossier ou le personnel actif de l’organisme. Elle gèle le décompte et ne suspend pas le numéro. Elle se lève d’un geste, à la date prévue ou à la première connexion de l’usager. Le décompte repart de la date de reprise.
- **Désactivation** : sessions révoquées, numéro, textos et courriel suspendus, messages entrants gardés en file, données conservées chiffrées, connexion bloquée. L’espace usager n’offre plus que « Retrouver mon accès ».
- **Restauration** tant que le compte n’est pas archivé : en un geste par un intervenant actif au dossier ou le personnel actif de l’organisme, ou quand un intervenant actif au dossier rétablit l’accès après avoir vérifié l’identité en personne (inscrit au journal, visible par l’usager). Depuis l’archive, une personne de la coordination de l’organisme confirme avec son code.
- **Archivage** : dossier en lecture seule, `facturable=false` et `finFacturation` dans le modèle, compteur « Comptes facturés » des réglages. Une restauration depuis l’archive remet `facturable=true` et une nouvelle `debutFacturation`.
- **Numéro à l’archivage : en réserve, jamais réattribué.** C’est le choix prudent : des organismes, des proches ou des services publics peuvent encore écrire ou appeler ce numéro, et un nouveau titulaire recevrait leurs messages. Une restauration rend le même numéro. La réserve est portée par la coopérative et n’est pas facturée à l’organisme.
- **Journal d’audit** : chaque transition (rappel, pause, reprise, désactivation, archivage, restauration) est notée dans `cycleVie.journal`, avec la date, l’auteur et le détail. Les gestes de l’équipe vont aussi au journal des accès du dossier.
- **Avis par courriel** à chaque étape (rappel, désactivation, archivage, restauration) à toute l’équipe intervenue au dossier qui a encore un statut actif : emploi actif, et accès valide et non expiré (désignation sur un accès du dossier, ou membre de l’organisme créateur). Les anciens employés ne reçoivent rien. S’il ne reste personne, le personnel actif de l’organisme créateur reçoit l’avis. Un rattrapage de plusieurs échéances n’envoie que le dernier avis. Dans la démo, aucun courriel ne part : l’avis est mis en file dans le dossier (« Avis envoyés ») et s’ouvre comme un courriel, derrière l’interface `creerEnvoyeurDemo().envoyer(compte, avis)`.
- **Inscription** : après « Créer l’usager », l’étape « Personne de confiance » (nom, téléphone ou courriel) avec « Plus tard ». Elle s’ajoute ou se change ensuite dans la zone Compte du dossier. Le compte garde `organismeCreateur` et `creePar`.
- **Repli pour retrouver l’accès** (`ordreRepliRecuperation`) : personne de confiance, puis intervenants actifs au dossier, puis personnel actif de l’organisme créateur, puis de `relais.organisme` s’il diffère.
- **Planification (démo)** : évaluation au chargement de la page, au retour sur l’onglet et toutes les heures, et un workflow GitHub Actions planifié une fois par jour (`.github/workflows/cycle-vie.yml`, `scripts/cycle-vie-quotidien.mjs`) qui évalue le scénario fictif et publie un rapport sans adresse.
- **Stockage de démo** : version 15, avec la migration `migrerV14versV15` (une visite enregistrée en version 14 garde tout).

**À brancher en production** (cible : l’hébergement hybride ci-dessus ; Cloudflare reste une façade sans données personnelles)

- **Tâche planifiée** : une minuterie quotidienne sur le serveur au Québec (cron ou minuterie systemd) appelle `evaluerCycleVie` sur les comptes dans PostgreSQL et écrit le résultat dans la même transaction que le journal d’audit. Tant que la démo reste sur Cloudflare Pages, qui n’a pas de déclencheur cron, le workflow GitHub Actions quotidien et l’évaluation au chargement en tiennent lieu. Un Worker cron gratuit serait possible, mais il ferait passer des données de dossier par Cloudflare, ce que la décision d’hébergement écarte.
- **Envoi des avis** : remplacer l’envoyeur de démo par un envoyeur SMTP vers Stalwart, sur le serveur. Les avis restent en file dans PostgreSQL tant que l’envoi échoue. Aucun service payant, aucune donnée personnelle stockée chez Cloudflare.
- **Révocation des sessions** : supprimer les sessions du compte et refuser la connexion tant que `cycleVie.etat` vaut `desactive` ou `archive`, sauf par la récupération d’accès.
- **Chiffrement** : dans la démo, les données restent dans le navigateur, et « chiffrées » n’est qu’un état du modèle. En production : chiffrement au repos du serveur et des sauvegardes, plus une clé par compte, mise de côté à la désactivation et réactivée à la restauration.
- **Numéro et textos** : suspendre la ligne chez le fournisseur et mettre les textos entrants en file, puis mettre la ligne en réserve à l’archivage.
- **Facturation** : le calcul de facturation n’existe pas encore. Il devra lire `facturable` et `finFacturation`.
- **Réglages par organisme** : dans la démo, ils sont gardés dans ce navigateur (`unira-demo-cycle-vie`). Il faudra les mettre dans PostgreSQL, avec la table des organismes.

## Brouillons de courriel : du stockage de démo à l’API du serveur au Québec

Rien de ceci n’est encore créé sur le serveur au Québec : aucune table ni route n’existe pour ce point, la démo tourne sans. Le courriel mobile (PR « Courriel mobile ») ne fait que préparer l’interface de stockage. Conformément à l’hébergement hybride, les brouillons de production iront dans PostgreSQL, sur le serveur au Québec. Cloudflare reste une façade : aucun Worker, aucune base D1, aucune donnée personnelle conservée chez Cloudflare.

**Fait (démo)**

Tout le code passe par une interface, `js/brouillons-store.js` (`creerBrouillonsStore`) :

| Opération | Rôle |
| --- | --- |
| `enregistrer(champs, moment)` | crée ou met à jour le même brouillon (identifiant stable) ; un brouillon vide est retiré |
| `lire(id)`, `lister()` | lecture |
| `supprimer(id)`, `restaurer(brouillon)` | suppression et « Annuler » |
| `enAttente()`, `synchroniser(envoyer)` | journal des écritures à envoyer, envoi groupé |
| `fusionner(locaux, distants)` | « dernière écriture gagne » par `modifieLe` |
| `effacerLocal()` | efface la copie locale (déconnexion) |

En démo, le stockage est celui des données de la démo (`personne.brouillons`, `sessionStorage` dans un navigateur, `localStorage` dans l’application installée). Le journal local est sous la clé `unira-brouillons-courriel`, effacée avec les autres clés personnelles (`CLES_PERSONNELLES`, sortie rapide, page de connexion). `synchroniser(null)` ne fait rien : il n’y a pas de serveur.

**« Toujours là ? » (décision du 6 décembre 2026)** : la boîte dit seulement « Votre session va bientôt se fermer. », avec un seul bouton « Je suis là » ; ni secondes, ni décompte, ni mention du texte effacé. Délai de réponse : 30 s (WCAG 2.2.1 en exige au moins 20). Le délai d’inactivité avant l’avertissement ne change pas. Le texte en cours passe par les brouillons existants (`test/session-brouillons-reprise.test.js`) : repris après la fermeture dans l’application installée, effacé dans un navigateur. À couvrir plus tard, sans stockage improvisé : les réponses du parcours, les contacts, les rappels et les formulaires de consentement n’ont pas de brouillon.

**Cible de production**

1. **Copie locale immédiate** après une pause de saisie d’environ 1 s (`DELAI_ENREGISTREMENT_MS`) : IndexedDB en production (même interface, remplace `stockage`).
2. **Envoi groupé** au serveur toutes les 10 à 15 s (`CADENCE_SYNCHRO_MS`, 12 s) quand il y a des écritures en attente, et tout de suite à `pagehide` et `visibilitychange` (page cachée). Un seul appel porte tous les brouillons modifiés et toutes les suppressions.
3. **Identifiant stable** par brouillon (`brouillon-…`, créé à la première frappe), **horodatage** `modifieLe` (millisecondes) à chaque écriture.
4. **Dernière écriture gagne** : le serveur n’accepte une écriture que si son `modifieLe` est plus récent que celui qu’il a. À égalité, il garde la version qu’il a. Le client applique la même règle à la lecture (`fusionner`).
5. **Déconnexion** : dernier envoi groupé, puis la copie locale est effacée, journal compris (téléphone partagé). Couvert par `test/brouillons-store.test.js`.

**Cible de production : branchement (serveur au Québec)**

- **API** sur le serveur au Québec, derrière la session existante :
  - `POST /api/brouillons/lot` : `{ brouillons: [...], supprimes: [{ id, modifieLe }] }` ; réponse : les versions retenues ;
  - `GET /api/brouillons?depuis=<modifieLe>` : lecture au démarrage et à la reprise d’un autre appareil.
- **PostgreSQL** : une table `brouillons_courriel` (`id` texte clé primaire, `personne_id`, `modifie_le` entier, `supprime` booléen, `iv`, `chiffre`), un index sur (`personne_id`, `modifie_le`). Écriture par `INSERT … ON CONFLICT (id) DO UPDATE … WHERE EXCLUDED.modifie_le > brouillons_courriel.modifie_le`. Les suppressions restent comme pierres tombales 30 jours, puis un nettoyage planifié (cron ou minuterie systemd, sur le même serveur) les retire.
- **Chiffrement des brouillons** : destinataire, objet et corps sont chiffrés sur le serveur au Québec (AES-GCM 256) avant d’aller dans PostgreSQL. La clé de chaque personne est dérivée (HKDF) d’un secret du serveur (`BROUILLONS_CLE`) et de l’identifiant de la personne ; un identifiant de version de clé accompagne chaque ligne pour permettre la rotation. PostgreSQL ne voit que `id`, `personne_id`, `modifie_le`, `supprime`. Le journal local d’IndexedDB n’est pas chiffré : c’est la raison de l’effacement à la déconnexion.
- **Aucune ressource n’est créée** tant que ce chantier n’est pas lancé : ni table, ni secret, ni minuterie.
- Les appels transitent chiffrés par Cloudflare, comme les autres actions authentifiées. Cloudflare ne conserve pas les brouillons et n’exécute pas l’API.

**Cible de production : si l’envoi échoue**

Si le serveur refuse ou ne répond pas, le client garde la copie locale et réessaie au prochain envoi (le journal n’est vidé qu’après une réponse réussie).

## Courriel : fonctions reprises de Bulwark

Décision du 10 décembre 2026 : l’interface du courriel reste celle d’Unira. On reprend de [Bulwark Webmail](https://github.com/bulwarkmail/webmail) (AGPL-3.0, client JMAP fait pour Stalwart) la logique JMAP et la liste de fonctions, pas son interface React. Le code repris garde son avis de licence et son auteur.

**Fait** : dossiers perso (créer, renommer, supprimer, glisser), déplacer, non lus, brouillons, corbeille et restauration, répondre, transférer, signature, recherche, pièces jointes (PDF), limites d’envoi, fils, **drapeau de suivi avec date** (dossier « À suivre », échéance dans l’agenda de l’usager, jamais montrée à l’intervenant ; en JMAP : mot-clé `$flagged`, la date reste chez Unira).

**À reprendre, par ordre d’utilité pour les usagers** :
1. Oubli de pièce jointe : avertir quand le texte parle d’une pièce jointe et qu’il n’y en a pas.
2. Envoi sans objet : demander avant d’envoyer au lieu de refuser.
3. Répondre à tous, Cc et Cci.
4. Délai d’annulation de l’envoi (quelques secondes pour reprendre un courriel).
5. Sélection de plusieurs courriels (supprimer, déplacer, marquer lus).
6. Imprimer un courriel.
7. Se désabonner en un clic (RFC 2369).
8. Indésirables : dossier et « Ce n’est pas un indésirable ».
9. Envoi programmé, réponse d’absence, filtres Sieve : plus tard, au passage à Stalwart.

## Conformité Loi 25 et sécurité

Issue : [#89](https://github.com/azdak919/unira/issues/89). Audit du 5 décembre 2026, décisions de Charles du 6 décembre 2026. Ce n’est pas un avis juridique.

### Où lire

- [docs/audit-vie-privee.md](docs/audit-vie-privee.md) : tableau des constats (statut, gravité, source officielle).
- [docs/efvp-brouillon.md](docs/efvp-brouillon.md) : brouillon d’EFVP **à valider** par le responsable ; contient le gabarit du registre des incidents.
- [docs/juridique/](docs/juridique/) : brouillons **à valider** : [politique de confidentialité](docs/juridique/politique-confidentialite.md) et [conditions d’utilisation](docs/juridique/conditions-utilisation.md) (publiées en brouillon à `/confidentialite/` et `/conditions/`, générées par `node scripts/generer-pages-legales.mjs`), [gouvernance des renseignements personnels](docs/juridique/politique-gouvernance-rp.md), [gestion des incidents](docs/juridique/politique-incidents.md), [registre des incidents](docs/juridique/registre-incidents.md).

### Fait

- En-têtes de sécurité de toutes les réponses : CSP applicative sans hôte tiers, avec empreintes des scripts en ligne calculées à la volée ; `Referrer-Policy: no-referrer` ; HSTS d’un an sans `includeSubDomains` ; `Permissions-Policy` ; `Access-Control-Allow-Origin` retiré.
- Contrôle en CI : `test/en-tetes-securite.test.js` et `e2e/en-tetes.mjs` (zéro violation de CSP, zéro requête vers un autre hôte, après connexion, côté usager et côté intervenant).
- Constaté conforme : aucune police ni aucun script tiers, aucun outil d’analyse, aucun secret dans le dépôt.
- Décisions du 6 décembre 2026 appliquées : 14 ans et plus (date de naissance de l’usager, case « J’ai 14 ans ou plus » de l’intervenant, refus côté serveur) ; formulaire public gardé, sans bloc d’avis dans le formulaire — l’art. 8 passe par le lien « Confidentialité » du pied vers `/confidentialite/` (à valider par une personne juriste). Contrôle : `e2e/avis-age-confidentialite.mjs` (CI) et `test/documents-juridiques.test.js`.

### Reste (voir la liste à cocher de l’issue)

- Décision de Charles : désigner le responsable de la protection des renseignements personnels (art. 3.1) ; chaque document a un champ **[À COMPLÉTER]**, puis publier son titre et ses coordonnées.
- Documents à faire valider par une personne juriste, puis à faire approuver par le responsable : politique de confidentialité, conditions, gouvernance, incidents, registre ; à compléter : nom de l’entité, emplacements réels de Cloudflare D1 et de Resend, durées de conservation, délais internes d’incident, loi applicable et tribunaux. Retirer le bandeau « Brouillon à valider » des pages publiques une fois validées.
- EFVP et ententes écrites avec les fournisseurs (art. 17).
- À la bascule de production : RLS PostgreSQL, Argon2id, jeton hors de l’adresse, réglages Cloudflare à vérifier, analyse de secrets, stockage des signalements au Québec.

### Règles qui découlent de l’audit

- Aucun hôte tiers dans la CSP : tout composant s’auto-héberge dans `vendor/` ou `fonts/`.
- Toute nouvelle page HTML avec un script en ligne reste couverte par l’empreinte calculée ; ne pas ajouter `unsafe-inline` aux scripts.
- Ne jamais ajouter d’analytique, d’enregistrement de session ni de service tiers sans EFVP préalable (art. 3.3 et 17).
- Toute nouvelle collecte de renseignements ou tout nouveau fournisseur : mettre à jour `docs/juridique/politique-confidentialite.md` et relancer `node scripts/generer-pages-legales.mjs` (un test échoue sinon).

## Accès par module et journal des accès

Détails et références : [docs/journal-acces.md](docs/journal-acces.md).

### Fait (démo)

- Un accès vient d’un intervenant nommé (nom, rôle, organisme) et couvre un ou plusieurs des sept modules de la navigation : Courriel, Messagerie texte, Téléphone et boîte vocale, Coffre-fort, Courrier, Agenda, Démarches. L’intervenant choisit les modules en faisant la demande.
- L’option « Équipe de [organisme] » est cochée par défaut ; l’usager la change à l’acceptation et peut la retirer plus tard. Le demandeur reste le responsable nommé.
- Le moteur (`js/acces-modules.js`) ne laisse voir à un intervenant que les modules accordés ; les écrans de l’intervenant passent par lui.
- Journal des accès de l’usager (`js/journal-acces.js`) : chronologique inverse, filtrable, chaîné par empreintes SHA-256, entrées figées, accès inhabituels marqués. Test de détection d’altération : `test/journal-acces.test.js`.
- Stockage de démo en version 16, avec migration depuis 14 et 15.
- Durée des accès (décision de Charles, 6 décembre 2026) : aucun accès n’est illimité. Durées : 7 jours, 30 jours, 90 jours, 6 mois, 1 an (maximum, vérifié par le magasin de données de la démo, comme la signature). `normaliserDureesAcces` ramène à un an au plus les accès existants, à chaque lecture du stockage, sans toucher à l’historique.
- Renouvellement par étapes : 30 jours puis 7 jours avant la fin, un message d’Unira arrive dans le Courriel de l’usager (jamais dans un courriel externe), avec le lien `#/membre/acces/renouveler/…`. L’usager choisit la durée (un an au plus) puis signe à nouveau, par l’écran de signature du premier consentement : nouvelle entrée signée, datée, journalisée ; l’ancienne reste dans l’historique. Passé la date de fin, le lien ne renouvelle plus : seul un intervenant en emploi, lié au dossier, relance par « Demander un consentement » (jamais « déjà donné de vive voix »). Aucun renouvellement d’un clic.
- Démarches modifiables par l’équipe (décision de Charles, 6 décembre 2026) : un intervenant, un tiers ou l’organisme dont l’accès actif couvre le module Démarches coche et décoche une étape ; ajoute, renomme, réordonne et retire une étape ; change l’échéance et l’état ; ajoute et retire une démarche (`js/store.js`, qui vérifie l’accès comme la lecture et refuse sinon). Chaque changement ajoute une entrée « Modification » au journal de l’usager (qui, quoi, quand, module Démarches) et laisse sur la démarche la trace « Modifié par… ». Les documents liés et leurs mentions de confidentialité (« reste privé chez… ») ne sont jamais modifiables par l’équipe. « En attente d’un organisme » reste tant que toutes les étapes ne sont pas faites.
- Démarches de l’usager (décision de Charles, 6 décembre 2026) : l’usager ne modifie pas ses démarches ; il coche et décoche seulement ses étapes, sur sa page Démarches (`md-checkbox`, mêmes cibles tactiles que le reste de l’appli). Le reste demeure en lecture seule (pas d’ajout, de renommage, de suppression, ni de changement d’état ou d’échéance). Un cochage est inscrit au journal (« Étape cochée » ou « Étape décochée », par l’usager) ; l’équipe le voit sur la carte, avec la même trace. La trace désigne l’organisme en phrase (`aLOrganisme`). Les grilles de cartes semblables (Démarches, Parcours, Accès, liste des usagers) s’emboîtent en maçonnerie, sans trou, en conservant l’ordre de lecture. Test : `test/demarches-intervenant.test.js`, `test/maconnerie.test.js` ; navigateur : `node e2e/demarches-intervenant.mjs`.
- Tâche planifiée gratuite : `evaluerEcheancesAcces` (expiration et rappels, idempotente) tourne au chargement, au retour sur l’onglet et toutes les heures, comme le cycle de vie des comptes, et dans `scripts/cycle-vie-quotidien.mjs` (flux de travail GitHub gratuit). En production : la même fonction dans la tâche planifiée du serveur au Québec. Aucun Cron Trigger Cloudflare, aucun coût.

### Cible de production (pas encore en place)

- Le journal de la démo s’écrit dans le navigateur. En production, l’écriture se fait côté serveur, au Québec, à chaque lecture, dans une table où l’application ne peut qu’ajouter (aucun `UPDATE` ni `DELETE` pour le rôle applicatif), et l’empreinte de la dernière entrée est ancrée hors de la base (la chaîne seule ne révèle pas le retrait des dernières entrées).
- Heures : la démo inscrit l’heure locale ; la production inscrira aussi l’heure UTC.
- Exportation du journal pour l’usager, durée de conservation à fixer et à faire valider.



## Module Notes (retiré)

Décision de Charles, 6 décembre 2026 : le module Notes est retiré de l’interface, pour les usagers et pour les intervenants. Il prêtait à confusion.

Les données déjà enregistrées (notes du scénario de démo, demandes et notifications liées, entrées de journal) sont conservées. Il n’existait pas de table D1 ni de route d’API pour ce module : tout vivait dans le navigateur. Aucune migration destructive n’a été faite. Le code d’interface, les entrées de menu, les brouillons de saisie et les cases d’accès « Notes » sont retirés. Un ancien lien `#/membre/notes` ou `#/intervenant/notes` renvoie à l’accueil ou aux usagers.

Décision de Charles, 6 décembre 2026 : la « Note d’accueil » d’une fiche usager est retirée (l’usager ne la voyait pas). Les données déjà enregistrées restent lisibles ; aucune migration destructive. Les annotations d’une démarche du parcours, et les fonctions `noter*` du journal (consigner une entrée) ne font pas partie du module Notes et restent en place.

## Compte, double authentification et administrateur
Voir [docs/compte-2fa-admin.md](docs/compte-2fa-admin.md).
- En place : demande de compte par étapes (double authentification en dernier, Ente Auth proposée comme application libre), Gérer votre compte (courriel, mot de passe, activité), TOTP obligatoire hors usager, codes de secours, rôle d’administrateur, avis de demande par courriel (API REST, gratuit si le domaine est dans Cloudflare), confirmation du courriel par lien (tous sauf usager ; approbation bloquée sans confirmation), changement de courriel appliqué au clic sur le lien avec avis à l’ancienne adresse.
- Mode démo de l’envoi : aucun fournisseur n’est configuré sur la démo, les liens de confirmation ne sont visibles que dans l’administration. Activer l’envoi réel : `RESEND_API_KEY` + `COURRIEL_EXPEDITEUR` (domaine vérifié chez Resend), ou Cloudflare Email Sending sur un domaine dont la zone est dans Cloudflare.
- Pas encore : invalidation du témoin d’appareil du NIP au changement de mot de passe. Suivi dans [#89](https://github.com/azdak919/unira/issues/89).
- Le domaine `le-radar.ca` n’est pas dans Cloudflare : l’envoi gratuit par Cloudflare demande une zone Cloudflare (autre domaine) ; sinon `RESEND_API_KEY`.

## Espace intervenant, tiers et organisme : tout part d’un usager

Décision de Charles, 6 décembre 2026 : pour les rôles intervenant, tiers et organisme (même espace), rien d’un dossier ne s’affiche sans usager choisi, pour ne pas se perdre ni mélanger les dossiers.

- L’usager actif est dans l’adresse : `#/intervenant/personnes/<id>[/agenda|/papiers/<onglet>|/demarches|/parcours|/acces|/ressources|/perte]`.
- Sans usager : la liste des usagers, Formulaires et Support (menu de l’organisme). Les anciennes adresses d’un module (`#/intervenant/agenda`, `/acces`, `/papiers`…) ramènent à la liste.
- Avec un usager : le nom reste dans l’en-tête (bandeau avec « Changer d’usager »), le menu du dossier forme un groupe à son nom et n’affiche que les modules que cet usager a partagés.
- Règle d’accès : `js/dossier-usager.js` (`lectureDossier`, `entreesDossier`, `actionDansLeDossier`), sur le moteur `js/acces-modules.js`. Tout appel serveur futur qui lit un dossier doit passer par `lectureDossier` et refuser une action visant un autre usager que celui de la requête.
- Vues transversales gardées : Support (file de billets de l’organisme, nom de l’usager sur chaque billet). L’agenda commun de l’intervenant n’existe plus.
- Test navigateur : `node e2e/dossier-usager.mjs`.

## Visioconférence de la démo (après la réinitialisation du quota)

Demande de Charles, 7 décembre 2026, 14 h 45–14 h 46. Pas commencée : la salle d’attente actuelle (`dialog#visio`) est une maquette sans caméra réelle.

- Salle d’attente simple, côté usager : aperçu caméra réel (`getUserMedia`), barre de niveau du micro qui bouge quand on parle, deux gros boutons (Micro, Caméra), un seul gros bouton « Rejoindre ». Appareils choisis automatiquement ; « Changer d’appareil » discret, seulement s’il y en a plusieurs. Pas de bouton « Tester le son » séparé.
- Rencontre, côté usager : trois gros boutons seulement, Micro, Caméra, Quitter (rouge). Pas de partage d’écran ni de conversation écrite pour l’usager ; ces options peuvent exister côté intervenant.
- Mots très simples, sans jargon. Permission refusée ou aucun appareil : une phrase, bouton « Réessayer » et « Appeler plutôt » si un numéro existe. Un seul écran à la fois. Doit marcher sur Pixel 9 (Chrome) et sur ordinateur.
- Plateforme : comparer brièvement Jitsi Meet (Apache 2.0) aux autres options libres. Si service externe, l’ajouter à « Où sont les données » avec son pays vérifié, CSP au strict minimum, test des domaines. Sinon salle locale crédible. Gratuit seulement.
- Charger la visio seulement à la demande. Tests e2e avec faux périphériques Chromium (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`). Captures dans `agenda/visio/`.

## Lot démo réduit (7 décembre 2026) : à faire après la réinitialisation du quota

Arrêtés par Charles le 7 décembre à 15 h 47 pour économiser le quota. Rien de ceci n’est commencé dans le lot démo, sauf la branche `securite/appareils-nip` (2FA/NIP), poussée mais sans PR.

- **Double authentification, NIP, registre des appareils, courriel de nouvel appareil, journal d’audit** (branche `securite/appareils-nip`, 26 tests unitaires) : à relire, ouvrir la PR et fusionner.
- **Réécriture du 211 avec vérification des faits** (repas par ressource, texte original du 211 repliable côté intervenant).
- **Import des autres catégories du 211.**
- **Filtres par besoin** des Ressources (deux niveaux, nombre de résultats, « Tout effacer »).
- **Banc d’essai des plateformes de référence** et variantes de filtres.
- **« Près de moi »** (géolocalisation après un toucher, distance locale).
- **« À faire » modifiable** dans le dossier intervenant.
- **Autres points du lot 7** non repris dans le lot réduit.
- **Bloc usager de l’intervenant** : ordre demandé (Dossier, Agenda, Courrier et documents, Démarches, Parcours, Accès), Ressources hors du bloc, « Perte ou vol » comme action du Dossier.
- **Boutons « Appeler »** : les fiches 211 et « Appeler le 211 » ouvrent le Téléphone d’Unira ; vérifier les autres boutons « Appeler » de l’application.

## Numériser un document avec le téléphone

**Exigence pour la version officielle (hors démo), demandée par Charles le 13 déc. 2026 :** aucune mention « spécimen », « données fictives » ni filigrane de démonstration sur les pièces des personnes. Dans la démo, ces marques ne vont que sur les spécimens fictifs (`js/specimens.js`) ; une vraie pièce, téléversée ou numérisée, s’affiche telle quelle (`ficheNeutre`, test « une vraie pièce… ne porte jamais le filigrane »). À la bascule, les spécimens fictifs et leur bandeau sont retirés du logiciel, pas seulement cachés.

**Copie remise par Unira (13 déc. 2026, choix de Charles) :** une vraie pièce ne sort jamais nue. « Imprimer » ou « Télécharger » demande d’abord le destinataire (obligatoire) et l’usage (facultatif), puis produit une seule page A4 : recto et verso avec, en filigrane, « Copie remise à … le … — Unira », et un pied de page qui dit « Copie. Ne remplace pas la pièce originale. Unira ne vérifie pas la pièce elle-même. » (`js/copie-remise.js`, canvas, rien n’est envoyé). Chaque copie est notée dans l’historique du document (à qui, pour quoi, quand). Un intervenant peut cocher « J’ai vu l’original » : la copie l’indique avec le nom de l’organisme et la date. Idée reprise de la pratique recommandée contre l’usurpation d’identité (FiligraneFacile, État français), sans code repris. Plus tard, si les organismes le demandent : code QR vérifiable (signature du serveur, durée limitée, révocation dans Accès), sans copie de la pièce sur le serveur.

**Lecture de la date d’expiration (13 déc. 2026, Charles s’en remet aux bonnes pratiques) :** Tesseract.js (Apache-2.0, `vendor/tesseract/7.0.0`) lit une pièce d’identité **dans l’appareil de la personne** : page du téléphone, photo prise dans l’application, image choisie sur l’ordinateur. Le moteur tourne dans un worker à sa propre CSP (`POLITIQUE_LECTEUR`) ; la CSP de l’application reste sans `'wasm-unsafe-eval'`. Règle (`js/lecture-carte.js`), au nom de la mission (plateforme de dernier recours : transparence et sécurité d’abord ; Loi 25 : le nécessaire seulement) :
- **lu** : la date d’expiration, pour rappeler le renouvellement ; proposée dans le champ, jamais enregistrée sans que la personne dépose ;
- **jamais lu ni gardé** : numéro d’assurance maladie, NAS, numéro de permis, nom, date de naissance, adresse, visage, signature ; le texte reconnu n’existe qu’en mémoire, n’est ni envoyé, ni journalisé, ni mis en cache ;
- la personne voit chaque fois ce qui est lu et ce qui ne l’est pas (« Seule la date d’expiration est lue… ») ;
- tout ajout à cette liste (par exemple vérifier que le nom de la carte est celui du dossier) passe par une décision écrite, une mise à jour de la politique et de l’EFVP, et l’accord de la personne ; un numéro n’est jamais déduit d’une photo à son insu.

État (12 décembre 2026) : dans « Ajouter un document », à côté de « Choisir un fichier », un bouton « Scanner avec mon téléphone » (code QR, jeton à usage unique) ou « Prendre une photo » sur un écran tactile (appareil photo direct). Recto, puis verso facultatif ; la numérisation sert ensuite de fichier au dépôt (type, expiration, « Déposer le document »).

- Qualité : `js/qualite-photo.js`, dans le navigateur, rien n’est envoyé. Résolution, flou (variance du laplacien, pratique courante), photo sombre, reflets (pixels brûlés). Un avis, jamais un blocage.
- Seuil de flou à 200 (fourchette courante 100–200). Calibré sur les spécimens de la démo photographiés à 1600 px : nets 1900–10 000, flou léger de 2 px 300–580, flou de 3 px (petit texte illisible) 74–161. Avant la production, refaire la mesure sur un lot de vraies photos de téléphone.
- Reflets : une tache brûlée sur une page qui ne l’est pas. Une lettre sur papier blanc (médiane ≥ 240) n’est pas un reflet.
- Intervenant, tiers, organisme : même numérisation dans « Déposer dans sa banque de documents », au vouvoiement. La numérisation est liée à l’usager du dossier (`pour` = `intervenant:<id>`) : elle n’apparaît jamais dans le dossier d’un autre usager ni côté usager.
- Compte archivé : ouvrir le coffre reste permis (lecture seule) ; le dépôt est remplacé par un avis.
- Code QR : jeton de 5 minutes, renouvelé tout seul tant que la fenêtre est ouverte (comme le jumelage de WhatsApp Web). Le minuteur de session est en pause pendant la numérisation, au plus 10 minutes sans activité.
- Relais réel (`functions/lib/numerisation.js`, page `/numeriser`) : le code QR est un lien `/numeriser#jeton.clé`. Le téléphone, sans session, prend la photo, reçoit l’avis de qualité, la réduit à 1600 px (métadonnées retirées), la chiffre (AES-GCM, clé du fragment, jamais envoyée au serveur) et la dépose sous l’empreinte du jeton. L’ordinateur la récupère une fois, la déchiffre ; le serveur l’efface aussitôt, au plus tard après 10 minutes. Démo : base D1 existante, quotas gratuits. Production : le relais suit la base, au Québec. Sans serveur (copie locale), « Simuler la capture sur téléphone » reste. Test : `node e2e/numerisation-relais.mjs`.
- Recadrage automatique sur le téléphone (Scanic, MIT, `vendor/scanic`) : coins détectés, document redressé ; « Voir la photo entière » si la détection se trompe.
- Détecteur par apprentissage (13 déc., accord de Charles) : réseau DocCornerNet de Scanic et moteur ONNX minimal (`vendor/scanic-ml/0.2.0`, 3,4 Mo, hébergés par Unira, pas le CDN par défaut, cache d’un an). Essayé d’abord, sur la photo et sur la vidéo ; le détecteur classique reste en secours. Seule la page `/numeriser` reçoit `'wasm-unsafe-eval'` (compiler du WebAssembly ; pas `unsafe-eval`). Chargé à l’ouverture de la caméra ou au choix d’une photo. À juger sur de vrais téléphones : fiabilité sur fond chargé, temps par image, données mobiles au premier chargement.
- Capture en direct (« Ouvrir la caméra ») : Scanic analyse la vidéo toutes les 150 ms (mode detect, confiance 0,5, 640 px, réglages de sa documentation), le cadre se dessine sur le document, un conseil à la fois (rapproche-toi, recule pour garder un espace, lumière, reflet, immobile) ; la photo se prend seule après environ une seconde de stabilité (règle maison : Scanic n’offre pas de déclenchement automatique). « Prendre maintenant » et l’appareil photo du téléphone restent. Test : fausse caméra Y4M dans `e2e/numerisation-relais.mjs`. Écartés : js-document-autocapture (MIT, 6 Mo avec TensorFlow, projet d’une personne), docuSnap (MIT, sans adoption).
- Essai réel (13 déc.) : sur un fond chargé (clavier, main), le cadre sautait sur des formes impossibles et la visée verticale cachait conseil et bouton. Corrigé : formes filtrées (convexe, angles 55°–125°, côtés opposés comparables), cadre lissé sur trois détections, visée limitée à 55 % de la hauteur avec conseil et déclencheur rond par-dessus, invitation à la prise manuelle après 6 s. Piste : détecteur « ml » de Scanic (scanic-ml, MIT, 3,5 Mo), plus robuste sur fond chargé, mais il exige `'wasm-unsafe-eval'` dans la CSP de /numeriser.
- Expiration selon la pièce (`TYPES_DOCUMENT[].expiration`) : carte RAMQ au mois et à l’année (valide jusqu’au dernier jour du mois inscrit, source : ramq.gouv.qc.ca, « Utiliser votre carte d’assurance maladie ») ; certificat de naissance sans expiration ; les autres à la date. Le calendrier choisit l’année d’un clic sur son titre.
- Piste : recadrage et redressement automatiques de la feuille (détection des bords). Projets libres à évaluer : jscanify (OpenCV.js, lourd) et Scanic (JS + WebAssembly, plus léger). Vérifier licence, poids et maintenance avant d’en ajouter un.

## Lieux et carte en production

Notes du 12 décembre 2026. La démo s’appuie sur des services publics gratuits, faits pour un usage modéré ; le vrai logiciel ne doit pas en dépendre. Cible de production, rien de ceci n’est en place.

**Recherche d’adresses (`/api/lieux`)**
- Démo : Photon de komoot (`photon.komoot.io`), qui refuse les appels venus de Cloudflare (521) ; relais Nominatim de l’OpenStreetMap Foundation (`nominatim.openstreetmap.org`), sur Entrée ou « Voir sur la carte » seulement, 1 requête par seconde (sa politique).
- Production : **héberger Photon au Québec**, sur le serveur de l’application ou à côté, avec l’extrait OpenStreetMap du Québec (Geofabrik), mis à jour chaque mois. Aucun tiers ne voit les adresses cherchées. La recherche lettre par lettre redevient permise (c’est notre serveur).
- Alors : retirer le relais Nominatim de `functions/lib/lieux.js` (`urlNominatim`, `lieuxDeNominatim`, `&valide=1`, « Appuie sur Entrée pour chercher ») et retirer Photon de komoot et Nominatim de la politique de confidentialité, de l’EFVP, de `THIRD_PARTY.md` et de la page des licences. L’attribution OpenStreetMap (ODbL) reste.
- Nominatim public ne doit jamais servir de géocodeur principal : pas de recherche lettre par lettre, 1 requête par seconde pour toute l’application.

**Fond de carte (`/api/carte`)**
- Démo : tuiles et polices d’OpenFreeMap (Hongrie), relayées par Unira.
- Production : servir nos propres tuiles (fichier PMTiles ou MBTiles du Québec, construit avec Planetiler) depuis le serveur au Québec. Retirer OpenFreeMap de la politique et des licences ; garder l’attribution OpenMapTiles et OpenStreetMap.

**Coordonnées connues**
- Les fiches du 211 portent leurs coordonnées (import hebdomadaire) : à garder, la carte s’ouvre sans géocodage.
- En production, géocoder une fois à l’enregistrement d’un rendez-vous ou d’une adresse (Photon au Québec) et garder les coordonnées avec le lieu, au lieu de chercher à chaque ouverture de la carte.

**Propre à la démo, à retirer pour le vrai logiciel**
- `LIEUX_DEMO` et `coordonneesDemo()` dans `js/lieu.js` : coordonnées écrites à la main pour les lieux du scénario.
- Coffre-fort : mot de passe fictif déjà inscrit (`MOT_DE_PASSE_DEMO`, `js/coffre.js`) ; en production, le champ est vide et le mot de passe est vérifié par le serveur.
- Sélecteur d’espace : dans la démo, la sélection se limite à Usager et Intervenant, sans jamais montrer Administration ; le vrai logiciel montre seulement les espaces du rôle.
- Bandeau « Démo — données fictives » et scénario (`data/scenario.json`) décalé sur la date du jour.

