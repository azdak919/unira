# Inscription et dossier de base de l’usager

Évaluation retenue le 6 décembre 2026. But : que l’usager n’ait à donner ses renseignements qu’une fois, et que les organismes et intervenants n’aient pas à rebâtir le dossier, même après une pause d’utilisation.

## Principes

- **Le dossier appartient à l’usager.** Il le remplit une fois, seul ou avec son intervenant. Les organismes y accèdent selon ce que l’usager autorise dans le module Accès.
- **Inscription courte.** La clientèle (itinérance, précarité, appareils prêtés) abandonne un long formulaire. On ne demande à l’inscription que ce qui sert à identifier la personne sans ambiguïté.
- **Le reste vient plus tard,** un champ facultatif à la fois, chacun avec sa raison (« à quoi ça sert, qui le voit »).
- **Consentement par fin** (Loi sur la protection des renseignements personnels dans le secteur privé, art. 4, 5 et 14) et **confidentialité par défaut** (art. 9.1).

## À l’inscription (obligatoire)

| Champ | Pourquoi | Norme |
| --- | --- | --- |
| Prénom | identité, sans pseudonyme | HL7 FHIR `HumanName.given` ; Code civil du Québec, art. 5 et 50 |
| Nom de famille | identité, sans pseudonyme | HL7 FHIR `HumanName.family` |
| Date de naissance (usager) | 14 ans et plus (Code civil, art. 14 ; consentement du mineur de 14 ans et plus) ; départage les homonymes | HL7 FHIR `Patient.birthDate` |

Lettres, accents, espaces, traits d’union et apostrophes (W3C, *Personal names around the world*). Un nom tapé ne prouve pas l’identité (ISO/IEC 29115, Cadre de confiance pancanadien) : l’organisme vérifie l’identité à l’approbation.

## Dossier de base (facultatif, rempli peu à peu)

- Langue et besoins d’adaptation (lecture, audition, vision).
- Pièces d’identité : lesquelles la personne a, lesquelles sont perdues (lien avec le module Papiers).
- Personne de confiance et contacts.
- Situation de logement, source de revenu.
- **Numéro d’assurance maladie (RAMQ) et numéro d’assurance sociale (NAS) : prévus, activables une fois les autorisations obtenues.** Champs chiffrés, visibles seulement selon le consentement de l’usager, journalisés à chaque consultation. Le modèle de données ne les exclut pas.

## Archivage et retour

Cycle de vie des comptes (valeurs par défaut, modifiables par organisation) : rappel 30 jours avant, désactivation après 180 jours d’inactivité, archivage 12 mois plus tard, puis suppression définitive.

- Pendant l’archivage, le dossier reste intact : si l’usager revient, il retrouve tout.
- La durée est annoncée à l’inscription ; l’usager peut demander la suppression en tout temps.
- Une conservation plus longue demande un consentement distinct (case à part, jamais cochée d’avance).
- Durées à valider avec le responsable de la protection des renseignements personnels et à inscrire à l’EFVP (`docs/efvp-brouillon.md`).
