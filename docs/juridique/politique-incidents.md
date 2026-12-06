# Politique de gestion des incidents de confidentialité

> **Brouillon à valider.** Version 0.1 du 6 décembre 2026. Fondée sur les art. 3.5 à 3.8 de la Loi sur la protection des renseignements personnels dans le secteur privé (RLRQ, c. P-39.1) et sur le Règlement sur les incidents de confidentialité (A-2.1, r. 3.1). Les délais internes marqués **[PROPOSITION]** sont des choix de gestion, pas des exigences légales : la Loi dit « avec diligence ». À approuver par le responsable de la protection des renseignements personnels (RPRP) : **[À COMPLÉTER : nom et coordonnées]**.

## 1. Qu’est-ce qu’un incident

Un incident de confidentialité est (art. 3.6) :

1. l’accès non autorisé par la loi à un renseignement personnel ;
2. l’utilisation non autorisée par la loi d’un renseignement personnel ;
3. la communication non autorisée par la loi d’un renseignement personnel ;
4. la perte d’un renseignement personnel ou toute autre atteinte à sa protection.

Exemples : compte d’intervenant piraté, lien d’accès transmis à la mauvaise personne, courriel de confirmation envoyé à la mauvaise adresse, sauvegarde ou ordinateur perdu, fichier exposé publiquement, faille chez un fournisseur (Cloudflare, Resend, hébergeur), capture de signalement non masquée.

## 2. Qui fait quoi

| Rôle | Responsabilité |
| --- | --- |
| Toute personne de l’équipe, tout intervenant, tout fournisseur | Signaler tout incident **ou soupçon** au RPRP, sans attendre de certitude. **[PROPOSITION : dans les 24 heures de la découverte]** |
| RPRP | Dirige la réponse, évalue le risque, décide des avis, tient le registre |
| Administration technique | Confine l’incident, préserve les preuves, corrige |
| Personne de plus haute autorité | Informée de tout incident présentant un risque de préjudice sérieux |

Point de contact pour signaler : **[À COMPLÉTER : adresse et téléphone du RPRP]**. En attendant : [charles@tison.pro](mailto:charles@tison.pro).

## 3. Étapes

### Étape 1. Détecter et signaler
Toute personne qui a des motifs de croire qu’un incident s’est produit le signale. Consigner : quoi, quand, comment découvert, par qui.

### Étape 2. Contenir et diminuer les risques
Prendre les mesures raisonnables pour diminuer les risques de préjudice et éviter de nouveaux incidents de même nature (art. 3.5, al. 1) : couper l’accès, révoquer les liens d’accès temporaires et les sessions, réinitialiser les mots de passe et les secrets de double authentification, retirer un fichier exposé, demander la suppression au destinataire fautif, isoler le système. Préserver les journaux.

### Étape 3. Évaluer le risque de préjudice sérieux
Le RPRP est **obligatoirement consulté** (art. 3.7). Facteurs à considérer : la **sensibilité** du renseignement, les **conséquences appréhendées** de son utilisation, la **probabilité** qu’il soit utilisé à des fins préjudiciables. Pour Unira, la situation de précarité des personnes, les identités, adresses, pièces d’identité, courriels et textos sont à traiter comme très sensibles. Consigner la conclusion et ses motifs, **même si le risque est jugé non sérieux**.

### Étape 4. Aviser si le risque est sérieux
Si l’incident présente un risque de préjudice sérieux (art. 3.5, al. 2), **avec diligence** :

- **Aviser la Commission d’accès à l’information** par écrit, avec les renseignements de l’art. 3 du Règlement : nom de l’organisation et numéro d’entreprise du Québec, personne-ressource, description des renseignements visés, circonstances et cause, date ou période de l’incident, date de prise de connaissance, nombre de personnes concernées (et résidant au Québec), éléments qui mènent à conclure à un risque sérieux, mesures pour aviser les personnes, mesures prises pour diminuer les risques et éviter la récidive, avis à une autorité hors Québec le cas échéant. Compléter l’avis avec diligence dès que de nouveaux renseignements sont connus (art. 4 du Règlement).
- **Aviser chaque personne concernée** (art. 5 du Règlement) : description des renseignements visés, brève description des circonstances, date ou période, mesures prises, **mesures suggérées à la personne** pour diminuer le risque, coordonnées pour se renseigner. L’avis est transmis à la personne ; un **avis public** est permis si l’envoi causerait un préjudice accru, une difficulté excessive, ou si les coordonnées manquent (art. 6 du Règlement). Pour des personnes sans adresse stable, prévoir de passer par l’intervenant de confiance. **[À VALIDER]**
- On peut aussi aviser une personne ou un organisme susceptible de diminuer le risque, en ne communiquant que le nécessaire (art. 3.5, al. 2). Une personne n’a pas à être avisée tant que cela entraverait une enquête d’un organisme chargé de prévenir ou réprimer le crime (art. 3.5, al. 3).

Le formulaire d’avis de la Commission est celui publié sur [cai.gouv.qc.ca](https://www.cai.gouv.qc.ca/). **[À COMPLÉTER : lien exact après vérification]**

### Étape 5. Consigner au registre
**Tout** incident est inscrit au [registre](registre-incidents.md), qu’il y ait ou non un risque sérieux (art. 3.8). Contenu minimal (règlement, art. 7) : renseignements visés, circonstances, date ou période, date de prise de connaissance, nombre de personnes, éléments sur le risque de préjudice sérieux (ou son absence), dates des avis à la Commission et aux personnes et avis publics, mesures prises. Conservation : **au moins 5 ans** après la prise de connaissance (règlement, art. 8). Une copie est transmise à la Commission sur demande (art. 3.8).

### Étape 6. Corriger et apprendre
Analyse de la cause, mesures pour éviter la récidive, mise à jour de l’EFVP, des contrats et des formations au besoin.

## 4. Fournisseurs

Les contrats avec les fournisseurs qui traitent des renseignements (art. 18.3) doivent exiger qu’ils avisent Unira **sans délai** de tout incident touchant ces renseignements. **[À COMPLÉTER : clause vérifiée pour Cloudflare, Resend, hébergeur, fournisseur de textos, avec contacts d’urgence]**

## 5. Exercice et revue

Un exercice de simulation (par exemple fuite d’un lien d’accès) au moins une fois par an. **[PROPOSITION]** Revue de cette politique avec la politique de gouvernance.

## 6. Sources

[Loi P-39.1](https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1), art. 3.5 à 3.8 · [Règlement sur les incidents de confidentialité](https://www.legisquebec.gouv.qc.ca/fr/document/rc/A-2.1,%20r.%203.1), art. 3 à 8.
