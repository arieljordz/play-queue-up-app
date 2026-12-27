import path from "node:path";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { Config } from "../config.js";

const error = (code: string, message: string) => ({ error: { code, message } });

export function createApp(config: Config) {
  const app = express();

  app.use(
    helmet({
      // Helmet's own default, no-referrer, makes YouTube's player fail with error 153.
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      strictTransportSecurity: config.production,
      contentSecurityPolicy: {
        directives: {
          scriptSrc: ["'self'", "https://www.youtube.com"],
          frameSrc: ["https://www.youtube.com"],
          imgSrc: ["'self'", "data:", "https://i.ytimg.com"],
          // Older Safari does not count wss: as part of 'self'.
          connectSrc: ["'self'", ...(config.origin ? [config.origin.replace(/^http/, "ws")] : [])],
          upgradeInsecureRequests: config.production ? [] : null,
        },
      },
    }),
  );

  // Answers without the database, so a database problem does not restart the service.
  app.get("/api/health", (_req, res) => {
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json(error("NOT_FOUND", "Not found"));
  });

  // Files in assets/ have their content's hash in the name, so they never change.
  app.use(
    "/assets",
    express.static(path.join(config.webDir, "assets"), {
      immutable: true,
      maxAge: "1y",
      fallthrough: false,
    }),
  );
  app.use(express.static(config.webDir, { index: false, cacheControl: false }));

  // Every other page is the single-page app.
  app.get("/{*page}", (_req, res) => {
    res.set("Cache-Control", "no-cache").sendFile("index.html", { root: config.webDir });
  });

  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    const status = Number(err?.status) || 500;
    if (status >= 500) console.error(err);
    if (res.headersSent) return next(err);
    res
      .status(status)
      .json(
        status === 404 ? error("NOT_FOUND", "Not found") : error("SERVER_ERROR", "Server error"),
      );
  };
  app.use(onError);

  return app;
}
