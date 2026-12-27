import {
  applyAction,
  createRandom,
  EMPTY_QUEUE,
  type CommandReply,
  type Queue,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshot,
} from "@pqu/shared";
import { describe, expect, it } from "vitest";
import { randomAction } from "../../../packages/shared/test/randomAction";
import {
  addLocal,
  MAX_WAIT_MS,
  NEW_SYNC,
  onApplied,
  onReply,
  onSnapshot,
  type Sync,
} from "../src/live/sync";

const item = (n: number) => ({ queueId: String(n).padStart(12, "0"), videoId: "jNQXAC9IVRw" });
const add = (n: number): QueueCommand => ({
  id: String(n).padStart(12, "c"),
  type: "queue.add",
  items: [item(n)],
});
const start = onSnapshot(NEW_SYNC, { rev: 5, queue: EMPTY_QUEUE, videos: [], applied: [] }, 0).sync;

describe("one device", () => {
  it("shows its own change at once, and once only", () => {
    const local = addLocal(start, add(1), 0);
    expect(local.shown.items).toEqual([item(1)]);
    const { sync } = onApplied(local, { rev: 6, command: add(1), videos: [] });
    expect(sync).toMatchObject({ rev: 6, waiting: [], shown: { items: [item(1)] } });
  });
  it("puts someone else's earlier change in front of its own", () => {
    const local = addLocal(start, add(1), 0);
    const { sync } = onApplied(local, { rev: 6, command: add(2), videos: [] });
    expect(sync.shown.items).toEqual([item(2), item(1)]);
  });
  it("takes a refused change back", () => {
    const local = addLocal(start, add(1), 0);
    const refused: CommandReply = { ok: false, code: "INVALID", message: "" };
    expect(onReply(local, add(1).id, refused).sync.shown.items).toEqual([]);
  });
  it("notices a missed change", () => {
    expect(onApplied(start, { rev: 7, command: add(1), videos: [] }).missed).toBe(true);
    expect(onReply(start, add(1).id, { ok: true, rev: 6 }).missed).toBe(true);
  });
  it("sends again what a fresh copy lacks, unless it waited too long", () => {
    let sync = addLocal(start, add(1), 0);
    sync = addLocal(sync, add(2), 10_000);
    sync = addLocal(sync, add(3), 20_000);
    const snapshot: RoomSnapshot = {
      rev: 6,
      queue: { ...EMPTY_QUEUE, items: [item(2)] },
      videos: [],
      applied: [add(2).id],
    };
    const result = onSnapshot(sync, snapshot, MAX_WAIT_MS + 1);
    expect(result.resend).toEqual([add(3)]);
    expect(result.givenUp).toBe(1);
    expect(result.sync.shown.items).toEqual([item(2), item(3)]);
  });
});

it("always sends what the player did while it was offline (P5)", () => {
  const ended: QueueCommand = {
    id: "e".repeat(12),
    type: "queue.remove",
    queueId: item(1).queueId,
  };
  const queue = { ...EMPTY_QUEUE, items: [item(1), item(2)] };
  const snapshot = { rev: 9, queue, videos: [], applied: [] };
  const offline = addLocal(onSnapshot(NEW_SYNC, snapshot, 0).sync, ended, 0, true);
  expect(offline.shown.items).toEqual([item(2)]);
  const back = onSnapshot(offline, snapshot, 60 * 60 * 1000);
  expect(back).toMatchObject({ resend: [ended], givenUp: 0 });
  expect(back.sync.shown.items).toEqual([item(2)]);
});

/**
 * Three devices and a server, with every message delayed, and connections that
 * drop and lose what was on its way. In the end all must show the same queue.
 */
it.each([1, 2, 3, 4, 5, 6, 7, 8])("devices always end up identical (run %i)", (seed) => {
  const random = createRandom(seed);
  const server = { rev: 0, queue: EMPTY_QUEUE as Queue, applied: [] as string[] };
  type Device = { sync: Sync; online: boolean; ready: boolean; toServer: Job[]; toDevice: Job[] };
  type Job = () => void;
  const devices: Device[] = [1, 2, 3].map(() => ({
    sync: NEW_SYNC,
    online: false,
    ready: false,
    toServer: [],
    toDevice: [],
  }));

  const send = (device: Device, command: QueueCommand) =>
    device.toServer.push(() => {
      if (!server.applied.includes(command.id)) {
        const next = applyAction(server.queue, command);
        if (next !== server.queue) {
          server.queue = next;
          server.rev += 1;
          server.applied.push(command.id);
          const change: QueueApplied = { rev: server.rev, command, videos: [] };
          for (const d of devices) {
            if (d.online) d.toDevice.push(() => d.ready && handle(d, onApplied(d.sync, change)));
          }
        }
      }
      const reply: CommandReply = { ok: true, rev: server.rev };
      device.toDevice.push(() => handle(device, onReply(device.sync, command.id, reply)));
    });
  const handle = (device: Device, result: { sync: Sync; missed: boolean }) => {
    device.sync = result.sync;
    if (result.missed) device.toServer.push(() => sendSnapshot(device));
  };
  const sendSnapshot = (device: Device) => {
    const snapshot = { ...server, applied: [...server.applied], videos: [] };
    device.toDevice.push(() => {
      const result = onSnapshot(device.sync, snapshot, 0);
      device.sync = result.sync;
      device.ready = true;
      result.resend.forEach((command) => send(device, command));
    });
  };
  const connect = (device: Device) => {
    device.online = true;
    sendSnapshot(device);
  };
  const drop = (device: Device) => {
    Object.assign(device, { online: false, ready: false, toServer: [], toDevice: [] });
  };

  let ids = 0;
  for (let step = 0; step < 4000; step += 1) {
    const device = devices[Math.floor(random() * 3)]!;
    const dice = random();
    if (!device.online) {
      if (dice < 0.3) connect(device);
    } else if (dice < 0.01) drop(device);
    else if (dice < 0.4 && device.ready) {
      ids += 1;
      const action = randomAction(random, device.sync.shown);
      const command = { ...action, id: String(ids).padStart(12, "0") };
      device.sync = addLocal(device.sync, command, 0);
      send(device, command);
    } else if (dice < 0.7) device.toServer.shift()?.();
    else device.toDevice.shift()?.();
  }
  devices.filter((d) => !d.online).forEach(connect);
  while (devices.some((d) => d.toServer.length + d.toDevice.length > 0)) {
    for (const d of devices) {
      d.toServer.shift()?.();
      d.toDevice.shift()?.();
    }
  }

  expect(server.rev).toBeGreaterThan(200);
  for (const { sync } of devices) {
    expect(sync.waiting).toEqual([]);
    expect(sync.rev).toBe(server.rev);
    expect(sync.shown).toEqual(server.queue);
  }
});
