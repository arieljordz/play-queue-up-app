import {
  MAX_LIBRARY,
  MAX_QUEUE,
  closePatterns,
  type DataChanged,
  type LibraryFilter,
  type LibraryPage,
  type SaveResult,
  type Video,
  wordPatterns,
} from "@pqu/shared";
import { MongoBulkWriteError, type Filter, type Sort } from "mongodb";
import type { Db, LibraryDoc } from "../db/db.js";
import { AppError, roomGone } from "./errors.js";
import { createOrders, scoreVideos } from "./recommend.js";
import { libraryText } from "./text.js";
import { createTurns } from "./turns.js";
import type { Videos } from "./videos.js";

const PAGE = 50;
/** Autoplay takes one of this many, so that it is not the same every time. */
const SUGGESTIONS = 10;

export type Library = ReturnType<typeof createLibrary>;
export type Changed = (roomId: string, what: DataChanged) => void;

type Order = { field: "addedAt" | "sortTitle" | "lastPlayedAt"; direction: 1 | -1 };
const orderOf = ({ view, sort }: LibraryFilter): Order =>
  view === "recent"
    ? { field: "lastPlayedAt", direction: -1 }
    : sort === "title"
      ? { field: "sortTitle", direction: 1 }
      : { field: "addedAt", direction: -1 };
const sortBy = ({ field, direction }: Order): Sort => ({ [field]: direction, _id: direction });

/** Recent has its own order. */
const isRecommended = ({ view, sort }: LibraryFilter) =>
  sort === "recommended" && view !== "recent";

const everyOne = (patterns: string[]): Filter<LibraryDoc> => ({
  $and: patterns.map((pattern) => ({ searchText: { $regex: pattern } })),
});
const entryId = (roomId: string, videoId: string) => `${roomId}:${videoId}`;

/** Each room's own collection of videos. */
export function createLibrary(db: Db, videos: Videos, changed: Changed) {
  const inTurn = createTurns();
  const inOrder = createOrders();

  /** Finds what is shown. Forgives typing mistakes if nothing has the typed words (L10). */
  const search = async (
    roomId: string,
    { view, q }: LibraryFilter,
  ): Promise<{ shown: Filter<LibraryDoc>; isClose: boolean }> => {
    const inView: Filter<LibraryDoc> = {
      roomId,
      ...(view === "favorites" && { isFavorite: true }),
      ...(view === "recent" && { lastPlayedAt: { $ne: null } }),
    };
    if (!q) return { shown: inView, isClose: false };
    const patterns = wordPatterns(q);
    // Only punctuation, which finds nothing.
    if (patterns.length === 0) return { shown: { _id: "" }, isClose: false };

    // The room by its ids. By roomId, MongoDB first tries every index that starts with it,
    // which takes several times as long when there is nothing to find.
    const { roomId: _, ...rest } = inView;
    const byIds = { ...rest, _id: { $gt: `${roomId}:`, $lt: `${roomId};` } };
    const hasAny = async (words: Filter<LibraryDoc>) =>
      (await db.library.findOne({ ...byIds, ...words }, { projection: { _id: 1 } })) !== null;

    const exact = everyOne(patterns);
    if (await hasAny(exact)) return { shown: { ...inView, ...exact }, isClose: false };
    const docs = await db.library.find(byIds, { projection: { _id: 0, searchText: 1 } }).toArray();
    const near = closePatterns(
      q,
      docs.map((doc) => doc.searchText),
    );
    const close = near && everyOne(near);
    if (!close || !(await hasAny(close))) return { shown: { _id: "" }, isClose: false };
    return { shown: { ...inView, ...close }, isClose: true };
  };

  /** Every video of the room with its score, and whether it can be played. */
  const rate = async (roomId: string) => {
    const entries = await db.library
      .find({ roomId }, { projection: { _id: 0, searchText: 0, sortTitle: 0, roomId: 0 } })
      .toArray();
    const docs = await db.videos
      .find({ _id: { $in: entries.map((entry) => entry.videoId) } })
      .project<{ _id: string; channelTitle: string; playable: boolean }>({
        channelTitle: 1,
        playable: 1,
      })
      .toArray();
    const known = new Map(docs.map((video) => [video._id, video]));
    return { scores: scoreVideos(entries, known, Date.now()), known };
  };

  /** All that is shown, the recommended first. */
  const recommended = async (
    roomId: string,
    shown: Filter<LibraryDoc>,
    order: string | undefined,
  ) => {
    const score = async () => (await rate(roomId)).scores;
    const [scores, docs] = await Promise.all([
      order ? inOrder(`${roomId}:${order}`, score) : score(),
      db.library
        .find(shown, { projection: { _id: 0, videoId: 1, isFavorite: 1, addedAt: 1 } })
        .toArray(),
    ]);
    return docs
      .map(({ videoId, isFavorite, addedAt }) => ({
        videoId,
        isFavorite,
        // Added after the scores were made: in front, the newest first.
        score: scores.get(videoId) ?? addedAt.getTime(),
      }))
      .sort(byScore);
  };

  /** Saves videos the server knows. One already there stays as it is. */
  const save = (roomId: string, videoIds: string[]): Promise<SaveResult> =>
    inTurn(roomId, async () => {
      const ids = [...new Set(videoIds)];
      const details = await videos.read(ids);
      if (details.size < ids.length) throw new AppError(400, "INVALID", "Unknown video");
      const there = new Set(
        await db.library.distinct("_id", { _id: { $in: ids.map((id) => entryId(roomId, id)) } }),
      );
      const fresh = ids.filter((id) => !there.has(entryId(roomId, id)));
      const already = ids.length - fresh.length;
      if (fresh.length === 0) return { added: 0, already, leftOut: 0 };

      // The room may have been deleted while this waited for its turn.
      if (!(await db.rooms.findOne({ _id: roomId }))) throw roomGone();
      const free = MAX_LIBRARY - (await db.library.countDocuments({ roomId }));
      const fitting = fresh.slice(0, Math.max(0, free));
      const now = Date.now();
      if (fitting.length > 0) {
        await db.library
          .insertMany(
            fitting.map((videoId, index) => ({
              _id: entryId(roomId, videoId),
              roomId,
              videoId,
              ...libraryText(details.get(videoId)!),
              // Newest first keeps the order in which they were given.
              addedAt: new Date(now - index),
              isFavorite: false,
              lastPlayedAt: null,
            })),
            { ordered: false },
          )
          .catch((error: unknown) => {
            // A second server, as during a deploy, saved the same video just now.
            if (!(error instanceof MongoBulkWriteError && error.code === 11000)) throw error;
          });
        changed(roomId, "library");
      }
      return { added: fitting.length, already, leftOut: fresh.length - fitting.length };
    });

  return {
    save,

    async page(roomId: string, query: LibraryFilter & { cursor?: string }): Promise<LibraryPage> {
      const { shown: filter, isClose } = await search(roomId, query);
      if (isRecommended(query)) {
        const all = await recommended(roomId, filter, query.order);
        let rest = all;
        if (query.cursor !== undefined) {
          const [score, videoId] = readCursor(query.cursor);
          const last = { score: Number(score), videoId };
          rest = all.filter((entry) => byScore(entry, last) > 0);
        }
        const shown = rest.slice(0, PAGE);
        const end = shown.at(-1);
        return {
          videos: withDetails(shown, await videos.read(shown.map((entry) => entry.videoId))),
          total: query.cursor === undefined ? all.length : 0,
          next: rest.length > PAGE ? cursorOf(end!.score, end!.videoId) : null,
          isClose,
        };
      }
      const order = orderOf(query);
      const from = query.cursor === undefined ? {} : after(order, query.cursor);
      const [docs, total] = await Promise.all([
        db.library
          .find({ $and: [filter, from] })
          .sort(sortBy(order))
          .limit(PAGE + 1)
          .toArray(),
        // Counted once, for the first page.
        query.cursor === undefined ? db.library.countDocuments(filter) : 0,
      ]);
      const shown = docs.slice(0, PAGE);
      const details = await videos.read(shown.map((doc) => doc.videoId));
      return {
        videos: withDetails(shown, details),
        total,
        next: docs.length > PAGE ? cursorAt(order, shown.at(-1)!) : null,
        isClose,
      };
    },

    /** Everything shown that can be queued, as far as a queue can hold it. */
    async playable(roomId: string, filter: LibraryFilter): Promise<Video[]> {
      const { shown } = await search(roomId, filter);
      const docs = isRecommended(filter)
        ? (await recommended(roomId, shown, filter.order)).slice(0, MAX_QUEUE)
        : await db.library
            .find(shown, { projection: { videoId: 1 } })
            .sort(sortBy(orderOf(filter)))
            .limit(MAX_QUEUE)
            .toArray();
      const ids = docs.map((doc) => doc.videoId);
      const details = await videos.read(ids);
      return ids.flatMap((id) => details.get(id) ?? []).filter((video) => video.playable);
    },

    async ids(roomId: string, filter: LibraryFilter): Promise<string[]> {
      const { shown } = await search(roomId, filter);
      const docs = await db.library.find(shown, { projection: { _id: 0, videoId: 1 } }).toArray();
      return docs.map((doc) => doc.videoId);
    },

    /** Which of these are in the library and known, the newest first: what to copy elsewhere. */
    async newestFirst(roomId: string, videoIds: string[]): Promise<string[]> {
      const docs = await db.library
        .find({ roomId, videoId: { $in: videoIds } }, { projection: { videoId: 1 } })
        .sort({ addedAt: -1, _id: -1 })
        .toArray();
      const ids = docs.map((doc) => doc.videoId);
      const known = await videos.read(ids);
      return ids.filter((id) => known.has(id));
    },

    /** A favorite that was deleted from the library, but is still queued, is saved again (L6). */
    async setFavorite(roomId: string, videoId: string, isFavorite: boolean) {
      const set = async () => {
        const entry = { _id: entryId(roomId, videoId) };
        return (await db.library.updateOne(entry, { $set: { isFavorite } })).matchedCount > 0;
      };
      if (!(await set())) {
        if (!isFavorite) {
          throw new AppError(404, "NOT_FOUND", "This video is no longer in the library");
        }
        const { leftOut } = await save(roomId, [videoId]);
        if (leftOut > 0) throw new AppError(409, "INVALID", "The library is full");
        await set();
      }
      changed(roomId, "library");
    },

    delete: (roomId: string, videoIds: string[]) =>
      inTurn(roomId, async () => {
        const { deletedCount } = await db.library.deleteMany({
          roomId,
          videoId: { $in: videoIds },
        });
        if (deletedCount > 0) changed(roomId, "library");
        return deletedCount;
      }),

    /** Which of these videos are in the library. */
    async having(roomId: string, videoIds: string[]) {
      const keys = videoIds.map((id) => entryId(roomId, id));
      const docs = await db.library.find({ _id: { $in: keys } }).toArray();
      return docs.map((doc) => doc.videoId);
    },

    /**
     * What autoplay plays next (Q18): one of the most recommended that was not played
     * lately. When all were, the one that was played longest ago.
     */
    async suggest(roomId: string, queued: string[], history: string[]): Promise<string | null> {
      const { scores, known } = await rate(roomId);
      const free = [...scores.keys()].filter(
        (id) => known.get(id)?.playable && !queued.includes(id),
      );
      const fresh = free
        .filter((id) => !history.includes(id))
        .sort((a, b) => scores.get(b)! - scores.get(a)!)
        .slice(0, SUGGESTIONS);
      if (fresh.length > 0) return fresh[Math.floor(Math.random() * fresh.length)]!;
      free.sort((a, b) => history.lastIndexOf(a) - history.lastIndexOf(b));
      return free[0] ?? null;
    },

    /** The player started an item of the queue, or went on with it after a pause. */
    async played(roomId: string, queueId: string, isFirst: boolean) {
      const queue = await db.queues.findOne(
        { _id: roomId, "items.queueId": queueId },
        { projection: { "items.$": 1 } },
      );
      const videoId = queue?.items[0]?.videoId;
      if (!videoId) return;
      await db.library.updateOne(
        { _id: entryId(roomId, videoId) },
        { $set: { lastPlayedAt: new Date() }, ...(isFirst && { $inc: { plays: 1 } }) },
      );
      changed(roomId, "played");
    },

    /** Someone pressed Next soon after it started. */
    skipped: (roomId: string, videoId: string) =>
      db.library.updateOne({ _id: entryId(roomId, videoId) }, { $inc: { skips: 1 } }),

    /** Deletes a deleted room's library. */
    remove: (roomId: string) => inTurn(roomId, () => db.library.deleteMany({ roomId })),
  };
}

/** Says where a page ended: at which value, and at which entry with that value. */
function cursorAt({ field }: Order, doc: LibraryDoc) {
  const value = doc[field];
  const plain = value instanceof Date ? value.getTime() : value;
  return cursorOf(plain, doc._id);
}
const cursorOf = (value: string | number | null, id: string) =>
  Buffer.from(JSON.stringify([value, id])).toString("base64url");

type Scored = { score: number; videoId: string };
const byScore = (a: Scored, b: Scored) =>
  b.score - a.score || (a.videoId < b.videoId ? -1 : a.videoId > b.videoId ? 1 : 0);

const withDetails = (
  entries: { videoId: string; isFavorite: boolean }[],
  details: ReadonlyMap<string, Video>,
) =>
  entries.flatMap(({ videoId, isFavorite }) => {
    const video = details.get(videoId);
    return video ? { ...video, isFavorite } : [];
  });

function after({ field, direction }: Order, cursor: string): Filter<LibraryDoc> {
  const [plain, id] = readCursor(cursor);
  const value = field === "sortTitle" ? plain : new Date(Number(plain));
  const further = direction === 1 ? "$gt" : "$lt";
  return {
    $or: [{ [field]: { [further]: value } }, { [field]: value, _id: { [further]: id } }],
  };
}

function readCursor(cursor: string): [string | number, string] {
  try {
    const [value, id] = JSON.parse(Buffer.from(cursor, "base64url").toString());
    if ((typeof value === "string" || typeof value === "number") && typeof id === "string") {
      return [value, id];
    }
  } catch {
    // Said below.
  }
  throw new AppError(400, "INVALID", "Invalid request");
}
