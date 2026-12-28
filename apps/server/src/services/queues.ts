import {
  applyAction,
  EMPTY_QUEUE,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshot,
} from "@pqu/shared";
import { MongoServerError } from "mongodb";
import type { Db, QueueDoc } from "../db/db.js";
import { AppError, roomGone } from "./errors.js";
import type { Library } from "./library.js";
import { isEarly } from "./players.js";
import { createTurns } from "./turns.js";
import type { Videos } from "./videos.js";

/** How many command ids are remembered, to recognize repeated ones. */
const MAX_APPLIED = 200;
const MAX_TRIES = 10;

export type Queues = ReturnType<typeof createQueues>;
type Needs = { db: Db; videos: Videos; library: Library };

/**
 * Each room's queue. Everything about one room happens in turn, so devices hear
 * about changes in the order they were saved. The revision check when saving also
 * covers a second server, as during a deploy.
 */
export function createQueues({ db, videos, library }: Needs) {
  const inTurn = createTurns();

  const load = async (roomId: string): Promise<QueueDoc> => ({
    _id: roomId,
    rev: 0,
    applied: [],
    ...EMPTY_QUEUE,
    // One saved by an older version may lack a setting.
    ...(await db.queues.findOne({ _id: roomId })),
  });

  /** Saves, unless someone else saved first. */
  const save = async (doc: QueueDoc) => {
    if (doc.rev > 1) {
      const result = await db.queues.replaceOne({ _id: doc._id, rev: doc.rev - 1 }, doc);
      return result.matchedCount === 1;
    }
    // The room may have been deleted while this waited for its turn.
    if (!(await db.rooms.findOne({ _id: doc._id }, { projection: { _id: 1 } }))) throw roomGone();
    try {
      await db.queues.insertOne(doc);
      return true;
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) return false;
      throw error;
    }
  };

  return {
    /** Hands over the current queue, before any later change is announced. */
    read: (roomId: string, use: (snapshot: RoomSnapshot) => void) =>
      inTurn(roomId, async () => {
        const { _id, rev, applied, ...queue } = await load(roomId);
        const { items } = queue;
        const details = await videos.read(items.map((item) => item.videoId));
        use({ rev, applied, queue, videos: [...details.values()] });
      }),

    /** Carries out a command once, and announces it. Returns the revision after it. */
    run: (roomId: string, command: QueueCommand, announce: (change: QueueApplied) => void) =>
      inTurn(roomId, async () => {
        const added = "items" in command ? command.items : [];
        const details = await videos.read(added.map((item) => item.videoId));
        if (added.some((item) => !details.has(item.videoId))) {
          throw new AppError(400, "INVALID", "This video is not available");
        }
        // Asked first: the player soon reports the next video.
        const isEarlySkip =
          command.type === "queue.skip" &&
          isEarly(await db.players.findOne({ _id: roomId }), command.queueId);
        for (let tries = 0; tries < MAX_TRIES; tries += 1) {
          const doc = await load(roomId);
          if (doc.applied.includes(command.id)) return doc.rev;
          const next = applyAction(doc, command) as QueueDoc;
          if (next === doc) return doc.rev;
          // Q3. Undoing a removal is not adding.
          if (command.type === "queue.add") await library.save(roomId, [...details.keys()]);
          const rev = doc.rev + 1;
          const applied = [...doc.applied, command.id].slice(-MAX_APPLIED);
          if (!(await save({ ...next, rev, applied }))) continue;
          announce({ rev, command, videos: [...details.values()] });
          if (isEarlySkip) await library.skipped(roomId, doc.items[0]!.videoId);
          return rev;
        }
        throw new Error(`Could not save the queue of room ${roomId}`);
      }),

    /** Deletes a deleted room's queue. */
    remove: (roomId: string) => inTurn(roomId, () => db.queues.deleteOne({ _id: roomId })),
  };
}
