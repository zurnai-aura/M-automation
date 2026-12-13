import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { inspectWebsite } from "../src/production/browser-qa.js";
test("platform Chromium QA independently validates interaction, screenshots and exact brief; catches wrong headline", async (t) => {
  const directory = path.join(
    process.cwd(),
    ".local/browser-test-" + randomUUID(),
  );
  await mkdir(directory, { recursive: true });
  t.after(() => rm(directory, { recursive: true, force: true }));
  const html =
    '<!doctype html><html lang="nl"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="app.js" defer></script></head><body><h1>Fixture title</h1><p>Fictief testproject</p><button data-testid="menu-toggle" aria-expanded="false">Menu</button><nav data-testid="primary-nav"><a href="#services">Services</a><a href="#about">About</a><a href="#contact">Contact</a></nav><section id="services"></section><section id="about"></section><section id="contact"><form data-testid="contact-form" novalidate><label>Name<input name="name" required></label><label>Email<input name="email" type="email" required></label><label>Message<textarea name="message" required></textarea></label><button type="submit">Test</button></form><p data-testid="form-error" hidden>Error</p><p data-testid="form-result" hidden>Niets verzonden</p></section></body></html>';
  let js = `document.querySelector('[data-testid="menu-toggle"]').onclick=e=>e.currentTarget.setAttribute('aria-expanded','true');document.querySelector('form').onsubmit=e=>{e.preventDefault();const valid=e.currentTarget.checkValidity();document.querySelector('[data-testid="form-error"]').hidden=valid;document.querySelector('[data-testid="form-result"]').hidden=!valid};`;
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
      sections: ["services", "about", "contact"],
    };
  const good = await inspectWebsite(url, directory, brief);
  assert.equal(good.passed, true, JSON.stringify(good.failures));
  assert.equal(good.screenshots.length, 2);
  js = js.replace("hidden=valid", "hidden=false");
  const wrong = await inspectWebsite(url, directory, {
    ...brief,
    headline: "Wrong",
  });
  assert.equal(wrong.passed, false);
  assert.ok(wrong.failures.some((f) => f.name === "stale-form-error"));
  assert.ok(wrong.failures.some((f) => f.name === "brief-headline"));
});
