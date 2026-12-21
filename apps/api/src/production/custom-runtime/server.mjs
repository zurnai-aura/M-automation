import http from "node:http";
import { readFile } from "node:fs/promises";
const files = {
  "/": "index.html",
  "/index.html": "index.html",
  "/style.css": "style.css",
  "/cover.jpg": "cover.jpg",
  "/dish.jpg": "dish.jpg",
  "/app.js": "app.js",
};
http
  .createServer(async (req, res) => {
    try {
      if (
        !["GET", "HEAD"].includes(req.method) ||
        !Object.hasOwn(files, req.url)
      )
        throw Error();
      const file = files[req.url],
        data = await readFile("dist/" + file);
      res.writeHead(200, {
        "Content-Type": file.endsWith(".html")
          ? "text/html"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".jpg")
              ? "image/jpeg"
              : "text/javascript",
        "Content-Security-Policy":
          "default-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  })
  .listen(4322, "127.0.0.1");
console.log("Private synthetic project: http://127.0.0.1:4322");
