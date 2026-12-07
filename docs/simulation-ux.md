# Simulation UX multi-appareils : constats avant correction

Branche locale `ux/simulation-multi-appareils`. Rien n’est poussé et aucune PR n’est ouverte.
Mesures prises le 6 décembre 2026 (heure de Toronto) sur `main` à 911d92b (fusion de la PR #124).
Les constats importants ont été revérifiés ensuite sur `main` à 3f7fdfa (fusion de la PR #137).
Ceux qui sont déjà réglés sur `main` sont marqués **corrigé sur main**.

## Méthode

- Harnais : `e2e/simulation/` (`matrice.mjs`, `modes.mjs`, `personas.mjs`, `axe.mjs`, `analyse.mjs`, `inventaire.mjs`).
  Démo locale, avec `functions/_middleware.js` et les valeurs fictives des e2e. DEMO_PASS et SESSION_SECRET ne sont pas touchés.
  Le harnais se reconnecte pour chaque contexte, parce que la session membre ferme côté serveur après 3 minutes.
- Matrice : 3 672 combinaisons, toutes chargées. 36 écrans (18 Membre, 18 Intervenant) × 17 formats × clair/sombre × Chromium, Firefox et WebKit.
  - Téléphones : 320 à 430, puis 667×375 et 915×412 en paysage.
  - Tablettes : 768 et 820, en portrait et en paysage.
  - Ordinateurs : 1280 à 2560, plus le format porte de démo.
  - Les mesures par moteur sont dans `artifacts/simulation/avant/_mesures/`.
- Modes : application installée avec zones sûres, clavier virtuel, zoom à 200 et 400 %, grand texte, réduction des animations et de la transparence, forced-colors, prefers-contrast, clavier seul, 3G lente, coupure réseau, bouton Retour.
- Personas : 81 tâches chronométrées, avec le nombre de touchers et de saisies.
  - Mathieu : Android 360, puis un poste public à 1366.
  - Samira : bureau 1440, puis tablette 820.
  - Scénario croisé à 1280.
- axe-core : WCAG 2.0 à 2.2, A et AA, à 390 et à 1280, en clair et en sombre.
- Inventaire tiré du code : `docs/simulation-inventaire.md` (écrans, actions, champs et états).
- Captures : `artifacts/simulation/avant/écran_appareil-moteur_thème.png`. Les parcours sont dans `avant/parcours/`.

## Point de départ (avant tout changement)

`npm test` : 604 sur 604. Les 15 scripts `e2e/` passent tous (code 0).
**Aucun test n’échouait au départ.** Les journaux sont dans `/workspace/unira-simulation-notes/`.

## Tableau des problèmes

Gravité : bloquant, majeur, mineur ou cosmétique. Effort : S (moins d’une heure), M (une demi-journée), L (plus).

| # | Écran | Appareil | Persona | Description | Gravité | Effort | Correctif proposé |
|---|---|---|---|---|---|---|---|
| 1 | Mon parcours, Échelle, Accès, Consentements, Dossier > Parcours | tous les formats, Chromium et WebKit (Chrome Android, Safari iOS, Chrome et Edge) ; pas Firefox | les deux | Les `.sr-only` (position: absolute) sous `.admin-cadre`, qui n’est pas positionné, rallongent le **document** de 1 300 à 8 400 px. Au bout du contenu, la molette ou le doigt continue sur une **page blanche** (capture `m-acces-bas-de-document_tel-412-chromium_clair.png`). Toujours présent sur main 3f7fdfa. La PR #128 n’a masqué l’effet que sur Messages et Agenda. | **bloquant** | S | `.admin-cadre { position: relative; }`, ou `contain: paint`, à la source. Ajouter un test e2e : `scrollHeight` du document égal à `innerHeight` sur toutes les routes. |
| 2 | Courriel, Textos, Téléphone | téléphone en paysage 915×412 (et 768 paysage) | Mathieu | La mise en page à panneaux (≥ 48rem de large) écrase les listes : une seule conversation visible, et le lecteur affiche « Choisissez un courriel » sur 20 px. Toujours présent sur main. | majeur | S | Exiger aussi une hauteur minimale (≈ 32rem) dans la requête des panneaux. Sous ce seuil, garder la vue téléphone. |
| 3 | Dossier d’un usager | téléphone 667×375 ; 320 portrait | Samira | En-tête de 119 px (bandeau d’usager) + bandeau démo 18 + barre du bas 60 : **53 %** de la hauteur en paysage, 31 % à 320. | majeur | M | Fusionner le bandeau d’usager dans le titre (« Dossier · Mathieu Bérubé » et une icône Changer). En paysage court, en-tête compact et barre du bas réduite. |
| 4 | Téléphone > Boîte vocale | 1280 à 1920, tablette en paysage | Mathieu | La page défile encore de 365 à 812 px : la liste n’a pas de hauteur contenue. Toujours sur main (« en cours ailleurs » : Téléphone en pleine hauteur). | majeur | S | **En cours ailleurs** (pleine hauteur Téléphone). À revérifier après la fusion. |
| 5 | Textos | 1280 et 1366 | Mathieu | La page défilait de 39 à 87 px. | majeur | — | **Corrigé sur main** (PR #128 et #131). Plus de défilement à 1280 sur 3f7fdfa. |
| 6 | Courriel | 915 en paysage | Mathieu | La pilule « + Nouveau dossier » est hors de l’écran, dans une rangée de pilules qui ne défile pas visiblement. | mineur | S | Rangée de pilules qui défile, avec un fondu en bord. Ou « + » en tête de rangée. |
| 7 | Téléphone (Récents, Contacts) | 320 | Mathieu | Les éléments de liste débordent à droite. Le bouton flottant Clavier couvre un nom de contact (« Clinique du Quai »). | majeur | S | `min-width: 0` sur le texte des `md-list-item`. Réserve de bas de liste égale à la hauteur du bouton flottant. |
| 8 | Téléphone (en-tête) | téléphones | Mathieu | Le lien « Mon numéro 418 555-0142 » sous le titre fait **17 px** de haut (sous le seuil de 24 px). | majeur (a11y) | S | Zone de toucher ≥ 44 px (padding de bloc), ou une ligne cliquable distincte. |
| 9 | Textos > fil | téléphones | Mathieu | « Voir le rendez-vous » 22 px, « Retour aux messages » 24 px. | majeur (a11y) | S | Classe de lien-action partagée avec `min-block-size: 44px`. |
| 10 | Près d’ici (Membre et Dossier) | téléphones et tablettes | les deux | Les numéros de téléphone font 24 px de haut. Le « 211 » fait 24×24. | mineur | S | Même lien-action, ou un bouton « Appeler » de 44 px. |
| 11 | Dossier | téléphones et tablettes | Samira | « Changer » (`btn-petit`) fait 36 px. | mineur | S | Hauteur de `btn-petit` à 44 px sur pointeur grossier (`@media (pointer: coarse)`). |
| 12 | Dossier > Démarches | téléphones et tablettes | Samira | Champs de 28 px de haut. | mineur | S | Jeton de hauteur de champ commun (48 px). |
| 13 | Rail de navigation (tablette) | 768 et 820 | les deux | Le `summary` « Affichage et démo » replié fait 31 px de large. | mineur | S | Cible de 44 px. |
| 14 | Mon parcours | téléphones | Mathieu | Le lien « Voir » de chaque carte fait 31 px de large. | cosmétique | S | Rendre toute la carte cliquable, ou utiliser un libellé plus long. |
| 15 | Accueil, Téléphone (clavier) | 390 et 1280 | Mathieu | axe `label-content-name-mismatch` (grave) : le nom accessible des jours du calendrier et des touches ne contient pas le texte visible (« 2 ABC », « dim. 6 »). | majeur (a11y) | S | Le nom accessible commence par le texte visible (WCAG 2.5.3). |
| 16 | Téléphone > Boîte vocale | 390 | Mathieu | axe `aria-required-parent` (critique) : des `md-list-item` sont hors de leur `md-list`. | majeur (a11y) | S | Envelopper la liste dans `md-list`, ou corriger le rôle. |
| 17 | Grands écrans | 1920 et 2560 | Samira | Le contenu est plafonné à 55 % puis 41 % de la largeur. L’accueil laisse 33 % puis 49 % de vide en bas. Documents : 38 % de large et 45 % de vide. Le dossier Courriel laisse jusqu’à 78 % de vide. | majeur (espace) | M | Monter la largeur maximale avec `clamp()` (env. 90rem). Grille à 3 colonnes pour l’accueil et le dossier au-delà de 100rem. Rendre les panneaux pleine hauteur. |
| 18 | Dossier (tableau de bord) | 1280 et plus | Samira | La grille laisse des trous. « Demander un consentement » domine la page alors que Samira cherche d’abord l’état et les rendez-vous. | majeur | M | Ordre : Compte et état, À faire, Rendez-vous, Documents, puis le consentement en action secondaire. Grille dense (`grid-auto-flow: dense`). |
| 19 | Usagers | tous | Samira | La liste ne trie pas d’abord ce qui demande une action (questions en attente, accès en pause). | majeur | M | Tri par défaut « À traiter » d’abord, avec une pastille du nombre. |
| 20 | Documents (cartes) | téléphones | Mathieu | La miniature et le bouton « Voir » font la même chose. Avec « Partage et historique » et « Sources », chaque carte fait environ 260 px. Le partage est caché dans un `details`. | majeur | M | Une seule action (la carte ouvre le document). Mettre « Partager » en bouton visible et garder l’historique dans le détail. |
| 21 | Documents | téléphones | Mathieu | Le toast « Document déposé. Il n’est pas partagé. » reste affiché après le partage et couvre les actions du bas. | majeur | S | Remplacer le toast à chaque action. Décaler les toasts au-dessus de la barre du bas et les fermer au changement d’écran. |
| 22 | Accueil | tous | Mathieu | Le prochain rendez-vous est répété (calendrier, puis carte « Mon prochain rendez-vous »). | mineur | S | Retirer la carte. Le calendrier le montre déjà. |
| 23 | Textes explicatifs | Accueil (« Une personne de l’équipe vous répond. Quelques mots suffisent. »), Courriel (« Au-delà, chaque envoi est confirmé… »), Textos (« Répondez quand vous voulez… »), Coffre (« Vos pièces d’identité et vos lettres sont protégées… »), dossier perso vide (« Ce dossier est vide. Ouvrez un courriel, puis choisissez… ») | tous | Mathieu | Ces phrases explicatives ou rassurantes vont contre la règle permanente. Elles sont toujours dans le code sur main. La PR #137 a retiré seulement celle de Support. | mineur | S | Retirer les phrases et garder seulement le libellé ou l’état (« Aucun courriel »). |
| 24 | Revenir au début | ordinateur | Mathieu | Replié dans « Affichage et démo ». Il faut 3 touchers pour le trouver. | mineur | S | Garder le repli (c’est un outil de démo) et l’ouvrir par défaut en mode démo. À décider avec Charles. |
| 25 | Cacher l’écran | téléphone | Mathieu | 2 touchers (via Plus). Sur ordinateur, c’est 1 bouton dans l’en-tête. | mineur | S | Icône « œil barré » dans l’en-tête téléphone, à côté de Quitter. |
| 26 | Courriel (dossier perso, ordinateur) | 1366 | Mathieu | Le dossier « Logement » vide est sélectionné, mais le lecteur affiche encore un courriel de la Boîte de réception. | mineur | S | Vider le lecteur au changement de dossier. |
| 27 | « Toujours là ? » | tous | Mathieu | Le texte dit « La session se fermera dans **18 s** ». C’est un compte à rebours visible, contraire à README (l. 100). « Ce que vous écriviez sera effacé de cet appareil » contredit aussi « rassure sur les brouillons ». | majeur | S | **Réservé : délai de session et décision documentée.** Proposition : retirer le nombre de secondes et la phrase sur l’effacement. |
| 28 | Tous les écrans Membre, Dossier | 390, grand texte (200 %, réglage Android « police très grande ») | les deux | Avec le texte agrandi, les cartes ne se replient pas. `.admin-cadre` (overflow-x: clip) **coupe** le contenu à droite sans permettre de défiler : boutons « Refuser » et « Envoyer ma réponse » dans Accès, champs du coffre, onglet **Plus** et « Changer d’usager » hors de l’écran, titre réduit à « A. ». Le zoom à 200 et 400 % (320 px CSS) passe, sauf Téléphone (#7). Capture `m-acces_grand-texte-390_clair.png`. | majeur (a11y) | M | Largeurs minimales en `min()` et en rem, `flex-wrap` sur les rangées de boutons, barre du bas avec libellés sur deux lignes ou icônes seules au-delà de 150 %. Test e2e : `font-size: 200%` à 390 et aucun élément interactif hors de l’écran. |
| 29 | Support (Membre et Intervenant), Dossier > Démarches | 1280, clavier seul | les deux | Focus sans anneau visible sur les liens de questions du Support et sur le champ d’échéance. Pas de piège au clavier ; un lien « Aller au contenu » est présent. | majeur (a11y) | S | Appliquer le jeton `:focus-visible` commun à ces liens et champs. |
| 30 | Accueil | 1280, clavier seul | Mathieu | « Voir l’agenda », « Ajouter un rappel » et « Voir et décider » sont partiellement couverts quand ils ont le focus (WCAG 2.4.11). | mineur | S | `scroll-padding-top` égal à la hauteur de l’en-tête collant. |
| 31 | Barre du bas | prefers-reduced-motion | Mathieu | Il reste 5 transitions (`onglet-icone`). | cosmétique | S | Les mettre sous `@media (prefers-reduced-motion: no-preference)`. |
| 32 | Chargement | 390 et 1280, 3G lente simulée (**abandonné**) | Mathieu | Environ 2 Mo non compressés et 64 requêtes à chaque ouverture (app.js 311 ko, unira.css 242 ko, material-web 191 ko). Sur une 3G lente, **rien n’apparaît avant 43 s** (DOMContentLoaded à 36 s) : le contenu attend la fin du chargement complet. CLS = 0 ; la page est prête en moins de 0,25 s en local. Le serveur local ne compresse pas : la durée réelle derrière Cloudflare sera plus courte. | majeur | M | Mesurer d’abord derrière Cloudflare (compression Brotli). Ensuite, afficher l’accueil avant les modules secondaires (parcours, téléphone, en `import()` différé). Ne rien mettre en cache dans le service worker (décision documentée). **Décision du 7 décembre 2026 : le test en 3G est abandonné**, ce réseau devant bientôt fermer au Canada. Rester sur le Wi-Fi et la 4G/5G. |
| 33 | Toutes | WebKit | — | Avertissement de console : `interactive-widget` n’est pas reconnu dans la balise viewport. Sans effet visible. | cosmétique | — | Rien à faire : la clé reste utile sur Chrome Android. |

Points vérifiés et conformes :
- Samira voit « Accès fermé » au courriel du dossier. Les vocaux sont mentionnés, sans contenu.
- Le coffre redemande le mot de passe à l’entrée et au retour.
- Quitter rapidement mène à `/sortie/`, et Précédent reste sur `/sortie/`.
- La touche 1 puis Appeler ouvre la boîte vocale, à 360 et à 1366.
- Le dialogue NIP de l’application installée fonctionne.
- Antirobot : pas de défi au 4ᵉ envoi. C’est conforme : README l. 80 le prévoit au-delà de 15 envois. Le palier 16 n’a pas été joué.
- La capture du signalement est masquée et peut être décochée.
- La réponse de Mathieu à une question apparaît chez Samira.
- Coupure réseau : on continue de naviguer dans la démo déjà chargée. Au rechargement, la page « Pas de connexion » s’affiche avec « Réessayer ».
- Bouton Retour (390 et 1280) : il remonte exactement la pile des écrans visités, puis sort de la démo. Le clavier virtuel ne couvre aucun champ actif (barre du bas masquée). Forced-colors et prefers-contrast : aucune perte mesurée.
- Firefox et WebKit donnent les mêmes résultats que Chromium (0 écran non chargé, 0 débordement horizontal), sauf pour le #1 : Firefox n’allonge pas le document.
- Application installée : le titre reste sous l’encoche simulée (55 px sous une zone de 47 px). Le dialogue « Choisissez un NIP » couvre le reste au premier lancement, comme prévu, donc la barre du bas n’a pas été mesurée dans ce mode.
- axe : aucune erreur de contraste, en clair comme en sombre. Aucune erreur de console ni requête en échec sur les 3 672 combinaisons, sauf l’avertissement WebKit du #33.
- Aucune action du bas n’est couverte par Quitter rapidement une fois la page défilée jusqu’au bout. Le « Journal » signalé plus tôt était un artefact du harnais.

## Suivi (6 décembre 2026, décision de Charles à 20 h 41)

Corrigés et fusionnés (PR #148 puis #151), vérifiés par `e2e/simulation-ux.mjs` (job `simulation-ux` de la CI) :

- **1** page blanche au bout du contenu ;
- **2, 3, 6** écran bas : vue téléphone en paysage, en-tête du dossier compact, plus rien hors de l’écran à 915×412 ;
- **4** Boîte vocale qui défile dans sa colonne ;
- **7, 9, 10, 11, 13, 14** cibles de 44 px au toucher (téléphone, 320 et tablette), Téléphone sans débordement à 320 ;
- **17** grands écrans : le contenu grandit au-delà de 90 rem ;
- **19** Usagers : « À traiter » d’abord ;
- **20, 21** Documents : partage visible, une seule action pour ouvrir, message remplacé à chaque action ;
- **22** rendez-vous en double retiré de l’accueil ;
- **23** phrases explicatives retirées ;
- **27** « Toujours là ? » : une phrase, « Je suis là », ni secondes ni décompte ;
- **28** grand texte à 200 % : rien de coupé (le titre d’en-tête reste tronqué, voir plus bas).

Lot suivant (7 décembre 2026, heure de Toronto) : **8, 15, 16, 29, 30** (étiquettes accessibles, noms qui contiennent le texte visible), **31** (transitions de la barre du bas sans mouvement si l’utilisateur le demande), cibles de 44 px dans les Démarches de l’équipe (l’exclusion du harnais est retirée ; une case ou un bouton radio dans une étiquette compte comme la cible de l’étiquette), titre d’en-tête à 200 % et bouton Téléphone à 320. **26** ne se reproduit plus : le dossier vide affiche « Choisissez un courriel. ».

Pas dans ce lot : **12** et **18** (autres chantiers), **24** et **25** (gardés tels quels), **32** (chargement différé, décision de Charles).

## Les simplifications qui auraient le plus d’effet

**Mathieu**
1. Supprimer la page blanche sous le contenu (#1). C’est le seul bloquant : une personne fatiguée croit que l’écran a planté.
2. Une seule action par carte de document, avec Partager visible (#20, #21). La tâche « déposer et partager » passerait de 7 touchers à environ 4.
3. Retirer les phrases explicatives restantes et la carte de rendez-vous en double à l’accueil (#22, #23). L’écran devient lisible du premier coup d’œil.
4. Cibles de 44 px partout sur téléphone, avec une classe de lien-action partagée (#8 à #14). Mise en page qui suit le grand texte d’Android sans rien couper (#28). Utile avec des gants, un écran fissuré ou une vue faible.
5. Garder la vue téléphone en paysage court (#2). Courriel et Textos redeviennent utilisables.

**Samira**
1. Usagers triés par « À traiter » (#19).
2. Tableau de bord du dossier réordonné et dense : état, à faire, rendez-vous, puis le consentement en secondaire (#18).
3. Mieux occuper les grands écrans avec une largeur `clamp()` et des grilles à 3 colonnes (#17).
4. En-tête du dossier compact sur tablette et en paysage (#3).
5. Cibles et champs à 44–48 px sur tablette (#11, #12).

## Ce que je ne recommande pas de changer

- **Pas de compte à rebours visible, pas de cache dans le service worker, l’intervenante ne lit pas les courriels, rien ne change au parcours sans l’accord de la personne.** Ce sont des décisions documentées. La simulation confirme qu’elles tiennent, sauf le nombre de secondes du #27.
- **La redemande du mot de passe du coffre** : elle ajoute un toucher, mais elle protège un poste public.
- **Quitter rapidement toujours visible** : il ne couvre aucune action une fois la page défilée.
- **Les délais de session (3, 5 et 15 minutes)** : ils sont courts pour la démo, mais conformes à README.
- **La boîte vocale par la touche 1, et l’appel à son propre numéro qui mène à la boîte vocale** : c’est le comportement attendu.
- **Le bandeau « Démo — données fictives »** : 18 px, utile en démo.

## En cours ailleurs (non traité ici)

- Champs d’identité séparés, sans téléphone ni courriel externe (PR #127 et #133, fusionnées).
- Consentements d’un an (PR #132, fusionnée).
- Registre des modules de démo et Réglages /admin (PR #129 et #130).
- Pleine hauteur pour Courriel, Textos, Téléphone et Agenda (PR #128 et #131, fusionnées). Il reste Téléphone > Boîte vocale (#4) et le paysage court (#2).
- L’icône de clé rognée (PR #128, fusionnée).
- La navigation par dossier d’usager (#122) et la date de naissance (#123).

## Correctifs qui attendent l’accord de Charles

- **#27** : texte « Toujours là ? » (délai de session et décision documentée).
- **#24** : « Revenir au début » ouvert par défaut (outil de démo, choix d’interface documenté).
- **Page « Pas de connexion »** (affichée par le service worker au rechargement hors ligne) : la phrase « Par sécurité, rien n’est gardé sur ce téléphone. » est une phrase rassurante. La retirer touche au service worker.
- **#32** : si le chargement différé est retenu, il ne doit rien mettre en cache (décision documentée sur le service worker).

## Ce qui n’a pas pu être vérifié

- Un vrai lecteur d’écran (seulement axe et l’ordre de tabulation simulé).
- Un vrai appareil iOS : WebKit seulement. Les témoins Secure sur http://127.0.0.1 ont été contournés en les rejouant sans Secure.
- Le comportement serveur réel sur Cloudflare.
- Pour Samira :
  - le rappel et la désactivation du cycle de vie (seule la pause a été jouée) ;
  - l’affichage limité d’une pièce d’identité au type et à la date d’expiration (le coffre de Samira demande le mot de passe d’abord) ;
  - le compteur de courriels du scénario croisé (rien de lisible n’a été trouvé à l’écran).
- Pour Mathieu, le déverrouillage par NIP après fermeture, et la reprise des brouillons après l’expiration de la session.
