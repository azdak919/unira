/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lecture des réglages de démonstration et masquage des modules. */

import {
  CLES_MODULE_HERITAGE,
  MODULES_DESACTIVABLES,
  trouverModule,
} from "./modules-app.js";

function defautsModules() {
  const modules = {};
  for (const module of MODULES_DESACTIVABLES) modules[module.id] = true;
  return modules;
}

export function reglagesDemoParDefaut() {
  return {
    ...defautsModules(),
    messagerie: true,
    demandes: true,
    bandeauActif: false,
    bandeauTexte: "",
  };
}

function valeurModule(source, id) {
  if (source[id] === false) return false;
  if (source[id] === true) return true;
  if (id === "acces" && source.demandes === false) return false;
  if (id === "acces" && source.demandes === true) return true;
  if (CLES_MODULE_HERITAGE.messagerie.includes(id) && source.messagerie === false) return false;
  if (CLES_MODULE_HERITAGE.messagerie.includes(id) && source.messagerie === true) return true;
  return true;
}

export function normaliserReglagesPublics(data) {
  const source = data && typeof data === "object" ? data : {};
  const modules = source.modules && typeof source.modules === "object" ? source.modules : {};
  const texte = String(source.bandeauTexte ?? "").trim().slice(0, 180);
  const actifs = defautsModules();
  for (const module of MODULES_DESACTIVABLES) {
    actifs[module.id] = valeurModule(modules, module.id);
  }
  const messagerie = actifs.courriel || actifs.textos || actifs.telephone;
  const demandes = actifs.acces;
  return {
    ...actifs,
    messagerie,
    demandes,
    bandeauActif: source.bandeauActif === true && texte.length > 0,
    bandeauTexte: texte,
  };
}

export function moduleActif(id, reglages) {
  const actif = reglages || reglagesDemoParDefaut();
  if (id === "coffre") id = "documents";
  if (id === "demandes") id = "acces";
  if (id === "accueil" || id === "tableau" || id === "personnes" || id === "notes") return true;
  if (id === "papiers") {
    return Boolean(
      moduleActif("documents", actif)
      || moduleActif("courrier", actif)
      || moduleActif("formulaires", actif),
    );
  }
  if (id === "messages" || id === "messagerie") {
    if (actif.messagerie === false) return false;
    return Boolean(actif.courriel || actif.textos || actif.telephone);
  }
  if (["courriel", "textos", "telephone"].includes(id) && actif.messagerie === false) return false;
  if (id === "acces" && actif.demandes === false) return false;
  if (actif[id] === false) return false;
  return true;
}

export function papiersVisible(reglages, role = "") {
  const enfants = moduleActif("documents", reglages) || moduleActif("courrier", reglages) || moduleActif("formulaires", reglages);
  if (role === "membre") return enfants;
  if (role === "intervenant") return enfants || moduleActif("courriel", reglages);
  return enfants || moduleActif("courriel", reglages);
}

export function vueVisible(vue, reglages, sous = "", role = "") {
  const actif = reglages || reglagesDemoParDefaut();
  if (vue === "accueil" || vue === "tableau" || vue === "personnes") {
    if (vue === "personnes" && sous === "demarches") return moduleActif("demarches", actif);
    return true;
  }
  if (vue === "notes") return true;
  if (vue === "messages") {
    const canal = sous || "courriel";
    if (["courriel", "textos", "telephone"].includes(canal)) return moduleActif(canal, actif);
    return moduleActif("messagerie", actif);
  }
  if (vue === "papiers") {
    if (sous && ["documents", "courrier", "formulaires", "courriel"].includes(sous)) {
      return moduleActif(sous, actif);
    }
    return papiersVisible(actif, role);
  }
  if (vue === "acces") return moduleActif("acces", actif);
  return moduleActif(vue, actif);
}

export function navigationVisible(entrees, reglages) {
  const ids = (entrees || []).map(([vue]) => vue);
  const role = ids.includes("tableau") ? "intervenant" : ids.includes("accueil") ? "membre" : "";
  return (entrees || []).filter(([vue]) => vueVisible(vue, reglages, "", role));
}

export function ongletsPapiersVisibles(onglets, reglages) {
  return (onglets || []).filter((onglet) => moduleActif(onglet.id, reglages));
}

export function avisModule(vue, reglages, sous = "") {
  if (vueVisible(vue, reglages, sous)) return "";
  return "Ce module est masqué.";
}

export function modulesAccesVisibles(ids, reglages) {
  return (ids || []).filter((id) => {
    const cible = id === "coffre" ? "documents" : id;
    return moduleActif(cible, reglages);
  });
}

export async function chargerReglagesDemo(fetchFn, delaiMs = 1500) {
  const controle = new AbortController();
  const minute = setTimeout(() => controle.abort(), delaiMs);
  try {
    const reponse = await fetchFn("/demo/reglages", {
      headers: { Accept: "application/json" },
      signal: controle.signal,
    });
    if (!reponse.ok) return reglagesDemoParDefaut();
    return normaliserReglagesPublics(await reponse.json());
  } catch {
    return reglagesDemoParDefaut();
  } finally {
    clearTimeout(minute);
  }
}

export { trouverModule };
