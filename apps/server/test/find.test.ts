import type { Room, UsageReport } from "@pqu/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createVideos, FRESH_MS } from "../src/services/videos.js";
import { createYouTube, parseDuration } from "../src/youtube/client.js";
import { createUsage, nextReset } from "../src/youtube/usage.js";
import { startFakeYouTube } from "./fakeYouTube.js";
import { startTestServer, type Browser } from "./helpers.js";

let youtube: Awaited<ReturnType<typeof startFakeYouTube>>;
let server: Awaited<ReturnType<typeof startTestServer>>;
let admin: Browser;
let device: Browser;
let room: Room;
const settings = () => ({ key: "fake-key", url: youtube.url, perDay: 5, perRoom: 3 });

beforeEach(async () => {
  youtube = await startFakeYouTube();
  server = await startTestServer({ youtube: settings() });
  admin = server.browser();
  await admin.setUpAdmin();
  room = await admin.createRoom();
  device = server.browser();
  await device.enter(room.id);
});
afterEach(async () => {
  await server.stop();
  await youtube.stop();
});

const ID = "zooZOOzoo01";
const PL = "PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf";
const search = (q: string, page = 1, by = device) =>
  by.send("GET", `/find/search?q=${encodeURIComponent(q)}&page=${page}`);
const link = (text: string) => device.send("POST", "/find/link", { link: text });
const list = (id: string, page = "") =>
  device.send("GET", `/find/list?id=${id}${page && `&page=${page}`}`);

it("is only for devices in a room", async () => {
  for (const [method, url] of [
    ["GET", "/find/search?q=x"],
    ["GET", "/find/left"],
    ["POST", "/find/link"],
    ["GET", "/library"],
  ] as const) {
    const { status, body } = await server.browser().send(method, url, undefined);
    expect([status, body.error.code]).toEqual([401, "ROOM_REQUIRED"]);
  }
  expect(youtube.calls).toEqual([]);
});

describe("the usage report (A7)", () => {
  const report = async (): Promise<UsageReport> => (await admin.send("GET", "/admin/usage")).body;

  it("is only for the admin", async () => {
    const { status, body } = await device.send("GET", "/admin/usage");
    expect([status, body.error.code]).toEqual([401, "ADMIN_REQUIRED"]);
  });

  it("counts today's searches by room, but not those from the cache", async () => {
    const kitchen = await admin.createRoom("1234", "Kitchen");
    const guest = server.browser();
    await guest.enter(kitchen.id);
    await search("one", 1, guest);
    await search("one");
    await search("two", 1, guest);
    await search("three");
    const { rooms, ...rest } = await report();
    expect(rest).toMatchObject({ searches: 3, perDay: 5, perRoom: 3, refused: false });
    expect(rooms.map(({ name, searches }) => [name, searches])).toEqual([
      ["Kitchen", 2],
      ["Living room", 1],
    ]);
    expect(rest.days).toHaveLength(14);
    expect(rest.days.at(-1)!.searches).toBe(3);
    expect(rest.resetsAt).toBeGreaterThan(Date.now());

    await admin.send("DELETE", `/rooms/${kitchen.id}`);
    const after = await report();
    expect([after.searches, after.deletedRooms, after.rooms.length]).toEqual([3, 2, 1]);
  });

  it("shows other calls, and earlier days in their place", async () => {
    await link(`https://youtu.be/${ID}`);
    const { days, units } = await report();
    expect(units).toBe(1);
    await server.db.usage.insertMany([
      { _id: days[11]!.day, searches: 5, searchesByRoom: { gone: 4 } },
      { _id: "2020-01-01", searches: 5, searchesByRoom: { gone: 5 } },
    ]);
    const counts = (await report()).days.map((day) => day.searches);
    // Four were made on that day. The fifth stands for YouTube's refusal.
    expect(counts).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0]);
  });

  it("says that YouTube refused, and keeps the real count", async () => {
    await search("one");
    await createUsage(server.db, settings()).noMoreSearches();
    expect(await report()).toMatchObject({ searches: 1, refused: true });
  });

  it("knows when it is midnight in California, also when the clocks change", () => {
    const reset = (time: string) => new Date(nextReset(Date.parse(time))).toISOString();
    expect(reset("2026-12-28T05:00:00Z")).toBe("2026-12-28T08:00:00.000Z");
    expect(reset("2026-12-28T08:00:00Z")).toBe("2026-12-29T08:00:00.000Z");
    expect(reset("2026-07-01T06:59:00Z")).toBe("2026-07-01T07:00:00.000Z");
    // Summer time starts on March 14 and ends on November 7, 2027.
    expect(reset("2027-03-14T12:00:00Z")).toBe("2027-03-15T07:00:00.000Z");
    expect(reset("2027-11-07T12:00:00Z")).toBe("2027-11-08T08:00:00.000Z");
  });
});

describe("searching (F2, F8)", () => {
  it("uses one search for the same words, however often and in whatever case", async () => {
    youtube.searches.set("me at the zoo", youtube.addVideos(3));
    const [first, ...others] = await Promise.all([
      search("Me at the ZOO"),
      search("me  at the zoo "),
      search("me at the zoo"),
    ]);
    expect(first!.body.videos).toHaveLength(3);
    expect(first!.body.searchesLeft).toBe(2);
    others.forEach(({ body }) => expect(body.videos).toEqual(first!.body.videos));
    expect(youtube.count("search")).toBe(1);
    expect(youtube.count("videos")).toBe(1);
  });

  it("offers more results", async () => {
    youtube.searches.set("songs", youtube.addVideos(70));
    expect((await search("songs", 2)).status).toBe(400); // Not without the first page.
    const first = await search("songs");
    expect([first.body.videos.length, first.body.hasMore]).toEqual([50, true]);
    const second = await search("songs", 2);
    expect([second.body.videos.length, second.body.hasMore]).toEqual([20, false]);
  });

  it("offers only videos that play in the app (F7)", async () => {
    const [good, ...bad] = youtube.addVideos(7);
    const status = { embeddable: true, privacyStatus: "public", uploadStatus: "processed" };
    const broken = [
      { status: { ...status, embeddable: false } },
      { status: { ...status, privacyStatus: "private" } },
      { status: { ...status, uploadStatus: "rejected" } },
      { snippet: { title: "Live", channelTitle: "C", liveBroadcastContent: "live" } },
      { contentDetails: { duration: "P0D" } },
      { contentDetails: { duration: "PT5M", contentRating: { ytRating: "ytAgeRestricted" } } },
    ];
    bad.forEach((id, i) => youtube.videos.set(id, { broken: broken[i]! }));
    youtube.searches.set("x", [...bad, good!, "deleted0000"]);
    const { body } = await search("x");
    expect(body.videos.map((video: { id: string }) => video.id)).toEqual([good]);
  });

  it("keeps to the room's share and the day's limit, also when many ask at once", async () => {
    const words = ["a", "b", "c", "d", "e", "f"];
    const statuses = (await Promise.all(words.map((q) => search(q)))).map((r) => r.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(3);
    const refused = await search("g");
    expect([refused.status, refused.body.error.code]).toEqual([429, "SEARCH_LIMIT"]);

    const second = await admin.createRoom("1234", "Kitchen");
    const other = server.browser();
    await other.enter(second.id);
    expect((await other.send("GET", "/find/left")).body).toEqual({ searchesLeft: 2 });
    expect((await search("h", 1, other)).status).toBe(200);
    expect((await search("i", 1, other)).status).toBe(200);
    expect((await search("j", 1, other)).status).toBe(429);
    expect(youtube.count("search")).toBe(5);
  });

  it("believes YouTube when it says that none are left", async () => {
    youtube.failWith({ status: 403, reason: "quotaExceeded" });
    expect((await search("x")).body.error.code).toBe("SEARCH_LIMIT");
    expect((await device.send("GET", "/find/left")).body).toEqual({ searchesLeft: 0 });
    expect((await search("y")).status).toBe(429);
    expect(youtube.count("search")).toBe(1);
  });

  it("says so when YouTube fails, or is not set up", async () => {
    youtube.failWith({ status: 500, reason: "backendError" });
    expect((await search("x")).body.error.code).toBe("YOUTUBE");
    const bare = await startTestServer();
    const owner = bare.browser();
    await owner.setUpAdmin();
    await owner.enter((await owner.createRoom()).id);
    const { status, body } = await owner.send("POST", "/find/link", { link: `youtu.be/${ID}` });
    expect([status, body.error.message]).toEqual([
      503,
      "YouTube is not set up on this server yet.",
    ]);
    await bare.stop();
  });
});

describe("links (F3 to F5)", () => {
  it("shows a video without using a search, and asks YouTube once", async () => {
    youtube.videos.set(ID, { title: "Me at the zoo", channel: "jawed", duration: "PT19S" });
    const { body } = await link(`https://youtu.be/${ID}`);
    expect(body).toMatchObject({
      kind: "video",
      video: { id: ID, title: "Me at the zoo", channelTitle: "jawed", durationSec: 19 },
    });
    await link(`https://www.youtube.com/watch?v=${ID}`);
    expect(youtube.calls).toEqual(["videos"]);
    expect((await device.send("GET", "/find/left")).body).toEqual({ searchesLeft: 3 });
  });

  it("explains what it cannot read", async () => {
    expect((await link(`https://youtu.be/${ID}`)).status).toBe(404);
    expect((await link(`https://www.youtube.com/playlist?list=${PL}`)).status).toBe(404);
    expect((await link("https://www.youtube.com/@nobody")).status).toBe(404);
    expect((await link("https://www.youtube.com/playlist?list=WL")).body.error.message).toContain(
      "private",
    );
    expect((await link("hello")).status).toBe(400);
  });

  it("reads a playlist page by page, leaving out what cannot be played", async () => {
    const ids = youtube.addVideos(60);
    youtube.videos.delete(ids[0]!);
    youtube.playlists.set(PL, { title: "Songs", ids });
    const found = await link(`https://www.youtube.com/playlist?list=${PL}`);
    expect(found.body).toMatchObject({ kind: "playlist", title: "Songs", listId: PL });
    const first = (await list(PL)).body;
    expect(first).toMatchObject({ total: 60, skipped: 1, next: "50" });
    expect(first.videos.map((video: { id: string }) => video.id)).toEqual(ids.slice(1, 50));
    expect((await list(PL, first.next)).body).toMatchObject({ skipped: 0, next: null });
  });

  it("reads a channel without Shorts, unless asked", async () => {
    const id = "UC4QobU6STFB0P71PMvOGN5A";
    youtube.channels.set("@jawed", { id, title: "jawed" });
    const [long, short] = youtube.addVideos(2) as [string, string];
    youtube.playlists.set(`UULF${id.slice(2)}`, { title: "", ids: [long] });
    youtube.playlists.set(`UU${id.slice(2)}`, { title: "", ids: [short, long] });
    const { body } = await link("https://www.youtube.com/@jawed");
    expect(body).toMatchObject({ kind: "channel", title: "jawed" });
    expect((await list(body.listId)).body.videos).toHaveLength(1);
    expect((await list(body.withShortsId)).body.videos).toHaveLength(2);
    // A channel with only Shorts has no list of other videos.
    expect((await list("UULFnothinghere")).body.videos).toEqual([]);
  });
});

describe("other versions of a blocked video (F10)", () => {
  const BLOCKED = "blocked0001";
  const WORDS = "adele hello";
  const status = { embeddable: false, privacyStatus: "public", uploadStatus: "processed" };
  const versions = async (id = BLOCKED, extra = "") =>
    device.send("GET", `/find/versions?id=${id}${extra}`);
  const idsOf = (body: { videos: { id: string }[] }) => body.videos.map((video) => video.id);
  const add = (id: string, title: string, more = {}) => youtube.videos.set(id, { title, ...more });

  beforeEach(async () => {
    add(BLOCKED, "Adele - Hello (Official Music Video)", { broken: { status } });
    expect((await link(`https://youtu.be/${BLOCKED}`)).body.video.playable).toBe(false);
  });

  it("come from the library and kept searches, without using a search", async () => {
    add("library0001", "Adele - Hello (Lyrics)");
    add("library0002", "Adele - Skyfall");
    await link("https://youtu.be/library0001");
    await link("https://youtu.be/library0002");
    await device.send("POST", "/library", { videoIds: ["library0001", "library0002"] });
    add("search00001", "Hello - Adele (Audio)");
    add("search00002", "Adele Hello", { broken: { status } });
    youtube.searches.set("slow songs", ["search00001", "search00002"]);
    await search("slow songs");

    const { body } = await versions();
    expect(idsOf(body).sort()).toEqual(["library0001", "search00001"]);
    expect(body).toMatchObject({ searched: false, searchesLeft: 2 });
    expect(youtube.count("search")).toBe(1);
  });

  it("are searched for on YouTube only when asked, and once a day", async () => {
    add("search00001", "Adele - Hello (Lyrics)");
    youtube.searches.set(WORDS, ["search00001"]);
    expect((await versions()).body).toEqual({ videos: [], searched: false, searchesLeft: 3 });
    expect(youtube.count("search")).toBe(0);

    const found = (await versions(BLOCKED, "&search=yes")).body;
    expect(found).toMatchObject({ searched: true, searchesLeft: 2 });
    expect(idsOf(found)).toEqual(["search00001"]);
    expect((await versions()).body).toEqual(found);
    expect((await versions(BLOCKED, "&search=yes")).body).toEqual(found);
    expect(youtube.count("search")).toBe(1);
  });

  it("keep to the room's searches", async () => {
    for (const q of ["a", "b", "c"]) await search(q);
    const { status, body } = await versions(BLOCKED, "&search=yes");
    expect([status, body.error.code]).toEqual([429, "SEARCH_LIMIT"]);
    expect((await versions()).status).toBe(200);
  });

  it("are not looked for without a title, or outside a room", async () => {
    expect((await versions("unknown0000")).status).toBe(404);
    expect((await versions("bad")).status).toBe(400);
    const { status } = await server.browser().send("GET", `/find/versions?id=${BLOCKED}`);
    expect(status).toBe(401);
  });
});

describe("keeping details fresh", () => {
  const setUp = () => {
    const usage = createUsage(server.db, settings());
    return createVideos(server.db, createYouTube(settings(), usage));
  };

  it("asks again after 25 days, and forgets what is not used", async () => {
    const ids = youtube.addVideos(120);
    const videos = setUp();
    await videos.load(ids);
    const used = ids.slice(0, 60);
    await device.send("POST", "/library", { videoIds: used });
    const old = new Date(Date.now() - FRESH_MS - 1000);
    await server.db.videos.updateMany({ _id: { $in: ids } }, { $set: { fetchedAt: old } });
    youtube.videos.set(used[0]!, { title: "A new title" });
    youtube.videos.delete(used[1]!);

    await videos.refresh();
    expect(await server.db.videos.countDocuments({ _id: { $in: ids } })).toBe(60);
    const read = await videos.read(used);
    expect(read.get(used[0]!)?.title).toBe("A new title");
    expect(read.get(used[1]!)).toMatchObject({ title: "", playable: false });
    const { body } = await device.send("GET", "/library?q=new");
    expect(body.videos[0].id).toBe(used[0]);
  });

  it("keeps what it has when YouTube does not answer", async () => {
    const ids = youtube.addVideos(1);
    const videos = setUp();
    await videos.load(ids);
    await device.send("POST", "/library", { videoIds: ids });
    const old = new Date(Date.now() - FRESH_MS - 1000);
    await server.db.videos.updateMany({}, { $set: { fetchedAt: old } });
    youtube.failWith({ status: 500, reason: "backendError" });
    await expect(videos.refresh()).rejects.toThrow();
    expect((await videos.read(ids)).get(ids[0]!)?.title).toBe(`Title ${ids[0]}`);
  });
});

describe("channel pictures", () => {
  const PICTURE = "https://yt3.ggpht.com/a=s240";
  const setUp = () =>
    createVideos(server.db, createYouTube(settings(), createUsage(server.db, settings())));
  const stored = async (id: string) => (await server.db.videos.findOne({ _id: id }))!;
  const addVideos = (count: number) => {
    const ids = youtube.addVideos(count);
    ids.forEach((id) => youtube.videos.set(id, { channelId: "UCa" }));
    youtube.channels.set("UCa", { id: "UCa", title: "Channel", picture: PICTURE });
    return ids;
  };

  it("are stored with videos, and reach the library", async () => {
    const ids = addVideos(50);
    youtube.videos.set(ids[1]!, { channelId: "UCunknown" });
    await setUp().load(ids);
    expect(youtube.calls).toEqual(["videos", "channels"]);
    expect((await stored(ids[1]!)).channelPictureUrl).toBe("");
    await device.send("POST", "/library", { videoIds: [ids[0]] });
    const { body } = await device.send("GET", "/library");
    expect(body.videos[0].channelPictureUrl).toBe(PICTURE);
  });

  it("are added once to videos that were saved without them", async () => {
    const ids = addVideos(120);
    const videos = setUp();
    await videos.load(ids);
    await server.db.videos.updateMany({}, { $unset: { channelPictureUrl: "" } });
    youtube.videos.delete(ids[1]!);
    await videos.refresh();
    // Also those in no library, which someone may be looking at.
    expect(await server.db.videos.countDocuments({ _id: { $in: ids } })).toBe(120);
    expect((await stored(ids[0]!)).channelPictureUrl).toBe(PICTURE);
    expect((await stored(ids[1]!)).channelPictureUrl).toBe("");
    const before = youtube.calls.length;
    await videos.refresh();
    expect(youtube.calls.length).toBe(before);
  });

  it("are not needed to find videos, and are asked for again later", async () => {
    const ids = addVideos(1);
    const videos = setUp();
    youtube.failWith({ status: 500, reason: "backendError" }, "channels");
    expect(await videos.load(ids)).toHaveLength(1);
    expect(await stored(ids[0]!)).not.toHaveProperty("channelPictureUrl");
    await expect(videos.refresh()).rejects.toThrow();
    youtube.failWith(null);
    await videos.refresh();
    expect((await stored(ids[0]!)).channelPictureUrl).toBe(PICTURE);
  });
});

it("reads YouTube's lengths", () => {
  expect(["PT19S", "PT3M", "PT1H2M3S", "P1DT1S", "P0D", ""].map(parseDuration)).toEqual([
    19, 180, 3723, 86_401, 0, 0,
  ]);
});
