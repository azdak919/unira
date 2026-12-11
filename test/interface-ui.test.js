import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { compterCanauxNonLus } from "../js/boite.js";
import { FORMULAIRES_QC } from "../js/formulaires.js";
import { prochainIndexOnglet, segmenteHtml } from "../js/segments.js";
import { renduAttestationResidence } from "../js/specimens.js";
import { htmlMessagerie } from "../js/ecrans.js";
import { compensationPilule, rayonImbrique } from "../js/rayon.js";
import {
  ajouterDocument,
  canauxContact,
  classerAcces,
  contenuDocumentVisible,
  donnerAideGeneralisee,
  personnesInitiales,
  reglerCanaux,
  retirerTousLesAcces,
  trouverPersonne,
  TYPES_DOCUMENT,
} from "../js/store.js";
import { couleurNavigateur, libelleTheme, themeEnregistre, themeSombre } from "../js/theme.js";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const moment = { date: "2026-12-03", heure: "09:00" };


test("le sélecteur segmenté expose trois onglets accessibles", () => {
  const html = segmenteHtml({
    libelle: "Canal de communication",
    panneauId: "panneau-messages",
    actif: "courriel",
    variante: "canaux",
    onglets: [
      { id: "courriel", texte: "Courriel", href: "#/membre/messages/courriel", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 2, compteurLibelle: "courriels non lus" },
      { id: "textos", texte: "Messagerie texte", href: "#/membre/messages/textos", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 0 },
      { id: "telephone", texte: "Téléphone", href: "#/membre/messages/telephone", icone: "<svg aria-hidden=\"true\"></svg>", compteur: 1, compteurLibelle: "message vocal non lu" },
    ],
  });
  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-label="Canal de communication"/);
  assert.equal(html.match(/role="tab"/g).length, 3);
  assert.match(html, /aria-selected="true"/);
  assert.match(html, /aria-selected="false"/);
  assert.match(html, /id="onglet-panneau-messages-courriel"[^>]*tabindex="0"/);
  assert.match(html, /id="onglet-panneau-messages-textos"[^>]*tabindex="-1"/);
  assert.match(html, /Messagerie texte/);
  assert.match(html, /aria-controls="panneau-messages"/);
  assert.match(html, /class="sr-only"> courriels non lus/);
  assert.doesNotMatch(html, /segmente-badge">0/);
  assert.equal(prochainIndexOnglet(0, 3, "ArrowLeft"), 2);
  assert.equal(prochainIndexOnglet(2, 3, "ArrowRight"), 0);
  assert.equal(prochainIndexOnglet(1, 3, "Home"), 0);
  assert.equal(prochainIndexOnglet(1, 3, "End"), 2);
  assert.match(app, /prochainIndexOnglet/);
  assert.match(app, /focusOngletClavier/);
  assert.match(readFileSync(new URL("../js/segments.js", import.meta.url), "utf8"), /role="tabpanel"/);
});

test("le sélecteur a le rayon imbriqué, la hauteur mobile et les requêtes d’accessibilité", () => {
  assert.match(css, /--rayon-imbrique:/);
  assert.match(css, /max\(var\(--r-ext\) - var\(--ecart\), var\(--r-ext\) \/ 2\)/);
  assert.match(css, /--ecart:\s*calc\(0\.25rem \+ 1px\)/);
  assert.match(css, /min-height:\s*3\.5rem/);
  assert.match(css, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(forced-colors: active\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.doesNotMatch(css, /html\.leger/);
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.match(css, /inset 0 -3px 0 var\(--prune\)/);
  assert.match(css, /#f0c4e4/);
});

test("Aide financière et Justice existent, et Justice n’est pas partagée par défaut", () => {
  assert.match(app, /aide: "Aide financière"/);
  assert.match(app, /justice: "Justice"/);
  const justice = TYPES_DOCUMENT.filter((type) => type.categorie === "justice");
  assert.equal(justice.length >= 2, true);
  const personnes = personnesInitiales(scenario);
  const parEquipe = ajouterDocument(personnes, "mathieu", {
    type: "constat",
    fichier: "constat.pdf",
    partage: true,
    deposePar: "intervenant",
  }, moment);
  assert.equal(parEquipe.ok, true);
  assert.equal(parEquipe.document.categorie, "justice");
  assert.equal(parEquipe.document.partage, false);
  const choisi = ajouterDocument(personnes, "mathieu", {
    type: "constat",
    fichier: "constat-2.pdf",
    partage: true,
  }, moment);
  assert.equal(choisi.ok, true);
  assert.equal(choisi.document.partage, true);
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  for (const document of mathieu.documents.filter((item) => item.categorie === "justice")) {
    assert.equal(document.partage, false);
  }
  assert.equal(mathieu.documents.some((document) => document.categorie === "aide"), true);
});

test("les formulaires québécois vérifiés et les demandes d’accès sont en place", () => {
  assert.equal(FORMULAIRES_QC.length, 8);
  const liens = new Set(FORMULAIRES_QC.map((fiche) => fiche.href));
  for (const href of [
    "https://www.quebec.ca/famille-et-soutien-aux-personnes/programmes-assistance-sociale-aide-financiere/demande-aide-financiere-dernier-recours/formulaires-demande-aide-financiere",
    "https://msss.gouv.qc.ca/professionnels/soins-et-services/guide-urgences-itinerance/obtention-carte-assurance-maladie/",
    "https://www.etatcivil.gouv.qc.ca/FR/certificats-copies/documents-acceptes.html",
    "https://cdn-contenu.quebec.ca/cdn-contenu/adm/org/shq/Espacepartenaires/programmes/HLM/demande_HLM.pdf",
    "https://aidejuridique.quebec/admissibilite/",
    "https://www.quebec.ca/justice-et-etat-civil/systeme-judiciaire/processus-judiciaire/processus-judiciaire-au-criminel/programmes-contrevenants/accompagnement-justice-intervention-communautaire",
    "https://www.canada.ca/fr/agence-revenu/services/impot/particuliers/segments/logement-precaire.html",
    "https://www.canada.ca/fr/emploi-developpement-social/services/numero-assurance-sociale/demande.html",
  ]) {
    assert.equal(liens.has(href), true);
  }
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.titre).join("\n"), /3003/);
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.titre).join("\n"), /PAJIC/);
  assert.match(FORMULAIRES_QC.map((fiche) => `${fiche.delai} ${fiche.sansAdresse}`).join("\n"), /45 jours/);
  assert.match(FORMULAIRES_QC.map((fiche) => fiche.delai).join("\n"), /38,50 \$/);
  assert.match(app, /rel="noopener noreferrer"/);
  assert.doesNotMatch(app, /Aucun canal n’est obligatoire/);
  const mathieu = trouverPersonne(personnesInitiales(scenario), "mathieu");
  const attente = mathieu.acces.filter((acces) => acces.statut === "en-attente");
  assert.equal(attente.length, 2);
  assert.equal(attente.some((acces) => acces.organisme === "Clinique du Quai"), true);
  const quai = mathieu.acces.find((acces) => acces.id === "acces-quai");
  assert.equal(quai.duree, "30 jours");
  assert.deepEqual(quai.elements, ["courrier", "agenda"]);
  assert.equal(quai.contact, "Élise Gagnon");
  assert.equal(quai.intervenantId, "ext-quai-gagnon");
  assert.equal(quai.parEquipe, true);
  const omh = mathieu.acces.find((acces) => acces.id === "acces-omh");
  assert.equal(omh.duree, "90 jours");
  assert.deepEqual(omh.elements, ["coffre", "courrier"]);
  assert.equal(omh.contact, "Patrick Dubé");
  assert.equal(mathieu.acces.filter((acces) => acces.statut === "actif").length >= 2, true);
  assert.equal(JSON.stringify(mathieu.acces).includes("Ce que cette équipe ne verra pas"), false);
  const confirmation = mathieu.documents.find((document) => document.id === "doc-pacam");
  assert.equal(confirmation.delai, "Valide 45 jours");
  assert.match(mathieu.documents.find((document) => document.id === "doc-pajic").texte, /Programme d’accompagnement justice et intervention communautaire \(PAJIC\)/);
  assert.match(mathieu.documents.find((document) => document.id === "doc-nas").texte, /cartes plastiques ne sont plus émises/);
  assert.equal(compterCanauxNonLus(mathieu).telephone, 3);
  assert.equal(compterCanauxNonLus(mathieu).textos >= 1, true);
  assert.equal(canauxContact(mathieu).includes("telephone"), false);
  const vide = reglerCanaux(personnesInitiales(scenario), "mathieu", []);
  assert.equal(vide.ok, true);
  assert.deepEqual(vide.canaux, []);
  const attestation = renduAttestationResidence(mathieu, scenario.aujourdhui);
  assert.match(attestation, /Attestation de résidence/);
  assert.match(attestation, /La voie papier existe toujours/);
  assert.match(JSON.stringify(mathieu.rendezvous), /Une pièce est utile si tu en as/);
});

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
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /160ms ease-out/);
  assert.match(css, /--ombre-bouton:/);
  assert.match(css, /--ombre-panneau:/);
  assert.match(css, /--ombre-dialogue:/);
  assert.match(css, /\.admin-cadre \{[^}]*height:\s*100dvh/);
  assert.doesNotMatch(css, /body:has\(\.admin-cadre\) \{[^}]*padding-bottom:\s*var\(--reserve-quitter\)/);
  assert.doesNotMatch(css, /height:\s*calc\(100dvh - var\(--reserve-quitter\)\)/);
  assert.match(css, /scroll-padding-bottom: var\(--reserve-quitter\)/);
  assert.match(css, /\.faits \{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(min-width: 60rem\) \{[\s\S]*\.faits \{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.accueil-grille > \.acces-apercu \{[^}]*grid-column:\s*1 \/ -1/);
  assert.match(css, /@media \(min-width: 48rem\) and \(min-height: 32rem\) \{[\s\S]*\.telephone-corps \{[^}]*grid-template-columns:\s*minmax\(0,\s*var\(--largeur-lecture\)\)\s*minmax\(16rem,\s*22rem\)/);
  assert.doesNotMatch(css, /\.telephone-haut/);
  assert.match(css, /\.vue-switch button \{[\s\S]*border-radius: var\(--rayon-pilule\)/);
  assert.match(css, /\.vue-switch \{[\s\S]*overflow: hidden/);
  assert.match(css, /scroll-margin-bottom: 1\.25rem/);
  const sansMedia = css.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, "");
  assert.doesNotMatch(sansMedia, /:hover[^{]*\{[^}]*font-weight/);
  assert.doesNotMatch(css, /:hover[^{]*\{[^}]*font-weight/);
  assert.match(css, /::placeholder/);
  assert.match(css, /html\.dark \.pill-recue/);
  assert.match(css, /html\.dark \.pill-expire/);
  assert.match(css, /html\.dark \.acces-attente/);
  assert.match(css, /\.btn:disabled/);
  assert.doesNotMatch(css, /\.btn:disabled:hover/);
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
  assert.equal(donne.personne.aideGeneralisee.duree, "1 an");
  assert.ok(donne.personne.aideGeneralisee.dateFin, "l’aide généralisée a une fin, comme tout accès");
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
  assert.doesNotMatch(app, /Votre équipe d’accompagnement pourra voir votre courrier|Vous pouvez tout arrêter/);
  assert.doesNotMatch(app, /\$\{echapper\(prenom\)\} pourra voir/);
  assert.match(page, /Vos rendez-vous ne sont pas effacés/);
  assert.match(app, /Donner un accès complet pour m’aider/);
  assert.match(app, /Aide généralisée/);
  assert.match(app, /data-ouvrir-retrait>Retirer les accès/);
  assert.doesNotMatch(app, /Ce qui attend votre accord, et qui voit quoi|Oui ou non\. Vous pouvez changer d’avis plus tard/);
  assert.match(app, /id="a-decider" aria-label="Actions à prendre"/);
  assert.doesNotMatch(app, /<h2>(Choix à faire|À décider)<\/h2>/);
  assert.match(app, />Qui voit quoi</);
  assert.match(app, /Plus de réglages/);
  assert.match(app, />Accepter</);
  assert.match(app, />Refuser</);
  // Une carte par intervenant nommé : modules, durée, Accepter ou Refuser.
  const cartes = readFileSync(new URL("../js/acces-ui.js", import.meta.url), "utf8");
  assert.match(cartes, /modules-liste/);
  assert.match(cartes, /acces-duree/);
  assert.doesNotMatch(`${app}${ecrans}${cartes}`, /<dt>Pour<\/dt>|demande à voir|l’accès dure jusqu’à ce que vous le retiriez/);
  assert.match(cartes, /Accepter/);
  assert.match(cartes, /Refuser/);
  assert.match(app, /if \(!caseCompris\.checked\) return/);
});

test("Usagers : « À traiter » d’abord, puis l’ordre alphabétique", () => {
  const bloc = app.slice(app.indexOf("function usagersFiltres"), app.indexOf("function htmlListeUsagers"));
  assert.match(bloc, /aTraiter: elementsAFaire\(personne\)\.length > 0/);
  assert.match(bloc, /Number\(b\.aTraiter\) - Number\(a\.aTraiter\) \|\| nomComplet\(a\.personne\)\.localeCompare/);
});

test("en-tête en demi-écran : pictogrammes centrés dans leur bouton", () => {
  const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
  // La règle générale des boutons à pictogramme met plus de marge à droite (pour le texte) : celle de l’en-tête
  // doit passer devant, avec des marges égales.
  assert.match(css, /\.admin-header-actions \.outils \.btn\.btn:has\(> \.icone-entete\) \{[^}]*padding-inline: 0\.5rem;/);
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M15 16l4-4-4-4M19 12H9"/, "Se déconnecter : dessin centré sur 12");
});
