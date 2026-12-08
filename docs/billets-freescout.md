# Envoyer les signalements vers FreeScout

Le bouton « Signaler un problème » peut créer un billet dans FreeScout. Le chemin prévu, et le seul qui reste gratuit, passe par le courriel : FreeScout crée tout seul un billet quand un message arrive dans sa boîte (comme n’importe quel courriel reçu par IMAP).

Le module « API & Webhooks » de FreeScout est payant. Il n’est pas nécessaire. On ne l’active que si on décide plus tard de le prendre.

Rien de secret n’est versé dans ce dépôt. Les adresses et les clés se règlent dans Cloudflare, sur le projet Pages.

## Chemin gratuit : courriel vers la boîte

Cloudflare, sur le forfait gratuit, permet d’envoyer un courriel **seulement** vers une adresse que l’on a soi-même vérifiée (une « adresse de destination » d’Email Routing). L’envoi vers n’importe quelle adresse exigerait un forfait payant : ce n’est pas utilisé ici.

À prévoir, une seule fois :

1. **Activer Email Routing** sur un *sous-domaine* du site (par exemple un sous-domaine réservé aux envois de la démo). Un sous-domaine évite de toucher au courriel déjà en place sur le nom de domaine principal.
2. **Ajouter l’adresse de la boîte FreeScout** comme adresse de destination, puis confirmer le courriel de vérification que Cloudflare y envoie.
3. **Sur le projet Pages**, dans les rattachements (Bindings), ajouter un rattachement d’envoi de courriel nommé `COURRIEL`. On peut, si on le souhaite, le limiter à la seule adresse de la boîte FreeScout.
4. **Ajouter deux variables d’environnement** sur le projet Pages (production, et l’aperçu si besoin) :
   - `FREESCOUT_BOITE_COURRIEL` : l’adresse de la boîte FreeScout, la même que celle vérifiée à l’étape 2.
   - `FREESCOUT_EXPEDITEUR` : une adresse d’expédition sur le sous-domaine où le routage est actif (par exemple `signalements@` suivi de ce sous-domaine).
5. **Republier** le projet pour que le rattachement et les variables soient pris en compte.
6. Dans FreeScout, la boîte doit déjà recevoir le courriel (IMAP) : aucun module payant n’est requis.

L’expéditeur doit appartenir au domaine (ou sous-domaine) où Email Routing est actif. La boîte FreeScout, elle, peut être n’importe quelle adresse, à condition d’avoir été vérifiée comme destination dans Cloudflare.

Si l’envoi échoue, le signalement n’est pas perdu : il apparaît dans l’onglet Signalements de l’espace d’administration, avec la capture et le journal. Un signalement traité peut y être retiré, après confirmation ; l’événement va au Journal.

## Option : l’API REST de FreeScout

Seulement si le module payant « API & Webhooks » est déjà en place. Dans ce cas, on ajoute trois secrets sur le projet Pages :

- `FREESCOUT_URL` : l’adresse de l’instance, en https
- `FREESCOUT_API_KEY` : la clé d’API
- `FREESCOUT_MAILBOX_ID` : le numéro de la boîte

Facultatif : `FREESCOUT_CUSTOMER_EMAIL`, l’adresse du « client » qui porte les signalements. Sans elle, une adresse de démonstration est utilisée, ce qui peut faire rebondir une réponse automatique de la boîte.

Dès que ces trois secrets sont présents, c’est l’API qui est utilisée, avant le courriel.

## Ordre de choix

1. API FreeScout, si les trois secrets sont présents.
2. Courriel vers la boîte, si le rattachement et les deux adresses sont présents.
3. Onglet Signalements de l’administration, sinon, ou si l’envoi échoue.

## États du Support d’Unira et ceux de FreeScout

L’interface du Support d’Unira reste une façade : le vrai suivi vivra dans FreeScout.
On garde donc nos règles alignées sur ce que FreeScout sait faire, sans en inventer d’autres.

| Unira (usager et équipe) | FreeScout | Remarque |
|---|---|---|
| Ouverte | Active, non assignée | Une nouvelle question arrive ici. |
| En cours | Active, assignée (ou En attente) | « Prendre en charge » = s’assigner la conversation. |
| Réglée | Fermée | **Réglé, c’est réglé** : pas de bouton « Rouvrir » dans Unira. |

**À vérifier au branchement :** par défaut, FreeScout rouvre une conversation fermée quand
le client y répond par courriel. Pour tenir « réglé, c’est réglé », il faudra soit le régler
dans FreeScout (option ou module), soit qu’Unira crée une **nouvelle** conversation
pour toute suite (c’est déjà ce que montre l’interface : « Pose une nouvelle question »).
Ne pas recréer dans Unira un état que FreeScout gère autrement.

Dans le fil, chaque message porte le nom de la personne (jamais « Toi »), comme dans FreeScout.
