/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Page du téléphone (/numeriser#jeton.clé) : photo, avis de qualité, verso facultatif, puis envoi
   chiffré à l’ordinateur par le relais (functions/lib/numerisation.js). Aucune session ici. */

import { chiffrer, lireFragment, reduireImage } from "./relais-chiffre.js";
import { facesDocument, typeDocument } from "./types-document.js";
import { libelleExpiration, lireExpiration } from "./lecture-carte.js";
import { allongement, ALLONGEMENT_MAX, analyserImage, avisQualite, conseilDirect, deplacement, DIRECT, choisirDocument, elargir, lisser, mesurerQualite, quadPlausible, stabiliserConseil } from "./qualite-photo.js";

const zone = document.getElementById("etape");
const lien = lireFragment(location.hash);
const vous = Boolean(lien?.vous);
const t = (tu, v) => (vous ? v : tu);
// Reprise d’une seule face (lien « …​.verso ») : la page ne demande que celle-là, puis envoie.
const seule = lien?.face || "";
// Le type choisi sur l’ordinateur (étape 1) : « Carte d’assurance maladie (RAMQ) », recto et verso pour
// une carte, première et deuxième page pour une lettre.
const faces = facesDocument(lien?.type || "");
const nomDocument = faces.document ? `<p class="document-nom">${echapper(faces.document)}</p>` : "";
const etat = { face: seule || "recto", recto: "", verso: "", avis: {}, entiere: {}, recadree: {}, enCours: {} };

/*
 * Lecture de la date d’expiration (Tesseract.js, Apache-2.0, vendor/tesseract/7.0.0, hébergé ici et
 * non sur le CDN par défaut) : sur le recto d’une pièce qui expire, ici sur le téléphone. Le texte lu
 * reste ici ; seule la date part, chiffrée avec la photo. Rien n’est gardé dans le navigateur
 * (cacheMethod « none ») ; le moteur s’arrête après chaque lecture.
 */
const TESSERACT = "/vendor/tesseract/7.0.0";
// Seulement une pièce d’identité (carte, permis…) : une lettre n’a pas de date d’expiration à lire.
const typeLu = typeDocument(lien?.type || "");
const precisionLecture = typeLu?.classe === "piece" ? typeLu.expiration || "jour" : "aucune";
const lecture = { image: "", expiration: "", promesse: null, etat: "" };
function lireDate(image) {
  if (precisionLecture === "aucune" || !image || lecture.image === image) return;
  lecture.image = image;
  lecture.expiration = "";
  lecture.etat = "lecture";
  rendre();
  const promesse = (async () => {
    let moteur = null;
    try {
      // Le module n’exporte que « default » (l’objet Tesseract).
      const { createWorker } = (await import(`${TESSERACT}/tesseract.esm.min.js`)).default;
      moteur = await createWorker("fra", 1, {
        workerPath: `${TESSERACT}/worker.min.js`,
        corePath: `${TESSERACT}/tesseract-core-simd-lstm.wasm.js`,
        langPath: `${TESSERACT}/lang`,
        workerBlobURL: false,
        cacheMethod: "none",
        gzip: true,
      });
      const { data } = await moteur.recognize(image);
      return lireExpiration(data?.text || "", precisionLecture);
    } catch {
      return "";
    } finally {
      moteur?.terminate().catch(() => {});
    }
  })();
  lecture.promesse = promesse;
  promesse.then((date) => {
    if (lecture.promesse !== promesse) return;
    lecture.expiration = date;
    lecture.etat = date ? "lue" : "rien";
    rendre();
  });
}

/*
 * Recadrage automatique : Scanic (MIT, vendor/scanic) trouve les quatre coins du document et le
 * redresse, sur ce téléphone seulement. Deux détecteurs :
 * - par apprentissage d’abord (réseau DocCornerNet, moteur ONNX minimal ; vendor/scanic-ml, hébergés
 *   ici et non sur le CDN par défaut) : il trouve les coins d’une carte tenue à la main sur un fond
 *   chargé, là où le détecteur classique s’accrochait au clavier ou à la zone de signature ;
 * - classique (bords et contours) en secours, si le modèle n’est pas encore chargé ou doute.
 * L’image n’est envoyée nulle part pour la détection. Si rien n’est sûr, la photo reste entière.
 */
let scanic;
const ML = { assetBaseUrl: "/vendor/scanic-ml/0.2.0/", numThreads: 1, modelFetchTimeoutMs: 30000 };
// Probabilité « un document est là » exigée du modèle (sa valeur par défaut).
const SCORE_ML = 0.5;
const apprentissage = { etat: "", promesse: null };

/** Charge une fois le modèle (3,4 Mo, puis en cache) ; l’état est lisible sur <html data-apprentissage>. */
function chargerApprentissage() {
  apprentissage.promesse ||= (async () => {
    apprentissage.etat = "chargement";
    document.documentElement.dataset.apprentissage = "chargement";
    try {
      scanic ||= import("/vendor/scanic/scanic.js");
      await scanic;
      const { initializeMl } = await import("/vendor/scanic/scanic-mlDetector.js");
      await initializeMl(ML);
      apprentissage.etat = "pret";
    } catch {
      apprentissage.etat = "echec";
    }
    document.documentElement.dataset.apprentissage = apprentissage.etat;
  })();
  return apprentissage.promesse;
}

/** Les coins selon le modèle, ou null s’il n’est pas prêt, doute, ou voit une forme impossible. */
async function detecterApprentissage(source) {
  if (apprentissage.etat !== "pret") return null;
  try {
    const { scanDocument } = await scanic;
    const r = await scanDocument(source, { detector: "ml", mode: "detect", ml: ML });
    const ok = r?.success && (r.score ?? r.confidence ?? 0) >= SCORE_ML && quadPlausible(r.corners) && allongement(r.corners) <= ALLONGEMENT_MAX;
    return ok ? r.corners : null;
  } catch {
    return null;
  }
}

const noterDetecteur = (nom) => { document.documentElement.dataset.detecteur = nom; };

/** Découpe le document (avec 4 % de marge), ramené à 1600 px ; "" si le cadre n’apporte rien. */
async function decouper(extractDocument, img, coins) {
  // Une marge autour du document : on est sûr d’avoir les bords au complet, même si la détection les rase.
  const resultat = await extractDocument(img, elargir(coins, 0.04, img.naturalWidth, img.naturalHeight), { output: "canvas" });
  const toile = resultat?.output;
  if (!toile?.width) return "";
  // Un recadrage minuscule ou presque égal à la photo n’apporte rien.
  const part = (toile.width * toile.height) / (img.naturalWidth * img.naturalHeight);
  if (part < 0.05 || part > 0.95) return "";
  const echelle = Math.min(1, 1600 / Math.max(toile.width, toile.height));
  if (echelle === 1) return toile.toDataURL("image/jpeg", 0.85);
  const reduite = document.createElement("canvas");
  reduite.width = Math.round(toile.width * echelle); reduite.height = Math.round(toile.height * echelle);
  const c = reduite.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.drawImage(toile, 0, 0, reduite.width, reduite.height);
  return reduite.toDataURL("image/jpeg", 0.85);
}

async function recadrer(image) {
  try {
    scanic ||= import("/vendor/scanic/scanic.js");
    const { extractDocument, scanDocument } = await scanic;
    const img = new Image();
    img.src = image;
    await img.decode();
    // Le modèle, s’il se charge à temps (8 s au plus pour une photo) ; puis le détecteur classique si
    // le modèle ne donne rien d’utile (cadre presque égal à la photo, ou minuscule).
    await Promise.race([chargerApprentissage(), new Promise((ok) => { setTimeout(ok, 8000); })]);
    const parModele = await detecterApprentissage(img);
    const decoupe = parModele ? await decouper(extractDocument, img, parModele) : "";
    if (decoupe) { noterDetecteur("apprentissage"); return decoupe; }
    // Classique : trois échelles ; on garde le document entier (la plus grande forme plausible),
    // pas le rectangle le plus « sûr », qui peut être une zone encadrée à l’intérieur de la carte.
    const essais = [];
    for (const maxProcessingDimension of [400, 800, 1200]) essais.push(await scanDocument(img, { mode: "detect", maxProcessingDimension }));
    const coins = choisirDocument(essais)?.corners || null;
    const classique = coins ? await decouper(extractDocument, img, coins) : "";
    if (classique) noterDetecteur("classique");
    return classique;
  } catch {
    return "";
  }
}

/*
 * Capture en direct : la caméra vise, Scanic cherche le document toutes les 150 ms (réglages
 * recommandés par sa documentation pour la vidéo : mode « detect », confiance 0,5, 640 px), le
 * cadre se dessine dessus et un conseil s’affiche (rapproche-toi, lumière, immobile…). Quand tout
 * est bon et que le document ne bouge plus pendant environ une seconde, la photo se prend seule.
 * « Prendre maintenant » reste là. L’image ne quitte le téléphone que chiffrée, comme avant.
 */
const direct = { flux: null, minuterie: 0, scanner: null, coins: null, stable: 0, dernier: "", pris: false, historique: [], debut: 0, manuel: false, lecture: {} };
// Après ce délai sans prise automatique, la page propose clairement de prendre la photo soi-même.
const DELAI_MANUEL_MS = 6000;
const cameraDisponible = () => Boolean(navigator.mediaDevices?.getUserMedia);

async function ouvrirCamera() {
  try {
    direct.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch {
    document.getElementById("erreur").textContent = t("Caméra refusée ou indisponible : utilise l’appareil photo du téléphone.", "Caméra refusée ou indisponible : utilisez l’appareil photo du téléphone.");
    return;
  }
  etat.camera = true;
  Object.assign(direct, { coins: null, stable: 0, dernier: "", pris: false, historique: [], debut: Date.now(), manuel: false, lecture: {} });
  rendre();
  const video = document.getElementById("video");
  video.srcObject = direct.flux;
  await video.play().catch(() => {});
  ajusterVisee(video);
  chargerApprentissage(); // en parallèle : le détecteur classique sert en attendant
  try {
    scanic ||= import("/vendor/scanic/scanic.js");
    const { Scanner } = await scanic;
    direct.scanner ||= new Scanner({ mode: "detect", minDetectionConfidence: 0.5, maxProcessingDimension: 640 });
    await direct.scanner.initialize();
  } catch {
    direct.scanner = null;
  }
  boucler();
}

/** La visée tient dans l’écran (conseil et bouton visibles), quelle que soit l’orientation de la vidéo. */
function ajusterVisee(video) {
  const vise = video.closest(".vise");
  if (!vise || !video.videoWidth) return;
  const hauteurMax = window.innerHeight * 0.55;
  vise.style.maxWidth = `${Math.round(hauteurMax * (video.videoWidth / video.videoHeight))}px`;
}

function fermerCamera() {
  clearTimeout(direct.minuterie);
  direct.flux?.getTracks().forEach((piste) => piste.stop());
  direct.flux = null;
  etat.camera = false;
}

/** La zone du document, réduite à 512 px, pour mesurer lumière et netteté comme sur une photo. */
function mesurerZone(video, coins) {
  const xs = [coins.topLeft.x, coins.topRight.x, coins.bottomRight.x, coins.bottomLeft.x];
  const ys = [coins.topLeft.y, coins.topRight.y, coins.bottomRight.y, coins.bottomLeft.y];
  const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys));
  const l = Math.min(video.videoWidth, Math.max(...xs)) - x, h = Math.min(video.videoHeight, Math.max(...ys)) - y;
  if (l < 8 || h < 8) return null;
  const echelle = Math.min(1, 512 / Math.max(l, h));
  const toile = document.createElement("canvas");
  toile.width = Math.round(l * echelle); toile.height = Math.round(h * echelle);
  const c = toile.getContext("2d", { willReadFrequently: true });
  c.drawImage(video, x, y, l, h, 0, 0, toile.width, toile.height);
  return mesurerQualite(c.getImageData(0, 0, toile.width, toile.height)).mesures;
}

function dessinerCadre(video, coins, pret) {
  const calque = document.getElementById("calque");
  if (!calque) return;
  calque.width = video.videoWidth; calque.height = video.videoHeight;
  const c = calque.getContext("2d");
  c.clearRect(0, 0, calque.width, calque.height);
  if (!coins) return;
  c.lineWidth = Math.max(4, calque.width / 200);
  c.strokeStyle = pret ? "#16a34a" : "#f59e0b";
  c.fillStyle = pret ? "rgb(22 163 74 / 0.15)" : "rgb(245 158 11 / 0.12)";
  c.beginPath();
  for (const k of ["topLeft", "topRight", "bottomRight", "bottomLeft"]) c.lineTo(coins[k].x, coins[k].y);
  c.closePath(); c.fill(); c.stroke();
}

async function boucler() {
  const video = document.getElementById("video");
  if (!etat.camera || !video || direct.pris) return;
  const debut = performance.now();
  if (!document.hidden && video.videoWidth && (direct.scanner || apprentissage.etat === "pret")) {
    try {
      // Le modèle d’abord ; le détecteur classique s’il n’est pas prêt ou ne voit rien de sûr.
      let brut = await detecterApprentissage(video);
      if (brut) noterDetecteur("apprentissage");
      else if (direct.scanner) {
        const r = await direct.scanner.scan(video, { mode: "detect", minDetectionConfidence: 0.5, maxProcessingDimension: 640 });
        // Seulement une forme de feuille ou de carte ; le cadre affiché est la moyenne des dernières.
        brut = r?.success && r.isValid && quadPlausible(r.corners) && allongement(r.corners) <= ALLONGEMENT_MAX ? r.corners : null;
        if (brut) noterDetecteur("classique");
      }
      direct.stable = brut && deplacement(direct.coins, brut, video.videoWidth, video.videoHeight) < DIRECT.bouge ? direct.stable + 1 : 0;
      direct.coins = brut;
      direct.historique = brut ? [...direct.historique.slice(-2), brut] : [];
      const coins = brut ? lisser(direct.historique) : null;
      const mesures = coins ? mesurerZone(video, coins) : null;
      const conseil = conseilDirect({ coins, largeur: video.videoWidth, hauteur: video.videoHeight, mesures, stable: direct.stable }, { vous });
      dessinerCadre(video, coins, conseil.pret);
      if (!direct.manuel && Date.now() - direct.debut > DELAI_MANUEL_MS) {
        direct.manuel = true;
        document.getElementById("prendre-maintenant")?.classList.add("invite");
        const etiquette = document.getElementById("etiquette-declencheur");
        if (etiquette) etiquette.hidden = false;
      }
      // Conseil lisible : il ne change que s’il dure, et reste affiché le temps d’être lu.
      direct.lecture = stabiliserConseil(direct.lecture, conseil.code, Date.now());
      const texte = conseilDirect.textes[direct.lecture.affiche]?.[vous ? 1 : 0] || conseil.texte;
      const zoneConseil = document.getElementById("conseil");
      if (zoneConseil && texte !== direct.dernier) { zoneConseil.textContent = texte; direct.dernier = texte; }
      if (conseil.pret) { capturer(); return; }
    } catch { /* image suivante */ }
  }
  direct.minuterie = setTimeout(boucler, Math.max(0, 150 - (performance.now() - debut)));
}

async function capturer() {
  const video = document.getElementById("video");
  if (!video?.videoWidth || direct.pris) return;
  direct.pris = true;
  const toile = document.createElement("canvas");
  toile.width = video.videoWidth; toile.height = video.videoHeight;
  toile.getContext("2d").drawImage(video, 0, 0);
  navigator.vibrate?.(60);
  const fichier = await new Promise((ok) => toile.toBlob(ok, "image/jpeg", 0.92));
  fermerCamera();
  if (fichier) poserPhoto(fichier);
  else rendre();
}

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

if (vous) document.querySelector("header p").textContent = "Unira — la photo part chiffrée vers votre ordinateur.";

/*
 * La page se ferme seule (essai réel, 13 déc.) : une minute après l’envoi, ou dix minutes après
 * l’ouverture sans envoi (le code ne vaut plus rien côté serveur). Un navigateur ne laisse fermer
 * qu’un onglet ouvert par script : on essaie, sinon la page se vide (photos oubliées, caméra
 * éteinte, lien effacé de l’adresse) et le dit.
 */
const FERMETURE_APRES_ENVOI_MS = 60 * 1000;
const FERMETURE_SANS_ENVOI_MS = 10 * 60 * 1000;
let minuterieFermeture = 0;
function programmerFermeture(delai) {
  clearTimeout(minuterieFermeture);
  minuterieFermeture = setTimeout(fermerPage, delai);
}
function fermerPage() {
  if (etat.face === "envoi") { programmerFermeture(5000); return; }
  if (etat.camera) fermerCamera();
  const envoye = etat.face === "envoye";
  Object.assign(etat, { face: envoye ? "ferme" : "expire", recto: "", verso: "", avis: {}, entiere: {}, recadree: {}, enCours: {} });
  history.replaceState(null, "", location.pathname);
  try { window.close(); } catch { /* onglet non ouvert par script : on vide la page */ }
  rendre();
}

function rendre() {
  if (etat.face === "ferme" || etat.face === "expire") {
    zone.innerHTML = etat.face === "ferme"
      ? `<h2>Page fermée</h2><p class="meta">${t("Par sécurité, cette page s’est vidée après l’envoi. Tu peux fermer l’onglet.", "Par sécurité, cette page s’est vidée après l’envoi. Vous pouvez fermer l’onglet.")}</p>`
      : `<h2>Code expiré</h2><p class="meta">${t("Par sécurité, cette page s’est vidée. Pour numériser, affiche un nouveau code sur l’ordinateur et scanne-le.", "Par sécurité, cette page s’est vidée. Pour numériser, affichez un nouveau code sur l’ordinateur et scannez-le.")}</p>`;
    return;
  }
  if (!lien) {
    zone.innerHTML = `<h2>Lien non valide</h2><p class="meta">${t("Affiche un nouveau code sur l’ordinateur et scanne-le de nouveau.", "Affichez un nouveau code sur l’ordinateur et scannez-le de nouveau.")}</p>`;
    return;
  }
  if (etat.face === "envoye") {
    zone.innerHTML = `<h2>C’est envoyé</h2><p class="meta">${t("Continue sur l’ordinateur : vérifie, puis dépose le document.", "Continuez sur l’ordinateur : vérifiez, puis déposez le document.")}</p><p class="meta">${t("Tu peux fermer cette page. Elle se vide seule dans une minute.", "Vous pouvez fermer cette page. Elle se vide seule dans une minute.")}</p>`;
    return;
  }
  if (etat.face === "envoi") {
    zone.innerHTML = `<h2>Envoi chiffré…</h2>`;
    return;
  }
  const recto = etat.face === "recto";
  if (etat.camera) {
    zone.innerHTML = `${nomDocument}<h2>${recto ? faces.recto : faces.verso}</h2>
      <div class="vise"><video id="video" playsinline muted></video><canvas id="calque" aria-hidden="true"></canvas>
        <p class="conseil" id="conseil" role="status">${t("Place le document dans le cadre.", "Placez le document dans le cadre.")}</p>
      </div>
      <div class="commandes-camera">
        <button type="button" class="btn" id="annuler-camera">Annuler</button>
        <button type="button" class="declencheur" id="prendre-maintenant" aria-label="Prendre la photo"></button>
        <span class="etiquette-declencheur" id="etiquette-declencheur" hidden>${t("Touche pour prendre la photo", "Touchez pour prendre la photo")}</span>
      </div>
      <p class="meta">${t("La photo se prend toute seule quand c’est bon. Le bouton rond la prend tout de suite.", "La photo se prend toute seule quand c’est bon. Le bouton rond la prend tout de suite.")}</p>
      <p class="meta" id="erreur" role="alert"></p>`;
    return;
  }
  const image = etat[etat.face];
  const avis = etat.avis[etat.face];
  const titre = recto ? faces.recto : seule ? faces.verso : `${faces.verso} (facultatif)`;
  const lignesAvis = avis ? `<ul class="avis ${avis.ok ? "ok" : "reprendre"}">${avis.lignes.map((l) => `<li>${echapper(l)}</li>`).join("")}</ul>` : (image ? `<p class="meta">Vérification de la photo…</p>` : "");
  // Caméra en direct d’abord (capture automatique guidée) ; l’appareil photo du téléphone en secours.
  // Avant la photo : la caméra guidée, et l’appareil photo du téléphone en lien discret. Après : un seul
  // « Reprendre » (essai réel : cinq boutons empilés, c’était trop).
  const fichierPhoto = (texte, classe) => `<label class="${classe}">${texte}<input type="file" accept="image/*" capture="environment" id="photo"></label>`;
  const prendre = cameraDisponible()
    ? image
      ? `<button type="button" class="btn" id="ouvrir-camera">Reprendre</button>${fichierPhoto(t("ou reprendre avec l’appareil photo du téléphone", "ou reprendre avec l’appareil photo du téléphone"), "lien-fichier")}`
      : `<button type="button" class="btn primaire" id="ouvrir-camera">Ouvrir la caméra</button>${fichierPhoto(t("ou utiliser l’appareil photo du téléphone", "ou utiliser l’appareil photo du téléphone"), "lien-fichier")}`
    : fichierPhoto(image ? "Reprendre" : "Prendre la photo", `btn${image ? "" : " primaire"}`);
  const recadree = etat.recadree[etat.face];
  const bascule = recadree
    ? ` <button type="button" class="lien" id="bascule">${image === recadree ? "Voir la photo entière" : "Recadrer le document"}</button>`
    : "";
  const noteRecadrage = etat.enCours[etat.face]
    ? `<p class="meta">Recherche des bords du document…</p>`
    : recadree ? `<p class="meta">${image === recadree ? "Recadré automatiquement sur le document." : "Photo entière."}${bascule}</p>` : "";
  const suite = seule
    ? `<button type="button" class="btn primaire" id="envoyer"${image ? "" : " disabled"}>Envoyer</button>`
    : recto
    ? `<button type="button" class="btn primaire" id="continuer"${image ? "" : " disabled"}>Continuer</button>`
    : `<button type="button" class="btn" id="sans-verso">${faces.sansVerso}</button><button type="button" class="btn primaire" id="envoyer"${image ? "" : " disabled"}>Envoyer</button>`;
  const retour = recto || seule ? "" : `<button type="button" class="btn" id="retour">Retour</button>`;
  const noteLecture = !recto || precisionLecture === "aucune" || !image
    ? ""
    : lecture.etat === "lecture"
      ? `<p class="meta" id="lecture-date">Lecture de la date d’expiration…</p>`
      : lecture.etat === "lue"
        ? `<p class="meta" id="lecture-date">${t("Expiration lue", "Expiration lue")} : <strong>${echapper(libelleExpiration(lecture.expiration))}</strong>. ${t("Tu pourras la corriger sur l’ordinateur.", "Vous pourrez la corriger sur l’ordinateur.")}</p>`
        : lecture.etat === "rien"
          ? `<p class="meta" id="lecture-date">${t("Date d’expiration non lue : tu pourras l’écrire sur l’ordinateur.", "Date d’expiration non lue : vous pourrez l’écrire sur l’ordinateur.")}</p>`
          : "";
  zone.innerHTML = `${nomDocument}<h2>${titre}</h2>
    <div class="cadre">${image ? `<img src="${image}" alt="Aperçu : ${titre}">` : `<span>${t("Pose le document à plat, bien éclairé, avec un peu d’espace autour.", "Posez le document à plat, bien éclairé, avec un peu d’espace autour.")}</span>`}</div>
    ${noteRecadrage}
    ${lignesAvis}
    ${noteLecture}
    <div class="actions">${prendre}</div>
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
  // Le recto final (recadré ou entier) : on y cherche la date d’expiration.
  if (face === "recto" && etat.recto === image && !etat.enCours.recto) lireDate(image);
}

async function poserPhoto(fichier) {
  const face = etat.face;
  // Tout de suite : l’ancienne photo et sa note disparaissent (sinon « Recadré automatiquement »
  // resterait affiché sur la photo précédente pendant la préparation de la nouvelle).
  const jeton = Symbol("photo");
  etat.enCours[face] = jeton;
  etat.recadree[face] = "";
  etat[face] = "";
  delete etat.avis[face];
  rendre();
  // Le recadrage part de la photo en pleine résolution (3200 px) : une carte un peu loin restait sous
  // les 800 px une fois découpée dans la photo réduite (essai réel : « Image trop petite »).
  const [entiere, source] = await Promise.all([reduireImage(fichier), reduireImage(fichier, 3200, 0.9)]);
  if (etat.enCours[face] !== jeton) return; // une autre photo a été choisie entre-temps
  if (!entiere) { etat.enCours[face] = false; rendre(); return; }
  etat.entiere[face] = entiere;
  etat.recadree[face] = "";
  etat[face] = entiere;
  etat.enCours[face] = jeton;
  delete etat.avis[face];
  rendre();
  const recadree = await recadrer(source || entiere);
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
    // La lecture en cours a quelques secondes pour finir ; sans date, la photo part quand même.
    if (lecture.promesse && lecture.etat === "lecture") await Promise.race([lecture.promesse, new Promise((ok) => { setTimeout(ok, 8000); })]);
    const date = seule === "verso" ? "" : lecture.image === etat.recto ? lecture.expiration : "";
    const donnees = await chiffrer(lien.cle, { recto: etat.recto, verso: etat.verso || "", ...(seule ? { seule } : {}), ...(date ? { lecture: { expiration: date } } : {}) });
    const reponse = await fetch("/numeriser/depot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jeton: lien.jeton, donnees }),
    });
    const corps = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw new Error(corps.erreur || "L’envoi n’a pas fonctionné.");
    etat.recto = ""; etat.verso = "";
    lecture.image = ""; lecture.expiration = ""; lecture.etat = "";
    // Le lien a servi : on l’efface de l’historique (le jeton et la clé ne restent pas sur le téléphone).
    history.replaceState(null, "", location.pathname);
    etat.face = "envoye";
    rendre();
    programmerFermeture(FERMETURE_APRES_ENVOI_MS);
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
  if (id === "ouvrir-camera") { ouvrirCamera(); return; }
  if (id === "annuler-camera") { fermerCamera(); rendre(); return; }
  if (id === "prendre-maintenant") { capturer(); return; }
  if (id === "bascule") {
    const face = etat.face;
    etat[face] = etat[face] === etat.recadree[face] ? etat.entiere[face] : etat.recadree[face];
    evaluer(face);
  } else if (id === "continuer" && etat.recto) { etat.face = "verso"; rendre(); }
  else if (id === "retour") { etat.face = "recto"; rendre(); }
  else if (id === "sans-verso") { etat.verso = ""; envoyer(); }
  else if (id === "envoyer" && etat[etat.face]) envoyer();
});

// Quitter la page éteint la caméra.
window.addEventListener("pagehide", fermerCamera);

rendre();
if (lien) programmerFermeture(FERMETURE_SANS_ENVOI_MS);
