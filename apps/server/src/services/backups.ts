import { Readable } from "node:stream";
import type { BackupCheck, BackupContents } from "@pqu/shared";
import { MongoServerError, type Document } from "mongodb";
import { BadBackup, readBackup, ROOM_COLLECTIONS, writeBackup } from "../backupFile.js";
import type { Db } from "../db/db.js";
import { addBeside, dropBeside, finishSwap, markReady, startBeside } from "../db/swap.js";
import type { Live } from "../live/live.js";
import { AppError } from "./errors.js";
import type { Pause } from "./pause.js";

const BATCH = 1000;
const DUPLICATE = 11000;

export type Backups = ReturnType<typeof createBackups>;

const toAppError = (error: unknown) =>
  error instanceof BadBackup ? new AppError(400, "INVALID", error.message) : error;

/** Everything in the rooms, as a file and back (A8). Leaves the admin password alone. */
export function createBackups({ db, live, pause }: { db: Db; live: Live; pause: Pause }) {
  const read = (file: Buffer) => readBackup(Readable.from([file]));

  const contents = async (): Promise<BackupContents> => {
    const [rooms, videos, playlists] = await Promise.all([
      db.rooms.countDocuments(),
      db.library.countDocuments(),
      db.playlists.countDocuments(),
    ]);
    return { rooms, videos, playlists };
  };

  /** Reads the whole file, so that a damaged one is refused before anything happens. */
  const check = async (file: Buffer): Promise<BackupCheck> => {
    const counts = { rooms: 0, library: 0, playlists: 0 };
    let madeAt: number | null = null;
    try {
      for await (const entry of read(file)) {
        if (entry.collection === "backup") madeAt = entry.madeAt.getTime();
        else if (entry.collection in counts) counts[entry.collection as keyof typeof counts] += 1;
      }
    } catch (error) {
      throw toAppError(error);
    }
    const { rooms, library, playlists } = counts;
    return { file: { madeAt, rooms, videos: library, playlists }, now: await contents() };
  };

  /** Loads the file beside what is there. */
  const load = async (file: Buffer) => {
    await startBeside(db.raw, ROOM_COLLECTIONS);
    // Higher than any now, so that a change on its way never fits a restored queue.
    const [newest] = await db.queues.find().sort({ rev: -1 }).limit(1).toArray();
    const later = (newest?.rev ?? 0) + 1000;
    const batches = new Map<string, Document[]>();
    const flush = async (name: string) => {
      const docs = batches.get(name) ?? [];
      batches.delete(name);
      if (docs.length > 0) await addBeside(db.raw, name, docs);
    };
    for await (const entry of read(file)) {
      if (entry.collection === "backup" || entry.collection === "settings") continue;
      const { collection } = entry;
      let { doc } = entry;
      if (collection === "room_queues") doc = { ...doc, rev: doc.rev + later, applied: [] };
      // Nobody is playing: every device has to enter again.
      if (collection === "room_players") {
        const progress = doc.progress && { ...doc.progress, playing: false };
        doc = { ...doc, playerId: null, progress };
      }
      const batch = batches.get(collection) ?? [];
      batches.set(collection, [...batch, doc]);
      if (batch.length + 1 >= BATCH) await flush(collection);
    }
    for (const name of [...batches.keys()]) await flush(name);
  };

  return {
    /** The file, as a stream. */
    save: () => writeBackup(db.raw, ROOM_COLLECTIONS),
    check,

    /** Replaces everything in the rooms, or changes nothing. Every device has to enter again. */
    restore: (file: Buffer) =>
      pause.during(async () => {
        await check(file);
        try {
          await load(file);
          await markReady(db.raw);
        } catch (error) {
          await dropBeside(db.raw).catch(() => {}); // The next restore does it.
          if (error instanceof MongoServerError && error.code === DUPLICATE) {
            throw new AppError(400, "INVALID", "This backup is damaged.");
          }
          console.error("Loading a backup failed", error);
          throw new AppError(
            500,
            "SERVER_ERROR",
            "The backup could not be loaded. Nothing was changed.",
          );
        }
        try {
          await finishSwap(db.raw);
        } catch (error) {
          console.error("Swapping in a backup failed", error);
          throw new AppError(
            500,
            "SERVER_ERROR",
            "The database stopped answering. The restore finishes by itself: look again in a minute.",
          );
        } finally {
          live.closeAll("restored");
          // The new collections have none yet. Also tries again to finish the swap.
          await db.ensureIndexes();
        }
      }),
  };
}
