import { z } from "zod";
import { MAX_ROOMS, roomId } from "./rooms.js";
import { videoId, type Video } from "./videos.js";

export const MAX_LIBRARY = 20_000;
/** The most videos read from one playlist or channel. */
export const MAX_LIST = 2000;

const words = z.string().trim().max(200);

/** What part of the library to show. */
export const libraryFilter = z.object({
  /** recent: the videos played last. */
  view: z.enum(["all", "favorites", "recent"]).default("all"),
  /** Recent always shows the last played first. */
  sort: z.enum(["recommended", "added", "title"]).default("added"),
  /** Recommended only: any id. As long as it is the same, no video changes its place (L9). */
  order: z
    .string()
    .regex(/^[a-z0-9]{12}$/)
    .optional(),
  q: words.default(""),
});
export const libraryQuery = libraryFilter.extend({ cursor: z.string().max(1000).optional() });
export const saveVideosInput = z.object({ videoIds: z.array(videoId).min(1).max(MAX_LIST) });
export const deleteVideosInput = z.object({ videoIds: z.array(videoId).min(1).max(MAX_LIBRARY) });
/** From one room's library to those of other rooms. */
export const copyVideosInput = z.object({
  videoIds: z.array(videoId).min(1).max(MAX_LIBRARY),
  roomIds: z.array(roomId).min(1).max(MAX_ROOMS),
});
export const favoriteInput = z.object({ isFavorite: z.boolean() });

export const searchQuery = z.object({
  q: words.min(1, "Type what to search for"),
  page: z.coerce.number().int().min(1).max(20).default(1),
});
export const versionsQuery = z.object({
  id: videoId,
  /** Also searches YouTube, which uses one of the day's searches. */
  search: z.literal("yes").optional(),
});
export const linkInput = z.object({ link: z.string().trim().min(1).max(2000) });
export const listQuery = z.object({
  id: z.string().regex(/^[\w-]{2,100}$/),
  page: z
    .string()
    .regex(/^[\w=-]{1,500}$/)
    .optional(),
});

export type LibraryFilter = z.infer<typeof libraryFilter>;
export type LibraryVideo = Video & { isFavorite: boolean };
export type LibraryPage = {
  videos: LibraryVideo[];
  total: number;
  next: string | null;
  /** Nothing has the typed words. These have words that are nearly the same (L10). */
  isClose: boolean;
};
export type SaveResult = { added: number; already: number; leftOut: number };
export type CopyResult = SaveResult & { roomId: string };

export type SearchPage = { videos: Video[]; hasMore: boolean; searchesLeft: number };
/** Other uploads of a video that cannot be played in the app (F10). */
export type VersionsFound = {
  /** The most likely first. */
  videos: Video[];
  /** Whether YouTube was searched for them, now or in the last 24 hours. */
  searched: boolean;
  searchesLeft: number;
};
export type FoundLink =
  | { kind: "video"; video: Video; /** The playlist it was opened in. */ playlistId: string | null }
  | {
      kind: "playlist" | "channel";
      title: string;
      /** Its videos, to be read page by page. */
      listId: string;
      /** Channels only: the same with Shorts. */
      withShortsId: string | null;
    };
export type ListPage = {
  videos: Video[];
  /** How many the list says it has. */
  total: number;
  /** Left out, because they cannot be played in the app. */
  skipped: number;
  next: string | null;
};
