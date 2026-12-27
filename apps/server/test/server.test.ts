import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ClientToServer, ServerHello, ServerToClient } from "@pqu/shared";
import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { readConfig, type Config } from "../src/config.js";
import { startServer } from "../src/server.js";

const ORIGIN = "https://queue.example";
type Client = Socket<ServerToClient, ClientToServer>;

let webDir: string;
let config: Config;
let server: Awaited<ReturnType<typeof startServer>>;
let base: string;
const clients: Client[] = [];

beforeAll(async () => {
  webDir = await mkdtemp(path.join(tmpdir(), "pqu-web-"));
  await mkdir(path.join(webDir, "assets"));
  await writeFile(path.join(webDir, "index.html"), "<title>app</title>");
  await writeFile(path.join(webDir, "assets", "a.js"), "1");
  config = { port: 0, production: true, origin: ORIGIN, webDir };
  server = await startServer(config);
  base = `http://localhost:${server.port}`;
});
afterEach(() => clients.splice(0).forEach((c) => c.disconnect()));
afterAll(async () => {
  await server.close();
  await rm(webDir, { recursive: true });
});

function connect(origin?: string, transports = ["websocket"]): Client {
  const client: Client = io(base, {
    path: "/api/live",
    transports,
    forceNew: true,
    reconnectionDelay: 50,
    extraHeaders: origin ? { origin } : {},
  });
  clients.push(client);
  return client;
}
const hello = (client: Client) =>
  new Promise<ServerHello>((resolve) => client.once("server:hello", resolve));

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

  it("answers unknown API paths with a JSON error", async () => {
    const res = await fetch(`${base}/api/nothing`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("sends the referrer YouTube's player needs", async () => {
    const res = await fetch(base);
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });
});

describe("live connection", () => {
  it("passes a ping to the other device, not back to the sender", async () => {
    const [a, b] = [connect(ORIGIN), connect(ORIGIN)];
    await Promise.all([hello(a), hello(b)]);
    let echoed = false;
    a.on("trial:ping", () => (echoed = true));
    const received = new Promise((resolve) => b.once("trial:ping", resolve));
    expect(await a.emitWithAck("trial:ping", { deviceId: "aaaa", seq: 1 })).toEqual({ ok: true });
    expect(await received).toEqual({ deviceId: "aaaa", seq: 1 });
    expect(echoed).toBe(false);
  });

  it("refuses a malformed ping", async () => {
    const a = connect(ORIGIN);
    await hello(a);
    expect(await a.emitWithAck("trial:ping", { deviceId: "<b>", seq: 1 })).toEqual({ ok: false });
  });

  it.each([
    ["another site", "https://evil.example"],
    ["no origin", undefined],
  ])("refuses a connection from %s", async (_name, origin) => {
    const client = connect(origin);
    const outcome = await new Promise((resolve) => {
      client.once("connect", () => resolve("connected"));
      client.once("connect_error", () => resolve("refused"));
    });
    expect(outcome).toBe("refused");
  });

  it("reconnects by itself after a restart", async () => {
    const first = await startServer(config);
    const client: Client = io(`http://localhost:${first.port}`, {
      path: "/api/live",
      transports: ["websocket"],
      forceNew: true,
      reconnectionDelay: 50,
      extraHeaders: { origin: ORIGIN },
    });
    clients.push(client);
    const before = await hello(client);
    const again = hello(client);
    await first.close();
    const second = await startServer({ ...config, port: first.port });
    expect((await again).instanceId).not.toBe(before.instanceId);
    client.disconnect();
    await second.close();
  });
});

describe("readConfig", () => {
  it("needs an address in production", () => {
    expect(() => readConfig({ NODE_ENV: "production" })).toThrow("APP_ORIGIN");
  });
  it("prefers APP_ORIGIN over Render's address, without a final slash", () => {
    const env = { NODE_ENV: "production", RENDER_EXTERNAL_URL: "https://a.onrender.com" };
    expect(readConfig(env).origin).toBe("https://a.onrender.com");
    expect(readConfig({ ...env, APP_ORIGIN: "https://b.example/" }).origin).toBe(
      "https://b.example",
    );
  });
});
