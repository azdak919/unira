/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Tracé de signature au doigt ou à la souris, en coordonnées relatives. */

export function brancherCanevas(canvas, onChange) {
  const traits = [];
  let courant = null;
  const contexte = canvas.getContext("2d");

  function pointDe(event) {
    const cadre = canvas.getBoundingClientRect();
    const largeur = cadre.width || 1;
    const hauteur = cadre.height || 1;
    return {
      x: Math.min(1, Math.max(0, (event.clientX - cadre.left) / largeur)),
      y: Math.min(1, Math.max(0, (event.clientY - cadre.top) / hauteur)),
    };
  }

  function dessiner() {
    const cadre = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const largeur = Math.max(1, Math.floor(cadre.width * ratio));
    const hauteur = Math.max(1, Math.floor(cadre.height * ratio));
    if (canvas.width !== largeur || canvas.height !== hauteur) {
      canvas.width = largeur;
      canvas.height = hauteur;
    }
    contexte.setTransform(largeur, 0, 0, hauteur, 0, 0);
    contexte.clearRect(0, 0, 1, 1);
    contexte.strokeStyle = "#1c1917";
    contexte.lineWidth = 0.012;
    contexte.lineCap = "round";
    contexte.lineJoin = "round";
    for (const trait of traits) {
      if (trait.length < 2) continue;
      contexte.beginPath();
      contexte.moveTo(trait[0].x, trait[0].y);
      for (const point of trait.slice(1)) contexte.lineTo(point.x, point.y);
      contexte.stroke();
    }
  }

  function publier() {
    onChange?.(traits.map((trait) => trait.map((point) => ({ x: point.x, y: point.y }))));
  }

  function commencer(event) {
    if (event.button != null && event.button !== 0) return;
    canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    courant = [pointDe(event)];
    traits.push(courant);
    dessiner();
  }

  function suivre(event) {
    if (!courant) return;
    courant.push(pointDe(event));
    dessiner();
  }

  function terminer() {
    if (!courant) return;
    courant = null;
    dessiner();
    publier();
  }

  canvas.addEventListener("pointerdown", commencer);
  canvas.addEventListener("pointermove", suivre);
  canvas.addEventListener("pointerup", terminer);
  canvas.addEventListener("pointercancel", terminer);

  const observateur = typeof ResizeObserver === "function"
    ? new ResizeObserver(() => dessiner())
    : null;
  observateur?.observe(canvas);
  dessiner();

  return {
    traits() {
      return traits.map((trait) => trait.map((point) => ({ x: point.x, y: point.y })));
    },
    effacer() {
      traits.length = 0;
      courant = null;
      dessiner();
      publier();
    },
    ajuster: dessiner,
    detruire() {
      observateur?.disconnect();
      canvas.removeEventListener("pointerdown", commencer);
      canvas.removeEventListener("pointermove", suivre);
      canvas.removeEventListener("pointerup", terminer);
      canvas.removeEventListener("pointercancel", terminer);
    },
  };
}

export function remplacerApercuFichier(zone, fichier) {
  if (!zone) return "";
  zone.replaceChildren();
  if (!fichier) {
    zone.hidden = true;
    return "";
  }
  const image = String(fichier.type || "").startsWith("image/");
  const pdf = fichier.type === "application/pdf" || String(fichier.name || "").toLowerCase().endsWith(".pdf");
  zone.hidden = false;
  if (!image && !pdf) {
    const avis = document.createElement("p");
    avis.textContent = "Choisissez un fichier PDF ou une image.";
    zone.appendChild(avis);
    return "";
  }
  if (image) {
    const balise = document.createElement("img");
    balise.alt = "Aperçu du document";
    balise.src = URL.createObjectURL(fichier);
    zone.appendChild(balise);
    return balise.src;
  }
  const avis = document.createElement("p");
  avis.textContent = `Fichier PDF prêt : ${fichier.name}`;
  zone.appendChild(avis);
  return "";
}
