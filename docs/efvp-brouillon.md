# Évaluation des facteurs relatifs à la vie privée (EFVP) — BROUILLON À VALIDER

> **Statut : brouillon technique du 5 décembre 2026. Ce n’est pas une EFVP réalisée.** Il rassemble ce que le dépôt permet d’établir. La personne qui exerce la fonction de responsable de la protection des renseignements personnels doit le compléter, le corriger et le signer. Il ne remplace pas un avis juridique. Aucun fait ni aucun chiffre n’y est inventé : tout ce qui manque est marqué **[À COMPLÉTER]**.

## Fondement et méthode

- Obligation : la Loi sur la protection des renseignements personnels dans le secteur privé (RLRQ, c. P-39.1), art. 3.3, exige une EFVP pour tout projet de développement ou de refonte d’un système d’information impliquant la collecte, l’utilisation, la communication, la conservation ou la destruction de renseignements personnels. Le responsable doit être consulté dès le début du projet. L’art. 17 en exige une autre avant toute communication hors du Québec. L’art. 3.3 demande aussi que les renseignements informatisés recueillis auprès de la personne puissent lui être communiqués dans un format structuré et couramment utilisé.
- Méthode : le *Guide d’accompagnement – Réaliser une évaluation des facteurs relatifs à la vie privée* de la Commission d’accès à l’information (CAI), version 3.1, avril 2024. Il structure la démarche autour de trois familles de facteurs : conformité à la législation et aux principes, risques d’atteinte à la vie privée, mesures d’atténuation.
- Sources : [Loi P-39.1 (LégisQuébec)](https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1) · [Guide de la CAI](https://www.cai.gouv.qc.ca/uploads/pdfs/CAI_GU_EFVP.pdf) · [Règlement sur les incidents de confidentialité](https://www.legisquebec.gouv.qc.ca/fr/document/rc/A-2.1,%20r.%203.1).
- Proportionnalité : l’évaluation doit être proportionnée à la sensibilité des renseignements, à la finalité, à la quantité, à la répartition et au support (art. 3.3, dernier alinéa). Ici, les personnes servies sont en situation de grande précarité : la sensibilité est élevée.

## 1. Le projet

| Rubrique | Contenu |
| --- | --- |
| Nom | Unira (AGPL-3.0-or-later), service d’adresse stable : courriel, numéro et textos, adresse de correspondance, dépôt de documents, agenda, pour des personnes en itinérance ou en grande précarité et leur équipe d’accompagnement. |
| Organisation responsable | [À COMPLÉTER : entité juridique qui exploite l’entreprise, par exemple la coopérative en constitution] |
| Responsable de la protection des renseignements personnels | [À COMPLÉTER : titre et coordonnées, à publier sur le site (art. 3.1)] |
| Partenaire de terrain | Lauberivière. [À COMPLÉTER : rôle exact : responsable conjoint, mandataire, simple partenaire de référence ?] |
| État | Démo publique fictive ([unira.le-radar.ca](https://unira.le-radar.ca)) sur Cloudflare Pages, avec des données fictives. Production visée : modèle hybride (voir [CHANTIERS.md](../CHANTIERS.md)). **Rien de la production n’existe encore.** |
| Application de la loi | À confirmer : Unira exploite-t-elle une entreprise au sens de la Loi privé ? Agit-elle pour le compte d’un organisme du secteur de la santé et des services sociaux (art. 3, par. 3°, qui exclurait la Loi privé) ? [À COMPLÉTER : avis juridique] |

## 2. Renseignements personnels en cause

D’après le code de la démo (à confirmer pour la production) :

| Catégorie | Où | Remarques |
| --- | --- | --- |
| Compte : prénom et nom de famille (deux colonnes, plus « Prénom Nom » pour l’affichage), date de naissance de l’usager (14 ans et plus, homonymes), identifiant ou courriel, rôle, motif facultatif, empreinte du mot de passe (sel, itérations, HMAC), dates | Table `comptes` (D1 en démo) | Aucun mot de passe en clair. Le champ « motif » est du texte libre (400 caractères). |
| Dossier usager : courriels, textos, boîte vocale, documents, pièces d’identité, agenda, contacts, personne de confiance | Navigateur en démo (données fictives) ; PostgreSQL et Stalwart en production | Sensibilité élevée. |
| Signalements de bogue : texte, capture d’écran masquée, journal technique nettoyé | D1 en démo ; billet FreeScout si configuré | Le masquage et le nettoyage sont faits dans le navigateur avant l’envoi ; l’usager confirme l’envoi. |
| Journal d’activité | D1 en démo (300 lignes au plus) | Sujet et détail ; jamais de mot de passe ni de jeton. |
| Limitation de débit | Cache ou mémoire | L’adresse IP n’est pas conservée : seule une empreinte HMAC tronquée sert de clé, pour une durée de fenêtre de 15 à 60 minutes. |
| Liens d’accès temporaires | Jeton signé dans l’adresse (`?jeton=`) ; métadonnées (jti) en base | Voir le constat « jeton dans l’adresse » de l’audit. |
| Adresse IP et en-têtes de chaque visiteur | Cloudflare (façade) | Voir section 5. |

Pas de témoin autre que fonctionnel (session, appareil, administration : HttpOnly, Secure). Aucun outil d’analyse, de suivi, d’enregistrement de session, aucune police ni aucun script tiers (vérifié le 5 décembre 2026, voir [audit](audit-vie-privee.md)).

## 3. Cycle de vie des renseignements

| Étape | Prévu / constaté | À compléter |
| --- | --- | --- |
| Collecte | Auprès de la personne ou de l’intervenant, avec consentements séparés (finalités). | L’avis de l’art. 8 passe par le lien « Confidentialité » du pied de page vers `/confidentialite/` (le bloc « Vos renseignements » a été retiré du formulaire le 6 décembre 2026). **[À COMPLÉTER : faire valider par une personne juriste que ce seul lien suffit à l’art. 8]**. |
| Âge | Décidé le 6 décembre 2026 : plateforme offerte aux personnes de **14 ans et plus**. L’usager donne sa date de naissance à la demande de compte ; la demande est refusée sous 14 ans (calcul à l’heure de Montréal). L’intervenant coche « J’ai 14 ans ou plus » ; le serveur refuse la demande sans la case. | Art. 4.1 : à 14 ans et plus, la personne consent elle-même. [À COMPLÉTER : la date déclarée n’est pas vérifiée ; l’organisme la confirme à l’approbation ?] |
| Utilisation | Prestation du service d’adresse stable et d’accompagnement. | [À COMPLÉTER : finalités exactes] |
| Communication | Équipe d’accompagnement selon les consentements ; fournisseur de textos s’il y en a un ; hébergeur. | [À COMPLÉTER : liste des tiers, ententes écrites] |
| Conservation | Comptes d’accès (appliqué automatiquement, `functions/lib/cycle-comptes.js`) : rappel par courriel 30 jours avant, désactivation à 180 jours sans connexion, suppression 12 mois après un refus ou une désactivation, demande non traitée supprimée à 90 jours ; administrateurs exclus. La suppression efface aussi le nom et le courriel du journal d’activité. | [À COMPLÉTER : durées pour chaque catégorie, y compris sauvegardes, journaux, signalements] |
| Destruction ou anonymisation | Art. 23 : à la fin des fins. | [À COMPLÉTER : procédure, preuve de destruction, sauvegardes] |

## 4. Conformité à la législation (facteur A)

| Exigence | Source | État dans le dépôt | Reste à faire |
| --- | --- | --- | --- |
| Responsable désigné, titre et coordonnées publiés | Art. 3.1 | Non fait | Désigner, publier |
| Politiques et pratiques de gouvernance, publiées en termes simples | Art. 3.2 | Non fait | Rédiger, publier |
| EFVP avant le projet | Art. 3.3 | Ce brouillon | Compléter, valider |
| Détermination des fins avant la collecte ; renseignements nécessaires seulement | Art. 4, 5 | Cycle de vie et minimisation visés | Documenter |
| Information à la collecte | Art. 8 | Absente du formulaire de demande de compte | Décision de Charles (préférence : pas de texte explicatif dans l’app) |
| Fonctions d’identification, de localisation ou de profilage | Art. 8.1 | Aucune géolocalisation ni profilage dans le code ; Permissions-Policy refuse la géolocalisation | Confirmer par écrit |
| Paramètres de confidentialité au plus haut niveau par défaut | Art. 9.1 | À vérifier écran par écran pour la production | [À COMPLÉTER] |
| Communication hors Québec : EFVP et entente écrite | Art. 17 | Démo : Cloudflare Pages et D1. Production : serveur au Québec, Cloudflare en façade | Section 5 |
| Incidents de confidentialité : mesures, avis, registre de 5 ans | Art. 3.5 à 3.8 ; règlement A-2.1, r. 3.1 | Aucun registre | [Gabarit en annexe A](#annexe-a-gabarit-du-registre-des-incidents) ; procédure à écrire |
| Droits d’accès, de rectification, portabilité | Art. 27 et suiv. ; art. 3.3 | Fonctions de sortie des données à documenter | [À COMPLÉTER] |

## 5. Communication hors Québec et façade Cloudflare

- **Démo.** Cloudflare Pages, Pages Functions et D1 : les demandes de compte transitent et sont stockées chez Cloudflare. Le formulaire de demande de compte est public : un visiteur réel peut y inscrire de vrais renseignements. Voir l’audit et la section 5.1.
- **Production visée.** Données au Québec (PostgreSQL, Stalwart) ; Cloudflare en façade seulement. Points déjà relevés dans [CHANTIERS.md](../CHANTIERS.md) : le TLS est terminé au relais, donc le contenu transite un instant dans la mémoire de relais qui peuvent se trouver hors du Québec ; Cloudflare voit l’adresse IP, le nom d’hôte, les en-têtes et, selon les journaux activés, des métadonnées ; le cache ne doit contenir que des fichiers publics.
- **L’art. 17 exige** une évaluation tenant compte de la sensibilité, de la finalité, des mesures de protection (y compris contractuelles) et du régime juridique de l’État de destination, puis une entente écrite. **[À COMPLÉTER : conclusion de l’évaluation pour le transit Cloudflare, le fournisseur d’hébergement, les sauvegardes, le fournisseur de textos.]** Aucune conclusion n’est tirée ici.
- Mesures techniques déjà en place côté Unira pour limiter ce que la façade voit : CSP stricte sans hôte tiers, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` sur toutes les pages et réponses d’API, aucune page authentifiée en cache, service worker qui ne met rien en cache.

### 5.1 Phase pilote : vrais comptes d’intervenants sur la démo

Décidé le 6 décembre 2026 : des intervenants créent un **vrai compte** sur la démo pour l’explorer, avant la migration vers le serveur au Québec. L’intérieur de l’application (courriel, textos, dossiers) reste **fictif** : seuls les renseignements de compte sont réels.

| Renseignement réel | Où | Hors Québec | Protection |
| --- | --- | --- | --- |
| Prénom, nom de famille, courriel, rôle, motif facultatif, dates | Cloudflare D1 (`unira-comptes`) | Oui : emplacement de la base non fixé au Canada ; D1 n’offre pas de juridiction canadienne (UE et FedRAMP seulement) **[À RECONFIRMER]** | Chiffrement au repos par le fournisseur ; accès limité à l’administration (double authentification) |
| Date de naissance (usager seulement) | Cloudflare D1 | Oui | Idem ; pas demandée aux intervenants |
| Empreinte du mot de passe, secret de double authentification, empreintes des codes de secours | Cloudflare D1 | Oui | Aucun mot de passe en clair (HMAC poivré) ; secret TOTP chiffré ; codes de secours hachés |
| Adresse IP, en-têtes | Cloudflare (façade) | Oui | Limitation de débit par empreinte HMAC tronquée, sans IP conservée |
| Courriel de l’intervenant, lien de confirmation ; nom et rôle dans l’avis à l’administrateur | Resend (envoi des courriels) | Oui : entreprise et serveurs aux États-Unis **[À RECONFIRMER : région d’envoi]** | Le courriel ne contient ni mot de passe ni code ; le lien expire en 24 h et ne sert qu’une fois |
| Photo d’un document envoyée du téléphone vers l’ordinateur (« Scanner avec mon téléphone ») | Cloudflare D1, table `numerisations` | Oui (comme la base) | Chiffrée AES-GCM sur le téléphone ; la clé et le type de document choisi (ex. « carte d’assurance maladie ») voyagent dans le fragment du code QR, jamais envoyé au serveur ; la date d’expiration d’une pièce peut être lue dans l’appareil de la personne (Tesseract.js, hébergé par Unira ; téléphone, ou navigateur pour une image choisie) : le texte lu (nom, numéros) n’est ni gardé ni envoyé, seule la date part, dans le même envoi chiffré, et la personne la vérifie avant de déposer ; le serveur ne garde que l’empreinte du jeton ; un seul dépôt, une seule lecture, puis effacement ; 10 minutes au plus ; 20 dépôts par quart d’heure et par adresse |
| Texte tapé dans « Chercher un lieu » ; zone de carte affichée (coordonnées de tuiles) | Photon (komoot), Nominatim (OpenStreetMap Foundation, relais sur Entrée seulement) et OpenFreeMap, par le relais d’Unira | Oui : Allemagne, Royaume-Uni, Pays-Bas et Hongrie | Ni adresse IP, ni cookie, ni nom ; cache d’une heure (recherche) et d’un jour (tuiles) ; limite de 40 recherches par minute |

### 5.2 Où sont les données (Québec, Canada, extérieur)

Chaque service qui reçoit ou garde des données d’Unira est rangé selon son lieu. Les sites seulement liés ne reçoivent rien tant qu’on ne clique pas. Le lieu des sites seulement liés n’est pas vérifié : certains organismes québécois ou canadiens peuvent faire héberger leur site à l’extérieur du Canada. Même liste que la section 5.1 de la politique de confidentialité (brouillon), après l’audit du code, de la politique de sécurité du contenu et des fonctions Pages du 7 décembre 2026.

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

**Évaluation (art. 17)** — éléments, sans conclusion :

- **Sensibilité.** Faible à moyenne : renseignements d’identification et de contact professionnels d’intervenants ; aucun renseignement de santé ni dossier d’usager réel. La date de naissance n’est exigée que des usagers ; **la phase pilote ne vise pas d’usagers réels** **[DÉCISION : bloquer l’inscription d’usagers réels pendant le pilote, ou l’accepter]**.
- **Finalité.** Permettre aux intervenants d’explorer la démo avec leur propre compte, et préparer la migration des comptes.
- **Mesures de protection.** Celles du tableau ; double authentification obligatoire pour les intervenants ; antirobot et limites d’essais ; aucun script ni outil d’analyse tiers.
- **Mesures contractuelles** (vérifié le 6 décembre 2026).
  - **Resend** : l’entente (DPA, mise à jour du 31 décembre 2025, https://resend.com/legal/dpa) lie le client dès l’acceptation des conditions d’utilisation ; la signature est facultative. Traitement principal aux États-Unis ; clauses contractuelles types et Data Privacy Framework. Copie datée de l’entente et de la liste des sous-traitants (https://resend.com/legal/subprocessors) archivée le 6 décembre 2026, hors du dépôt.
  - **Cloudflare** : l’entente client (DPA, version 6.4 du 3 avril 2026, https://www.cloudflare.com/cloudflare-customer-dpa/) « fait partie » du contrat Self-Serve : le tableau de bord (Configurations, Privacy and data) le confirme et n’offre rien à signer. Copie datée de l’entente et de la liste des sous-traitants (https://www.cloudflare.com/gdpr/subprocessors/) archivée le 6 décembre 2026, hors du dépôt.
  - Ces ententes visent le RGPD ; leur suffisance au regard de l’art. 17 reste à conclure dans l’évaluation ci-dessus.
- **Régime juridique de l’État de destination.** États-Unis : accès possible des autorités en vertu du droit américain (par exemple le CLOUD Act) **[À COMPLÉTER : analyse]**.
- **Information des personnes (art. 8).** L’avis de l’art. 8 passe par le lien vers la politique de confidentialité (`/confidentialite/`), qui nomme Cloudflare et Resend, dit que l’hébergement peut être hors du Québec pendant la phase pilote, et précise le déplacement au Québec puis l’effacement chez les fournisseurs. **[À COMPLÉTER : faire valider par une personne juriste que ce seul lien suffit ; reconfirmer les emplacements réels de Cloudflare D1 et de Resend]**
- **Fin du pilote.** À la migration : transfert des comptes vers le serveur au Québec, suppression de la base D1 et des journaux d’envoi Resend, preuve de destruction consignée.

## 6. Risques (facteur B) — première liste, à évaluer

Échelle de probabilité et de gravité : [À COMPLÉTER par le responsable].

| # | Risque | Mesure existante | Mesure à ajouter |
| --- | --- | --- | --- |
| R1 | Accès non autorisé à un dossier (téléphone perdu ou partagé, poste public) | Session courte, NIP, « Quitter rapidement », service worker sans cache | Chiffrement des dossiers (non fait en démo) |
| R2 | Fuite par un tiers (police, script, journal d’un service) | Aucun tiers côté navigateur ; CSP | Contrôle automatique en CI (ajouté) |
| R3 | Lien d’accès temporaire intercepté ou conservé dans des journaux de façade | Expiration (2 h à 7 jours), révocation, `no-referrer` | Échange du jeton contre un cookie sans le laisser dans l’adresse ; à étudier |
| R4 | Compromission d’un compte intervenant | Limitation par compte, antirobot, sessions courtes, double authentification obligatoire pour tout compte sauf usager (code vérifié avant les codes de secours) | — |
| R5 | Accès excessif de l’équipe | Consentements séparés, journal des accès | Contrôle d’accès par ligne dans PostgreSQL (équivalent de la RLS) à la bascule |
| R6 | Incident non détecté ou non déclaré | — | Procédure, registre, surveillance |
| R7 | Conservation excessive | Cycle de vie des comptes | Durées par catégorie, destruction des sauvegardes |
| R8 | Collecte auprès d’un mineur sans consentement parental | 14 ans et plus, date de naissance exigée de l’usager | Vérification de la date par l’organisme à l’approbation |
| R10 | Photo d’une pièce d’identité lue au passage par le relais de numérisation | Chiffrement de bout en bout (clé hors serveur), métadonnées retirées sur le téléphone, effacement à la lecture ou après 10 minutes, jeton à usage unique | Production : relais au Québec, comme le reste |
| R9 | Transfert hors Québec sans évaluation | Modèle hybride ; phase pilote documentée (section 5.1) | Ententes Cloudflare et Resend ; information à la collecte ; fin du pilote avec destruction prouvée |

## 7. Plan de mesures (facteur C) et suivi

À établir une fois la section 6 évaluée : mesure, responsable, échéance, preuve. L’EFVP doit être revue tout au long du projet (Guide de la CAI) : [À COMPLÉTER : déclencheurs de révision, par exemple choix de l’hébergeur, nouveau fournisseur de textos, nouvelle catégorie de données].

## 8. Validation

| Rôle | Nom | Date | Signature |
| --- | --- | --- | --- |
| Responsable de la protection des renseignements personnels | [À COMPLÉTER] | | |
| Personne ayant la plus haute autorité | [À COMPLÉTER] | | |
| Révision juridique | [À COMPLÉTER] | | |

## Annexe A. Gabarit du registre des incidents

Contenu minimal exigé par l’art. 7 du Règlement sur les incidents de confidentialité (A-2.1, r. 3.1). Les renseignements sont tenus à jour et conservés au moins 5 ans après la date où l’organisation a pris connaissance de l’incident (art. 8).

| Champ | Contenu |
| --- | --- |
| 1. Renseignements personnels visés | Description, ou raison de l’impossibilité de la fournir |
| 2. Circonstances | Brève description |
| 3. Date ou période de l’incident | Ou approximation |
| 4. Date ou période de la prise de connaissance | |
| 5. Nombre de personnes concernées | Ou approximation |
| 6. Risque de préjudice sérieux | Éléments qui mènent à conclure qu’il existe ou non un risque (sensibilité, utilisations malveillantes possibles, conséquences, probabilité) |
| 7. Avis | Si risque sérieux : dates des avis à la CAI et aux personnes, avis publics et leur raison |
| 8. Mesures prises | Pour diminuer les risques de préjudice |
