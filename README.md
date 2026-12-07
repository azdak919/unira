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

- **Membre** : Mathieu Bérubé. Courriel, messagerie texte et téléphone (chacun dans le menu), coffre-fort, agenda et accès. Le courriel a ses dossiers (réception, non lus, brouillons, envoyés, corbeille) et ceux que la personne crée (**+ Nouveau dossier**, puis **Déplacer vers** sur un courriel ouvert). Il répond, transfère, marque non lu et tient dans l’écran sans faire défiler la page.
- **Intervenant** : Samira Nguyen. Personnes accompagnées, agenda, courrier et documents partagés. Elle ne lit pas les courriels.

**Cacher l’écran**, dans l’en-tête, masque tout de suite ce qui est personnel. Un seul Échap fait la même chose quand aucun dialogue n’est ouvert. C’est prévu pour un téléphone partagé. **Reprendre** ramène exactement à la vue d’avant. **Quitter rapidement**, le bouton rouge fixé en bas à droite, ou Échap une deuxième fois tout de suite, ferme la session et remplace la page par une confirmation neutre (`/sortie/`). Le bouton Précédent ne ramène pas à la démo. Le survol du bouton rappelle le raccourci. Les animations et les flous suivent les réglages du système (`prefers-reduced-motion` et `prefers-reduced-transparency`). La recherche qui a mené à ces ajouts, et ce qui a été écarté, est dans [docs/meilleures-pratiques.md](docs/meilleures-pratiques.md).

Le même scénario est des deux côtés. La convocation du 2026-12-02 à 14 h 30 est dans le dépôt de Mathieu et sur le tableau de bord de Samira, parce que Mathieu a accepté le partage de ce document. Un courriel envoyé par Mathieu augmente le compteur que Samira voit, sans en montrer le texte. **Revenir au début**, en bas de l’écran sur un téléphone et dans la barre sur un grand écran, efface les ajouts de ce navigateur.

## Cycle de vie des comptes

Un compte usager passe d’Actif à Désactivé après 180 jours sans aucune activité (connexion de la personne, action ou rendez-vous de l’équipe), puis à Archivé 12 mois plus tard. Un rappel part à l’équipe active 30 jours avant. Une pause (hospitalisation, thérapie, détention) gèle le décompte. Les délais se règlent par organisme. Le détail, et ce qui reste à brancher en production, est dans [CHANTIERS.md](CHANTIERS.md).

## Parcours et choix tracés

**Mon parcours** (menu usager) montre une carte par domaine de vie : logement, revenu, emploi et études, santé, papiers, réseau, justice, consommation, vie quotidienne. Chaque carte donne un stade en mots (Ça presse, On en parle, On s’organise, Ça avance, Ça tient), jamais une note, et une ligne pleine qui avance par stade. La frise **Ce qui a changé** garde chaque changement, reculs compris, sans les traiter comme des échecs. Aucun domaine n’en débloque un autre : le logement ne dépend de rien.

Côté intervenant, l’espace de l’usager mène à son parcours, s’il l’a partagé avec l’organisme. On y pose une question (cases à cocher avec « Autre », choix unique, échelle, texte court, ou un modèle prêt à l’emploi) et on propose un changement de stade. Les deux arrivent dans la page **Actions à prendre** du menu de la personne (avec un compteur, dans le menu comme dans les onglets du téléphone), où elle répond directement ; son accueil n’en garde qu’un rappel (« 5 actions à prendre ») qui y mène, et Mon parcours ne montre que les domaines, les stades et l’historique ; rien ne change sans son accord. Côté intervenant, ces outils sont dans un cadre « L’usager ne voit pas cette page ». Les réponses restent au dossier avec la date, l’auteur et le motif, pour ne pas faire répéter son histoire à chaque nouvel intervenant. L’échelle et ses sources sont dans [docs/echelle-parcours.md](docs/echelle-parcours.md).

En bas de chaque document et de chaque carte de parcours, une mention **Sources** (dépliable) indique d’où vient l’information, à partir de ce que la démo contient déjà : organisme émetteur, date de réception, mode d’ajout, validation du stade et lien vers la page de l’échelle. Les mentions se masquent toutes seules 30 jours après la première visite (délai réglable). Un interrupteur, dans **Affichage et démo**, permet de les afficher ou de les cacher tout de suite : ce choix l’emporte sur le délai. Même cachées, une icône d’information reste là pour les lire. On peut aussi simuler le délai depuis ce panneau.

## Sur un téléphone et en application

Sous 48 rem de large, Unira se navigue comme une application :

- **barre d’onglets en bas**, à portée du pouce : Accueil, Courriel, Textos, Téléphone et **Plus** côté usager ; Usagers, Agenda, Accès, Documents et Plus côté intervenant. Les pastilles comptent ce qui est nouveau. Toucher l’onglet actif remonte en haut.
- **Plus** ouvre un panneau avec toutes les applis en grille, puis les réglages (espace de la démo, Cacher l’écran, thème, Revenir au début, Se déconnecter). On le ferme en le glissant vers le bas.
- **Retour** (‹) dans l’en-tête dès qu’on est plus loin qu’un outil ; dans l’application installée, glisser depuis le bord gauche fait pareil. Le bouton Retour du téléphone suit le même chemin.
- La barre s’efface quand le clavier est ouvert. **Quitter rapidement** reste toujours visible, au-dessus des onglets.

**Application installée (PWA).** Unira s’installe depuis le navigateur (« Ajouter à l’écran d’accueil ») : `manifest.webmanifest`, icônes dans `icones/`, point de départ `/app/`. Le service worker (`sw.js`) ne met **rien** en cache : sur un téléphone perdu, volé ou partagé, rien de personnel ne reste lisible hors ligne ; sans réseau, une page neutre l’explique.

**NIP à 6 chiffres.** La première fois dans l’application, on se connecte avec le mot de passe, puis on choisit un NIP pour ce téléphone (deux fois, et pas un NIP trop facile : 123456, 111111, 121212…). Ensuite, `/app/` montre un pavé numérique au lieu du mot de passe. Le serveur pose un cookie `unira_appareil` (HttpOnly, Secure, SameSite=Strict, 30 jours fixes) qui contient un vérificateur HMAC signé par le secret du serveur, jamais le NIP : un cookie volé ne permet pas de le deviner hors ligne. Cinq erreurs effacent le NIP et le mot de passe est redemandé ; une limite par adresse s’ajoute. Unira se verrouille quand on y revient après plus d’une minute ailleurs, et après le délai d’inactivité. Plus propose **Changer mon NIP**, **Verrouiller maintenant** et **Oublier ce téléphone**. **Quitter rapidement** efface aussi le NIP (`/deconnexion?tout=1`). Dans une copie locale sans serveur, le NIP ne s’active pas.

**NIP, appareils enregistrés et double authentification.** Pour un compte réel, le NIP est lié à un **appareil enregistré côté serveur** (`functions/lib/appareils.js`, table `appareils`, migration `schema/013_appareils.sql`) : le cookie `unira_appareil` (HttpOnly, Secure, SameSite=Strict, 30 jours) ne porte qu’un jeton secret de 256 bits, dont le serveur ne garde que l’empreinte SHA-256. Le NIP est vérifié avec un secret propre à l’appareil, `HMAC(HMAC(secret du serveur, jeton), NIP)` ; les 5 essais sont comptés côté serveur (rejouer un ancien cookie ne les remet pas à zéro) et le 5e refus révoque l’appareil. Un changement de mot de passe, de courriel ou une réinitialisation de l’accès révoque aussi les appareils (`version_session`). **Un intervenant ou un organisme sur un appareil enregistré, avec le NIP activé, n’a pas à redonner le code de vérification** : l’appareil et le NIP sont les deux facteurs. Le code est demandé une fois, quand on active le NIP sur un nouvel appareil (la session vient alors du mot de passe et du code, jamais d’une session ouverte par NIP), et de nouveau si l’appareil est révoqué ou expiré. **Un administrateur garde toujours le code.** L’enregistrement d’un appareil envoie un avis « nouvel appareil » (type, navigateur, date et heure du Québec, ville approximative fournie par Cloudflare si elle existe ; aucun service externe) avec un lien « Ce n’était pas moi » qui mène à **Gérer votre compte → Mes appareils** après connexion ; il ne révoque rien tout seul. En démonstration, l’avis va dans la boîte de démo (mémoire) et jamais à une vraie adresse, sauf si `AVIS_APPAREIL_REEL=1` et un fournisseur d’envoi (Resend ou Cloudflare) est configuré. L’administration voit le registre des appareils et le **journal des appareils** (onglet **Appareils** : enregistrement, révocation et par qui, connexion par NIP, code demandé, NIP refusé), avec filtres et export CSV. Le journal est en ajout seulement (chaîné par empreinte, déclencheurs SQL qui refusent toute modification et toute suppression avant 12 mois), sans aucun renseignement d’usager. Chaque personne gère ses appareils dans **Mes appareils** et peut les révoquer elle-même, après confirmation.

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

## Ressources et le répertoire du 211

Ressources montre une courte sélection, puis le répertoire du 211 Québec et régions (aide alimentaire, logement, biens matériels autour de Québec), importé chaque semaine avec l’autorisation du Centre d’information et de référence (CIR). On y cherche par nom, quartier ou service, et par catégorie. Le navigateur ne contacte jamais le 211 : les fiches passent par D1, derrière la connexion. Fonctionnement, secrets et limites : [docs/repertoire-211.md](docs/repertoire-211.md).

## Courriel : dossiers, limite d’envois et serveur retenu

**Dossiers.** La personne crée jusqu’à 12 dossiers (40 caractères au plus ; pas de doublon ni de nom déjà pris par Unira). Un courriel déplacé dans un dossier quitte la boîte de réception, ou Envoyés, et y revient avec **Déplacer vers**. Supprimer un dossier ne supprime aucun courriel : ils retournent à leur place. La corbeille garde le dossier d’origine. Rien de cela n’est visible côté intervenant.

**Limite d’envois.** Elle protège la réputation des envois d’Unira (listes antipourriel, certificats) et empêche qu’un compte volé serve à envoyer du pourriel. Elle compte les **destinataires**, pas les courriels :

| Règle | Valeur |
| --- | --- |
| Destinataires par courriel | 5 au plus |
| Destinataires par jour, sans vérification | 15 |
| Au-delà de 15 | antirobot ALTCHA à **chaque** envoi, résolu sans clic en quelques secondes et vérifié par le serveur (`POST /courriel/verification`, une solution = un envoi) |
| Plafond ferme | 40 destinataires par jour ; les envois reprennent le lendemain |
| Organisme qui accompagne (`scenario.organisme.domaines`) | ne compte jamais : écrire à son intervenante n’est jamais freiné |

L’antirobot seul ne suffit pas : un script peut résoudre une preuve de travail. C’est le plafond ferme qui borne le dégât. Dans la démo, le compteur vit dans le navigateur. En production, ces limites sont appliquées par le serveur de courriel, et l’équipe d’Unira est avisée quand un compte touche le plafond. Dans une copie locale sans serveur, un bouton **Confirmer l’envoi** remplace l’antirobot.

**Serveur retenu.** [Stalwart Mail Server](https://github.com/stalwartlabs/mail-server) (édition communautaire, AGPL-3.0, comme Unira), auto-hébergé sur le serveur canadien réservé à Unira. Il fait SMTP, IMAP et JMAP. Les dossiers ci-dessus correspondent aux boîtes JMAP (`Mailbox`, avec `parentId` pour des sous-dossiers plus tard). L’interface reste celle d’Unira, branchée en JMAP : aucun webmail tiers n’est repris. À vérifier avant le déploiement : que l’édition communautaire couvre les limites d’envoi par compte voulues ; la licence exacte de la version installée sera inscrite dans `THIRD_PARTY.md`.

## Protéger la démo sur Cloudflare Pages

Le fichier `functions/_middleware.js` ferme la démo derrière un identifiant et un mot de passe, sur le forfait gratuit de Cloudflare Pages. Il n’est exécuté que là : le serveur local et GitHub Pages servent les fichiers tels quels. Le compte de démonstration et le lien temporaire n’écrivent rien : Web Crypto signe un cookie `HttpOnly`.

**Page Téléphone.** Elle suit l’appli Téléphone de Google (Material 3), avec les icônes et l’identité d’Unira. Trois onglets : **Récents**, **Contacts** et **Boîte vocale**. Sur un téléphone (moins de 48 rem), elle est faite de composants **Material Web** (`vendor/material-web/`, Apache-2.0, copie locale, chargés seulement sur petit écran) dont les jetons sont reliés à ceux d’Unira : onglets primaires pleine largeur (icône, libellé, soulignement, collés sous l’en-tête), liste à plat sans cartes (avatar, nom, une ligne icône plus type plus heure plus durée, organisme en texte secondaire, bouton d’appel rond de 48 px à droite, en-têtes de date), **Mon numéro** en sous-titre de l’en-tête (un toucher l’ouvre), bannière de démo d’une ligne fine, et **Quitter rapidement** plus compact. Le bouton **Clavier** est un bouton d’action flottant Material, centré : étendu (icône et « Clavier ») en haut de la liste et quand on remonte, il se réduit en rond de 56 px quand on descend, et reste rond sous 360 px. Les boutons d’appel sont au bord droit et la lecture au bord gauche, donc il ne les couvre jamais ; une réserve de sa hauteur plus une marge termine chaque liste. Dans la Boîte vocale, un message se déplie dans sa ligne (lecteur et transcription ; le premier est ouvert). Le compte des messages est porté par l’onglet Boîte vocale ; la barre du bas ne le répète pas sur l’écran Téléphone. Les zones sûres (`env(safe-area-inset-*)`) sont respectées en haut, en bas et sur les côtés. Si les composants ne se chargent pas, ou sur un grand écran, la mise en page d’origine reste (onglets segmentés en haut, clavier à droite, cartes), sans aucun changement. Les numéros s’affichent au format nord-américain (418 555-0142). **Mon numéro** donne le numéro de la personne, comment téléphoner d’ici et le test audio. La flèche de retour n’apparaît qu’en dehors des vues racines. L’espace insécable précède « : », « ; », « ! » et « ? » partout dans la page. L’écran d’appel (nom, durée, Muet, Clavier, Haut-parleur, Raccrocher) est inchangé. `e2e/telephone.mjs` mesure tout cela dans un vrai navigateur (Chrome, Firefox, mode installé avec zones sûres).

**Boîte vocale.** Composer **1** (ou son propre numéro), puis Appeler, ouvre la boîte vocale, comme sur un cellulaire ; la touche 1 en porte le symbole. Chaque message a sa transcription automatique : les mots incertains sont soulignés, les passages non compris marqués « inaudible », et un lecteur d’écran entend « (incertain) ». Rappeler et Supprimer sont sur chaque message. Les messages sont « écoutés » à l’ouverture de l’onglet. Dans la démo, ce sont des exemples sans audio : le bouton de lecture fait avancer la barre sans produire de son.

**Sons du téléphone.** Les touches font leur tonalité DTMF (à l’écran comme au clavier). L’appel sonne six secondes, le temps d’un cycle de tonalité de retour nord-américaine (440 + 480 Hz, 2 s de son, 4 s de silence), puis un signal indique l’appel non abouti ou la fin de l’appel. Le haut-parleur monte nettement le volume ; quand le navigateur le permet (Chrome, Edge, parfois Android après l’autorisation du micro), le son est aussi envoyé vers une sortie « haut-parleur ». Le web ne peut pas basculer l’écouteur et le haut-parleur matériel. Tout est synthétisé dans le navigateur (Web Audio) : aucun fichier son, aucune licence tierce. Sans audio, l’appel marche pareil. Le premier toucher débloque l’audio (nécessaire sur mobile). **Tester l’audio**, dans Mon numéro, laisse choisir le micro et la sortie parmi les appareils branchés (casque, haut-parleurs), avec les autorisations du navigateur : le micro s’ouvre dès ce clic et une barre montre aussitôt son niveau (« Réessayer » n’apparaît qu’après un refus), rien n’est enregistré, et il se coupe à la fermeture. Le choix de sortie existe dans Chrome et Edge ; ailleurs, la sortie se règle dans le système. Les choix restent sur l’appareil, et Quitter rapidement les efface.

**Session.** Elle se ferme après un temps **sans activité**. Côté usager : **3 minutes dans un navigateur**, parce que ce peut être un ordinateur public, avec du monde autour ; **5 minutes dans l’application installée**, déverrouillée par NIP sur son propre téléphone. Côté intervenant : **15 minutes**. Toucher, cliquer ou taper la renouvelle (`POST /session/activite`, au plus une requête toutes les 15 secondes, pour que le serveur ne ferme jamais avant l’avertissement). Elle se met en pause pendant un appel ; pendant la rédaction d’un message seulement dans l’application (au plus 30 minutes sans frappe), car sur un poste public un message à moitié écrit ne doit pas garder la session ouverte. Un plafond absolu la ferme quoi qu’il arrive : 4 heures côté usager, 10 heures côté intervenant, jamais au-delà d’un lien d’accès temporaire. C’est le serveur qui fait foi.

Il n’y a **pas de compte à rebours visible**. Un minuteur affiché crée de l’anxiété et laisse croire qu’il faut finir vite ; c’est particulièrement vrai pour des personnes qui vivent du stress ou un traumatisme. Trente secondes avant la fermeture, l’écran est masqué (fond opaque : rien de personnel ne reste lisible) et une boîte calme demande « Toujours là ? » : « Votre session va bientôt se fermer. », un seul bouton **Je suis là** (sans mot de passe ; Échap fait pareil), ni secondes, ni décompte, sans rouge ni clignotement (décision du 6 décembre 2026). Le délai d’inactivité avant l’avertissement ne change pas. Le texte en cours est enregistré à l’ouverture de l’avertissement par le mécanisme de brouillons : repris après la fermeture dans l’application installée ; effacé dans un navigateur, qui peut être un poste partagé. Les brouillons couvrent le courriel, les textos et les messages au Support ; les autres formulaires (réponses du parcours, contacts, rappels) ne sont pas couverts. Sources : [Home Office](https://design.homeoffice.gov.uk/design-system/patterns/help-users-to/manage-service-timing-out), [DWP](https://design-system.dwp.gov.uk/patterns/manage-a-session-timeout), [WCAG 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) (au moins 20 secondes pour réagir), [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) et [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/session) (délai d’inactivité et plafond absolu côté serveur).

Pendant la session, ce qu’on écrit n’est pas perdu : un courriel en cours est enregistré dans Brouillons ; un texto (nouveau ou réponse) et un message au Support sont gardés à la frappe et avant chaque changement d’écran, puis repris quand on revient au même formulaire (« Brouillon repris », avec **Effacer le brouillon**). L’envoi efface le brouillon.

**Ordinateur public.** Dans un navigateur, rien de personnel ne survit à la session : les données (brouillons compris, choix audio) sont dans `sessionStorage`, qui disparaît avec l’onglet, et tout est effacé à la déconnexion, à la fermeture automatique et en arrivant sur la page de connexion (ce qu’une session précédente aurait laissé). La page de connexion le rappelle : refuser d’enregistrer le mot de passe, se déconnecter en partant. Le navigateur n’est pas empêché d’offrir l’enregistrement du mot de passe : la plupart l’ignorent, et le bloquer nuirait aux gestionnaires de mots de passe (WCAG 3.3.8). Dans l’application installée, son propre téléphone, les brouillons restent (`localStorage`). **Quitter rapidement** efface tout, brouillons compris, comme prévu. Le **coffre-fort** redemande le mot de passe à chaque entrée, des deux côtés, et se referme dès qu’on en sort ou qu’on cache l’écran. Les demandes de compte, elles, utilisent D1 lorsque la liaison `UNIRA_DB` est présente. Aucun mot de passe n’est écrit dans le dépôt.

Dans le tableau de bord du projet Pages, sous **Settings → Environment variables**, définissez :

| Variable | Rôle |
| --- | --- |
| `DEMO_USER` | Identifiant de la démonstration |
| `DEMO_PASS` | Mot de passe de la démonstration |
| `SESSION_SECRET` | Facultatif. Secret qui signe le cookie. S’il est absent, un secret est dérivé par HMAC à partir de `DEMO_PASS`. |

Si `DEMO_USER` ou `DEMO_PASS` manque, la démo reste fermée et répond 503. La page `/connexion` propose **Accès usager** ou **Accès intervenant**. **Se déconnecter**, dans l’en-tête (en bas de la barre sur un téléphone), efface le cookie. **Quitter rapidement** appelle la même déconnexion, puis ouvre `/sortie/` sans cookie. Cette page confirme que la session est fermée. `/licences/` est public, comme le veut l’AGPL ; le manifeste, les icônes, `sw.js` et l’écran du NIP (`/app/`) le sont aussi, pour que l’application s’installe et se déverrouille. `/` et les autres fichiers exigent toujours la session, avec `X-Robots-Tag: noindex, nofollow`. Avec `python3 -m http.server`, il n’y a pas de session serveur : **Se déconnecter** l’indique par un court message, et **Quitter rapidement** ouvre quand même la confirmation.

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

**Antirobot à la connexion.** Le même ALTCHA protège aussi **Se connecter**, sans case à cocher : le navigateur résout le défi dès l’ouverture de la page, pendant qu’on tape (`auto="onload"`). La difficulté est de 250 000 (environ 125 000 calculs SHA-256 en moyenne, quelques secondes au plus sur un vieux téléphone) ; le serveur ne vérifie qu’un calcul. Chaque solution est signée, expire après 5 minutes et ne sert qu’une fois. S’ajoutent deux limites d’échecs : 10 par adresse IP et 8 par identifiant en 15 minutes, pour qu’un attaquant qui change d’adresse ne puisse pas essayer le même compte sans fin. La connexion demande donc JavaScript.

Le mot de passe n’arrive jamais en clair. Le navigateur calcule PBKDF2-SHA256 (100 000 itérations, sel aléatoire de 16 octets) avec l’API Web Crypto. Le serveur ne conserve qu’un HMAC-SHA256 de ce résultat, poivré avec `PASSWORD_PEPPER` ou un secret dérivé. Ce partage laisse le calcul lourd hors du plafond de 10 ms de temps processeur du forfait gratuit.

La demande est enregistrée au statut `en_attente`. La personne ne peut pas ouvrir la démo tant qu’elle n’est pas approuvée. Si l’identifiant existe déjà, le message reste le même. Si `ADMIN_WEBHOOK_URL` est défini, une notification JSON part vers cette adresse avec le nom, le rôle et le lien `/admin`. Le mot de passe et le HMAC n’y figurent pas. Si les inscriptions sont fermées dans l’espace d’administration, l’onglet **Demander un compte** le dit clairement et le serveur refuse la demande.

Sans liaison D1, les demandes restent dans la mémoire de l’instance et disparaissent au redémarrage. Ce détail n’est pas affiché dans l’interface.

### Secrets et base

Dans **Settings → Environment variables** du projet Pages :

| Variable | Rôle |
| --- | --- |
| `ADMIN_USER` | Identifiant du compte administrateur. Sans lui, l’accès **Administration** de la page de connexion répond qu’il n’est pas configuré. |
| `ADMIN_PASS` | Mot de passe du compte administrateur, distinct de `DEMO_PASS` (14 caractères au moins avec le script). Sans lui, `/admin` répond 503. |
| `UNIRA_DB` | Liaison D1 nommée ainsi. Absente, le stockage est temporaire. |
| `SESSION_SECRET` | Secret des cookies de session. Facultatif : à défaut, il est dérivé de `DEMO_PASS`. |
| `PASSWORD_PEPPER` | Facultatif. Poivre du HMAC. Sinon, dérivé de `SESSION_SECRET` ou de `DEMO_PASS`. |
| `ALTCHA_SECRET` | Facultatif. Signature des défis. Sinon, dérivé de `SESSION_SECRET` ou de `DEMO_PASS`. |
| `ADMIN_WEBHOOK_URL` | Facultatif. Adresse qui reçoit l’avis d’une nouvelle demande. |
| `ADMIN_COURRIEL`, `CF_EMAIL_API_TOKEN`, `CF_ACCOUNT_ID`, `COURRIEL_EXPEDITEUR`, `COURRIEL_REPONSE`, `RESEND_API_KEY` | Facultatifs. Avis par courriel d’une nouvelle demande de compte et liens de confirmation du courriel ; sans eux, mode démo (lien visible seulement dans l’administration). Voir [docs/compte-2fa-admin.md](docs/compte-2fa-admin.md). |

Les tables se créent toutes seules au premier usage. On peut aussi les appliquer explicitement, dans cet ordre :

```bash
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/comptes.sql
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/002_admin.sql
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/003_compte.sql
npx wrangler d1 execute NOM_DE_LA_BASE --remote --file=schema/004_courriel.sql
```

`schema/003_compte.sql` ajoute le rôle d’administrateur, la double authentification et le journal du compte. `schema/004_courriel.sql` ajoute la confirmation du courriel (jetons hachés, nouvelle adresse en attente). La demande de compte par étapes, la confirmation du courriel, la désignation du premier administrateur et le fonctionnement de la double authentification sont dans [docs/compte-2fa-admin.md](docs/compte-2fa-admin.md).

`NOM_DE_LA_BASE` est le nom de la base dans Wrangler. Dans Pages, la liaison doit s’appeler `UNIRA_DB`. `schema/002_admin.sql` est idempotent quand le Worker l’applique : les tables utilisent `IF NOT EXISTS`, et la colonne `derniere_connexion_le` n’est ajoutée que si elle manque. Sans D1, ou si la migration n’est pas encore appliquée, l’espace d’administration reste utilisable en repli mémoire.

### Espace d’administration

`/admin` est réservé à la personne responsable. On l’ouvre depuis la page de connexion : **Type d’accès → Administration**, avec l’identifiant `ADMIN_USER` et le mot de passe `ADMIN_PASS`. L’antirobot et les limites d’essais s’appliquent (10 par IP, 8 par identifiant, 10 pour l’administration en 15 minutes). Sans session, `/admin` renvoie vers `/connexion?acces=admin`. Le mot de passe de démonstration n’y est jamais accepté.

**Créer le compte.** Remplir `~/.config/unira/admin.env` (privé, `chmod 600`, hors du dépôt), puis lancer `bash scripts/secrets-admin.sh` : le script envoie `ADMIN_USER` et `ADMIN_PASS` dans les secrets du projet Pages `unira-demo` par l’entrée standard de Wrangler. Ils prennent effet au déploiement suivant. Le cookie `unira_admin` est `HttpOnly`, `Secure`, `SameSite=Lax`, et limité au chemin `/admin`. `/approbation` redirige vers `/admin`.

Quatre volets :

- **Comptes** : approuver, refuser, révoquer, réactiver, et modifier le rôle (`visiteur`, `intervenant`, `organisme`). La date de dernière connexion est enregistrée à chaque connexion réussie.
- **Liens temporaires** : créer un lien signé (`?jeton=`) pour 2 h, 4 h, 24 h ou 7 jours, avec un libellé facultatif. Le secret n’est pas stocké. **Révoquer** l’invalide tout de suite. Les anciens liens sans identifiant `jti` restent valides jusqu’à leur expiration.
- **Journal** : demandes, connexions, liens et réglages. Jamais de mot de passe ni de jeton brut. Le journal est borné pour rester léger.
- **Réglages** : bandeau d’accueil, ouverture des demandes, affichage de la messagerie, des documents, des demandes d’accès et des formulaires. Un bouton rétablit les valeurs par défaut.

Le compte de démonstration partagé et les liens `?jeton=` continuent de fonctionner, y compris sans JavaScript pour le compte partagé.

## Signaler un problème : capture, journal et billets

Le bouton d’insecte (à côté de « Quitter rapidement ») ouvre un billet pour l’administrateur.

- **Capture.** Le navigateur redessine la fenêtre visible avec [modern-screenshot](https://github.com/qq15725/modern-screenshot) (MIT, copie dans `vendor/modern-screenshot/`). Aucune invite de partage d’écran. Elle est prise avant l’ouverture du formulaire, pour montrer l’écran réel, et compressée en JPEG (260 Ko au plus).
- **Confidentialité.** Le masquage se fait dans une copie du DOM ; la page affichée ne change pas. Sont brouillés d’office : champs de saisie, images, canvas, messages, courriels, documents, noms, numéros, adresses, et tout élément portant `data-prive`. Le texte masqué est remplacé par des « x » de même longueur : le contenu d’origine n’existe plus dans l’image. Les courriels, numéros de téléphone, adresses et jetons qui resteraient dans un texte sont aussi remplacés. L’usager voit l’aperçu, peut décocher « Joindre la capture » et lit en mots simples ce qui part.
- **Journal technique.** Tampon circulaire de 100 entrées gardé en mémoire (alertes et erreurs de la console, erreurs non capturées, rejets de promesses, requêtes échouées : méthode, chemin sans paramètres ni identifiants, statut), plus la route sans identifiants, la version, le navigateur, la taille de l’écran, le thème et l’heure. Les objets de la console ne sont jamais copiés. Le nettoyage (`js/nettoyage-journal.js`) retire courriels, téléphones, adresses, codes postaux, numéros longs et jetons dans le navigateur, puis le serveur le refait. L’heure est conservée en UTC et affichée en heure de Montréal.
- **Envoi.** `POST /api/signalements` (session requise, 10 par quart d’heure et par adresse, 640 Ko au plus). Le fournisseur se choisit dans cet ordre :
  1. **API FreeScout**, seulement si les trois secrets `FREESCOUT_URL` (https), `FREESCOUT_API_KEY` et `FREESCOUT_MAILBOX_ID` existent. Ce chemin demande le module payant « API & Webhooks » de FreeScout : ce n’est pas le défaut.
  2. **Courriel vers la boîte FreeScout** (chemin gratuit, forfait Cloudflare). FreeScout crée le billet à la réception du courriel (IMAP), avec la capture et le journal en pièces jointes. Voir [la configuration](docs/billets-freescout.md).
  3. **Repli de la démo** : l’onglet **Signalements** de l’espace d’administration, avec la capture (servie par `/admin/capture`, réservée à la session d’administration) et le journal.
  Si l’envoi vers FreeScout refuse ou ne répond pas, le billet va dans l’administration : rien ne se perd. Quand le billet est transmis, l’administration ne garde ni image ni journal, seulement le texte et la référence. Dans D1, les pièces sont dans la table `signalements_pieces` (migration idempotente, `schema/002_admin.sql`). Un signalement traité peut être retiré depuis l’onglet Signalements, après confirmation ; l’événement est noté dans le Journal.

## Publier

La démo est publiée par Cloudflare Pages, branché sur ce dépôt : chaque PR reçoit un aperçu et `main` est déployée. C’est là que `functions/_middleware.js` ferme la démo derrière une connexion. Il n’y a pas de publication GitHub Pages : elle servirait le site sans cette protection.

## Vérifier

```bash
node --test
```

Node 22 ou plus récent. Aucun paquet à installer.

## Licence

[GNU AGPL-3.0 ou ultérieure](LICENSE). Droits d’auteur : Charles Tison, 2026.

Le code repris (PDF.js sous Apache-2.0 ; qrcode-generator et ALTCHA sous MIT ; pictogramme Accès [Lucide](https://lucide.dev) `key-round` sous ISC), les polices (Inter et Fraunces sous SIL OFL 1.1 ; Foxit et Liberation, jointes à PDF.js) et la charte reprise du Socle sont crédités dans [`THIRD_PARTY.md`](THIRD_PARTY.md). Le texte de chaque licence est joint à côté des fichiers.

La même liste est publiée dans la démo, sans connexion, à `/licences/`. La page de connexion (« Normes, sécurité et licences libres ») et le bas de la barre de navigation y mènent.
