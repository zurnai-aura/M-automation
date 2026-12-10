import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
import { validateSite } from "./schema.mjs";
const site = validateSite(JSON.parse(await readFile("src/site.json", "utf8")));
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const mark =
  '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M16 28V12M16 20C3 20 2 9 2 5c12 0 15 6 14 15Zm0-5C15 4 25 2 30 2c0 12-6 15-14 13Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const faq = `<section class="section faq" aria-labelledby="faq-title"><div><p class="eyebrow">Goed om te weten</p><h2 id="faq-title">Een helder begin.</h2><p>Een goed gesprek is de eerste stap naar een plek die bij je past.</p></div><div>${site.faq.map((q) => `<details><summary>${esc(q.question)}<span aria-hidden="true">+</span></summary><p>${esc(q.answer)}</p></details>`).join("")}</div></section>`;
const cards = `<div class="service-grid">${site.services.map((s, i) => `<article class="service-card"><span class="service-no">0${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.description)}</p><a class="text-link" href="contact.html">Vertel ons over je tuin <span aria-hidden="true">↗</span></a></article>`).join("")}</div>`;
const contact = `<section class="section contact-layout"><div><p class="eyebrow">Van eerste idee naar groen</p><h1>Laten we jouw plannen verkennen.</h1><p>Vertel wat je voor ogen hebt. Groot of klein, elk idee mag hier beginnen.</p><div class="contact-note">Werkregio: Leuven en omstreken · fictief proefbedrijf.<br>Geen echt adres, telefoonnummer of klantrelatie.</div></div><form id="contact-form" novalidate><h2>Jouw eerste idee</h2><p class="form-note">Dit proefproject verstuurt en bewaart geen gegevens. Je ziet alleen een lokale samenvatting.</p><label>Naam<input name="name" autocomplete="name" required minlength="2" maxlength="80"></label><label>E-mailadres<input name="email" type="email" autocomplete="email" required maxlength="160"></label><label>Waar droom je van?<textarea name="message" required minlength="10" maxlength="800" rows="4"></textarea></label><p id="form-error" role="alert" hidden></p><button class="button" type="submit">Maak voorbeeld van mijn aanvraag <span aria-hidden="true">↗</span></button><div id="form-result" role="status" hidden></div></form></section>`;
const home = `<section class="hero"><div class="hero-copy"><p class="eyebrow"><span class="little-dot"></span> Groene ideeën, met aandacht gemaakt</p><h1>${esc(site.headline)}</h1><p class="hero-intro">${esc(site.intro)}</p><div class="hero-actions"><a class="button primary-cta" href="contact.html">${esc(site.cta)} <span aria-hidden="true">↗</span></a><a class="text-link" href="#diensten">Ontdek onze aanpak ↓</a></div><p class="quiet">Persoonlijk contact. Een helder plan. Ruimte om te groeien.</p></div><figure class="hero-art"><img src="garden.svg" alt="Illustratie van een rustige tuin met terras, natuurlijke beplanting en een slingerend pad" width="640" height="640"><figcaption>Conceptillustratie — geen uitgevoerde klantrealisatie</figcaption><div class="art-label"><span class="little-dot"></span> Ruimte voor meer buitenleven</div></figure></section><section id="diensten" class="section"><div class="section-top"><div><p class="eyebrow">Voor elke groene ambitie</p><h2>Kleine details.<br>Een wereld van verschil.</h2></div><p>Van een eerste idee tot een doordachte buitenplek. Ontdek waar jouw tuin kan beginnen.</p></div>${cards}</section><section id="werkwijze" class="section process"><div><p class="eyebrow">Samen, stap voor stap</p><h2>Een tuin begint<br>bij jouw verhaal.</h2><p>${esc(site.about)}</p><a class="text-link" href="contact.html">Maak kennis <span aria-hidden="true">↗</span></a></div><ol>${[
  ["Luisteren", "We verkennen jouw wensen, ruimte en verwachtingen."],
  ["Verbeelden", "We brengen een eerste richting en heldere keuzes samen."],
  [
    "Afstemmen",
    "We bespreken wat past, voordat een volgende stap wordt afgesproken.",
  ],
]
  .map(
    ([title, text], i) =>
      `<li><span>0${i + 1}</span><div><h3>${title}</h3><p>${text}</p></div></li>`,
  )
  .join(
    "",
  )}</ol></section>${faq}<section class="closing"><p class="eyebrow">Meer buiten. Meer jezelf.</p><h2>Wat als jouw favoriete plek<br>gewoon buiten ligt?</h2><a class="button pale primary-cta" href="contact.html">${esc(site.cta)} ↗</a></section>`;
const services = `<section class="page-intro"><p class="eyebrow">Onze mogelijkheden</p><h1>Groen dat past<br>bij jouw leven.</h1><p>${esc(site.intro)}</p></section><section class="section">${cards}</section>${faq}<section class="closing compact"><h2>Vertel ons over jouw plannen.</h2><a class="button pale primary-cta" href="contact.html">${esc(site.cta)} ↗</a></section>`;
const privacy =
  '<section class="section legal"><h1>Over dit fictieve proefproject</h1><p>Deze website is gemaakt als interne synthetische productieproef. Het merk, de diensten en illustraties stellen geen werkelijk bedrijf of uitgevoerde projecten voor.</p><h2>Privacy van het proefcontactformulier</h2><p>Het formulier valideert de invoer in je browser en toont een samenvatting op dit apparaat. Er wordt niets verzonden, geen klantdossier aangemaakt en geen browseropslag gebruikt. Vul bij voorkeur uitsluitend fictieve gegevens in.</p><p>Er zijn geen analytics, externe lettertypen, trackingcookies of externe afbeeldingsdiensten aangesloten.</p><h2>Nog niet commercieel opgeleverd</h2><p>Voor echte publicatie moeten onder andere werkelijke bedrijfsgegevens, rechten op inhoud, verwerking van contactaanvragen en de toepasselijke juridische teksten worden vastgesteld en goedgekeurd.</p></section>';
const pages = {
  "index.html": ["Tuinideeën met aandacht", home],
  "diensten.html": ["Onze diensten", services],
  "contact.html": ["Jouw eerste idee", contact],
  "privacy.html": ["Over dit proefproject", privacy],
};
await mkdir("dist", { recursive: true });
for (const [file, [title, body]] of Object.entries(pages)) {
  const html = `<!doctype html><html lang="nl" data-theme="${site.theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(site.intro)}"><title>${esc(title)} · ${esc(site.brand)}</title><link rel="stylesheet" href="style.css"><script type="module" src="app.js"></script></head><body><a class="skip-link" href="#main">Naar inhoud</a><div class="demo-strip">Synthetische productieproef · fictief bedrijf · geen echte aanvragen</div><header class="header"><a class="brand" href="index.html">${mark}<span>${esc(site.brand)}</span></a><button class="menu-toggle" aria-label="Menu openen" aria-expanded="false" aria-controls="main-nav">Menu <span aria-hidden="true">☰</span></button><nav id="main-nav" aria-label="Hoofdnavigatie"><a href="index.html"${file === "index.html" ? ' aria-current="page"' : ""}>Home</a><a href="diensten.html"${file === "diensten.html" ? ' aria-current="page"' : ""}>Diensten</a><a href="index.html#werkwijze">Werkwijze</a><a class="nav-cta" href="contact.html"${file === "contact.html" ? ' aria-current="page"' : ""}>Een eerste idee ↗</a></nav></header><main id="main">${body}</main><footer><div class="footer-top"><a class="brand" href="index.html">${mark}<span>${esc(site.brand)}</span></a><p>Doordachte buitenplekken.<br>Met ruimte voor jouw verhaal.</p><a href="contact.html">Laten we kennismaken ↗</a></div><div class="footer-bottom"><span>© ${new Date().getUTCFullYear()} ${esc(site.brand)} · fictief proefbedrijf</span><a href="privacy.html">Privacy & proefproject</a></div></footer></body></html>`;
  await writeFile(`dist/${file}`, html);
}
for (const file of ["style.css", "app.js", "garden.svg"])
  await copyFile(`runtime/${file}`, `dist/${file}`);
console.log(
  JSON.stringify({
    built: true,
    pages: Object.keys(pages),
    theme: site.theme,
    brand: site.brand,
  }),
);
