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

test("concept review fixes brand and content, requires layout recognition and restores all sources on rejection", async (t) => {
  const { reviewDesign } = await import("../src/production/design/reviewer.js");
  const { mkdtemp, mkdir, readFile, writeFile, rm } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const root = await mkdtemp(tmpdir() + "/concept-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(root + "/src");
  await mkdir(root + "/qa");
  const brief = designBrief(input);
  const old = JSON.stringify({ ...direction, ...copy });
  const read = (name) => readFile(root + "/src/" + name, "utf8");
  const sheet = root + "/qa/review.jpg";
  for (const [swap, columns, selected, mode] of [
    [false, "B", false, "position"],
    [true, "A", false, "wrong-layout"],
    [false, "B", false, "limit"],
    [true, "A", false, "same"],
    [false, "A", false],
    [true, "unknown", false],
    [true, "A", true],
    [false, "B", true],
  ]) {
    await writeFile(sheet, "before");
    const crop = root + "/qa/concept.jpg";
    await writeFile(crop, "baseline crop");
    let comparisons = 0;
    for (const [name, value] of Object.entries({
      "design.json": old,
      "index.html": "old html",
      "style.css": "old css",
    }))
      await writeFile(root + "/src/" + name, value);
    const qa = await reviewDesign(
      root,
      { passed: true, serviceLayout: "rows" },
      async (_, review) => {
        const proposed = !!review.schema.properties.change;
        const reverse = !proposed && comparisons++ === 1;
        if (!proposed)
          assert.deepEqual(
            review.images.map((b) => b.toString()),
            swap !== reverse ? ["reverse"] : ["forward"],
          );
        if (proposed) {
          assert.deepEqual(review.schema.properties.palette.enum, ["ink"]);
          assert.deepEqual(review.schema.properties.composition.enum, [
            "split",
          ]);
        }
        return {
          content: JSON.stringify({
            observation: "test",
            ...(proposed
              ? {
                  ...direction,
                  composition: "split",
                  services: "columns",
                  change: "concept",
                  intro: "injected",
                }
              : {
                  winner: swap !== (reverse && mode !== "position") ? "A" : "B",
                  columns:
                    reverse && mode !== "wrong-layout"
                      ? swap
                        ? "B"
                        : "A"
                      : columns,
                }),
          }),
        };
      },
      async (prior) => {
        const changed = (await read("design.json")) !== old;
        if (changed) {
          assert.equal(prior.toString(), "baseline crop");
          for (const order of ["forward", "reverse"])
            await writeFile(root + "/qa/" + order + ".jpg", order);
        }
        await writeFile(crop, changed ? "candidate crop" : "baseline crop");
        await writeFile(sheet, changed ? "after" : "before");
        if (changed) {
          assert.equal(JSON.parse(await read("design.json")).intro, copy.intro);
          assert.match(await read("index.html"), /hero split/);
        }
        return {
          passed: true,
          checks: [],
          serviceLayout: changed && mode !== "same" ? "columns" : "rows",
        };
      },
      swap,
      brief,
      mode === "limit" ? 2 : 3,
    );
    assert.equal(comparisons, ["same", "limit"].includes(mode) ? 1 : 2);
    assert.equal(qa.visualReview.selected, selected ? "candidate" : "original");
    assert.equal((await read("design.json")) === old, !selected);
    assert.equal((await read("index.html")) === "old html", !selected);
    assert.equal((await read("style.css")) === "old css", !selected);
  }
});

test("owner palette and photo position constrain both concepts without adding an unrelated photo", async () => {
  const { conceptOptions } =
    await import("../src/production/design/composer.js");
  assert.throws(() => designBrief({ ...input, palette: "url(secret)" }));
  assert.throws(() => designBrief({ ...input, position: "constructor" }));
  const brief = designBrief({ ...input, palette: "moss", position: "beside" });
  const result = await composeDesign(
    brief,
    JSON.stringify({ ...direction, ...copy, image: "floral" }),
  );
  assert.equal(result.design.palette, "moss");
  assert.match(result.files[0].content, /hero left-image/);
  assert.deepEqual(conceptOptions(result.design, brief).composition, [
    "right-image",
  ]);
  const noPhoto = await composeDesign(
    brief,
    JSON.stringify({ ...direction, ...copy }),
  );
  assert.doesNotMatch(noPhoto.files[0].content, /cover.jpg/);
  assert.deepEqual(conceptOptions(noPhoto.design, brief).composition, [
    "split",
  ]);
});

test("desktop service layout uses visible non-overlapping geometry", async () => {
  const { serviceLayout } = await import("../src/production/browser-qa.js");
  const boxes = [0, 1, 2].map((i) => ({
    x: i * 240,
    y: 15,
    width: 220,
    height: 100,
  }));
  assert.equal(serviceLayout(boxes), "columns");
  assert.equal(
    serviceLayout(boxes.map((b, i) => ({ ...b, x: 0, y: i * 110 }))),
    "rows",
  );
  assert.equal(serviceLayout(boxes.slice(1)), "unknown");
  assert.equal(
    serviceLayout(boxes.map((b) => ({ ...b, width: 0 }))),
    "unknown",
  );
  assert.equal(
    serviceLayout(boxes.map((b) => ({ ...b, width: 260 }))),
    "unknown",
  );
});
