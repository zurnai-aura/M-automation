// Runs in Chromium without access to the project or the model.
export function measureFreePage() {
  function selector(el) {
    const parts = [];
    for (let e = el; e && e !== document.body; e = e.parentElement)
      parts.unshift(
        ":nth-child(" +
          (Array.from(e.parentElement.children).indexOf(e) + 1) +
          ")",
      );
    return "body>" + parts.join(">");
  }
  const title = document.querySelector("h1");
  const link = document.querySelector('a[href="#contact"]:not(nav a)');
  const img = document.querySelector("img");
  // Horizontal overflow can be zero while a grid silently splits words.
  function brokenWord(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (const word of node.data.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const lines = Array.from(range.getClientRects()).filter(
          (rect) => rect.width > 0,
        );
        if (lines.some((rect) => Math.abs(rect.top - lines[0].top) > 2))
          return word[0];
      }
    }
    return null;
  }
  const splitWord = title && brokenWord(title);
  const parent = title?.parentElement;
  const stack =
    splitWord &&
    innerWidth <= 760 &&
    parent?.contains(link) &&
    parent.querySelector("img") &&
    parent !== document.body &&
    !parent.querySelector("form") &&
    ["grid", "flex"].includes(getComputedStyle(parent).display);
  const wrap = splitWord
    ? {
        word: splitWord,
        heading: selector(title),
        parent: stack ? selector(parent) : null,
        link: stack ? selector(link) : null,
      }
    : null;
  const contrast = [];
  // Only correct text on an opaque, flat background. Images require visual review.
  const lum = (rgb) =>
    rgb
      .match(/\d+/g)
      .slice(0, 3)
      .map(Number)
      .reduce((sum, c, i) => {
        const v = c / 255;
        return (
          sum +
          [0.2126, 0.7152, 0.0722][i] *
            (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        );
      }, 0);
  for (const el of document.querySelectorAll(
    "h1,h2,nav a,a[href='#contact'],header button,form button",
  )) {
    if (!el.getClientRects().length) continue;
    let bg = "rgb(255,255,255)";
    for (let parent = el; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.backgroundImage !== "none") {
        bg = null;
        break;
      }
      if (style.backgroundColor !== "rgba(0, 0, 0, 0)") {
        bg = style.backgroundColor;
        break;
      }
    }
    const fg = getComputedStyle(el).color;
    if (!bg?.startsWith("rgb(") || !fg.startsWith("rgb(")) continue;
    const a = lum(bg),
      b = lum(fg);
    if (
      (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) <
      (parseFloat(getComputedStyle(el).fontSize) >= 24 ? 3 : 4.5)
    ) {
      contrast.push({
        selector: selector(el),
        color: a > 0.179 ? "#000" : "#fff",
      });
    }
  }
  const visible = (el) =>
    !!el?.getClientRects().length &&
    getComputedStyle(el).visibility !== "hidden";
  return {
    wrap,
    contrast,
    width: innerWidth,
    overflow: document.documentElement.scrollWidth > innerWidth,
    heading:
      visible(title) &&
      parseFloat(getComputedStyle(title).fontSize) >= 28 &&
      title.getBoundingClientRect().bottom <= 880,
    contact: visible(link) && link.getBoundingClientRect().bottom <= 900,
    photo: visible(img) && img.naturalWidth > 0,
    small: [...document.querySelectorAll("p,label,input,textarea")]
      .filter(
        (el) => visible(el) && parseFloat(getComputedStyle(el).fontSize) < 14,
      )
      .map(selector),
  };
}

export function freeCorrections(failures) {
  return failures
    .filter((f) => f.name === "free-layout")
    .map(({ detail: m }) => {
      const rules = [];
      if (m.small.length)
        rules.push(m.small.join(",") + "{font-size:16px!important}");
      for (const c of m.contrast)
        rules.push(c.selector + "{color:" + c.color + "!important}");
      if (m.wrap) {
        const { parent, heading, link } = m.wrap;
        if (parent) {
          rules.push(
            parent +
              "{display:flex!important;flex-direction:column!important;gap:1.25rem!important}",
          );
          rules.push(
            heading + "{order:-2!important;width:100%!important}",
            link + "{order:-1!important;margin-top:0!important}",
          );
        }
        rules.push(
          heading +
            "{font-size:clamp(28px,8.5vw,46px)!important;text-wrap:balance}",
        );
      }
      if (!rules.length) return "";
      const width = m.wrap?.parent ? 760 : m.width;
      return "@media(max-width:" + width + "px){" + rules.join("") + "}";
    })
    .join("");
}
