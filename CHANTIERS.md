# Chantiers

Ce qui reste à brancher avant la production. Rien de ceci n’est créé : aucune ressource Cloudflare n’existe pour ces points, la démo tourne sans.

## Brouillons de courriel : du stockage de démo à Worker et D1

### Où on en est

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

### Modèle visé

1. **Copie locale immédiate** après une pause de saisie d’environ 1 s (`DELAI_ENREGISTREMENT_MS`) : IndexedDB en production (même interface, remplace `stockage`).
2. **Envoi groupé** au serveur toutes les 10 à 15 s (`CADENCE_SYNCHRO_MS`, 12 s) quand il y a des écritures en attente, et tout de suite à `pagehide` et `visibilitychange` (page cachée). Un seul appel porte tous les brouillons modifiés et toutes les suppressions.
3. **Identifiant stable** par brouillon (`brouillon-…`, créé à la première frappe), **horodatage** `modifieLe` (millisecondes) à chaque écriture.
4. **Dernière écriture gagne** : le serveur n’accepte une écriture que si son `modifieLe` est plus récent que celui qu’il a. À égalité, il garde la version qu’il a. Le client applique la même règle à la lecture (`fusionner`).
5. **Déconnexion** : dernier envoi groupé, puis la copie locale est effacée, journal compris (téléphone partagé). Couvert par `test/brouillons-store.test.js`.

### Branchement en production (Cloudflare, forfait gratuit)

- **Worker** (Pages Functions, comme `functions/`), derrière la session existante :
  - `POST /api/brouillons/lot` : `{ brouillons: [...], supprimes: [{ id, modifieLe }] }` ; réponse : les versions retenues ;
  - `GET /api/brouillons?depuis=<modifieLe>` : lecture au démarrage et à la reprise d’un autre appareil.
- **D1** : une table `brouillons_courriel` (`id` texte clé primaire, `personne_id`, `modifie_le` entier, `supprime` 0 ou 1, `iv`, `chiffre` blob), un index sur (`personne_id`, `modifie_le`). Écriture par `INSERT … ON CONFLICT(id) DO UPDATE … WHERE excluded.modifie_le > brouillons_courriel.modifie_le`. Les suppressions restent comme pierres tombales 30 jours, puis un nettoyage planifié (Cron Trigger) les retire.
- **Chiffrement des brouillons** : destinataire, objet et corps sont chiffrés dans le Worker avec AES-GCM 256 (WebCrypto) avant d’aller dans D1. La clé de chaque personne est dérivée (HKDF) d’un secret du Worker (`BROUILLONS_CLE`) et de l’identifiant de la personne ; un identifiant de version de clé accompagne chaque ligne pour permettre la rotation. D1 ne voit que `id`, `personne_id`, `modifie_le`, `supprime`. Le journal local d’IndexedDB n’est pas chiffré : c’est la raison de l’effacement à la déconnexion.
- **Aucune ressource n’est créée** tant que ce chantier n’est pas lancé : ni base D1, ni secret, ni Cron.

### Budget : environ 100 000 écritures par jour en gratuit

Le forfait gratuit de D1 compte environ 100 000 lignes écrites par jour (à vérifier au moment du branchement, avec les index, qui comptent aussi). Une écriture par brouillon modifié et par envoi groupé :

- une rédaction active de 5 minutes fait au plus 25 envois (un toutes les 12 s) et seulement quand la saisie a changé ; on compte 25 lignes écrites, 50 avec l’index ;
- 100 000 ÷ 50 ≈ 2 000 rédactions de 5 minutes par jour, avant toute marge ;
- on garde la moitié de marge : viser **1 000 rédactions longues par jour**, ce qui est très au-dessus de l’usage prévu ;
- pour réduire encore : allonger la cadence à 15 s, ne pas envoyer tant que rien n’a changé (déjà le cas : le journal est vide), supprimer l’index si les lectures par `personne_id` restent rares.

Si le plafond est atteint, D1 refuse les écritures : le client garde la copie locale et réessaie au prochain envoi (le journal n’est vidé qu’après une réponse réussie).
