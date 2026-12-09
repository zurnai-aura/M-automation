export const services = [
  {
    id: "website",
    name: "Website & UX/UI",
    offer: "Afgebakende homepage-/gebruikersflowreview",
    proof: "Website- en gebruikerstaken-reviewplan",
    priceCents: [15000, 45000],
    deliveryHours: [4, 10],
    terms:
      /website|websites|site web|sites web|drupal|ux\b|ui\b|intranet|extranet|webplatform/i,
  },
  {
    id: "automation",
    name: "Procesautomatisering",
    offer: "Proceskaart en één gecontroleerde automatiseringspilot",
    proof: "Proceskaart met acceptatie- en foutscenario’s",
    priceCents: [25000, 75000],
    deliveryHours: [6, 16],
    terms:
      /low.code|automat|workflow|werkstroom|uitleen|reservati|rendez.vous|files d.attente|gestion des rendez|tijdsregistratie/i,
  },
  {
    id: "data",
    name: "Data-analyse",
    offer: "Datakwaliteitsscan op een toegestane beperkte export",
    proof: "Datakwaliteits- en herkomstrapportplan",
    priceCents: [15000, 50000],
    deliveryHours: [4, 12],
    terms:
      /data.processing|data supply|données|datagegevens|meetgegevens|data analysis|databank|data-analy|datanalyse|dataplatform/i,
  },
  {
    id: "feed",
    name: "Productfeed audit & herstel",
    offer: "Audit op aangeleverde productfeed",
    proof: "Feedvalidatieplan en beperkte herstelkaart",
    priceCents: [3900, 14900],
    deliveryHours: [1, 4],
    terms: /productfeed|product feed|productgegevens|sku.niveau/i,
  },
  {
    id: "api",
    name: "API-bewaking",
    offer: "Read-only contractcontrole voor één geautoriseerde API",
    proof: "API-contract- en incidenttestplan",
    priceCents: [15000, 40000],
    deliveryHours: [4, 10],
    terms: /\bapi\b|interface|interoperab|koppeling/i,
  },
  {
    id: "software",
    name: "Maatwerksoftware",
    offer: "Afgebakende technische discovery en één prototypeflow",
    proof: "Prototype- en acceptatieplan",
    priceCents: [30000, 90000],
    deliveryHours: [8, 24],
    terms:
      /software|logiciel|application|toepassing|ontwikkeling|développement/i,
  },
];
export const countries = {
  BE: "BEL",
  NL: "NLD",
  FR: "FRA",
  DE: "DEU",
  LU: "LUX",
  IE: "IRL",
  GB: "GBR",
};
export const languages = { nl: "nld", fr: "fra", en: "eng", de: "deu" };
export function createAcquisitionState() {
  return {
    schemaVersion: 1,
    leads: [],
    runs: [],
    drafts: [],
    suppressions: [],
    timeEntries: [],
  };
}
