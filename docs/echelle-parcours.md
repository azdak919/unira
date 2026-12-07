# Échelle du parcours Unira

Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.

Le parcours montre où en est une personne dans chaque domaine de sa vie, avec des mots plutôt qu’un chiffre. L’échelle est propre à Unira et suit la licence du dépôt (AGPL-3.0 ou version ultérieure). Le code est dans `js/parcours.js` (logique) et `js/parcours-ui.js` (écrans). Dans la démo, la page « Sur quoi repose cette échelle » (`#/membre/parcours/echelle`) reprend ce texte.

## Cinq stades

| Stade | Ce que ça veut dire |
| --- | --- |
| Ça presse | Un besoin urgent. On s’occupe d’abord de l’essentiel, avec de l’aide tout de suite. |
| On en parle | La situation pèse. On met des mots dessus et on regarde ce qui est possible, à votre rythme. |
| On s’organise | Un plan prend forme. On choisit une première étape et ce qu’il faut pour la faire. |
| Ça avance | Des démarches sont en cours et donnent des résultats. Il peut encore y avoir des hauts et des bas. |
| Ça tient | C’est stable pour le moment. On garde ce qui marche ; l’aide reste là au besoin. |

Un domaine sans repère affiche « Pas encore regardé ».

Dans la vue de l’équipe, deux formulations passent à la troisième personne : « au rythme de la personne » (au lieu de « à votre rythme ») et « si la personne le veut » (au lieu de « si vous le voulez »). La personne continue de voir le « vous ».

## Règles

1. **Jamais de note ni de pourcentage.** Un stade est un mot. On n’additionne jamais les domaines et on ne calcule aucun score global. L’outil sert à suivre une personne avec elle, pas à classer des gens ou des organismes (Johnson et Pleace, 2016).
2. **Rien ne change sans la personne.** Elle place ses repères elle-même. Une proposition de l’équipe arrive dans ses « choix à faire » : elle répond oui, « pas tout à fait » (et choisit un autre stade) ou non. Chaque entrée de l’historique porte le nom de la personne qui l’a validée.
3. **Un retour en arrière n’est pas un échec.** La frise le montre en toutes lettres (« Retour en arrière »), avec un anneau au lieu d’un point plein, dans la même couleur que les avancées. Le modèle transthéorique fait des rechutes une étape normale du changement.
4. **Aucun domaine n’en débloque un autre.** Ce n’est pas un arbre à débloquer. Les prochaines étapes sont des idées, jamais des prérequis. Le logement, en particulier, ne dépend de rien (Logement d’abord).
5. **La personne choisit ce qui est suivi et qui le voit.** Justice et consommation ne sont suivis que si elle les ajoute. Un organisme voit le parcours seulement s’il a un accès actif et que la personne le lui a partagé (ou a donné l’accès complet).
6. **L’information n’est jamais portée par la seule couleur.** Chaque stade est écrit ; la ligne de progression est doublée d’un texte pour les lecteurs d’écran.

## Dix domaines

Logement ; revenu et budget ; emploi, études et occupations ; santé physique ; santé mentale et bien-être ; papiers d’identité et droits ; réseau social et famille ; justice ; consommation ; vie quotidienne.

La liste croise les dix domaines de l’Outcomes Star pour l’itinérance et les domaines de la Self-Sufficiency Matrix (et de sa version néerlandaise, qui en garde onze). Le domaine « motivation et responsabilité » de l’Outcomes Star est volontairement écarté : il juge la personne plutôt que sa situation.

## Choix tracés

L’intervenant ou l’intervenante compose une question (cases à cocher avec « Autre » et un champ, choix unique, échelle, texte court) ou part d’un modèle. Elle arrive dans les choix à faire de la personne, sur son accueil, où elle répond directement ; la carte porte le nom de l’auteur, l’organisme et le motif. Un modèle remplit tout le formulaire ; « Modifier » ouvre le détail. Dans « Questions et réponses », chaque entrée tient en trois lignes : la question, la réponse, l’auteur et la date. La réponse est gardée avec sa date ; « Je préfère ne pas répondre » est aussi gardé, sans reproche. Pour un choix unique lié à un domaine (ex. « Où dormez-vous ces temps-ci ? »), la personne peut cocher « Mettre aussi à jour mon parcours ».

## Sources

- MacKeith, J. (2011). The development of the Outcomes Star: a participatory approach to assessment and outcome measurement. *Housing, Care and Support*, 14(3), 98-106. <https://doi.org/10.1108/14608791111199778>
- Triangle Consulting Social Enterprise et London Housing Foundation. *Homelessness Star*. <https://outcomesstar.com.au/getting-started/see-the-stars/homelessness-star/>. Les libellés de l’Outcomes Star sont protégés par le droit d’auteur : Unira ne les reprend pas, ni en anglais ni traduits.
- Johnson, G. et Pleace, N. (2016). How do we measure success in homelessness services? Critically assessing the rise of the Homelessness Outcomes Star. *European Journal of Homelessness*, 10(1), 31-51. <https://www.feantsa.org/files/Observatory/Journals/Volume-10/v10-1/10-1_article_2.pdf>
- Fassaert, T., Lauriks, S., van de Weerd, S., Theunissen, J., Kikkert, M., Dekker, J., Buster, M. et de Wit, M. (2014). Psychometric properties of the Dutch version of the Self-Sufficiency Matrix (SSM-D). *Community Mental Health Journal*, 50(5), 583-590. <https://doi.org/10.1007/s10597-013-9683-6>
- Prochaska, J. O. et DiClemente, C. C. (1983). Stages and processes of self-change of smoking: toward an integrative model of change. *Journal of Consulting and Clinical Psychology*, 51(3), 390-395. <https://doi.org/10.1037/0022-006X.51.3.390>
- Prochaska, J. O. et Velicer, W. F. (1997). The transtheoretical model of health behavior change. *American Journal of Health Promotion*, 12(1), 38-48. <https://doi.org/10.4278/0890-1171-12.1.38>
- Tsemberis, S., Gulcur, L. et Nakae, M. (2004). Housing First, consumer choice, and harm reduction for homeless individuals with a dual diagnosis. *American Journal of Public Health*, 94(4), 651-656. <https://doi.org/10.2105/AJPH.94.4.651>
- Goering, P., Veldhuizen, S., Watson, A., Adair, C., Kopp, B., Latimer, E., Nelson, G., MacNaughton, E., Streiner, D. et Aubry, T. (2014). *Rapport final du projet pancanadien Chez Soi* (*National At Home/Chez Soi Final Report*). Calgary : Commission de la santé mentale du Canada. <https://mentalhealthcommission.ca/resource/national-at-home-chez-soi-final-report/>

## Ce qui reste à faire avant un vrai déploiement

- Valider les libellés avec des personnes concernées et des équipes d’intervention (démarche participative, comme l’Outcomes Star l’a fait à l’origine).
- Faire relire les ressources citées dans les étapes suggérées (numéros de téléphone, noms de services) par un organisme de la région.
- Décider si l’échelle est aussi publiée sous une licence de contenu (par exemple CC BY-SA 4.0) pour qu’un autre organisme puisse la reprendre hors du logiciel.
