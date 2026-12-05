/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   NIP à 6 chiffres de l’application installée (PWA).

   Le NIP ne remplace pas le mot de passe : il rouvre, sur CE téléphone, une session ouverte une
   première fois avec le mot de passe. Le serveur pose un cookie « appareil » (HttpOnly, Secure,
   SameSite=Strict, 30 jours) qui contient un vérificateur : HMAC(secret du serveur, id + NIP).
   Sans le secret, un cookie volé ne permet pas de deviner le NIP hors ligne.
   5 essais manqués effacent le cookie : il faut alors le mot de passe. Le compteur voyage dans le
   cookie signé, et une limite par adresse s’ajoute. */

export const NOM_COOKIE_APPAREIL = "unira_appareil";
export const DUREE_APPAREIL_SECONDES = 30 * 24 * 60 * 60;
export const ESSAIS_NIP_MAX = 5;
export const LONGUEUR_NIP = 6;

export function formeNip(nip) {
  return typeof nip === "string" && /^[0-9]{6}$/.test(nip);
}

// Trop facile à deviner : un seul chiffre, une suite (123456, 987654), un motif répété
// (121212, 123123), ou un NIP parmi les plus courants.
const COURANTS = new Set(["123456", "654321", "123123", "112233", "121212", "101010", "696969", "159753", "147258", "000000", "111111", "123321", "520520", "666666", "131313", "789456", "456789", "987654"]);

export function nipTropSimple(nip) {
  if (!formeNip(nip)) return true;
  if (COURANTS.has(nip)) return true;
  if (/^(\d)\1{5}$/.test(nip)) return true;
  const chiffres = [...nip].map(Number);
  const pas = chiffres[1] - chiffres[0];
  if (Math.abs(pas) === 1 && chiffres.every((c, i) => i === 0 || c - chiffres[i - 1] === pas)) return true;
  if (/^(\d\d)\1\1$/.test(nip) || /^(\d\d\d)\1$/.test(nip)) return true;
  return false;
}

export function raisonNipRefuse(nip) {
  if (!formeNip(nip)) return "Le NIP compte exactement 6 chiffres.";
  if (nipTropSimple(nip)) return "Ce NIP est trop facile à deviner. Évitez les suites (123456), les répétitions (111111, 121212) et les dates connues.";
  return "";
}

export function essaisRestants(appareil) {
  const faits = Number.isInteger(appareil?.essais) ? appareil.essais : 0;
  return Math.max(0, ESSAIS_NIP_MAX - faits);
}
