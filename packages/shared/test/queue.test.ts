import {
  applyAction,
  createRandom,
  EMPTY_QUEUE,
  MAX_HISTORY,
  MAX_QUEUE,
  previousOf,
  queueCommand,
  undoOf,
  type Queue,
  type QueueAction,
  type QueueItem,
} from "@pqu/shared";
import { describe, expect, it } from "vitest";
import { randomAction } from "./randomAction.js";

const item = (name: string | number): QueueItem => ({
  queueId: String(name).padStart(12, "0"),
  videoId: "jNQXAC9IVRw",
});
const id = (name: string) => item(name).queueId;
const queueOf = (names: string, changes: Partial<Queue> = {}): Queue => ({
  ...EMPTY_QUEUE,
  items: [...names].map(item),
  ...changes,
});
const names = (queue: Queue) => queue.items.map((i) => i.queueId.replace(/^0+/, "")).join("");
const after = (queue: Queue, ...actions: QueueAction[]) => actions.reduce(applyAction, queue);
const add = (list: string): QueueAction => ({ type: "queue.add", items: [...list].map(item) });

describe("adding (Q2, Q11)", () => {
  it("goes to the end, also for a video that is queued already", () => {
    expect(names(after(queueOf("ab"), add("cd")))).toBe("abcd");
  });
  it("does nothing the second time", () => {
    const queue = queueOf("ab");
    expect(after(queue, add("ab"))).toBe(queue);
    expect(names(after(queue, add("bcc")))).toBe("abc");
  });
  it("keeps what fits", () => {
    const items = Array.from({ length: MAX_QUEUE - 1 }, (_, i) => item(`1${i}`));
    const full = after({ ...EMPTY_QUEUE, items }, add("ab"));
    expect(full.items).toHaveLength(MAX_QUEUE);
    expect(full.items.at(-1)).toEqual(item("a"));
    expect(after(full, add("c"))).toBe(full);
  });
  it("starts an empty queue, and leaves a paused one paused", () => {
    expect(after(queueOf("", { isPaused: true }), add("a")).isPaused).toBe(false);
    expect(after(queueOf("a", { isPaused: true }), add("b")).isPaused).toBe(true);
  });
});

describe("previous (Q17)", () => {
  const back = (queue: Queue, as = "z") => applyAction(queue, previousOf(queue, id(as))!);
  const skip = (name: string): QueueAction => ({ type: "queue.skip", queueId: id(name) });
  const end = (name: string): QueueAction => ({
    type: "queue.remove",
    queueId: id(name),
    ended: true,
  });

  it("brings back what was skipped or ended, and the interrupted one comes next", () => {
    const queue = after(queueOf("abc"), skip("a"), end("b"));
    expect(names(queue)).toBe("c");
    const once = back({ ...queue, isPaused: true }, "y");
    expect(names(once)).toBe("yc");
    expect(once.isPaused).toBe(false);
    expect(names(back(once, "z"))).toBe("zyc");
  });
  it("works after the queue ended, and has nothing to do before anything played", () => {
    expect(names(back(after(queueOf("a"), end("a"))))).toBe("z");
    expect(previousOf(queueOf("ab"), id("z"))).toBeNull();
  });
  it("happens once when two people press it together", () => {
    const queue = after(queueOf("abc"), skip("a"), skip("b"));
    const [one, two] = [previousOf(queue, id("x"))!, previousOf(queue, id("y"))!];
    expect(names(after(queue, one, two))).toBe("xc");
  });
  it("forgets removed and cleared ones, and those of long ago", () => {
    const removed = after(queueOf("ab"), { type: "queue.remove", queueId: id("a") });
    expect(after(removed, { type: "queue.clear" }).history).toEqual([]);
    const items = Array.from({ length: MAX_HISTORY + 5 }, (_, i) => item(`1${i}`));
    let queue: Queue = { ...EMPTY_QUEUE, items };
    for (const { queueId } of items) queue = after(queue, { type: "queue.skip", queueId });
    expect(queue.history).toEqual(items.slice(5));
  });
});

describe("autoplay (Q18)", () => {
  const auto = (name: string): QueueItem => ({ ...item(name), auto: true });
  const on: Partial<Queue> = { isAutoplay: true };
  it("comes after what people add, also when they take turns", () => {
    const queue = queueOf("", { ...on, items: [item("a"), auto("z")] });
    expect(names(after(queue, add("bc")))).toBe("abcz");
    expect(names(after({ ...queue, takeTurns: true }, add("bc")))).toBe("abcz");
    expect(names(after(queueOf("", { ...on, items: [auto("z")] }), add("b")))).toBe("zb");
  });
  it("takes its choices along when switched off, but not the playing one", () => {
    const queue = queueOf("", { ...on, items: [auto("y"), item("a"), auto("z")] });
    expect(names(after(queue, { type: "playback.set", isAutoplay: false }))).toBe("ya");
    expect(names(after(queue, { type: "playback.set", isMuted: true }))).toBe("yaz");
  });
});

describe("who added it (Q13)", () => {
  const command = (addedBy?: string) =>
    queueCommand.safeParse({
      id: id("x"),
      type: "queue.add",
      items: [{ ...item("a"), ...(addedBy !== undefined && { addedBy }) }],
    });
  it("is optional, tidied up, and not too long", () => {
    expect(command().data).toMatchObject({ items: [item("a")] });
    expect(command("  Ana ").data).toMatchObject({ items: [{ addedBy: "Ana" }] });
    expect(command("x".repeat(21)).success).toBe(false);
    expect(command(" ").success).toBe(false);
  });
  it("stays with the item when it is removed and put back", () => {
    const queue = after(queueOf("a"), {
      type: "queue.add",
      items: [{ ...item("b"), addedBy: "Ana" }],
    });
    const remove: QueueAction = { type: "queue.remove", queueId: id("b") };
    expect(after(queue, remove, undoOf(queue, remove)!)).toEqual(queue);
  });
});

describe("taking turns (Q14, Q15)", () => {
  const device = { A: "a".repeat(12), B: "b".repeat(12), C: "c".repeat(12) };
  type Name = keyof typeof device;
  /** "A1 B1": items named after the device that added them. */
  const of = (list: string) =>
    list
      .split(" ")
      .filter(Boolean)
      .map((name) => ({ ...item(name), device: device[name[0] as Name] }));
  const turns = (list: string, changes: Partial<Queue> = {}): Queue => ({
    ...EMPTY_QUEUE,
    takeTurns: true,
    items: of(list),
    ...changes,
  });
  const adding = (list: string): QueueAction => ({ type: "queue.add", items: of(list) });
  const shown = (queue: Queue) => queue.items.map((i) => i.queueId.replace(/^0+/, "")).join(" ");

  it.each([
    // The first item is playing, so it takes no turn.
    ["A1 A2 A3 A4", "B1", "A1 A2 B1 A3 A4"],
    ["A1 A2 A3 A4", "B1 B2 B3 B4", "A1 A2 B1 A3 B2 A4 B3 B4"],
    ["A1 A2 B1 A3 B2 A4", "C1 C2", "A1 A2 B1 C1 A3 B2 C2 A4"],
    ["B1 A1 A2", "B2", "B1 A1 B2 A2"],
    ["A1", "B1 A2 A3 B2", "A1 B1 A2 A3 B2"],
    ["A1 A2", "A3 A4", "A1 A2 A3 A4"],
    ["", "A1 A2 A3", "A1 A2 A3"],
    // What was queued before stays where it is, and holds nobody else up.
    ["A1 A2 A3 A4 B1", "C1", "A1 A2 C1 A3 A4 B1"],
    ["A1 A2 A3 A4 B1", "B2", "A1 A2 A3 A4 B1 B2"],
  ])("%s, then %s, gives %s", (before, added, expected) => {
    expect(shown(after(turns(before), adding(added)))).toBe(expected);
  });
  it("counts items without a device as one device", () => {
    const queue = turns("", { items: [..."wxyz"].map(item) });
    expect(shown(after(queue, adding("A1")))).toBe("w x A1 y z");
  });
  it("is off at first, and switching it moves nothing", () => {
    expect(EMPTY_QUEUE.takeTurns).toBe(false);
    const off = turns("A1 A2 A3", { takeTurns: false });
    expect(shown(after(off, adding("B1")))).toBe("A1 A2 A3 B1");
    const on = after(off, { type: "queue.setTurns", takeTurns: true });
    expect([on.takeTurns, shown(on)]).toEqual([true, "A1 A2 A3"]);
    expect(after(on, { type: "queue.setTurns", takeTurns: true })).toBe(on);
  });
  it("still replaces the queue for a playlist, and still allows moving", () => {
    const queue = turns("A1 A2 A3");
    const play: QueueAction = {
      type: "queue.replace",
      queueIds: queue.items.map((i) => i.queueId),
      items: of("B1 B2 B3"),
    };
    expect(shown(after(queue, play))).toBe("B1 B2 B3");
    const move: QueueAction = { type: "queue.move", queueId: id("A3"), beforeId: id("A2") };
    expect(shown(after(queue, move))).toBe("A1 A3 A2");
  });
  it("keeps what fits, and leaves a paused room paused", () => {
    const items = Array.from({ length: MAX_QUEUE - 1 }, (_, i) => item(`1${i}`));
    const full = after(turns("", { items, isPaused: true }), adding("A1 A2"));
    expect([full.items.length, full.items[2], full.isPaused]).toEqual([
      MAX_QUEUE,
      of("A1")[0],
      true,
    ]);
  });
});

describe("moving (Q1, Q4)", () => {
  const move = (what: string, before: string | null): QueueAction => ({
    type: "queue.move",
    queueId: id(what),
    beforeId: before && id(before),
  });
  it.each([
    ["d", "b", "adbc"],
    ["b", "d", "acbd"],
    ["b", null, "acdb"],
    ["d", "a", "adbc"], // Never in front of the playing one.
    ["a", "c", "abcd"], // The playing one stays.
    ["b", "c", "abcd"],
    ["b", "b", "abcd"],
    ["x", "b", "abcd"],
    ["b", "x", "abcd"],
  ])("%s before %s gives %s", (what, before, expected) => {
    expect(names(after(queueOf("abcd"), move(what, before)))).toBe(expected);
  });
});

describe("play now (Q5)", () => {
  const play = (name: string): QueueAction => ({ type: "queue.playNow", queueId: id(name) });
  it("moves to the front, and the interrupted video is next", () => {
    expect(names(after(queueOf("abcd"), play("c")))).toBe("cabd");
  });
  it("continues a paused room", () => {
    expect(after(queueOf("ab", { isPaused: true }), play("b")).isPaused).toBe(false);
  });
  it("does nothing for the playing or a missing item", () => {
    const queue = queueOf("ab");
    expect(after(queue, play("a"))).toBe(queue);
    expect(after(queue, play("x"))).toBe(queue);
  });
});

describe("next, remove, clear and shuffle (Q6, Q8)", () => {
  const skip = (name: string): QueueAction => ({ type: "queue.skip", queueId: id(name) });
  const shuffle = (seed: number): QueueAction => ({ type: "queue.shuffle", seed });

  it("skips once, however often it is asked", () => {
    expect(names(after(queueOf("abc"), skip("a"), skip("a")))).toBe("bc");
  });
  it("moves on with repeat too", () => {
    expect(names(after(queueOf("abc", { isRepeat: true }), skip("a")))).toBe("bc");
  });
  it("removes any item, and clears all", () => {
    const remove: QueueAction = { type: "queue.remove", queueId: id("b") };
    expect(names(after(queueOf("abc"), remove, remove))).toBe("ac");
    expect(names(after(queueOf("abc"), { type: "queue.clear" }))).toBe("");
  });
  it("shuffles everything but the playing item, the same way for the same seed", () => {
    const queue = queueOf("abcdefgh");
    const once = names(after(queue, shuffle(1)));
    expect(once[0]).toBe("a");
    expect([...once].sort().join("")).toBe("abcdefgh");
    expect(names(after(queue, shuffle(1)))).toBe(once);
    expect(names(after(queue, shuffle(2)))).not.toBe(once);
  });
});

describe("playing a playlist instead (Y2)", () => {
  const play = (list: string, instead: string): QueueAction => ({
    type: "queue.replace",
    queueIds: [...instead].map(id),
    items: [...list].map(item),
  });
  it("replaces the queue and starts", () => {
    const queue = after(queueOf("abc", { isPaused: true }), play("xy", "abc"));
    expect([names(queue), queue.isPaused]).toEqual(["xy", false]);
  });
  it("keeps what someone else added meanwhile, also when undone (Q12)", () => {
    const seen = queueOf("abc");
    const undo = undoOf(seen, play("xy", "abc"))!;
    const now = after(seen, add("n"), play("xy", "abc"), add("m"));
    expect(names(now)).toBe("xynm");
    expect(names(after(now, undo))).toBe("abcnm");
  });
  it("can be undone in an empty room", () => {
    const undo = undoOf(EMPTY_QUEUE, play("xy", ""))!;
    expect(queueCommand.safeParse({ ...undo, id: id("u") }).success).toBe(true);
    expect(after(EMPTY_QUEUE, play("xy", ""), undo).items).toEqual([]);
  });
});

describe("undo (Q7)", () => {
  const undo = (queue: Queue, action: QueueAction) => {
    const back = undoOf(queue, action);
    return back ? after(queue, action, back) : null;
  };
  it.each<QueueAction>([
    { type: "queue.remove", queueId: id("a") },
    { type: "queue.remove", queueId: id("c") },
    { type: "queue.remove", queueId: id("e") },
    { type: "queue.clear" },
    { type: "queue.shuffle", seed: 5 },
  ])("restores the order after $type $queueId", (action) => {
    expect(names(undo(queueOf("abcde"), action)!)).toBe("abcde");
  });
  it("keeps what others did in between", () => {
    const queue = queueOf("abcd");
    const clear: QueueAction = { type: "queue.clear" };
    expect(names(after(queue, clear, add("x"), undoOf(queue, clear)!))).toBe("abcdx");
    const shuffle: QueueAction = { type: "queue.shuffle", seed: 3 };
    expect(names(after(queue, shuffle, add("x"), undoOf(queue, shuffle)!))).toBe("abcdx");
  });
  it("puts an item next when the one before it was played meanwhile", () => {
    const queue = queueOf("abcd");
    const remove: QueueAction = { type: "queue.remove", queueId: id("b") };
    const skip: QueueAction = { type: "queue.skip", queueId: id("a") };
    expect(names(after(queue, remove, skip, undoOf(queue, remove)!))).toBe("cbd");
  });
  it("is not offered when nothing changed", () => {
    expect(undoOf(EMPTY_QUEUE, { type: "queue.clear" })).toBeNull();
    expect(undoOf(queueOf("ab"), { type: "queue.shuffle", seed: 1 })).toBeNull();
  });
});

describe("controls (Q9)", () => {
  it("change only what is given", () => {
    const queue = after(queueOf("a"), { type: "playback.set", volume: 30, isMuted: true });
    expect(queue).toEqual(queueOf("a", { volume: 30, isMuted: true }));
    expect(after(queue, { type: "playback.set", volume: 30 })).toBe(queue);
  });
  it.each([-1, 101, 1.5])("refuse the volume %s", (volume) => {
    const command = { id: id("a"), type: "playback.set", volume };
    expect(queueCommand.safeParse(command).success).toBe(false);
  });
});

it("never breaks the queue, whatever the order of actions", () => {
  const random = createRandom(42);
  let queue = EMPTY_QUEUE;
  for (let i = 0; i < 5000; i += 1) {
    const action = randomAction(random, queue);
    const before = JSON.stringify(queue);
    const next = applyAction(queue, action);
    expect(JSON.stringify(queue)).toBe(before); // The old copy is left alone.
    expect(new Set(next.items.map((x) => x.queueId)).size).toBe(next.items.length);
    expect(next.items.length).toBeLessThanOrEqual(MAX_QUEUE);
    queue = next;
  }
});
