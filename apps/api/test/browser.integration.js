import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { inspectWebsite } from "../src/production/browser-qa.js";
test("platform Chromium QA independently validates interaction, screenshots and exact brief; catches wrong headline and changed automation price", async (t) => {
  const directory = path.join(
    process.cwd(),
    ".local/browser-test-" + randomUUID(),
  );
  await mkdir(directory, { recursive: true });
  t.after(() => rm(directory, { recursive: true, force: true }));
  const calculator = `
    <label>Service<select data-testid="quote-service"><option>website</option><option>automation</option></select></label>
    <label>Units<input data-testid="quote-units" type="number"></label>
    <label>Support<input data-testid="quote-support" type="checkbox"></label>
    <button data-testid="quote-calculate">Calculate</button>
    <output data-testid="quote-total"></output>`;
  const html =
    '<!doctype html><html lang="nl"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="app.js" defer></script></head><body><h1>Fixture title</h1><p>Fictief testproject</p><button data-testid="menu-toggle" aria-expanded="false">Menu</button><nav data-testid="primary-nav"><a href="#services">Services</a><a href="#about">About</a><a href="#contact">Contact</a></nav><section id="services"></section><section id="about"></section><section id="contact"><form data-testid="contact-form" novalidate><label>Name<input name="name" required></label><label>Email<input name="email" type="email" required></label><label>Message<textarea name="message" required></textarea></label><button type="submit">Test</button></form><p data-testid="form-error" hidden>Error</p><p data-testid="form-result" hidden>Niets verzonden</p></section>' +
    calculator +
    "</body></html>";
  let js = `document.querySelector('[data-testid="menu-toggle"]').onclick=e=>e.currentTarget.setAttribute('aria-expanded','true');document.querySelector('form').onsubmit=e=>{e.preventDefault();const valid=e.currentTarget.checkValidity();document.querySelector('[data-testid="form-error"]').hidden=valid;document.querySelector('[data-testid="form-result"]').hidden=!valid};`;
  js += `
    const field = name => document.querySelector('[data-testid="quote-' + name + '"]');
    field("calculate").onclick = () => {
      const rate = field("service").value === "website" ? 900 : 950;
      const price = rate * Number(field("units").value) + (field("support").checked ? 120 : 0);
      field("total").textContent = "€ " + price.toLocaleString("nl-BE", {minimumFractionDigits:2});
    };`;
  const server = http.createServer((req, res) => {
    res.setHeader(
      "content-type",
      req.url.endsWith("app.js") ? "text/javascript" : "text/html",
    );
    res.end(req.url.endsWith("app.js") ? js : html);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/fixture/index.html`,
    brief = {
      headline: "Fixture title",
      quoteBase: 900,
      sections: ["services", "about", "contact"],
    };
  const good = await inspectWebsite(url, directory, brief);
  assert.equal(good.passed, true, JSON.stringify(good.failures));
  assert.equal(good.screenshots.length, 2);
  assert.equal(
    good.checks.filter((c) => c.name.startsWith("quote-")).length,
    8,
  );
  js = js
    .replace("hidden=valid", "hidden=false")
    .replace("900 : 950", "900 : 900");
  const wrong = await inspectWebsite(url, directory, {
    ...brief,
    headline: "Wrong",
  });
  assert.equal(wrong.passed, false);
  assert.equal(
    wrong.failures.filter((f) => f.name.startsWith("quote-automation")).length,
    4,
  );
  assert.ok(!wrong.failures.some((f) => f.name.startsWith("quote-website")));
  assert.ok(wrong.failures.some((f) => f.name === "stale-form-error"));
  assert.ok(wrong.failures.some((f) => f.name === "brief-headline"));
});

test("free HTML has no prescribed hero selector and rejects mobile-only clipping or missing copy", async (t) => {
  const { freeBrief, freeSource } =
    await import("../src/production/design/free.js");
  const { readFile } = await import("node:fs/promises");
  const dir = path.join(process.cwd(), ".local/browser-test-" + randomUUID());
  await mkdir(dir, { recursive: true });
  t.after(() => rm(dir, { recursive: true, force: true }));
  const brief = {
    ...freeBrief({
      name: "Vonk",
      industry: "Glas",
      headline: "Licht in huis",
      services: ["A", "B", "C"],
      style: "strak",
      copy: { intro: "Breng je eigen ontwerp." },
    }),
    visualReview: true,
  };
  const html = freeSource(
    brief,
    "index.html",
    '<header>Vonk [[NAV]]</header><main><h1>Licht in huis</h1><a href="#contact">Schrijf ons</a><p>Breng je eigen ontwerp.</p><div id="services">A B C</div><aside id="story">Het atelier</aside><section id="contact">[[FORM]]</section></main>',
  );
  const js = await readFile(
    new URL("../src/production/restaurant/app.js", import.meta.url),
  );
  let css = freeSource(
    brief,
    "style.css",
    "body{font:16px Arial}label{display:block}input,textarea{font:inherit}",
  );
  const server = http.createServer((req, res) => {
    if (req.url.endsWith(".js"))
      return res
        .writeHead(200, { "content-type": "application/javascript" })
        .end(js);
    if (req.url.endsWith(".css"))
      return res.writeHead(200, { "content-type": "text/css" }).end(css);
    res.writeHead(200, { "content-type": "text/html" }).end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/index.html";
  const good = await inspectWebsite(url, dir, brief);
  assert.equal(good.passed, true, JSON.stringify(good.failures));
  assert.equal(good.checks.filter((f) => f.name === "free-layout").length, 4);
  assert.ok((await readFile(path.join(dir, "qa/review.jpg"))).length > 1000);
  const { freeCorrections } =
    await import("../src/production/design/free-quality.js");
  css +=
    "@media(max-width:400px){h1{overflow-wrap:anywhere;width:84px;font-size:56px;color:#fafa00}}";
  const broken = await inspectWebsite(url, dir, brief);
  assert.ok(
    broken.failures.some(
      (f) => f.detail?.wrap?.word === "Licht" && f.detail.contrast.length,
    ),
  );
  css += freeCorrections(broken.failures);
  const repaired = await inspectWebsite(url, dir, brief);
  assert.equal(repaired.passed, true, JSON.stringify(repaired.failures));
  css += "@media(max-width:330px){h1{width:600px}}";
  const bad = await inspectWebsite(url, dir, {
    ...brief,
    copy: { intro: "Something else" },
  });
  assert.ok(bad.failures.some((f) => f.name === "free-copy"));
  assert.ok(
    bad.failures.some(
      (f) =>
        f.name === "free-layout" && f.detail.width === 320 && f.detail.overflow,
    ),
  );
});
