import { writeFile } from "node:fs/promises";
import path from "node:path";
import { io } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readConfig } from "../src/config.js";
import { startServer } from "../src/server.js";
import { ORIGIN, startTestServer, type Client } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let base: string;

beforeAll(async () => {
  server = await startTestServer({ production: true });
  base = server.base;
});
afterAll(() => server.stop());

describe("pages", () => {
  it("answers the health check", async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("serves the app for any page, always re-checked", async () => {
    const res = await fetch(`${base}/room/anything`);
    expect(await res.text()).toContain("<title>app</title>");
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });

  it("caches hashed files for good, and never answers a missing one with the app", async () => {
    const found = await fetch(`${base}/assets/a.js`);
    expect(found.headers.get("cache-control")).toContain("immutable");
    expect((await fetch(`${base}/assets/old.js`)).status).toBe(404);
  });

  it("always re-checks the file that updates installed apps", async () => {
    await writeFile(path.join(server.config.webDir, "sw.js"), "1");
    const res = await fetch(`${base}/sw.js`);
    expect([await res.text(), res.headers.get("cache-control")]).toEqual(["1", "no-cache"]);
  });

  it("answers unknown API paths with a JSON error", async () => {
    const res = await fetch(`${base}/api/nothing`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("answers a broken body with a JSON error", async () => {
    const res = await fetch(`${base}/api/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "INVALID" } });
  });

  it("sends the referrer YouTube's player needs", async () => {
    const res = await fetch(base);
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });
});

describe("the live connection", () => {
  let cookie: string;
  beforeAll(async () => {
    const browser = server.browser();
    await browser.setUpAdmin();
    await browser.enter((await browser.createRoom()).id);
    cookie = browser.cookieHeader;
  });
  // Signed in to a room, so only the origin can be the reason for a refusal.
  const connect = (origin?: string, url = base): Client =>
    io(url, {
      path: "/api/live",
      transports: ["websocket"],
      forceNew: true,
      reconnectionDelay: 50,
      extraHeaders: { cookie, ...(origin && { origin }) },
    });
  const snapshot = (client: Client) =>
    new Promise((resolve) => client.once("room:snapshot", resolve));

  it.each([
    ["another site", "https://evil.example", "refused"],
    ["no origin", undefined, "refused"],
    ["the app itself", ORIGIN, "connected"],
  ])("from %s", async (_name, origin, expected) => {
    const client = connect(origin);
    const result = await new Promise((resolve) => {
      client.once("connect", () => resolve("connected"));
      client.once("connect_error", () => resolve("refused"));
    });
    client.disconnect();
    expect(result).toBe(expected);
  });

  it("comes back by itself after a restart, with the queue", async () => {
    const first = await startServer(server.config);
    const client = connect(ORIGIN, `http://localhost:${first.port}`);
    await snapshot(client);
    const again = snapshot(client);
    await first.close();
    const second = await startServer({ ...server.config, port: first.port });
    expect(await again).toMatchObject({ queue: { items: [] } });
    client.disconnect();
    await second.close();
  });
});

describe("readConfig", () => {
  const env = {
    NODE_ENV: "production",
    RENDER_EXTERNAL_URL: "https://a.onrender.com",
    MONGODB_URI: "mongodb://db",
  };
  it("needs an address and a database in production", () => {
    expect(() => readConfig({ ...env, RENDER_EXTERNAL_URL: "" })).toThrow("APP_ORIGIN");
    expect(() => readConfig({ ...env, MONGODB_URI: "" })).toThrow("MONGODB_URI");
  });
  it("follows PORT in production only", () => {
    expect(readConfig({ ...env, PORT: "10000" }).port).toBe(10000);
    expect(readConfig({ PORT: "5173" }).port).toBe(3001);
  });
  it("prefers APP_ORIGIN over Render's address, without a final slash", () => {
    expect(readConfig(env).origin).toBe("https://a.onrender.com");
    expect(readConfig({ ...env, APP_ORIGIN: "https://b.example/" }).origin).toBe(
      "https://b.example",
    );
  });
});
