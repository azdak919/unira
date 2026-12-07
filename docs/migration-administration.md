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

## Modules à venir

3. **Tableau des comptes** : pagination, tri et filtres côté serveur (SQL paramétré, liste blanche des colonnes de tri), actions groupées, fiche de compte avec modification du nom et du courriel.
4. **Liens, signalements, réglages** : mêmes composants de tableau.
