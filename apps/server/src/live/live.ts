import type { Server as HttpServer } from "node:http";
import {
  playerFailed,
  playerRelease,
  playerSeek,
  playerUpdate,
  queueCommand,
  type ClientToServer,
  type CommandReply,
  type DataChanged,
  type LiveRefusal,
  type PlayerReply,
  type PlayerState,
  type Room,
  type RoomClosedReason,
  type ServerToClient,
} from "@pqu/shared";
import { Server, type Socket } from "socket.io";
import type { Config } from "../config.js";
import { ROOM_COOKIE, readCookie } from "../http/cookies.js";
import { AppError } from "../services/errors.js";
import type { Pause } from "../services/pause.js";
import { sha256 } from "../services/secrets.js";
import type { Players } from "../services/players.js";
import type { Queues } from "../services/queues.js";
import type { Sessions } from "../services/sessions.js";
import type { Videos } from "../services/videos.js";

type SocketData = { roomId: string; sessionId: string };
export type LiveServer = Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
type LiveSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
export type Live = ReturnType<typeof createLive>;

const inRoom = (roomId: string) => `room:${roomId}`;
const ofSession = (sessionId: string) => `session:${sessionId}`;
/** What a sign-in is called on the items it adds. Says nothing about the sign-in itself. */
const deviceOf = (sessionId: string) => sha256(`device:${sessionId}`).slice(0, 12);
const refuse = (reason: LiveRefusal) => new Error(reason);

type Needs = { sessions: Sessions; queues: Queues; players: Players; videos: Videos; pause: Pause };

/** The live connections. Each belongs to the room its cookie is signed in to. */
export function createLive(http: HttpServer, config: Config, needs: Needs) {
  const { sessions, queues, players, videos, pause } = needs;
  const io: LiveServer = new Server(http, {
    path: "/api/live",
    serveClient: false,
    // A full queue in one command, with the longest names.
    maxHttpBufferSize: 300_000,
    // Browsers always say which site a WebSocket comes from.
    allowRequest: (req, done) =>
      done(null, config.origin === null || originOf(req.headers) === config.origin),
  });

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

  const run = async (roomId: string, device: string, data: unknown): Promise<CommandReply> => {
    const parsed = queueCommand.safeParse(data);
    if (!parsed.success) return { ok: false, code: "INVALID", message: "That did not work" };
    let command = parsed.data;
    // Nobody adds as someone else, to get more turns.
    if (command.type === "queue.add") {
      command = { ...command, items: command.items.map((item) => ({ ...item, device })) };
    }
    try {
      pause.refuseIfOn();
      const rev = await queues.run(roomId, command, (change) =>
        io.to(inRoom(roomId)).emit("queue:applied", change),
      );
      return { ok: true, rev };
    } catch (error) {
      if (error instanceof AppError) return { ok: false, ...error.toBody().error };
      console.error("A command failed", error);
      return { ok: false, code: "SERVER_ERROR", message: "That did not work. Try again." };
    }
  };

  const sendPlayer = (roomId: string) => (state: PlayerState) =>
    void io.to(inRoom(roomId)).emit("player:state", state);

  const updatePlayer = async (roomId: string, data: unknown): Promise<PlayerReply> => {
    const update = playerUpdate.safeParse(data);
    if (!update.success) return { ok: false, taken: false };
    try {
      pause.refuseIfOn();
      const state = await players.update(roomId, update.data, sendPlayer(roomId));
      return state ? { ok: true, state } : { ok: false, taken: true };
    } catch (error) {
      if (!(error instanceof AppError)) console.error("A player update failed", error);
      return { ok: false, taken: false };
    }
  };

  const releasePlayer = async (roomId: string, data: unknown) => {
    const release = playerRelease.safeParse(data);
    if (!release.success) return;
    await players
      .release(roomId, release.data.playerId, sendPlayer(roomId))
      .catch((error) => console.error("Releasing a player failed", error));
  };

  const seekPlayer = async (roomId: string, data: unknown) => {
    const seek = playerSeek.safeParse(data);
    if (!seek.success) return;
    try {
      pause.refuseIfOn();
      if (await players.seek(roomId, seek.data, sendPlayer(roomId))) {
        io.to(inRoom(roomId)).emit("player:seek", seek.data);
      }
    } catch (error) {
      if (!(error instanceof AppError)) console.error("Seeking failed", error);
    }
  };

  const sendChanged = (roomId: string, what: DataChanged) =>
    void io.to(inRoom(roomId)).emit("data:changed", what);

  /** Believed only from the device that is playing. */
  const markUnplayable = async (roomId: string, data: unknown) => {
    const failed = playerFailed.safeParse(data);
    if (!failed.success) return;
    try {
      if (!(await players.isPlaying(roomId, failed.data.playerId))) return;
      await videos.markUnplayable(failed.data.videoId);
      sendChanged(roomId, "library");
    } catch (error) {
      console.error("Marking a video failed", error);
    }
  };

  const sendSnapshot = async (socket: LiveSocket) => {
    try {
      const { roomId, sessionId } = socket.data;
      const device = deviceOf(sessionId);
      const player = await players.read(roomId);
      await queues.read(roomId, (snapshot) =>
        socket.emit("room:snapshot", { ...snapshot, player, device }),
      );
    } catch (error) {
      console.error("Reading a queue failed", error);
      // The device connects again after a while, and then asks again.
      socket.disconnect(true);
    }
  };

  io.on("connection", async (socket): Promise<unknown> => {
    const { roomId, sessionId } = socket.data;
    socket.on("room:command", async (data, reply) => {
      const result = await run(roomId, deviceOf(sessionId), data);
      if (typeof reply === "function") reply(result);
    });
    socket.on("room:resync", () => void sendSnapshot(socket));
    socket.on("player:update", async (data, reply) => {
      const result = await updatePlayer(roomId, data);
      if (typeof reply === "function") reply(result);
    });
    socket.on("player:seek", (data) => void seekPlayer(roomId, data));
    socket.on("player:release", (data) => void releasePlayer(roomId, data));
    socket.on("player:failed", (data) => void markUnplayable(roomId, data));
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
    releasePlayer,
    sendChanged,
    updateRoom: (room: Room) => io.to(inRoom(room.id)).emit("room:updated", room),
    /** Signs every connected device out, telling them why. */
    closeRoom(roomId: string, reason: RoomClosedReason) {
      io.to(inRoom(roomId)).emit("room:closed", reason);
      io.in(inRoom(roomId)).disconnectSockets(true);
    },
    /** Signs every device out of its room. */
    closeAll(reason: RoomClosedReason) {
      io.emit("room:closed", reason);
      io.disconnectSockets(true);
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
