import { previousOf, type Queue, type QueueAction } from "@pqu/shared";
import { TEST_VIDEOS } from "./videos.js";

/** Any action a person could take on this queue, or on an older version of it. */
export function randomAction(random: () => number, queue: Queue): QueueAction {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const newId = () =>
    Array.from({ length: 12 }, () => pick([..."abcdefghijklmnopqrstuvwxyz0123456789"])).join("");
  const newItems = () =>
    Array.from({ length: 1 + Math.floor(random() * 3) }, () => ({
      queueId: newId(),
      videoId: pick(TEST_VIDEOS)!.id,
      device: pick(["a", "b", "c"])!.repeat(12),
    }));
  const some = () => pick(queue.items)?.queueId ?? newId();

  const actions: (() => QueueAction)[] = [
    () => ({ type: "queue.add", items: newItems() }),
    () => ({ type: "queue.add", items: newItems() }),
    () => ({ type: "queue.add", items: newItems() }),
    () => ({ type: "queue.playNow", queueId: some() }),
    () => ({ type: "queue.move", queueId: some(), beforeId: random() < 0.2 ? null : some() }),
    () => ({ type: "queue.move", queueId: some(), beforeId: some() }),
    () => ({ type: "queue.remove", queueId: some() }),
    () => ({ type: "queue.skip", queueId: queue.items[0]?.queueId ?? newId() }),
    () => ({ type: "queue.remove", queueId: queue.items[0]?.queueId ?? newId(), ended: true }),
    () => previousOf(queue, newId()) ?? { type: "queue.add", items: newItems() },
    () => ({ type: "playback.set", isAutoplay: random() < 0.5 }),
    () => ({ type: "queue.shuffle", seed: Math.floor(random() * 1e9) }),
    () => ({ type: "queue.insert", items: newItems(), afterId: random() < 0.2 ? null : some() }),
    () => ({
      type: "queue.reorder",
      queueIds: queue.items.filter(() => random() < 0.7).map((item) => item.queueId),
    }),
    () => ({
      type: "queue.replace",
      queueIds: queue.items.filter(() => random() < 0.5).map((item) => item.queueId),
      items: newItems(),
    }),
    () => ({ type: "playback.set", isPaused: random() < 0.5 }),
    () => ({ type: "queue.setTurns", takeTurns: random() < 0.7 }),
    () => ({ type: "playback.set", volume: Math.floor(random() * 101), isRepeat: random() < 0.5 }),
  ];
  if (random() < 0.02) return { type: "queue.clear" };
  return pick(actions)!();
}
