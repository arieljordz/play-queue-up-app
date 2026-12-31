// The only place that talks to YouTube's Data API.
import type { Video } from "@pqu/shared";
import type { Config } from "../config.js";
import { AppError } from "../services/errors.js";
import type { Usage } from "./usage.js";

export const PAGE = 50;
const TIMEOUT_MS = 10_000;

export type YouTube = ReturnType<typeof createYouTube>;

type Thumbnails = Record<string, { url: string } | undefined>;
type ApiVideo = {
  id: string;
  snippet: {
    title: string;
    channelId?: string;
    channelTitle: string;
    thumbnails?: Thumbnails;
    liveBroadcastContent?: string;
  };
  contentDetails?: { duration?: string; contentRating?: { ytRating?: string } };
  status?: { embeddable?: boolean; privacyStatus?: string; uploadStatus?: string };
};
/** A video, and whose it is. */
export type FoundVideo = { video: Video; channelId: string | undefined };
type List<T> = {
  items?: T[];
  nextPageToken?: string;
  pageInfo?: { totalResults?: number };
};

export function createYouTube({ key, url }: Config["youtube"], usage: Usage) {
  async function get<T>(resource: string, params: Record<string, string | undefined>) {
    if (!key) throw new AppError(503, "YOUTUBE", "YouTube is not set up on this server yet.");
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) if (value) query.set(name, value);
    let res: Response;
    try {
      res = await fetch(`${url}/${resource}?${query}`, {
        headers: { "x-goog-api-key": key },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new AppError(502, "YOUTUBE", "YouTube did not answer. Try again in a moment.");
    }
    // Searches are counted on their own, before they are made.
    if (resource !== "search") await usage.addUnits(1);
    const body = await res.json().catch(() => null);
    if (res.ok && body) return body as T;
    throw await toError(resource, res.status, body);
  }

  const toError = async (resource: string, status: number, body: unknown) => {
    type Problem = { error?: { message?: string; errors?: { reason?: string }[] } } | null;
    const error = (body as Problem)?.error;
    const reason = error?.errors?.[0]?.reason ?? "";
    if (/quota|dailyLimit|rateLimit/i.test(reason) || status === 429) {
      if (resource === "search") {
        await usage.noMoreSearches();
        return outOfSearches();
      }
      return new AppError(503, "YOUTUBE", "The app has used up YouTube's limit for today.");
    }
    if (status === 404 || reason === "playlistItemsNotAccessible")
      return new AppError(404, "NOT_FOUND", "YouTube does not have this.");
    console.error(`YouTube refused ${resource}: ${status} ${reason} ${error?.message ?? ""}`);
    return new AppError(502, "YOUTUBE", "YouTube refused this. Try again later.");
  };

  return {
    /** Details of up to 50 videos. Those YouTube does not have are missing. */
    async videos(ids: string[]): Promise<FoundVideo[]> {
      const { items = [] } = await get<List<ApiVideo>>("videos", {
        part: "snippet,contentDetails,status",
        id: ids.join(","),
        maxResults: String(PAGE),
      });
      return items.map((item) => ({ video: toVideo(item), channelId: item.snippet.channelId }));
    },

    /** Uses one of the day's searches. */
    async search(q: string, pageToken: string | undefined) {
      type Found = { id: { videoId?: string } };
      const { items = [], nextPageToken } = await get<List<Found>>("search", {
        part: "id",
        type: "video",
        videoEmbeddable: "true",
        videoSyndicated: "true",
        // The price is the same for any number.
        maxResults: String(PAGE),
        q,
        pageToken,
      });
      return { ids: items.flatMap((i) => i.id.videoId ?? []), next: nextPageToken ?? null };
    },

    async playlistTitle(id: string) {
      type Playlist = { snippet: { title: string } };
      const { items } = await get<List<Playlist>>("playlists", { part: "snippet", id });
      return items?.[0]?.snippet.title ?? null;
    },

    async playlistPage(playlistId: string, pageToken: string | undefined) {
      type Item = { contentDetails: { videoId: string } };
      const { items, nextPageToken, pageInfo } = await get<List<Item>>("playlistItems", {
        part: "contentDetails",
        maxResults: String(PAGE),
        playlistId,
        pageToken,
      });
      return {
        ids: (items ?? []).map((item) => item.contentDetails.videoId),
        total: pageInfo?.totalResults ?? 0,
        next: nextPageToken ?? null,
      };
    },

    /** The profile pictures of up to 50 channels, by channel. */
    async channelPictures(ids: string[]): Promise<Map<string, string>> {
      type Channel = { id: string; snippet: { thumbnails?: Thumbnails } };
      const { items = [] } = await get<List<Channel>>("channels", {
        part: "snippet",
        id: ids.join(","),
        maxResults: String(PAGE),
      });
      return new Map(
        items.map(({ id, snippet: { thumbnails } }) => [
          id,
          thumbnails?.medium?.url ?? thumbnails?.default?.url ?? "",
        ]),
      );
    },

    async channel(by: "id" | "forHandle" | "forUsername", name: string) {
      type Channel = { id: string; snippet: { title: string } };
      const { items } = await get<List<Channel>>("channels", { part: "snippet", [by]: name });
      const found = items?.[0];
      return found ? { id: found.id, title: found.snippet.title } : null;
    },
  };
}

export const outOfSearches = () =>
  new AppError(
    429,
    "SEARCH_LIMIT",
    "No YouTube searches are left for today. Pasting a YouTube link still works.",
  );

function toVideo({ id, snippet, contentDetails, status }: ApiVideo): Video {
  const durationSec = parseDuration(contentDetails?.duration ?? "");
  return {
    id,
    title: snippet.title,
    channelTitle: snippet.channelTitle,
    thumbnailUrl: snippet.thumbnails?.medium?.url ?? `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    durationSec,
    playable:
      status?.embeddable === true &&
      status.privacyStatus !== "private" &&
      status.uploadStatus === "processed" &&
      // Neither live nor announced, which have no length.
      (snippet.liveBroadcastContent ?? "none") === "none" &&
      durationSec > 0 &&
      // Those play only on YouTube itself, signed in.
      contentDetails?.contentRating?.ytRating !== "ytAgeRestricted",
  };
}

/** "PT1H2M3S" in seconds. */
export function parseDuration(text: string) {
  const [, d = 0, h = 0, m = 0, s = 0] =
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text) ?? [];
  return Number(d) * 86_400 + Number(h) * 3600 + Number(m) * 60 + Number(s);
}
