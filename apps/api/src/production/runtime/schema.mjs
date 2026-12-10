const fail = (message) => {
  throw new Error(message);
};
export const siteSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "brand",
    "headline",
    "intro",
    "about",
    "cta",
    "theme",
    "services",
    "faq",
  ],
  properties: {
    brand: { type: "string" },
    headline: { type: "string" },
    intro: { type: "string" },
    about: { type: "string" },
    cta: { type: "string" },
    theme: { type: "string", enum: ["forest", "terracotta", "ink"] },
    services: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "description"],
        properties: {
          title: { type: "string" },
          description: { type: "string" },
        },
      },
    },
    faq: {
      type: "array",
      minItems: 2,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "answer"],
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
        },
      },
    },
  },
};
export function validateSite(site) {
  const fields = [
    "brand",
    "headline",
    "intro",
    "about",
    "cta",
    "theme",
    "services",
    "faq",
  ];
  if (
    !site ||
    typeof site !== "object" ||
    Array.isArray(site) ||
    Object.keys(site).some((k) => !fields.includes(k))
  )
    fail("Unknown site field");
  const text = (value, max) => {
    if (
      typeof value !== "string" ||
      value.trim().length < 2 ||
      value.length > max
    )
      fail(`Text must contain 2–${max} characters`);
  };
  text(site.brand, 80);
  text(site.headline, 140);
  text(site.intro, 350);
  text(site.about, 450);
  text(site.cta, 60);
  if (!["forest", "terracotta", "ink"].includes(site.theme))
    fail("Unknown approved design theme");
  if (!Array.isArray(site.services) || site.services.length !== 3)
    fail("Exactly three services required");
  for (const service of site.services) {
    if (Object.keys(service).some((k) => !["title", "description"].includes(k)))
      fail("Unknown service field");
    text(service.title, 70);
    text(service.description, 250);
  }
  if (!Array.isArray(site.faq) || site.faq.length < 2 || site.faq.length > 3)
    fail("Two or three FAQs required");
  for (const item of site.faq) {
    if (Object.keys(item).some((k) => !["question", "answer"].includes(k)))
      fail("Unknown FAQ field");
    text(item.question, 120);
    text(item.answer, 300);
  }
  if (new Set(site.services.map((s) => s.title.toLowerCase())).size !== 3)
    fail("Service titles must be distinct");
  const texts = [
    ["headline", site.headline],
    ["intro", site.intro],
    ["about", site.about],
    ["cta", site.cta],
    ...site.services.flatMap((s, i) => [
      [`services.${i}.title`, s.title],
      [`services.${i}.description`, s.description],
    ]),
    ...site.faq.flatMap((q, i) => [
      [`faq.${i}.question`, q.question],
      [`faq.${i}.answer`, q.answer],
    ]),
  ];
  for (const [field, copy] of texts) {
    if (
      /\d|[€$£%]|gratis|kosteloos|geen kosten|gegarandeerd|garantie|binnen\s+(?:een|twee|drie|vier|vijf)\s+(?:uur|dagen|weken)/i.test(
        copy,
      )
    )
      fail(
        `Unapproved numeric, price, deadline or guarantee claim in ${field}. Rewrite this field without numbers or promises. Discuss scope, timing and costs after consultation.`,
      );
  }
  return site;
}
