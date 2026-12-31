import path from "node:path";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { Config } from "../config.js";
import { AppError } from "../services/errors.js";
import { createApi, type Services } from "./api.js";

export function createApp(config: Config, services: Services) {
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
          imgSrc: ["'self'", "data:", "https://i.ytimg.com", "https://yt3.ggpht.com"],
          // Older Safari does not count wss: as part of 'self'.
          connectSrc: ["'self'", ...(config.origin ? [config.origin.replace(/^http/, "ws")] : [])],
          upgradeInsecureRequests: config.production ? [] : null,
        },
      },
    }),
  );

  app.use("/api", createApi(config, services));

  // Files in assets/ have their content's hash in the name, so they never change.
  app.use(
    "/assets",
    express.static(path.join(config.webDir, "assets"), {
      immutable: true,
      maxAge: "1y",
      fallthrough: false,
    }),
  );
  // Asked for again each time, sw.js above all: a new one starts an update.
  app.use(
    express.static(config.webDir, {
      index: false,
      setHeaders: (res) => void res.setHeader("Cache-Control", "no-cache"),
    }),
  );

  // Every other page is the single-page app.
  app.get("/{*page}", (_req, res) => {
    res.set("Cache-Control", "no-cache").sendFile("index.html", { root: config.webDir });
  });

  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    const known = toAppError(err);
    if (known.status >= 500) console.error(err);
    if (res.headersSent) return next(err);
    res.status(known.status).json(known.toBody());
  };
  app.use(onError);

  return app;
}

function toAppError(err: unknown) {
  if (err instanceof AppError) return err;
  const status = Number((err as { status?: unknown } | null)?.status);
  if (status === 404) return new AppError(404, "NOT_FOUND", "Not found");
  // A body that is not JSON, or too big.
  if (status >= 400 && status < 500) return new AppError(status, "INVALID", "Invalid request");
  return new AppError(500, "SERVER_ERROR", "Something went wrong. Try again in a moment.");
}
