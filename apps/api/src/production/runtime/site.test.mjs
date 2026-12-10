import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { validateSite } from "./schema.mjs";
const site = validateSite(JSON.parse(await readFile("src/site.json", "utf8")));
const expected = JSON.parse(await readFile("brief.json", "utf8"));
test("brief identity, CTA and required services are preserved", () => {
  assert.equal(site.brand, expected.brand);
  assert.equal(site.cta, expected.cta);
  assert.deepEqual(
    site.services.map((s) => s.title),
    expected.services,
  );
});
test("all pages have language, viewport, title, H1, local navigation and explicit synthetic disclosure", async () => {
  for (const file of [
    "index.html",
    "diensten.html",
    "contact.html",
    "privacy.html",
  ]) {
    const html = await readFile(`dist/${file}`, "utf8");
    assert.match(html, /lang="nl"/);
    assert.match(html, /name="viewport"/);
    assert.match(html, /<title>[^<]+/);
    assert.equal((html.match(/<h1/g) || []).length, 1);
    assert.match(html, /fictief/i);
    assert.doesNotMatch(
      html,
      /<iframe|<script[^>]+src="https?:|<img[^>]+src="https?:/,
    );
    for (const m of html.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g))
      await access(`dist/${m[1]}`);
  }
});
test("contact clearly states no sending and client implements validation without network or storage", async () => {
  const html = await readFile("dist/contact.html", "utf8"),
    js = await readFile("dist/app.js", "utf8");
  assert.match(html, /verstuurt en bewaart geen gegevens/);
  assert.match(html, /type="email"/);
  assert.match(html, /role="alert"/);
  assert.match(js, /checkValidity/);
  assert.match(js, /preventDefault/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sendBeacon/);
});
test("responsive and keyboard/reduced-motion support exist; illustration is identified as a concept", async () => {
  const css = await readFile("dist/style.css", "utf8"),
    home = await readFile("dist/index.html", "utf8");
  assert.match(css, /max-width:\s*650px/);
  assert.match(css, /focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(home, /Conceptillustratie/);
  assert.match(home, /aria-controls="main-nav"/);
});
