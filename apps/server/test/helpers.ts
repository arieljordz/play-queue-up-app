import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ClientToServer, Room, ServerToClient } from "@pqu/shared";
import { io, type Socket } from "socket.io-client";
import { inject } from "vitest";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import type { Config } from "../src/config.js";
import { startServer } from "../src/server.js";

export const ORIGIN = "https://queue.example";
export const SETUP_CODE = "test-setup-code";
export const ADMIN_PASSWORD = "test-admin-password";
export type Client = Socket<ServerToClient, ClientToServer>;

/** A running server with its own empty database. */
export async function startTestServer(changes: Partial<Config> = {}) {
  const webDir = await mkdtemp(path.join(tmpdir(), "pqu-web-"));
  await mkdir(path.join(webDir, "assets"));
  await writeFile(path.join(webDir, "index.html"), "<title>app</title>");
  await writeFile(path.join(webDir, "assets", "a.js"), "1");
  const config: Config = {
    port: 0,
    production: false,
    origin: ORIGIN,
    webDir,
    mongoUri: inject("mongoUri"),
    mongoDb: `test-${randomBytes(6).toString("hex")}`,
    adminSetupCode: SETUP_CODE,
    // Lets a test pretend to be several visitors.
    addressHeader: "x-test-address",
    contact: null,
    // Never the real one: tests that need YouTube start a fake.
    youtube: { key: null, url: "http://localhost:1", perDay: 5, perRoom: 5 },
    ...changes,
  };
  const server = await startServer(config);
  const videos = TEST_VIDEOS.map(({ id, ...details }) => ({
    _id: id,
    ...details,
    fetchedAt: new Date(),
  }));
  // One test runs without a database.
  if (!changes.mongoUri) await server.db.videos.insertMany(videos);
  const base = `http://localhost:${server.port}`;
  const clients: Client[] = [];

  return {
    ...server,
    base,
    config,
    browser: (address?: string) => new Browser(base, clients, address),
    async stop() {
      clients.forEach((client) => client.disconnect());
      await server.close();
      await rm(webDir, { recursive: true });
    },
  };
}

type Answer = {
  status: number;
  // Tests look at whatever came back.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
};

/** One visitor: keeps cookies, and can open a live connection. */
export class Browser {
  cookies = new Map<string, string>();
  constructor(
    private base: string,
    private clients: Client[],
    private address = "10.0.0.1",
  ) {}

  get cookieHeader() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  async send(method: string, url: string, body?: unknown): Promise<Answer> {
    const res = await fetch(`${this.base}/api${url}`, {
      method,
      headers: {
        cookie: this.cookieHeader,
        "x-test-address": this.address,
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      body: body === undefined ? null : JSON.stringify(body),
    });
    for (const line of res.headers.getSetCookie()) {
      const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(line) ?? [];
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  setUpAdmin = () =>
    this.send("POST", "/admin/setup", { code: SETUP_CODE, password: ADMIN_PASSWORD });

  async createRoom(pin = "1234", name = "Living room"): Promise<Room> {
    const { body } = await this.send("POST", "/rooms", { name, avatar: "star", pin });
    return body.room;
  }

  enter = (roomId: string, pin = "1234") => this.send("POST", "/session", { roomId, pin });

  connect(): Client {
    const client: Client = io(this.base, {
      path: "/api/live",
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      extraHeaders: { origin: ORIGIN, cookie: this.cookieHeader },
    });
    this.clients.push(client);
    return client;
  }
}

/** Resolves to "connected", or to why it was refused. */
export const outcome = (client: Client) =>
  new Promise<string>((resolve) => {
    client.once("connect", () => resolve("connected"));
    client.once("connect_error", (error) => resolve(error.message));
  });
