import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import { trialPing, type ClientToServer, type ServerToClient } from "@pqu/shared";
import { Server } from "socket.io";
import type { Config } from "../config.js";

export function createLive(http: HttpServer, config: Config) {
  const io = new Server<ClientToServer, ServerToClient>(http, {
    path: "/api/live",
    serveClient: false,
    maxHttpBufferSize: 100_000,
    // Browsers always say which site a WebSocket comes from.
    allowRequest: (req, done) =>
      done(null, config.origin === null || originOf(req.headers) === config.origin),
  });

  const hello = { instanceId: randomUUID().slice(0, 8), startedAt: Date.now() };
  const sendCount = () => io.emit("trial:devices", io.of("/").sockets.size);

  io.on("connection", (socket) => {
    socket.emit("server:hello", hello);
    sendCount();
    socket.on("disconnect", sendCount);

    socket.on("trial:ping", (data, reply) => {
      const ping = trialPing.safeParse(data);
      if (ping.success) socket.broadcast.emit("trial:ping", ping.data);
      if (typeof reply === "function") reply({ ok: ping.success });
    });
  });

  return io;
}

/** The page's origin. Same-site GET requests carry no Origin header, only a Referer. */
function originOf(headers: { origin?: string; referer?: string }) {
  if (headers.origin) return headers.origin;
  try {
    return new URL(headers.referer ?? "").origin;
  } catch {
    return null;
  }
}
