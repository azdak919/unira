# Répertoire du 211 dans Ressources

Ressources n’a **qu’une source : le répertoire du 211 Québec et régions** (aide alimentaire, logement et biens matériels à 12 km ou moins du centre-ville de Québec). Les fiches viennent du Centre d’information et de référence (CIR) Québec et régions, **avec son autorisation**. La démo ne garde plus de fiche écrite à la main.

## Ce que montre la page

- Une recherche (nom, quartier, service) et des **puces de filtre Material** sur une ligne qui défile : « Tout », puis les catégories **présentes dans les fiches**. Jamais de liste écrite à la main.
- Le nombre de ressources est annoncé aux lecteurs d’écran. « Voir plus » ajoute 12 fiches.
- Chaque fiche : étiquette de catégorie, heures, adresse, **le numéro qui appelle** (action principale), « Voir sur la carte », « Copier ». Les rubriques S’y rendre, Public, Apporter, À savoir et Frais ne s’affichent que si le 211 a une donnée (transport en commun, clientèle desservie, modalité de demande et documents, commentaires publics, frais). Sur téléphone elles se replient sous la fiche.
- Aucune mention de source par fiche. Le crédit du CIR et la date de mise à jour paraissent une fois, en bas.
- « Appeler le 211 » est un bouton discret. Sans répertoire côté serveur, la page le dit et ne garde que ce bouton.
- Côté intervenant, avec un usager choisi, chaque fiche porte une case pour la mini-liste par texto (jusqu’à trois fiches).

## Ce qui n’est pas dans le 211 importé

L’importateur ne lit que les catégories BD, BH et BM. Les anciennes fiches locales sur les soins, l’aide juridique, l’écoute et le répit-douche n’ont donc pas d’équivalent tant que d’autres catégories n’y sont pas ajoutées (`--categories`). Rien n’est inventé à leur place.

## Où on le trouve

- **Usager** : menu Ressources.
- **Intervenant** : menu Ressources, sans choisir d’usager, pour consulter. La mini-liste par texto part toujours du dossier d’un usager (Dossier → Ressources), parce qu’elle s’envoie à quelqu’un.

## Comment les fiches arrivent

1. Chaque lundi, le flux GitHub **Répertoire du 211** (`.github/workflows/repertoire-211.yml`) lance `scripts/ressources-211/importer.mjs`.
2. L’importateur lit les listes par catégorie (`/tresults.asp?TC=BD`, `BH`, `BM`), garde les dossiers proches de Québec, puis lit chaque fiche (`/record/NUM`). **Une requête toutes les 5 secondes**, une seule à la fois, comme le demande le `Crawl-delay` du site. Environ 30 minutes.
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
node scripts/ressources-211/importer.mjs --categories BD --max 5 --minimum 1 --sortie /tmp/211
```

Options : `--categories` (BD, BH, BM), `--rayon` en km (12), `--max` fiches lues, `--delai` en secondes (5 au minimum), `--minimum` (20), `--sortie`.

Tests : `node --test test/repertoire-211.test.js` (pages fictives qui imitent OpenCIOC) et `node e2e/repertoire-211.mjs` (recherche, catégorie, Afficher plus, aucun débordement ni requête hors du domaine).
