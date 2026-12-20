import { readFile } from "node:fs/promises";
import { HttpError } from "../../middleware/errors.js";

export function menuRequest(brief, original, errors) {
  return [
    {
      role: "user",
      content: JSON.stringify({
        restaurant: brief.name,
        headline: brief.headline,
        action:
          "Write Dutch HTML. Include one h1 exactly matching headline. Write exactly four consecutive pairs of <dt>dish name</dt><dd>three ingredients separated by commas</dd> inside dl, plain text only, no attributes. No prices or claims. Footer: fictief.",
        courses: brief.courses,
        instruction:
          "Use each course name in dt and only its accompanying ingredients in dd. Keep the order and Dutch spelling.",
        ...(original && {
          preserveMenu: original.match(/<dl>[\s\S]*?<\/dl>/)?.[0],
          feedback: brief.feedback,
        }),
        errors,
      }),
    },
  ];
}

function sun() {
  const rays = Array.from(
    { length: 24 },
    (_, i) =>
      `<path transform="rotate(${i * 15} 40 40)" d="M40 28V${i % 2 ? 11 : 4}"/>`,
  );
  return `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="40" cy="40" r="8"/>${rays.join("")}</svg>`;
}

export async function composeRestaurant(brief, source) {
  const courses = [
    ...source.matchAll(
      /<dt>\s*([^<>]{2,55}?)\s*<\/dt>\s*<dd>\s*([^<>]{4,95}?)\s*<\/dd>/gi,
    ),
  ];
  if (
    courses.length !== 4 ||
    courses.some(([, name, ingredients], i) => {
      const course = brief.courses[i];
      return (
        name.toLowerCase() !== course.name.toLowerCase() ||
        !course.ingredients.every((item) =>
          ingredients.toLowerCase().includes(item),
        )
      );
    }) ||
    !source.includes(`<h1>${brief.headline}</h1>`) ||
    courses.some(([, name, ingredients]) =>
      /[&@€$]|https?:/i.test(name + ingredients),
    )
  )
    throw new HttpError(
      422,
      "Use exact h1 and four distinct plain dt/dd pairs, no attributes, links or currency.",
    );
  const dishes = courses
    .map(([, name, ingredients]) => `<dt>${name}</dt><dd>${ingredients}</dd>`)
    .join("\n");
  const split = brief.headline.split(" ");
  const first = split.splice(0, 3).join(" ");
  const html = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${brief.name} · Seizoenskeuken in Antwerpen</title>
<link rel="stylesheet" href="style.css"><script defer src="app.js"></script></head>
<body id="top">
<header><a class="brand" href="#top">${sun()}${brief.name}</a>
<button aria-expanded="false" aria-controls="nav" data-testid="menu-toggle">Menu</button>
<nav id="nav" data-testid="primary-nav"><a href="#menu">Menukaart</a><a href="#story">Ons verhaal</a><a class="outline" href="#contact">Reserveren</a></nav></header>
<main>
<section class="hero">
<div class="intro"><p class="label">Antwerpen &nbsp;·&nbsp; Seizoenskeuken</p>
<h1>${first} <em>${split.join(" ")}</em></h1>
<p>Van de Noordzee tot de boomgaard. Vier gangen, geserveerd in het hart van Antwerpen.</p>
<a class="cta" href="#contact">Reserveer een tafel <span aria-hidden="true">↗</span></a>
<a class="link" href="#menu">Bekijk het menu</a></div>
<figure><img src="dish.jpg" width="1536" height="1024" alt="Goudgebakken sint-jakobsschelpen met radijs en kruidenolie">${sun()}</figure>
</section>
<section id="menu" class="split"><div><p class="label">Vier gangen</p><h2>Het <em>seizoensmenu</em></h2></div>
<dl>${dishes}</dl></section>
<section id="story">${sun()}<h2>Aan tafel bij <em>${brief.name}</em></h2>
<p>Onze avond begint aan de kust, met het zilte van de sint-jakobsschelp. Daarna komen de volle smaken van het land. Tot slot serveren we peer met vanille en een krokantje van amandel.</p></section>
<section id="contact" class="split"><div><p class="label">Reserveren</p><h2>Een tafel <em>aanvragen</em></h2>
<p>Dit is een fictief restaurant. Je kunt de aanvraag hier uitproberen. We bewaren of versturen je gegevens niet.</p></div>
<form data-testid="contact-form" novalidate>
<label>Naam<input name="name" autocomplete="name" required></label>
<label>E-mailadres<input type="email" name="email" autocomplete="email" required></label>
<label>Gewenste datum, tijd en aantal gasten<textarea name="message" rows="3" required></textarea></label>
<button class="cta" type="submit">Aanvraag controleren <span aria-hidden="true">↗</span></button>
<p role="alert" data-testid="form-error" hidden>Vul alle velden en een geldig e-mailadres in.</p>
<p role="status" data-testid="form-result" hidden>Je aanvraag is ingevuld. Dit is een demonstratie, er is niets verzonden.</p>
</form></section></main>
<footer><a href="#top">${brief.name} ↑</a> <span>Antwerpen · Fictief restaurant</span></footer>
</body></html>`;
  const asset = (name) => readFile(new URL(name, import.meta.url), "utf8");
  const css = await asset("style.css");
  return [
    { path: "index.html", content: html },
    {
      path: "style.css",
      content: brief.mobileMenuSize
        ? css +
          "\n@media(max-width:760px){#menu dd{font-size:18px;line-height:1.6}#menu dt{margin-top:30px}}"
        : css,
    },
    { path: "app.js", content: await asset("app.js") },
  ];
}
