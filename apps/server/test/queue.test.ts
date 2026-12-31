import {
  applyAction,
  createRandom,
  EMPTY_QUEUE,
  previousOf,
  type CommandReply,
  type Queue,
  type QueueAction,
  type QueueApplied,
  type QueueItem,
  type Room,
  type RoomSnapshot,
} from "@pqu/shared";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { randomAction } from "../../../packages/shared/test/randomAction.js";
import { startServer } from "../src/server.js";
import { outcome, startTestServer, type Browser, type Client } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let room: Room;

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom();
});
afterEach(() => server.stop());

const newId = () => randomBytes(6).toString("hex");
const add = (count = 1): QueueAction => ({
  type: "queue.add",
  items: Array.from({ length: count }, () => ({ queueId: newId(), videoId: TEST_VIDEOS[0]!.id })),
});

/** A device that follows the queue the simplest way: change by change. */
class Device {
  rev = -1;
  /** How often it missed a change. Only a second server may cause that. */
  gaps = 0;
  queue: Queue = EMPTY_QUEUE;
  constructor(readonly client: Client) {
    client.on("room:snapshot", (snapshot: RoomSnapshot) => {
      this.rev = snapshot.rev;
      this.queue = snapshot.queue;
    });
    client.on("queue:applied", ({ rev, command }: QueueApplied) => {
      if (rev !== this.rev + 1) {
        this.gaps += 1;
        client.emit("room:resync");
        return;
      }
      this.rev = rev;
      this.queue = applyAction(this.queue, command);
    });
  }
  send = (action: QueueAction, id = newId()): Promise<CommandReply> =>
    this.client.emitWithAck("room:command", { ...action, id });
}

async function enter(roomId = room.id) {
  const browser = server.browser();
  await browser.enter(roomId);
  const device = new Device(browser.connect());
  await vi.waitFor(() => expect(device.rev).toBeGreaterThanOrEqual(0), 5000);
  return device;
}
const saved = async (roomId = room.id) => (await server.db.queues.findOne({ _id: roomId }))!;

describe("the shared queue", () => {
  it("reaches the room's devices, and no other room's", async () => {
    const kitchen = await admin.createRoom("1234", "Kitchen");
    const [a, b, cook] = [await enter(), await enter(), await enter(kitchen.id)];
    expect(await a.send(add(2))).toEqual({ ok: true, rev: 1 });
    await vi.waitFor(() => expect(b.queue.items).toHaveLength(2));
    expect(cook.rev).toBe(0);
    expect(await server.db.queues.countDocuments()).toBe(1);
  });

  it("keeps what two people add at the same moment (Q12)", async () => {
    const [a, b] = [await enter(), await enter()];
    await Promise.all([...Array(10)].flatMap(() => [a.send(add()), b.send(add())]));
    expect((await saved()).items).toHaveLength(20);
    await vi.waitFor(() => expect(a.queue).toEqual(b.queue));
  });

  it("ends the same everywhere after random changes from three devices", async () => {
    const random = createRandom(7);
    const devices = [await enter(), await enter(), await enter()];
    for (let round = 0; round < 60; round += 1) {
      await Promise.all(devices.map((d) => d.send(randomAction(random, d.queue))));
    }
    // Autoplay may still be adding one.
    const end = await vi.waitFor(async () => {
      const doc = await saved();
      devices.forEach((d) => expect(d.rev).toBe(doc.rev));
      return doc;
    });
    const { _id, rev, applied, ...queue_ } = end;
    for (const { queue, gaps } of devices) {
      expect(gaps).toBe(0);
      expect(queue).toEqual(queue_);
    }
    // A device that comes later gets the same.
    expect((await enter()).queue).toEqual(devices[0]!.queue);
  });

  it("shows everyone who added a video, also next to older items without a name (Q13)", async () => {
    const [a, b] = [await enter(), await enter()];
    await a.send(add());
    const [item] = (add() as { items: QueueItem[] }).items;
    await a.send({ type: "queue.add", items: [{ ...item!, addedBy: "Ana" }] });
    await vi.waitFor(() => expect(b.queue.items).toHaveLength(2));
    expect(b.queue.items.map((i) => i.addedBy)).toEqual([undefined, "Ana"]);
    // A device that comes later reads them from the database.
    expect((await enter()).queue).toEqual(b.queue);
  });

  it("takes a full queue with the longest names in one command (Q11)", async () => {
    const a = await enter();
    const { items } = add(1000) as { items: QueueItem[] };
    const named = items.map((item) => ({ ...item, addedBy: "名".repeat(20) }));
    expect((await a.send({ type: "queue.add", items: named })).ok).toBe(true);
    expect((await saved()).items).toMatchObject(named);
  });

  it("takes turns by device, whatever a device calls itself (Q14, Q15)", async () => {
    const browser = server.browser();
    await browser.enter(room.id);
    const [a, aTab] = [new Device(browser.connect()), new Device(browser.connect())];
    await vi.waitFor(() => expect(Math.min(a.rev, aTab.rev)).toBe(0), 5000);
    const b = await enter();
    await a.send({ type: "queue.setTurns", takeTurns: true });
    await a.send(add(4));
    await b.send(add(1));
    const [first] = b.queue.items;
    // Another tab is the same device, and pretending to be another one does not help.
    const { items } = add(1) as { items: QueueItem[] };
    const fake = items.map((item) => ({ ...item, addedBy: "Ben", device: "f".repeat(12) }));
    await aTab.send({ type: "queue.add", items: fake });
    await vi.waitFor(() => expect(b.queue.items).toHaveLength(6));
    const whose = b.queue.items.map((item) => (item.device === first!.device ? "a" : "b"));
    expect(whose.join("")).toBe("aabaaa");
    expect(b.queue.items.at(-1)).toMatchObject({ addedBy: "Ben", device: first!.device });
    expect((await enter()).queue).toEqual(b.queue);
  });

  it("opens a queue that was saved before names and turns", async () => {
    const [item] = (add() as { items: QueueItem[] }).items;
    const old = { rev: 3, applied: [], items: [item!], isPaused: true, isRepeat: false };
    await server.db.queues.insertOne({ _id: room.id, ...old, volume: 50, isMuted: false } as never);
    const a = await enter();
    expect(a.queue).toEqual({
      items: [item],
      history: [],
      isAutoplay: true,
      isPaused: true,
      isRepeat: false,
      volume: 50,
      isMuted: false,
      takeTurns: false,
    });
    expect(await a.send(add())).toEqual({ ok: true, rev: 4 });
  });

  it("carries out a repeated command once", async () => {
    const a = await enter();
    await a.send(add(5));
    const shuffle: QueueAction = { type: "queue.shuffle", seed: 1 };
    const id = newId();
    const first = await a.send(shuffle, id);
    expect(await a.send(shuffle, id)).toEqual(first);
    expect((await saved()).rev).toBe(2);
  });

  it("answers without a new revision when nothing changes", async () => {
    const a = await enter();
    expect(await a.send({ type: "queue.clear" })).toEqual({ ok: true, rev: 0 });
    expect(await server.db.queues.countDocuments()).toBe(0);
  });

  it("refuses unknown videos and malformed commands", async () => {
    const a = await enter();
    const items = [{ queueId: newId(), videoId: "AAAAAAAAAAA" }];
    expect(await a.send({ type: "queue.add", items })).toMatchObject({ code: "INVALID" });
    const bad = { type: "queue.nonsense" } as unknown as QueueAction;
    expect(await a.send(bad)).toMatchObject({ code: "INVALID" });
    expect(await a.send(add(1001))).toMatchObject({ code: "INVALID" });
    expect((await a.send(add(1000))).ok).toBe(true);
  });

  it("survives a second server saving at the same time", async () => {
    const other = await startServer(server.config);
    const a = await enter();
    const run = (action: QueueAction) => a.send(action);
    await Promise.all(
      [...Array(5)].flatMap(() => [
        run(add()).catch(() => null),
        other.queues.run(room.id, { ...add(), id: newId() }, () => {}),
      ]),
    );
    const doc = await saved();
    expect(doc.items).toHaveLength(10);
    expect(doc.rev).toBe(10);
    await a.send(add()); // Whatever this device missed, it notices now at the latest.
    await vi.waitFor(() => expect(a.queue.items).toHaveLength(11));
    expect(a.gaps).toBeGreaterThan(0);
    await other.close();
  });

  it("goes away with its room, also when a command was on its way", async () => {
    const a = await enter();
    await a.send(add());
    const late = a.client.timeout(1000).emitWithAck("room:command", { ...add(), id: newId() });
    late.catch(() => {}); // The connection may end before the answer.
    expect((await admin.send("DELETE", `/rooms/${room.id}`)).status).toBe(204);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await server.db.queues.countDocuments()).toBe(0);
  });

  it("is still there for a device that comes back", async () => {
    const [a, b] = [await enter(), await enter()];
    await a.send(add(3));
    a.client.disconnect();
    await b.send(add(2));
    a.client.connect();
    expect(await outcome(a.client)).toBe("connected");
    await vi.waitFor(() => expect(a.queue.items).toHaveLength(5));
  });
});

describe("previous (Q17)", () => {
  it("is remembered by the room, with the video's details", async () => {
    const a = await enter();
    await a.send({ type: "playback.set", isAutoplay: false });
    await a.send(add(1));
    const [{ queueId }] = a.queue.items as [QueueItem];
    await a.send({ type: "queue.remove", queueId, ended: true });
    const client = a.client;
    const again = new Promise<RoomSnapshot>((done) => client.once("room:snapshot", done));
    client.emit("room:resync");
    expect((await again).videos.map((video) => video.id)).toEqual([TEST_VIDEOS[0]!.id]);
    expect((await a.send(previousOf(a.queue, newId())!)).ok).toBe(true);
    await vi.waitFor(() => expect(a.queue.items).toHaveLength(1));
    expect(a.queue.history).toEqual([]);
  });
});

describe("autoplay (Q18)", () => {
  const [A, B, C] = TEST_VIDEOS.filter((video) => video.playable).map((video) => video.id);
  const put = (videoId: string): QueueAction => ({
    type: "queue.add",
    items: [{ queueId: newId(), videoId }],
  });
  const autoplay = (isAutoplay: boolean): QueueAction => ({ type: "playback.set", isAutoplay });
  const ids = (device: Device) => device.queue.items.map((item) => item.videoId);
  const leave = (device: Device, ended: boolean) => {
    const { queueId } = device.queue.items[0]!;
    return device.send({ type: "queue.remove", queueId, ...(ended && { ended: true }) });
  };

  it("is on at first, and has a video from the library ready while the last one plays", async () => {
    const browser = server.browser();
    await browser.enter(room.id);
    const a = new Device(browser.connect());
    await vi.waitFor(() => expect(a.rev).toBe(0), 5000);
    await browser.send("POST", "/library", { videoIds: [B, C] });
    await a.send(put(A!));
    await vi.waitFor(() => expect(a.queue.items).toHaveLength(2));
    expect(a.queue.items[1]).toMatchObject({ auto: true });

    // Through the whole library before anything comes again.
    const played = [ids(a)[0]!];
    for (let i = 0; i < 5; i += 1) {
      await leave(a, true);
      await vi.waitFor(() => expect(a.queue.items).toHaveLength(2));
      played.push(ids(a)[0]!);
    }
    expect(new Set(played.slice(0, 3))).toEqual(new Set([A, B, C]));
    expect(played.slice(3)).toEqual(played.slice(0, 3));
  });

  it("goes on after the last video, but not after clearing", async () => {
    const a = await enter();
    await a.send(put(A!));
    await a.send(put(B!));
    await a.send({ type: "queue.clear" });
    await a.send(put(A!));
    await vi.waitFor(() => expect(ids(a)).toEqual([A, B]));
    await a.send({ type: "queue.clear" });
    await a.send({ type: "playback.set", volume: 40 });
    await new Promise((done) => setTimeout(done, 300));
    expect(ids(a)).toEqual([]);
  });

  it("does nothing with nothing else in the library", async () => {
    const a = await enter();
    await a.send(put(A!));
    await new Promise((done) => setTimeout(done, 300));
    expect(ids(a)).toEqual([A]);
  });

  it("is switched on once in rooms from before it was on at first", async () => {
    const { updates } = server.db;
    const isDone = () =>
      vi.waitFor(async () => expect(await updates.countDocuments()).toBe(1), 10_000);
    const a = await enter();
    await a.send(autoplay(false));
    await isDone();
    // As if this room was made by the old version, which did not know the update.
    await updates.deleteMany();
    const newer = await startServer(server.config);
    await isDone();
    expect(await saved()).toMatchObject({ isAutoplay: true, rev: 2 });

    // The device missed that, notices with the next change, and can switch it off for good.
    await a.send(autoplay(false));
    await vi.waitFor(() => expect(a.queue.isAutoplay).toBe(false));
    await newer.db.ensureIndexes();
    expect(await saved()).toMatchObject({ isAutoplay: false, rev: 3 });
    await newer.close();
  });

  it("does nothing while it is off", async () => {
    const a = await enter();
    await a.send(autoplay(false));
    await a.send(put(B!));
    await a.send(put(A!));
    await leave(a, true);
    await new Promise((done) => setTimeout(done, 300));
    expect(ids(a)).toEqual([A]);
    await a.send(autoplay(true));
    await vi.waitFor(() => expect(ids(a)).toEqual([A, B]));
  });
});
