import { z } from "zod";
import { videoId, type Video } from "./videos.js";

export const MAX_PLAYLISTS = 200;
export const MAX_PLAYLIST_VIDEOS = 1000;
export const MAX_PLAYLIST_NAME = 60;

export const playlistId = z.string().regex(/^[0-9a-f]{16}$/);
const name = z
  .string()
  .trim()
  .min(1, "Give the playlist a name")
  .max(MAX_PLAYLIST_NAME, `Use up to ${MAX_PLAYLIST_NAME} characters`);

export const createPlaylistInput = z.object({
  name,
  videoIds: z.array(videoId).max(2000).default([]),
});
/** One change at a time, so two people changing a playlist never undo each other's work. */
export const changePlaylistInput = z.union([
  z.strictObject({ name }),
  z.strictObject({ add: z.array(videoId).min(1).max(2000) }),
  z.strictObject({ remove: videoId }),
  /** Puts another video in the place of one (Y4). */
  z.strictObject({ replace: videoId, with: videoId }),
  /** Places a video before another, or last. */
  z.strictObject({ move: videoId, before: videoId.nullable() }),
]);

export type ChangePlaylistInput = z.infer<typeof changePlaylistInput>;
export type PlaylistSummary = {
  id: string;
  name: string;
  count: number;
  /** Of its first videos, up to four. */
  thumbnailUrls: string[];
};
/** A video is in a playlist once. */
export type Playlist = { id: string; name: string; videos: Video[] };
export type PlaylistResult = {
  id: string;
  added: number;
  already: number;
  /** Did not fit in the playlist or the library. */
  leftOut: number;
};
