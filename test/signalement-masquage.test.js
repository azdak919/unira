import assert from "node:assert/strict";
import test from "node:test";

import { masquerCopie, masquerNomsConnus, masquerTexte } from "../js/masquage.js";

// Mini-DOM : assez pour exercer le masquage sans navigateur.
const SIMPLE = /^([a-z0-9]*)((?:\.[\w-]+|\[[\w-]+(?:=(?:'[^']*'|"[^"]*"|[^\]]*))?\])*)$/i;

function correspond(noeud, selecteur) {
  return selecteur.split(",").map((s) => s.trim()).some((simple) => {
    const m = SIMPLE.exec(simple);
    if (!m) return false;
    const [, balise, reste] = m;
    if (balise && noeud.tagName.toLowerCase() !== balise.toLowerCase()) return false;
    for (const part of reste.match(/\.[\w-]+|\[[^\]]+\]/g) || []) {
      if (part.startsWith(".")) {
        if (!(noeud.getAttribute("class") || "").split(/\s+/).includes(part.slice(1))) return false;
      } else {
        const [nom, valeurBrute] = part.slice(1, -1).split("=");
        if (!noeud.hasAttribute(nom)) return false;
        if (valeurBrute !== undefined && noeud.getAttribute(nom) !== valeurBrute.replace(/^['"]|['"]$/g, "")) return false;
      }
    }
    return true;
  });
}

function texte(data) {
  return { nodeType: 3, data, childNodes: [], cloneNode() { return texte(this.data); } };
}

function el(tagName, attrs = {}, enfants = []) {
  const attributs = new Map(Object.entries(attrs));
  const noeud = {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    childNodes: enfants.map((e) => (typeof e === "string" ? texte(e) : e)),
    style: { propres: new Map(), setProperty(k, v) { this.propres.set(k, v); } },
    value: attrs.value ?? "",
    hasAttribute: (n) => attributs.has(n),
    getAttribute: (n) => (attributs.has(n) ? attributs.get(n) : null),
    setAttribute: (n, v) => { attributs.set(n, String(v)); },
    removeAttribute: (n) => { attributs.delete(n); },
    removeChild(enfant) { this.childNodes = this.childNodes.filter((c) => c !== enfant); },
    matches(selecteur) { return correspond(this, selecteur); },
    querySelectorAll(selecteur) {
      const trouves = [];
      const visiter = (n) => {
        for (const e of n.childNodes) {
          if (e.nodeType === 1) {
            if (correspond(e, selecteur)) trouves.push(e);
            visiter(e);
          }
        }
      };
      visiter(this);
      return trouves;
    },
    cloneNode() {
      const copie = el(tagName, Object.fromEntries(attributs), this.childNodes.map((c) => c.cloneNode()));
      copie.value = this.value;
      return copie;
    },
  };
  Object.defineProperty(noeud, "textContent", {
    get() { return noeud.childNodes.map((c) => (c.nodeType === 3 ? c.data : c.textContent)).join(""); },
    set(v) { noeud.childNodes = v ? [texte(v)] : []; },
  });
  return noeud;
}

function page() {
  return el("div", {}, [
    el("h1", {}, ["Bonjour Mathieu"]),
    el("p", {}, ["Rendez-vous le 2026-12-05 à 10 h 30."]),
    el("p", {}, ["Écrivez à marie.tremblay@exemple.ca ou au 418 555-1234."]),
    el("section", { class: "courriel-lecture" }, [el("p", {}, ["Voici mon adresse : 1234, rue Saint-Jean."])]),
    el("div", { "data-prive": "" }, ["Le dossier 8821 est en cours", el("img", { src: "/photo.png", alt: "Photo de Louise" })]),
    el("label", {}, ["Nom ", el("input", { type: "text", value: "Louise Martin", placeholder: "Votre nom" })]),
    el("label", {}, [el("input", { type: "checkbox", checked: "" }), " J’accepte"]),
    el("textarea", {}, ["Mon message très privé"]),
    el("div", { class: "vignette" }, [el("img", { src: "/doc.png" })]),
    el("style", {}, [".courriel-lecture { color: red }"]),
  ]);
}

test("le texte masqué garde sa forme : lettres et chiffres deviennent des x", () => {
  assert.equal(masquerTexte("Louise Martin, 418-555 1234 — éè"), "xxxxxx xxxxxx, xxx-xxx xxxx — xx");
  assert.equal(masquerTexte(""), "");
});

test("les noms connus sont masqués mots entiers, sans égard aux accents ni aux majuscules", () => {
  const noms = ["Mathieu", "Samira Nguyen", "Bérubé", "Roy"];
  assert.equal(masquerNomsConnus("Bonjour MATHIEU, voir Samira Nguyen.", noms), "Bonjour xxxxxxx, voir xxxxxx xxxxxx.");
  assert.equal(masquerNomsConnus("Mathieu Berube", noms), "xxxxxxx xxxxxx");
  assert.equal(masquerNomsConnus("Le royaume des Roys", noms), "Le royaume des Roys");
  assert.equal(masquerNomsConnus("Rien ici", noms), "Rien ici");
  assert.equal(masquerNomsConnus("Roy", ["Ro"]), "Roy");
});

test("la copie est masquée, pas l’original", () => {
  const original = page();
  const avant = original.textContent;
  const copie = original.cloneNode(true);
  const zones = masquerCopie(copie, { noms: ["Mathieu"] });
  assert.ok(zones >= 5);
  assert.equal(original.textContent, avant);
  const apres = copie.textContent;
  assert.equal(apres.includes("Mathieu"), false);
  assert.equal(apres.includes("marie.tremblay"), false);
  assert.equal(apres.includes("555-1234"), false);
  assert.equal(apres.includes("Saint-Jean"), false);
  assert.equal(apres.includes("8821"), false);
  assert.equal(apres.includes("très privé"), false);
});

test("les dates, les heures et les libellés ordinaires restent lisibles", () => {
  const copie = page().cloneNode(true);
  masquerCopie(copie, { noms: ["Mathieu"] });
  assert.match(copie.textContent, /Rendez-vous le 2026-12-05 à 10 h 30\./);
  assert.match(copie.textContent, /J’accepte/);
  assert.match(copie.textContent, /Bonjour xxxxxxx/);
});

test("les zones data-prive et les listes de messages sont floutées", () => {
  const copie = page().cloneNode(true);
  masquerCopie(copie);
  const [prive] = copie.querySelectorAll("[data-prive]");
  assert.equal(prive.style.propres.get("filter"), "blur(4px)");
  const [lecture] = copie.querySelectorAll(".courriel-lecture");
  assert.equal(lecture.style.propres.get("filter"), "blur(4px)");
  assert.equal(lecture.textContent, "xxxxx xxx xxxxxxx : xxxx, xxx xxxxx-xxxx.");
});

test("tout champ de saisie est vidé, les cases à cocher gardent leur état", () => {
  const copie = page().cloneNode(true);
  masquerCopie(copie);
  const [texteSaisi, caseCochee] = copie.querySelectorAll("input");
  assert.equal(texteSaisi.getAttribute("value"), "");
  assert.equal(texteSaisi.value, "");
  assert.equal(texteSaisi.getAttribute("placeholder"), null);
  assert.equal(caseCochee.hasAttribute("checked"), true);
  const [zone] = copie.querySelectorAll("textarea");
  assert.equal(zone.textContent, "");
});

test("les images sont remplacées, avec leur texte alternatif", () => {
  const copie = page().cloneNode(true);
  masquerCopie(copie);
  for (const image of copie.querySelectorAll("img")) {
    assert.match(image.getAttribute("src"), /^data:image\/gif;base64,/);
    assert.equal(image.getAttribute("alt"), null);
  }
});

test("les feuilles de style ne sont pas touchées", () => {
  const copie = page().cloneNode(true);
  masquerCopie(copie);
  const [style] = copie.querySelectorAll("style");
  assert.equal(style.textContent, ".courriel-lecture { color: red }");
});
