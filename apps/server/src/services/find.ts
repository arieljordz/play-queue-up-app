import {
  normalize,
  parseLink,
  type FoundLink,
  type ListPage,
  type SearchPage,
  type VersionsFound,
  type Video,
} from "@pqu/shared";
import type { Db } from "../db/db.js";
import { outOfSearches, type YouTube } from "../youtube/client.js";
import type { Usage } from "../youtube/usage.js";
import { AppError } from "./errors.js";
import { createTurns } from "./turns.js";
import { couldBeVersion, pickVersions, versionWords } from "./versions.js";
import type { Videos } from "./videos.js";

const CACHE_MS = 24 * 60 * 60 * 1000;
const notFound = (message: string) => new AppError(404, "NOT_FOUND", message);

export type Find = ReturnType<typeof createFind>;
type Needs = { db: Db; youtube: YouTube; usage: Usage; videos: Videos };

/** Finds videos on YouTube, with as few searches as possible. */
export function createFind({ db, youtube, usage, videos }: Needs) {
  const inTurn = createTurns();

  const cached = (key: string) => db.searches.findOne({ _id: key, expiresAt: { $gt: new Date() } });

  /** Videos of the room's library and of all kept searches that could be another version. */
  const nearby = async (roomId: string, video: Video) => {
    const isClose = couldBeVersion(video);
    const [entries, searches] = await Promise.all([
      db.library.find({ roomId }, { projection: { videoId: 1, searchText: 1 } }).toArray(),
      db.searches.find({ expiresAt: { $gt: new Date() } }).toArray(),
    ]);
    const ids = new Set([
      ...entries.filter((entry) => isClose(entry.searchText)).map((entry) => entry.videoId),
      ...searches.flatMap((search) => search.videoIds),
    ]);
    return [...(await videos.read([...ids])).values()];
  };

  return {
    searchesLeft: usage.searchesLeft,

    /** Other uploads of a video (F10). Searches YouTube only when told to. */
    async versions(roomId: string, id: string, maySearch: boolean): Promise<VersionsFound> {
      const video = (await videos.read([id])).get(id);
      if (!video?.title) throw notFound("YouTube no longer has this video.");
      const words = versionWords(video);
      if (maySearch) await this.search(roomId, words, 1);
      const [candidates, hit, searchesLeft] = await Promise.all([
        nearby(roomId, video),
        cached(`1 ${normalize(words)}`),
        usage.searchesLeft(roomId),
      ]);
      return { videos: pickVersions(video, candidates), searched: hit !== null, searchesLeft };
    },

    async search(roomId: string, q: string, page: number): Promise<SearchPage> {
      const words = normalize(q);
      const key = (n: number) => `${n} ${words}`;
      // In turn, so the same search made twice at once is made once.
      const { found, next } = await inTurn(key(page), async () => {
        const hit = await cached(key(page));
        if (hit) return { found: await videos.load(hit.videoIds), next: hit.next };
        let token: string | undefined;
        if (page > 1) {
          token = (await cached(key(page - 1)))?.next ?? undefined;
          if (!token)
            throw new AppError(400, "INVALID", "These results are too old. Search again.");
        }
        if (!(await usage.takeSearch(roomId))) throw outOfSearches();
        const { ids: videoIds, next } = await youtube.search(words, token);
        const expiresAt = new Date(Date.now() + CACHE_MS);
        await db.searches.replaceOne(
          { _id: key(page) },
          { videoIds, next, expiresAt },
          { upsert: true },
        );
        return { found: await videos.load(videoIds), next };
      });
      return {
        videos: found.filter((video) => video.playable),
        hasMore: next !== null,
        searchesLeft: await usage.searchesLeft(roomId),
      };
    },

    async link(text: string): Promise<FoundLink> {
      const link = parseLink(text);
      if (!link) throw new AppError(400, "INVALID", "This is not a YouTube link.");
      switch (link.kind) {
        case "unsupported":
          throw new AppError(400, "INVALID", link.reason);
        case "video": {
          const [video] = await videos.load([link.videoId]);
          if (!video?.title) throw notFound("This video is private or does not exist.");
          return { kind: "video", video, playlistId: link.playlistId };
        }
        case "playlist": {
          const title = await youtube.playlistTitle(link.playlistId);
          if (title === null) throw notFound("This playlist is private or does not exist.");
          return { kind: "playlist", title, listId: link.playlistId, withShortsId: null };
        }
        case "channel": {
          const channel = await youtube.channel(link.by, link.name);
          if (!channel) throw notFound("YouTube does not have this channel.");
          // YouTube keeps these lists for every channel: UU has all uploads, UULF
          // only the full-length ones. The second is not documented.
          const rest = channel.id.slice(2);
          return {
            kind: "channel",
            title: channel.title,
            listId: `UULF${rest}`,
            withShortsId: `UU${rest}`,
          };
        }
      }
    },

    /** One page of a playlist, or of a channel's uploads. */
    async list(id: string, page: string | undefined): Promise<ListPage> {
      const { ids, total, next } = await youtube.playlistPage(id, page).catch((error: unknown) => {
        if (!(error instanceof AppError) || error.status !== 404) throw error;
        // A channel without such videos has no such list.
        if (id.startsWith("UU")) return { ids: [], total: 0, next: null };
        throw notFound("This playlist is private or does not exist.");
      });
      const found = (await videos.load(ids)).filter((video) => video.playable);
      return { videos: found, total, skipped: ids.length - found.length, next };
    },
  };
}
