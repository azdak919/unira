# Journal des accès : références et état

Ce document explique à quoi le journal des accès d’Unira se rattache et ce qui reste à faire. Ce n’est pas un avis juridique. Les citations ci-dessous viennent des sources consultées le 5 décembre 2026 ; à revérifier avant toute décision.

## Ce que fait le journal

Pour chaque dossier, un journal ajoute une entrée à chaque demande, acceptation, refus, retrait (par module ou entier), changement d’équipe et consultation d’un module par un intervenant. L’usager le lit dans Plus > Accès > Journal, du plus récent au plus ancien, filtrable par intervenant ou par module.

Chaque entrée contient :

| Champ | Contenu |
| --- | --- |
| `qui` | identifiant, nom, organisme et rôle de l’intervenant |
| `date`, `heure` | moment de l’action (heure locale de la démo) |
| `module`, `objet` | module concerné (Courrier, Coffre-fort, etc.), élément précis s’il y a lieu |
| `action` | consultation, demande, acceptation, refus, retrait, renouvellement, équipe, modification (une démarche : étape cochée ou décochée par l’équipe ou par l’usager ; pour l’équipe seulement : étape ajoutée, renommée, déplacée ou retirée, échéance, état, démarche ajoutée ou retirée) |
| `motif` | motif de la demande d’accès |
| `par` | usager ou intervenant |
| `accesId`, `nominatif` | l’accès qui a ouvert la lecture ; l’intervenant était-il nommé dans la demande |
| `inhabituel` | codes de détection (voir plus bas) |
| `precedent`, `hash` | chaînage par empreintes |

## Intégrité : chaînage par empreintes

- Chaque entrée porte l’empreinte SHA-256 de son contenu et celle de l’entrée précédente. La première cite 64 zéros.
- `verifierJournal` recalcule la chaîne. Modifier un champ, retirer une entrée, en insérer ou en déplacer une fait échouer la vérification à l’endroit de l’altération ; un journal altéré s’affiche « Journal altéré ».
- Test : `test/journal-acces.test.js` (altération d’un champ, retrait, insertion, déplacement, recalcul de l’empreinte d’une seule entrée, relecture depuis le stockage).
- Seul `ajouterEntree` écrit dans le journal ; les entrées sont figées ; un test de source vérifie qu’aucun autre fichier n’assigne, ne trie ni ne supprime le journal.
- Limite connue : une chaîne seule ne révèle pas le retrait des dernières entrées. Il faut ancrer l’empreinte de la dernière entrée ailleurs (cible de production).
- Les empreintes sont un indicateur d’altération, pas une preuve légale : la démo tourne dans le navigateur de la personne.

## Accès inhabituels

Deux règles simples, marquées d’une icône dans le journal de l’usager :

- hors des heures (avant 7 h ou à partir de 20 h) ;
- consultation par un intervenant dont le nom ne figure pas dans la demande d’accès (accès par l’équipe).

Les seuils sont ceux de la démo (`js/journal-acces.js`) ; ils devront être fixés avec les organismes.

## ISO 27789 (Informatique de santé — Pistes d’audit pour les dossiers de santé électroniques)

Édition 2021. Source : [ISO 27789:2021](https://www.iso.org/standard/75313.html). Seul l’aperçu public de la norme a été lu (début de la norme et table des matières) ; les clauses 7 à 9 ne sont citées que par leur titre.

Ce que la norme demande, d’après les clauses lues, et ce que fait Unira :

| Clause | Exigence | Unira |
| --- | --- | --- |
| 5.1.3 | Identifier sans ambiguïté les utilisateurs et déterminer qui a accédé aux données | `qui.id` et `qui.nom` de l’intervenant |
| 5.1.4 | Montrer le rôle de l’utilisateur au moment de l’action | `qui.role` et `qui.organisme` |
| 5.1.5 | Créer un enregistrement d’audit sécurisé à chaque lecture, création, mise à jour ou archivage | une entrée à chaque consultation de module ; chaîne d’empreintes ; écriture serveur à faire |
| 5.2.1 | Détecter les accès non autorisés et les abus de privilèges | marquage des accès inhabituels |
| 5.2.2 | Permettre à la personne de savoir qui a accédé à son dossier et quand, et de vérifier la conformité à ses directives de consentement | journal lisible par l’usager ; `nominatif` compare l’accès au consentement |
| 5.2.3 | Conserver de quoi déterminer quelles actions ont été faites, quand et par qui | `action`, `date`, `heure`, `qui` |
| 7.2.3 | (titre) Date et heure de l’événement | `date`, `heure` ; heure UTC à ajouter en production |
| 7.3.6 | (titre) Motif d’utilisation | `motif` |
| 9.4 | (titre) Confidentialité et intégrité des pistes d’audit | chaînage ; cloisonnement serveur à faire |

Écarts connus : Unira n’emploie pas les codes d’événement de la norme (identifiant d’événement, code d’action C/R/U/D/E, etc.) ; il ne prétend pas être conforme à la norme. Un export dans ce format serait un travail ultérieur.

## Loi sur les renseignements de santé et de services sociaux (RLRQ, chapitre R-22.1)

Source : [LégisQuébec, R-22.1](https://www.legisquebec.gouv.qc.ca/fr/document/lc/R-22.1), version à jour au 15 octobre 2026.

- **Article 103** (non en vigueur à la date de consultation) : l’organisme doit journaliser l’ensemble des accès aux renseignements qu’il détient, ou toutes autres utilisations par son personnel et les professionnels qui y exercent, ainsi que les communications ; la journalisation doit permettre de savoir quel renseignement a été consulté, qui y a accédé ou l’a reçu, et la date et l’heure. Le deuxième alinéa prévoit un rapport annuel au ministre, qui exclut les accès faits par un intervenant dans un contexte d’offre de services de santé et de services sociaux.
- **Article 90** : le ministre définit par règlement des règles de gouvernance, notamment sur la journalisation et la surveillance des journaux.
- **Article 105** : la politique de gouvernance de l’organisme contient notamment les mécanismes de journalisation et les mesures de sécurité.
- **Article 265** : de l’entrée en vigueur de l’article 18 jusqu’à celle de l’article 103, l’organisme du secteur de la santé et des services sociaux inscrit dans un registre toute communication d’un renseignement (nature, destinataire, finalité et justification).

Ce que cela veut dire pour Unira :

- Le journal d’Unira reprend les éléments de l’article 103 (quel renseignement, qui, quand) et ajoute le rôle, le motif et le module.
- Les obligations de la loi visent les organismes du secteur de la santé et des services sociaux. Que cela s’applique à Unira, à ses organismes partenaires ou aux deux reste à établir par le responsable ; ce document ne le tranche pas.
- Les articles 90, 103 et 105 renvoient à un règlement et à une politique : ils ne fixent pas de format précis du journal.

## Loi 25

La Loi modernisant des dispositions législatives en matière de protection des renseignements personnels est traitée dans [audit-vie-privee.md](audit-vie-privee.md) et [efvp-brouillon.md](efvp-brouillon.md). Le journal fait partie de l’EFVP à faire valider.

## Reste à faire avant la production

- Écrire chaque entrée côté serveur au Québec, au moment de la lecture, dans une table en ajout seulement (aucune modification ni suppression pour le rôle applicatif).
- Ancrer l’empreinte de la dernière entrée hors de la base ; vérifier la chaîne à l’ouverture du journal.
- Inscrire l’heure en UTC en plus de l’heure locale.
- Fixer la durée de conservation du journal avec le responsable de la protection des renseignements personnels.
- Faire valider les règles d’accès inhabituel avec les organismes.
- Inscrire le journal dans la politique de gouvernance (article 105) et dans l’EFVP.
