import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import scenario from "../data/scenario.json" with { type: "json" };
import { appliquerFiltreCalendrier, elementsApercu, etatCalendrierInitial, htmlCalendrierApercu } from "../js/calendrier-apercu.js";
import { htmlRangee } from "../js/agenda-vues.js";
import { libelleModeRencontre, modeRencontre, ouEvenement } from "../js/lieu-texte.js";
import { evenementsAgenda, personnesInitiales, trouverPersonne } from "../js/store.js";

const icone = () => "";
const mathieu = () => trouverPersonne(personnesInitiales(scenario), "mathieu");
const texte = (html) => html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;|\u00a0/g, " ").split("\n").map((t) => t.trim()).filter(Boolean);

function accueil(etat = etatCalendrierInitial()) {
  return htmlCalendrierApercu({ rendezvous: elementsApercu(evenementsAgenda(mathieu())), aujourdhui: scenario.aujourdhui, etat });
}

// Chaque <li> de la carte Calendrier : le bouton et, s’il est ouvert, son détail.
function elementsAccueil(html) {
  return [...html.matchAll(/<li>\s*<button type="button" class="calendrier-rdv[\s\S]*?<\/li>/g)].map((m) => m[0]);
}

test("accueil : chaque rendez-vous avec lieu montre son adresse complète, sans troncature", () => {
  const html = accueil();
  const elements = elementsAccueil(html);
  assert.ok(elements.length >= 3);
  for (const rdv of mathieu().rendezvous.filter((r) => r.date >= scenario.aujourdhui)) {
    const attendu = ouEvenement(rdv);
    if (!attendu) continue;
    const bloc = elements.find((e) => e.includes(`id="cal-rdv-${rdv.id}"`));
    if (!bloc) continue;
    assert.ok(texte(bloc).some((t) => t === attendu), `${rdv.id} : « ${attendu} » absent de l’accueil`);
  }
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const regle = css.slice(css.indexOf(".calendrier-lieu {"), css.indexOf("}", css.indexOf(".calendrier-lieu {")));
  assert.doesNotMatch(regle, /ellipsis|nowrap/);
});

test("agenda : la liste montre l’adresse complète de chaque rendez-vous avec lieu", () => {
  const evenements = evenementsAgenda(mathieu());
  const html = evenements.map((e) => htmlRangee(e, { icone })).join("");
  for (const evenement of evenements.filter((e) => e.date >= scenario.aujourdhui)) {
    const attendu = ouEvenement(evenement);
    if (!attendu) continue;
    assert.ok(html.includes(attendu), `${evenement.id} : « ${attendu} »`);
  }
});

test("vue ouverte de l’accueil : le nom du lieu n’apparaît qu’une fois dans la carte", () => {
  for (const rdv of mathieu().rendezvous.filter((r) => r.date >= scenario.aujourdhui)) {
    const bloc = elementsAccueil(accueil()).find((e) => e.includes(`id="cal-rdv-${rdv.id}"`));
    if (!bloc) continue;
    const nom = String(rdv.lieu || "").split(",")[0].trim();
    // Le titre du rendez-vous peut nommer le lieu (« … à la Maison des Berges ») : on compte hors titre.
    const sansTitre = bloc.replace(/<span class="calendrier-objet">[\s\S]*?<\/span>/, "");
    if (!nom || /^(en ligne|au téléphone)/i.test(nom)) continue;
    const occurrences = texte(sansTitre).join(" | ").toLocaleLowerCase("fr-CA").split(nom.toLocaleLowerCase("fr-CA")).length - 1;
    assert.equal(occurrences, 1, `${rdv.id} : « ${nom} » apparaît ${occurrences} fois`);
  }
});

test("mode de rencontre : trois étiquettes, déduites du lieu et du lien vidéo", () => {
  assert.equal(libelleModeRencontre({ lieu: "CLSC, 55, chemin Sainte-Foy" }), "En personne");
  assert.equal(libelleModeRencontre({ lieu: "Maison des Berges", visio: "https://visio.unira.ca/x" }), "En personne, virtuel possible");
  assert.equal(libelleModeRencontre({ lieu: "En ligne", visio: "https://visio.unira.ca/x" }), "Virtuel");
  assert.equal(modeRencontre({ lieu: "Au téléphone" }), "telephone");
  const modes = new Set(mathieu().rendezvous.filter((r) => r.date >= scenario.aujourdhui).map((r) => modeRencontre(r)));
  for (const mode of ["personne", "mixte", "virtuel"]) assert.ok(modes.has(mode), `la démo couvre « ${mode} »`);
  const html = accueil();
  // Une pastille par statut : « mixte » = « En personne » + « Virtuel possible », jamais collés.
  assert.match(html, /class="mode-rencontre" data-mode="personne">En personne</);
  assert.match(html, /<span class="modes-rencontre"><span class="mode-rencontre" data-mode="personne">En personne<\/span><span class="mode-rencontre" data-mode="virtuel-possible">Virtuel possible<\/span>/);
  assert.doesNotMatch(html, /En personne, virtuel possible/);
});

test("fiche : « Rejoindre la rencontre » seulement en virtuel ; mixte = action secondaire ; en personne = carte", async () => {
  const { htmlVisio } = await import("../js/ecrans.js");
  assert.equal(htmlVisio({ lieu: "CLSC", titre: "x" }), "");
  const mixte = htmlVisio({ lieu: "Maison des Berges, 120, rue des Berges", visio: "https://visio.unira.ca/x", titre: "x" });
  assert.match(mixte, /class="btn" data-rejoindre/);
  assert.match(mixte, /Je ne peux pas me déplacer : rejoindre en virtuel/);
  const virtuel = htmlVisio({ lieu: "En ligne", visio: "https://visio.unira.ca/x", titre: "x" });
  assert.match(virtuel, /class="btn primary" data-rejoindre[^>]*>Rejoindre la rencontre</);
});

test("planifier (intervenant) : trois choix simples, pas de texte libre ; fiche usager sans cases de partage", async () => {
  const { htmlPlanifier } = await import("../js/ecrans.js");
  const intervenant = htmlPlanifier("intervenant", "mathieu", { fenetre: true });
  const radios = [...intervenant.matchAll(/<input type="radio" name="mode" value="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(radios, ["personne", "mixte", "virtuel"]);
  assert.doesNotMatch(intervenant, /name="mode"[^>]*data-choix-autre/);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const carte = app.slice(app.indexOf("function carteEvenement("), app.indexOf("function grilleAgenda("));
  assert.doesNotMatch(carte, /role === "membre"\s*\?\s*htmlControlesPartage/);
});

test("démo : chaque rendez-vous a une adresse complète (nom + rue) ou se fait à distance", () => {
  const scenario2 = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));
  for (const personne of scenario2.personnes) {
    for (const rdv of personne.rendezvous || []) {
      const lieu = String(rdv.lieu || "");
      const distance = /^(en ligne|au téléphone|par téléphone)/i.test(lieu);
      const rue = /\d+[a-z]?, \p{L}/iu.test(lieu) && /, Québec/.test(lieu);
      assert.ok(distance || rue, `${rdv.id} : « ${lieu} » n’est pas une adresse complète`);
      assert.doesNotMatch(String(rdv.organisme || ""), /—/, `${rdv.id} : organisme « ${rdv.organisme} »`);
    }
  }
});

test("pastille de mode : ajustée à son contenu, jamais étirée sur la carte", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const debut = css.indexOf(".mode-rencontre {");
  const regle = css.slice(debut, css.indexOf("}", debut));
  assert.match(regle, /display: inline-flex;/);
  assert.match(regle, /width: fit-content;/);
  assert.match(regle, /justify-self: start;/);
});

test("carte : l’adresse cherchée laisse tomber le nom de l’organisme et le bureau (Photon les rate)", async () => {
  const { adresseACartographier } = await import("../js/lieu-fenetre.js");
  assert.equal(
    adresseACartographier("Centre culture et environnement Frédéric Back, 870, avenue De Salaberry, bureau 210, Québec, QC G1R 2T9"),
    "870 avenue De Salaberry, Québec, QC G1R 2T9",
  );
  assert.equal(adresseACartographier("CLSC de la Haute-Ville, local 2, 55, chemin Sainte-Foy, Québec"), "55 chemin Sainte-Foy, Québec");
  assert.equal(adresseACartographier("1125, Grande Allée Ouest, Québec"), "1125 Grande Allée Ouest, Québec");
  assert.equal(adresseACartographier("En ligne"), "En ligne");
});
