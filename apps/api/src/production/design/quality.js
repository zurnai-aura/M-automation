// Runs in Chromium, using the actual computed styles at each viewport.
export function measureDesign() {
  function luminance(rgb) {
    const channels = rgb
      .match(/\d+/g)
      .slice(0, 3)
      .map((n) => Number(n) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  const action = document.querySelector(".hero .action");
  const heading = document.querySelector("h1");
  const image = document.querySelector(".hero img");
  const style = getComputedStyle(action);
  const fg = luminance(style.color);
  const bg = luminance(
    style.backgroundColor === "rgba(0, 0, 0, 0)"
      ? getComputedStyle(document.body).backgroundColor
      : style.backgroundColor,
  );
  const lines = Math.round(
    heading.offsetHeight / parseFloat(getComputedStyle(heading).lineHeight),
  );
  // Measure the largest readable size that fits, then restore the original.
  let fit = Math.floor(parseFloat(getComputedStyle(heading).fontSize));
  if (lines > 3) {
    const original = heading.style.fontSize;
    heading.style.maxWidth = "100%";
    while (fit > 28) {
      heading.style.fontSize = --fit + "px";
      if (
        heading.offsetHeight <=
        parseFloat(getComputedStyle(heading).lineHeight) * 3 + 1
      )
        break;
    }
    heading.style.fontSize = original;
    heading.style.removeProperty("max-width");
  }
  const links = [
    ...document.querySelectorAll("header a,header button,.action"),
  ].filter((el) => el.offsetWidth);
  return {
    contrast: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05),
    lines,
    fit,
    width: innerWidth,
    actionBottom: action.getBoundingClientRect().bottom,
    smallestTarget: Math.min(...links.map((el) => el.offsetHeight)),
    photo:
      !image ||
      (image.complete &&
        image.naturalWidth >= 1000 &&
        image.offsetHeight >= 250),
    overflow: document.documentElement.scrollWidth > innerWidth,
  };
}
export function designChecks(metrics, check) {
  check("design-contrast", metrics.contrast >= 4.5, metrics.contrast);
  check("design-heading", metrics.lines <= 3, {
    lines: metrics.lines,
    fit: metrics.fit,
  });
  check("design-targets", metrics.smallestTarget >= 44, metrics.smallestTarget);
  check("design-photo", metrics.photo);
  check(
    "design-action",
    metrics.actionBottom <= (metrics.width <= 800 ? 700 : 830),
    metrics.actionBottom,
  );
  check("design-width", !metrics.overflow, metrics.width);
}
export function correctionCSS(failures) {
  const headingRules = failures
    .filter((f) => f.name === "design-heading")
    .map(({ detail }) => {
      const width = detail?.width || 390;
      const size = detail?.value?.fit || 34;
      return `@media(max-width:${width}px){.hero h1{max-width:100%;font-size:min(${size}px, 11vw)}}`;
    });
  const fixes = {
    "design-contrast":
      ".solid .action{background:var(--ink);color:var(--paper)}",
    "design-heading": headingRules.join("\n"),
    "design-action":
      ".hero{padding-block:32px;row-gap:16px}.hero .lead p{font-size:16px}.hero img{min-height:0;max-height:520px}",
    "design-targets": "header a,header button,.action{min-height:48px}",
    "design-width":
      ".hero>* ,section>*{min-width:0}.hero{grid-template-columns:minmax(0,1fr);grid-template-areas:'title' 'lead' 'photo'}",
  };
  return [...new Set(failures.map((f) => fixes[f.name]).filter(Boolean))].join(
    "\n",
  );
}
