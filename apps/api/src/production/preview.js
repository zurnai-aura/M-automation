import http from "node:http";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import { projectPath } from "./files.js";
const types = {
  "index.html": "text/html; charset=utf-8",
  "diensten.html": "text/html; charset=utf-8",
  "contact.html": "text/html; charset=utf-8",
  "privacy.html": "text/html; charset=utf-8",
  "style.css": "text/css",
  "app.js": "text/javascript",
  "before.jpg": "image/jpeg",
  "candidate.jpg": "image/jpeg",
  "cover.jpg": "image/jpeg",
  "dish.jpg": "image/jpeg",
  "garden.svg": "image/svg+xml",
};
export function createPreviewServer(store) {
  return http.createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "sandbox allow-scripts allow-same-origin allow-forms; default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    try {
      if (
        !["GET", "HEAD"].includes(req.method) ||
        !/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host || "")
      )
        throw Error("Local read only");
      const parts = new URL(req.url, "http://127.0.0.1").pathname.split("/");
      if (parts.length !== 4 || !Object.hasOwn(types, parts[3]))
        throw Error("Not found");
      const p = store.read().production.projects.find((p) => p.id === parts[1]);
      const draft =
        p?.kind === "custom-static" && p?.draftPreviewToken === parts[2];
      const token = Buffer.from(parts[2]),
        expected = Buffer.from(
          (draft ? p.draftPreviewToken : p?.previewToken) || "",
        );
      if (
        !(draft ? p?.draftRevision : p?.currentRevision) ||
        token.length !== expected.length ||
        !timingSafeEqual(token, expected)
      )
        throw Error("Not found");
      const comparison = ["before.jpg", "candidate.jpg"].includes(parts[3]);
      if (
        comparison &&
        (draft || p.brief?.id !== "design" || !p.qa?.visualReview?.after)
      )
        throw Error("Comparison unavailable");
      const directory = path.join(
          projectPath(p.id),
          `revision-${draft ? p.draftRevision : p.currentRevision}`,
          comparison ? "qa" : "dist",
        ),
        target = path.join(directory, parts[3]);
      if ((await realpath(target)) !== target)
        throw Error("Symlinks not allowed");
      const data = await readFile(target);
      res.writeHead(200, { "Content-Type": types[parts[3]] });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Private preview not available");
    }
  });
}
