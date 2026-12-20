export const productionBriefs = [
  {
    id: "restaurant",
    designKit: "seasonal",
    courses: [
      {
        name: "Sint-jakobsschelp",
        ingredients: ["radijs", "beurre blanc", "bieslookolie"],
      },
      {
        name: "Knolselder",
        ingredients: ["hazelnoot", "wintertruffel", "salie"],
      },
      { name: "Eend", ingredients: ["rode biet", "braam", "jeneverbes"] },
      { name: "Peer", ingredients: ["vanille", "amandel", "karnemelk"] },
    ],
    name: "Maison Serein",
    industry: "Premium fictief restaurant",
    style:
      "Editorial luxury: diep aubergine en ivoor, grote serif typografie, asymmetrische kaart van een degustatiemenu, een originele abstracte illustratie in inline SVG. Veel rust. Geen stockfoto of foto van een echt restaurant.",
    sections: ["menu", "story", "contact"],
    services: ["Seizoensmenu", "Aan tafel", "Ons verhaal"],
    headline: "Een avond om bij stil te staan.",
    revision: {
      mobileMenuSize: 18,
      headline: "Proef het ritme van het seizoen.",
      feedback:
        "Vervang de grote titel exact en maak de menukaart beter leesbaar op mobiel.",
    },
  },
  {
    id: "construction",
    name: "Veldwerk Bouw",
    industry: "Fictieve professionele bouwonderneming",
    style:
      "Architectural and precise: helder blauw, betonwit en grafiet, zware geometrische sans serif, sterke lijnen, technische eigen SVG-tekening, ruime projectkaarten met duidelijke conceptlabels. Geen echte projecten, keurmerken of garanties verzinnen.",
    sections: ["services", "projects", "contact"],
    services: ["Renovatie", "Uitbreiding", "Projectbegeleiding"],
    headline: "Ruimte voor een doordacht plan.",
    revision: {
      revisionFiles: ["index.html"],
      serviceHeadings: true,
      headline: "Sterke plannen. Heldere afspraken.",
      feedback:
        "Vervang de hoofdtitel exact en verbeter de visuele hiërarchie van de diensten.",
    },
  },
  {
    id: "service",
    name: "Forma Flow",
    industry: "Fictieve digitale automatiseringsstudio",
    style:
      "Modern and playful: warm koraal, nachtblauw en zacht perzik, afgeronde modulaire blokken, eigen abstracte SVG-vormen en veel witruimte. De interactieve prijsindicatie is het centrale bewijs van werking.",
    sections: ["services", "quote", "contact"],
    services: ["Websites", "Automatisering", "Onderhoud"],
    headline: "Meer ruimte voor het echte werk.",
    quoteBase: 750,
    revision: {
      revisionFiles: ["index.html", "app.js"],
      headline: "Maak tijd voor wat telt.",
      quoteBase: 900,
      feedback:
        "Wijzig de hoofdtitel exact en verhoog alleen de website-basisprijs in de indicatie naar 900. Controleer dat de berekening meeverandert.",
    },
  },
].map((b) => ({
  ...b,
  synthetic: true,
  language: "nl",
  country: "BE",
  common:
    "Een echt uitvoerbaar maatwerkproject met index.html, style.css en app.js. Geen vaste renderer. Alle tekst en beelden duidelijk fictief/concept; geen testimonials, prestaties of echte contactgegevens. Geen externe assets, fonts, libraries, trackers of API-calls. Contact is een lokale demonstratie, nooit verzending.",
  acceptance:
    'Eén h1 met exact de briefingheadline. Navigatielinks naar alle sectie-IDs. Knop data-testid="menu-toggle" met aria-expanded en aria-controls, nav data-testid="primary-nav". Contactform data-testid="contact-form", input name="name", type=email name="email", textarea name="message", required, validatie via eigen JS met preventDefault en novalidate. Zichtbare foutmelding [data-testid="form-error"] bij leeg formulier; bij geldige fictieve invoer [data-testid="form-result"] met tekst "niets verzonden". Geen andere formulieren.',
  ...(b.quoteBase
    ? {
        quoteAcceptance:
          'Sectie #quote: select [data-testid="quote-service"] met waarden website en automation; number [data-testid="quote-units"] default 1, min 1 max 10; checkbox [data-testid="quote-support"] voegt eenmalig 120 toe; button [data-testid="quote-calculate"]; output [data-testid="quote-total"]. Formule website: quoteBase * units + (support ? 120 : 0). Automation base=950. Benoem dit als fictieve niet-bindende indicatie, geen echte offerte.',
      }
    : {}),
}));
