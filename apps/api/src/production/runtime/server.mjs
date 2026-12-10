import http from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
};
const files = [
  "index.html",
  "diensten.html",
  "contact.html",
  "privacy.html",
  "style.css",
  "app.js",
  "garden.svg",
];
http
  .createServer(async (req, res) => {
    const name =
      new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (!files.includes(name) || req.method !== "GET") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    try {
      res.writeHead(200, {
        "Content-Type": types[name.split(".").pop()],
        "Content-Security-Policy":
          "default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(await readFile(`dist/${name}`));
    } catch {
      res.writeHead(404);
      res.end("Build the project first");
    }
  })
  .listen(Number(process.env.PORT || 4321), "127.0.0.1", () =>
    console.log(
      "Private website: http://127.0.0.1:" + (process.env.PORT || 4321),
    ),
  );
