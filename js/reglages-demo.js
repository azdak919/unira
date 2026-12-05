/* Démo Unira — AGPL-3.0-or-later. Copyright (C) 2026 Charles Tison.
   Lecture des réglages de démonstration et masquage des modules. */

export function reglagesDemoParDefaut() {
  return {
    messagerie: true,
    documents: true,
    demandes: true,
    formulaires: true,
    bandeauActif: false,
    bandeauTexte: "",
  };
}

export function normaliserReglagesPublics(data) {
  const source = data && typeof data === "object" ? data : {};
  const modules = source.modules && typeof source.modules === "object" ? source.modules : {};
  const texte = String(source.bandeauTexte ?? "").trim().slice(0, 180);
  const base = reglagesDemoParDefaut();
  return {
    messagerie: modules.messagerie !== false && base.messagerie,
    documents: modules.documents !== false,
    demandes: modules.demandes !== false,
    formulaires: modules.formulaires !== false,
    bandeauActif: source.bandeauActif === true && texte.length > 0,
    bandeauTexte: texte,
  };
}

export function navigationVisible(entrees, reglages) {
  const actif = reglages || reglagesDemoParDefaut();
  return (entrees || []).filter(([vue]) => {
    if ((vue === "messages" || vue === "courriel" || vue === "textos" || vue === "telephone") && !actif.messagerie) return false;
    if (vue === "acces" && !actif.demandes) return false;
    return true;
  });
}

export function ongletsPapiersVisibles(onglets, reglages) {
  const actif = reglages || reglagesDemoParDefaut();
  return (onglets || []).filter((onglet) => {
    if (onglet.id === "documents" && !actif.documents) return false;
    if (onglet.id === "formulaires" && !actif.formulaires) return false;
    return true;
  });
}

export function avisModule(vue, reglages) {
  const actif = reglages || reglagesDemoParDefaut();
  if (vue === "messages" && !actif.messagerie) return "La messagerie est masquée pour cette démonstration.";
  if (vue === "acces" && !actif.demandes) return "Les demandes d’accès sont masquées pour cette démonstration.";
  return "";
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
