import { createRandom } from "@pqu/shared";
import type { LibraryDoc, VideoDoc } from "../db/db.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** How many frozen orders are kept, for all rooms together. */
const MAX_ORDERS = 20;

export type Rated = Pick<
  LibraryDoc,
  "videoId" | "addedAt" | "isFavorite" | "lastPlayedAt" | "plays" | "skips"
>;
export type RatedVideo = Pick<VideoDoc, "channelTitle" | "playable">;
/** A score by video. The highest is shown first. */
export type Scores = ReadonlyMap<string, number>;

/** Videos played before plays were counted have at least one. */
const playsOf = ({ plays, lastPlayedAt }: Rated) => plays ?? (lastPlayedAt ? 1 : 0);
/** Plays that were not skipped early. */
const heardOf = (entry: Rated) => Math.max(0, playsOf(entry) - (entry.skips ?? 0));
/** 1 now, and evenly less until 0 after the given time. */
const fading = (since: Date | null, now: number, time: number) =>
  since ? Math.min(1, Math.max(0, 1 - (now - since.getTime()) / time)) : 0;

/** The order of a room's library called "Recommended" (L9). */
export function scoreVideos(
  entries: readonly Rated[],
  videos: ReadonlyMap<string, RatedVideo>,
  now: number,
): Scores {
  const channelOf = (entry: Rated) => videos.get(entry.videoId)?.channelTitle ?? "";
  const heardByChannel = new Map<string, number>();
  for (const entry of entries) {
    const channel = channelOf(entry);
    heardByChannel.set(channel, (heardByChannel.get(channel) ?? 0) + heardOf(entry));
  }
  const day = Math.floor(now / DAY_MS);

  return new Map(
    entries.map((entry) => {
      const heard = heardOf(entry);
      const channel = channelOf(entry);
      const others = channel ? heardByChannel.get(channel)! - heard : 0;
      const score =
        (entry.isFavorite ? 3 : 0) +
        // The first plays say the most.
        Math.min(4, Math.log2(1 + heard)) +
        Math.min(1.5, Math.log2(1 + others) / 3) -
        (3 * (entry.skips ?? 0)) / (playsOf(entry) + 1) -
        4 * fading(entry.lastPlayedAt, now, 2 * DAY_MS) +
        6 * fading(entry.addedAt, now, DAY_MS) +
        // Brings back forgotten ones, others every day.
        2 * createRandom(hash(`${day} ${entry.videoId}`))();
      // Last, whatever else is known about it.
      return [entry.videoId, videos.get(entry.videoId)?.playable ? score : score - 1000];
    }),
  );
}

/**
 * Keeps the scores a device's list was made with, so that nothing moves while it
 * scrolls. Lost at a restart: then the rest of the list has a slightly newer order.
 */
export function createOrders() {
  const orders = new Map<string, Promise<Scores>>();
  return (key: string, make: () => Promise<Scores>) => {
    const scores = orders.get(key) ?? make();
    // The one used last is the last to go.
    orders.delete(key);
    orders.set(key, scores);
    if (orders.size > MAX_ORDERS) orders.delete(orders.keys().next().value!);
    scores.catch(() => orders.get(key) === scores && orders.delete(key));
    return scores;
  };
}

/** The same number for the same text (FNV-1a). */
function hash(text: string) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  return value >>> 0;
}
