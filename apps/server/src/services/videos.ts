import { TEST_VIDEOS, type QueueItem, type Video } from "@pqu/shared";

const known = new Map(TEST_VIDEOS.map((video) => [video.id, video]));

/** The details of the items' videos, each once. Unknown ones are left out. */
export function videosOf(items: QueueItem[]): Video[] {
  const ids = new Set(items.map((item) => item.videoId));
  return [...ids].flatMap((id) => known.get(id) ?? []);
}

export const allKnown = (items: QueueItem[]) => items.every((item) => known.has(item.videoId));
