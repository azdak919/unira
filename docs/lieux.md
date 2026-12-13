# Lieux et carte

Composant « Lieu » partagé, utilisé dans la fiche d’un rendez-vous, dans « Planifier une rencontre » et dans les fiches des Ressources (lieux locaux et répertoire du 211).

## Ce que voit la personne

- **Voir sur la carte** : un bouton dans chaque zone « Adresse » ou « Où ». Il ouvre une fenêtre par-dessus la page (feuille du bas sur téléphone, la même boîte que l’agenda). On y trouve l’adresse écrite, la carte avec un repère, **Itinéraire** et **Copier l’adresse**.
- **Itinéraire** ouvre l’application de cartes du téléphone : `geo:` sur Android, Plans sur iPhone (lien universel), OpenStreetMap ailleurs.
- **Une action principale par zone** : le numéro (appel) dans « Téléphone », « Voir sur la carte » dans « Adresse ». « Copier » devient un bouton discret, et son nom complet (« Copier le numéro », « Copier l’adresse ») est annoncé au lecteur d’écran.
- **Chercher un lieu** (Planifier) : une liste déroulante accessible (motif « combobox » de l’ARIA ; flèches, Entrée, Échap). Le choix remplit des champs séparés : Nom du lieu, Adresse, Ville, Code postal, puis Salle ou local. La saisie à la main reste possible. Le modèle de données ne change pas : les champs sont réunis dans le texte `lieu` du rendez-vous.
- Pas de bouton de carte pour « Au téléphone » ni « En ligne ».

## Confidentialité

Le navigateur ne parle qu’à Unira. Les fonctions Pages servent de relais :

| Route | Tiers | Ce qui part | Ce qui ne part pas |
| --- | --- | --- | --- |
| `/api/lieux?q=` | [Photon](https://photon.komoot.io/) (komoot) | le texte tapé, `lang=fr`, la zone du Québec | adresse IP, cookie, agent du navigateur, page d’origine, nom de l’usager |
| `/api/lieux?q=…&valide=1` (relais) | [Nominatim](https://nominatim.org/) (OpenStreetMap Foundation) | l’adresse cherchée, `accept-language=fr`, la zone du Québec, `countrycodes=ca` | idem |
| `/api/carte/tuiles/{z}/{x}/{y}.pbf` | [OpenFreeMap](https://openfreemap.org/) | les coordonnées de la tuile | idem |
| `/api/carte/polices/{police}/{plage}.pbf` | OpenFreeMap | Noto Sans, plage de caractères | idem |

- Les routes exigent une session, comme le reste de l’application.
- **Relais Nominatim.** Photon refuse les appels venus de Cloudflare (521 depuis les Pages Functions, 200 depuis un poste ; constaté le 11 décembre 2026). Après une panne, Photon est mis de côté 5 minutes. La [politique de Nominatim](https://operations.osmfoundation.org/policies/nominatim/) interdit la recherche lettre par lettre et limite toute l’application à 1 requête par seconde. Donc :
  - en tapant, seulement Photon ; s’il est en panne, la réponse porte `valider: true` et le champ dit « Appuie sur Entrée pour chercher. » ;
  - sur Entrée (recherche) ou au clic sur « Voir sur la carte » (`&valide=1`), Nominatim prend le relais, une requête par seconde au plus par isolat, au-delà : 503 « Recherche occupée » ;
  - même cache d’une heure, même agent `Unira-demo/1.0` ; la réponse porte `source: "nominatim"`.
- **Production** : ni Photon public ni Nominatim public. Voir `CHANTIERS.md`, « Lieux et carte en production ».
- Recherche : cache d’une heure (Cache API de Cloudflare), 40 recherches par minute et par personne (empreinte HMAC de l’adresse IP, jamais l’adresse elle-même), 30 par minute au plus vers Photon par isolat. C’est l’« usage raisonnable » demandé par komoot. Agent `Unira-demo/1.0` pour qu’on puisse nous joindre.
- Tuiles : zoom 0 à 14 seulement, cache d’un jour. Polices : liste fermée.
- La politique de sécurité du contenu ne change pas : `connect-src 'self'`, `img-src 'self' data: blob:`, `worker-src 'self' blob:`. Aucun hôte tiers n’y est ajouté.
- Forfait gratuit : Pages Functions (100 000 requêtes par jour), Cache API, aucune clé ni compte chez Photon ou OpenFreeMap.

## Carte

- [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) 6.21.0 (BSD-3-Clause), copie des modules ES dans `vendor/maplibre-gl/`.
- Chargée par import dynamique au clic sur « Voir sur la carte » : 302 Ko gzip (module), 150 Ko gzip (travailleur), 10 Ko gzip (CSS). **Rien au chargement de la page.**
- Style minimal écrit dans `js/lieu-carte.js` (eau, parcs, bâtiments, rues, noms des rues), clair et sombre. Pas d’icônes.
- Pas de zoom à la molette (`scrollZoom: false`) ; au toucher, deux doigts pour bouger la carte (`cooperativeGestures`). Boutons + et − de 44 px. La toile n’entre pas dans l’ordre de tabulation.
- Le cadre porte le texte de remplacement « Carte : <adresse> ».
- Attribution affichée : OpenFreeMap, © OpenMapTiles, données © les contributeurs d’OpenStreetMap (ODbL).
- **Repli** : si le module, WebGL, la recherche du lieu ou le réseau échoue (ou après 12 s), la carte cède la place à « Carte indisponible. ». L’adresse, Itinéraire et Copier restent.

## Poids au chargement initial

Mesuré avec `poids.mjs` (accueil, agenda et Ressources, 1280 px) : +3,9 Ko gzip (+11 Ko bruts), soit `js/lieu.js` (3,0 Ko gzip) et les règles CSS. La fenêtre, la recherche et MapLibre ne sont pas demandés avant le premier geste ; `e2e/lieux.mjs` le vérifie.

## Tests

- `test/lieux.test.js` : relais (aucun en-tête du navigateur transmis, limite, plafond, panne), chemins acceptés, style, composant, licences, imports dynamiques.
- `e2e/lieux.mjs` : rien de chargé au départ, fenêtre et carte, feuille du bas sur téléphone, Échap et retour du focus, repli quand MapLibre ou la recherche échoue, recherche au clavier et champs séparés.
