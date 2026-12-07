// Le scénario de la démo donne à l’intervenante connectée un accès complet au dossier de Mathieu.
// Ces tests vérifient d’autres cas (équipe d’accompagnement limitée, consentements à ajouter) :
// ils partent donc du même scénario, avec l’accès de la Maison des Berges ramené à l’équipe.
import scenarioDemo from "../../data/scenario.json" with { type: "json" };

const scenario = structuredClone(scenarioDemo);
for (const personne of scenario.personnes) {
  // Les accès partiels, en attente ou qui expirent bientôt des autres profils sont propres à la démo.
  personne.acces = (personne.acces || []).filter((acces) => !/^acces-berges-(aicha|noemie|jeanmarc)$/.test(acces.id));
  for (const acces of personne.acces || []) {
    if (acces.id === "acces-berges" && acces.equipeSoins) {
      delete acces.complet;
      delete acces.elements;
      acces.portee = "Documents choisis un à un et suivi administratif.";
    }
  }
}

export default scenario;
