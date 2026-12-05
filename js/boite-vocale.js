/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Boîte vocale : les messages laissés au numéro de la personne, avec leur transcription.
   - On y arrive par la carte « Boîte vocale » du Téléphone, ou en composant 1 (comme sur un
     cellulaire) ou son propre numéro, puis Appeler.
   - La transcription est automatique : les mots dont le moteur doute sont soulignés, et ce qu’il
     n’a pas compris est marqué « inaudible ». Dans le texte source, [[mot]] marque un doute et
     [[inaudible]] un passage non compris.
   - L’audio et le texte appartiennent à la personne : l’équipe d’accompagnement voit seulement
     qu’un message existe, jamais son contenu. Dans la démo, les messages sont des exemples. */

import { echapper, formaterMoment } from "./texte.js";

export const ROUTE_BOITE_VOCALE = "#/membre/messages/telephone/boite-vocale";

/** Découpe une transcription : texte sûr, mots incertains, passages inaudibles. */
export function segmentsTranscription(texte) {
  const segments = [];
  const motif = /\[\[([^\]]*)\]\]/g;
  let depart = 0;
  let trouve;
  const source = String(texte || "");
  while ((trouve = motif.exec(source))) {
    if (trouve.index > depart) segments.push({ genre: "sur", texte: source.slice(depart, trouve.index) });
    const contenu = trouve[1].trim();
    segments.push(contenu.toLowerCase() === "inaudible" || !contenu
      ? { genre: "inaudible", texte: "" }
      : { genre: "incertain", texte: contenu });
    depart = motif.lastIndex;
  }
  if (depart < source.length) segments.push({ genre: "sur", texte: source.slice(depart) });
  return segments;
}

export function htmlTranscription(texte) {
  return segmentsTranscription(texte).map((segment) => {
    if (segment.genre === "incertain") return `<mark class="mot-incertain" title="Mot incertain">${echapper(segment.texte)}</mark>`;
    if (segment.genre === "inaudible") return `<span class="passage-inaudible">(inaudible)</span>`;
    return echapper(segment.texte);
  }).join("");
}

/** Transcription en texte simple (lecteur d’écran, copie) : les doutes sont dits. */
export function texteTranscription(texte) {
  return segmentsTranscription(texte).map((segment) => {
    if (segment.genre === "incertain") return `${segment.texte} (incertain)`;
    if (segment.genre === "inaudible") return "(inaudible)";
    return segment.texte;
  }).join("");
}

export function aDesDoutes(texte) {
  return segmentsTranscription(texte).some((segment) => segment.genre !== "sur");
}

/** Le numéro composé mène-t-il à la boîte vocale ? 1 seul, ou son propre numéro. */
export function composeBoiteVocale(numero, numeroPersonne) {
  const chiffres = (valeur) => String(valeur || "").replace(/\D/g, "");
  const compose = chiffres(numero);
  if (!compose) return false;
  return compose === "1" || (chiffres(numeroPersonne).length >= 7 && compose === chiffres(numeroPersonne));
}

function trier(vocaux) {
  return [...(vocaux || [])].sort((a, b) => `${b.date}T${b.heure}`.localeCompare(`${a.date}T${a.heure}`));
}

export function htmlCarteBoiteVocale(vocaux) {
  const liste = vocaux || [];
  const nouveaux = liste.filter((vocal) => vocal.lu === false).length;
  const resume = !liste.length
    ? "Aucun message."
    : nouveaux
      ? `${nouveaux === 1 ? "1 nouveau message" : `${nouveaux} nouveaux messages`} sur ${liste.length}.`
      : `${liste.length === 1 ? "1 message" : `${liste.length} messages`}, tous écoutés.`;
  return `<section class="panel carte-boite-vocale" aria-labelledby="carte-boite-vocale-titre">
    <h2 id="carte-boite-vocale-titre">Boîte vocale</h2>
    <p>${resume} Chaque message a sa transcription.</p>
    <a class="btn${nouveaux ? " primary" : ""}" href="${ROUTE_BOITE_VOCALE}">Ouvrir la boîte vocale</a>
  </section>`;
}

export function htmlBoiteVocale(vocaux, { reference } = {}) {
  const liste = trier(vocaux);
  const cartes = liste.map((vocal) => {
    const nouveau = vocal.lu === false;
    const doutes = aDesDoutes(vocal.texte);
    const rappeler = vocal.numero
      ? `<button type="button" class="btn" data-composer-numero="${echapper(vocal.numero)}" data-appel-nom="${echapper(vocal.de === "Numéro inconnu" ? "" : vocal.de)}">Rappeler</button>`
      : "";
    return `<article class="panel vocal${nouveau ? " vocal-nouveau" : ""}" aria-labelledby="vocal-${echapper(vocal.id)}-de">
      <header class="vocal-entete">
        <h3 id="vocal-${echapper(vocal.id)}-de">${echapper(vocal.de)}${nouveau ? ` <span class="pastille-nouveau">Nouveau</span>` : ""}</h3>
        <p class="meta">${vocal.numero ? `${echapper(vocal.numero)} · ` : ""}${echapper(formaterMoment(vocal.date, vocal.heure, reference))} · ${echapper(vocal.duree)}</p>
      </header>
      <div class="vocal-transcription">
        <p class="etiquette">Transcription automatique</p>
        <p class="texte-libre" aria-hidden="true">${htmlTranscription(vocal.texte)}</p>
        <p class="sr-only">${echapper(texteTranscription(vocal.texte))}</p>
        ${doutes ? `<p class="meta vocal-doute">Certains mots sont incertains (soulignés). En cas de doute, rappelez.</p>` : ""}
      </div>
      <div class="actions">${rappeler}<button type="button" class="btn" data-supprimer-vocal="${echapper(vocal.id)}">Supprimer</button></div>
    </article>`;
  }).join("");
  const corps = cartes || `<p class="empty-state">Aucun message vocal pour le moment.</p>`;
  return `<div class="boite-vocale">
    <p class="lede">Les messages laissés à votre numéro, avec leur transcription. Vous êtes la seule personne à y avoir accès : l’équipe voit qu’un message existe, pas son contenu.</p>
    <p class="meta boite-vocale-astuce">Raccourci : composez 1, puis Appeler.</p>
    <div class="pile">${corps}</div>
    <p class="meta">Démo : ces messages sont des exemples, sans enregistrement audio. La transcription peut contenir des erreurs.</p>
  </div>`;
}
