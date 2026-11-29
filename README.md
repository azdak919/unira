# Unira

Démo cliquable d’**Unira**, coopérative de solidarité en inclusion financière au Québec. Une personne membre voit sa carte, son solde et ses demandes. L’intervenante communautaire de son organisme voit les mêmes faits, dans les limites du consentement.

Tout est fictif : noms, organisme, montants. Aucune banque n’est branchée.

L’interface reprend la coquille de l’[espace de rédaction du Socle](https://github.com/azdak919/le-socle) (barre latérale, en-tête, cartes, pastilles, boutons, couleur prune). Le mot **Unira** remplace la brique du Socle. Le PHP du Socle n’est pas repris : il sert un journal réel, avec une base et des comptes. Ici, une page statique suffit pour ouvrir la démo et la publier.

## Ouvrir la démo

Depuis ce dossier :

```bash
python3 -m http.server 8765
```

Puis ouvrez <http://127.0.0.1:8765/>.

`npm start` fait la même chose, sans installation. Ouvrir `index.html` directement peut échouer : le navigateur bloque alors la lecture de `data/scenario.json`.

## Basculer de vue

Le sélecteur **Membre / Intervenant** est dans l’en-tête, sur chaque écran. Un clic change de côté.

- **Membre** : l’écran de Camille Bérubé (solde, carte, opérations, épargne, demande d’aide, rendez-vous, messages).
- **Intervenant** : l’écran de Samira Nguyen, à la Maison des Berges (tableau de bord, personnes accompagnées, demandes, rendez-vous, notes, messages).

Le clavier fonctionne : tabulation jusqu’au sélecteur, puis flèches gauche et droite. Le bouton actif est indiqué.

Le même scénario est des deux côtés. Camille a écrit, le 2026-11-28 : « J’ai de la misère à payer le loyer de décembre. » Cette demande est sur son écran Aide et sur le tableau de bord de Samira. Un message, un rendez-vous (2026-12-02 à 14 h 30) et un objectif d’épargne sont aussi partagés.

Ce que vous ajoutez reste dans ce navigateur (`localStorage`) :

- une demande ou un message envoyé d’un côté se lit de l’autre ;
- « Je m’en occupe » change l’état que Camille voit ;
- « Mettre 10 $ de côté » baisse le solde et avance l’objectif, visible sur la fiche si le consentement le permet.

**Revenir au début**, en bas de la barre, efface ces ajouts. Les notes d’accompagnement ne sont pas montrées à la personne membre. Sans consentement, le solde reste caché : c’est le cas d’Aïcha Diallo.

## Publier

Le workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) déploie la page **seulement depuis `main`**. Il ne s’active pas tout seul : dans les réglages du dépôt, il faut choisir GitHub Pages avec la source « GitHub Actions ». Un dépôt privé peut en plus exiger une offre qui inclut Pages.

## Vérifier

```bash
node --test
```

Node 22 ou plus récent. Aucun paquet à installer.

## Licence

[GNU AGPL-3.0 ou ultérieure](LICENSE). Droits d’auteur : Azdak, 2026. Contact : [azdak-qc@proton.me](mailto:azdak-qc@proton.me).

Les polices et la charte reprise du Socle sont créditées dans [`THIRD_PARTY.md`](THIRD_PARTY.md).
