import { gunzipSync, gzipSync } from "node:zlib";
import { PASSWORD_HEADER, type Room } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { ROOM_COLLECTIONS } from "../src/backupFile.js";
import { addBeside, markReady, startBeside } from "../src/db/swap.js";
import { startServer } from "../src/server.js";
import { createPause } from "../src/services/pause.js";
import { ADMIN_PASSWORD, outcome, startTestServer, type Browser } from "./helpers.js";

// Replacing whole collections is slow on a busy disk, next to all the other tests.
vi.setConfig({ testTimeout: 60_000 });

const videoIds = TEST_VIDEOS.map((video) => video.id);
let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let room: Room;

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom("4321");
});
afterEach(() => server.stop());

const post = (url: string, body: BodyInit, by = admin, headers: Record<string, string> = {}) =>
  fetch(`${server.base}/api${url}`, {
    method: "POST",
    headers: { cookie: by.cookieHeader, "content-type": "application/octet-stream", ...headers },
    body,
  });
const save = async () => {
  const res = await post("/admin/backup", JSON.stringify({ password: ADMIN_PASSWORD }), admin, {
    "content-type": "application/json",
  });
  expect(res.status).toBe(200);
  return new Uint8Array(await res.arrayBuffer());
};
const restore = (file: Uint8Array<ArrayBuffer>, password = ADMIN_PASSWORD) =>
  post("/admin/restore", file, admin, { [PASSWORD_HEADER]: encodeURIComponent(password) });
const check = async (file: Uint8Array<ArrayBuffer>) => {
  const res = await post("/admin/backup/check", file);
  return { status: res.status, body: await res.json() };
};
const linesOf = (file: Uint8Array) => gunzipSync(file).toString().trim().split("\n");
const fileOf = (lines: string[]) => new Uint8Array(gzipSync(lines.join("\n")));
const collections = async () =>
  (await server.db.raw.listCollections().toArray()).map(({ name }) => name);

async function enterWithVideos() {
  const device = server.browser();
  await device.enter(room.id, "4321");
  await device.send("POST", "/library", { videoIds });
  await device.send("POST", "/playlists", { name: "Party", videoIds: videoIds.slice(0, 3) });
  return device;
}

describe("a backup from the admin page (A8)", () => {
  it("needs the admin, and the password once more", async () => {
    const guest = server.browser();
    for (const url of ["/admin/backup", "/admin/backup/check", "/admin/restore"]) {
      expect((await post(url, "x", guest)).status).toBe(401);
    }
    const file = await save();
    await admin.send("PUT", "/admin/trust", { password: ADMIN_PASSWORD });
    const wrong = await admin.send("POST", "/admin/backup", { password: "wrong" });
    expect(wrong.body.error).toMatchObject({ code: "WRONG_PASSWORD", attemptsLeft: 4 });
    expect((await restore(file, "wrong too")).status).toBe(401);
    expect((await restore(file, "")).status).toBe(400);
    expect((await admin.send("POST", "/admin/backup", {})).status).toBe(400);
  });

  it("holds the rooms, but neither the admin password nor sign-ins", async () => {
    await enterWithVideos();
    const names = new Set(linesOf(await save()).map((line) => JSON.parse(line)[0]));
    expect([...names].sort()).toEqual(["backup", "library", "playlists", "rooms", "videos"]);
  });

  it("is compared with what is there now", async () => {
    await enterWithVideos();
    const before = Date.now();
    const file = await save();
    await admin.createRoom("1111", "Kitchen");
    const { body } = await check(file);
    expect(body).toEqual({
      file: { madeAt: expect.any(Number), rooms: 1, videos: 10, playlists: 1 },
      now: { rooms: 2, videos: 10, playlists: 1 },
    });
    expect(body.file.madeAt).toBeGreaterThanOrEqual(before);
    // Files from before the first line was added.
    expect((await check(fileOf(linesOf(file).slice(1)))).body.file.madeAt).toBeNull();
  });
});

describe("a restore (A8)", () => {
  it("replaces everything, and signs every device out", async () => {
    const device = await enterWithVideos();
    const file = await save();
    await server.db.usage.insertOne({ _id: "2026-01-01", searches: 7 });
    await admin.send("DELETE", `/admin/rooms/${room.id}/library`);
    await admin.send("PATCH", `/rooms/${room.id}`, { name: "Renamed" });
    const kitchen = await admin.createRoom("1111", "Kitchen");
    const client = device.connect();
    const reason = new Promise((resolve) => client.once("room:closed", resolve));
    expect(await outcome(client)).toBe("connected");

    expect((await restore(file)).status).toBe(204);
    expect(await reason).toBe("restored");
    expect(await outcome(device.connect())).toBe("SIGNED_OUT");
    const { rooms } = (await admin.send("GET", "/rooms")).body;
    expect(rooms).toEqual([{ ...room, devices: 0 }]);
    expect((await device.enter(kitchen.id, "1111")).status).toBe(404);
    expect((await device.enter(room.id, "4321")).status).toBe(200);
    expect((await device.send("GET", "/library")).body.videos).toHaveLength(10);
    expect((await device.send("GET", "/playlists")).body.playlists).toHaveLength(1);
    // Untouched: the admin's sign-in, the password and the usage history.
    expect((await admin.send("GET", "/admin/session")).body.signedIn).toBe(true);
    expect((await admin.send("POST", "/admin/session", { password: ADMIN_PASSWORD })).status).toBe(
      204,
    );
    expect(await server.db.usage.countDocuments()).toBe(1);
    // Nothing is left behind, and the new collections have their indexes.
    expect((await collections()).filter((name) => name.startsWith("restore_"))).toEqual([]);
    expect(await server.db.library.indexes()).toHaveLength(5);
  });

  it("makes an older backup searchable without punctuation (L10)", async () => {
    await enterWithVideos();
    const _id = `${room.id}:${videoIds[0]}`;
    await server.db.library.updateOne({ _id }, { $set: { searchText: "that’s r&b" } });
    expect((await restore(await save())).status).toBe(204);
    expect((await server.db.library.findOne({ _id }))?.searchText).toBe("thats r and b");
  });

  it("ignores the admin password in a file from the backup command", async () => {
    const lines = linesOf(await save());
    const settings = JSON.stringify(["settings", { _id: "admin", auth: { salt: "a", hash: "b" } }]);
    expect((await restore(fileOf([...lines, settings]))).status).toBe(204);
    expect((await admin.send("GET", "/admin/session")).body.signedIn).toBe(true);
  });

  it("brings the queue back, stopped, and later than any change on its way", async () => {
    const queueId = "abcdefabcdef";
    const progress = { queueId, position: 12, playing: true };
    const items = [{ queueId, videoId: videoIds[0]! }];
    const queue = {
      isPaused: false,
      isRepeat: false,
      volume: 80,
      isMuted: false,
      takeTurns: false,
      isAutoplay: false,
      history: [],
    };
    await server.db.queues.insertOne({ _id: room.id, rev: 5, applied: ["x"], items, ...queue });
    await server.db.players.insertOne({
      _id: room.id,
      playerId: queueId,
      expiresAt: new Date(Date.now() + 60_000),
      progress,
      progressAt: new Date(),
    });
    const file = await save();
    await server.db.queues.updateOne({ _id: room.id }, { $set: { rev: 90, items: [] } });
    expect((await restore(file)).status).toBe(204);
    const restored = await server.db.queues.findOne({ _id: room.id });
    expect(restored).toMatchObject({ items, applied: [], volume: 80 });
    expect(restored!.rev).toBeGreaterThan(1000);
    expect(await server.db.players.findOne({ _id: room.id })).toMatchObject({
      playerId: null,
      progress: { ...progress, playing: false },
    });
  });

  it("changes nothing when the file is damaged or of something else", async () => {
    const device = await enterWithVideos();
    const file = await save();
    const lines = linesOf(file);
    const roomLine = lines.find((line) => line.startsWith('["rooms"'))!;
    const bad = {
      "cut off": file.slice(0, file.length - 20),
      "not zipped": new TextEncoder().encode("hello"),
      "something else": fileOf(['["other",{"a":1}]']),
      empty: fileOf([]),
      "a room without its PIN": fileOf([lines[0]!, '["rooms",{"_id":"0123456789abcdef"}]']),
      "the same room twice": fileOf([...lines, roomLine]),
      "a newer version": fileOf([lines[0]!.replace(/"version":\{[^}]*\}/, '"version":99')]),
    };
    for (const [what, content] of Object.entries(bad)) {
      const res = await restore(content);
      expect(res.status, what).toBe(400);
      expect((await res.json()).error.message, what).toMatch(/damaged|not a backup|newer version/);
    }
    expect((await device.send("GET", "/library")).body.videos).toHaveLength(10);
    expect((await collections()).filter((name) => name.startsWith("restore_"))).toEqual([]);
  });

  it("is finished at the next start when the server stopped in the middle", async () => {
    const device = await enterWithVideos();
    const doc = (await server.db.rooms.findOne({ _id: room.id }))!;
    await startBeside(server.db.raw, ROOM_COLLECTIONS);
    await addBeside(server.db.raw, "rooms", [{ ...doc, name: "Restored" }]);
    await markReady(server.db.raw);
    // Stopped after the first of the collections.
    await server.db.raw.renameCollection("restore_library", "library", { dropTarget: true });

    const second = await startServer(server.config);
    await second.db.ensureIndexes();
    expect((await admin.send("GET", "/rooms")).body.rooms[0].name).toBe("Restored");
    expect(await server.db.playlists.countDocuments()).toBe(0);
    expect((await device.send("GET", "/session")).body).toEqual({ room: null });
    expect((await collections()).filter((name) => name.startsWith("restore_"))).toEqual([]);
    await second.close();
  });

  it("holds other changes back while it runs", async () => {
    const pause = createPause();
    let finish = () => {};
    const running = pause.during(() => new Promise<void>((resolve) => (finish = resolve)));
    expect(pause.refuseIfOn).toThrow("being restored");
    await expect(pause.during(async () => {})).rejects.toThrow("being restored");
    finish();
    await running;
    expect(pause.refuseIfOn).not.toThrow();
  });
});
