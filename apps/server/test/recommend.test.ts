import { MAX_LIBRARY, type LibraryPage, type Room } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import type { LibraryDoc } from "../src/db/db.js";
import { scoreVideos, type Rated } from "../src/services/recommend.js";
import { startTestServer, type Browser } from "./helpers.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 28, 12);
const ago = (days: number, now = NOW) => new Date(now - days * DAY_MS);

describe("the score of a video (L9)", () => {
  /** By default old, never played, and from a channel of its own. */
  const scoresOf = (entries: Record<string, Partial<Rated> & { channel?: string; no?: true }>) =>
    scoreVideos(
      Object.entries(entries).map(([videoId, { channel: _, no: __, ...rest }]) => ({
        videoId,
        addedAt: ago(100),
        isFavorite: false,
        lastPlayedAt: null,
        ...rest,
      })),
      new Map(
        Object.entries(entries).map(([id, { channel, no }]) => [
          id,
          { channelTitle: channel ?? id, playable: !no },
        ]),
      ),
      NOW,
    );
  /** What something adds to the score of the same video, on the same day. */
  const gain = (changes: Partial<Rated>) =>
    scoresOf({ a: changes }).get("a")! - scoresOf({ a: {} }).get("a")!;

  it("is higher for favorites, new videos, and those played often", () => {
    expect(gain({ isFavorite: true })).toBeGreaterThan(2);
    expect(gain({ addedAt: ago(0) })).toBeGreaterThan(gain({ isFavorite: true }));
    expect(gain({ addedAt: ago(2) })).toBeCloseTo(0);
    const often = gain({ plays: 9, lastPlayedAt: ago(30) });
    const once = gain({ plays: 1, lastPlayedAt: ago(30) });
    expect(often).toBeGreaterThan(once);
    expect(once).toBeGreaterThan(0);
  });

  it("is lower for a while after playing, and for those skipped early", () => {
    expect(gain({ plays: 1, lastPlayedAt: ago(0) })).toBeLessThan(0);
    expect(gain({ plays: 4, skips: 4, lastPlayedAt: ago(30) })).toBeLessThan(0);
    expect(gain({ plays: 9, skips: 1, lastPlayedAt: ago(30) })).toBeGreaterThan(0);
  });

  it("counts one play for videos from before plays were counted", () => {
    expect(gain({ lastPlayedAt: ago(30) })).toBeCloseTo(gain({ plays: 1 }));
  });

  it("is higher when others of the channel are played often", () => {
    const b = { plays: 9, lastPlayedAt: ago(30) };
    const same = scoresOf({ a: { channel: "x" }, b: { ...b, channel: "x" } }).get("a")!;
    const other = scoresOf({ a: { channel: "x" }, b: { ...b, channel: "y" } }).get("a")!;
    expect(same).toBeGreaterThan(other);
  });

  it("puts what cannot be played last", () => {
    const scores = scoresOf({
      a: { isFavorite: true, plays: 50, addedAt: ago(0), no: true },
      b: { plays: 9, skips: 9, lastPlayedAt: ago(0) },
    });
    expect(scores.get("a")).toBeLessThan(scores.get("b")!);
  });
});

describe("the recommended order (L9)", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let device: Browser;
  let room: Room;
  beforeEach(async () => {
    server = await startTestServer();
    const admin = server.browser();
    await admin.setUpAdmin();
    room = await admin.createRoom();
    device = server.browser();
    await device.enter(room.id);
  });
  afterEach(() => server.stop());

  const IDS = TEST_VIDEOS.map((video) => video.id);
  const newId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const page = async (query: string): Promise<LibraryPage> =>
    (await device.send("GET", `/library?sort=recommended&${query}`)).body;
  const idsOf = async (query: string) => (await page(query)).videos.map((video) => video.id);
  const save = (videoIds: string[]) => device.send("POST", "/library", { videoIds });
  const change = (id: string, changes: Partial<LibraryDoc>) =>
    server.db.library.updateOne({ roomId: room.id, videoId: id }, { $set: changes });
  /** Saved long ago, so that being new does not matter. */
  const saveOld = async (ids: string[]) => {
    await save(ids);
    await server.db.library.updateMany({}, { $set: { addedAt: ago(100, Date.now()) } });
  };
  async function fill(count: number) {
    const ids = Array.from({ length: count }, (_, i) => `s${String(i).padStart(10, "0")}`);
    await server.db.videos.insertMany(
      ids.map((_id, i) => ({
        _id,
        title: `Song ${i}`,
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
        _id: `${room.id}:${videoId}`,
        roomId: room.id,
        videoId,
        searchText: `song ${i} band ${i % 100}`,
        sortTitle: `song ${i}`,
        addedAt: new Date(1e12 + i),
        isFavorite: i % 9 === 0,
        lastPlayedAt: null,
        plays: i % 7,
      })),
      { ordered: false },
    );
  }
  async function all(order: string, between: (pages: number) => Promise<unknown>) {
    const seen: string[] = [];
    let cursor: string | null = "";
    for (let pages = 1; cursor !== null; pages += 1) {
      const result: LibraryPage = await page(`order=${order}${cursor && `&cursor=${cursor}`}`);
      seen.push(...result.videos.map((video) => video.id));
      cursor = result.next;
      await between(pages);
    }
    return seen;
  }

  it("shows every video, the best first and blocked ones last", async () => {
    await saveOld(IDS);
    await change(IDS[4]!, { isFavorite: true, plays: 15, lastPlayedAt: ago(30, Date.now()) });
    await server.db.videos.updateOne({ _id: IDS[0]! }, { $set: { playable: false } });
    const { videos, total } = await page("");
    expect(total).toBe(IDS.length);
    expect(new Set(videos.map((video) => video.id))).toEqual(new Set(IDS));
    expect(videos[0]).toMatchObject({ id: IDS[4], isFavorite: true });
    expect(videos.at(-1)!.id).toBe(IDS[0]);
    // The same for "Queue all", without what cannot be played.
    const { body } = await device.send("GET", "/library/playable?sort=recommended");
    expect(body.videos.map((video: { id: string }) => video.id)).toEqual(
      videos.slice(0, -1).map((video) => video.id),
    );
  });

  it("works for searches and favorites, and leaves Recent as it is", async () => {
    await saveOld(IDS);
    expect(await idsOf("q=zoo")).toHaveLength(1);
    await change(IDS[2]!, { isFavorite: true });
    expect(await idsOf("view=favorites")).toEqual([IDS[2]]);
    await change(IDS[1]!, { lastPlayedAt: ago(1, Date.now()), plays: 9 });
    await change(IDS[3]!, { lastPlayedAt: ago(0, Date.now()) });
    expect(await idsOf("view=recent")).toEqual([IDS[3], IDS[1]]);
  });

  it("moves nothing while someone scrolls, and shows what was added in front", async () => {
    await fill(230);
    const order = newId();
    const first = await idsOf(`order=${order}`);
    const seen = await all(order, () =>
      // Played, starred and unstarred meanwhile.
      server.db.library.updateMany({}, [
        {
          $set: {
            plays: { $toInt: { $multiply: [20, { $rand: {} }] } },
            isFavorite: { $not: "$isFavorite" },
          },
        },
      ]),
    );
    expect(seen).toHaveLength(230);
    expect(new Set(seen).size).toBe(230);
    expect(seen.slice(0, 50)).toEqual(first);
    await save([IDS[0]!]);
    expect(await idsOf(`order=${order}`)).toEqual([IDS[0], ...first.slice(0, 49)]);
    // Another device, or a later visit.
    expect(await idsOf(`order=${newId()}`)).not.toEqual([IDS[0], ...first.slice(0, 49)]);
    expect((await device.send("GET", "/library?sort=recommended&order=?")).status).toBe(400);
  });

  it("answers quickly with 20,000 videos", async () => {
    await fill(MAX_LIBRARY);
    const order = newId();
    const timed = async (query: string) => {
      const started = performance.now();
      const result = await page(`order=${order}${query}`);
      return { result, took: performance.now() - started };
    };
    const first = await timed("");
    const second = await timed(`&cursor=${first.result.next}`);
    const search = await timed("&q=band%2042%20song");
    expect(first.result.total).toBe(MAX_LIBRARY);
    expect(first.took).toBeLessThan(1000);
    expect(second.took).toBeLessThan(500);
    expect(search.took).toBeLessThan(500);
  });

  it("counts a play once, and a skip only when it was early", async () => {
    const client = device.connect();
    await new Promise<void>((resolve) => client.once("room:snapshot", () => resolve()));
    const items = IDS.slice(0, 4).map((videoId) => ({ queueId: newId(), videoId }));
    await client.emitWithAck("room:command", { type: "queue.add", id: newId(), items });
    const report = (index: number, position: number, playing = true) =>
      client.emitWithAck("player:update", {
        playerId: "tvtvtvtvtvtv",
        takeover: false,
        hidden: false,
        progress: { queueId: items[index]!.queueId, position, playing },
      });
    const send = (type: "queue.skip" | "queue.remove", index: number, id = newId()) =>
      client.emitWithAck("room:command", { type, id, queueId: items[index]!.queueId });
    const counts = async (index: number) => {
      const doc = await server.db.library.findOne({ videoId: IDS[index]! });
      return [doc?.plays ?? 0, doc?.skips ?? 0];
    };

    await report(0, 0);
    await report(0, 5, false);
    await report(0, 5); // Paused in between.
    const id = newId();
    await send("queue.skip", 0, id);
    await send("queue.skip", 0, id); // Sent twice.
    expect(await counts(0)).toEqual([1, 1]);

    await report(1, 0);
    await report(1, 45);
    await send("queue.skip", 1);
    expect(await counts(1)).toEqual([1, 0]);

    await report(2, 0);
    await send("queue.remove", 2); // It ended, or could not be played.
    expect(await counts(2)).toEqual([1, 0]);

    await send("queue.skip", 3); // It never started.
    expect(await counts(3)).toEqual([0, 0]);
  });
});
