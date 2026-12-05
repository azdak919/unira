# Chantiers

Ce qui est fait dans la démo, et ce qui reste à brancher en production.

## Cycle de vie des comptes usagers

**Fait (démo)**

- **États** : Actif, En pause, Désactivé, Archivé. La logique est dans `js/cycle-vie.js`, un module pur et testé (`etapeCycleVie(compte, maintenant, reglages)`, `transitionsAFaire`, `appliquerTransition`, `poserPause`, `leverPause`, `restaurerCycle`). L’orchestration (permissions, destinataires, avis) est dans `js/store.js` (`evaluerCycleVie`, `restaurerCompte`, `mettreEnPause`, `reprendreCompte`).
- **Activité** : toute connexion de l’usager, toute action d’un intervenant ou du personnel actif au dossier, tout rendez-vous passé et toute note de suivi remettent le compteur à zéro. Une date future ne compte pas.
- **Délais par défaut**, réglables par organisme (liste des usagers, « Inactivité des comptes ») :
  - rappel à l’équipe active 30 jours avant la désactivation ;
  - désactivation après 180 jours sans aucune activité ;
  - archivage 12 mois après la désactivation.
  Bornes : rappel de 7 à 90 jours, désactivation de 60 à 730 jours, archivage de 3 à 60 mois.
- **Pause** (hospitalisation, thérapie, détention ou autre, motif et fin prévue facultatifs) : posée par un intervenant actif au dossier ou le personnel actif de l’organisme. Elle gèle le décompte et ne suspend pas le numéro. Elle se lève d’un geste, à la date prévue ou à la première connexion de l’usager. Le décompte repart de la date de reprise.
- **Désactivation** : sessions révoquées, numéro, textos et courriel suspendus, messages entrants gardés en file, données conservées chiffrées, connexion bloquée. L’espace usager n’offre plus que « Retrouver mon accès ».
- **Restauration** tant que le compte n’est pas archivé : en un geste par un intervenant actif au dossier ou le personnel actif de l’organisme, ou par l’usager avec la récupération à deux clés existante (aucun raccourci à une seule clé). Depuis l’archive, une personne de la coordination de l’organisme confirme avec son code.
- **Archivage** : dossier en lecture seule, `facturable=false` et `finFacturation` dans le modèle, compteur « Comptes facturés » des réglages. Une restauration depuis l’archive remet `facturable=true` et une nouvelle `debutFacturation`.
- **Numéro à l’archivage : en réserve, jamais réattribué.** C’est le choix prudent : des organismes, des proches ou des services publics peuvent encore écrire ou appeler ce numéro, et un nouveau titulaire recevrait leurs messages. Une restauration rend le même numéro. La réserve est portée par la coopérative et n’est pas facturée à l’organisme.
- **Journal d’audit** : chaque transition (rappel, pause, reprise, désactivation, archivage, restauration) est notée dans `cycleVie.journal`, avec la date, l’auteur et le détail. Les gestes de l’équipe vont aussi au journal des accès du dossier.
- **Avis par courriel** à chaque étape (rappel, désactivation, archivage, restauration) à toute l’équipe intervenue au dossier qui a encore un statut actif : emploi actif, et accès valide et non expiré (désignation sur un accès du dossier, ou membre de l’organisme créateur). Les anciens employés ne reçoivent rien. S’il ne reste personne, le personnel actif de l’organisme créateur reçoit l’avis. Un rattrapage de plusieurs échéances n’envoie que le dernier avis. Dans la démo, aucun courriel ne part : l’avis est mis en file dans le dossier (« Avis envoyés ») et s’ouvre comme un courriel, derrière l’interface `creerEnvoyeurDemo().envoyer(compte, avis)`.
- **Inscription** : après « Créer l’usager », l’étape « Personne de confiance » (nom, téléphone ou courriel) avec « Plus tard ». Elle s’ajoute ou se change ensuite dans la zone Compte du dossier. Le compte garde `organismeCreateur` et `creePar`.
- **Repli pour retrouver l’accès** (`ordreRepliRecuperation`) : personne de confiance, puis intervenants actifs au dossier, puis personnel actif de l’organisme créateur, puis de `relais.organisme` s’il diffère.
- **Planification (démo)** : évaluation au chargement de la page, au retour sur l’onglet et toutes les heures, et un workflow GitHub Actions planifié une fois par jour (`.github/workflows/cycle-vie.yml`, `scripts/cycle-vie-quotidien.mjs`) qui évalue le scénario fictif et publie un rapport sans adresse.
- **Stockage de démo** : version 15, avec la migration `migrerV14versV15` (une visite enregistrée en version 14 garde tout).

**À brancher en production**

- **Tâche planifiée** : Unira tourne sur Cloudflare Pages, qui n’a pas de déclencheur cron. Il faudra un petit Worker séparé, au forfait gratuit, avec un seul déclencheur `scheduled` par jour (par exemple `17 9 * * *`). Il lit les comptes dans D1, appelle `evaluerCycleVie` et écrit le résultat. Une exécution par jour reste loin des quotas gratuits.
- **Envoi des avis** : remplacer l’envoyeur de démo par Cloudflare Email (liaison `send_email` d’Email Routing, gratuite, vers des adresses vérifiées de l’organisme). Les avis restent en file dans D1 tant que l’envoi échoue. Aucun service payant.
- **Révocation des sessions** : supprimer les sessions du compte dans D1 et refuser la connexion (`/connexion`) tant que `cycleVie.etat` vaut `desactive` ou `archive`, sauf par la récupération à deux clés.
- **Chiffrement** : dans la démo, les données restent dans le navigateur et « chiffrées » n’est qu’un état du modèle. En production, le stockage est chiffré au repos par Cloudflare (D1 et R2). Il faudra en plus une clé par compte, mise de côté à la désactivation et réactivée à la restauration.
- **Numéro et textos** : suspendre la ligne chez le fournisseur et mettre les textos entrants en file, puis la mettre en réserve à l’archivage.
- **Facturation** : le calcul de facturation n’existe pas encore. Il devra lire `facturable` et `finFacturation`.
- **Réglages par organisme** : dans la démo, ils sont gardés dans ce navigateur (`unira-demo-cycle-vie`). Il faudra les mettre dans D1, avec la table des organismes.
