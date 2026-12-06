# Téléphone de la démo et future appli officielle

La version mobile actuelle d’Unira (site et PWA installable) est la **démo**. Elle ne doit pas être confondue avec la future appli officielle, qui sera native.

Pour la démo, on laisse le comportement actuel, avec ses limites propres au web :

- **Haut-parleur.** Le bouton monte nettement le volume. Le web ne peut pas basculer l’écouteur et le haut-parleur matériel (réservé aux appels natifs, et à certaines sessions WebRTC). `setSinkId` est tenté quand le navigateur l’expose, mais n’offre généralement pas l’écouteur sur Android.
- **Déblocage de l’audio.** Sur Chrome Android et Safari iOS, l’audio se débloque au premier toucher. Sans ce geste, les sons resteraient muets.

La future appli officielle (native) devra gérer la vraie sortie audio d’appel (écouteur et haut-parleur matériel). Cette note ne change rien à l’interface de la démo.

Décision de Charles, 5 décembre 2026.

Les messages vocaux de la démo ont une transcription fictive, aussi visible dans Textos. La transcription réelle, en production, se fera sur le serveur au Québec : [docs/transcription.md](transcription.md).
