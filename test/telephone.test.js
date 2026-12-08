/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Page Téléphone : format des numéros, clavier, onglets, Récents, garde-fous de style. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import {
  ONGLETS_TELEPHONE,
  TOUCHES_CLAVIER,
  chiffresNumero,
  dureeEnSecondes,
  etatTelephone,
  formaterMinuteur,
  formaterNumeroNA,
  grouperParJour,
  hrefContact,
  hrefTelephone,
  htmlChoixRecuperation,
  htmlClavierTelephone,
  htmlContacts,
  htmlFicheContact,
  htmlFormulaireContact,
  htmlMessagerieVocale,
  htmlMonNumero,
  htmlPageTelephone,
  htmlRecents,
  memeNumero,
  nettoyerNumero,
  chiffresT9,
  correspondT9,
  suggeresTelephone,
  ongletsTelephone,
  segmentTelephoneValide,
} from "../js/telephone.js";
import {
  ajouterContact,
  modifierContact,
  retirerContact,
  synchroniserContactConfiance,
} from "../js/store.js";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const css = lire("css/unira.css");
const app = lire("js/app.js");
const module = lire("js/telephone.js");

test("format nord-américain, progressif pendant la saisie", () => {
  assert.equal(formaterNumeroNA(""), "");
  assert.equal(formaterNumeroNA("4"), "4");
  assert.equal(formaterNumeroNA("418"), "418");
  assert.equal(formaterNumeroNA("4185"), "418 5");
  assert.equal(formaterNumeroNA("418555"), "418 555");
  assert.equal(formaterNumeroNA("4185550"), "418 555-0");
  assert.equal(formaterNumeroNA("4185550142"), "418 555-0142");
  assert.equal(formaterNumeroNA("418 555-0142"), "418 555-0142");
  assert.equal(formaterNumeroNA("(418) 555-0142"), "418 555-0142");
  assert.equal(formaterNumeroNA("14185550142"), "1 418 555-0142");
  // Numéros d’urgence et courts : tels quels.
  assert.equal(formaterNumeroNA("911"), "911");
  assert.equal(formaterNumeroNA("811"), "811");
  // Codes de service et numéros internationaux : jamais reformatés.
  assert.equal(formaterNumeroNA("*69"), "*69");
  assert.equal(formaterNumeroNA("#31#"), "#31#");
  assert.equal(formaterNumeroNA("+33 1 23 45 67 89"), "+33123456789");
});

test("nettoyage : seuls les chiffres, *, # et un + au début", () => {
  assert.equal(nettoyerNumero("418 555-0142"), "4185550142");
  assert.equal(nettoyerNumero("abc12*#x"), "12*#");
  assert.equal(nettoyerNumero("+1 418"), "+1418");
  assert.equal(nettoyerNumero("4+1"), "41");
  assert.equal(nettoyerNumero(null), "");
  assert.equal(chiffresNumero("+1 (418) 555-0142"), "14185550142");
});

test("deux écritures du même numéro sont reconnues, avec ou sans le 1", () => {
  assert.equal(memeNumero("418 555-0190", "4185550190"), true);
  assert.equal(memeNumero("1 418 555-0190", "418 555-0190"), true);
  assert.equal(memeNumero("418 555-0190", "418 555-0191"), false);
  assert.equal(memeNumero("", ""), false);
});

test("durées de la messagerie vocale", () => {
  assert.equal(dureeEnSecondes("0 min 34"), 34);
  assert.equal(dureeEnSecondes("1 min 05"), 65);
  assert.equal(dureeEnSecondes("6 min"), 360);
  assert.equal(dureeEnSecondes("n’importe quoi"), 0);
  assert.equal(formaterMinuteur(34), "0:34");
  assert.equal(formaterMinuteur(125), "2:05");
  assert.equal(formaterMinuteur(-3), "0:00");
});

test("clavier : 12 touches, lettres, étoile, dièse, effacer, appel vert, numéro formaté", () => {
  assert.equal(TOUCHES_CLAVIER.length, 12);
  assert.deepEqual(TOUCHES_CLAVIER.map((t) => t.touche).join(""), "123456789*0#");
  assert.deepEqual(TOUCHES_CLAVIER.filter((t) => t.lettres).map((t) => `${t.touche}${t.lettres}`), ["2ABC", "3DEF", "4GHI", "5JKL", "6MNO", "7PQRS", "8TUV", "9WXYZ"]);
  const html = htmlClavierTelephone({ numero: "4185550143" });
  assert.equal((html.match(/data-touche="/g) || []).length, 12);
  assert.match(html, /value="418 555-0143"/);
  assert.match(html, /<span class="sr-only">2, A B C<\/span>/);
  assert.match(html, /<span class="sr-only">7, P Q R S<\/span>/);
  assert.match(html, /<span class="sr-only">Étoile<\/span>/);
  assert.match(html, /<span class="sr-only">Dièse<\/span>/);
  assert.match(html, /<span class="sr-only">1, boîte vocale<\/span>/);
  assert.match(html, /data-effacer-touche aria-label="Effacer le dernier chiffre"/);
  assert.match(html, /<button type="button" class="tel-appeler" data-appeler-numero>.*<span>Appeler<\/span><\/button>/s);
  assert.match(html, /<label class="sr-only" for="numero-compose">Numéro à appeler<\/label>/);
  assert.match(html, /role="group" aria-label="Clavier téléphonique"/);
  // Ordre au clavier : masquer, champ, effacer, touches, appeler.
  const ordre = ["tel-masquer", "id=\"numero-compose\"", "data-effacer-touche", "data-touche=\"1\"", "data-touche=\"#\"", "data-appeler-numero"].map((m) => html.indexOf(m));
  assert.deepEqual(ordre, [...ordre].sort((a, b) => a - b));
  assert.ok(ordre.every((i) => i > 0));
  // Le clavier de l’appareil ne recouvre pas celui d’Unira.
  assert.match(html, /inputmode="none"/);
  // Ligne suspendue : tout est désactivé.
  const suspendu = htmlClavierTelephone({ suspendu: true });
  assert.equal((suspendu.match(/ disabled/g) || []).length, 12 + 3);
});


test("suggestions et T9 : fusion sans doublon, correspondance sur le numéro et les lettres", () => {
  const liste = suggeresTelephone({
    recents: [
      { id: "r1", nom: "Samira Nguyen", numero: "418 555-0108" },
      { id: "r2", nom: "Clinique du Quai", numero: "418 555-0142" },
    ],
    contacts: [
      { id: "ct-samira", nom: "Samira Nguyen", lien: "Intervenante, Maison des Berges", numero: "418 555-0108" },
      { id: "ct-louise", nom: "Sophie Tremblay", lien: "", numero: "418 555-0190", confiance: true },
    ],
    intervenants: [{ id: "col-samira", nom: "Samira Nguyen", role: "Intervenante", organisme: "Maison des Berges" }],
  });
  assert.deepEqual(liste.map((s) => s.nom), ["Samira Nguyen", "Clinique du Quai", "Sophie Tremblay"]);
  assert.equal(chiffresT9("Samira"), "726472");
  assert.equal(chiffresT9("Étienne"), "3843663");
  assert.equal(correspondT9({ nom: "Samira Nguyen", numero: "418 555-0108" }, "726"), true);
  assert.equal(correspondT9({ nom: "Atelier du Quai", numero: "418 555-0133" }, "726"), false);
  assert.equal(correspondT9({ nom: "Samira Nguyen", numero: "418 555-0108" }, "418"), true);
  assert.equal(correspondT9({ nom: "Samira Nguyen", numero: "418 555-0108" }, ""), true);
});

test("onglets : Récents, Contacts, Boîte vocale, segmentés en haut, avec rôles et compteur", () => {
  assert.deepEqual(ONGLETS_TELEPHONE, ["recents", "contacts", "messagerie"]);
  const onglets = ongletsTelephone({ nonLus: 3 });
  assert.deepEqual(onglets.map((o) => o.texte), ["Récents", "Contacts", "Boîte vocale"]);
  assert.equal(onglets[2].compteur, 3);
  assert.equal(hrefTelephone("recents"), "#/membre/messages/telephone");
  assert.equal(hrefTelephone("contacts"), "#/membre/messages/telephone/contacts");
  // L’ancienne route de la boîte vocale reste valide.
  assert.equal(hrefTelephone("messagerie"), "#/membre/messages/telephone/boite-vocale");
  for (const [segment, onglet] of [[null, "recents"], ["contacts", "contacts"], ["boite-vocale", "messagerie"], ["messagerie", "messagerie"], ["clavier", "recents"], ["numero", "recents"], ["n’importe quoi", "recents"]]) {
    assert.equal(etatTelephone(segment).onglet, onglet, String(segment));
  }
  assert.equal(etatTelephone("clavier").clavier, true);
  assert.equal(etatTelephone("numero").numero, true);
  assert.equal(etatTelephone("contacts").clavier, false);
  assert.equal(segmentTelephoneValide("clavier"), "clavier");
  assert.equal(segmentTelephoneValide("toString"), null);
  assert.equal(segmentTelephoneValide("inconnu"), null);
  const page = htmlPageTelephone({ segment: "contacts", numero: "418 555-0142", nonLus: 3, contacts: "<p>c</p>", clavier: htmlClavierTelephone() });
  assert.equal((page.match(/role="tab"/g) || []).length, 3);
  assert.match(page, /role="tablist" aria-label="Téléphone"/);
  assert.match(page, /id="onglet-panneau-telephone-contacts"[^>]*aria-selected="true"/);
  assert.match(page, /role="tabpanel" aria-labelledby="onglet-panneau-telephone-contacts"/);
  assert.match(page, /data-clavier="ferme"/);
  assert.match(htmlPageTelephone({ segment: "clavier", clavier: "" }), /data-clavier="ouvert"/);
  assert.match(page, /class="tel-fab" href="#\/membre\/messages\/telephone\/clavier"/);
  assert.match(page, /Mon numéro<\/span><span class="tel-numero-ligne">418 555-0142/);
  // « Mon numéro » : écran à part sur téléphone ; avec la place, à droite de la liste, à la place du clavier.
  const numeroMobile = htmlPageTelephone({ segment: "numero", mobile: true, monNumero: htmlMonNumero({ numero: "4185550142" }) });
  assert.doesNotMatch(numeroMobile, /role="tab"/);
  assert.match(numeroMobile, /418 555-0142/);
  const numero = htmlPageTelephone({ segment: "numero", numero: "418 555-0142", recents: "<p>r</p>", monNumero: htmlMonNumero({ numero: "4185550142" }), clavier: htmlClavierTelephone() });
  assert.match(numero, /<div class="tel-cote">[\s\S]*418 555-0142/);
  assert.doesNotMatch(numero, /class="composeur/);
});

test("Mon numéro : numéro, test audio, ligne suspendue", () => {
  const html = htmlMonNumero({ numero: "418 555-0142", suspendu: true });
  assert.match(html, /418 555-0142/);
  assert.match(html, /data-tester-audio/);
  assert.match(html, /La ligne est suspendue/);
  assert.match(html, /aria-label="Mon numéro"/);
  assert.match(html, /aria-label="Mon numéro, 418 555-0142"/);
  assert.match(html, /id="mon-numero-titre">Mon numéro</);
  // Sur un ordinateur, l’en-tête n’a pas de Retour : le bouton reste dans la page.
  assert.match(html, /class="btn btn-avec-icone tel-retour" href="#\/membre\/messages\/telephone"/);
  assert.match(html, /Retour au téléphone/);
  assert.doesNotMatch(html, /Ce numéro est à vous/);
  assert.doesNotMatch(html, /Comment téléphoner d’ici/);
  assert.doesNotMatch(html, /NIP ne s’affiche jamais ici/);
  assert.doesNotMatch(html + module + app, /Le téléphone fonctionne sur un téléphone/);
  // Sur un téléphone, l’en-tête a déjà la flèche Retour : le bouton dans la page est masqué.
  const debut = css.indexOf(".tel-retour { justify-self: start; }");
  const mobile = css.slice(css.indexOf("@media (max-width: 47.99rem), (max-height: 31.99rem)", debut), css.indexOf("}", css.indexOf(".tel-retour { display: none;", debut)) + 1);
  assert.match(mobile, /\.tel-retour \{ display: none; \}/);
  // Sur un téléphone, l’en-tête porte déjà « Mon numéro » : l’étiquette de la carte est masquée.
  const titres = css.slice(css.indexOf(".numero-carte .etiquette,"), css.indexOf(".numero-carte .fait-valeur { margin-top: 0; }") + 50);
  assert.match(titres, /\.numero-carte \.etiquette,/);
  assert.match(titres, /\.titre-deja-en-tete \{ display: none; \}/);
  // Les vues racines n’ont pas ce bouton : l’en-tête n’y montre pas non plus de Retour.
  assert.doesNotMatch(htmlRecents([]), /tel-retour|Retour au téléphone/);
  assert.doesNotMatch(htmlContacts([]), /tel-retour|Retour au téléphone/);
  assert.doesNotMatch(htmlMessagerieVocale([]), /tel-retour|Retour au téléphone/);
});

test("Récents : par jour, avatar, nom, organisme, heure, manqué en couleur plus icône plus mot, Rappeler", () => {
  const appels = scenario.personnes[0].appelsRecents;
  const groupes = grouperParJour(appels);
  assert.deepEqual(groupes.map((g) => g.date), ["2026-12-03", "2026-12-02", "2026-12-01", "2026-11-30"]);
  const html = htmlRecents(appels, { libelleJour: (date) => `jour ${date}` });
  assert.equal((html.match(/<h3 class="tel-jour-titre">/g) || []).length, 4);
  assert.match(html, /jour 2026-12-03/);
  assert.equal((html.match(/class="tel-avatar"/g) || []).length, 4);
  assert.match(html, /<span class="tel-avatar" aria-hidden="true">SN<\/span>/);
  assert.match(html, /Maison des Berges/);
  assert.match(html, /9&nbsp;h&nbsp;12|9\u00a0h\u00a012/);
  // Manqué : classe de couleur, icône et mot « Manqué », jamais la couleur seule.
  const manque = html.split("<li ").filter((ligne) => ligne.includes("tel-manque"));
  assert.equal(manque.length, 2);
  for (const ligne of manque) {
    assert.match(ligne, /tel-sens-icone/);
    assert.match(ligne, /<span>Manqué<\/span>/);
  }
  assert.match(html, /<span>Entrant<\/span>/);
  assert.match(html, /<span>Sortant<\/span>/);
  assert.match(html, /data-composer-numero="418 555-0108" data-appel-nom="Samira Nguyen" aria-label="Rappeler Samira Nguyen"/);
  // Plus de grand vide : une liste vide dit quoi faire.
  assert.match(htmlRecents([]), /Aucun appel pour l’instant\. Appuie sur Clavier pour appeler\./);
  // Un numéro composé sans nom s’affiche au format nord-américain, sans nom d’appel.
  const inconnu = htmlRecents([{ id: "x", sens: "sortant", nom: "4185550199", numero: "418 555-0199", date: "2026-12-03", heure: "10:00" }]);
  assert.match(inconnu, /<p class="tel-nom">418 555-0199<\/p>/);
  assert.match(inconnu, /data-appel-nom=""/);
  // Rien d’injecté.
  assert.doesNotMatch(htmlRecents([{ id: "y", sens: "manque", nom: "<img src=x onerror=1>", numero: "1", date: "2026-12-03", heure: "10:00" }]), /<img/);
});

test("Contacts : tri, appeler, texto, et une ligne pour créer un contact", () => {
  const html = htmlContacts(scenario.personnes[0].contacts || [
    { id: "c2", nom: "Samira Nguyen", lien: "Intervenante", numero: "418 555-0108" },
    { id: "c1", nom: "Atelier du Quai", lien: "Travail", numero: "418 555-0133" },
  ]);
  assert.match(html, /Créer un contact/);
  assert.match(html, /href="#\/membre\/messages\/telephone\/contacts\/nouveau"/);
  assert.match(html, /data-appel="/);
  assert.match(html, /data-texto-contact="/);
  assert.doesNotMatch(html, /Ajouter ou retirer un contact/);
  assert.doesNotMatch(html, /data-retirer-contact="/);
  assert.doesNotMatch(html, /data-action="contact"/);
  assert.doesNotMatch(html, /L’équipe ne voit pas ces numéros/);
  assert.doesNotMatch(html, /Ce carnet vous appartient/);
  const vide = htmlContacts([]);
  assert.match(vide, /Créer un contact/);
  assert.match(vide, /Ton carnet est vide pour l’instant\./);
});

test("Messagerie vocale : lecture, transcription, durée en minuterie", () => {
  const vocaux = scenario.personnes[0].vocaux;
  const html = htmlMessagerieVocale(vocaux);
  assert.equal((html.match(/data-lire-vocal="/g) || []).length, vocaux.length);
  assert.match(html, /aria-label="Écouter le message de Clinique de proximité, 0 min 34"/);
  assert.match(html, /<progress class="tel-progression" max="34" value="0"/);
  assert.match(html, /<span>0:34<\/span>/);
  assert.match(html, /Transcription automatique/);
  assert.match(html, /\(inaudible\)/);
});

test("le menu garde ses onglets d’app, la route accepte les nouveaux segments", () => {
  assert.match(app, /segmentTelephoneValide\(reste\[0\]\)/);
  assert.match(app, /segmentTelephoneValide\(reste\[1\]\)/);
  assert.match(app, /if \(event\.target\.closest\("\.tel-fab"\)\) focusDiffere = "numero-compose";/);
  assert.match(app, /numeroCompose = nettoyerNumero\(event\.target\.value\)/);
  assert.match(app, /memeNumero\(contact\.numero, numero\)/);
});

test("style : cibles de 44 px, appel vert, une seule colonne puis deux, hover réservé aux pointeurs fins", () => {
  assert.match(css, /--appel-vert: #1b7f3b;/);
  assert.match(css, /\.tel-rond \{[^}]*width: 2\.75rem;[^}]*height: 2\.75rem;/);
  assert.match(css, /\.tel-appeler \{[^}]*min-height: 3\.5rem;/);
  assert.match(css, /\.tel-fab \{[^}]*min-height: var\(--tel-fab\);/);
  assert.match(css, /\.tel-touche \{[^}]*min-height: clamp\(3\.75rem/);
  assert.match(css, /.tel-fab-zone \{[^}]*position: sticky;[^}]*bottom: var\(--tel-bas\);[^}]*min-height: var\(--tel-bande\);[^}]*background: var\(--background\)/);
  assert.match(css, /\.telephone-app\[data-clavier="ouvert"\] \.telephone-principal,[\s\S]*display: none;/);
  assert.match(css, /@media \(min-width: 48rem\) and \(min-height: 32rem\) \{[^}]*\.telephone-corps \{[^}]*grid-template-columns: minmax\(0, var\(--largeur-lecture\)\) minmax\(16rem, 22rem\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.tel-chip-numero, \.tel-rond, \.tel-touche, \.tel-appeler, \.tel-fab \{ transition: none; \}/);
  // Aucun :hover du bloc Téléphone hors d’un @media (hover: hover).
  const debut = css.indexOf("Téléphone : une application de téléphone");
  const fin = css.indexOf(".partage-controles { margin-top: 0.5rem;");
  const bloc = css.slice(debut, fin);
  const sansHover = bloc.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}\n/g, "");
  assert.doesNotMatch(sansHover, /:hover/);
  // Manqué : couleur de texte, doublée par l’icône et le mot dans le HTML.
  assert.match(css, /\.tel-manque \.tel-nom,\s*\.tel-manque \.tel-sens \{ color: var\(--destructive\); \}/);
});

test("identité d’Unira : ni marque ni icône d’un tiers dans la page Téléphone", () => {
  const tout = `${module}\n${css.slice(css.indexOf("Téléphone : une application de téléphone"), css.indexOf(".partage-controles { margin-top: 0.5rem;"))}`;
  assert.doesNotMatch(tout, /google|material icons|gstatic|googleapis/i);
  assert.doesNotMatch(module, /<img|<link|https?:\/\//);
});

test("typographie : espace insécable avant : ; ! ? et », autour des heures, jamais dans les balises", async () => {
  const { typographie, typographierHtml } = await import("../js/texte.js");
  const NBSP = "\u00a0";
  assert.equal(typographie("Raccourci : composez ; vite ! vraiment ?"), `Raccourci${NBSP}: composez${NBSP}; vite${NBSP}! vraiment${NBSP}?`);
  assert.equal(typographie("« bonjour » à 9 h 12, 6 min"), `«${NBSP}bonjour${NBSP}»${NBSP}à${NBSP}9${NBSP}h 12, 6${NBSP}min`);
  assert.equal(typographierHtml('<a title="a : b">a : b</a>'), `<a title="a : b">a${NBSP}: b</a>`);
  const page = htmlPageTelephone({ numero: "4185550142", monNumero: "<p>Note : ceci ?</p>", messagerie: "<p>Raccourci : composez</p>" });
  assert.doesNotMatch(page.replace(/<[^>]*>/g, ""), / [:;!?]/);
});

test("Récents : une ligne pour le type d’appel et l’heure, une autre pour l’organisme (tronqué)", () => {
  const html = htmlRecents(scenario.personnes[0].appelsRecents, { libelleJour: (date) => `jour ${date}` });
  assert.match(html, /<p class="tel-detail tel-quand">/);
  assert.match(css, /\.tel-quand \{[^}]*flex-wrap: wrap/);
  assert.match(css, /\.tel-organisme \{[^}]*text-overflow: ellipsis/);
  assert.doesNotMatch(html, /tel-detail[^>]*>[^<]*·/);
});

test("onglets : libellé sur une ligne, pastille posée à droite de l’icône", () => {
  assert.match(css, /\.segmente-canaux \.segmente-libelle \{ white-space: nowrap;/);
  assert.match(css, /\.segmente-canaux \.segmente-badge \{[^}]*left: calc\(100% \+ 0\.125rem\)/);
});

test("flèche de retour : seulement hors des vues racines du Téléphone (Récents, Contacts, Boîte vocale)", async () => {
  const { estRacine } = await import("../js/barre-mobile.js");
  const el = (vue, chemin = vue) => ({ role: "membre", vue, chemin, libelle: vue });
  const elements = [el("accueil"), el("telephone", "messages/telephone")];
  for (const route of ["", "/contacts", "/boite-vocale"]) assert.equal(estRacine(`#/membre/messages/telephone${route}`, elements), true, route);
  for (const route of ["/clavier", "/numero"]) assert.equal(estRacine(`#/membre/messages/telephone${route}`, elements), false, route);
});

test("bouton Clavier : bande réservée de sa hauteur plus une marge, au-dessus de la barre d’onglets", () => {
  assert.match(css, /--tel-bande: calc\(var\(--tel-fab\) \+ 2 \* var\(--tel-fab-marge\)\)/);
  assert.match(css, /--tel-bas: calc\(var\(--hauteur-onglets, 0px\) \+ env\(safe-area-inset-bottom, 0px\)\)/);
});

test("en-tête opaque : le contenu qui défile ne transparaît pas", () => {
  const debut = css.indexOf(".admin-header {");
  const blocBase = css.slice(debut, css.indexOf("}", debut) + 1);
  assert.match(blocBase, /background: var\(--background\);/);
  assert.doesNotMatch(blocBase, /color-mix|backdrop-filter|transparent/);
  const mobile = css.slice(css.indexOf("En-tête compact, collé en haut"));
  const blocMobile = mobile.slice(mobile.indexOf(".admin-header {"), mobile.indexOf("}", mobile.indexOf(".admin-header {")) + 1);
  assert.match(blocMobile, /background: var\(--background\);/);
  assert.doesNotMatch(blocMobile, /color-mix|backdrop-filter|transparent/);
});

test("Boîte vocale : Rappeler et Supprimer se partagent la largeur intérieure à parts égales", () => {
  assert.match(css, /\.tel-vocal \.actions \{ display: grid; grid-template-columns: 1fr 1fr;/);
  assert.match(css, /\.tel-vocal \.actions \.btn \{ min-width: 0; width: 100%; \}/);
});

/* ---------- Petit écran : composants Material Web, liste à plat ---------- */

const appelsDemo = scenario.personnes[0].appelsRecents;

test("petit écran, Récents : liste Material à plat, une ligne type et heure, organisme en texte secondaire, appel à droite", () => {
  const html = htmlRecents(appelsDemo, { libelleJour: (date) => `jour ${date}`, mobile: true });
  assert.equal((html.match(/<h3 class="tel-jour-titre">/g) || []).length, 4, "les en-têtes de date restent");
  assert.equal((html.match(/<md-list class="tel-md-liste"/g) || []).length, 4);
  assert.equal((html.match(/<md-list-item class="tel-item tel-recent/g) || []).length, appelsDemo.length);
  assert.doesNotMatch(html, /<li |class="tel-carte"|<article/, "plus de cartes à bordure");
  assert.match(html, /slot="start"><span class="tel-avatar" aria-hidden="true">SN<\/span>/, "avatar à gauche");
  assert.match(html, /slot="headline" class="tel-nom">Samira Nguyen/);
  assert.match(html, /slot="supporting-text"><span class="tel-detail tel-numero-ligne">418 555-0108<\/span><span class="tel-quand">/);
  assert.match(html, /class="tel-organisme">Maison des Berges/);
  assert.match(html, /<md-filled-tonal-icon-button slot="end" class="tel-appeler-rond" data-composer-numero="418 555-0108" data-appel-nom="Samira Nguyen" aria-label="Rappeler Samira Nguyen">/);
  for (const ligne of html.split("<md-list-item ").filter((l) => l.includes("tel-manque"))) {
    assert.match(ligne, /tel-sens-icone/);
    assert.match(ligne, /<span>Manqué<\/span>/, "le manqué n’est jamais la couleur seule");
  }
  assert.doesNotMatch(htmlRecents([{ id: "y", sens: "manque", nom: "<img src=x onerror=1>", numero: "1", date: "2026-12-03", heure: "10:00" }], { mobile: true }), /<img/);
});

test("petit écran, Contacts et Boîte vocale : même liste à plat, le message se déplie dans sa ligne", () => {
  const contacts = htmlContacts([{ id: "c2", nom: "Samira Nguyen", lien: "Intervenante", numero: "418 555-0108" }], { mobile: true });
  assert.match(contacts, /<md-list-item type="link" class="tel-item tel-creer" href="[^"]*\/contacts\/nouveau"/);
  assert.match(contacts, /<md-list-item type="button" class="tel-item tel-contact"/);
  assert.match(contacts, /data-ouvrir-contact="c2"/);
  assert.match(contacts, /<md-icon-button class="tel-texto-rond"[^>]*data-texto-contact=/);
  assert.match(contacts, /<md-filled-tonal-icon-button[^>]*class="tel-appeler-rond"[^>]*data-appel=/);
  assert.doesNotMatch(contacts, /Ajouter ou retirer un contact/);
  const vocaux = scenario.personnes[0].vocaux;
  const html = htmlMessagerieVocale(vocaux, { mobile: true });
  assert.equal((html.match(/data-deplier-vocal="/g) || []).length, vocaux.length);
  assert.equal((html.match(/data-lire-vocal="/g) || []).length, vocaux.length);
  assert.match(html, /<md-list-item type="button" class="tel-item tel-vocal-entete"[^>]*aria-expanded="true"[^>]*aria-controls="vocal-corps-/, "le premier est déplié");
  assert.equal((html.match(/class="tel-vocal-corps"[^>]* hidden/g) || []).length, vocaux.length - 1, "les autres sont repliés");
  assert.match(html, /<md-linear-progress class="tel-progression" max="34" value="0"/);
  assert.match(html, /<md-filled-icon-button class="tel-lecture" toggle data-lire-vocal=/);
  assert.match(html, /slot="overline" class="tel-nouveau">Nouveau</);
  assert.match(html, /Transcription automatique/);
});

test("petit écran, page : onglets primaires, panneau, réserve de fin et bouton Clavier étendu", () => {
  const page = htmlPageTelephone({ numero: "4185550142", nonLus: 3, recents: "<p>r</p>", mobile: true, segment: null });
  assert.match(page, /<md-tabs class="tel-onglets" aria-label="Téléphone" auto-activate/);
  assert.equal((page.match(/<md-primary-tab /g) || []).length, 3);
  assert.match(page, /<span class="tel-pastille">3<span class="sr-only">/, "le compte est porté par l’onglet Boîte vocale");
  assert.match(page, /role="tabpanel"[^>]*>.*<div class="tel-fin" aria-hidden="true"><\/div>/s, "réserve de fin de liste");
  assert.match(page, /<md-fab class="tel-bouton-clavier" variant="primary" label="Clavier" aria-label="Clavier" data-href="[^"]*\/clavier">/);
  assert.doesNotMatch(page, /tel-fab-zone|segmente-canaux|tel-chip-numero/, "ni bande, ni onglets segmentés, ni pastille du numéro");
  // Le bureau garde sa mise en page.
  const bureau = htmlPageTelephone({ numero: "4185550142", nonLus: 3, recents: "<p>r</p>" });
  assert.match(bureau, /segmente-canaux/);
  assert.doesNotMatch(bureau, /<md-/);
});

test("petit écran, style : jetons Material reliés à ceux d’Unira, bouton réduit, réserve, zones sûres, bureau intact", () => {
  assert.match(css, /--md-sys-color-primary: var\(--prune\)/);
  assert.match(css, /html\.dark \{[^}]*--md-sys-color-primary: #f0c4e4/s);
  assert.match(css, /\.tel-fin \{ height: calc\(var\(--tel-fab\) \+ 2rem\); \}/);
  assert.match(css, /\.tel-bouton-clavier \{[^}]*position: fixed;[^}]*left: 50%;[^}]*bottom: calc\(var\(--tel-bas\) \+ 1rem\)/s);
  assert.match(css, /@media \(min-width: 48rem\) and \(min-height: 32rem\) \{\s*\.tel-bouton-clavier, \.tel-fin \{ display: none; \}/);
  assert.match(css, /\.admin-header \{\s*padding-inline: max\(0\.75rem, env\(safe-area-inset-left, 0px\)\)/);
  assert.match(css, /body:has\(\.telephone-materiel\) \.barre-onglets \.onglet\[aria-current="page"\] \.onglet-badge \{ display: none; \}/);
  assert.match(css, /body:has\(\.telephone-materiel\) \.barre-onglets \{ background: var\(--card\); backdrop-filter: none; \}/);
  assert.match(css, /\.tel-onglets \{\s*position: sticky;\s*top: var\(--hauteur-entete, 0px\);/);
  // Le pavé reste dans le DOM (masqué) sur Récents : la mise en page figée ne s’applique qu’au clavier ouvert.
  assert.match(css, /body:has\(\.messagerie-materiel\[data-vue="fil"\], \.messagerie-materiel\[data-vue="nouveau"\], \.telephone-app\[data-clavier="ouvert"\]\)/);
  assert.doesNotMatch(css, /body:has\([^)]*\.tel-clavier-materiel\)/);
  assert.match(css, /body\[data-canal="telephone"\]:has\(\.telephone-app\[data-clavier="ouvert"\]\) #admin-main/);
  assert.match(css, /\.telephone-materiel\[data-clavier="ouvert"\],\s*\.telephone-materiel\[data-clavier="ouvert"\] \.telephone-corps/);
  assert.match(css, /\.titre-sous::after \{ content: ""; position: absolute; inset: -2rem -0\.5rem -0\.5rem; \}/);
  assert.doesNotMatch(css.slice(css.indexOf(".titre-sous {")), /\.titre-sous \{[^}]*overflow: hidden/, "overflow rognerait la zone tactile");
  assert.match(app, /classList\.toggle|peindreBoutonClavier/);
  assert.match(app, /removeAttribute\("label"\)/, "le bouton se réduit en rond au défilement");
  assert.match(lire("vendor/material-web/LICENSE"), /Apache License/);
  assert.match(lire("THIRD_PARTY.md"), /Material Web.*Apache-2\.0/);
  assert.match(lire("licences/index.html"), /Material Web/);
});

test("petit écran, numéro dans l’en-tête : sous-titre cliquable placé dans le gabarit", () => {
  const index = lire("index.html");
  assert.match(index, /<a class="titre-sous" id="titre-sous" href="#\/membre\/messages\/telephone\/numero" data-prive hidden><\/a>/);
  assert.match(app, /majSousTitre\(route\)/);
  assert.match(app, /titre-sous-numero/);
});

test("le bottin et les suggestions montrent le vrai nom, avec une étiquette discrète", () => {
  const contacts = [
    { id: "ct-samira", nom: "Samira Nguyen", lien: "Intervenante, Maison des Berges", numero: "418 555-0108" },
    { id: "ct-louise", nom: "Sophie Tremblay", lien: "", numero: "418 555-0190", confiance: true },
  ];
  const recents = [{ id: "appel-louise", nom: "Sophie Tremblay", numero: "418 555-0190", confiance: true, sens: "sortant", date: "2026-12-02", heure: "18:40" }];
  const html = htmlContacts(contacts);
  assert.match(html, /Sophie Tremblay/);
  assert.match(html, /class="etiquette-confiance">Personne de confiance</);
  assert.equal((html.match(/Personne de confiance/g) || []).length, 1);
  assert.doesNotMatch(html, /<h2[^>]*>Personne de confiance/);
  const recentsHtml = htmlRecents(recents, { libelleJour: () => "Hier" });
  assert.match(recentsHtml, /Sophie Tremblay/);
  assert.match(recentsHtml, /etiquette-confiance/);
  const liste = suggeresTelephone({ contacts, recents, intervenants: [] });
  assert.equal(liste.find((s) => s.numero.includes("0190")).nom, "Sophie Tremblay");
  assert.equal(liste.find((s) => s.numero.includes("0190")).confiance, true);
  const clavier = htmlClavierTelephone({ numero: "", mobile: true, suggeres: liste });
  assert.match(clavier, /Sophie Tremblay/);
  assert.match(clavier, /etiquette-confiance/);
  assert.doesNotMatch(clavier, /<h2[^>]*>Personne de confiance/);
});

test("l’écran de récupération n’affiche jamais le nom de la personne de confiance", () => {
  const html = htmlChoixRecuperation({ confiance: "Sophie Tremblay" });
  assert.match(html, /Avec ma personne de confiance/);
  assert.doesNotMatch(html, /Sophie/);
  const page = htmlMonNumero({ numero: "418 555-0142", recuperation: html });
  assert.doesNotMatch(page, /Sophie Tremblay/);
});

test("clavier mobile : ligne de composition toujours visible, suggestions sur une ligne, pas de numéro en double", () => {
  const contacts = [
    { id: "ct-louise", nom: "Sophie Tremblay", lien: "", numero: "418 555-0190", confiance: true },
    { id: "ct-samira", nom: "Samira Nguyen", lien: "Intervenante, Maison des Berges", numero: "418 555-0108" },
  ];
  const recents = [
    { id: "r-inconnu", nom: "581 849-5026", numero: "581 849-5026" },
    { id: "appel-louise", nom: "Sophie Tremblay", numero: "418 555-0190", confiance: true },
  ];
  const liste = suggeresTelephone({ contacts, recents, intervenants: [] });
  const inconnu = liste.find((s) => s.numero.includes("849"));
  assert.equal(inconnu.nom, "581 849-5026");
  assert.equal(inconnu.recent, true);
  assert.equal(liste.find((s) => s.numero.includes("0190")).recent, true);

  const vide = htmlClavierTelephone({ numero: "", mobile: true, suggeres: liste });
  assert.match(vide, /class="tel-affichage"/);
  assert.doesNotMatch(vide, /class="tel-affichage"[^>]*hidden/);
  assert.match(vide, /class="tel-effacer tel-effacer-vide"/);
  assert.match(vide, /data-effacer-touche[^>]* disabled/);
  assert.match(vide, /Appel récent/);
  assert.doesNotMatch(vide, /tel-numero-ligne">581 849-5026/);
  assert.match(vide, /Sophie Tremblay/);
  assert.match(vide, /etiquette-confiance/);
  assert.match(vide, /tel-numero-ligne">418 555-0190/);

  const rempli = htmlClavierTelephone({ numero: "6", mobile: true, suggeres: liste });
  assert.match(rempli, /class="tel-affichage"/);
  assert.doesNotMatch(rempli, /tel-effacer-vide/);
  assert.doesNotMatch(rempli, /data-effacer-touche[^>]* disabled/);
  assert.match(rempli, /value="6"/);

  assert.match(css, /\.tel-clavier-materiel \.tel-affichage \{[^}]*height: 3\.5rem;[^}]*min-height: 3\.5rem;/s);
  assert.match(css, /\.tel-clavier-materiel \.tel-effacer\.tel-effacer-vide \{[^}]*visibility: hidden/s);
  assert.doesNotMatch(css, /\.tel-clavier-materiel \.tel-affichage\[hidden\]/);
  assert.doesNotMatch(css, /\.tel-suggere-confiance \.tel-suggere-detail \{ flex-wrap: wrap/);
  assert.match(css, /\.tel-suggere-detail \{[^}]*flex-wrap: nowrap/s);
  assert.match(css, /\.tel-suggere-detail \.tel-numero-ligne \{[^}]*font-variant-numeric: tabular-nums/s);
  assert.doesNotMatch(app, /affichage\.hidden = !numeroCompose/);
  assert.match(app, /ignorerClicApresEffacerLong/);
  assert.match(app, /\[data-effacer-touche\]/);
});

test("routes des contacts : création, fiche et modification", () => {
  assert.equal(hrefContact("nouveau"), "#/membre/messages/telephone/contacts/nouveau");
  assert.equal(hrefContact("ct-louise"), "#/membre/messages/telephone/contacts/ct-louise");
  assert.equal(hrefContact("ct-louise", true), "#/membre/messages/telephone/contacts/ct-louise/modifier");
  assert.equal(etatTelephone("contacts").contactMode, "");
  assert.equal(etatTelephone("contacts", ["nouveau"]).contactMode, "nouveau");
  assert.equal(etatTelephone("contacts", ["nouveau"]).onglet, "contacts");
  assert.equal(etatTelephone("contacts", ["ct-louise"]).contactMode, "fiche");
  assert.equal(etatTelephone("contacts", ["ct-louise"]).contactId, "ct-louise");
  assert.equal(etatTelephone("contacts", ["ct-louise", "modifier"]).contactMode, "modifier");
  assert.equal(etatTelephone("contacts", ["nouveau"]).clavier, false);
  const page = htmlPageTelephone({
    segment: "contacts",
    suite: ["nouveau"],
    formulaire: htmlFormulaireContact(),
    mobile: true,
  });
  assert.match(page, /data-ecran="contact-nouveau"/);
  assert.doesNotMatch(page, /tel-bouton-clavier|tel-onglets|Créer un contact<\/div>/);
  assert.match(page, />Annuler</);
  assert.match(page, />Enregistrer</);
});

test("formulaire de contact : champs, barre Annuler / Enregistrer, gestionnaires écartés", () => {
  const html = htmlFormulaireContact();
  assert.match(html, /<h2 class="titre-deja-en-tete">Créer un contact</);
  assert.match(html, /<label for="contact-prenom">Prénom</);
  assert.match(html, /<label for="contact-nom">Nom</);
  assert.match(html, /<label for="contact-numero">Téléphone</);
  assert.match(html, /<label for="contact-courriel">Courriel</);
  assert.doesNotMatch(html, /Étiquette ou organisme|name="lien"/, "une valeur par champ : l’étiquette et l’organisme sont séparés");
  assert.match(html, /name="etiquette" value="famille"/);
  assert.match(html, /<label for="contact-organisme">Quel organisme \?</);
  assert.match(html, /data-autre-champ hidden/, "l’organisme n’apparaît que pour Intervenant ou Organisme");
  assert.match(html, /Est-ce une personne de confiance \?/);
  assert.match(html, /<div class="assistant-pied">/);
  assert.equal((html.match(/<fieldset class="assistant-etape"/g) || []).length, 4, "quatre questions, une à la fois");
  assert.match(html, /data-action="contact"/);
  assert.match(html, /data-bwignore="true"/);
  assert.match(html, /data-1p-ignore/);
  assert.match(html, /data-lpignore="true"/);
  assert.doesNotMatch(html, /bouton-retour|Retour au téléphone|Ajouter ou retirer/);
  const edition = htmlFormulaireContact({ id: "ct-louise", nom: "Sophie Tremblay", numero: "418 555-0190", confiance: true });
  assert.match(edition, /data-action="modifier-contact"/);
  assert.match(edition, /value="Sophie"/);
  assert.match(edition, /value="Tremblay"/);
  assert.match(edition, /name="confiance" value="oui" checked/);
  assert.match(edition, /href="#\/membre\/messages\/telephone\/contacts\/ct-louise"/);
});

test("fiche de contact : menu Modifier et Supprimer, confirmation, pas de titre en double", () => {
  const contact = { id: "ct-louise", nom: "Sophie Tremblay", numero: "418 555-0190", confiance: true };
  const html = htmlFicheContact(contact, { mobile: true });
  assert.match(html, /<h2 class="tel-fiche-nom" id="contact-fiche-nom">Sophie Tremblay<\/h2>/);
  assert.match(html, /data-ouvrir-menu="contact-menu"/);
  assert.match(html, /<span>Appeler<\/span>/);
  assert.match(html, /<span>Texto<\/span>/);
  assert.match(html, /class="tel-fiche-modifier"[^>]*>Modifier</);
  assert.match(html, />Supprimer</);
  assert.match(html, /data-demander-supprimer-contact="ct-louise"/);
  assert.doesNotMatch(html, /Supprimer Sophie Tremblay/);
  const confirm = htmlFicheContact(contact, { mobile: true, confirmerSuppression: true });
  assert.match(confirm, /Supprimer Sophie Tremblay/);
  assert.match(confirm, /data-retirer-contact="ct-louise"/);
  assert.match(confirm, /data-annuler-supprimer-contact/);
  assert.doesNotMatch(htmlFicheContact(null), /tel-avatar/);
});

test("carnet : création, dédoublonnage par numéro ou courriel, modification et suppression", () => {
  const personnes = [{ id: "p1", contacts: [], relais: { organisme: "Démo", confiance: "" } }];
  const premier = ajouterContact(personnes, "p1", { prenom: "Nadia", nomFamille: "Pelletier", numero: "418 555-0101", courriel: "nadia@example.com", lien: "Proche" });
  assert.equal(premier.ok, true);
  assert.equal(premier.cree, true);
  assert.equal(premier.contact.nom, "Nadia Pelletier");
  const doublon = ajouterContact(personnes, "p1", { nom: "Nadia P.", numero: "1 418 555-0101", lien: "Amie" });
  assert.equal(doublon.cree, false);
  assert.equal(doublon.contact.id, premier.contact.id);
  assert.equal(doublon.contact.nom, "Nadia P.");
  assert.equal(doublon.contact.lien, "Amie");
  assert.equal(personnes[0].contacts.length, 1);
  const parCourriel = ajouterContact(personnes, "p1", { nom: "Nadia Pelletier", courriel: "NADIA@example.com" });
  assert.equal(parCourriel.cree, false);
  assert.equal(personnes[0].contacts.length, 1);
  const modif = modifierContact(personnes, "p1", premier.contact.id, { prenom: "Nadia", nomFamille: "Pelletier", numero: "418 555-0101", lien: "Sœur" });
  assert.equal(modif.ok, true);
  assert.equal(modif.contact.nom, "Nadia Pelletier");
  assert.equal(modif.contact.lien, "Sœur");
  synchroniserContactConfiance(personnes[0], { nom: "Nadia Pelletier", joindre: "418 555-0101" });
  personnes[0].relais.confiance = "Nadia Pelletier";
  assert.equal(premier.contact.confiance, true);
  const retrait = retirerContact(personnes, "p1", premier.contact.id);
  assert.equal(retrait.ok, true);
  assert.equal(personnes[0].contacts.length, 0);
  assert.equal(personnes[0].relais.confiance, "");
});
