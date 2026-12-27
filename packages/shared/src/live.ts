// Live messages between a room's devices and the server.
import type { Room } from "./rooms.js";

export type RoomClosedReason = "pin-changed" | "deleted";

export type ServerToClient = {
  /** How many devices are in the room. */
  "room:devices": (count: number) => void;
  /** The admin changed the name or avatar. */
  "room:updated": (room: Room) => void;
  /** This device was signed out of the room. The connection ends right after. */
  "room:closed": (reason: RoomClosedReason) => void;
};

export type ClientToServer = Record<string, never>;

/** Why a connection was refused (the error's message). */
export type LiveRefusal = "SIGNED_OUT" | "UNAVAILABLE";
