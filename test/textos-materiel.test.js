/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Textos et clavier téléphonique sur petit écran : balisage Material, bureau inchangé, garde-fous de style. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import scenario from "../data/scenario.json" with { type: "json" };
import { htmlMessagerie } from "../js/ecrans.js";
import { htmlClavierTelephone } from "../js/telephone.js";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const css = lire("css/unira.css");
const app = lire("js/app.js");
const membre = structuredClone(scenario.personnes.find((personne) => personne.id === scenario.membreDemo));
const contacts = membre.contacts;
const conversationsNonLues = () => {
  const copie = structuredClone(membre);
  copie.conversations[0].messages.push({ id: "m-nl", de: "entrant", texte: "Nouveau", date: "2026-12-05", heure: "09:00", lu: false });
  return copie;
};

test("liste, petit écran : liste à plat, bouton « Nouveau » flottant, pastille des non lus, plus de gros bouton", () => {
  const html = htmlMessagerie(conversationsNonLues(), { id: null, nouveau: null, contacts, mobile: true });
  assert.match(html, /<md-list class="tel-md-liste msg-liste" aria-label="Conversations">/);
  assert.equal((html.match(/<md-list-item type="link" href="#\/membre\/messages\/textos\/[^"]+"/g) || []).length, membre.conversations.length);
  assert.match(html, /<md-fab class="msg-bouton-nouveau" data-libelle="Nouveau" variant="primary" label="Nouveau" aria-label="Nouveau message" data-nouveau-texto>/);
  assert.match(html, /<div class="tel-fin" aria-hidden="true"><\/div>/, "réserve de fin de liste sous le bouton");
  assert.match(html, /<span class="msg-pastille-non-lu">\d<span class="sr-only"> non lus?<\/span><\/span>/);
  assert.match(html, /class="tel-item msg-conversation-item non-lu"/);
  assert.doesNotMatch(html, /conversations-colonne|messagerie-outils|class="btn primary"/, "ni carte, ni gros bouton en haut");
  assert.match(html, /^<div class="messagerie-cadre messagerie-materiel"/, "le masquage des captures couvre toujours la zone");
});

test("nouveau message, petit écran : « À » à pastille, contacts en liste, saisie ancrée, envoi inactif au départ", () => {
  const html = htmlMessagerie(membre, { id: null, nouveau: { contactId: "" }, contacts, mobile: true });
  assert.match(html, /<form class="nouveau-texte msg-materiel msg-nouveau" data-action="texto-nouveau"/);
  assert.match(html, /<md-chip-set class="msg-pastilles" aria-label="Destinataire" hidden><\/md-chip-set>/);
  assert.equal((html.match(/<md-list-item type="button" class="tel-item msg-contact"/g) || []).length, contacts.length);
  assert.match(html, /name="destinataire"[^>]*placeholder="Nom ou numéro"/);
  assert.match(html, /<md-filled-icon-button class="msg-envoyer" type="submit" aria-label="Envoyer" disabled>/);
  assert.doesNotMatch(html, /data-fermer-texto|composer-barre|puce-contact/, "ni Annuler, ni Envoyer en haut, ni cartes de contact");
  const choisi = htmlMessagerie(membre, { id: null, nouveau: { contactId: contacts[0].id }, contacts, mobile: true });
  assert.match(choisi, new RegExp(`<md-input-chip class="msg-pastille" label="${contacts[0].nom}"`));
  assert.match(choisi, /name="contact" id="contact-choisi" value="ct-samira"/);
});

test("conversation, petit écran : bulles groupées, saisie en bas, pas de lien Retour en double", () => {
  const html = htmlMessagerie(membre, { id: "conv-suivi", nouveau: null, contacts, mobile: true });
  assert.match(html, /data-vue="fil"/);
  assert.match(html, /<form class="msg-materiel msg-saisie" data-action="texto"/);
  assert.match(html, /<textarea id="texte-message" name="texte"[^>]*placeholder="Message texte"/);
  assert.match(html, /class="bulle( suite)?( avant-suite)? (entrante|sortante)"|class="bulle (entrante|sortante)"/);
  const double = structuredClone(membre);
  double.conversations[0].messages.push({ id: "m-a", de: "sortant", texte: "Un", date: "2026-12-05", heure: "09:00", lu: true }, { id: "m-b", de: "sortant", texte: "Deux", date: "2026-12-05", heure: "09:01", lu: true });
  const groupe = htmlMessagerie(double, { id: "conv-suivi", nouveau: null, contacts, mobile: true });
  assert.match(groupe, /class="bulle avant-suite sortante"[^]*class="bulle suite sortante"/, "deux messages de suite du même interlocuteur sont groupés");
  assert.doesNotMatch(html, /Retour aux messages|fil-entete/);
});

test("bureau : le balisage d’origine ne change pas (aucun composant Material)", () => {
  for (const etat of [{ id: null, nouveau: null, contacts }, { id: null, nouveau: { contactId: "" }, contacts }, { id: "conv-suivi", nouveau: null, contacts }]) {
    const html = htmlMessagerie(membre, etat);
    assert.doesNotMatch(html, /<md-|msg-materiel|messagerie-materiel/);
  }
  const liste = htmlMessagerie(membre, { id: null, nouveau: null, contacts });
  assert.match(liste, /<button type="button" class="btn primary" data-nouveau-texto aria-pressed="false">Nouveau message<\/button>/);
  const nouveau = htmlMessagerie(membre, { id: null, nouveau: { contactId: "" }, contacts });
  assert.match(nouveau, /data-fermer-texto>Annuler<\/button><button class="btn primary" type="submit">Envoyer<\/button>/);
  assert.doesNotMatch(htmlClavierTelephone({}), /<md-|tel-clavier-materiel/);
  assert.match(htmlClavierTelephone({}), /<button type="button" class="tel-appeler" data-appeler-numero>/);
});

test("clavier, petit écran : suggestions, pavé en pilules, effacement et bouton Appeler allongé", () => {
  const html = htmlClavierTelephone({ numero: "418", mobile: true, suggeres: [{ id: "ct-samira", nom: "Samira Nguyen", lien: "Intervenante, Maison des Berges", numero: "418 555-0108" }] });
  assert.match(html, /class="composeur tel-clavier tel-clavier-materiel"/);
  assert.equal((html.match(/class="tel-touche"/g) || []).length, 12);
  assert.equal((html.match(/<md-ripple><\/md-ripple>/g) || []).length, 12);
  assert.match(html, /<h2 class="tel-suggeres-titre" id="tel-suggeres-titre">Suggérés<\/h2>/);
  assert.match(html, /class="tel-suggere"/);
  assert.match(html, /<md-icon-button slot="end" class="tel-suggere-appel" data-composer-numero="418 555-0108"/);
  assert.match(html, /<span class="tel-touche-plus" aria-hidden="true">\+<\/span>/);
  assert.doesNotMatch(html, /tel-masquer/, "la flèche de l’en-tête ferme déjà le clavier");
  assert.match(html, /<md-icon-button class="tel-effacer" data-effacer-touche aria-label="Effacer le dernier chiffre">/);
  assert.match(html, /<md-filled-button class="tel-appel-pilule" data-appeler-numero>/);
  assert.match(html, /<span>Appeler<\/span><\/md-filled-button>/);
  assert.doesNotMatch(html, /<button type="button" class="tel-appeler"/, "le bouton de bureau ne s’invite pas");
  assert.doesNotMatch(html, /tel-appel-vert/);
  assert.match(htmlClavierTelephone({ suspendu: true, mobile: true }), /class="tel-appel-pilule" data-appeler-numero disabled/);
  assert.match(htmlClavierTelephone({ mobile: true, suggeres: [] }), /tel-suggeres-titre"[^>]*hidden/);
});

test("style : tout est limité au petit écran, jetons Material, bouton vert rond, saisie ancrée, clavier virtuel", () => {
  const debut = css.indexOf("Textos et clavier téléphonique, petit écran");
  assert.ok(debut > 0);
  const bloc = css.slice(debut, css.indexOf(".partage-controles { margin-top: 0.5rem;"));
  assert.match(bloc, /@media \(max-width: 47\.99rem\), \(max-height: 31\.99rem\) \{/);
  assert.equal((bloc.match(/@media/g) || []).length, 1, "aucune règle hors du petit écran");
  assert.match(bloc, /\.messagerie-materiel \{ container-type: normal;/, "le conteneur de bureau couperait le bouton fixe");
  assert.match(bloc, /\.msg-bouton-nouveau \{[^}]*position: fixed;[^}]*right: calc\(1rem \+ env\(safe-area-inset-right, 0px\)\);[^}]*bottom: calc\(var\(--tel-bas\) \+ 1rem\)/s);
  assert.match(bloc, /\.msg-saisie \{\s*position: relative;/);
  assert.match(bloc, /--ecran-hauteur: 100dvh/);
  assert.match(bloc, /height: var\(--ecran-hauteur, 100dvh\)/);
  assert.match(bloc, /\.msg-fil \.bulles \{[^}]*overflow: auto/s);
  assert.match(bloc, /\.composeur\.tel-clavier-materiel \{[^}]*justify-content: flex-end/s);
  assert.match(bloc, /padding: 0\.5rem 1rem calc\(1\.25rem \+ var\(--tel-bas\)\)/);
  assert.match(bloc, /clamp\(3\.5rem, 7\.5dvh, 4rem\)/);
  assert.match(bloc, /padding: 0\.5rem 0\.75rem calc\(0\.5rem \+ var\(--tel-bas\)\)/);
  assert.match(bloc, /body\.clavier-ouvert \{ --tel-bas: var\(--clavier-recouvrement, 0px\); \}/);
  assert.match(bloc, /body\.clavier-ouvert \.barre-onglets \{ display: none; \}/);
  assert.match(bloc, /\.tel-appel-pilule \{[^}]*--md-filled-button-container-color: var\(--appel-vert\);[^}]*container-shape: 999px/s);
  assert.match(bloc, /\.tel-clavier-materiel \.tel-touche \{[^}]*border-radius: 999px;[^}]*background: var\(--muted\);/s);
  assert.match(bloc, /\.tel-pave \{[^}]*border-radius: 1\.75rem 1\.75rem 0 0/s);
  assert.match(bloc, /\.tel-suggeres \{[^}]*flex: 1 1 auto/s);
  assert.match(bloc, /\.msg-saisie textarea \{[^}]*border-radius: 1\.5rem;[^}]*font-size: 1rem;/s, "16 px : pas de zoom à la prise de focus");
  assert.match(bloc, /\.msg-materiel \+ \.brouillon-saisie-etat \{ display: none; \}/);
});

test("comportements : titre de l’en-tête, clavier virtuel, Entrée, envoi, pastille, bouton flottant", () => {
  assert.match(app, /function titreMobileTextos\(route\)[\s\S]*"Nouveau message"/);
  assert.match(app, /const titre = titreMobileTextos\(route\) \|\| titreMobileCourriel\(route\) \|\| titreDe\(route\);/);
  assert.match(app, /window\.visualViewport\?\.addEventListener\("resize", majClavierVirtuel\)/);
  assert.match(app, /window\.visualViewport\?\.addEventListener\("scroll", majClavierVirtuel\)/);
  assert.match(app, /"--ecran-hauteur"/);
  assert.match(app, /document\.body\.classList\.toggle\("clavier-ouvert", saisie\)/);
  assert.match(app, /querySelector\("\.msg-fil \.bulles"\)/);
  assert.match(app, /zone\.classList\.contains\("msg-materiel"\)/, "petit écran : Entrée passe à la ligne");
  assert.match(app, /bouton\.disabled = !\(texte && destinataire\)/);
  assert.match(app, /document\.addEventListener\("remove", \(event\) => \{[\s\S]*retirerDestinataire\(\)/);
  assert.match(app, /event\.target\.closest\?\.\("\.msg-envoyer"\)\) event\.preventDefault\(\)/, "le clavier reste ouvert au toucher de l’envoi");
  assert.match(app, /document\.querySelector\("\.tel-bouton-clavier, \.msg-bouton-nouveau"\)/);
  assert.match(lire("index.html"), /interactive-widget=resizes-content/);
  assert.match(app, /function filtrerSuggeres\(/);
  assert.match(app, /plusParAppuiLong/);
});

test("Material Web : puces et ondulation ajoutées au paquet, licences et README à jour", () => {
  const entree = lire("vendor/material-web/entree.js");
  for (const composant of ["chips/chip-set.js", "chips/input-chip.js", "ripple/ripple.js", "button/filled-button.js", "checkbox/checkbox.js", "switch/switch.js", "select/outlined-select.js", "select/select-option.js"]) assert.match(entree, new RegExp(composant.replace("/", "\\/")));
  assert.match(lire("vendor/material-web/README.md"), /md-filled-button/);
  assert.match(lire("THIRD_PARTY.md"), /bouton plein « Appeler »/);
});
