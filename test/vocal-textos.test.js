/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Messages vocaux dans Textos : fil de l’appelant, transcription, lien profond. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { htmlMessagerie } from "../js/ecrans.js";
import { htmlMessagerieVocale, hrefBoiteVocale } from "../js/telephone.js";
import {
  CLE_STOCKAGE,
  VERSION_STOCKAGE,
  lirePersonnes,
  personnesInitiales,
} from "../js/store.js";
import {
  GENRE_VOCAL,
  apercuTexto,
  assurerTextosVocaux,
  libelleMessageVocal,
  messageDepuisVocal,
} from "../js/vocal-textos.js";

const scenario = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));

test("chaque message vocal du scénario a sa transcription et son texto dans le fil de l’appelant", () => {
  const mathieu = scenario.personnes.find((p) => p.id === "mathieu");
  assert.equal(mathieu.vocaux.length, 4);
  assert.ok(mathieu.vocaux.every((vocal) => String(vocal.texte || "").trim().length > 20));
  for (const vocal of mathieu.vocaux) {
    const texte = mathieu.conversations
      .flatMap((conversation) => conversation.messages || [])
      .find((message) => message.vocalId === vocal.id);
    assert.ok(texte, `texto manquant pour ${vocal.id}`);
    assert.equal(texte.genre, GENRE_VOCAL);
    assert.equal(texte.texte, vocal.texte);
    assert.equal(texte.duree, vocal.duree);
    assert.equal(texte.lu, vocal.lu);
    assert.equal(texte.lien.href, hrefBoiteVocale(vocal.id));
    assert.equal(texte.lien.libelle, "Écouter");
  }
  const samira = mathieu.conversations.find((c) => c.id === "conv-suivi");
  assert.ok(samira.messages.some((m) => m.vocalId === "vocal-samira"));
  const clinique = mathieu.conversations.find((c) => c.nom === "Clinique de proximité");
  assert.equal(clinique.messages[0].vocalId, "vocal-clinique");
  const inconnu = mathieu.conversations.find((c) => c.numero === "418 555-0164");
  assert.equal(inconnu.nom, "418 555-0164");
});

test("assurerTextosVocaux est idempotent et crée le fil à partir du numéro", () => {
  const personne = {
    vocaux: [
      { id: "v1", de: "Samira Nguyen", numero: "418 555-0108", duree: "0 min 12", date: "2026-12-03", heure: "09:00", lu: false, texte: "Salut [[Mathieu]]." },
    ],
    conversations: [{ id: "conv-suivi", nom: "Samira Nguyen", numero: "418 555-0108", messages: [] }],
  };
  assurerTextosVocaux(personne);
  assurerTextosVocaux(personne);
  assert.equal(personne.conversations.length, 1);
  assert.equal(personne.conversations[0].messages.length, 1);
  assert.equal(personne.conversations[0].messages[0].id, "texto-v1");
  assert.match(apercuTexto(personne.conversations[0].messages[0]), /Message vocal, 0\u00a0min 12/);
  assert.match(libelleMessageVocal("0 min 12"), /0\u00a0min 12/);
});

test("une visite en version 15 reçoit les textos vocaux, sans perdre le reste", () => {
  assert.equal(VERSION_STOCKAGE, 16);
  const anciennes = structuredClone(scenario.personnes);
  for (const personne of anciennes) {
    personne.conversations = (personne.conversations || []).map((conversation) => ({
      ...conversation,
      messages: (conversation.messages || []).filter((message) => message.genre !== "vocal"),
    }));
    personne.conversations = personne.conversations.filter((conversation) => !String(conversation.id).startsWith("conv-vocal-"));
  }
  const mathieuAvant = anciennes.find((p) => p.id === "mathieu");
  assert.equal(mathieuAvant.conversations.length, 5);
  assert.equal(mathieuAvant.conversations.flatMap((c) => c.messages).some((m) => m.genre === "vocal"), false);
  const note = { id: "note-gardee", date: scenario.aujourdhui, texte: "gardée" };
  mathieuAvant.notes.push(note);
  const memoire = new Map([[CLE_STOCKAGE, JSON.stringify({ version: 15, ancre: scenario.aujourdhui, personnes: anciennes })]]);
  const stockage = { getItem: (cle) => memoire.get(cle) ?? null, setItem: (cle, v) => memoire.set(cle, v) };
  const lues = lirePersonnes(scenario, stockage);
  const mathieu = lues.find((p) => p.id === "mathieu");
  assert.ok(mathieu.notes.some((n) => n.id === "note-gardee"));
  assert.equal(mathieu.vocaux.length, 4);
  assert.equal(mathieu.conversations.flatMap((c) => c.messages).filter((m) => m.genre === "vocal").length, 4);
  const personnes = personnesInitiales(scenario);
  assert.equal(personnes.find((p) => p.id === "mathieu").conversations.filter((c) => c.messages.some((m) => m.genre === "vocal")).length, 4);
});

test("le fil Textos montre la transcription et le bouton Écouter, sans phrase explicative", () => {
  const mathieu = structuredClone(scenario.personnes.find((p) => p.id === "mathieu"));
  const html = htmlMessagerie(mathieu, { id: "conv-suivi", contacts: mathieu.contacts, mobile: true });
  assert.match(html, /data-vocal-texto="vocal-samira"/);
  assert.match(html, /class="bulle-vocale-ecouter"/);
  assert.match(html, /href="#\/membre\/messages\/telephone\/boite-vocale\/vocal-samira"/);
  assert.match(html, />Écouter</);
  assert.match(html, /Message vocal, 0\u00a0min\u00a051|Message vocal, 0\u00a0min 51/);
  assert.match(html, /Maison des Berges/);
  assert.match(html, /<mark class="mot-incertain"/);
  assert.doesNotMatch(html, /Les messages vocaux arrivent aussi/);
  assert.doesNotMatch(html, /Cliquez pour écouter/);
});

test("le lien profond ouvre ce message précis, lecteur prêt, les autres restent repliés", () => {
  const vocaux = scenario.personnes[0].vocaux;
  const html = htmlMessagerieVocale(vocaux, { mobile: true, vocalOuvert: "vocal-atelier" });
  assert.match(html, /data-vocal="vocal-atelier"[^>]*class="[^"]*tel-vocal-cible|class="tel-vocal[^\"]*tel-vocal-cible" data-vocal="vocal-atelier"|data-vocal="vocal-atelier"/);
  assert.match(html, /id="vocal-corps-vocal-atelier"(?! hidden)/);
  assert.match(html, /data-deplier-vocal="vocal-atelier"[^>]*data-ouvert="true"|data-ouvert="true"[^>]*data-deplier-vocal="vocal-atelier"|aria-expanded="true"[^>]*aria-controls="vocal-corps-vocal-atelier"/);
  const replies = html.match(/class="tel-vocal-corps"[^>]* hidden/g) || [];
  assert.equal(replies.length, vocaux.length - 1);
  const cible = htmlMessagerieVocale(vocaux, { mobile: true, vocalOuvert: "vocal-samira" });
  assert.doesNotMatch(cible, /id="vocal-corps-vocal-samira" hidden/);
  assert.match(cible, /id="vocal-corps-vocal-clinique" hidden/);
  assert.equal(hrefBoiteVocale("vocal-samira"), "#/membre/messages/telephone/boite-vocale/vocal-samira");
});

test("messageDepuisVocal reprend l’état lu et la durée", () => {
  const message = messageDepuisVocal({
    id: "vocal-x",
    de: "Samira Nguyen",
    numero: "418 555-0108",
    duree: "0 min 51",
    date: "2026-12-03",
    heure: "09:40",
    lu: true,
    texte: "Salut.",
  });
  assert.equal(message.lu, true);
  assert.equal(message.duree, "0 min 51");
  assert.equal(message.lien.href, "#/membre/messages/telephone/boite-vocale/vocal-x");
});
