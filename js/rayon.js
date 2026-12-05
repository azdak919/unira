/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Rayon imbriqué, méthode Ariakit en trois étapes.
   1. Partager le centre : intérieur = extérieur − écart.
   2. L’écart compte la bordure et le remplissage.
   3. Ne pas descendre sous la moitié du rayon du parent.
      Quand l’écart dépasse ce rayon, revenir au rayon propre,
      pleinement rétabli à deux fois le rayon extérieur. */

export function compensationPilule(hauteur) {
  const rayonVisuel = Number(hauteur) / 2;
  return rayonVisuel * (1 - Math.PI / 4);
}

export function rayonImbrique(rayonExterieur, ecart, rayonPropre) {
  const exterieur = Number(rayonExterieur);
  const distance = Number(ecart);
  const propre = Number(rayonPropre);
  if (!(exterieur > 0)) return propre;
  const progression = Math.min(1, Math.max(0, (distance - exterieur) / exterieur));
  const concentrique = Math.max(exterieur - distance, exterieur / 2);
  return (1 - progression) * concentrique + progression * propre;
}
