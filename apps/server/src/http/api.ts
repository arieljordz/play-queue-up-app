import {
  adminSetupInput,
  adminSignInInput,
  changePasswordInput,
  createRoomInput,
  enterRoomInput,
  roomId,
  updateRoomInput,
  type UsageReport,
} from "@pqu/shared";
import express, { Router, type Request, type RequestHandler, type Response } from "express";
import type { Config } from "../config.js";
import type { Live } from "../live/live.js";
import type { Admin } from "../services/admin.js";
import type { Backups } from "../services/backups.js";
import { AppError, roomGone } from "../services/errors.js";
import type { Pause } from "../services/pause.js";
import { publicRoom, type Rooms } from "../services/rooms.js";
import {
  ADMIN_SESSION_MS,
  ROOM_SESSION_MS,
  TRUSTED_SESSION_MS,
  type Sessions,
} from "../services/sessions.js";
import type { Usage } from "../youtube/usage.js";
import { createAdminLibraryApi } from "./adminLibrary.js";
import { createBackupApi } from "./backup.js";
import { ADMIN_COOKIE, ROOM_COOKIE, readCookie } from "./cookies.js";
import { parse } from "./parse.js";
import { createRoomApi, type RoomServices } from "./room.js";

export type Services = RoomServices & {
  rooms: Rooms;
  admin: Admin;
  sessions: Sessions;
  live: Live;
  usage: Usage;
  backups: Backups;
  pause: Pause;
};

/** The room id in the address. A malformed one cannot be any room's. */
function idOf(req: Request) {
  const id = roomId.safeParse(req.params.id);
  if (!id.success) throw roomGone();
  return id.data;
}

export function createApi(config: Config, services: Services) {
  const { rooms, admin, sessions, live, usage, backups, pause } = services;
  const api = Router();

  const token = (req: Request, name: string) => readCookie(req.headers.cookie, name);
  const cookie = { httpOnly: true, sameSite: "lax", secure: config.production, path: "/" } as const;
  const setAdmin = (res: Response, value: string) =>
    res.cookie(ADMIN_COOKIE, value, { ...cookie, maxAge: ADMIN_SESSION_MS });
  const setTrusted = (res: Response, value: string) =>
    res.cookie(ADMIN_COOKIE, value, { ...cookie, maxAge: TRUSTED_SESSION_MS });
  const addressOf = (req: Request) => {
    const header = config.addressHeader && req.headers[config.addressHeader];
    return (typeof header === "string" && header) || req.socket.remoteAddress || "unknown";
  };
  const adminOnly: RequestHandler = async (req, _res, next) => {
    if (await sessions.findAdmin(token(req, ADMIN_COOKIE))) return next();
    throw new AppError(401, "ADMIN_REQUIRED", "Sign in as admin first");
  };

  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  // Answers without the database, so a database problem does not restart the service.
  api.get("/health", (_req, res) => void res.json({ ok: true }));
  api.get("/about", (_req, res) => void res.json({ contact: config.contact }));
  // Shows visitors their own address, to check after a deploy that it cannot be faked.
  api.get("/address", (req, res) => void res.json({ address: addressOf(req) }));

  const roomOnly: RequestHandler = async (req, res, next) => {
    const found = await sessions.findRoom(token(req, ROOM_COOKIE));
    if (!found) throw new AppError(401, "ROOM_REQUIRED", "Enter the room again");
    res.locals.roomId = found.room._id;
    next();
  };
  api.use((req, _res, next) => {
    if (req.method !== "GET") pause.refuseIfOn();
    next();
  });
  // Before the small limit below: these take files and long lists.
  api.use(createBackupApi({ adminOnly, addressOf, admin, backups }));
  api.use(createAdminLibraryApi(adminOnly, services));
  api.use(createRoomApi(roomOnly, services));

  api.use(express.json({ limit: "20kb" }));

  api
    .route("/session")
    .get(async (req, res) => {
      const found = await sessions.findRoom(token(req, ROOM_COOKIE));
      res.json({ room: found && publicRoom(found.room) });
    })
    .post(async (req, res) => {
      const input = parse(enterRoomInput, req.body);
      const entered = await rooms.enter({ ...input, address: addressOf(req) });
      const previous = token(req, ROOM_COOKIE);
      if (previous) await rooms.leave(previous);
      res.cookie(ROOM_COOKIE, entered.token, { ...cookie, maxAge: ROOM_SESSION_MS });
      res.json({ room: entered.room });
    })
    .delete(async (req, res) => {
      const current = token(req, ROOM_COOKIE);
      if (current) await rooms.leave(current);
      res.clearCookie(ROOM_COOKIE, cookie).status(204).end();
    });

  // For a page that is closing: its live connection is already going away.
  api.post("/player/release", async (req, res) => {
    const found = await sessions.findRoom(token(req, ROOM_COOKIE));
    if (found) await live.releasePlayer(found.room._id, req.body);
    res.status(204).end();
  });

  api
    .route("/rooms")
    .get(async (_req, res) => void res.json({ rooms: await rooms.list() }))
    .post(adminOnly, async (req, res) => {
      res.status(201).json({ room: await rooms.create(parse(createRoomInput, req.body)) });
    });
  api
    .route("/rooms/:id")
    .patch(adminOnly, async (req, res) => {
      res.json({ room: await rooms.update(idOf(req), parse(updateRoomInput, req.body)) });
    })
    .delete(adminOnly, async (req, res) => {
      await rooms.remove(idOf(req));
      res.status(204).end();
    });

  api.post("/admin/setup", async (req, res) => {
    const input = parse(adminSetupInput, req.body);
    setAdmin(res, await admin.setup({ ...input, address: addressOf(req) }));
    res.status(204).end();
  });
  api
    .route("/admin/session")
    .get(async (req, res) => {
      const current = token(req, ADMIN_COOKIE);
      const status = await admin.status(current);
      if (current && status.trusted) {
        await sessions.renewTrusted(current);
        setTrusted(res, current);
      }
      res.json(status);
    })
    .post(async (req, res) => {
      const input = parse(adminSignInInput, req.body);
      setAdmin(res, await admin.signIn({ ...input, address: addressOf(req) }));
      res.status(204).end();
    })
    .delete(async (req, res) => {
      const current = token(req, ADMIN_COOKIE);
      // Another tab may not know yet that this device is trusted, and signs out on leaving.
      if ((await sessions.findAdmin(current))?.trusted) return void res.status(204).end();
      if (current) await sessions.end(current);
      res.clearCookie(ADMIN_COOKIE, cookie).status(204).end();
    });
  api
    .route("/admin/trust")
    .all(adminOnly)
    .put(async (req, res) => {
      const { password } = parse(adminSignInInput, req.body);
      const current = token(req, ADMIN_COOKIE)!;
      setTrusted(res, await admin.trust({ password, address: addressOf(req), token: current }));
      res.status(204).end();
    })
    .delete(async (req, res) => {
      setAdmin(res, await admin.stopTrusting(token(req, ADMIN_COOKIE)!));
      res.status(204).end();
    });
  api.put("/admin/password", adminOnly, async (req, res) => {
    const input = parse(changePasswordInput, req.body);
    setAdmin(res, await admin.changePassword({ ...input, address: addressOf(req) }));
    res.status(204).end();
  });

  api.get("/admin/usage", adminOnly, async (_req, res) => {
    const [{ searchesByRoom, ...report }, list] = await Promise.all([usage.report(), rooms.list()]);
    const counted = list
      .map(({ id, name, avatar }) => ({ id, name, avatar, searches: searchesByRoom[id] ?? 0 }))
      .sort((a, b) => b.searches - a.searches);
    const inRooms = counted.reduce((sum, room) => sum + room.searches, 0);
    const body: UsageReport = {
      ...report,
      rooms: counted,
      deletedRooms: report.searches - inRooms,
    };
    res.json(body);
  });

  api.use(() => {
    throw new AppError(404, "NOT_FOUND", "Not found");
  });
  return api;
}
