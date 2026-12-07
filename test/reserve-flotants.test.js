import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../css/unira.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const pages = readFileSync(new URL("../functions/lib/pages.js", import.meta.url), "utf8");
const admin = readFileSync(new URL("../functions/lib/admin-page.js", import.meta.url), "utf8");
const licences = readFileSync(new URL("../licences/index.html", import.meta.url), "utf8");

function blocMedia(source, requete, contenant) {
  let recherche = 0;
  const needle = `@media ${requete}`;
  while (recherche < source.length) {
    const debut = source.indexOf(needle, recherche);
    assert.ok(debut >= 0, `média ${requete} introuvable`);
    let i = source.indexOf("{", debut);
    let profondeur = 0;
    for (; i < source.length; i += 1) {
      if (source[i] === "{") profondeur += 1;
      else if (source[i] === "}") {
        profondeur -= 1;
        if (profondeur === 0) {
          const bloc = source.slice(debut, i + 1);
          if (!contenant || bloc.includes(contenant)) return bloc;
          recherche = i + 1;
          break;
        }
      }
    }
  }
  throw new Error(`média ${requete} (${contenant}) non trouvé`);
}

test("la réserve des boutons flottants dégage le bas des pages", () => {
  assert.match(css, /--hauteur-flotants:\s*2\.75rem/);
  assert.match(css, /--marge-flotants:\s*2\.5rem/);
  assert.match(
    css,
    /--reserve-quitter:\s*calc\(var\(--hauteur-flotants\) \+ var\(--marge-flotants\) \+ env\(safe-area-inset-bottom, 0px\)\)/,
  );
  assert.match(css, /html \{[^}]*scroll-padding-bottom:\s*var\(--reserve-quitter\)/);
  assert.match(css, /\.admin-cadre \{[^}]*height:\s*100dvh/);
  assert.match(css, /--degagement-flotants:\s*calc\(var\(--hauteur-flotants\) \+ 0\.75rem \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(css, /\.admin-cadre \{[^}]*scroll-padding-bottom:\s*var\(--degagement-flotants\)/);
  assert.match(css, /#admin-main \{[^}]*padding:[^;]*var\(--degagement-flotants\)/);
  assert.doesNotMatch(css, /#admin-main \{[^}]*padding:[^;]*calc\(var\(--reserve-quitter\) \+ 0\.75rem\)/);
  assert.match(css, /#admin-main \{[^}]*padding:[^;]*var\(--reserve-quitter\)/);
  assert.match(css, /\.admin-sidebar-foot \{[^}]*padding:[^;]*var\(--reserve-quitter\)/);
  assert.doesNotMatch(css, /body:has\(\.admin-cadre\) \{[^}]*padding-bottom:\s*var\(--reserve-quitter\)/);
  assert.doesNotMatch(css, /height:\s*calc\(100dvh - var\(--reserve-quitter\)\)/);
  const bureauMessages = blocMedia(css, "(min-width: 48rem)", "body[data-ecran=\"messages\"] #admin-main");
  assert.match(bureauMessages, /body\[data-ecran="messages"\] #admin-main \{[^}]*padding-bottom:\s*0\.75rem/);
  assert.doesNotMatch(bureauMessages, /body\[data-ecran="messages"\] #admin-main \{[^}]*padding-bottom:\s*var\(--reserve-quitter\)/);

  for (const [nom, source] of [
    ["connexion", pages],
    ["administration", admin],
    ["licences", licences],
  ]) {
    assert.match(source, /--reserve-quitter:\s*calc\([^;]*env\(safe-area-inset-bottom/, nom);
    assert.match(source, /scroll-padding-bottom:\s*var\(--reserve-quitter\)/, nom);
    assert.match(source, /padding:[^;]*var\(--reserve-quitter\)/, nom);
  }
});

test("sur téléphone, Quitter rapidement et Signaler remplacent Cacher l’écran dans l’en-tête", () => {
  const header = page.slice(page.indexOf("<header"), page.indexOf("</header>"));
  assert.match(header, /class="actions-securite-place"/);
  assert.doesNotMatch(header, /id="quitter-rapidement"/);
  assert.doesNotMatch(header, /id="signaler-bogue"/);
  assert.match(header, /id="quitter"/);
  assert.match(page, /aria-label="Quitter rapidement"/);
  assert.match(page, /<span class="pilule-texte">Quitter rapidement<\/span><span class="pilule-texte-court">Quitter<\/span>/);
  const bouton = page.indexOf('id="quitter-rapidement"');
  const debutMain = page.indexOf("<main");
  assert.ok(bouton > 0 && bouton < debutMain);

  const feuille = page.slice(page.indexOf('id="feuille-plus"'), page.indexOf("</dialog>"));
  assert.match(feuille, /data-relais="quitter"/);
  assert.match(feuille, /Cacher l’écran/);

  const telephone = blocMedia(css, "(max-width: 47.99rem), (max-height: 31.99rem)", "--hauteur-onglets");
  assert.match(telephone, /#quitter, \.admin-header \.outils \{ display: none !important; \}/);
  assert.match(telephone, /\.quitter-rapidement,\s*\.signaler-bogue \{[^}]*bottom:\s*auto/);
  assert.match(telephone, /\.quitter-rapidement,\s*\.signaler-bogue \{[^}]*top:\s*max\(0\.375rem, env\(safe-area-inset-top, 0px\)\)/);
  assert.match(telephone, /\.actions-securite-place \{[^}]*display:\s*block/);
  assert.match(telephone, /\.pilule-texte \{ display: none; \}/);
  assert.match(telephone, /\.pilule-texte-court \{ display: inline; \}/);
  assert.match(telephone, /min-height:\s*2\.75rem/);
  assert.match(telephone, /min-width:\s*2\.75rem/);
  assert.match(telephone, /#titre, #titre\.titre-comme-menu \{[^}]*min-width:\s*0/);
  assert.match(telephone, /text-overflow:\s*ellipsis/);
  assert.match(telephone, /--reserve-quitter:\s*calc\(var\(--hauteur-onglets\) \+ 0\.75rem \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.doesNotMatch(telephone, /\.quitter-rapidement[^}]*bottom:\s*calc\(var\(--hauteur-onglets\)/);
  assert.doesNotMatch(telephone, /\.signaler-bogue[^}]*bottom:\s*calc\(var\(--hauteur-onglets\)/);

  const bureau = css.slice(0, css.indexOf("@media (max-width: 47.99rem), (max-height: 31.99rem)"));
  const premiere = bureau.slice(bureau.indexOf(".quitter-rapidement {"), bureau.indexOf(".quitter-rapidement:hover"));
  assert.match(premiere, /position:\s*fixed/);
  assert.match(premiere, /bottom:/);
  assert.match(css, /\.actions-securite-place \{ display: none; \}/);
  assert.match(css, /\.pilule-texte-court \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 22\.99rem\)/);
});

test("le toast de bureau reste à gauche, loin de Quitter rapidement et des actions à droite", () => {
  const debut = css.indexOf("#toast {");
  const bloc = css.slice(debut, css.indexOf("#toast.visible"));
  assert.match(bloc, /left:\s*1\.25rem/);
  assert.match(bloc, /right:\s*auto/);
  assert.match(bloc, /max-width:\s*min\(24rem, calc\(100vw - 18rem\)\)/);
  assert.doesNotMatch(bloc, /right:\s*1rem/);
  assert.doesNotMatch(bloc, /bottom:\s*calc\(4\.6rem/);
  assert.match(css, /@media \(min-width: 75rem\) \{\s*#toast \{ left: calc\(15\.5rem \+ 1\.5rem\)/);
});
