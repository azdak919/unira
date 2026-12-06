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

## Modules à venir

2. **Journal d’audit** : table `audit_admin` (auteur, action, entité, valeurs avant et après), conservation 12 mois, pagination, filtres, export CSV. À migrer telle quelle dans PostgreSQL (colonnes `avant`/`apres` en `jsonb`).
3. **Tableau des comptes** : pagination, tri et filtres côté serveur (SQL paramétré, liste blanche des colonnes de tri), actions groupées, fiche de compte avec modification du nom et du courriel.
4. **Liens, signalements, réglages** : mêmes composants de tableau.
