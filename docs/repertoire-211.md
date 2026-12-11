# Répertoire du 211 dans Ressources

Ressources n’a **qu’une source : le répertoire du 211 Québec et régions** (aide alimentaire, logement et biens matériels à 12 km ou moins du centre-ville de Québec). Les fiches viennent du Centre d’information et de référence (CIR) Québec et régions, **avec son autorisation**. La démo ne garde plus de fiche écrite à la main.

## Ce que montre la page

- Une recherche (nom, quartier, service), puis les filtres en questions (ci-dessous). Les catégories **présentes dans les fiches** sont les premiers choix de « Quoi ? ». Jamais de liste écrite à la main.
- Le nombre de ressources est annoncé aux lecteurs d’écran. « Voir plus » ajoute 12 fiches.
- Chaque fiche : étiquette de catégorie, heures, adresse, **le numéro qui appelle** (action principale), « Voir sur la carte », « Copier ». Les rubriques S’y rendre, Public, Apporter, À savoir et Frais ne s’affichent que si le 211 a une donnée (transport en commun, clientèle desservie, modalité de demande et documents, commentaires publics, frais). Sur téléphone elles se replient sous la fiche.
- Aucune mention de source par fiche. Le crédit du CIR et la date de mise à jour paraissent une fois, en bas.
- « Appeler le 211 » est un bouton discret. Sans répertoire côté serveur, la page le dit et ne garde que ce bouton.
- Côté intervenant, avec un usager choisi, chaque fiche porte une case pour la mini-liste par texto (jusqu’à trois fiches).

## Catégories importées (puces)

Le 211 classe ses fiches par codes. L’importateur lit ceux-ci et leur donne un mot simple, qui devient la puce de filtre :

| Puce | Codes du 211 | Contenu |
| --- | --- | --- |
| Hébergement d’urgence | `BH-1800` | refuges, La Halte |
| Santé | `LN` | établissements de soins ambulatoires, cliniques |
| Droits et justice | `FT`, `FN-1900` | services juridiques, soutien des victimes |
| Repas | `BD-5000`, `BD-1800` | soupes populaires, aide alimentaire d’urgence |
| Hygiène et douches | `BM-6500.6500` | besoins personnels et de toilette : douches, buanderie, articles d’hygiène |
| Vêtements et articles de base | `BM-6500` | friperies, biens et articles personnels |
| Logement | `BH-8300`, `BH-7000` | logement subventionné, possibilités de logement |

Une fiche trouvée sous plusieurs codes garde la première catégorie de ce tableau comme étiquette et reste filtrable sous toutes les autres (`categories` dans la fiche).

## Affiner (filtres fins)

Des puces toujours visibles (sans section à ouvrir), rangées par question, comme dans un répertoire de ressources :
**Quoi ?** (les catégories des fiches, puis se laver ou faire sa lessive, déjeuner, dîner, souper, paniers de nourriture et épicerie), **Pour qui ?** (hommes,
femmes, familles et enfants, jeunes, aînés, personnes immigrantes, autochtones ; « hommes et femmes » ne compte pour aucune des
deux), **Quand ?** (en semaine, fin de semaine, matin, après-midi, soir ou nuit, lus dans les plages « 9 h-16 h » de l’horaire),
**Comment ?** (sans rendez-vous, gratuit). Rien de coché : tout s’affiche. Plusieurs choix d’une même question s’additionnent ;
d’une question à l’autre, ils se combinent.
Chaque puce montre son nombre de fiches.

- Les filtres sont **lus dans le texte des fiches** (heures, commentaires publics, clientèle, frais) : rien d’inventé.
  Une puce n’apparaît que si au moins une fiche y répond. Au Québec : déjeuner = matin, dîner = midi, souper = soir ;
  « midi » dans des heures n’est pas un dîner.
- Même groupe : l’un **ou** l’autre ; groupes différents : l’un **et** l’autre (comme les répertoires 211 et findhelp).
- **À vérifier avec les vraies fiches** (session ouverte) : la page lit des motifs (`FILTRES_PRECIS_211`,
  `js/repertoire-211.js`). Si un motif attrape trop ou trop peu, on l’ajuste là ; si le 211 donne un jour un champ
  structuré (repas, clientèle), l’importateur devra le préférer au texte.

## Ce que le 211 n’a pas (vérifié le 7 décembre 2026)

Après lecture des listes réelles à 12 km du centre-ville de Québec, ces anciennes fiches locales sont **dans** le 211 : Lauberivière (soupe populaire, La Halte, centre de jour, hébergements), Café Rencontre du Centre-ville, Maison Dauphine (« Dauphine (La) »), Clinique SPOT, Office municipal d’habitation de Québec. **Manquent encore** : le Centre de justice de proximité de Québec (seul celui du Nunavik y figure ; Info Justice Capitale-Nationale est là) et la ligne SOS violence conjugale. La friperie du Café Rencontre n’a pas de fiche propre (le Café Rencontre est classé sous Repas et sous Vêtements). Rien n’est inventé à leur place.

## Où on le trouve

- **Usager** : menu Ressources.
- **Intervenant** : menu Ressources, sans choisir d’usager, pour consulter. La mini-liste par texto part toujours du dossier d’un usager (Dossier → Ressources), parce qu’elle s’envoie à quelqu’un.

## Comment les fiches arrivent

1. Chaque lundi, le flux GitHub **Répertoire du 211** (`.github/workflows/repertoire-211.yml`) lance `scripts/ressources-211/importer.mjs`.
2. L’importateur lit les listes par catégorie (`/tresults.asp?TC=BH-1800`, `LN`, `FT`, etc.), garde les dossiers proches de Québec, puis lit chaque fiche (`/record/NUM`). **Une requête toutes les 5 secondes**, une seule à la fois, comme le demande le `Crawl-delay` du site. Environ 30 minutes.
3. Il écrit un fichier SQL qui remplace tout le répertoire dans D1 (tables `ressources_211` et `ressources_211_meta`, voir `schema/012_ressources_211.sql`). Sous 20 fiches utiles, l’import échoue sans rien écrire : D1 garde l’ancien répertoire si le site change de forme.
4. Le navigateur lit `/api/ressources-211`, **derrière la connexion**, sans cache (`no-store`).

## Ce qui ne se fait pas

- **Le navigateur ne contacte jamais le 211.** Le 211 ne voit donc ni qui cherche ni quoi. Aucun lien ne mène au 211 depuis une fiche.
- **Les fiches ne vont pas dans le dépôt public**, ni dans les artefacts du flux. Le journal du flux ne montre que des nombres. En local, la sortie va dans `sortie-211/` (ignoré par Git).
- Les logos et la taxonomie du 211 ne sont pas repris : seulement le nom de la catégorie de premier niveau.

## Mettre en marche

Dans les secrets du dépôt GitHub (Settings → Secrets and variables → Actions) :

| Secret | Valeur |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Jeton Cloudflare limité à **D1 : modification** sur le compte |
| `CLOUDFLARE_ACCOUNT_ID` | Identifiant du compte Cloudflare |
| `UNIRA_D1_NOM` | Nom de la base D1 reliée à Pages sous `UNIRA_DB` |

Sans ces secrets, le flux s’arrête proprement et Ressources montre seulement la sélection. Lancer un premier import : onglet Actions → Répertoire du 211 → Run workflow.

## Essayer en local

```bash
node scripts/ressources-211/importer.mjs --categories BD-5000 --max 5 --minimum 1 --sortie /tmp/211
```

Options : `--categories` (codes du tableau ci-dessus), `--rayon` en km (12), `--max` fiches lues, `--delai` en secondes (5 au minimum), `--minimum` (20), `--sortie`.

Tests : `node --test test/repertoire-211.test.js` (pages fictives qui imitent OpenCIOC) et `node e2e/repertoire-211.mjs` (recherche, catégorie, Afficher plus, aucun débordement ni requête hors du domaine).
