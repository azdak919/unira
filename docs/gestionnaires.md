# Gestionnaires de mots de passe

Unira écarte volontairement les gestionnaires de mots de passe (Bitwarden, 1Password, LastPass, Dashlane) et le remplissage automatique du navigateur, sur tous les champs : NIP, connexion, demande de compte, recherche, Téléphone, Textos, Courriel, formulaires d’intervenant et d’administration, récupération.

Cette décision vient de Charles (5 décembre 2026) : en entrant le NIP sur son téléphone, Bitwarden s’ouvrait. Il a demandé que ce soit désactivé partout, y compris sur le formulaire identifiant et mot de passe (le compromis — un gestionnaire aide à garder un mot de passe solide — lui a été signalé, il le maintient).

## Comment c’est fait

Les attributs sont centralisés dans `js/gestionnaires.js` (`SANS_GESTIONNAIRE`) et posés sur chaque `<form>`, `<input>`, `<textarea>` et `<select>` pertinent. Un test unitaire scanne le HTML et les gabarits, et échoue si un champ les oublie. Au rendu, `appliquerAuxChamps` les pose aussi sur les champs créés dynamiquement.

Pour le NIP (saisie et création) : le champ n’est plus `type="password"` — c’est ce qui déclenchait Bitwarden. Il est en `type="text"` avec `inputmode="numeric"`. L’affichage reste masqué : points du pavé quand JavaScript est là, `-webkit-text-security: disc` si le champ est visible (sans JavaScript, ou en secours). Le libellé pour le lecteur d’écran est conservé.

## Limites (rien de tout cela n’apparaît dans l’interface)

- **Chrome** ignore parfois `autocomplete="off"` sur un champ `type="password"` et peut quand même proposer d’enregistrer ou de remplir un mot de passe. Les vrais champs de mot de passe (connexion, demande de compte, coffre-fort, administration) restent en `type="password"` pour le masquage. Sur ces champs, l’icône de Chrome peut encore apparaître.
- **Bitwarden.** L’attribut officiel `data-bwignore` est posé. Depuis 2026, certaines versions de l’extension peuvent ne l’honorer que si la personne active un réglage (désactivé par défaut). Le changement de type du NIP reste le levier principal.
- **LastPass** peut aussi exiger, côté personne, le réglage « Respect AutoComplete=off ».
- **Firefox** ne prend pas en charge `-webkit-text-security`. Sans JavaScript, le NIP de déverrouillage pourrait s’afficher en clair dans Firefox ; avec JavaScript (le cas normal), le champ est masqué et seuls les points du pavé sont visibles.
