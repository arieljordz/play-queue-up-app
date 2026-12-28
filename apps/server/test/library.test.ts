import { MAX_LIBRARY, type LibraryPage, type Room } from "@pqu/shared";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

const IDS = TEST_VIDEOS.map((video) => video.id);
const save = (videoIds: string[]) => device.send("POST", "/library", { videoIds });
const remove = (videoIds: string[], roomId = room.id) =>
  admin.send("POST", `/admin/rooms/${roomId}/library/delete`, { videoIds });
const page = async (query = "", by = device): Promise<LibraryPage> =>
  (await by.send("GET", `/library?${query}`)).body;
const titles = async (query = "") => (await page(query)).videos.map((video) => video.title);
const newId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);

/** Fills the library directly: "Song 1 by Band 1" and so on. */
async function fill(count: number, roomId = room.id) {
  const ids = Array.from({ length: count }, (_, i) => `s${String(i + 1).padStart(10, "0")}`);
  await server.db.videos.insertMany(
    ids.map((_id, i) => ({
      _id,
      title: `Song ${i + 1} from the summer`,
      channelTitle: `Band ${i % 100}`,
      thumbnailUrl: "",
      durationSec: 100,
      playable: true,
      fetchedAt: new Date(),
    })),
    { ordered: false },
  );
  await server.db.library.insertMany(
    ids.map((videoId, i) => ({
      _id: `${roomId}:${videoId}`,
      roomId,
      videoId,
      searchText: `song ${i + 1} from the summer band ${i % 100}`,
      sortTitle: `song ${String(i + 1).padStart(10, "0")} from the summer`,
      addedAt: new Date(1e12 + Math.floor(i / 7)),
      isFavorite: false,
      lastPlayedAt: null,
    })),
  );
  return ids;
}

describe("the library", () => {
  it("shows the newest first, or by title (L2)", async () => {
    await save(IDS.slice(0, 2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await save(IDS.slice(2));
    expect((await page()).videos.map((video) => video.id)).toEqual([
      ...IDS.slice(2),
      ...IDS.slice(0, 2),
    ]);
    const byTitle = await titles("sort=title");
    expect(byTitle).toEqual([...byTitle].sort((a, b) => a.localeCompare(b, "en")));
  });

  it("finds every typed word, in any order, in title or channel (F1, L2)", async () => {
    await save(IDS);
    expect(await titles("q=ZOO%20jawed")).toEqual(["Me at the zoo"]);
    expect(await titles("q=dillama%20gran")).toEqual([
      "Caminandes 2: Gran Dillama - Blender Animated Short",
    ]);
    expect(await titles("q=zoo%20blender")).toEqual([]);
    expect(await titles("q=.*")).toEqual([]);
    expect(await titles("q=(%5B%5C")).toEqual([]);
  });

  it("ignores accents", async () => {
    await server.db.videos.updateOne({ _id: IDS[0]! }, { $set: { title: "Beyoncé – Déjà Vu" } });
    await save(IDS);
    expect(await titles("q=beyonce%20deja")).toHaveLength(1);
    expect(await titles("q=BEYONC%C3%89")).toHaveLength(1);
  });

  it("ignores punctuation (L10)", async () => {
    await server.db.videos.updateOne({ _id: IDS[0]! }, { $set: { title: "That’s Hip-Hop" } });
    await save(IDS);
    for (const typed of ["That's", "thats", "that’s", "hiphop", "hip-hop"]) {
      expect(await titles(`q=${encodeURIComponent(typed)}`), typed).toEqual(["That’s Hip-Hop"]);
    }
  });

  it("shows close matches, and says so, when nothing has the typed words (L10)", async () => {
    await save(IDS);
    const exact = await page("q=caminandes");
    expect(exact).toMatchObject({ isClose: false });
    expect(exact.total).toBeGreaterThan(0);
    for (const sort of ["added", "title", "recommended"]) {
      const { videos } = await page(`q=caminandes&sort=${sort}`);
      expect(await page(`q=camimandes&sort=${sort}`)).toMatchObject({
        isClose: true,
        total: exact.total,
        videos: videos.map(({ id }) => ({ id })),
      });
    }
    // What acts on everything shown takes the same videos.
    const ids = await device.send("GET", "/library/ids?q=camimandes");
    expect(ids.body.videoIds).toHaveLength(exact.total);
    const playable = await device.send("GET", "/library/playable?q=camimandes");
    expect(playable.body.videos).toHaveLength(exact.total);
    // The admin's Library searches the same way.
    const byAdmin = await admin.send("GET", `/admin/rooms/${room.id}/library?q=camimandes`);
    expect(byAdmin.body).toMatchObject({ isClose: true, total: exact.total });
    // Only among what is shown.
    expect(await page("view=favorites&q=camimandes")).toMatchObject({ isClose: false, total: 0 });
    expect(await page("q=nothinglikethis")).toMatchObject({ isClose: false, total: 0 });
  });

  it("renews the search texts of earlier versions, and nothing else (L10)", async () => {
    await save(IDS.slice(0, 2));
    const _id = `${room.id}:${IDS[0]}`;
    await server.db.library.updateOne({ _id }, { $set: { searchText: "that’s r&b", plays: 3 } });
    const before = await server.db.library.find().sort({ _id: 1 }).toArray();
    await server.db.ensureIndexes();
    expect(await server.db.library.find().sort({ _id: 1 }).toArray()).toEqual(
      before.map((doc) => (doc._id === _id ? { ...doc, searchText: "thats r and b" } : doc)),
    );
  });

  it("saves a deleted video again when it becomes a favorite (L6)", async () => {
    const set = (id: string, isFavorite: boolean) =>
      device.send("PATCH", `/library/${id}`, { isFavorite });
    await save([IDS[0]!]);
    await remove([IDS[0]!]);
    expect((await set(IDS[0]!, false)).status).toBe(404);
    expect((await page()).total).toBe(0);
    expect((await set(IDS[0]!, true)).status).toBe(204);
    expect((await page("view=favorites")).videos.map((video) => video.id)).toEqual([IDS[0]]);
    expect((await device.send("GET", "/library/ids?view=favorites")).body).toEqual({
      videoIds: [IDS[0]],
    });
    expect((await set("AAAAAAAAAAA", true)).status).toBe(400);
  });

  it("has favorites (L1)", async () => {
    await save(IDS);
    const set = (id: string, isFavorite: boolean) =>
      device.send("PATCH", `/library/${id}`, { isFavorite });
    await set(IDS[3]!, true);
    await set(IDS[4]!, true);
    await set(IDS[4]!, false);
    const { videos, total } = await page("view=favorites");
    expect([total, videos[0]?.id, videos[0]?.isFavorite]).toEqual([1, IDS[3], true]);
    expect((await set("notinthere0", false)).status).toBe(404);
  });

  it("loads in pages without losing or repeating any (L5)", async () => {
    const ids = await fill(230);
    for (const sort of ["added", "title"]) {
      const seen: string[] = [];
      let cursor: string | null = "";
      while (cursor !== null) {
        const result = await page(`sort=${sort}${cursor && `&cursor=${cursor}`}`);
        seen.push(...result.videos.map((video) => video.id));
        cursor = result.next;
      }
      expect(seen).toHaveLength(230);
      expect(new Set(seen).size).toBe(230);
      if (sort === "title") expect(seen).toEqual(ids); // Song 2 before Song 10.
    }
    expect((await device.send("GET", "/library?cursor=nonsense")).status).toBe(400);
  });

  it("lets only the admin delete videos (L4)", async () => {
    await save(IDS);
    const videoIds = IDS.slice(0, 4);
    expect((await device.send("POST", "/library/delete", { videoIds })).status).toBe(404);
    expect((await page()).total).toBe(10);
    expect((await remove(videoIds)).body).toEqual({ deleted: 4 });
    expect((await page()).total).toBe(6);
  });

  it("belongs to its room only, and is deleted with it", async () => {
    await save(IDS);
    const other = await admin.createRoom("1234", "Kitchen");
    const guest = server.browser();
    await guest.enter(other.id);
    expect((await page("", guest)).total).toBe(0);
    await remove(IDS, other.id);
    expect((await page()).total).toBe(10);
    await admin.send("DELETE", `/rooms/${room.id}`);
    expect(await server.db.library.countDocuments()).toBe(0);
  });

  it("accepts only videos the server knows", async () => {
    expect((await save(["unknown0000"])).status).toBe(400);
  });

  it("holds 20,000 videos, answers a search quickly, and says what did not fit", async () => {
    await fill(MAX_LIBRARY - 1);
    const started = performance.now();
    const found = await page("q=summer%20band%2042%20song&sort=title");
    const took = performance.now() - started;
    expect(found.total).toBeGreaterThan(200);
    expect(took).toBeLessThan(500);
    // With a typing mistake. The first one after a start is slower, so the best of three counts.
    const times: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const startedClose = performance.now();
      const close = await page("q=sumner%20band%2042%20song&sort=title");
      times.push(performance.now() - startedClose);
      expect(close).toMatchObject({ isClose: true, total: found.total });
    }
    expect(Math.min(...times)).toBeLessThan(500);
    const { body } = await save(IDS);
    expect(body).toEqual({ added: 1, already: 0, leftOut: 9 });
    const all = await device.send("GET", "/library/ids");
    expect(all.body.videoIds).toHaveLength(MAX_LIBRARY);
    const { body: deleted } = await remove(all.body.videoIds);
    expect(deleted).toEqual({ deleted: MAX_LIBRARY });
  });
});

describe("with the queue", () => {
  async function connect() {
    const client = device.connect();
    const changes: string[] = [];
    client.on("data:changed", (what) => changes.push(what));
    await new Promise<void>((resolve) => client.once("room:snapshot", () => resolve()));
    const add = async (ids: string[]) => {
      const items = ids.map((videoId) => ({ queueId: newId(), videoId }));
      await client.emitWithAck("room:command", { type: "queue.add", id: newId(), items });
      return items;
    };
    return { client, changes, add };
  }

  it("saves everything that is queued (Q3), and tells the room", async () => {
    const { add, changes } = await connect();
    await add([IDS[0]!, IDS[1]!, IDS[0]!]);
    expect((await page()).total).toBe(2);
    await vi.waitFor(() => expect(changes).toEqual(["library"]));
  });

  it("gives everything shown for the queue, without what cannot be played (L3)", async () => {
    await save(IDS);
    await server.db.videos.updateOne({ _id: IDS[2]! }, { $set: { playable: false } });
    const { body } = await device.send("GET", "/library/playable?q=blender");
    expect(body.videos.length).toBe((await page("q=blender")).total - 1);
  });

  it("remembers what was played recently, last first (L1)", async () => {
    const { client, add, changes } = await connect();
    const items = await add(IDS.slice(0, 3));
    const play = (index: number) =>
      client.emitWithAck("player:update", {
        playerId: "tvtvtvtvtvtv",
        takeover: false,
        hidden: false,
        progress: { queueId: items[index]!.queueId, position: 0, playing: true },
      });
    await play(0);
    await play(2);
    expect((await page("view=recent")).videos.map((v) => v.id)).toEqual([IDS[2], IDS[0]]);
    await vi.waitFor(() => expect(changes.filter((what) => what === "played")).toHaveLength(2));
  });

  it("marks a video that would not play, if the player says so (P9)", async () => {
    const { client, add } = await connect();
    await add([IDS[0]!]);
    const failed = { playerId: "tvtvtvtvtvtv", videoId: IDS[0]! };
    client.emit("player:failed", failed); // Not the player.
    await client.emitWithAck("player:update", {
      playerId: failed.playerId,
      takeover: false,
      hidden: false,
      progress: null,
    });
    expect((await page()).videos[0]?.playable).toBe(true);
    client.emit("player:failed", failed);
    await vi.waitFor(async () => expect((await page()).videos[0]?.playable).toBe(false));
  });
});
