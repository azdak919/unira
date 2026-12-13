/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisQualite, mesurerQualite, problemesQualite, SEUILS_QUALITE } from "../js/qualite-photo.js";

function image(largeur, hauteur, couleur) {
  const data = new Uint8ClampedArray(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      const v = couleur(x, y);
      const i = (y * largeur + x) * 4;
      data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
    }
  }
  return { data, width: largeur, height: hauteur };
}

const texteNet = (x, y) => ((Math.floor(x / 3) + Math.floor(y / 5)) % 2 ? 40 : 200);
const grande = { width: 1600, height: 1000 };

test("une photo nette, bien éclairée et assez grande passe", () => {
  const { problemes } = mesurerQualite(image(64, 40, texteNet), grande);
  assert.deepEqual(problemes, []);
  assert.deepEqual(avisQualite(problemes), { ok: true, lignes: ["Photo nette et lisible."] });
});

test("une photo floue (aplat) est signalée", () => {
  const { problemes } = mesurerQualite(image(64, 40, () => 150), grande);
  assert.ok(problemes.includes("flou"));
});

test("trop sombre, reflet, trop petite : un conseil par problème", () => {
  assert.ok(mesurerQualite(image(64, 40, (x, y) => texteNet(x, y) / 6), grande).problemes.includes("sombre"));
  assert.ok(mesurerQualite(image(64, 40, (x, y) => (x < 32 ? 255 : texteNet(x, y))), grande).problemes.includes("reflet"));
  assert.ok(mesurerQualite(image(64, 40, texteNet), { width: 640, height: 400 }).problemes.includes("resolution"));
  const avis = avisQualite(["flou", "reflet"]);
  assert.equal(avis.ok, false);
  assert.equal(avis.lignes.length, 2);
});

test("seuils : flou à 200 (variance du laplacien, fourchette courante 100–200, calibrée sur les spécimens)", () => {
  assert.equal(SEUILS_QUALITE.nettete, 200);
  assert.deepEqual(problemesQualite({ cote: 2000, nettete: 199, luminosite: 128, mediane: 128, reflet: 0 }), ["flou"]);
  assert.deepEqual(problemesQualite({ cote: 2000, nettete: 201, luminosite: 128, mediane: 128, reflet: 0 }), []);
});

test("une lettre sur papier blanc n’est pas un reflet ; une tache brûlée sur une carte, oui", () => {
  const lettre = (x, y) => (y % 8 === 0 && x % 4 !== 0 ? 30 : 255);
  assert.ok(!mesurerQualite(image(64, 40, lettre), grande).problemes.includes("reflet"));
  const carte = (x, y) => (x < 20 && y < 20 ? 255 : texteNet(x, y));
  assert.ok(mesurerQualite(image(64, 40, carte), grande).problemes.includes("reflet"));
});

test("un léger flou passe, un flou qui rend le texte illisible est signalé", () => {
  const net = image(96, 60, texteNet);
  const flouter = (src, r) => {
    const { width: l, height: h, data } = src;
    return image(l, h, (x, y) => {
      let t = 0; let n = 0;
      for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
        const xx = Math.min(l - 1, Math.max(0, x + dx)); const yy = Math.min(h - 1, Math.max(0, y + dy));
        t += data[(yy * l + xx) * 4]; n += 1;
      }
      return t / n;
    });
  };
  assert.ok(!mesurerQualite(net, grande).problemes.includes("flou"));
  assert.ok(mesurerQualite(flouter(net, 3), grande).problemes.includes("flou"));
});

test("une feuille blanche bien exposée n’est pas jugée trop claire", () => {
  const papier = (x, y) => ((Math.floor(x / 3) + Math.floor(y / 5)) % 2 ? 120 : 240);
  assert.deepEqual(mesurerQualite(image(64, 40, papier), grande).problemes, []);
});

test("les conseils se vouvoient côté intervenant", () => {
  const tu = avisQualite(["flou"]).lignes[0];
  const vous = avisQualite(["flou"], { vous: true }).lignes[0];
  assert.match(tu, /tiens le téléphone/);
  assert.match(vous, /tenez le téléphone/);
});

test("recadrage : une marge autour du document, sans sortir de la photo", async () => {
  const { elargir } = await import("../js/qualite-photo.js");
  const coins = { topLeft: { x: 100, y: 100 }, topRight: { x: 900, y: 100 }, bottomRight: { x: 900, y: 600 }, bottomLeft: { x: 100, y: 600 } };
  const large = elargir(coins, 0.04, 1200, 1600);
  // 4 % de chaque côté : 800 px de large → 32 px de marge, 500 px de haut → 20 px.
  assert.deepEqual(large.topLeft, { x: 68, y: 80 });
  assert.deepEqual(large.bottomRight, { x: 932, y: 620 });
  const auBord = elargir({ topLeft: { x: 2, y: 2 }, topRight: { x: 1198, y: 2 }, bottomRight: { x: 1198, y: 1598 }, bottomLeft: { x: 2, y: 1598 } }, 0.04, 1200, 1600);
  assert.deepEqual(auBord.topLeft, { x: 0, y: 0 });
  assert.deepEqual(auBord.bottomRight, { x: 1199, y: 1599 });
});

test("capture en direct : un conseil à la fois, prêt seulement quand tout est bon et stable", async () => {
  const { conseilDirect, deplacement, DIRECT } = await import("../js/qualite-photo.js");
  const L = 1280, H = 720;
  const carte = (x0, y0, x1, y1) => ({ topLeft: { x: x0, y: y0 }, topRight: { x: x1, y: y0 }, bottomRight: { x: x1, y: y1 }, bottomLeft: { x: x0, y: y1 } });
  const bonnes = { luminosite: 150, nettete: 900, reflet: 0, mediane: 160 };
  assert.equal(conseilDirect({ coins: null, largeur: L, hauteur: H }).code, "chercher");
  assert.equal(conseilDirect({ coins: carte(600, 300, 700, 380), largeur: L, hauteur: H }).code, "rapprocher");
  assert.equal(conseilDirect({ coins: carte(5, 100, 1000, 650), largeur: L, hauteur: H }).code, "reculer");
  const bien = carte(200, 120, 1080, 620);
  assert.equal(conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: { ...bonnes, luminosite: 30 } }).code, "sombre");
  assert.equal(conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: { ...bonnes, reflet: 0.2 } }).code, "reflet");
  assert.equal(conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: { ...bonnes, nettete: 50 } }).code, "flou");
  assert.equal(conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: bonnes, stable: 2 }).code, "tenir");
  const pret = conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: bonnes, stable: DIRECT.stableMin }, { vous: true });
  assert.equal(pret.pret, true);
  assert.equal(conseilDirect({ coins: bien, largeur: L, hauteur: H, mesures: bonnes }, { vous: true }).texte, "Ne bougez plus…");
  assert.ok(deplacement(bien, carte(203, 121, 1082, 622), L, H) < DIRECT.bouge);
  assert.ok(deplacement(bien, carte(260, 160, 1120, 660), L, H) > DIRECT.bouge);
});

test("capture en direct : formes impossibles écartées, cadre lissé", async () => {
  const { quadPlausible, lisser } = await import("../js/qualite-photo.js");
  const quad = (a, b, c, d) => ({ topLeft: { x: a[0], y: a[1] }, topRight: { x: b[0], y: b[1] }, bottomRight: { x: c[0], y: c[1] }, bottomLeft: { x: d[0], y: d[1] } });
  assert.equal(quadPlausible(quad([100, 100], [900, 110], [890, 600], [110, 590])), true, "carte un peu de biais");
  assert.equal(quadPlausible(quad([150, 120], [880, 90], [920, 620], [100, 600])), true, "perspective modérée");
  // Vu sur le téléphone : une pointe vers le haut à gauche, un « triangle » de travers.
  assert.equal(quadPlausible(quad([20, 80], [1000, 330], [930, 1300], [800, 1280])), false);
  // Trapèze très écrasé (lignes du clavier).
  assert.equal(quadPlausible(quad([300, 100], [700, 100], [1000, 900], [0, 900])), false);
  // Croisé (non convexe).
  assert.equal(quadPlausible(quad([100, 100], [900, 600], [900, 100], [100, 600])), false);
  assert.equal(quadPlausible(null), false);
  const m = lisser([quad([100, 100], [900, 100], [900, 600], [100, 600]), quad([110, 104], [910, 104], [910, 604], [110, 604])]);
  assert.deepEqual(m.topLeft, { x: 105, y: 102 });
});

test("capture en direct : le conseil affiché ne change pas à chaque image", async () => {
  const { stabiliserConseil } = await import("../js/qualite-photo.js");
  let e = stabiliserConseil({}, "reculer", 0);
  assert.equal(e.affiche, "reculer");
  // Alternance rapide (150 ms) : reste sur le premier.
  for (const [t, c] of [[150, "tenir"], [300, "reculer"], [450, "tenir"], [600, "reculer"], [750, "tenir"]]) e = stabiliserConseil(e, c, t);
  assert.equal(e.affiche, "reculer");
  // Le nouveau conseil tient 0,7 s mais l’affiché n’a pas eu 1,5 s : on attend encore.
  for (let t = 900; t <= 1450; t += 150) e = stabiliserConseil(e, "tenir", t);
  assert.equal(e.affiche, "reculer");
  e = stabiliserConseil(e, "tenir", 1600);
  assert.equal(e.affiche, "tenir");
  assert.equal(e.depuis, 1600);
});

test("recadrage : la carte entière plutôt qu’un rectangle à l’intérieur (zone de signature)", async () => {
  const { choisirDocument, allongement } = await import("../js/qualite-photo.js");
  const quad = (x0, y0, x1, y1) => ({ topLeft: { x: x0, y: y0 }, topRight: { x: x1, y: y0 }, bottomRight: { x: x1, y: y1 }, bottomLeft: { x: x0, y: y1 } });
  const carte = { success: true, confidence: 0.6, corners: quad(100, 100, 960, 640) };
  const signature = { success: true, confidence: 0.9, corners: quad(150, 300, 900, 520) };
  const bande = { success: true, confidence: 0.95, corners: quad(150, 400, 900, 470) };
  assert.ok(allongement(bande.corners) > 2.2);
  assert.equal(choisirDocument([signature, carte]), carte, "la plus grande forme plausible gagne");
  assert.equal(choisirDocument([bande]), null, "bande très allongée : écartée");
  assert.equal(choisirDocument([{ success: true, confidence: 0.2, corners: carte.corners }]), null, "confiance trop basse");
  assert.equal(choisirDocument([]), null);
});
