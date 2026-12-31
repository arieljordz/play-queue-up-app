import type { Video } from "@pqu/shared";
import type { Db, VideoDoc } from "../db/db.js";
import { PAGE, type FoundVideo, type YouTube } from "../youtube/client.js";
import { AppError } from "./errors.js";
import { libraryText } from "./text.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** YouTube allows keeping details for 30 days without asking again. */
export const FRESH_MS = 25 * DAY_MS;
const REFRESH_EVERY_MS = 60 * 60 * 1000;

export type Videos = ReturnType<typeof createVideos>;

export const publicVideo = ({ _id, fetchedAt: _, ...rest }: VideoDoc): Video => ({
  id: _id,
  ...rest,
});

/** Details of videos, shared by all rooms. */
export function createVideos(db: Db, youtube: YouTube) {
  /** Adds the profile pictures of their channels. */
  const withPictures = async (found: FoundVideo[]): Promise<Video[]> => {
    const channelIds = [...new Set(found.flatMap(({ channelId }) => channelId ?? []))];
    const pictures =
      channelIds.length > 0 ? await youtube.channelPictures(channelIds) : new Map<string, string>();
    return found.map(({ video, channelId }) => ({
      ...video,
      channelPictureUrl: pictures.get(channelId ?? "") ?? "",
    }));
  };

  /** Asks YouTube, and stores the answer. Videos it no longer has lose their details. */
  const fetchBatch = async (
    ids: string[],
    known: ReadonlySet<string>,
    { needsPictures }: { needsPictures: boolean },
  ) => {
    const answer = await youtube.videos(ids);
    const details = await withPictures(answer).catch((error: unknown) => {
      if (needsPictures) throw error;
      // Videos can be found without them. The next refresh asks again.
      return answer.map(({ video }) => video);
    });
    const found = new Map(details.map((video) => [video.id, video]));
    const fetchedAt = new Date();
    const docs = ids
      .filter((id) => found.has(id) || known.has(id))
      .map((id): VideoDoc => {
        const { id: _, ...details } = found.get(id) ?? gone(id);
        return { _id: id, ...details, fetchedAt };
      });
    if (docs.length === 0) return docs;
    await db.videos.bulkWrite(
      docs.map((doc) => ({
        replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
      })),
      { ordered: false },
    );
    // Titles are copied into the libraries, for sorting and searching.
    const copied = docs.filter((doc) => known.has(doc._id));
    if (copied.length > 0) {
      await db.library.bulkWrite(
        copied.map((doc) => ({
          updateMany: { filter: { videoId: doc._id }, update: { $set: libraryText(doc) } },
        })),
        { ordered: false },
      );
    }
    return docs;
  };

  const readDocs = async (ids: string[]) => {
    const docs = await db.videos.find({ _id: { $in: [...new Set(ids)] } }).toArray();
    return new Map(docs.map((doc) => [doc._id, doc]));
  };

  return {
    /** The details that are stored, by video. */
    async read(ids: string[]): Promise<Map<string, Video>> {
      if (ids.length === 0) return new Map();
      const docs = await readDocs(ids);
      return new Map([...docs].map(([id, doc]) => [id, publicVideo(doc)]));
    },

    /** Details in the given order, asking YouTube only for those not stored. */
    async load(ids: string[]): Promise<Video[]> {
      const docs = await readDocs(ids);
      const old = Date.now() - FRESH_MS;
      const wanted = [...new Set(ids)].filter(
        (id) => (docs.get(id)?.fetchedAt.getTime() ?? 0) < old,
      );
      const known = new Set(docs.keys());
      for (let i = 0; i < wanted.length; i += PAGE) {
        for (const doc of await fetchBatch(wanted.slice(i, i + PAGE), known, {
          needsPictures: false,
        })) {
          docs.set(doc._id, doc);
        }
      }
      return ids.flatMap((id) => {
        const doc = docs.get(id);
        return doc ? publicVideo(doc) : [];
      });
    },

    /** A player could not play it. The next refresh gives it another chance. */
    markUnplayable: (id: string) => db.videos.updateOne({ _id: id }, { $set: { playable: false } }),

    /**
     * Asks YouTube again about videos before their details are too old to keep, and about
     * those without a channel picture: an earlier version or an older backup saved them.
     */
    async refresh() {
      const tooOld = new Date(Date.now() - FRESH_MS);
      const due = {
        $or: [{ fetchedAt: { $lt: tooOld } }, { channelPictureUrl: { $exists: false } }],
      };
      for (;;) {
        const docs = await db.videos.find(due).sort({ fetchedAt: 1 }).limit(PAGE).toArray();
        if (docs.length === 0) return;
        const ids = docs.map((doc) => doc._id);
        const used = new Set([
          ...(await db.library.distinct("videoId", { videoId: { $in: ids } })),
          ...(await db.queues.distinct("items.videoId", { "items.videoId": { $in: ids } })),
          ...(await db.queues.distinct("history.videoId", { "history.videoId": { $in: ids } })),
        ]);
        // Someone may be looking at the newer ones, in a search.
        for (const doc of docs) if (doc.fetchedAt >= tooOld) used.add(doc._id);
        // Only seen in a search once.
        await db.videos.deleteMany({ _id: { $in: ids.filter((id) => !used.has(id)) } });
        const kept = ids.filter((id) => used.has(id));
        if (kept.length > 0) await fetchBatch(kept, new Set(kept), { needsPictures: true });
      }
    },

    /** Refreshes now and every hour. Returns how to stop it. */
    keepFresh() {
      let stopped = false;
      const run = () =>
        this.refresh().catch((error) => {
          // Without a key or allowance: another time.
          if (!stopped && !(error instanceof AppError))
            console.error("Refreshing videos failed", error);
        });
      let running = run();
      const timer = setInterval(() => (running = run()), REFRESH_EVERY_MS).unref();
      return () => {
        stopped = true;
        clearInterval(timer);
        return running;
      };
    },
  };
}

const gone = (id: string): Video => ({
  id,
  title: "",
  channelTitle: "",
  channelPictureUrl: "",
  thumbnailUrl: "",
  durationSec: 0,
  playable: false,
});
