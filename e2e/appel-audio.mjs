#!/usr/bin/env node
/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Appel et test audio sur un téléphone simulé (Pixel, Chromium) : sonnerie plus longue,
   haut-parleur, déblocage de l’AudioContext, micro factice.
   Nécessite un navigateur et playwright-core (ou playwright). N’est pas lancé par `node --test`.
   Usage : node e2e/appel-audio.mjs */

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

let moteur;
for (const paquet of ["playwright", "playwright-core"]) {
  try { moteur = (await import(paquet)).chromium; if (moteur) break; } catch { /* essai suivant */ }
}
if (!moteur) throw new Error("Playwright est requis pour ce parcours.");

const serveur = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const cible = normalize(join(RACINE, rel));
  if (!cible.startsWith(normalize(RACINE)) || !existsSync(cible)) { res.writeHead(404); return res.end("introuvable"); }
  res.writeHead(200, { "content-type": TYPES[extname(cible)] || "application/octet-stream" });
  res.end(readFileSync(cible));
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const ORIGINE = `http://127.0.0.1:${serveur.address().port}`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find((c) => c && existsSync(c));
const navigateur = await moteur.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});

let echecs = 0;
const verifier = (condition, message) => {
  if (!condition) { echecs += 1; console.log("ÉCHEC", message); } else console.log("ok", message);
};

const journalAudio = () => {
  const journal = window.__uniraJournalAudio = { creations: 0, reprises: 0, oscillateurs: 0, frequences: [], lectures: 0, volumes: [] };
  const envelopper = (Origine, nom) => {
    if (typeof Origine !== "function") return;
    const Fabrique = function (...args) {
      journal.creations += 1;
      const ctx = new Origine(...args);
      const resume = ctx.resume.bind(ctx);
      ctx.resume = (...a) => { journal.reprises += 1; return resume(...a); };
      const creer = ctx.createOscillator.bind(ctx);
      ctx.createOscillator = (...a) => {
        const osc = creer(...a);
        const depart = osc.start.bind(osc);
        osc.start = (...s) => { journal.oscillateurs += 1; return depart(...s); };
        try {
          const cible = osc.frequency;
          let actuelle = cible.value;
          Object.defineProperty(cible, "value", {
            configurable: true,
            get() { return actuelle; },
            set(valeur) { actuelle = valeur; journal.frequences.push(valeur); },
          });
        } catch { /* propriété non redéfinissable */ }
        return osc;
      };
      return ctx;
    };
    Fabrique.prototype = Origine.prototype;
    window[nom] = Fabrique;
  };
  envelopper(window.AudioContext, "AudioContext");
  envelopper(window.webkitAudioContext, "webkitAudioContext");
  const proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
  if (proto && proto.play) {
    const jouer = proto.play;
    proto.play = function (...a) {
      journal.lectures += 1;
      journal.volumes.push(this.volume);
      return jouer.apply(this, a);
    };
    const desc = Object.getOwnPropertyDescriptor(proto, "volume")
      || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(proto), "volume");
    if (desc && desc.set) {
      Object.defineProperty(proto, "volume", {
        configurable: true,
        get() { return desc.get.call(this); },
        set(valeur) { journal.volumes.push(valeur); desc.set.call(this, valeur); },
      });
    }
  }
};

const PIXEL = {
  userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
};

const contexte = await navigateur.newContext({
  ...PIXEL,
  colorScheme: "dark",
  permissions: ["microphone"],
});
const page = await contexte.newPage();
page.on("pageerror", (erreur) => { echecs += 1; console.log("ERREUR DE PAGE", erreur.message); });
await page.addInitScript(journalAudio);
await page.addInitScript((valeur) => localStorage.setItem("unira-theme", valeur), "dark");
await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone/numero`);
await page.waitForSelector("[data-tester-audio]");

// ---------- Test audio (micro + son) ----------
await page.click("[data-tester-audio]");
await page.waitForSelector("#audio-dialogue[open]");
verifier(await page.isVisible("#audio-dialogue"), "la boîte Tester l’audio s’ouvre sur Pixel");
await page.waitForTimeout(400);
const apresClic = await page.evaluate(() => window.__uniraJournalAudio);
verifier(apresClic && (apresClic.reprises >= 1 || apresClic.creations >= 1), `l’AudioContext est créé ou repris au clic (créations ${apresClic?.creations}, reprises ${apresClic?.reprises})`);
verifier(await page.locator("#audio-autoriser").isHidden(), "Réessayer reste masqué quand le micro factice s’ouvre");
const texteJauge = await page.textContent("#audio-niveau-texte");
verifier(/Parlez|Micro ouvert|Ouverture/.test(texteJauge || ""), `la jauge du micro s’affiche (« ${texteJauge} »)`);

await page.click("#audio-son-test");
await page.waitForFunction(() => document.getElementById("audio-son-test")?.getAttribute("aria-pressed") === "true");
verifier(await page.getAttribute("#audio-son-test", "aria-pressed") === "true", "Jouer un son test passe en cours");
const pendantSon = await page.evaluate(() => window.__uniraJournalAudio);
verifier(pendantSon.oscillateurs >= 3, `le son test lance des oscillateurs (${pendantSon.oscillateurs})`);
verifier(pendantSon.frequences.some((f) => f === 523) && pendantSon.frequences.some((f) => f === 784), "le son test joue les trois notes qui montent");
await page.click("#audio-fermer");
await page.waitForFunction(() => {
  const boite = document.getElementById("audio-dialogue");
  const bouton = document.getElementById("audio-son-test");
  return boite && !boite.open && bouton?.getAttribute("aria-pressed") === "false";
});
verifier(await page.getAttribute("#audio-son-test", "aria-pressed") === "false", "fermer la boîte arrête le son test");

// ---------- Appel : sonnerie, haut-parleur, délai de 6 s ----------
await page.goto(`${ORIGINE}/index.html#/membre/messages/telephone/clavier`);
await page.waitForSelector("[data-appeler-numero], .tel-appeler");
for (const touche of "5818495026") await page.click(`[data-touche="${touche}"]`);
await page.click("[data-appeler-numero]");
await page.waitForSelector("#appel-plein[open]");
verifier(await page.locator("[data-appel-etat]").textContent().then((t) => /Appel en cours/.test(t || "")), "l’écran d’appel s’ouvre (Appel en cours)");
await page.waitForTimeout(500);
const pendantAppel = await page.evaluate(() => window.__uniraJournalAudio);
verifier(pendantAppel.frequences.includes(440) && pendantAppel.frequences.includes(480), `la tonalité de retour (440 + 480 Hz) part (fréquences ${pendantAppel.frequences.filter((f) => f === 440 || f === 480).length})`);

const hautAvant = await page.getAttribute("[data-appel-hautparleur]", "aria-pressed");
verifier(hautAvant === "false", "le haut-parleur est éteint au départ");
await page.click("[data-appel-hautparleur]");
await page.waitForFunction(() => {
  const bouton = document.querySelector("[data-appel-hautparleur]");
  const el = [...document.querySelectorAll("audio")].find((a) => a.getAttribute("aria-hidden") === "true");
  return bouton?.getAttribute("aria-pressed") === "true" && el && el.volume === 1;
});
const effet = await page.evaluate(() => {
  const el = [...document.querySelectorAll("audio")].find((a) => a.getAttribute("aria-hidden") === "true");
  return { presse: document.querySelector("[data-appel-hautparleur]")?.getAttribute("aria-pressed"), volume: el?.volume };
});
verifier(effet.presse === "true" && effet.volume === 1, `le haut-parleur est enfoncé et le volume de l’élément passe à 1 (volume ${effet.volume})`);

// À 4 s l’appel échouait ; il doit encore sonner.
await page.waitForTimeout(4000);
const aCinqSecondes = await page.evaluate(() => ({
  phase: document.querySelector(".appel-ecran")?.dataset.phase,
  etat: document.querySelector("[data-appel-etat]")?.textContent || "",
  ouvert: document.getElementById("appel-plein")?.open === true,
}));
verifier(aCinqSecondes.ouvert && aCinqSecondes.phase === "encours" && /Appel en cours/.test(aCinqSecondes.etat), `à ~4,5 s l’appel sonne encore (« ${aCinqSecondes.etat} », phase ${aCinqSecondes.phase})`);

await page.waitForFunction(() => document.querySelector(".appel-ecran")?.dataset.phase === "echoue", { timeout: 4000 });
verifier(await page.locator("[data-appel-etat]").textContent().then((t) => /Appel non abouti/.test(t || "")), "après six secondes, l’appel est non abouti");

await contexte.close();
await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : "Tout est bon.");
process.exit(echecs ? 1 : 0);
