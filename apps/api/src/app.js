import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { apiRouter } from "./routes/api.js";
import { errorHandler, requestId, HttpError } from "./middleware/errors.js";
export function createApp(store, engine, config) {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestId);
  const alternateOrigin = new URL(config.webOrigin);
  alternateOrigin.hostname =
    alternateOrigin.hostname === "localhost" ? "127.0.0.1" : "localhost";
  const allowedOrigins = new Set([
    config.webOrigin,
    alternateOrigin.origin,
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
  ]);
  let requestWindow = Date.now(),
    requests = 0;
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
    );
    if (!["localhost", "127.0.0.1", "[::1]"].includes(req.hostname))
      return next(new HttpError(403, "Local access only"));
    if (req.path.startsWith("/api")) {
      res.setHeader("Cache-Control", "no-store");
      if (Date.now() - requestWindow > 60000) {
        requestWindow = Date.now();
        requests = 0;
      }
      if (++requests > 180)
        return next(
          new HttpError(429, "Too many requests. Try again in a minute."),
        );
      if (!["GET", "HEAD"].includes(req.method)) {
        if (req.headers.origin && !allowedOrigins.has(req.headers.origin))
          return next(new HttpError(403, "Origin not allowed"));
        if (req.headers["sec-fetch-site"] === "cross-site")
          return next(new HttpError(403, "Cross-site changes are blocked"));
        if (!req.is("application/json"))
          return next(new HttpError(415, "Use application/json"));
      }
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  app.use("/api", apiRouter(store, engine, config));
  const dist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
  if (existsSync(`${dist}/index.html`)) {
    app.use(express.static(dist));
    app.get("/{*path}", (req, res) => res.sendFile(`${dist}/index.html`));
  }
  app.use((req, res, next) =>
    next(
      new HttpError(404, "Not found. Run npm run dev or build the frontend."),
    ),
  );
  app.use(errorHandler);
  return app;
}
