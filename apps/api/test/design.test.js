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
