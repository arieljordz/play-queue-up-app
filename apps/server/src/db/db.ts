import { searchText, type Avatar, type PlayerProgress, type Queue, type Video } from "@pqu/shared";
import { MongoClient, type AnyBulkWriteOperation, type Collection } from "mongodb";
import type { Secret } from "../services/secrets.js";
import { finishSwap } from "./swap.js";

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
export type VideoDoc = Omit<Video, "id"> & {
  /** The video's id on YouTube. */
  _id: string;
  fetchedAt: Date;
};
export type LibraryDoc = {
  /** "<room>:<video>", so a video is in a room's library once. */
  _id: string;
  roomId: string;
  videoId: string;
  searchText: string;
  sortTitle: string;
  addedAt: Date;
  isFavorite: boolean;
  lastPlayedAt: Date | null;
  /** How often it was started, and how often it was skipped early. Missing: never counted. */
  plays?: number;
  skips?: number;
};
export type PlaylistDoc = {
  _id: string;
  roomId: string;
  name: string;
  /** In order, each once. All are in the room's library. */
  videoIds: string[];
  updatedAt: Date;
};
export type SearchDoc = {
  /** The page and the words. */
  _id: string;
  videoIds: string[];
  /** YouTube's name for the next page. */
  next: string | null;
  expiresAt: Date;
};
export type UsageDoc = {
  /** The day in California, such as "2026-12-27". */
  _id: string;
  searches?: number;
  searchesByRoom?: Record<string, number>;
  units?: number;
};
export type PlayerDoc = {
  /** The room's id. */
  _id: string;
  playerId: string | null;
  expiresAt: Date;
  progress: PlayerProgress | null;
  progressAt: Date;
  /** The last queue item that was counted as played. */
  started?: string;
};
export type SessionDoc = {
  /** Hash of the token in the cookie. */
  _id: string;
  kind: "room" | "admin";
  /** Rooms only. */
  roomId: string | null;
  /** The PIN or password this sign-in was made with. Changing it ends the sign-in. */
  secretId: string;
  /** Admin only: the device is not asked for the password (A6). */
  trusted?: boolean;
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
    videos: db.collection<VideoDoc>("videos"),
    library: db.collection<LibraryDoc>("library"),
    playlists: db.collection<PlaylistDoc>("playlists"),
    searches: db.collection<SearchDoc>("search_cache"),
    usage: db.collection<UsageDoc>("youtube_usage"),
    sessions: db.collection<SessionDoc>("sessions"),
    attempts: db.collection<AttemptDoc>("attempts"),
    settings: db.collection<SettingDoc>("settings"),
  };

  let retry: NodeJS.Timeout | undefined;
  let closed = false;
  /**
   * Finishes a restore that was interrupted, creates the indexes, and renews old
   * search texts. What is already done is left as it is, so this runs at every start.
   */
  const ensureIndexes = async () => {
    try {
      await finishSwap(db);
      await Promise.all([
        collections.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        collections.sessions.createIndex({ roomId: 1 }),
        collections.attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        collections.searches.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        collections.videos.createIndex({ fetchedAt: 1 }),
        collections.library.createIndex({ roomId: 1, addedAt: -1, _id: -1 }),
        collections.library.createIndex({ roomId: 1, sortTitle: 1, _id: 1 }),
        collections.library.createIndex({ roomId: 1, lastPlayedAt: -1, _id: -1 }),
        collections.library.createIndex({ videoId: 1 }),
        collections.playlists.createIndex({ roomId: 1, updatedAt: -1 }),
      ]);
      await renewSearchTexts(collections.library);
    } catch (error) {
      if (closed) return;
      console.error("Could not prepare the database; trying again in 30 seconds.", error);
      retry = setTimeout(ensureIndexes, 30_000).unref();
    }
  };

  return {
    ...collections,
    /** For whole collections at a time. */
    raw: db,
    ensureIndexes,
    close: async () => {
      closed = true;
      clearTimeout(retry);
      await client.close();
    },
  };
}

/**
 * Earlier versions kept the punctuation. Looks at every start, because during a deploy
 * the old version still saves videos.
 */
async function renewSearchTexts(library: Collection<LibraryDoc>) {
  let changes: AnyBulkWriteOperation<LibraryDoc>[] = [];
  const write = async () => {
    if (changes.length > 0) await library.bulkWrite(changes, { ordered: false });
    changes = [];
  };
  const entries = library.find().project<Pick<LibraryDoc, "_id" | "searchText">>({ searchText: 1 });
  for await (const { _id, searchText: old } of entries) {
    const renewed = searchText(old);
    if (renewed === old) continue;
    // Not if the title was changed meanwhile.
    changes.push({
      updateOne: { filter: { _id, searchText: old }, update: { $set: { searchText: renewed } } },
    });
    if (changes.length === 1000) await write();
  }
  await write();
}
