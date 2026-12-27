import {
  changePlaylistInput,
  createPlaylistInput,
  deleteVideosInput,
  favoriteInput,
  libraryFilter,
  libraryQuery,
  linkInput,
  listQuery,
  playlistId,
  saveVideosInput,
  searchQuery,
  videoId,
} from "@pqu/shared";
import express, { Router, type Request, type RequestHandler, type Response } from "express";
import type { Find } from "../services/find.js";
import type { Library } from "../services/library.js";
import type { Playlists } from "../services/playlists.js";
import { parse } from "./parse.js";

export type RoomServices = { find: Find; library: Library; playlists: Playlists };

/** Pages for devices that are signed in to a room. The guard sets res.locals.roomId. */
export function createRoomApi(roomOnly: RequestHandler, services: RoomServices) {
  const { find, library, playlists } = services;
  const api = Router();
  const room = (res: Response): string => res.locals.roomId;
  // Up to 20,000 video ids.
  api.use(["/find", "/library", "/playlists"], roomOnly, express.json({ limit: "500kb" }));

  api.get("/find/left", async (_req, res) => {
    res.json({ searchesLeft: await find.searchesLeft(room(res)) });
  });
  api.get("/find/search", async (req, res) => {
    const { q, page } = parse(searchQuery, req.query);
    res.json(await find.search(room(res), q, page));
  });
  api.post("/find/link", async (req, res) => {
    res.json(await find.link(parse(linkInput, req.body).link));
  });
  api.get("/find/list", async (req, res) => {
    const { id, page } = parse(listQuery, req.query);
    res.json(await find.list(id, page));
  });

  api
    .route("/library")
    .get(async (req, res) => {
      res.json(await library.page(room(res), parse(libraryQuery, req.query)));
    })
    .post(async (req, res) => {
      res.json(await library.save(room(res), parse(saveVideosInput, req.body).videoIds));
    });
  api.get("/library/playable", async (req, res) => {
    res.json({ videos: await library.playable(room(res), parse(libraryFilter, req.query)) });
  });
  api.get("/library/ids", async (req, res) => {
    res.json({ videoIds: await library.ids(room(res), parse(libraryFilter, req.query)) });
  });
  api.post("/library/delete", async (req, res) => {
    const { videoIds } = parse(deleteVideosInput, req.body);
    const deleted = await library.delete(room(res), videoIds);
    await playlists.removeVideos(room(res), videoIds);
    res.json({ deleted });
  });
  api.patch("/library/:videoId", async (req, res) => {
    const { isFavorite } = parse(favoriteInput, req.body);
    await library.setFavorite(room(res), parse(videoId, req.params.videoId), isFavorite);
    res.status(204).end();
  });

  const idOf = (req: Request) => parse(playlistId, req.params.id);
  api
    .route("/playlists")
    .get(async (_req, res) => {
      res.json({ playlists: await playlists.list(room(res)) });
    })
    .post(async (req, res) => {
      const input = parse(createPlaylistInput, req.body);
      res.status(201).json(await playlists.create(room(res), input));
    });
  api
    .route("/playlists/:id")
    .get(async (req, res) => {
      res.json({ playlist: await playlists.read(room(res), idOf(req)) });
    })
    .patch(async (req, res) => {
      const input = parse(changePlaylistInput, req.body);
      res.json({ result: await playlists.change(room(res), idOf(req), input) });
    })
    .delete(async (req, res) => {
      await playlists.delete(room(res), idOf(req));
      res.status(204).end();
    });
  return api;
}
