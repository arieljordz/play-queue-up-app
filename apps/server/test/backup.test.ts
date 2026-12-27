import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, it } from "vitest";
import { backUp, restore } from "../src/backup.js";
import { TEST_VIDEOS } from "../../../packages/shared/test/videos.js";
import { ADMIN_PASSWORD, startTestServer } from "./helpers.js";

let server: Awaited<ReturnType<typeof startTestServer>>;
let folder: string;
beforeEach(async () => {
  server = await startTestServer();
  folder = await mkdtemp(path.join(tmpdir(), "pqu-backup-"));
});
afterEach(async () => {
  await server.stop();
  await rm(folder, { recursive: true });
});

it("brings a whole room back in a new database", async () => {
  const admin = server.browser();
  await admin.setUpAdmin();
  const room = await admin.createRoom("4321");
  const device = server.browser();
  await device.enter(room.id, "4321");
  const videoIds = TEST_VIDEOS.map((video) => video.id);
  await device.send("POST", "/library", { videoIds });
  await device.send("POST", "/playlists", { name: "Party", videoIds: videoIds.slice(0, 3) });
  await device.send("PATCH", `/library/${videoIds[1]}`, { isFavorite: true });

  const file = path.join(folder, "new", "backup.gz");
  const { mongoUri, mongoDb } = server.config;
  const saved = await backUp(mongoUri, mongoDb, file);
  expect(saved).toMatchObject({ rooms: 1, library: 10, playlists: 1, settings: 1 });
  const counts = await restore(file, mongoUri, `${mongoDb}-again`);
  expect(counts).toEqual(Object.fromEntries(Object.entries(saved).filter(([, count]) => count)));

  // The restored database runs the app: same PIN, password and data.
  const { startServer } = await import("../src/server.js");
  const second = await startServer({ ...server.config, mongoDb: `${mongoDb}-again` });
  const call = async (method: string, url: string, body?: unknown, cookie = "") => {
    const res = await fetch(`http://localhost:${second.port}/api${url}`, {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : null,
    });
    return { res, cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
  };
  const signIn = await call("POST", "/admin/session", { password: ADMIN_PASSWORD });
  expect(signIn.res.status).toBe(204);
  const { cookie } = await call("POST", "/session", { roomId: room.id, pin: "4321" });
  const favorites = await call("GET", "/library?view=favorites", undefined, cookie);
  expect((await favorites.res.json()).videos[0].id).toBe(videoIds[1]);
  await second.close();
});

it("never writes into a database that is in use, nor reads a foreign file", async () => {
  const file = path.join(folder, "backup.gz");
  const { mongoUri, mongoDb } = server.config;
  await backUp(mongoUri, mongoDb, file);
  await expect(restore(file, mongoUri, mongoDb)).rejects.toThrow("not empty");
  await writeFile(file, gzipSync('["other",{"a":1}]\n'));
  await expect(restore(file, mongoUri, `${mongoDb}-x`)).rejects.toThrow("not a backup");
  await writeFile(file, "not zipped");
  await expect(restore(file, mongoUri, `${mongoDb}-y`)).rejects.toThrow();
  await expect(restore(path.join(folder, "none"), mongoUri, `${mongoDb}-z`)).rejects.toThrow();
});
