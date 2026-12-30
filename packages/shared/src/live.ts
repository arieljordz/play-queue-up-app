// Live messages between a room's devices and the server.
import type { PlayerReply, PlayerSeek, PlayerState, PlayerUpdate } from "./player.js";
import type { Queue, QueueCommand } from "./queue.js";
import type { ErrorCode, Room } from "./rooms.js";
import type { Video } from "./videos.js";

/** played: only which videos were played recently. */
export type DataChanged = "library" | "played" | "playlists";
export type RoomClosedReason = "pin-changed" | "deleted" | "restored";

/** Everything a device needs to show the room. */
export type RoomSnapshot = {
  /** Goes up by one with every change to the queue. */
  rev: number;
  queue: Queue;
  /** Details of the videos in the queue and its history. */
  videos: Video[];
  /** Ids of the latest commands that are already part of this queue. */
  applied: string[];
};
export type RoomSnapshotWithPlayer = RoomSnapshot & {
  player: PlayerState;
  /** What the receiving device is called on the items it adds. */
  device: string;
};

/** One change to the queue. Each device applies it to its own copy. */
export type QueueApplied = {
  rev: number;
  command: QueueCommand;
  /** Details of the videos it brings in. */
  videos: Video[];
};

export type CommandReply =
  { ok: true; rev: number } | { ok: false; code: ErrorCode; message: string };

export type ServerToClient = {
  /** Sent on connecting, and when asked for with room:resync. */
  "room:snapshot": (snapshot: RoomSnapshotWithPlayer) => void;
  "queue:applied": (change: QueueApplied) => void;
  /** Which device plays the room, and where it is. */
  "player:state": (state: PlayerState) => void;
  /** For the device that plays: go there. */
  "player:seek": (seek: PlayerSeek) => void;
  /** How many devices are in the room. */
  "room:devices": (count: number) => void;
  /** The admin changed the name or avatar. */
  "room:updated": (room: Room) => void;
  /** This device was signed out of the room. The connection ends right after. */
  "room:closed": (reason: RoomClosedReason) => void;
  /** Load it again if it is on the screen. */
  "data:changed": (what: DataChanged) => void;
};

export type ClientToServer = {
  "room:command": (command: QueueCommand, reply: (result: CommandReply) => void) => void;
  "room:resync": () => void;
  "player:update": (update: PlayerUpdate, reply: (result: PlayerReply) => void) => void;
  "player:seek": (seek: PlayerSeek) => void;
  "player:release": (release: { playerId: string }) => void;
  "player:failed": (failed: { playerId: string; videoId: string }) => void;
};

/** Why a connection was refused (the error's message). */
export type LiveRefusal = "SIGNED_OUT" | "UNAVAILABLE";
