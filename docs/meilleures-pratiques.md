# Meilleures pratiques pour la démo Unira

Recherche du 29 novembre 2026. Chaque piste a été vérifiée à une source publique. Rien ici n’est un fournisseur d’Unira, et aucun de ces noms n’apparaît dans l’interface. La démo reste fictive, sans argent, et elle garde la coquille du Socle.

## Ce qui a été retenu

| Pratique | D’où elle vient | Ce qui a changé dans la démo |
| --- | --- | --- |
| Numéro stable, message d’accueil à soi, utilisable depuis un téléphone qui n’est pas le sien | Community Voice Mail, au Canada | La phrase du numéro le dit déjà pour le téléphone partagé. On ajoute que le message d’accueil est la voix de la personne. |
| La personne voit qui a accès à un document et peut retirer cet accès | Coffre One Degree | Le partage reste par document. Le bouton « Retirer le partage » est accompagné d’une phrase claire. Un journal « Qui l’a vu » liste le nom, la date et l’heure. Retirer le partage n’efface pas le journal. |
| Ne pas exiger des papiers que la personne n’a pas, et le dire sans la blâmer | GetCalFresh, Code for America | L’erreur de dépôt dit qu’on peut revenir plus tard. Les listes vides disent « pour le moment ». |
| Sortie rapide sur un appareil partagé | GOV.UK « Exit this page », principes de Chayn, bouton rouge des sites d’aide au Québec, adaptés | **Cacher l’écran** masque noms, menu et contenu. Un seul Échap fait la même chose. **Quitter rapidement**, rouge et fixé en bas à droite, ou Échap deux fois de suite, ferme la session et ouvre une confirmation neutre. On n’a pas repris le composant GOV.UK ni un renvoi vers un site externe. |
| Page légère quand la connexion est mauvaise | GOV.UK : le lieu et l’équipement changent l’usage | Les réglages système « réduire les animations » et « réduire la transparence » retirent le flou, le dégradé et les animations. Les polices SIL OFL restent locales. |
| Contraste, cibles assez grandes, focus visible au clavier, langue déclarée | WCAG 2.2 AA, SGQRI 008 3.0, système de design du Québec | Les couleurs du texte passent 4,5:1 dans les tests. Les boutons font au moins 2,75 rem. `lang="fr-CA"`. Le titre reçoit le focus sans contour, parce qu’il a `tabindex="-1"`. |
| Consentement demandé à part, en mots simples, et retirable | Loi sur le privé, articles 8 et 14 | Déjà en place : cases séparées, partage par document, retrait. Le texte du dépôt le rappelle. |
| L’intervenante ne voit que ce qui est nécessaire | CiviForm, rôle d’intermédiaire de confiance ; règle déjà écrite dans les documents du projet | Inchangé : pas de courriel, pas de vocal, pas le numéro d’une pièce. |

## Pistes vérifiées

### Community Voice Mail (Canada)

Service gratuit : un numéro local et une boîte vocale pour une personne sans téléphone fiable, afin de joindre un emploi, un logement, des services et la famille. Le message d’accueil est la voix de la personne, pas celle d’un refuge. Des organismes partenaires distribuent les numéros. À Vancouver, le programme parle aussi de messages collectifs, de réponse rapide et de remise à zéro du numéro.

- [Lu’ma, Community Voice Mail](https://www.lnhs.ca/community-voice-mail)
- [HealthLink BC](https://www.healthlinkbc.ca/find-care/find-health-services/program/community-voice-mail)
- [Maytree, Prince George](https://maytree.com/publications/community-voice-mail-connects-people-services-opportunities/)
- [Metis Calgary Family Services](http://mcfs.ca/development/?page_id=680)

**Appliqué :** le numéro stable et la voix de la personne. **Écarté :** les messages collectifs à toutes les boîtes, et la remise du numéro à quelqu’un d’autre. Unira garde le numéro. L’intervenante ne lit pas les messages.

### Coffres numériques

Je n’ai pas trouvé, dans les sources consultées, un produit qui s’appelle officiellement « MyDocs » ou « LA Digital Locker ». Les services vérifiés sont proches :

- **One Degree Document Locker** : la personne photographie ou fait numériser des pièces, voit qui a accès à chaque document et retire l’accès. Le texte cite un partenariat avec le département de santé publique de Los Angeles, et le constat que l’absence de papiers bloque le logement. [One Degree](https://about.1degree.org/fighting-invisibility-in-social-care-with-one-degree-document-locker/)
- **My Digital Data Locker** (Baltimore) et **My File** (New York) : copies chiffrées de pièces, partage choisi, code ouvert publié par New America. [Billet AWS sur Baltimore](https://aws.amazon.com/blogs/publicsector/addressing-housing-barriers-cloud-baltimore-launches-my-digital-data-locker/), [My File, New America](https://www.newamerica.org/insights/my-file-proof-of-concept/)
- Le **GAO** décrit les coffres numériques comme une parade à la perte des pièces, avec deux limites : beaucoup d’administrations veulent encore l’original, et une copie numérique peut être volée ou difficile à utiliser. [GAO-24-105435](https://www.gao.gov/assets/d24105435.pdf)

**Appliqué :** journal et retrait par document. **Écarté :** un vrai coffre chiffré, un compte, et l’envoi du fichier. La démo reste dans le navigateur. Une pièce officielle ne montre toujours que son type et sa date d’expiration.

### GetCalFresh (Code for America)

Les personnes sans logement stable déposent environ 40 % moins de pièces que les autres, et le délai de 30 jours est trop court pour les remplacer. L’article propose de ne pas fermer la demande quand les pièces manquent. [Code for America, 2019](https://codeforamerica.org/news/overcoming-barriers-identifying-challenges-for-calfresh-applicants-without-stable-housing/)

**Appliqué :** message d’erreur qui laisse revenir plus tard, états vides sans reproche. **Écarté :** un formulaire de prestation. Unira n’instruit pas de demande d’aide financière.

### CiviForm

Logiciel libre (Apache-2.0) pour des demandes de services publics. La personne saisit ses renseignements une fois. Un organisme communautaire peut déposer une demande pour elle, depuis un tableau limité à son rôle. Les langues se gèrent sans code. [Dépôt](https://github.com/civiform/civiform), [présentation](https://docs.civiform.us/overview/what-is-civiform)

**Appliqué :** l’intervenante ne voit pas plus que son rôle. **Écarté :** le générateur de formulaires, et une deuxième langue. La démo et les documents du projet sont en français du Québec. Une traduction partielle mélangerait les langues. Le `lang` de la page est `fr-CA`.

### GOV.UK

Les principes commencent par le besoin des personnes, et disent que le service est pour tout le monde, y compris celles qui ont le plus de mal à l’utiliser. L’accessibilité se pense au début : lieu bruyant, fatigue, vieux téléphone, connexion lente. Le système de design rappelle les quatre principes des WCAG et l’amélioration progressive. [Principes](https://www.gov.uk/guidance/government-design-principles), [accessibilité](https://www.gov.uk/service-manual/helping-people-to-use-your-service/making-your-service-accessible-an-introduction), [stratégie du Design System](https://design-system.service.gov.uk/accessibility/accessibility-strategy/)

Le composant **Exit this page** sert quand une page peut mettre quelqu’un en danger, par exemple face à une personne violente. Il est rouge, en haut, et envoie par défaut vers la météo de la BBC. Le guide dit de ne pas l’utiliser si le service ne crée pas ce risque, parce que le bouton peut faire croire que le service n’est pas pour soi. [Composant](https://design-system.service.gov.uk/components/exit-this-page/), [recherche](https://designnotes.blog.gov.uk/2023/08/14/exit-this-page-fast-with-the-design-systems-new-component/)

**Appliqué :** une sortie calme, nommée **Cacher l’écran**, qui vide l’écran. Un seul Échap fait la même chose. **Ajouté ensuite :** le bouton rouge **Quitter rapidement**, qui ferme la session et remplace la page par une confirmation sans marque. Échap deux fois de suite fait la même chose, pour qu’un seul Échap ne ferme pas une fenêtre en expulsant la personne. **Écarté :** le raccourci Maj trois fois, et le renvoi vers un autre site. Aucun code GOV.UK n’a été copié.

### Système de design du gouvernement du Québec

Le système est obligatoire pour les services publics du Québec. Il s’utilise avec le programme d’identification visuelle et le standard d’accessibilité. Le SGQRI 008 3.0, en vigueur le 29 avril 2024, vise le niveau AA. Les pages du système reprennent les quatre principes WCAG : perceptible, utilisable, compréhensible, robuste. [Système](https://design.quebec.ca/a-propos/systeme-design), [standard](https://www.quebec.ca/gouvernement/ministeres-organismes/cybersecurite-numerique/publications/standard-accessibilite-sites-web), [principes](https://design.quebec.ca/a-propos/fondements/accessibilite-web)

**Appliqué :** ces principes, le français clair, le contraste, le clavier. **Écarté :** le bandeau, le logo et le pied de page du gouvernement. Unira n’est pas un site du gouvernement, et la coquille reste celle du Socle.

### WCAG 2.2

La recommandation du W3C est [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Deux critères AA nouveaux comptent ici :

- [2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) : un élément qui reçoit le focus clavier n’est pas entièrement caché par un bandeau de l’auteur.
- [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum) : la cible fait au moins 24 × 24 pixels CSS, sauf exceptions.

La liste des ajouts est sur [What’s new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/).

**Vérifié dans les tests :** contraste du texte clair et sombre d’au moins 4,5:1, `lang`, bouton Cacher l’écran, absence de contour sur le titre programmatique. **Vérifié au navigateur :** parcours clavier, hauteur du bandeau, pas de débordement, cibles des boutons à 2,75 rem. Ce n’est pas un audit complet par une personne qui utilise un lecteur d’écran : la démo n’a pas été lue avec NVDA ni VoiceOver.

### Design informé par le trauma

Chayn énonce huit principes : sécurité, pouvoir d’agir, équité, vie privée, responsabilité, pluralité, partage du pouvoir, espoir. Leur bouton « Leave this site » est rouge pour être trouvé tout de suite dans un contexte de violence. Ils notent que le rouge ne veut pas dire danger partout. [Questions de Chayn](https://blog.chayn.co/q-a-12-questions-on-trauma-informed-design-at-chayn-56f60202b3ab)

**Appliqué :** écran prévisible, phrases courtes, sortie toujours au même endroit, contrôle du partage. Le bouton rouge **Quitter rapidement** mène à une confirmation neutre : il ne nomme pas un danger et ne renvoie pas vers une ressource d’urgence. Le risque traité est qu’une personne regarde par-dessus l’épaule, sur un téléphone partagé.

### Consentement et journal (Loi 25)

La [Loi sur la protection des renseignements personnels dans le secteur privé](https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1) dit, depuis la Loi 25 :

- article 8 : informer la personne des fins, des moyens, des droits d’accès et de rectification, et de son droit de retirer son consentement à la communication ou à l’utilisation ;
- article 14 : le consentement est manifeste, libre, éclairé, donné à des fins spécifiques, demandé pour chacune de ces fins, en termes simples et clairs, et distinct s’il est écrit.

La Commission d’accès à l’information rappelle le droit de savoir qu’un organisme détient des renseignements et d’y accéder. [Vos droits](https://www.cai.gouv.qc.ca/protection-renseignements-personnels/citoyens-protection-renseignements-personnels/acces-et-protection-renseignements-personnels)

La Loi 25 n’impose pas, à elle seule, un journal de chaque consultation. Dans son rapport de 2026, la Commission dit que l’absence de journalisation des accès aux renseignements de santé et de services sociaux nuit à la transparence, dans le cadre de la Loi sur les renseignements de santé et de services sociaux. [Rapport, section 3.2.2](https://www.cai.gouv.qc.ca/uploads/pdfs/CAI_RQ_2026.pdf)

**Appliqué :** consentements séparés et journal simple des documents ouverts par l’intervenante. **Écarté :** présenter ce journal comme une obligation légale déjà en vigueur, ou journaliser les courriels. L’intervenante ne les ouvre pas.

### HMIS / HUD

Le HMIS est le système d’information sur l’itinérance des Continuums of Care aux États-Unis. HUD permet certains usages et certaines communications de renseignements identificatoires sans consentement, s’ils sont écrits dans l’avis de confidentialité et si aucune loi plus stricte ne s’y oppose. Le partage entre organismes est le fonctionnement normal de plusieurs déploiements. [Notice HUD, octobre 2024](https://files.hudexchange.info/resources/documents/Privacy-and-Security-Toolkit-HMIS-Data-Uses-and-Disclosures.pdf)

**Écarté.** Unira ne constitue pas un dossier commun. Les messages restent à la personne. Le partage d’un document est choisi, et retiré, par elle.

### Solid

Le [protocole Solid](https://solidproject.org/TR/protocol) décrit un espace de stockage personnel (pod) servi en HTTP, avec un contrôle d’accès par la personne. Ce n’est pas une norme W3C. Un serveur et une identité sont nécessaires.

**Écarté pour cette démo.** L’idée utile — la personne décide qui lit — est déjà le consentement par document. Brancher un pod dépasserait la page statique et les documents du projet.

### Samaritan

Plateforme où une personne, avec une intervenante, fixe des objectifs. Des tiers envoient des dons et des messages. L’évaluation du pilote de Seattle parle de ressources financières versées aux personnes. [Étude](https://pmc.ncbi.nlm.nih.gov/articles/PMC9619368/), [site](https://www.samaritan.city/app)

**Écarté.** Unira ne touche pas à l’argent. Pas de dons, pas de carte, pas de prime.

### Mastodon

[Mastodon](https://joinmastodon.org/about) est un logiciel de réseau social fédéré. Les comptes publient de courts messages, souvent visibles par d’autres serveurs. [Documentation](https://docs.joinmastodon.org/)

**Écarté.** Unira n’est pas un fil public. Les courriels et les vocaux ne se publient pas.

## Ce qu’il ne faut pas faire

- Ne pas copier le HMIS : un dossier lisible par plusieurs organismes contredit la règle « qui voit quoi ».
- Ne pas ajouter d’argent, même comme objectif ou comme don, sur le modèle de Samaritan.
- Ne pas publier les messages sur un réseau social.
- Ne pas poser un bouton rouge « urgence » sur un service qui n’accompagne pas une fuite. Le bouton **Cacher l’écran** dit ce qui se passe.
- Ne pas traduire à moitié. Une deuxième langue demande tout le scénario, pas seulement les boutons.
- Ne pas prétendre qu’un journal dans le navigateur est une preuve légale. Il montre le principe. Il n’empêche pas quelqu’un d’effacer le stockage local.
- Ne pas remplacer la coquille du Socle par le système de design du Québec ou par GOV.UK Frontend.
