import {
  copyVideosInput,
  deleteVideosInput,
  libraryFilter,
  libraryQuery,
  roomId,
  type CopyResult,
} from "@pqu/shared";
import express, { Router, type RequestHandler, type Response } from "express";
import { roomGone } from "../services/errors.js";
import type { Library } from "../services/library.js";
import type { Playlists } from "../services/playlists.js";
import type { Rooms } from "../services/rooms.js";
import { parse } from "./parse.js";

type Services = { rooms: Rooms; library: Library; playlists: Playlists };

/** Any room's library, for the admin (A5). Only the admin deletes videos (L4). */
export function createAdminLibraryApi(
  adminOnly: RequestHandler,
  { rooms, library, playlists }: Services,
) {
  const api = Router();
  const base = "/admin/rooms/:id/library";
  const room = (res: Response): string => res.locals.roomId;
  const existing: RequestHandler = async (req, res, next) => {
    const id = roomId.safeParse(req.params.id);
    if (!id.success || !(await rooms.exist([id.data]))) throw roomGone();
    res.locals.roomId = id.data;
    next();
  };
  // Up to 20,000 video ids.
  api.use(base, adminOnly, existing, express.json({ limit: "500kb" }));

  /** They leave the room's playlists too. */
  const remove = async (id: string, videoIds: string[]) => {
    const deleted = await library.delete(id, videoIds);
    await playlists.removeVideos(id, videoIds);
    return { deleted };
  };

  api
    .route(base)
    .get(async (req, res) => {
      res.json(await library.page(room(res), parse(libraryQuery, req.query)));
    })
    .delete(async (_req, res) => {
      const everything = await library.ids(room(res), parse(libraryFilter, {}));
      res.json(await remove(room(res), everything));
    });
  api.get(`${base}/ids`, async (req, res) => {
    res.json({ videoIds: await library.ids(room(res), parse(libraryFilter, req.query)) });
  });
  api.post(`${base}/delete`, async (req, res) => {
    res.json(await remove(room(res), parse(deleteVideosInput, req.body).videoIds));
  });
  api.post(`${base}/copy`, async (req, res) => {
    const { videoIds, roomIds } = parse(copyVideosInput, req.body);
    const targets = [...new Set(roomIds)].filter((id) => id !== room(res));
    // Before anything is copied.
    if (!(await rooms.exist(targets))) throw roomGone();
    const wanted = await library.newestFirst(room(res), videoIds);
    const results: CopyResult[] = [];
    for (const id of targets) results.push({ roomId: id, ...(await library.save(id, wanted)) });
    res.json({ results });
  });
  return api;
}
