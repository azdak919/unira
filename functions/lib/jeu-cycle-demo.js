/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Sous-ensemble de data/scenario.json pour le décompte des comptes facturés,
   utilisable dans les Functions (sans import JSON). */

export const SCENARIO_CYCLE = {
  "aujourdhui": "2026-12-03",
  "organisme": {
    "nom": "Maison des Berges",
    "article": "la"
  },
  "personnes": [
    {
      "organismeCreateur": "Maison des Berges",
      "cycleVie": {
        "etat": "actif",
        "derniereConnexion": "2026-12-03",
        "derniereActionEquipe": "2026-11-29",
        "debutFacturation": "2026-03-02"
      },
      "rendezvous": [
        {
          "id": "rdv-appel",
          "objet": "Appel de suivi",
          "organisme": "Maison des Berges",
          "service": "",
          "date": "2026-11-30",
          "heure": "16:00",
          "lieu": "Au téléphone, avec le numéro stable",
          "statut": "confirme",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2 envoyé",
            "envoye": true,
            "date": "2026-11-27",
            "heure": "16:00"
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 envoyée",
            "envoye": true
          }
        },
        {
          "id": "rdv-samira",
          "objet": "Rencontre avec Samira Nguyen",
          "organisme": "Maison des Berges",
          "service": "",
          "date": "2026-12-03",
          "heure": "10:30",
          "lieu": "Maison des Berges, salle 2, Québec",
          "statut": "confirme",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          },
          "duree": 60,
          "participant": "Suivi",
          "partageEquipe": true,
          "partageTiers": false,
          "visio": "https://visio.unira.ca/rencontre-rdv-samira"
        },
        {
          "id": "rdv-clsc",
          "objet": "Rendez-vous en clinique de proximité",
          "organisme": "CLSC de la Haute-Ville",
          "service": "Clinique de proximité",
          "date": "2026-12-04",
          "heure": "09:15",
          "lieu": "CLSC de la Haute-Ville, local 2, Québec",
          "statut": "a-confirmer",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          },
          "duree": 30,
          "partageEquipe": true,
          "partageTiers": false
        },
        {
          "id": "rdv-identite",
          "objet": "Suivi pour le renouvellement de la carte d’assurance maladie",
          "organisme": "Régie de l’assurance maladie du Québec",
          "service": "Pièce d’identité",
          "date": "2026-12-04",
          "heure": "11:00",
          "lieu": "Point de service, Québec",
          "statut": "a-confirmer",
          "documentId": "doc-piece",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          },
          "duree": 30,
          "partageEquipe": true,
          "partageTiers": false
        },
        {
          "id": "rdv-comptoir",
          "objet": "Récupération du courrier à la Maison des Berges",
          "organisme": "Unira",
          "service": "Courrier",
          "date": "2026-12-05",
          "heure": "10:00",
          "lieu": "Maison des Berges, Québec",
          "statut": "confirme",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          },
          "duree": 15,
          "partageEquipe": true,
          "partageTiers": false
        },
        {
          "id": "rdv-clinique",
          "objet": "Convocation clinique",
          "organisme": "Santé Québec",
          "service": "CIUSSS de la Capitale-Nationale",
          "date": "2026-12-02",
          "heure": "14:30",
          "lieu": "Clinique du Quai, local 12, Québec",
          "statut": "a-confirmer",
          "documentId": "doc-convocation",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        },
        {
          "id": "rdv-impot",
          "objet": "Clinique d’impôt",
          "organisme": "Clinique d’impôt communautaire",
          "service": "Maison des Berges",
          "date": "2026-12-11",
          "heure": "10:00",
          "lieu": "Maison des Berges, salle 2",
          "statut": "a-confirmer",
          "documentId": "doc-rq",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        },
        {
          "id": "rdv-passe",
          "objet": "Dépôt de la demande de logement",
          "organisme": "Office municipal d’habitation de Québec",
          "service": "",
          "date": "2026-11-12",
          "heure": "09:00",
          "lieu": "Bureau de l’office, Québec",
          "statut": "confirme",
          "documentId": "doc-omh",
          "rappelTexto": {
            "libelle": "Texto J-2 envoyé",
            "envoye": true,
            "date": "2026-11-10",
            "heure": "09:00"
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 envoyée",
            "envoye": true
          }
        },
        {
          "id": "rdv-pacam",
          "objet": "Authentification au point de service PACAM",
          "organisme": "CLSC — point de service d’authentification",
          "service": "RAMQ",
          "date": "2026-12-16",
          "heure": "13:30",
          "lieu": "Point de service, Québec",
          "statut": "a-confirmer",
          "documentId": "doc-pacam",
          "rappelTexto": {
            "libelle": "Une pièce est utile si vous en avez. Sans pièce, on peut quand même commencer.",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        },
        {
          "id": "rdv-sq",
          "objet": "Dépôt de pièces à Services Québec",
          "organisme": "Services Québec",
          "service": "",
          "date": "2026-12-09",
          "heure": "09:30",
          "lieu": "Bureau de Services Québec, Québec",
          "statut": "a-confirmer",
          "documentId": "doc-sq",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        },
        {
          "id": "rdv-aj",
          "objet": "Rencontre au bureau d’aide juridique",
          "organisme": "Bureau d’aide juridique",
          "service": "",
          "date": "2026-12-15",
          "heure": "11:00",
          "lieu": "Bureau d’aide juridique, Québec",
          "statut": "a-confirmer",
          "documentId": "doc-constat",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        },
        {
          "id": "rdv-omh-maj",
          "objet": "Mise à jour du dossier de logement",
          "organisme": "Office municipal d’habitation de Québec",
          "service": "",
          "date": "2026-12-11",
          "heure": "14:00",
          "lieu": "Office municipal d’habitation de Québec",
          "statut": "a-confirmer",
          "documentId": "doc-omh",
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        }
      ],
      "notes": [
        {
          "id": "note-rappel",
          "titre": "Rappel",
          "texte": "Apporter la convocation et une pièce d’identité.",
          "date": "2026-11-28",
          "heure": "18:05",
          "modifie": "2026-11-28T18:05",
          "epingle": true,
          "auteur": "membre",
          "partageEquipe": false,
          "partageTiers": false,
          "tiersType": ""
        },
        {
          "id": "note-logement",
          "titre": "Logement",
          "texte": "Dossier transmis. Aucune offre confirmée.",
          "date": "2026-11-20",
          "heure": "11:12",
          "modifie": "2026-11-20T11:12",
          "epingle": false,
          "auteur": "membre",
          "partageEquipe": true,
          "partageTiers": false,
          "tiersType": ""
        },
        {
          "id": "note-suivi",
          "titre": "Suivi",
          "texte": "Confirmer la rencontre du 3 décembre.",
          "date": "2026-11-29",
          "heure": "14:00",
          "modifie": "2026-11-29T14:00",
          "epingle": false,
          "auteur": "intervenant",
          "partageEquipe": false,
          "partageTiers": false,
          "tiersType": ""
        }
      ]
    },
    {
      "organismeCreateur": "Maison des Berges",
      "cycleVie": {
        "etat": "actif",
        "derniereConnexion": "2026-06-20",
        "derniereActionEquipe": "2026-06-12",
        "debutFacturation": "2025-11-04",
        "intervenus": [
          "col-marc",
          "col-samira"
        ]
      },
      "rendezvous": [
        {
          "id": "rdv-alexis",
          "objet": "Rencontre à la Maison des Berges",
          "organisme": "Maison des Berges",
          "service": "",
          "date": "2026-12-04",
          "heure": "10:00",
          "lieu": "120, rue des Berges, bureau 2",
          "statut": "confirme",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        }
      ],
      "notes": []
    },
    {
      "organismeCreateur": "Maison des Berges",
      "cycleVie": {
        "etat": "pause",
        "derniereConnexion": "2026-10-10",
        "derniereActionEquipe": "2026-10-15",
        "debutFacturation": "2026-05-19",
        "pause": {
          "depuis": "2026-10-15",
          "motif": "hospitalisation",
          "finPrevue": "2027-01-15",
          "par": "Samira Nguyen"
        },
        "intervenus": [
          "col-samira"
        ],
        "journal": [
          {
            "date": "2026-10-15",
            "heure": "11:20",
            "type": "pause",
            "de": "actif",
            "vers": "pause",
            "par": "Samira Nguyen",
            "detail": "Hospitalisation, fin prévue le 15 janvier 2027"
          }
        ]
      },
      "rendezvous": [],
      "notes": []
    },
    {
      "organismeCreateur": "Maison des Berges",
      "cycleVie": {
        "etat": "actif",
        "derniereConnexion": "2026-03-01",
        "derniereActionEquipe": "2026-04-10",
        "debutFacturation": "2025-09-08",
        "intervenus": [
          "col-etienne",
          "col-samira",
          "col-marc"
        ]
      },
      "rendezvous": [
        {
          "id": "rdv-noemie",
          "objet": "Point sur le logement",
          "organisme": "Maison des Berges",
          "service": "",
          "date": "2026-12-09",
          "heure": "13:15",
          "lieu": "120, rue des Berges, bureau 2, Québec",
          "statut": "confirme",
          "documentId": null,
          "rappelTexto": {
            "libelle": "Texto J-2",
            "envoye": false
          },
          "rappelVocal": {
            "libelle": "Boîte vocale J-1 prévue",
            "envoye": false
          }
        }
      ],
      "notes": []
    },
    {
      "organismeCreateur": "Maison des Berges",
      "cycleVie": {
        "etat": "actif",
        "derniereConnexion": "2025-02-01",
        "derniereActionEquipe": "2025-01-20",
        "debutFacturation": "2024-10-01",
        "intervenus": [
          "col-etienne",
          "col-camille"
        ]
      },
      "rendezvous": [],
      "notes": []
    }
  ]
};
