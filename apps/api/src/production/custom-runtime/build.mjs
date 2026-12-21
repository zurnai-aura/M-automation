import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
await mkdir("dist", { recursive: true });
let html = await readFile("src/index.html", "utf8"),
  css = await readFile("src/style.css", "utf8");
const js = await readFile("src/app.js", "utf8");
if (!/<!doctype html>/i.test(html) || !/<html[^>]+lang=["']nl["']/i.test(html))
  throw Error('Use HTML5 with <html lang="nl">.');
if (!/<link[^>]+href=["']style\.css["']/i.test(html))
  throw Error('Add <link rel="stylesheet" href="style.css"> in head.');
if (!/<script[^>]+src=["']app\.js["']/i.test(html))
  throw Error('Add <script src="app.js" defer></script> before closing body.');
// Mechanical CSP normalization, not a layout renderer: preserve arbitrary custom design.
// Move ordinary inline declarations into scoped external CSS. Malformed markup still fails closed.
let normalized = 0;
html = html.replace(/<[a-z][a-z0-9:-]*\b[^>]*>/gi, (tag) => {
  const style = /\sstyle\s*=\s*(["'])(.*?)\1/is.exec(tag);
  if (!style) return tag;
  if (/[<>]|@import|expression\s*\(|javascript:/i.test(style[2]))
    throw Error("Unsupported inline CSS declaration");
  const name = "engine-style-" + ++normalized;
  css += "\n." + name + "{" + style[2] + "}\n";
  let clean = tag.replace(style[0], "");
  const klass = /\sclass\s*=\s*(["'])(.*?)\1/is.exec(clean);
  return klass
    ? clean.replace(
        klass[0],
        " class=" + klass[1] + klass[2] + " " + name + klass[1],
      )
    : clean.replace(/\s*\/?>$/, (end) => ' class="' + name + '"' + end);
});
const checked = html.replace(
  /xmlns=["']http:\/\/www.w3.org\/2000\/svg["']/g,
  "",
);
if (
  /<script(?![^>]*src=["']app\.js["'])[^>]*>|\son\w+\s*=|<iframe|<base|<object|<embed|https?:\/\/|javascript:|<style\b|\sstyle\s*=/i.test(
    checked,
  )
)
  throw Error(
    "Use only external style.css/app.js; no scripts/handlers, embedded pages, external links, style tags or malformed style attributes.",
  );
if (
  /@import|https?:\/\/|expression\s*\(|javascript:|url\s*\(\s*["']?(?:\/\/|data:|file:)/i.test(
    css,
  )
)
  throw Error(
    "CSS must not fetch external assets or embed executable content.",
  );
if (html.includes('src="dish.jpg"'))
  await copyFile("src/dish.jpg", "dist/dish.jpg");
if (html.includes('src="cover.jpg"'))
  await copyFile("src/cover.jpg", "dist/cover.jpg");
await writeFile("dist/index.html", html);
// Shared sizing defaults keep padded fields within their parent without clipping content.
const sizing = `*, *::before, *::after { box-sizing: border-box; }
body { overflow-wrap: anywhere; }
input, textarea, select, button, img, svg { max-width: 100%; }
`;
await writeFile("dist/style.css", sizing + css);
await writeFile("dist/app.js", js);
console.log(
  JSON.stringify({
    built: true,
    customSourceFiles: 3,
    inlineDeclarationsMovedToExternalCss: normalized,
    generatedServerCodeExecuted: false,
  }),
);
