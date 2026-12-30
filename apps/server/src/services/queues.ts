import {
  applyAction,
  EMPTY_QUEUE,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshot,
} from "@pqu/shared";
import { randomBytes } from "node:crypto";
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
const newId = () => randomBytes(6).toString("hex");

/** left: the video that a command took out of the queue. */
type Done = { rev: number; changed: boolean; left?: string | undefined };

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

  type Announce = (change: QueueApplied) => void;

  /** Carries out a command once, and announces it. */
  const carryOut = async (
    roomId: string,
    command: QueueCommand,
    announce: Announce,
  ): Promise<Done> => {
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
      if (doc.applied.includes(command.id)) return { rev: doc.rev, changed: false };
      const next = applyAction(doc, command) as QueueDoc;
      if (next === doc) return { rev: doc.rev, changed: false };
      // Q3. Undoing a removal is not adding.
      if (command.type === "queue.add") await library.save(roomId, [...details.keys()]);
      const rev = doc.rev + 1;
      const applied = [...doc.applied, command.id].slice(-MAX_APPLIED);
      if (!(await save({ ...next, rev, applied }))) continue;
      announce({ rev, command, videos: [...details.values()] });
      if (isEarlySkip) await library.skipped(roomId, doc.items[0]!.videoId);
      const { type } = command;
      const leaving = type === "queue.skip" || type === "queue.remove" ? command.queueId : null;
      const left = doc.items.find((item) => item.queueId === leaving)?.videoId;
      return { rev, changed: true, left };
    }
    throw new Error(`Could not save the queue of room ${roomId}`);
  };

  /**
   * Autoplay: has a video ready while the last one plays, because a player in a
   * background tab can only go on to one it already knows (Q18, P4).
   */
  const keepGoing = (roomId: string, done: Done, announce: Announce) =>
    inTurn(roomId, async () => {
      const doc = await load(roomId);
      // After a later change, that one takes care of it.
      if (!doc.isAutoplay || doc.items.length > 1 || doc.rev !== done.rev) return;
      // An empty queue stays empty, unless its last video just ended.
      if (doc.items.length === 0 && !done.left) return;
      const videoId = await library.suggest(
        roomId,
        doc.items.map((item) => item.videoId),
        // Not the one that someone just removed either, if there is another.
        [...doc.history.map((item) => item.videoId), ...(done.left ? [done.left] : [])],
      );
      if (!videoId) return;
      const items = [{ queueId: newId(), videoId, auto: true as const }];
      await carryOut(roomId, { id: newId(), type: "queue.add", items }, announce);
    });

  return {
    /** Hands over the current queue, before any later change is announced. */
    read: (roomId: string, use: (snapshot: RoomSnapshot) => void) =>
      inTurn(roomId, async () => {
        const { _id, rev, applied, ...queue } = await load(roomId);
        const known = [...queue.items, ...queue.history].map((item) => item.videoId);
        const details = await videos.read([...new Set(known)]);
        use({ rev, applied, queue, videos: [...details.values()] });
      }),

    /** Carries out a command. Returns the revision after it. */
    async run(roomId: string, command: QueueCommand, announce: Announce) {
      const done = await inTurn(roomId, () => carryOut(roomId, command, announce));
      // Nobody has to wait for it.
      if (done.changed) {
        keepGoing(roomId, done, announce).catch((error) => console.error("Autoplay failed", error));
      }
      return done.rev;
    },

    /** Deletes a deleted room's queue. */
    remove: (roomId: string) => inTurn(roomId, () => db.queues.deleteOne({ _id: roomId })),
  };
}
