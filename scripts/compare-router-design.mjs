import { readFile, writeFile, access } from "node:fs/promises";
import { examples } from "./design-examples.mjs";
const root = ".local/router-design";
const ids = process.argv.slice(2);
if (!ids.length || ids.some((id) => !/^\d{13}$/.test(id)))
  throw Error("Supply numeric run IDs");
let html = `<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Websitevergelijking</title><style>
*{box-sizing:border-box} body{margin:0;padding:24px;background:#eef0f3;color:#132338;font:16px system-ui}h1{font-size:26px}section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}article{background:white;border-radius:8px;overflow:hidden}header{padding:14px;display:flex;gap:12px;flex-wrap:wrap;align-items:center}b{margin-right:auto}a{color:#154895}img{display:block;width:100%}small{color:#9e332b}#phone:checked~main .desktop,#phone:not(:checked)~main .mobile{display:none}.mobile{max-width:390px;margin:auto}figure{margin:0;max-height:75vh;overflow:auto}@media(max-width:850px){section{grid-template-columns:1fr}}
</style><h1>Websitevergelijking</h1><input type="checkbox" id="phone"><label for="phone"> Mobiele weergave</label><main>`;
for (const id of ids) {
  const run = JSON.parse(await readFile(root + "/" + id + "/run.json", "utf8"));
  if (!/^[a-zA-Z0-9 ._:/-]+$/.test(run.id)) throw Error("Invalid label");
  html += "<h2>" + run.id + "</h2><section>";
  for (const [, brief] of examples) {
    const dir = id + "/" + brief.name;
    let qa;
    try {
      await access(root + "/" + dir + "/qa/desktop.png");
      await access(root + "/" + dir + "/qa/mobile.png");
      qa = JSON.parse(
        await readFile(root + "/" + dir + "/qa/report.json", "utf8"),
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    html += "<article><header><b>" + brief.name + "</b>";
    if (!qa) {
      html += "Geen volledige preview</header></article>";
      continue;
    }
    html +=
      (qa.passed ? "QA geslaagd" : "<small>QA afgekeurd</small>") +
      '<a href="' +
      dir +
      '/dist/index.html">Open website ↗</a></header><figure>';
    for (const view of ["desktop", "mobile"]) {
      const file = dir + "/qa/" + view + ".png";
      html +=
        '<a href="' +
        file +
        '"><img class="' +
        view +
        '" alt="' +
        brief.name +
        " " +
        view +
        '" src="' +
        file +
        '"></a>';
    }
    html += "</figure></article>";
  }
  html += "</section>";
}
await writeFile(root + "/comparison.html", html + "</main></html>");
