import { MAX_LIBRARY, type LibraryPage, type Room } from "@pqu/shared";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { startTestServer, type Browser } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let device: Browser;
let room: Room;
let kitchen: Room;

const IDS = TEST_VIDEOS.map((video) => video.id);

beforeEach(async () => {
  server = await startTestServer();
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom();
  kitchen = await admin.createRoom("1234", "Kitchen");
  device = server.browser();
  await device.enter(room.id);
  await device.send("POST", "/library", { videoIds: IDS });
});
afterEach(() => server.stop());

const at = (path = "", roomId = room.id) => `/admin/rooms/${roomId}/library${path}`;
const page = async (roomId = room.id, query = ""): Promise<LibraryPage> =>
  (await admin.send("GET", at(query, roomId))).body;
const copy = (videoIds: string[], roomIds: string[]) =>
  admin.send("POST", at("/copy"), { videoIds, roomIds });

it("is only for the admin, and only for rooms that exist (A5)", async () => {
  const pages: [string, string, unknown?][] = [
    ["GET", ""],
    ["GET", "/ids"],
    ["DELETE", ""],
    ["POST", "/delete", { videoIds: IDS }],
    ["POST", "/copy", { videoIds: IDS, roomIds: [kitchen.id] }],
  ];
  for (const [method, path, body] of pages) {
    const refused = await device.send(method, at(path), body);
    expect([refused.status, refused.body.error.code]).toEqual([401, "ADMIN_REQUIRED"]);
    for (const id of ["0123456789abcdef", "nonsense"]) {
      expect((await admin.send(method, at(path, id), body)).status).toBe(404);
    }
  }
  expect((await page()).total).toBe(IDS.length);
  expect((await page(kitchen.id)).total).toBe(0);
});

it("searches a room's library without entering the room (A5)", async () => {
  const { total, videos } = await page(room.id, "?q=zoo");
  expect([total, videos[0]?.title]).toEqual([1, "Me at the zoo"]);
  expect((await admin.send("GET", at("/ids"))).body.videoIds).toHaveLength(IDS.length);
});

it("copies videos to other rooms, and says what happened in each (A5)", async () => {
  await device.send("PATCH", `/library/${IDS[0]}`, { isFavorite: true });
  const garage = await admin.createRoom("1234", "Garage");
  await copy([IDS[1]!], [garage.id]);
  // Skips the room itself, a room named twice, and a video that is not in the library.
  const { body } = await copy(
    [...IDS.slice(0, 4).reverse(), "unknown0000"],
    [kitchen.id, garage.id, room.id, kitchen.id],
  );
  expect(body.results).toEqual([
    { roomId: kitchen.id, added: 4, already: 0, leftOut: 0 },
    { roomId: garage.id, added: 3, already: 1, leftOut: 0 },
  ]);
  const { videos } = await page(kitchen.id);
  // In the library's order, and without the favorites.
  expect(videos.map((video) => video.id)).toEqual(IDS.slice(0, 4));
  expect(videos.some((video) => video.isFavorite)).toBe(false);
  expect((await page()).total).toBe(IDS.length);
});

it("copies nothing if one of the rooms is gone (A5)", async () => {
  expect((await copy(IDS, [kitchen.id, "0123456789abcdef"])).status).toBe(404);
  expect((await page(kitchen.id)).total).toBe(0);
});

it("copies what fits into a nearly full library (A5, L5)", async () => {
  await server.db.library.insertMany(
    Array.from({ length: MAX_LIBRARY - 3 }, (_, i) => ({
      _id: `${kitchen.id}:other${i}`,
      roomId: kitchen.id,
      videoId: `other${i}`,
      searchText: "",
      sortTitle: "",
      addedAt: new Date(),
      isFavorite: false,
      lastPlayedAt: null,
    })),
  );
  expect((await copy(IDS, [kitchen.id])).body.results).toEqual([
    { roomId: kitchen.id, added: 3, already: 0, leftOut: IDS.length - 3 },
  ]);
});

it("clears one room's library and playlists, and tells the room (A5)", async () => {
  await copy(IDS, [kitchen.id]);
  const list = await device.send("POST", "/playlists", {
    name: "Party",
    videoIds: IDS.slice(0, 3),
  });
  const client = device.connect();
  const changes: string[] = [];
  client.on("data:changed", (what) => changes.push(what));
  await new Promise<void>((resolve) => client.once("room:snapshot", () => resolve()));

  expect((await admin.send("DELETE", at())).body).toEqual({ deleted: IDS.length });
  expect((await page()).total).toBe(0);
  const { body } = await device.send("GET", `/playlists/${list.body.id}`);
  expect(body.playlist).toMatchObject({ name: "Party", videos: [] });
  await vi.waitFor(() => expect(changes).toEqual(["library", "playlists"]));
  expect((await page(kitchen.id)).total).toBe(IDS.length);
  expect((await admin.send("DELETE", at())).body).toEqual({ deleted: 0 });
});
