import type { Server as HttpServer } from "node:http";
import {
  queueCommand,
  type ClientToServer,
  type CommandReply,
  type LiveRefusal,
  type Room,
  type RoomClosedReason,
  type ServerToClient,
} from "@pqu/shared";
import { Server, type Socket } from "socket.io";
import type { Config } from "../config.js";
import { ROOM_COOKIE, readCookie } from "../http/cookies.js";
import { AppError } from "../services/errors.js";
import type { Queues } from "../services/queues.js";
import type { Sessions } from "../services/sessions.js";
import { addTrial } from "./trial.js";

type SocketData = { roomId: string; sessionId: string };
export type LiveServer = Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
type LiveSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
export type Live = ReturnType<typeof createLive>;

const inRoom = (roomId: string) => `room:${roomId}`;
const ofSession = (sessionId: string) => `session:${sessionId}`;
const refuse = (reason: LiveRefusal) => new Error(reason);

/** The live connections. Each belongs to the room its cookie is signed in to. */
type Needs = { sessions: Sessions; queues: Queues };
export function createLive(http: HttpServer, config: Config, { sessions, queues }: Needs) {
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

  const run = async (roomId: string, data: unknown): Promise<CommandReply> => {
    const command = queueCommand.safeParse(data);
    if (!command.success) return { ok: false, code: "INVALID", message: "That did not work" };
    try {
      const rev = await queues.run(roomId, command.data, (change) =>
        io.to(inRoom(roomId)).emit("queue:applied", change),
      );
      return { ok: true, rev };
    } catch (error) {
      if (error instanceof AppError) return { ok: false, ...error.toBody().error };
      console.error("A command failed", error);
      return { ok: false, code: "SERVER_ERROR", message: "That did not work. Try again." };
    }
  };

  const sendSnapshot = async (socket: LiveSocket) => {
    try {
      await queues.read(socket.data.roomId, (snapshot) => socket.emit("room:snapshot", snapshot));
    } catch (error) {
      console.error("Reading a queue failed", error);
      // The device connects again after a while, and then asks again.
      socket.disconnect(true);
    }
  };

  io.on("connection", async (socket): Promise<unknown> => {
    const { roomId, sessionId } = socket.data;
    socket.on("room:command", async (data, reply) => {
      const result = await run(roomId, data);
      if (typeof reply === "function") reply(result);
    });
    socket.on("room:resync", () => void sendSnapshot(socket));
    socket.on("disconnect", () => sendDevices(roomId));
    await socket.join([inRoom(roomId), ofSession(sessionId)]);
    sendDevices(roomId);
    // The PIN may have changed between the check above and joining the room, too
    // late for closeRoom to reach this device.
    const token = readCookie(socket.request.headers.cookie, ROOM_COOKIE);
    const still = await sessions.findRoom(token).catch(() => null);
    if (!still) return socket.disconnect(true);
    await sendSnapshot(socket);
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
