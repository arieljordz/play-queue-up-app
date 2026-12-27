import type { Room } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOCK_MS } from "../src/services/attempts.js";
import { startTestServer, type Browser } from "./helpers.js";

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

const code = (answer: { body: { error?: { code: string } } | null }) => answer.body?.error?.code;

describe("the PIN", () => {
  it("lets a device in, and out again", async () => {
    const guest = server.browser();
    expect((await guest.send("GET", "/session")).body).toEqual({ room: null });
    expect((await guest.enter(room.id)).body).toEqual({ room });
    expect((await guest.send("GET", "/session")).body).toEqual({ room });
    const cookies = new Map(guest.cookies);
    await guest.send("DELETE", "/session");
    expect(guest.cookies.size).toBe(0);
    guest.cookies = cookies; // Keeping a copy of the cookie does not help.
    expect((await guest.send("GET", "/session")).body).toEqual({ room: null });
  });

  it("locks the room after five wrong tries from anywhere, not other rooms", async () => {
    const other = await admin.createRoom("1234", "Kitchen");
    const left = [];
    for (let i = 1; i <= 5; i += 1) {
      const answer = await server.browser(`10.0.2.${i}`).enter(room.id, "9999");
      left.push(answer.body.error.attemptsLeft ?? answer.body.error.code);
    }
    expect(left).toEqual([4, 3, 2, 1, "LOCKED"]);
    const right = await server.browser("10.0.2.9").enter(room.id);
    expect(right.status).toBe(429);
    expect(right.body.error.retryAfterMs).toBeGreaterThan(LOCK_MS - 60_000);
    expect((await server.browser("10.0.2.9").enter(other.id)).status).toBe(200);
  });

  it("checks only five of many guesses sent at once", async () => {
    const guesses = Array.from({ length: 50 }, (_, i) =>
      server.browser(`10.0.3.${i}`).enter(room.id, String(2000 + i)),
    );
    const codes = (await Promise.all(guesses)).map(code);
    expect(codes.filter((c) => c === "WRONG_PIN")).toHaveLength(4);
    expect(codes.filter((c) => c === "LOCKED")).toHaveLength(46);
  });

  it("locks an address after 25 wrong tries, spread over rooms", async () => {
    const other = await admin.createRoom("1234", "Kitchen");
    const guesser = server.browser("10.0.4.1");
    // 23 earlier ones. Making them for real takes seconds, because hashing is slow.
    const expiresAt = new Date(Date.now() + LOCK_MS);
    await server.db.attempts.insertOne({
      _id: "address:10.0.4.1",
      fails: 23,
      lockedUntil: null,
      expiresAt,
    });
    expect(code(await guesser.enter(room.id, "9999"))).toBe("WRONG_PIN");
    expect(code(await guesser.enter(other.id, "9999"))).toBe("WRONG_PIN");
    expect(code(await guesser.enter(other.id))).toBe("LOCKED");
    expect((await server.browser("10.0.4.2").enter(other.id)).status).toBe(200);
  });

  it("opens again when the time is over, with a fresh count", async () => {
    for (let i = 0; i < 5; i += 1) await server.browser().enter(room.id, "9999");
    const past = new Date(Date.now() - 1);
    await server.db.attempts.updateMany({}, { $set: { lockedUntil: past, expiresAt: past } });
    expect((await server.browser().enter(room.id, "9999")).body.error.attemptsLeft).toBe(4);
    expect((await server.browser().enter(room.id)).status).toBe(200);
  });

  it("forgets wrong tries after a right one", async () => {
    for (let i = 0; i < 4; i += 1) await server.browser().enter(room.id, "9999");
    await server.browser().enter(room.id);
    expect((await server.browser().enter(room.id, "9999")).body.error.attemptsLeft).toBe(4);
  });

  it("is never sent to a browser, nor its hash", async () => {
    const text = JSON.stringify((await admin.send("GET", "/rooms")).body);
    expect(text).toBe(JSON.stringify({ rooms: [{ ...room, devices: 0 }] }));
  });
});
