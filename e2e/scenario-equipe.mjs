// Les parcours de ces tests supposent l’accès limité de l’équipe d’accompagnement chez Mathieu.
// La démo donne maintenant un accès complet à l’intervenante connectée : on sert donc le scénario
// avec l’accès de la Maison des Berges ramené à l’équipe, sans toucher au fichier.
import { readFileSync } from "node:fs";

export async function servirScenarioEquipe(contexte) {
  const scenario = JSON.parse(readFileSync(new URL("../data/scenario.json", import.meta.url), "utf8"));
  for (const personne of scenario.personnes) {
    personne.acces = (personne.acces || []).filter((acces) => !/^acces-berges-(aicha|noemie|jeanmarc)$/.test(acces.id));
    for (const acces of personne.acces) {
      if (acces.id === "acces-berges" && acces.equipeSoins) {
        delete acces.complet;
        delete acces.elements;
        acces.portee = "Documents choisis un à un et suivi administratif.";
      }
    }
  }
  await contexte.route("**/data/scenario.json*", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(scenario) }));
}
