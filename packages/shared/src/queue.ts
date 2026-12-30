// The rules of a room's queue. The server and every browser run this same code,
// so it must always give the same result for the same input.
import { z } from "zod";
import { videoId } from "./videos.js";

export const MAX_QUEUE = 1000;
/** How far back Previous can go. */
export const MAX_HISTORY = 50;

export const queueId = z.string().regex(/^[a-z0-9]{12}$/);
export const MAX_PERSON_NAME = 20;
/** What someone calls themselves. Not checked: two people can use the same one. */
export const personName = z.string().trim().min(1).max(MAX_PERSON_NAME);
const queueItem = z.object({
  queueId,
  videoId,
  /** Who added it, if they gave a name (Q13). */
  addedBy: personName.optional(),
  /** Which device added it, for taking turns (Q15). The server fills it in. */
  device: z
    .string()
    .regex(/^[0-9a-f]{12}$/)
    .optional(),
  /** Autoplay chose it, not a person (Q18). */
  auto: z.literal(true).optional(),
});
const queueItems = z.array(queueItem).min(1).max(MAX_QUEUE);
/** Lets a repeated command be recognized. */
const id = queueId;

export const queueCommand = z.discriminatedUnion("type", [
  z.object({ id, type: z.literal("queue.add"), items: queueItems }),
  z.object({ id, type: z.literal("queue.playNow"), queueId }),
  /** Places an item before another, or last. */
  z.object({ id, type: z.literal("queue.move"), queueId, beforeId: queueId.nullable() }),
  /** ended: it was played to its end, so Previous can bring it back. */
  z.object({ id, type: z.literal("queue.remove"), queueId, ended: z.literal(true).optional() }),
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
   * meanwhile is not listed, so it stays. `returning` names the item of the history
   * that comes back this way: only once, also when two people press Previous.
   */
  z.object({
    id,
    type: z.literal("queue.replace"),
    queueIds: z.array(queueId).max(MAX_QUEUE),
    items: z.array(queueItem).max(MAX_QUEUE),
    returning: queueId.optional(),
  }),
  /** Puts Up next in the given order. */
  z.object({
    id,
    type: z.literal("queue.reorder"),
    queueIds: z.array(queueId).max(MAX_QUEUE),
  }),
  z.object({ id, type: z.literal("queue.setTurns"), takeTurns: z.boolean() }),
  z.object({
    id,
    type: z.literal("playback.set"),
    isPaused: z.boolean().optional(),
    isRepeat: z.boolean().optional(),
    volume: z.number().int().min(0).max(100).optional(),
    isMuted: z.boolean().optional(),
    isAutoplay: z.boolean().optional(),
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
  /** Added videos are placed so that devices alternate (Q14). */
  takeTurns: boolean;
  /** Keeps a video from the library ready when nobody chose one (Q18). */
  isAutoplay: boolean;
  /** What ended or was skipped, the latest last (Q17). */
  history: QueueItem[];
};

export const EMPTY_QUEUE: Queue = {
  items: [],
  isPaused: false,
  isRepeat: false,
  volume: 100,
  isMuted: false,
  takeTurns: false,
  isAutoplay: false,
  history: [],
};

/** Returns the queue after the action: the same object when nothing changes. */
export function applyAction(queue: Queue, action: QueueAction): Queue {
  const { items } = queue;
  const indexOf = (wanted: string) => items.findIndex((item) => item.queueId === wanted);

  switch (action.type) {
    case "queue.add":
      return queue.takeTurns
        ? addInTurn(queue, action.items)
        : insertAt(queue, endOfChosen(items), action.items);

    case "queue.setTurns":
      return action.takeTurns === queue.takeTurns
        ? queue
        : { ...queue, takeTurns: action.takeTurns };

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
      if (index < 0) return queue;
      const rest = { ...queue, items: items.filter((_, i) => i !== index) };
      return action.ended ? withPlayed(rest, items[index]!) : rest;
    }

    case "queue.skip":
      if (items[0]?.queueId !== action.queueId) return queue;
      return withPlayed({ ...queue, isPaused: false, items: items.slice(1) }, items[0]);

    case "queue.clear":
      return items.length === 0 ? queue : { ...queue, items: [] };

    case "queue.shuffle":
      if (items.length < 3) return queue;
      return { ...queue, items: [items[0]!, ...shuffled(items.slice(1), action.seed)] };

    case "queue.replace": {
      const { returning } = action;
      const history = queue.history.filter((item) => item.queueId !== returning);
      if (returning && history.length === queue.history.length) return queue;
      const leaving = new Set(action.queueIds);
      const rest = items.filter((item) => !leaving.has(item.queueId));
      const base = rest.length === items.length ? queue : { ...queue, items: rest };
      const next = insertAt(base, 0, action.items);
      return next === queue ? queue : { ...next, isPaused: false, history };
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
        isAutoplay: action.isAutoplay ?? queue.isAutoplay,
      };
      const same =
        next.isPaused === queue.isPaused &&
        next.isRepeat === queue.isRepeat &&
        next.volume === queue.volume &&
        next.isMuted === queue.isMuted &&
        next.isAutoplay === queue.isAutoplay;
      if (same) return queue;
      // Its choices go with it, but not the playing one.
      const isOff = queue.isAutoplay && !next.isAutoplay;
      return isOff ? { ...next, items: items.filter((item, i) => i === 0 || !item.auto) } : next;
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

/** What Previous does (Q17), or null when there is nothing to go back to. */
export function previousOf(queue: Queue, newId: string): QueueAction | null {
  const last = queue.history.at(-1);
  if (!last || queue.items.length >= MAX_QUEUE) return null;
  // A new id, so that it starts from the beginning.
  const items = [{ ...last, queueId: newId }];
  return { type: "queue.replace", queueIds: [], items, returning: last.queueId };
}

function withPlayed(queue: Queue, item: QueueItem): Queue {
  return { ...queue, history: [...queue.history, item].slice(-MAX_HISTORY) };
}

/** Where people's videos end, and the ones autoplay has ready begin. */
function endOfChosen(items: QueueItem[]) {
  return items.findLastIndex((item, index) => index === 0 || !item.auto) + 1;
}

/** Adds what is not there yet, as far as it fits. */
function insertAt(queue: Queue, index: number, added: QueueItem[]): Queue {
  return withAdded(queue, added, (items, fitting) => items.splice(index, 0, ...fitting));
}

/** The same, each at its device's turn. */
function addInTurn(queue: Queue, added: QueueItem[]): Queue {
  return withAdded(queue, added, (items, fitting) => {
    for (const item of fitting) {
      items.splice(turnOf(items.slice(0, endOfChosen(items)), item.device), 0, item);
    }
  });
}

/**
 * Where a device's next video goes. If it has two up next, this is its third: it goes
 * after those two, and in front of any other device's fourth. Items from before
 * devices were noted count as one device.
 */
function turnOf(items: QueueItem[], device: string | undefined) {
  if (items.length === 0) return 0;
  const lastOwn = items.findLastIndex((item, index) => index > 0 && item.device === device);
  const own = items.filter((item, index) => index > 0 && item.device === device).length;
  const seen = new Map<string | undefined, number>();
  for (let index = 1; index < items.length; index += 1) {
    const other = items[index]!.device;
    const count = (seen.get(other) ?? 0) + 1;
    seen.set(other, count);
    if (index > lastOwn && count > own + 1) return index;
  }
  return items.length;
}

function withAdded(
  queue: Queue,
  added: QueueItem[],
  place: (items: QueueItem[], fitting: QueueItem[]) => void,
): Queue {
  const known = new Set(queue.items.map((item) => item.queueId));
  const fresh = added.filter((item) => !known.has(item.queueId) && known.add(item.queueId));
  const fitting = fresh.slice(0, MAX_QUEUE - queue.items.length);
  if (fitting.length === 0) return queue;
  const items = [...queue.items];
  place(items, fitting);
  // Adding to an empty queue starts it.
  return { ...queue, isPaused: queue.items.length > 0 && queue.isPaused, items };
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
