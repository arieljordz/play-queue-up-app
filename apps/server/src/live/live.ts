import type { Server as HttpServer } from "node:http";
import type {
  ClientToServer,
  LiveRefusal,
  Room,
  RoomClosedReason,
  ServerToClient,
} from "@pqu/shared";
import { Server } from "socket.io";
import type { Config } from "../config.js";
import { ROOM_COOKIE, readCookie } from "../http/cookies.js";
import type { Sessions } from "../services/sessions.js";
import { addTrial } from "./trial.js";

type SocketData = { roomId: string; sessionId: string };
export type LiveServer = Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
export type Live = ReturnType<typeof createLive>;

const inRoom = (roomId: string) => `room:${roomId}`;
const ofSession = (sessionId: string) => `session:${sessionId}`;
const refuse = (reason: LiveRefusal) => new Error(reason);

/** The live connections. Each belongs to the room its cookie is signed in to. */
export function createLive(http: HttpServer, config: Config, sessions: Sessions) {
  const io: LiveServer = new Server(http, {
    path: "/api/live",
    serveClient: false,
    maxHttpBufferSize: 100_000,
    // Browsers always say which site a WebSocket comes from.
    allowRequest: (req, done) =>
      done(null, config.origin === null || originOf(req.headers) === config.origin),
  });
  addTrial(io);

  /** Tabs of the same browser share a sign-in, and count as one device. */
  const countDevices = (roomId: string) => {
    const devices = new Set<string>();
    for (const id of io.of("/").adapter.rooms.get(inRoom(roomId)) ?? []) {
      const socket = io.of("/").sockets.get(id);
      if (socket) devices.add(socket.data.sessionId);
    }
    return devices.size;
  };
  const sendDevices = (roomId: string) =>
    io.to(inRoom(roomId)).emit("room:devices", countDevices(roomId));

  io.use(async (socket, next) => {
    const token = readCookie(socket.request.headers.cookie, ROOM_COOKIE);
    try {
      const found = await sessions.findRoom(token);
      if (!found) return next(refuse("SIGNED_OUT"));
      socket.data = { roomId: found.room._id, sessionId: found.sessionId };
      next();
    } catch (error) {
      console.error("Checking a live connection failed", error);
      next(refuse("UNAVAILABLE"));
    }
  });

  io.on("connection", async (socket) => {
    const { roomId, sessionId } = socket.data;
    socket.on("disconnect", () => sendDevices(roomId));
    await socket.join([inRoom(roomId), ofSession(sessionId)]);
    sendDevices(roomId);
    // The PIN may have changed between the check above and joining the room, too
    // late for closeRoom to reach this device.
    const token = readCookie(socket.request.headers.cookie, ROOM_COOKIE);
    const still = await sessions.findRoom(token).catch(() => null);
    if (!still) socket.disconnect(true);
  });

  return {
    countDevices,
    updateRoom: (room: Room) => io.to(inRoom(room.id)).emit("room:updated", room),
    /** Signs every connected device out, telling them why. */
    closeRoom(roomId: string, reason: RoomClosedReason) {
      io.to(inRoom(roomId)).emit("room:closed", reason);
      io.in(inRoom(roomId)).disconnectSockets(true);
    },
    closeSession: (sessionId: string) => io.in(ofSession(sessionId)).disconnectSockets(true),
    close: () => io.close(),
  };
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
