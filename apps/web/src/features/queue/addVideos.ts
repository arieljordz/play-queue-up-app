import { MAX_QUEUE, type Video } from "@pqu/shared";
import { newId } from "../../live/ids";
import { run, showToast, useRoom } from "../../live/roomStore";

const LIMIT = MAX_QUEUE.toLocaleString("en");

/** Puts videos at the end of the queue, and says what happened. */
export function addVideos(videos: Video[]) {
  if (videos.length === 0) return showToast("None of these can be played here.");
  const free = MAX_QUEUE - useRoom.getState().sync.shown.items.length;
  const fitting = videos.slice(0, free);
  if (fitting.length === 0) return showToast(`The queue is full. It holds up to ${LIMIT} videos.`);

  const leftOut = videos.length - fitting.length;
  const added = fitting.length === 1 ? `Added ${fitting[0]!.title}` : `Added ${fitting.length}`;
  run(
    { type: "queue.add", items: fitting.map((v) => ({ queueId: newId(), videoId: v.id })) },
    {
      videos: fitting,
      done: leftOut > 0 ? `${added}. ${leftOut} did not fit: the limit is ${LIMIT}.` : added,
    },
  );
}
