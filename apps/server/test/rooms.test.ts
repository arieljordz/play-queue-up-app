import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startTestServer, type Browser } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  await admin.createRoom();
});
afterEach(() => server.stop());

describe("managing rooms", () => {
  it.each([
    { name: " ", avatar: "star", pin: "1234" },
    { name: "x".repeat(31), avatar: "star", pin: "1234" },
    { name: "x", avatar: "unknown", pin: "1234" },
    { name: "x", avatar: "star", pin: "123" },
    { name: "x", avatar: "star", pin: "12345" },
    { name: "x", avatar: "star", pin: "12a4" },
  ])("refuses %j", async (input) => {
    expect((await admin.send("POST", "/rooms", input)).status).toBe(400);
  });

  it("stops at 20 rooms, also when several are created together", async () => {
    const answers = await Promise.all(
      Array.from({ length: 22 }, (_, i) =>
        admin.send("POST", "/rooms", { name: `Room ${i}`, avatar: "cat", pin: "1234" }),
      ),
    );
    expect(answers.filter((a) => a.status === 201)).toHaveLength(19);
    expect(await server.db.rooms.countDocuments()).toBe(20);
  });

  it("answers for a room that does not exist", async () => {
    const id = "0".repeat(16);
    expect((await admin.send("PATCH", `/rooms/${id}`, { name: "x" })).status).toBe(404);
    expect((await admin.send("DELETE", `/rooms/${id}`)).status).toBe(404);
    expect((await admin.send("DELETE", "/rooms/nonsense")).status).toBe(404);
    expect((await admin.enter(id)).status).toBe(404);
  });
});

describe("without a database", () => {
  it("stays up, and says so in plain words", async () => {
    const broken = await startTestServer({
      mongoUri: "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=200",
    });
    expect((await broken.browser().send("GET", "/health")).status).toBe(200);
    const answer = await broken.browser().send("GET", "/rooms");
    expect(answer.status).toBe(500);
    expect(answer.body.error.message).not.toMatch(/mongo|127\.0/i);
    await broken.stop();
  });
});
