/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Page du téléphone (/numeriser#jeton.clé) : photo, avis de qualité, verso facultatif, puis envoi
   chiffré à l’ordinateur par le relais (functions/lib/numerisation.js). Aucune session ici. */

import { chiffrer, lireFragment, reduireImage } from "./relais-chiffre.js";
import { analyserImage, avisQualite, elargir } from "./qualite-photo.js";

const zone = document.getElementById("etape");
const lien = lireFragment(location.hash);
const vous = Boolean(lien?.vous);
const t = (tu, v) => (vous ? v : tu);
const etat = { face: "recto", recto: "", verso: "", avis: {}, entiere: {}, recadree: {}, enCours: {} };

/*
 * Recadrage automatique : Scanic (MIT, vendor/scanic) trouve les quatre coins du document et le
 * redresse. Chargé à la demande, sur ce téléphone seulement ; aucun appel réseau (le détecteur
 * « ml », qui irait chercher un modèle ailleurs, n’est pas utilisé). Sans WebAssembly (CSP), il
 * passe en JavaScript. Si la détection est douteuse, la photo reste entière.
 */
let scanic;
async function recadrer(image) {
  try {
    scanic ||= import("/vendor/scanic/scanic.js");
    const { extractDocument, scanDocument } = await scanic;
    const img = new Image();
    img.src = image;
    await img.decode();
    // Deux échelles : la plus fine voit mieux les bords d’une carte posée sur un fond chargé ; on garde
    // la détection la plus sûre.
    let meilleur = null;
    for (const maxProcessingDimension of [1200, 800]) {
      const essai = await scanDocument(img, { mode: "detect", maxProcessingDimension });
      if (essai?.success && essai.isValid && (essai.confidence ?? 0) >= 0.5 && (!meilleur || essai.confidence > meilleur.confidence)) meilleur = essai;
    }
    if (!meilleur?.corners) return "";
    // Une marge autour du document (4 % de chaque côté) : on est sûr d’avoir les bords au complet,
    // même si la détection les rase.
    const resultat = await extractDocument(img, elargir(meilleur.corners, 0.04, img.naturalWidth, img.naturalHeight), { output: "canvas" });
    const toile = resultat?.output;
    if (!toile?.width) return "";
    // Un recadrage minuscule ou presque égal à la photo n’apporte rien.
    const part = (toile.width * toile.height) / (img.naturalWidth * img.naturalHeight);
    if (part < 0.05 || part > 0.95) return "";
    return toile.toDataURL("image/jpeg", 0.85);
  } catch {
    return "";
  }
}

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

if (vous) document.querySelector("header p").textContent = "Unira — la photo part chiffrée vers votre ordinateur.";

function rendre() {
  if (!lien) {
    zone.innerHTML = `<h2>Lien non valide</h2><p class="meta">${t("Affiche un nouveau code sur l’ordinateur et scanne-le de nouveau.", "Affichez un nouveau code sur l’ordinateur et scannez-le de nouveau.")}</p>`;
    return;
  }
  if (etat.face === "envoye") {
    zone.innerHTML = `<h2>C’est envoyé</h2><p class="meta">${t("Continue sur l’ordinateur : choisis le type du document, puis dépose-le.", "Continuez sur l’ordinateur : choisissez le type du document, puis déposez-le.")}</p><p class="meta">${t("Tu peux fermer cette page.", "Vous pouvez fermer cette page.")}</p>`;
    return;
  }
  if (etat.face === "envoi") {
    zone.innerHTML = `<h2>Envoi chiffré…</h2>`;
    return;
  }
  const recto = etat.face === "recto";
  const image = etat[etat.face];
  const avis = etat.avis[etat.face];
  const titre = recto ? "Recto ou première page" : "Verso ou deuxième page (facultatif)";
  const lignesAvis = avis ? `<ul class="avis ${avis.ok ? "ok" : "reprendre"}">${avis.lignes.map((l) => `<li>${echapper(l)}</li>`).join("")}</ul>` : (image ? `<p class="meta">Vérification de la photo…</p>` : "");
  const prendre = `<label class="btn${image ? "" : " primaire"}">${image ? "Reprendre la photo" : "Prendre la photo"}<input type="file" accept="image/*" capture="environment" id="photo"></label>`;
  const recadree = etat.recadree[etat.face];
  const bascule = recadree
    ? `<button type="button" class="btn" id="bascule">${image === recadree ? "Garder la photo entière" : "Recadrer le document"}</button>`
    : "";
  const noteRecadrage = etat.enCours[etat.face]
    ? `<p class="meta">Recherche des bords du document…</p>`
    : recadree && image === recadree ? `<p class="meta">${t("Recadré automatiquement sur le document.", "Recadré automatiquement sur le document.")}</p>` : "";
  const suite = recto
    ? `<button type="button" class="btn primaire" id="continuer"${image ? "" : " disabled"}>Continuer</button>`
    : `<button type="button" class="btn" id="sans-verso">Envoyer sans verso</button><button type="button" class="btn primaire" id="envoyer"${image ? "" : " disabled"}>Envoyer</button>`;
  const retour = recto ? "" : `<button type="button" class="btn" id="retour">Retour</button>`;
  zone.innerHTML = `<h2>${titre}</h2>
    <div class="cadre">${image ? `<img src="${image}" alt="Aperçu : ${titre}">` : `<span>${t("Pose le document à plat, bien éclairé, avec un peu d’espace autour.", "Posez le document à plat, bien éclairé, avec un peu d’espace autour.")}</span>`}</div>
    ${noteRecadrage}
    ${lignesAvis}
    <div class="actions">${prendre}${bascule}</div>
    <div class="actions">${retour}${suite}</div>
    <p class="meta" id="erreur" role="alert"></p>`;
}

async function evaluer(face) {
  const image = etat[face];
  delete etat.avis[face];
  rendre();
  const resultat = await analyserImage(image);
  if (resultat && etat[face] === image) {
    etat.avis[face] = avisQualite(resultat.problemes, { vous });
    rendre();
  }
}

async function poserPhoto(fichier) {
  const face = etat.face;
  const entiere = await reduireImage(fichier);
  if (!entiere) return;
  etat.entiere[face] = entiere;
  etat.recadree[face] = "";
  etat[face] = entiere;
  etat.enCours[face] = true;
  delete etat.avis[face];
  rendre();
  const recadree = await recadrer(entiere);
  if (etat.entiere[face] !== entiere) return;
  etat.enCours[face] = false;
  etat.recadree[face] = recadree;
  if (recadree) etat[face] = recadree;
  evaluer(face);
}

async function envoyer() {
  etat.face = "envoi";
  rendre();
  try {
    const donnees = await chiffrer(lien.cle, { recto: etat.recto, verso: etat.verso || "" });
    const reponse = await fetch("/numeriser/depot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jeton: lien.jeton, donnees }),
    });
    const corps = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw new Error(corps.erreur || "L’envoi n’a pas fonctionné.");
    etat.recto = ""; etat.verso = "";
    // Le lien a servi : on l’efface de l’historique (le jeton et la clé ne restent pas sur le téléphone).
    history.replaceState(null, "", location.pathname);
    etat.face = "envoye";
    rendre();
  } catch (erreur) {
    etat.face = etat.verso ? "verso" : "recto";
    rendre();
    document.getElementById("erreur").textContent = erreur.message || "L’envoi n’a pas fonctionné.";
  }
}

zone.addEventListener("change", (event) => {
  if (event.target.id === "photo") poserPhoto(event.target.files?.[0]);
});
zone.addEventListener("click", (event) => {
  const id = event.target.closest("button")?.id;
  if (id === "bascule") {
    const face = etat.face;
    etat[face] = etat[face] === etat.recadree[face] ? etat.entiere[face] : etat.recadree[face];
    evaluer(face);
  } else if (id === "continuer" && etat.recto) { etat.face = "verso"; rendre(); }
  else if (id === "retour") { etat.face = "recto"; rendre(); }
  else if (id === "sans-verso") { etat.verso = ""; envoyer(); }
  else if (id === "envoyer" && etat.verso) envoyer();
});

rendre();
