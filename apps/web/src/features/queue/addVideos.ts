import { MAX_QUEUE, type QueueItem, type Video } from "@pqu/shared";
import { api } from "../../app/api";
import { useMyName } from "../../app/myName";
import { newId } from "../../live/ids";
import { run, showToast, useRoom } from "../../live/roomStore";

const LIMIT = MAX_QUEUE.toLocaleString("en");

function newItems(videos: Video[]): QueueItem[] {
  const { name } = useMyName.getState();
  const { device } = useRoom.getState();
  return videos.map((video) => ({
    queueId: newId(),
    videoId: video.id,
    ...(name && { addedBy: name }),
    ...(device && { device }),
  }));
}

/** Where a video is queued, or -1. What autoplay has ready does not count: nobody chose it. */
function placeOf(videoId: string) {
  const { items } = useRoom.getState().sync.shown;
  return items.findIndex((item, i) => item.videoId === videoId && (i === 0 || !item.auto));
}

/** Plays these instead of the queue. Undo brings the old one back. */
export function playVideos(videos: Video[]) {
  const { items } = useRoom.getState().sync.shown;
  run(
    {
      type: "queue.replace",
      queueIds: items.map((item) => item.queueId),
      items: newItems(videos),
    },
    {
      videos,
      done: `Playing ${videos.length === 1 ? videos[0]!.title : `${videos.length} videos`}`,
    },
  );
}

/** Plays a video at once. The one it interrupts comes next (Q5). */
export async function playNow(video: Video) {
  const { items } = useRoom.getState().sync.shown;
  if (items.length >= MAX_QUEUE) {
    return showToast(`The queue is full. It holds up to ${LIMIT} videos.`);
  }
  const added = newItems([video]);
  run(
    { type: "queue.insert", items: added, afterId: items[0]?.queueId ?? null },
    { videos: [video] },
  );
  run({ type: "queue.playNow", queueId: added[0]!.queueId }, { done: `Playing ${video.title}` });
  await api("POST", "/library", { videoIds: [video.id] }).catch(() => {});
}

/** Puts a video right after the playing one, whoever's turn it is. */
export async function playNext(video: Video) {
  const { items } = useRoom.getState().sync.shown;
  if (items.length >= MAX_QUEUE) {
    return showToast(`The queue is full. It holds up to ${LIMIT} videos.`);
  }
  run(
    { type: "queue.insert", items: newItems([video]), afterId: items[0]?.queueId ?? null },
    { videos: [video], done: `Playing next: ${video.title}` },
  );
  // Everything queued is in the library too (Q3). It plays all the same if that is full.
  await api("POST", "/library", { videoIds: [video.id] }).catch(() => {});
}

/**
 * Puts videos at the end of the queue, and says what happened. One that is queued
 * already is added only when asked for again (Q19).
 */
export function addVideos(videos: Video[], { again = false } = {}) {
  if (videos.length === 0) return showToast("None of these can be played here.");
  const free = MAX_QUEUE - useRoom.getState().sync.shown.items.length;
  const fitting = videos.slice(0, free);
  if (fitting.length === 0) return showToast(`The queue is full. It holds up to ${LIMIT} videos.`);

  const only = videos.length === 1 && !again ? videos[0]! : null;
  const place = only ? placeOf(only.id) : -1;
  if (only && place >= 0) {
    const where = place === 0 ? "Playing already" : "Already in the queue";
    return showToast(`${where}: ${only.title}`, { duplicate: only });
  }

  const leftOut = videos.length - fitting.length;
  const added = fitting.length === 1 ? `Added ${fitting[0]!.title}` : `Added ${fitting.length}`;
  run(
    { type: "queue.add", items: newItems(fitting) },
    {
      videos: fitting,
      done: leftOut > 0 ? `${added}. ${leftOut} did not fit: the limit is ${LIMIT}.` : added,
    },
  );
}
