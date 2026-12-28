import { randomBytes } from "node:crypto";
import {
  MAX_PLAYLIST_VIDEOS,
  MAX_PLAYLISTS,
  type ChangePlaylistInput,
  type Playlist,
  type PlaylistResult,
  type PlaylistSummary,
} from "@pqu/shared";
import type { Db, PlaylistDoc } from "../db/db.js";
import { AppError } from "./errors.js";
import type { Changed, Library } from "./library.js";
import { createTurns } from "./turns.js";
import type { Videos } from "./videos.js";

export type Playlists = ReturnType<typeof createPlaylists>;
type Needs = { db: Db; videos: Videos; library: Library; changed: Changed };

const gone = () => new AppError(404, "NOT_FOUND", "This playlist no longer exists");

/** Named lists of videos from the room's library. */
export function createPlaylists({ db, videos, library, changed }: Needs) {
  const inTurn = createTurns();

  const load = async (roomId: string, id: string) => {
    const doc = await db.playlists.findOne({ _id: id, roomId });
    if (!doc) throw gone();
    return doc;
  };

  /** Adds videos at the end, and to the library. */
  const add = async (doc: PlaylistDoc, wanted: string[]): Promise<PlaylistResult> => {
    const there = new Set(doc.videoIds);
    const unique = [...new Set(wanted)];
    const fresh = unique.filter((id) => !there.has(id));
    const fitting = fresh.slice(0, MAX_PLAYLIST_VIDEOS - doc.videoIds.length);
    if (fitting.length > 0) await library.save(doc.roomId, fitting);
    // The library may be full.
    const saved = new Set(await library.having(doc.roomId, fitting));
    const added = fitting.filter((id) => saved.has(id));
    doc.videoIds.push(...added);
    return {
      id: doc._id,
      added: added.length,
      already: unique.length - fresh.length,
      leftOut: fresh.length - added.length,
    };
  };

  /** Puts another video in the place of one. If it is there already, it stays where it is. */
  const replace = async (doc: PlaylistDoc, old: string, wanted: string) => {
    const already = doc.videoIds.includes(wanted);
    if (!already) {
      const { leftOut } = await library.save(doc.roomId, [wanted]);
      if (leftOut > 0) throw new AppError(409, "INVALID", "The library is full");
    }
    doc.videoIds = doc.videoIds.flatMap((id) => (id !== old ? id : already ? [] : wanted));
    return { id: doc._id, added: already ? 0 : 1, already: already ? 1 : 0, leftOut: 0 };
  };

  return {
    /** The last changed first. */
    async list(roomId: string): Promise<PlaylistSummary[]> {
      const docs = await db.playlists
        .aggregate<{ _id: string; name: string; count: number; first: string[] }>([
          { $match: { roomId } },
          { $sort: { updatedAt: -1, _id: 1 } },
          {
            $project: {
              name: 1,
              count: { $size: "$videoIds" },
              first: { $slice: ["$videoIds", 4] },
            },
          },
        ])
        .toArray();
      const details = await videos.read(docs.flatMap((doc) => doc.first));
      return docs.map(({ _id, name, count, first }) => ({
        id: _id,
        name,
        count,
        thumbnailUrls: first.flatMap((videoId) => details.get(videoId)?.thumbnailUrl || []),
      }));
    },

    async read(roomId: string, id: string): Promise<Playlist> {
      const { name, videoIds } = await load(roomId, id);
      const details = await videos.read(videoIds);
      return { id, name, videos: videoIds.flatMap((videoId) => details.get(videoId) ?? []) };
    },

    create: (roomId: string, input: { name: string; videoIds: string[] }) =>
      inTurn(roomId, async () => {
        if ((await db.playlists.countDocuments({ roomId })) >= MAX_PLAYLISTS) {
          throw new AppError(409, "INVALID", `A room can have up to ${MAX_PLAYLISTS} playlists`);
        }
        const doc: PlaylistDoc = {
          _id: randomBytes(8).toString("hex"),
          roomId,
          name: input.name,
          videoIds: [],
          updatedAt: new Date(),
        };
        const result = await add(doc, input.videoIds);
        await db.playlists.insertOne(doc);
        changed(roomId, "playlists");
        return result;
      }),

    /** Returns what was added, if the change adds videos. */
    change: (roomId: string, id: string, input: ChangePlaylistInput) =>
      inTurn(roomId, async () => {
        const doc = await load(roomId, id);
        let result: PlaylistResult | null = null;
        if ("name" in input) doc.name = input.name;
        else if ("add" in input) result = await add(doc, input.add);
        else if ("replace" in input) {
          // Someone else removed or replaced it meanwhile.
          if (!doc.videoIds.includes(input.replace)) return null;
          if (input.replace === input.with) return null;
          result = await replace(doc, input.replace, input.with);
        } else {
          const moving = "move" in input ? input.move : input.remove;
          if (!doc.videoIds.includes(moving)) return null;
          const rest = doc.videoIds.filter((videoId) => videoId !== moving);
          if ("move" in input) {
            const before = input.before === null ? -1 : rest.indexOf(input.before);
            rest.splice(before < 0 ? rest.length : before, 0, moving);
          }
          doc.videoIds = rest;
        }
        doc.updatedAt = new Date();
        const { matchedCount } = await db.playlists.replaceOne({ _id: id, roomId }, doc);
        if (matchedCount === 0) throw gone();
        changed(roomId, "playlists");
        return result;
      }),

    delete: (roomId: string, id: string) =>
      inTurn(roomId, async () => {
        await db.playlists.deleteOne({ _id: id, roomId });
        changed(roomId, "playlists");
      }),

    /** Videos that leave the library leave its playlists too. */
    removeVideos: (roomId: string, videoIds: string[]) =>
      inTurn(roomId, async () => {
        const { modifiedCount } = await db.playlists.updateMany(
          { roomId, videoIds: { $in: videoIds } },
          { $pull: { videoIds: { $in: videoIds } } },
        );
        if (modifiedCount > 0) changed(roomId, "playlists");
      }),

    /** Deletes a deleted room's playlists. */
    remove: (roomId: string) => inTurn(roomId, () => db.playlists.deleteMany({ roomId })),
  };
}
