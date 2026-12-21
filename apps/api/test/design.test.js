import { test } from "node:test";
import assert from "node:assert/strict";
import {
  composeDesign,
  designBrief,
} from "../src/production/design/composer.js";
import {
  correctionCSS,
  designChecks,
} from "../src/production/design/quality.js";

const input = {
  name: "Linde & Co",
  industry: "Atelier",
  style: "Rustig",
  headline: "Ruimte om te maken",
  services: ["Ontwerp", "Onderhoud", "Advies"],
};
const direction = {
  image: "none",
  composition: "panorama",
  type: "sans",
  palette: "ink",
  shape: "square",
  services: "rows",
  first: "story",
  action: "solid",
};
const copy = {
  cta: "Contact",
  intro: "Een atelier voor ontwerp en onderhoud.",
  story: "Onze aanpak begint met je vraag.",
  firstService: "We maken een ontwerp voor je interieur.",
  secondService: "We herstellen de meubels die je al hebt.",
  thirdService: "Samen kiezen we materialen voor je ruimte.",
};

test("design briefs validate fields and model output cannot inject markup or asset paths", async () => {
  assert.throws(() => designBrief({ ...input, services: [] }));
  assert.throws(() => designBrief({ ...input, gateway: "openrouter" }));
  const brief = designBrief(input);
  const design = { ...direction, ...copy };
  await assert.rejects(
    composeDesign(brief, JSON.stringify({ ...design, image: "../secret" })),
  );
  const result = await composeDesign(
    brief,
    JSON.stringify({ ...design, intro: "<script>alert(1)</script>" }),
  );
  assert.match(result.files[0].content, /&lt;script&gt;/);
  assert.doesNotMatch(result.files[0].content, /cover.jpg/);
  assert.match(result.files[0].content, /Linde &amp; Co/);
  await assert.rejects(
    composeDesign(brief, JSON.stringify({ ...copy, palette: "moss" }), design),
  );
  const rewrite = await composeDesign(
    brief,
    JSON.stringify({ ...copy, cta: "Vraag advies" }),
    design,
  );
  assert.equal(rewrite.design.palette, "ink");
  assert.equal(rewrite.design.cta, "Vraag advies");
});

test("design repair selects CSS only for measured failures", () => {
  const failures = [];
  designChecks(
    {
      contrast: 2,
      lines: 4,
      smallestTarget: 44,
      photo: true,
      width: 390,
      actionBottom: 460,
      overflow: false,
    },
    (name, ok) => {
      if (!ok) failures.push({ name });
    },
  );
  const css = correctionCSS(failures);
  assert.match(css, /background:var\(--ink\)/);
  assert.match(css, /font-size/);
  assert.doesNotMatch(css, /min-height/);
  assert.equal(correctionCSS([{ name: "design-photo" }]), "");
});

test("owner copy survives rewrites and measured heading sizes become viewport rules", async () => {
  const brief = designBrief({
    ...input,
    copy: { intro: "Eigen introductie & uitleg." },
  });
  const result = await composeDesign(brief, JSON.stringify(copy), {
    ...direction,
    ...copy,
  });
  assert.equal(result.design.intro, brief.copy.intro);
  assert.match(result.files[0].content, /Eigen introductie &amp; uitleg/);
  const css = correctionCSS([
    { name: "design-heading", detail: { width: 320, value: { fit: 30 } } },
  ]);
  assert.match(css, /max-width:320px/);
  assert.match(css, /30px/);
});

test("visual review restores and retests the original on ties or broken candidates", async (t) => {
  const { reviewDesign } = await import("../src/production/design/reviewer.js");
  const { mkdtemp, mkdir, readFile, writeFile, rm } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const root = await mkdtemp(tmpdir() + "/visual-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(root + "/qa");
  await mkdir(root + "/src");
  for (const [winner, broken, selected, swap = false] of [
    ["tie", false, "original"],
    ["A", true, "original"],
    ["B", false, "candidate"],
    ["A", false, "candidate", true],
    ["B", false, "original", true],
  ]) {
    const css = root + "/src/style.css",
      sheet = root + "/qa/review.jpg";
    await writeFile(css, "original");
    await writeFile(sheet, "before");
    await writeFile(root + "/qa/action.jpg", "before");
    let runs = 0,
      calls = 0;
    const result = await reviewDesign(
      root,
      { passed: true, buttonSizes: [{ width: 160 }] },
      async (_, review) => {
        calls++;
        assert.equal(review.images.length, calls);
        if (calls === 2)
          assert.equal(review.images[0].toString(), swap ? "after" : "before");
        return {
          content: JSON.stringify({
            observation: "test",
            change: "strongerAction",
            winner,
          }),
        };
      },
      async () => {
        runs++;
        const changed = (await readFile(css, "utf8")) !== "original";
        await writeFile(root + "/qa/action.jpg", changed ? "after" : "before");
        await writeFile(sheet, changed ? "after" : "before");
        return {
          passed: !(changed && broken),
          failures: [],
          buttonSizes: [{ width: 200 }],
        };
      },
      swap,
    );
    if (!broken)
      assert.equal(
        result.visualReview.buttonSizes.A[0].width,
        swap ? 200 : 160,
      );
    assert.equal(result.visualReview.selected, selected);
    assert.equal(runs, selected === "candidate" ? 1 : 2);
    assert.equal(calls, broken ? 1 : 2);
    assert.equal(
      (await readFile(css, "utf8")) === "original",
      selected === "original",
    );
  }
});
