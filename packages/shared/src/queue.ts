// The rules of a room's queue. The server and every browser run this same code,
// so it must always give the same result for the same input.
import { z } from "zod";
import { videoId } from "./videos.js";

export const MAX_QUEUE = 1000;

export const queueId = z.string().regex(/^[a-z0-9]{12}$/);
const queueItem = z.object({ queueId, videoId });
const queueItems = z.array(queueItem).min(1).max(MAX_QUEUE);
/** Lets a repeated command be recognized. */
const id = queueId;

export const queueCommand = z.discriminatedUnion("type", [
  z.object({ id, type: z.literal("queue.add"), items: queueItems }),
  z.object({ id, type: z.literal("queue.playNow"), queueId }),
  /** Places an item before another, or last. */
  z.object({ id, type: z.literal("queue.move"), queueId, beforeId: queueId.nullable() }),
  z.object({ id, type: z.literal("queue.remove"), queueId }),
  /** Ends the given item, if it is still the playing one. */
  z.object({ id, type: z.literal("queue.skip"), queueId }),
  z.object({ id, type: z.literal("queue.clear") }),
  z.object({ id, type: z.literal("queue.shuffle"), seed: z.number().int().min(0).max(0xffffffff) }),
  /** Puts removed items back after the given one, or in front. */
  z.object({
    id,
    type: z.literal("queue.insert"),
    items: queueItems,
    afterId: queueId.nullable(),
  }),
  /**
   * Takes the given items away and puts others in front. What someone added
   * meanwhile is not listed, so it stays.
   */
  z.object({
    id,
    type: z.literal("queue.replace"),
    queueIds: z.array(queueId).max(MAX_QUEUE),
    items: z.array(queueItem).max(MAX_QUEUE),
  }),
  /** Puts Up next in the given order. */
  z.object({
    id,
    type: z.literal("queue.reorder"),
    queueIds: z.array(queueId).max(MAX_QUEUE),
  }),
  z.object({
    id,
    type: z.literal("playback.set"),
    isPaused: z.boolean().optional(),
    isRepeat: z.boolean().optional(),
    volume: z.number().int().min(0).max(100).optional(),
    isMuted: z.boolean().optional(),
  }),
]);

export type QueueItem = z.infer<typeof queueItem>;
export type QueueCommand = z.infer<typeof queueCommand>;
type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;
/** A command before it gets its id. */
export type QueueAction = WithoutId<QueueCommand>;

/** The first item is the playing one. The rest are "Up next". */
export type Queue = {
  items: QueueItem[];
  isPaused: boolean;
  isRepeat: boolean;
  volume: number;
  isMuted: boolean;
};

export const EMPTY_QUEUE: Queue = {
  items: [],
  isPaused: false,
  isRepeat: false,
  volume: 100,
  isMuted: false,
};

/** Returns the queue after the action: the same object when nothing changes. */
export function applyAction(queue: Queue, action: QueueAction): Queue {
  const { items } = queue;
  const indexOf = (wanted: string) => items.findIndex((item) => item.queueId === wanted);

  switch (action.type) {
    case "queue.add":
      return insertAt(queue, items.length, action.items);

    case "queue.insert": {
      // When the item before is gone, it has been played: next is the closest place.
      const after = action.afterId === null ? -1 : Math.max(0, indexOf(action.afterId));
      return insertAt(queue, after + 1, action.items);
    }

    case "queue.playNow": {
      const index = indexOf(action.queueId);
      if (index < 0 || (index === 0 && !queue.isPaused)) return queue;
      return { ...queue, isPaused: false, items: moved(items, index, 0) };
    }

    case "queue.move": {
      const from = indexOf(action.queueId);
      const before = action.beforeId === null ? items.length : indexOf(action.beforeId);
      if (from < 1 || before < 0) return queue;
      // Never in front of the playing one.
      const target = Math.max(1, before);
      const to = target > from ? target - 1 : target;
      return to === from ? queue : { ...queue, items: moved(items, from, to) };
    }

    case "queue.remove": {
      const index = indexOf(action.queueId);
      return index < 0 ? queue : { ...queue, items: items.filter((_, i) => i !== index) };
    }

    case "queue.skip":
      if (items[0]?.queueId !== action.queueId) return queue;
      return { ...queue, isPaused: false, items: items.slice(1) };

    case "queue.clear":
      return items.length === 0 ? queue : { ...queue, items: [] };

    case "queue.shuffle":
      if (items.length < 3) return queue;
      return { ...queue, items: [items[0]!, ...shuffled(items.slice(1), action.seed)] };

    case "queue.replace": {
      const leaving = new Set(action.queueIds);
      const rest = items.filter((item) => !leaving.has(item.queueId));
      const base = rest.length === items.length ? queue : { ...queue, items: rest };
      const next = insertAt(base, 0, action.items);
      return next === queue ? queue : { ...next, isPaused: false };
    }

    case "queue.reorder": {
      if (items.length < 3) return queue;
      const place = new Map(action.queueIds.map((wanted, index) => [wanted, index]));
      const placeOf = (item: QueueItem) => place.get(item.queueId) ?? place.size;
      // Sorting keeps the order of items that are not listed.
      const rest = items.slice(1).sort((a, b) => placeOf(a) - placeOf(b));
      return { ...queue, items: [items[0]!, ...rest] };
    }

    case "playback.set": {
      const next = {
        ...queue,
        isPaused: action.isPaused ?? queue.isPaused,
        isRepeat: action.isRepeat ?? queue.isRepeat,
        volume: action.volume ?? queue.volume,
        isMuted: action.isMuted ?? queue.isMuted,
      };
      const same =
        next.isPaused === queue.isPaused &&
        next.isRepeat === queue.isRepeat &&
        next.volume === queue.volume &&
        next.isMuted === queue.isMuted;
      return same ? queue : next;
    }
  }
}

/** What undoes the action, or null when it changes nothing or has no undo. */
export function undoOf(queue: Queue, action: QueueAction): QueueAction | null {
  if (applyAction(queue, action) === queue) return null;
  const { items } = queue;
  switch (action.type) {
    case "queue.remove": {
      const index = items.findIndex((item) => item.queueId === action.queueId);
      const afterId = items[index - 1]?.queueId ?? null;
      return { type: "queue.insert", items: [items[index]!], afterId };
    }
    case "queue.clear":
      return { type: "queue.insert", items, afterId: null };
    case "queue.replace":
      return {
        type: "queue.replace",
        queueIds: action.items.map((item) => item.queueId),
        items: items.filter((item) => action.queueIds.includes(item.queueId)),
      };
    case "queue.shuffle":
      return { type: "queue.reorder", queueIds: items.slice(1).map((item) => item.queueId) };
    default:
      return null;
  }
}

/** Adds what is not there yet, as far as it fits. */
function insertAt(queue: Queue, index: number, added: QueueItem[]): Queue {
  const known = new Set(queue.items.map((item) => item.queueId));
  const fresh = added.filter((item) => !known.has(item.queueId) && known.add(item.queueId));
  const fitting = fresh.slice(0, MAX_QUEUE - queue.items.length);
  if (fitting.length === 0) return queue;
  return {
    ...queue,
    // Adding to an empty queue starts it.
    isPaused: queue.items.length > 0 && queue.isPaused,
    items: [...queue.items.slice(0, index), ...fitting, ...queue.items.slice(index)],
  };
}

function moved(items: QueueItem[], from: number, to: number) {
  const next = items.filter((_, i) => i !== from);
  next.splice(to, 0, items[from]!);
  return next;
}

function shuffled(items: QueueItem[], seed: number) {
  const next = [...items];
  const random = createRandom(seed);
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

/** Random numbers from 0 to 1, the same ones for the same seed (mulberry32). */
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
