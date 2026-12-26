import { test } from "node:test";
import assert from "node:assert/strict";
import {
  freeBrief,
  freeMessages,
  freeSource,
} from "../src/production/design/free.js";
const input = {
  name: "A & B",
  headline: "Werk aan huis",
  industry: "Onderhoud",
  services: ["Dak", "Raam", "Deur"],
  style: "licht",
};
const brief = freeBrief(input);
const body =
  '<header>[[NAV]]</header><main class="new"><h1>Werk aan huis</h1><a href="#contact">Contact</a><section id="services">Dak Raam Deur</section><section id="story">A &amp; B</section><section id="contact">[[FORM]]</section></main>';
test("free mode preserves custom structure and styling with local interactions", () => {
  const html = freeSource(brief, "index.html", body);
  assert.match(html, /main class="new"/);
  assert.match(html, /data-testid="contact-form"/);
  assert.match(html, /A &amp; B/);
  assert.equal(brief.id, "free");
  assert.ok(
    freeSource(brief, "style.css", ".new{display:grid}").startsWith(
      ".new{display:grid}",
    ),
  );
  assert.match(
    freeSource(freeBrief(input, "floral"), "index.html", body + "[[PHOTO]]"),
    /src="cover.jpg"/,
  );
});
test("reject external assets, scripts and control overrides", () => {
  for (const image of ["../floral", "constructor", null])
    assert.throws(() => freeBrief(input, image));
  for (const text of [
    "<script>alert(1)</script>",
    '<img src="//host">',
    "<form></form>",
    "[[NAV]]",
    '<i onclick="x()">',
  ])
    assert.throws(() => freeSource(brief, "index.html", body + text));
  assert.throws(() => freeSource(brief, "app.js", "alert(1)"));
  for (const css of ["body{background:url(//host)}", '@import "x";body{}'])
    assert.throws(() => freeSource(brief, "style.css", css));
});
test("route content and layout repairs to distinct model outputs", () => {
  const context = {};
  const sources = [
    { path: "index.html", missing: true },
    { path: "style.css", missing: true },
  ];
  freeMessages(brief, context, sources, []);
  assert.equal(context.targetFile, "index.html");
  sources[0] = { path: "index.html", content: body };
  context.failures = [{ name: "free-layout" }];
  assert.ok(
    freeMessages(brief, context, sources, [])[0].content.includes("new"),
  );
  assert.equal(context.targetFile, "style.css");
  context.failures = [{ name: "free-copy" }];
  freeMessages(brief, context, sources, []);
  assert.equal(context.targetFile, "index.html");
});
test("missing form marker can be recovered inside contact and late links are refused", () => {
  const result = freeSource(brief, "index.html", body.replace("[[FORM]]", ""));
  assert.equal(result.split("<form ").length, 2);
  assert.match(result, /<section id="contact"><form/);
  assert.throws(() =>
    freeSource(
      brief,
      "index.html",
      body.replace('href="#contact"', 'href="#story"'),
    ),
  );
  assert.throws(() => freeSource(brief, "index.html", body + "[[FORM]]"));
  assert.throws(() =>
    freeSource(brief, "style.css", "a{background:url(cover.jpg)}"),
  );
  assert.match(
    freeSource(
      freeBrief(input, "floral"),
      "style.css",
      "a{background:url(cover.jpg)}",
    ),
    /cover.jpg/,
  );
});
test("approved copy replaces prose while instructions and new price claims are blocked", () => {
  const custom = freeBrief({
    ...input,
    style: "Strak met twee ronde vormen en veel ruimte",
    copy: { story: "Een deur & een raam." },
  });
  const html = freeSource(
    custom,
    "index.html",
    body.replace("A &amp; B", "<p>Voorbeeld</p>"),
  );
  assert.ok(html.includes("Een deur &amp; een raam."));
  assert.throws(() =>
    freeSource(custom, "index.html", body + "<p>Geen extra kosten</p>"),
  );
  assert.throws(() =>
    freeSource(
      custom,
      "index.html",
      body + "<p>Wij werken strak met twee ronde vormen en veel ruimte.</p>",
    ),
  );
});
test("normalizes heading levels and known control wrappers without replacing the model layout", () => {
  const markup = body
    .replace("[[NAV]]", "<h1>A &amp; B</h1><nav>[[NAV]]</nav>")
    .replace("<h1>Werk aan huis</h1>", '<h2 class="display">Werk aan huis</h2>')
    .replace("[[FORM]]", "<form>[[FORM]]</form>");
  const html = freeSource(brief, "index.html", markup);
  assert.match(html, /<strong>A &amp; B<\/strong>/);
  assert.match(html, /<h1 class="display">Werk aan huis<\/h1>/);
  assert.equal(html.split("<form").length, 2);
});
test("binds supplied service copy when all three labels are in order", () => {
  const original = body.replace(
    "Dak Raam Deur",
    "<p>Dak: voorbeeld</p><p>Raam: voorbeeld</p><p>Deur: voorbeeld</p>",
  );
  const html = freeSource(
    freeBrief({ ...input, copy: { secondService: "Wij vervangen glas." } }),
    "index.html",
    original,
  );
  assert.match(html, /<strong>Raam<\/strong> Wij vervangen glas./);
  assert.ok(html.includes("Deur: voorbeeld"));
});
test("free manifests isolate consecutive projects and reject any legacy photo changes", async (t) => {
  const { customManifest, matchesSource } =
    await import("../src/production/custom.js");
  const { mkdtemp, writeFile, mkdir, rm, realpath } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { createHash } = await import("node:crypto");
  const root = await realpath(await mkdtemp(tmpdir() + "/manifest-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const sub of ["qa", "src", "dist"]) await mkdir(root + "/" + sub);
  for (const file of [
    "package.json",
    "README.md",
    "build.mjs",
    "server.mjs",
    "qa/report.json",
    "qa/desktop.png",
    "qa/mobile.png",
    ...["src", "dist"].flatMap((dir) =>
      ["index.html", "style.css", "app.js", "cover.jpg"].map(
        (name) => dir + "/" + name,
      ),
    ),
  ])
    await writeFile(root + "/" + file, "fixture");
  const photo = freeBrief(input, "floral");
  await writeFile(root + "/brief.json", JSON.stringify(photo));
  const first = await customManifest(root);
  assert.deepEqual(await customManifest(root), first);
  const legacy = createHash("sha256")
    .update(JSON.stringify([...first.files, ...first.files.slice(-2)]))
    .digest("hex");
  assert.ok(matchesSource(first, legacy, photo));
  await writeFile(root + "/src/cover.jpg", "different");
  assert.ok(!matchesSource(await customManifest(root), legacy, photo));
  await writeFile(root + "/brief.json", JSON.stringify(brief));
  assert.ok(
    !(await customManifest(root)).files.some((f) =>
      f.path.endsWith("cover.jpg"),
    ),
  );
});
