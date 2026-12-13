# Politique de confidentialité

> **Brouillon à valider.** Version 0.1 du 6 décembre 2026. Cette politique n’a pas été révisée par une personne juriste ni approuvée par le responsable de la protection des renseignements personnels. Elle décrit la phase pilote de la démo, pas la production.

## 1. Qui est responsable

Unira est une démonstration d’un service d’adresse stable (courriel, numéro, textos, courrier, documents) pour des personnes en situation de précarité et leur équipe d’accompagnement.

- Entreprise qui exploite Unira : **[À COMPLÉTER : nom de l’entité juridique]**.
- Responsable de la protection des renseignements personnels : **[À COMPLÉTER : titre, nom et coordonnées]**. Contact : **[À COMPLÉTER : adresse générique du responsable de la protection des renseignements personnels]**.

## 2. Ce que la démo recueille

Seuls les renseignements de **compte** sont réels. L’intérieur de l’application (courriels, textos, dossiers, documents) est fictif.

| Renseignement | Pour qui | Pourquoi |
| --- | --- | --- |
| Prénom et nom de famille | Tous | Créer le compte et identifier la personne |
| Identifiant (usager) ou courriel (intervenant) | Tous | Se connecter ; confirmer le courriel de l’intervenant |
| Date de naissance | Usager | Vérifier l’âge minimal (14 ans) et distinguer deux personnes du même nom |
| Confirmation d’avoir 14 ans ou plus | Intervenant | Vérifier l’âge minimal |
| Empreinte du mot de passe | Tous | Se connecter. Le mot de passe lui-même n’est jamais conservé |
| Secret de double authentification et codes de secours (empreintes) | Tous sauf usager | Sécuriser l’accès |
| Motif ou organisme (facultatif) | Tous | Aider à approuver la demande |
| Dates du compte (demande, approbation, dernière connexion) | Tous | Gérer le cycle de vie du compte |
| Journal d’activité du compte | Tous | Sécurité et traçabilité des accès |
| Signalement de bogue (texte, capture d’écran masquée, journal technique nettoyé) | Si vous en envoyez un | Corriger le problème. Vous confirmez l’envoi |

Unira ne recueille pas votre position, ne vous profile pas et n’utilise aucun outil d’analyse, de suivi ni d’enregistrement de session. Aucune police ni aucun script ne vient d’un site tiers.

## 3. Pourquoi, et avec votre consentement

Les renseignements servent seulement à créer et gérer votre compte, vérifier votre âge et votre courriel, sécuriser l’accès et, le cas échéant, traiter votre signalement. En envoyant votre demande de compte, vous consentez à leur utilisation et à leur communication à ces fins (Loi sur la protection des renseignements personnels dans le secteur privé, art. 8.3). Vous pouvez retirer votre consentement en tout temps : voir la section 7.

## 4. Qui y a accès

- **Équipe d’administration d’Unira** : pour approuver ou refuser les demandes et assurer la sécurité.
- **Fournisseurs techniques**, liés par contrat (art. 18.3 de la Loi) : Cloudflare (diffusion du site, base de comptes) et Resend (envoi des courriels de confirmation). Voir la section 5.
- Aucune autre personne, aucune vente, aucune publicité.

## 5. Où les renseignements sont conservés

Pendant la **phase pilote**, les renseignements de compte sont hébergés par Cloudflare, et les courriels partent par Resend ou par Cloudflare. La liste ci-dessous range chaque service qui reçoit ou garde des données selon son lieu. Quand le lieu n’a pas pu être vérifié, c’est écrit.

### 5.1 Où sont les données

Chaque service qui reçoit ou garde des données d’Unira est rangé selon son lieu. Les sites seulement liés ne reçoivent rien tant qu’on ne clique pas. Le lieu des sites seulement liés n’est pas vérifié : certains organismes québécois ou canadiens peuvent faire héberger leur site à l’extérieur du Canada.

**Au Québec**

- Aucun pour l’instant.
- Liens seulement, si vous cliquez : sites du gouvernement du Québec (`www.quebec.ca`, `cdn-contenu.quebec.ca`, `msss.gouv.qc.ca`, `www.etatcivil.gouv.qc.ca`, `www.legisquebec.gouv.qc.ca`), Commission d’accès à l’information (`www.cai.gouv.qc.ca`), `aidejuridique.quebec`, répertoire du `www.211quebecregions.ca`.

**Ailleurs au Canada**

- Aucun pour l’instant.
- Liens seulement, si vous cliquez : `www.canada.ca` (gouvernement du Canada), `mentalhealthcommission.ca` (Commission de la santé mentale du Canada).

**À l’extérieur du Canada**

- **Cloudflare** (`api.cloudflare.com`), **lieu non confirmé, rangé ici par prudence** : diffuse le site (Pages et Pages Functions), garde la base des comptes (D1 `unira-comptes`) et peut envoyer les courriels. La même base sert de relais à « Scanner avec mon téléphone » : la photo y passe chiffrée sur le téléphone (la clé reste entre le téléphone et l’ordinateur), au plus 10 minutes. Si la pièce expire, sa date d’expiration est lue dans votre appareil (Tesseract.js, servi par Unira) : sur le téléphone, ou dans le navigateur pour une image choisie sur l’ordinateur. Seule la date est gardée, comme proposition que vous vérifiez avant de déposer ; le reste du texte lu (nom, numéros) n’est ni gardé ni envoyé. Il voit l’adresse IP de chaque visite. Le 7 décembre 2026, la base indique la région « est de l’Amérique du Nord » (ENAM) et aucune juridiction. Cette région couvre les États-Unis et l’est du Canada ; Cloudflare n’offre pas de juridiction canadienne. **Le pays exact n’est pas vérifiable.** Les renseignements de compte y sont gardés.
- **Resend** (`api.resend.com`) : **États-Unis**. Envoie les courriels de confirmation et les avis aux administrateurs : adresse courriel, nom, lien de confirmation. **[À RECONFIRMER : région d’envoi]**
- **Photon** de komoot (`photon.komoot.io`) : **Allemagne**. Reçoit, par Unira, le texte tapé dans « Chercher un lieu ». Ni adresse IP, ni cookie, ni nom.
- **Nominatim** de l’OpenStreetMap Foundation (`nominatim.openstreetmap.org`) : **Royaume-Uni et Pays-Bas** (copies de sécurité dans l’Union européenne). Relais de Photon quand il est en panne : reçoit, par Unira, l’adresse cherchée, seulement sur Entrée ou « Voir sur la carte ». Ni adresse IP, ni cookie, ni nom.
- **OpenFreeMap** (`tiles.openfreemap.org`) : **Hongrie**. Reçoit, par Unira, la zone de carte affichée. Ni adresse IP, ni cookie, ni nom.
- **GitHub** (`github.com`) : **États-Unis**. Garde le code source et fait tourner les vérifications automatiques. Aucun renseignement de compte.
- **Avis à l’administration** (`ADMIN_WEBHOOK_URL`, facultatif) : une adresse choisie par l’équipe, qui reçoit le nom et le rôle d’une nouvelle demande de compte. **Lieu non vérifiable** : il dépend de l’adresse choisie.
- **FreeScout** (`freescout.net`) : reçoit les signalements de bogue seulement si l’équipe le branche. **Lieu non vérifiable** : il dépend de l’endroit où l’équipe héberge FreeScout.
- Liens seulement, si vous cliquez : « Itinéraire » ouvre Google Maps à l’ordinateur (`www.google.com`), Plans d’Apple (`maps.apple.com`) ou l’application de cartes du téléphone, avec l’adresse du lieu ; l’attribution de la carte renvoie à OpenStreetMap (`www.openstreetmap.org`). Pages de licences et de normes : `www.gnu.org`, `openfontlicense.org`, `commons.wikimedia.org`, `lucide.dev`, `owasp.org`, `www.iso.org`, `www.aicpa-cima.com`, `openfreemap.org`, `openmaptiles.org`, `www.openmaptiles.org`, `nominatim.org`, `operations.osmfoundation.org`, `api-docs.freescout.net`. Applications d’authentification : `play.google.com`, `apps.apple.com`, `ente.io`. Sources de « Mon parcours » : `doi.org`, `outcomesstar.com.au`, `www.feantsa.org`. Norme d’accessibilité : `www.w3.org`.
- Cités seulement en commentaire dans le code ou dans une bibliothèque livrée avec Unira, sans lien ni appel : `rolldown.rs`, `www.1password.dev`, `support.lastpass.com`, `support.dashlane.com`, `developer.mozilla.org`, `svelte.dev`, `www.apache.org`, `www.d-project.com`, `www.opensource.org`, `www.denso-wave.com`, `stackoverflow.com`, `wiki.openstreetmap.org`, `www.xfa.org`, `ns.adobe.com`.
- Adresse par défaut d’une bibliothèque, remplacée par Unira et jamais contactée : `cdn.jsdelivr.net` (Scanic irait y chercher son modèle de détection, Tesseract.js son moteur de lecture et ses données de langue ; Unira les sert lui-même).
- Liens possibles dans la page, cachés ou selon l’affichage : `altcha.org` (mention « Protected by ALTCHA », cachée dans Unira) et `maplibre.org` (attribution de la carte).


Avant tout transfert hors du Québec, Unira évalue les facteurs relatifs à la vie privée (art. 17 de la Loi). L’évaluation est en cours (voir l’évaluation des facteurs relatifs à la vie privée, brouillon). La production prévue héberge les données au Québec ; les renseignements de la phase pilote y seront déplacés, puis effacés chez ces fournisseurs.

L’adresse IP n’est pas conservée par Unira : une empreinte tronquée sert seulement à limiter les essais de connexion, pendant 15 à 60 minutes.

Si l’application ne démarre pas, le navigateur envoie un diagnostic technique à Unira : le fichier en échec, le message d’erreur, le navigateur et sa version, l’espace et un code de diagnostic. Il ne contient ni adresse IP ni renseignement personnel, et il est effacé après 30 jours.

## 6. Combien de temps

| Renseignement | Durée |
| --- | --- |
| Compte actif | Tant que le compte est utilisé |
| Compte inactif | Rappel par courriel 30 jours avant la désactivation, désactivation après 180 jours sans connexion, suppression du compte 12 mois plus tard ; demande de compte non traitée supprimée après 90 jours. À la suppression, le journal d’activité perd le nom et le courriel |
| Journal d’activité | Les 300 entrées les plus récentes |
| Signalements | Les 200 plus récents |
| Diagnostics de démarrage (fichier en échec, message d’erreur, navigateur et version, espace, code de diagnostic ; sans adresse IP ni donnée personnelle) | 30 jours |
| Photo envoyée du téléphone vers l’ordinateur (« Scanner avec mon téléphone »), chiffrée sur le téléphone ; le serveur ne peut pas la lire | Effacée dès que l’ordinateur l’a reçue, et au plus tard après 10 minutes |
| Autres durées (sauvegardes, journaux de fournisseurs) | **[À COMPLÉTER]** |

Quand les fins sont accomplies, les renseignements sont détruits ou anonymisés (art. 23 de la Loi), sous réserve d’un délai de conservation prévu par une loi.

## 7. Vos droits

Vous pouvez demander, par écrit, au responsable :

- l’**accès** à vos renseignements et une copie, gratuite (des frais raisonnables peuvent s’appliquer à la transcription, la reproduction ou la transmission, et vous en êtes informé avant) ;
- la **rectification** d’un renseignement inexact, incomplet ou équivoque ;
- le **retrait de votre consentement** ;
- la **cessation de la diffusion** d’un renseignement ou la désindexation, dans les cas que la Loi prévoit (art. 28.1).

Une demande d’accès ou de rectification est faite par écrit et exige de justifier son identité. Le responsable répond par écrit, avec diligence et au plus tard dans les **30 jours** de la réception (art. 32). Sans réponse dans ce délai, la demande est réputée refusée.

## 8. Plaintes et recours

Écrivez d’abord au responsable : votre plainte est traitée selon le processus décrit dans la politique de gouvernance. Vous pouvez aussi vous adresser à la **Commission d’accès à l’information du Québec** : demande d’examen de mésentente pour l’accès ou la rectification (art. 42), plainte pour toute question de protection des renseignements personnels (art. 81, y compris sous le couvert de l’anonymat). [cai.gouv.qc.ca](https://www.cai.gouv.qc.ca/)

## 9. Sécurité

Mots de passe conservés sous forme d’empreinte, double authentification obligatoire pour tout compte sauf usager, sessions courtes, limitation des essais, antirobot, politique de sécurité de contenu sans hôte tiers, aucune mise en cache des pages d’un compte. La démo n’a pas encore de chiffrement des dossiers : ils sont fictifs.

Si un incident de confidentialité présente un risque de préjudice sérieux, Unira avise la Commission d’accès à l’information et les personnes concernées avec diligence, et le consigne au registre (art. 3.5 à 3.8).

## 10. Témoins

Seulement des témoins nécessaires au fonctionnement : session, appareil de confiance, administration. Aucun témoin publicitaire ou de mesure.

## 11. Âge minimal

Unira est offerte aux personnes de **14 ans et plus**. Une personne de 14 ans et plus consent elle-même (art. 14 de la Loi).

## 12. Modifications

Toute modification de cette politique est annoncée sur cette page, avec sa date, et par avis aux personnes qui ont un compte (art. 8.2).

## Sources

- [Loi sur la protection des renseignements personnels dans le secteur privé (RLRQ, c. P-39.1)](https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1), art. 3.1, 3.2, 3.5 à 3.8, 8, 8.2, 8.3, 14, 17, 18.3, 23, 27 à 33, 42, 81.
- [Règlement sur les incidents de confidentialité (A-2.1, r. 3.1)](https://www.legisquebec.gouv.qc.ca/fr/document/rc/A-2.1,%20r.%203.1).
- [Commission d’accès à l’information du Québec](https://www.cai.gouv.qc.ca/).
