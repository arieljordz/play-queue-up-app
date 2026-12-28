import { MAX_PLAYLIST_VIDEOS, type Room, type Video } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { startTestServer, type Browser } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let device: Browser;
let room: Room;

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom();
  device = server.browser();
  await device.enter(room.id);
});
afterEach(() => server.stop());

const [A, B, C, D] = TEST_VIDEOS.map((video) => video.id) as [string, string, string, string];
const create = (name: string, videoIds: string[] = []) =>
  device.send("POST", "/playlists", { name, videoIds });
const change = (id: string, input: object) => device.send("PATCH", `/playlists/${id}`, input);
const names = async () =>
  (await device.send("GET", "/playlists")).body.playlists.map((p: { name: string }) => p.name);
const videosOf = async (id: string) =>
  (await device.send("GET", `/playlists/${id}`)).body.playlist.videos.map((v: Video) => v.id);

describe("playlists (Y1)", () => {
  it("are created with videos, which are also saved to the library", async () => {
    const { status, body } = await create("Party", [A, B, A]);
    expect([status, body]).toEqual([201, { id: body.id, added: 2, already: 0, leftOut: 0 }]);
    expect(await videosOf(body.id)).toEqual([A, B]);
    expect((await device.send("GET", "/library")).body.total).toBe(2);
    const list = (await device.send("GET", "/playlists")).body.playlists;
    expect(list[0]).toMatchObject({ name: "Party", count: 2 });
    expect(list[0].thumbnailUrls[0]).toContain(A);
  });

  it("are renamed, reordered and deleted", async () => {
    const { id } = (await create("Party", [A, B, C])).body;
    await create("Quiet");
    await change(id, { name: "Dancing" });
    expect(await names()).toEqual(["Dancing", "Quiet"]);
    await change(id, { move: C, before: A });
    expect(await videosOf(id)).toEqual([C, A, B]);
    await change(id, { move: C, before: null });
    expect(await videosOf(id)).toEqual([A, B, C]);
    await change(id, { remove: B });
    expect(await videosOf(id)).toEqual([A, C]);
    await device.send("DELETE", `/playlists/${id}`);
    expect(await names()).toEqual(["Quiet"]);
    expect((await change(id, { name: "x" })).status).toBe(404);
  });

  it("keep the changes of everyone who changes them at once", async () => {
    const { id } = (await create("Party", [A, B])).body;
    await Promise.all([
      change(id, { add: [C] }),
      change(id, { remove: A }),
      change(id, { add: [D, C] }),
      change(id, { name: "All" }),
    ]);
    expect((await videosOf(id)).sort()).toEqual([B, C, D].sort());
    expect(await names()).toEqual(["All"]);
  });

  it("put another video in the place of one, and save it to the library (Y4)", async () => {
    const { id } = (await create("Party", [A, B, C])).body;
    const swap = async (replace: string, by: string) => {
      const { status, body } = await change(id, { replace, with: by });
      return [status, body.result];
    };
    expect(await swap(B, D)).toEqual([200, { id, added: 1, already: 0, leftOut: 0 }]);
    expect(await videosOf(id)).toEqual([A, D, C]);
    // The blocked one stays in the library.
    expect((await device.send("GET", "/library")).body.total).toBe(4);
    // Someone else did it already.
    expect(await swap(B, D)).toEqual([200, null]);
    // One that is there already is not there twice.
    expect(await swap(A, C)).toEqual([200, { id, added: 0, already: 1, leftOut: 0 }]);
    expect(await videosOf(id)).toEqual([D, C]);
    expect((await change(id, { replace: D, with: "unknown0000" })).status).toBe(400);
    expect(await videosOf(id)).toEqual([D, C]);
  });

  it("change only the playlist they are asked to", async () => {
    const one = (await create("One", [A, B])).body.id;
    const two = (await create("Two", [A, B])).body.id;
    await change(one, { replace: A, with: C });
    expect([await videosOf(one), await videosOf(two)]).toEqual([
      [C, B],
      [A, B],
    ]);
  });

  it("lose the videos that are deleted from the library (L4)", async () => {
    const { id } = (await create("Party", [A, B])).body;
    await admin.send("POST", `/admin/rooms/${room.id}/library/delete`, { videoIds: [A] });
    expect(await videosOf(id)).toEqual([B]);
  });

  it("hold up to 1,000 videos, and say what did not fit", async () => {
    const ids = Array.from({ length: 1005 }, (_, i) => `p${String(i).padStart(10, "0")}`);
    const { id: _, ...details } = TEST_VIDEOS[0]!;
    await server.db.videos.insertMany(
      ids.map((id) => ({ _id: id, ...details, fetchedAt: new Date() })),
    );
    const { body } = await create("Big", ids);
    expect(body).toMatchObject({ added: MAX_PLAYLIST_VIDEOS, leftOut: 5 });
  });

  it("are up to 200 in a room", async () => {
    const docs = Array.from({ length: 200 }, (_, i) => ({
      _id: String(i).padStart(16, "0"),
      roomId: room.id,
      name: "x",
      videoIds: [],
      updatedAt: new Date(),
    }));
    await server.db.playlists.insertMany(docs);
    expect((await create("One more")).status).toBe(409);
  });

  it("belong to their room only, and are deleted with it", async () => {
    const { id } = (await create("Party", [A])).body;
    const guest = server.browser();
    await guest.enter((await admin.createRoom("1234", "Kitchen")).id);
    expect((await guest.send("GET", `/playlists/${id}`)).status).toBe(404);
    expect((await guest.send("PATCH", `/playlists/${id}`, { name: "x" })).status).toBe(404);
    await guest.send("DELETE", `/playlists/${id}`);
    expect(await names()).toEqual(["Party"]);
    await admin.send("DELETE", `/rooms/${room.id}`);
    expect(await server.db.playlists.countDocuments()).toBe(0);
  });

  it("refuse malformed changes", async () => {
    const { id } = (await create("Party")).body;
    for (const input of [{}, { name: " " }, { name: "x", remove: A }, { add: ["bad"] }]) {
      expect((await change(id, input)).status).toBe(400);
    }
    expect((await change(id, { add: ["unknown0000"] })).status).toBe(400);
    expect((await device.send("GET", "/playlists/nonsense")).status).toBe(400);
  });

  it("tell the other devices about changes", async () => {
    const client = device.connect();
    const changes: string[] = [];
    client.on("data:changed", (what) => changes.push(what));
    await new Promise<void>((resolve) => client.once("room:snapshot", () => resolve()));
    await create("Party");
    await vi.waitFor(() => expect(changes).toEqual(["playlists"]));
  });
});
