import type { PlayerProgress, PlayerReply, PlayerState, Room } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { startServer } from "../src/server.js";
import { HIDDEN_PLACE_MS, PLACE_MS } from "../src/services/players.js";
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

const TV = "tvtvtvtvtvtv";
const PHONE = "phonephoneph";
const SONG = "songsongsong";
const at = (position: number, playing = true): PlayerProgress => ({
  queueId: SONG,
  position,
  playing,
});

async function enter() {
  const browser = server.browser();
  await browser.enter(room.id);
  const client = browser.connect();
  const seen: PlayerState[] = [];
  client.on("room:snapshot", ({ player }) => seen.push(player));
  client.on("player:state", (state) => seen.push(state));
  await vi.waitFor(() => expect(seen).toHaveLength(1), 5000);
  const update = (
    playerId: string,
    changes: { takeover?: boolean; hidden?: boolean; progress?: PlayerProgress } = {},
  ): Promise<PlayerReply> =>
    client.emitWithAck("player:update", {
      playerId,
      takeover: false,
      hidden: false,
      progress: null,
      ...changes,
    });
  return { browser, client: client as Client, seen, update };
}
const makeOlder = (ms: number) =>
  server.db.players.updateOne({ _id: room.id }, [
    {
      $set: {
        expiresAt: { $subtract: ["$expiresAt", ms] },
        progressAt: { $subtract: ["$progressAt", ms] },
      },
    },
  ]);

describe("the player's place", () => {
  it("is for one device, until another takes over (P1)", async () => {
    const [tv, phone] = [await enter(), await enter()];
    expect((await tv.update(TV)).ok).toBe(true);
    expect(await phone.update(PHONE)).toEqual({ ok: false, taken: true });
    expect((await phone.update(PHONE, { takeover: true })).ok).toBe(true);
    await vi.waitFor(() => expect(tv.seen.at(-1)?.playerId).toBe(PHONE));
    expect(await tv.update(TV)).toEqual({ ok: false, taken: true });
  });

  it("goes to one of two that ask together", async () => {
    const [tv, phone] = [await enter(), await enter()];
    const replies = await Promise.all([tv.update(TV), phone.update(PHONE)]);
    expect(replies.filter((reply) => reply.ok)).toHaveLength(1);
  });

  it("is free 90 seconds after a player was last heard from (P2)", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV);
    await makeOlder(PLACE_MS - 5000);
    expect((await phone.update(PHONE)).ok).toBe(false);
    await makeOlder(5000);
    expect((await phone.update(PHONE)).ok).toBe(true);
  });

  it("is kept for 12 hours by a player in the background (P2)", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV, { hidden: true });
    await makeOlder(HIDDEN_PLACE_MS - 5000);
    expect((await phone.update(PHONE)).ok).toBe(false);
    await makeOlder(5000);
    expect((await phone.update(PHONE)).ok).toBe(true);
  });

  it("is free at once when the player stops, or its page closes", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV);
    phone.client.emit("player:release", { playerId: PHONE }); // Not its own: ignored.
    expect((await phone.update(PHONE)).ok).toBe(false);
    tv.client.emit("player:release", { playerId: TV });
    await vi.waitFor(() => expect(phone.seen.at(-1)?.playerId).toBeNull());
    expect((await phone.update(PHONE)).ok).toBe(true);
    await phone.browser.send("POST", "/player/release", { playerId: PHONE });
    await vi.waitFor(() => expect(tv.seen.at(-1)?.playerId).toBeNull());
  });

  it("survives a server restart", async () => {
    const tv = await enter();
    await tv.update(TV, { progress: at(40) });
    const second = await startServer(server.config);
    const state = await second.db.players.findOne({ _id: room.id });
    expect(state).toMatchObject({ playerId: TV, progress: at(40) });
    await second.close();
  });

  it("goes away with the room", async () => {
    const tv = await enter();
    await tv.update(TV);
    await admin.send("DELETE", `/rooms/${room.id}`);
    expect(await server.db.players.countDocuments()).toBe(0);
  });
});

describe("progress", () => {
  it("reaches the other devices, and those that come later (Q10)", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV, { progress: at(12.5) });
    await vi.waitFor(() => expect(phone.seen.at(-1)?.progress).toMatchObject(at(12.5)));
    await makeOlder(3000);
    const late = await enter();
    expect(late.seen[0]?.progress?.ageMs).toBeGreaterThanOrEqual(3000);
  });

  it("is handed to the device that takes over (P6)", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV, { progress: at(60) });
    const reply = await phone.update(PHONE, { takeover: true });
    expect(reply).toMatchObject({ ok: true, state: { playerId: PHONE, progress: at(60) } });
  });

  it("stands still after the player stopped", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await tv.update(TV, { progress: at(60) });
    await makeOlder(10_000);
    tv.client.emit("player:release", { playerId: TV });
    await vi.waitFor(() => expect(phone.seen.at(-1)?.playerId).toBeNull());
    const progress = phone.seen.at(-1)!.progress!;
    expect(progress.playing).toBe(false);
    expect(progress.position).toBeGreaterThanOrEqual(70);
    expect(progress.position).toBeLessThan(72);
  });

  it("does not run on after a player disappeared", async () => {
    const tv = await enter();
    await tv.update(TV, { progress: at(60) });
    await makeOlder(60 * 60 * 1000);
    const late = await enter();
    expect(late.seen[0]).toEqual({
      playerId: null,
      expiresInMs: 0,
      progress: { ...at(80), playing: false, ageMs: 0 },
    });
  });

  it("is refused when malformed", async () => {
    const tv = await enter();
    expect(await tv.update(TV, { progress: at(-1) })).toEqual({ ok: false, taken: false });
    expect(await outcome(tv.browser.connect())).toBe("connected");
  });
});

describe("moving the video (Q16)", () => {
  const play = (client: Client) =>
    client.emitWithAck("room:command", {
      id: "commandcomma",
      type: "queue.add",
      items: [{ queueId: SONG, videoId: TEST_VIDEOS[0]!.id }],
    });
  const seek = (client: Client, position: number, queueId = SONG) =>
    client.emit("player:seek", { queueId, position });

  it("reaches the player and everyone else, from any device", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await play(phone.client);
    await tv.update(TV, { progress: at(10) });
    const heard: unknown[] = [];
    tv.client.on("player:seek", (to) => heard.push(to));
    seek(phone.client, 95);
    await vi.waitFor(() => expect(heard).toEqual([{ queueId: SONG, position: 95 }]));
    expect(phone.seen.at(-1)).toMatchObject({ playerId: TV, progress: at(95) });
  });

  it("without a player, is where the next one starts", async () => {
    const [tv, phone] = [await enter(), await enter()];
    await play(phone.client);
    seek(phone.client, 95);
    await vi.waitFor(() => expect(phone.seen.at(-1)?.progress).toMatchObject(at(95, false)));
    expect(phone.seen.at(-1)?.playerId).toBeNull();
    expect(await tv.update(TV)).toMatchObject({ ok: true, state: { progress: at(95, false) } });
  });

  it("is ignored for a video that is not playing, or a malformed place", async () => {
    const phone = await enter();
    await play(phone.client);
    seek(phone.client, 95, "othersongxxx");
    seek(phone.client, -1);
    seek(phone.client, 20);
    await vi.waitFor(() => expect(phone.seen).toHaveLength(2));
    expect(phone.seen.at(-1)?.progress).toMatchObject(at(20, false));
  });
});
