import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  expect,
  test as base,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { EMPTY_QUEUE, type Room } from "@pqu/shared";
import { startServer } from "../apps/server/src/server.js";
import { startFakeYouTube } from "../apps/server/test/fakeYouTube.js";
import { TEST_VIDEOS } from "../packages/shared/test/videos.js";

export { expect };

export const SETUP_CODE = "test-setup-code";
export const ADMIN_PASSWORD = "test-admin-password";
export const PIN = "1234";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const video = (id: string) => TEST_VIDEOS.find((known) => known.id === id)!;
/** Some of the videos every test server knows. */
export const AGENT = video("mN0zPOpADL4");
export const SPRING = video("WhWc3b3KhnY");
export const ELEPHANTS = video("TLkA0RELQ1g");

type Fixtures = {
  /** The built app on a server of its own, with an empty database and a fake YouTube. */
  app: {
    url: string;
    youtube: Awaited<ReturnType<typeof startFakeYouTube>>;
    db: Awaited<ReturnType<typeof startServer>>["db"];
  };
  /** Calls the server, signed in as the admin. */
  admin: APIRequestContext;
  /** A room. Its PIN is PIN. Autoplay is off, so that only the test fills the queue. */
  room: Room;
  /** Opens one more browser, with its own sign-ins. */
  newDevice: () => Promise<Page>;
};

export const test = base.extend<Fixtures>({
  // Playwright wants the braces.
  // eslint-disable-next-line no-empty-pattern
  app: async ({}, use) => {
    const youtube = await startFakeYouTube();
    // Written out, not read from the environment: .env can name the live site's database.
    const server = await startServer({
      port: 0,
      production: false,
      origin: null,
      webDir: file("../apps/web/dist"),
      mongoUri: process.env.E2E_MONGO_URI!,
      mongoDb: `e2e-${randomBytes(6).toString("hex")}`,
      adminSetupCode: SETUP_CODE,
      addressHeader: null,
      contact: null,
      youtube: { key: "fake-key", url: youtube.url, perDay: 100, perRoom: 40 },
    });
    await server.db.videos.insertMany(
      TEST_VIDEOS.map(({ id, ...details }) => ({ _id: id, ...details, fetchedAt: new Date() })),
    );
    // Not "localhost": there Socket.IO ignores that the browser went offline.
    await use({ url: `http://127.0.0.1:${server.port}`, youtube, db: server.db });
    await server.close();
    await youtube.stop();
  },

  baseURL: ({ app }, use) => use(app.url),

  context: async ({ context }, use) => {
    await stayLocal(context);
    await use(context);
  },

  newDevice: async ({ browser, baseURL }, use) => {
    const opened: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext({ baseURL });
      opened.push(context);
      await stayLocal(context);
      return context.newPage();
    });
    for (const context of opened) await context.close();
  },

  admin: async ({ playwright, app }, use) => {
    const request = await playwright.request.newContext({ baseURL: app.url });
    const setup = await request.post("/api/admin/setup", {
      data: { code: SETUP_CODE, password: ADMIN_PASSWORD },
    });
    expect(setup.ok()).toBe(true);
    await use(request);
    await request.dispose();
  },

  room: async ({ admin, app }, use) => {
    const created = await admin.post("/api/rooms", {
      data: { name: "Living room", avatar: "star", pin: PIN },
    });
    expect(created.ok()).toBe(true);
    const { room } = (await created.json()) as { room: Room };
    const queue = { ...EMPTY_QUEUE, isAutoplay: false };
    await app.db.queues.insertOne({ _id: room.id, rev: 1, applied: [], ...queue });
    await use(room);
  },
});

/** Nothing leaves this computer: YouTube's player is a fake, and the rest is refused. */
async function stayLocal(context: BrowserContext) {
  await context.route(
    (url) => url.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  await context.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({ path: file("./fakePlayer.js"), contentType: "text/javascript" }),
  );
}

/** Signs in to a room, as a person would. */
export async function enterRoom(page: Page, room: Room, { name = "", pin = PIN } = {}) {
  await page.goto(`/enter/${room.id}`);
  await page.getByLabel("Your name (optional)").fill(name);
  await page.getByLabel("PIN", { exact: true }).fill(pin); // The last digit enters.
  await expect(page).toHaveURL(/\/room/);
  await expect(page.getByRole("heading", { name: room.name })).toContainText(/\d devices?/);
}

/** Opens one of the room's pages, from the sidebar or the tabs. */
export async function openPage(page: Page, name: "Home" | "Find" | "Queue" | "Playlists") {
  const pages = page.getByRole("navigation", { name: "Room" });
  await pages.getByRole("link", { name, exact: true }).click();
}

/** Puts videos in the library of the room this page is signed in to. */
export async function fillLibrary(page: Page, videoIds: string[]) {
  const saved = await page.request.post("/api/library", { data: { videoIds } });
  expect(saved.ok()).toBe(true);
}

export const addButton = (page: Page, title: string) =>
  page.getByRole("button", { name: `Add ${title} to the queue` });

export const nowPlaying = (page: Page) => page.getByRole("region", { name: "Now playing" });

export const upNext = (page: Page) =>
  page.getByRole("region", { name: "Up next" }).getByRole("listitem");

/** The ⋮ menu of a queued video. */
export async function openRowMenu(page: Page, title: string) {
  await page.getByRole("button", { name: `Move or remove ${title}` }).click();
  return page.getByRole("dialog", { name: title });
}
