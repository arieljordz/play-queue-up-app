import type { Avatar, PlayerProgress, Queue } from "@pqu/shared";
import { MongoClient } from "mongodb";
import type { Secret } from "../services/secrets.js";

export type RoomDoc = {
  _id: string;
  name: string;
  avatar: Avatar;
  pinAuth: Secret;
  createdAt: Date;
};
export type QueueDoc = Queue & {
  /** The room's id. */
  _id: string;
  rev: number;
  /** Ids of the latest commands, oldest first. */
  applied: string[];
};
export type PlayerDoc = {
  /** The room's id. */
  _id: string;
  playerId: string | null;
  expiresAt: Date;
  progress: PlayerProgress | null;
  progressAt: Date;
};
export type SessionDoc = {
  /** Hash of the token in the cookie. */
  _id: string;
  kind: "room" | "admin";
  /** Rooms only. */
  roomId: string | null;
  /** The PIN or password this sign-in was made with. Changing it ends the sign-in. */
  secretId: string;
  expiresAt: Date;
};
export type AttemptDoc = {
  _id: string;
  fails: number;
  lockedUntil: Date | null;
  expiresAt: Date;
};
export type SettingDoc = { _id: "admin"; auth: Secret };

export type Db = ReturnType<typeof openDb>;

/** Connects on first use, so a database problem never stops the server from starting. */
export function openDb(uri: string, name: string) {
  const client = new MongoClient(
    uri,
    uri.includes("serverSelectionTimeoutMS") ? {} : { serverSelectionTimeoutMS: 5000 },
  );
  const db = client.db(name);
  const collections = {
    rooms: db.collection<RoomDoc>("rooms"),
    queues: db.collection<QueueDoc>("room_queues"),
    players: db.collection<PlayerDoc>("room_players"),
    sessions: db.collection<SessionDoc>("sessions"),
    attempts: db.collection<AttemptDoc>("attempts"),
    settings: db.collection<SettingDoc>("settings"),
  };

  let retry: NodeJS.Timeout | undefined;
  let closed = false;
  /** Creating an index that exists does nothing, so this runs at every start. */
  const ensureIndexes = async () => {
    try {
      await Promise.all([
        collections.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        collections.sessions.createIndex({ roomId: 1 }),
        collections.attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ]);
    } catch (error) {
      if (closed) return;
      console.error("Could not prepare the database; trying again in 30 seconds.", error);
      retry = setTimeout(ensureIndexes, 30_000).unref();
    }
  };

  return {
    ...collections,
    ensureIndexes,
    close: async () => {
      closed = true;
      clearTimeout(retry);
      await client.close();
    },
  };
}
