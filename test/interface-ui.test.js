import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { htmlMessagerie } from "../js/ecrans.js";
import { compensationPilule, rayonImbrique } from "../js/rayon.js";
import {
  classerAcces,
  contenuDocumentVisible,
  donnerAideGeneralisee,
  personnesInitiales,
  retirerTousLesAcces,
  trouverPersonne,
} from "../js/store.js";
import { couleurNavigateur, libelleTheme, themeEnregistre, themeSombre } from "../js/theme.js";

const moment = { date: "2026-11-30", heure: "11:00" };

function contraste(avant, arriere) {
  const canal = (valeur) => {
    const c = valeur / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    const r = canal((n >> 16) & 255);
    const g = canal((n >> 8) & 255);
    const b = canal(n & 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const haut = Math.max(luminance(avant), luminance(arriere));
  const bas = Math.min(luminance(avant), luminance(arriere));
  return (haut + 0.05) / (bas + 0.05);
}

test("le bouton de thème est une icône soleil ou lune, accessible dès le HTML", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const bouton = page.slice(page.indexOf('class="btn btn-theme"'), page.indexOf('class="btn btn-theme"') + 1100);
  assert.match(page, /class="btn btn-theme" id="theme"/);
  assert.match(bouton, /aria-pressed="false"/);
  assert.match(bouton, /aria-label="Activer le thème sombre"/);
  assert.match(bouton, /title="Activer le thème sombre"/);
  assert.match(bouton, /class="icone-theme icone-lune"/);
  assert.match(bouton, /class="icone-theme icone-soleil"/);
  assert.doesNotMatch(bouton, />\s*Thème\s*</);
  assert.match(page, /prefers-color-scheme: dark/);
  assert.match(page, /name="theme-color"/);
  assert.match(css, /\.btn\.btn-theme[\s\S]*min-width:\s*2\.75rem/);
  assert.match(css, /\.btn\.btn-theme[\s\S]*min-height:\s*2\.75rem/);
  assert.match(css, /html\.theme-fige[\s\S]*transition:\s*none !important/);
  assert.match(app, /function poserTheme/);
  assert.match(app, /classList\.add\("theme-fige"\)/);
  assert.match(app, /requestAnimationFrame/);
  assert.match(app, /matchMedia\("\(prefers-color-scheme: dark\)"\)/);
});

test("la bascule clair et sombre suit le choix explicite, sinon le système", () => {
  assert.equal(themeSombre({ enregistre: "sombre", prefereSombre: false }), true);
  assert.equal(themeSombre({ enregistre: "clair", prefereSombre: true }), false);
  assert.equal(themeSombre({ enregistre: null, prefereSombre: true }), true);
  assert.equal(themeSombre({ enregistre: null, prefereSombre: false }), false);
  assert.equal(themeEnregistre("sombre"), true);
  assert.equal(themeEnregistre("clair"), true);
  assert.equal(themeEnregistre(null), false);
  assert.equal(libelleTheme(true), "Activer le thème clair");
  assert.equal(libelleTheme(false), "Activer le thème sombre");
  assert.equal(couleurNavigateur(false), "#fffcfd");
  assert.equal(couleurNavigateur(true), "#1a1418");
});

test("les rayons imbriqués et la compensation des pilules suivent Ariakit", () => {
  assert.ok(Math.abs(rayonImbrique(0.8, 0.2, 0.5) - 0.6) < 1e-9);
  assert.ok(Math.abs(rayonImbrique(0.8, 0.8, 0.5) - 0.4) < 1e-9);
  assert.ok(Math.abs(rayonImbrique(0.8, 1.6, 0.5) - 0.5) < 1e-9);
  assert.ok(rayonImbrique(0.8, 0.5, 0.5) >= 0.4);
  const milieu = rayonImbrique(0.8, 1.2, 0.5);
  assert.ok(milieu > 0.4 && milieu < 0.5);
  const hauteur = 2.75;
  const compense = compensationPilule(hauteur);
  assert.ok(Math.abs(compense / (hauteur / 2) - (1 - Math.PI / 4)) < 1e-12);
  assert.ok(Math.abs(compense - 0.2146018366 * (hauteur / 2)) < 1e-6);
  assert.notEqual(compense, 999);
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /--rayon-imbrique:/);
  assert.match(css, /max\(var\(--r-ext\) - var\(--ecart\), var\(--r-ext\) \/ 2\)/);
  assert.match(css, /1 - pi \/ 4/);
  assert.match(css, /--rayon-visuel: calc\(var\(--hauteur-pilule\) \/ 2\)/);
  assert.match(css, /margin-inline-start: var\(--compense-pilule\)/);
  assert.match(css, /margin-inline-end: var\(--compense-pilule\)/);
  assert.doesNotMatch(css, /--compense-pilule:[^;]*999px/);
});

test("le survol est réservé aux pointeurs précis et les transitions restent courtes", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  assert.match(css, /@media \(hover: hover\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /160ms ease-out/);
  assert.match(css, /--ombre-bouton:/);
  assert.match(css, /--ombre-panneau:/);
  assert.match(css, /--ombre-dialogue:/);
  assert.match(css, /\.admin-cadre \{[\s\S]*height: calc\(100dvh - var\(--reserve-quitter\)\)/);
  assert.match(css, /scroll-padding-bottom: var\(--reserve-quitter\)/);
  assert.match(css, /\.vue-switch button \{[\s\S]*border-radius: var\(--rayon-pilule\)/);
  assert.match(css, /\.vue-switch \{[\s\S]*overflow: hidden/);
  assert.match(css, /scroll-margin-bottom: 1\.25rem/);
  const sansMedia = css.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}/g, "");
  assert.doesNotMatch(sansMedia, /:hover[^{]*\{[^}]*font-weight/);
  assert.doesNotMatch(css, /:hover[^{]*\{[^}]*font-weight/);
  assert.match(css, /::placeholder/);
  assert.match(css, /html\.dark \.pill-recue/);
  assert.match(css, /html\.dark \.pill-expire/);
  assert.match(css, /html\.dark \.acces-attente/);
  assert.match(css, /\.btn:disabled:hover/);
  assert.ok(contraste("#fde68a", "#4a3410") >= 4.5);
  assert.ok(contraste("#bbf7d0", "#14352a") >= 4.5);
  assert.ok(contraste("#fecdd3", "#4c1d24") >= 4.5);
  assert.ok(contraste("#f6e9f3", "#3d2c40") >= 4.5);
});

test("le champ À d’un nouveau message tient sur un téléphone", () => {
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  const html = htmlMessagerie(mathieu, { nouveau: {}, contacts: mathieu.contacts });
  assert.match(html, /placeholder="Nom, numéro ou contact"/);
  assert.doesNotMatch(html, /un contact ci-dessous/);
});

test("l’aide généralisée ouvre tout, et le retrait garde les rendez-vous", () => {
  const personnes = personnesInitiales(scenario);
  const avant = trouverPersonne(personnes, "mathieu");
  const rendezVous = avant.rendezvous.map((rdv) => ({ id: rdv.id, date: rdv.date, objet: rdv.objet }));
  assert.equal(classerAcces(avant).attente.some((acces) => acces.organisme === "Clinique du Quai"), true);
  const donne = donnerAideGeneralisee(personnes, "mathieu", moment);
  assert.equal(donne.ok, true);
  assert.equal(donne.personne.aideGeneralisee.actif, true);
  assert.equal(donne.personne.aideGeneralisee.duree, "Jusqu’à ce que vous le retiriez");
  assert.equal(donne.personne.consentements.partage, true);
  assert.equal(donne.personne.documents.every((document) => document.partage), true);
  assert.equal(donne.personne.rendezvous.every((rdv) => rdv.partageEquipe), true);
  assert.equal(contenuDocumentVisible(donne.personne, donne.personne.documents[0], "intervenant"), true);
  const retire = retirerTousLesAcces(personnes, "mathieu", moment, "Retiré par Mathieu");
  assert.equal(retire.ok, true);
  assert.equal(retire.personne.aideGeneralisee.actif, false);
  assert.equal(retire.personne.consentements.partage, false);
  assert.equal(retire.personne.voirDemarches, false);
  assert.equal(classerAcces(retire.personne).actifs.length, 0);
  assert.equal(classerAcces(retire.personne).attente.length, 0);
  assert.deepEqual(retire.personne.rendezvous.map((rdv) => ({ id: rdv.id, date: rdv.date, objet: rdv.objet })), rendezVous);
  assert.equal(retire.rendezVous.length, rendezVous.length);
});

test("l’écran Accès explique la demande et confirme le retrait deux fois", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const ecrans = readFileSync(new URL("../js/ecrans.js", import.meta.url), "utf8");
  assert.match(page, /id="retirer-acces"/);
  assert.match(page, /Je comprends/);
  assert.match(page, /id="retirer-confirmer" disabled/);
  assert.match(page, /Oui, retirer les accès maintenant/);
  assert.match(page, /Votre équipe d’accompagnement ne verra plus vos papiers/);
  assert.doesNotMatch(page, /Votre intervenante/);
  assert.match(app, /Votre équipe d’accompagnement pourra voir votre courrier/);
  assert.doesNotMatch(app, /\$\{echapper\(prenom\)\} pourra voir/);
  assert.match(page, /Vos rendez-vous ne sont pas effacés/);
  assert.match(app, /Donner un accès complet pour m’aider/);
  assert.match(app, /Aide généralisée/);
  assert.match(app, /data-ouvrir-retrait>Retirer les accès/);
  assert.match(app, /Qui demande, pour quoi, et pour combien de temps/);
  assert.match(app, />Accepter</);
  assert.match(app, />Refuser</);
  assert.match(app, /<dt>Pour<\/dt>/);
  assert.match(app, /<dt>Durée<\/dt>/);
  assert.match(ecrans, /<dt>Pour<\/dt>/);
  assert.match(ecrans, /Accepter/);
  assert.match(ecrans, /Refuser/);
  assert.match(app, /if \(!caseCompris\.checked\) return/);
});
