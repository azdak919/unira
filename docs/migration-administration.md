# Administration : état de la démo et passage aux vrais serveurs

Ce document suit l’espace d’administration module par module. À chaque PR, il dit ce qui existe
dans la démo, où c’est dans le code, et ce qu’il faudra refaire ou garder lors de la migration
vers le serveur au Québec (PostgreSQL, application Unira ; voir CHANTIERS.md, « Étapes de migration »).

## Choix de la démo

- **Rendu côté serveur, sans dépendance.** Pages HTML produites par `functions/lib/admin-page.js`,
  actions dans `functions/lib/admin-actions.js`, routage dans `functions/_middleware.js` (`traiterAdmin`).
  Un seul petit script, `js/admin.js` (thème, menu, palette, confirmations). Pas de React ni d’étape de
  construction : la CSP reste stricte (aucun script en ligne, aucun `eval`).
- **Accès aux données par une seule couche** : `functions/lib/stockage.js` (comptes), `journal.js`,
  `journal-compte.js`, `liens.js`, `reglages.js`, `signalements.js`, `cycle-comptes.js`. Chaque module a
  une version D1 et une version mémoire. À la migration, on réécrit ces modules pour PostgreSQL ;
  les pages et les actions ne changent pas.
- **Garde côté serveur à chaque requête.** Jamais côté client seulement.

## Module 1 — Accès et cadre (PR « Administration : cadre et session »)

| Élément | Démo | Migration |
|---|---|---|
| Session | Cookie signé HMAC `Path=/admin`, contenu `{ exp, debut, csrf, compte }`. 15 minutes sans activité, 8 h au plus ; prolongée à chaque requête. Ouverte par un compte : elle se ferme avec la session de ce compte. Échue : retour à `/connexion?session=expiree` (ou `?acces=admin&session=expiree` pour l’accès de secours). | Garder les mêmes durées. Sur le vrai serveur, préférer une session côté serveur (table `sessions_admin`, révocable une à une) au cookie autoporteur. |
| Rôle | `comptes.admin = 1`, compte approuvé, double authentification active, vérifiés à chaque requête. | Même règle. Prévoir des rôles plus fins si l’organisme le demande (lecture seule, gestion des comptes seulement). |
| Accès de secours | `ADMIN_USER` / `ADMIN_PASS` via `/connexion?acces=admin`. | À remplacer par une procédure hors ligne (deux personnes, clé matérielle). Ne pas le transporter tel quel. |
| CSRF | Jeton dans le cookie signé, comparé en temps constant à chaque POST ; contrôle de l’origine. | Même principe. |
| Cadre | Menu latéral repliable (≥ 64 rem, choix gardé sur l’appareil), onglets défilants sur mobile, fil d’Ariane, palette Ctrl/⌘ + K (liens réels seulement ; Entrée sans résultat cherche dans les comptes). | Le gabarit peut être repris tel quel. |

## Module 2 — Journal d’audit (PR « Administration : journal d’audit »)

| Élément | Démo | Migration |
|---|---|---|
| Table | `audit_admin` (`schema/007_audit.sql`, créée au besoin par `functions/lib/audit.js`) : `id, cree_le, auteur, action, entite, entite_id, libelle, avant, apres`. Seuls les champs modifiés sont gardés, en JSON. | Même table dans PostgreSQL : `avant`/`apres` en `jsonb`, `cree_le` en `timestamptz`, index sur `cree_le`, `auteur`, `entite_id`. Copier les lignes de moins de 12 mois. |
| Écriture | `appliquerActionAdmin` (`admin-actions.js`) prend un instantané avant et après chaque action réussie ; le cycle de vie note aussi ses désactivations et suppressions. Une action refusée ne laisse rien. Jamais de mot de passe, secret, jeton ni code. | Garder l’écriture dans la même transaction que la modification (la démo l’écrit juste après, sans transaction : D1 ne les offre pas entre deux requêtes). |
| Conservation | 12 mois, purge à chaque écriture. Un compte supprimé perd son nom et son courriel dans l’audit (`effacerCompteAudit`). | Tâche planifiée quotidienne plutôt que purge à l’écriture. Inscrire la durée dans la politique de gouvernance. |
| Lecture | Volet « Audit » : filtres auteur, action, élément, période (dans l’adresse), 25 lignes par page côté serveur, export CSV des mêmes filtres (BOM UTF-8, aucune formule exécutée à l’ouverture). | Inchangé ; ajouter une recherche plein texte si le volume le demande. |
| Journal d’activité | `journal_activite` reste (connexions, liens, signalements), plafonné à 300 lignes. | À fusionner ou à garder séparé : décider à la migration. L’audit est la trace des modifications ; le journal d’activité, celle des accès. |

## Module 3 — Tableau et fiche des comptes (PR « Administration : tableau des comptes »)

- **Recherche, filtres, tri, pages côté serveur** : `criteresComptes()` puis `chercher()` (`functions/lib/stockage.js`). Le tri n’accepte que les clés de `TRIS_COMPTES` (liste blanche, jamais un nom de colonne venu de la requête) ; filtres en SQL paramétré ; `LIKE … ESCAPE '\'` neutralise `%` et `_`. 25 comptes par page ; une page hors limite ramène à la dernière.
  - *Migration :* passer en pagination par curseur (`cree_le, id`) au-delà de quelques milliers de comptes ; recherche plein texte (FTS5 ou PostgreSQL `tsvector`) avec index sur `identifiant` et `nom`. Ajouter un index composite `(statut, cree_le)`.
- **Demandes en attente** : restent en cartes au-dessus du tableau (la file à traiter), filtrées par la recherche et le rôle.
- **Actions groupées** : `action=groupe`, au plus 100 comptes (`MAX_GROUPE`). Chaque compte passe par `appliquerActionAdmin` : mêmes gardes que l’action unitaire, une ligne d’audit par compte. Les comptes inapplicables (statut, administrateur) sont ignorés et comptés ; le bilan revient par redirection (`avis=groupe&faits=&ignores=&echecs=`).
  - *Migration :* exécuter les lots en tâche de fond (file d’attente) avec un identifiant de lot dans l’audit ; transaction par compte, pas pour le lot entier.
- **Retour après action** : champ `retour` validé (`/admin?…` seulement, 600 caractères au plus) ; jamais d’URL externe.
- **Fiche** (`?compte=<id>`) : toutes les actions du compte, modification du prénom, du nom de famille et de l’identifiant, journal du compte. Règles partagées navigateur/serveur dans `js/regles-compte-admin.js` ; le serveur revalide et renvoie les erreurs champ par champ (400, saisie conservée). Un courriel requis (intervenant, organisme) change seulement après confirmation par lien à la nouvelle adresse ; l’ancien reste actif d’ici là.
  - *Migration :* verrou optimiste (`modifie_le` en champ caché) pour deux admins qui modifient la même fiche ; aviser l’ancienne adresse du changement.

## Module 4 — Liens, signalements, réglages (PR « Administration : liens et signalements en tableau »)

- **Liens temporaires** : `criteresLiens()` puis `chercherLiens()` (`functions/lib/liens.js`). État (actif, expiré, révoqué), recherche dans le libellé (`LIKE` échappé), 25 par page. Plus de plafond de 100 lignes. Révocation unitaire ou en lot (liens actifs seulement).
  - **Purge** (`purger_liens`, avec confirmation) : efface les liens expirés ou révoqués depuis plus de 30 jours (`DELAI_PURGE_LIENS`). La trace reste dans l’audit et le journal d’activité. Une purge vide n’est pas notée.
  - *Migration :* purge par tâche planifiée quotidienne ; index `(revoque_le, expire_le)`.
- **Signalements** : colonne `traite_le` (`schema/011_signalements_statut.sql`, ajoutée à la volée). `NULL` veut dire à traiter. Vue par défaut : « À traiter », avec un compteur. Filtres : genre et recherche. 20 par page. Actions unitaires et en lot : marquer traité, remettre à traiter, retirer. Chaque changement est audité (état avant → après).
  - *Migration :* remplacer `traite_le` par un vrai suivi (assigné à, statut, commentaire) ou par la file du service de billets (FreeScout) ; garder les captures hors base (stockage objet chiffré).
- **Réglages** : l’enregistrement des délais d’inactivité (`enregistrer_cycle`) entre dans l’audit, avec seulement les champs modifiés.
- **Actions groupées** : `action=groupe&cible=comptes|liens|signalements`. Chaque cible a sa liste blanche d’opérations et sa garde (`GROUPES` dans `admin-actions.js`). Chaque élément repasse par `appliquerActionAdmin`, avec une ligne d’audit par élément.
