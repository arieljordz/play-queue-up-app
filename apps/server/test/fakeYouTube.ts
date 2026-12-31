import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

type FakeVideo = {
  title?: string;
  channel?: string;
  channelId?: string;
  duration?: string;
  broken?: object;
};

/** Answers like YouTube's Data API, from the lists a test fills. */
export async function startFakeYouTube() {
  const videos = new Map<string, FakeVideo>();
  const playlists = new Map<string, { title: string; ids: string[] }>();
  const channels = new Map<string, { id: string; title: string; picture?: string }>();
  const searches = new Map<string, string[]>();
  const calls: string[] = [];
  let problem: { status: number; reason: string } | null = null;
  let problemWith: string | undefined;

  const page = (all: string[], token: string | null) => {
    const from = Number(token ?? 0);
    const more = from + 50 < all.length;
    return { ids: all.slice(from, from + 50), next: more ? { nextPageToken: `${from + 50}` } : {} };
  };
  const fail = (status: number, reason: string) => ({
    status,
    body: { error: { code: status, message: reason, errors: [{ reason }] } },
  });

  const answer = (resource: string, q: URLSearchParams): { status?: number; body: unknown } => {
    if (problem && (!problemWith || problemWith === resource))
      return fail(problem.status, problem.reason);
    switch (resource) {
      case "videos": {
        const items = q
          .get("id")!
          .split(",")
          .filter((id) => videos.has(id))
          .map((id) => {
            const {
              title = `Title ${id}`,
              channel = "Channel",
              channelId,
              duration,
              broken,
            } = videos.get(id)!;
            return {
              id,
              snippet: { title, channelId, channelTitle: channel, liveBroadcastContent: "none" },
              contentDetails: { duration: duration ?? "PT3M5S" },
              status: { embeddable: true, privacyStatus: "public", uploadStatus: "processed" },
              ...broken,
            };
          });
        return { body: { items } };
      }
      case "search": {
        const { ids, next } = page(searches.get(q.get("q")!) ?? [], q.get("pageToken"));
        return { body: { items: ids.map((videoId) => ({ id: { videoId } })), ...next } };
      }
      case "playlists": {
        const found = playlists.get(q.get("id")!);
        return { body: { items: found ? [{ snippet: { title: found.title } }] : [] } };
      }
      case "playlistItems": {
        const found = playlists.get(q.get("playlistId")!);
        if (!found) return fail(404, "playlistNotFound");
        const { ids, next } = page(found.ids, q.get("pageToken"));
        const items = ids.map((videoId) => ({ contentDetails: { videoId } }));
        return { body: { items, ...next, pageInfo: { totalResults: found.ids.length } } };
      }
      case "channels": {
        const names = q.get("id")?.split(",") ?? [q.get("forHandle") ?? q.get("forUsername")!];
        const items = names
          .flatMap((name) => channels.get(name) ?? [])
          .map(({ id, title, picture }) => ({
            id,
            snippet: { title, thumbnails: picture ? { medium: { url: picture } } : {} },
          }));
        return { body: items.length > 0 ? { items } : {} };
      }
    }
    return fail(404, "notFound");
  };

  const http = createServer((req, res) => {
    const url = new URL(req.url!, "http://fake");
    const resource = url.pathname.slice(1);
    calls.push(resource);
    const { status = 200, body } =
      req.headers["x-goog-api-key"] === "fake-key"
        ? answer(resource, url.searchParams)
        : fail(403, "forbidden");
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => http.listen(0, resolve));

  return {
    url: `http://localhost:${(http.address() as AddressInfo).port}`,
    videos,
    playlists,
    channels,
    searches,
    /** What was asked, in order. */
    calls,
    count: (resource: string) => calls.filter((call) => call === resource).length,
    /** Refuses everything, or one kind of question. */
    failWith(next: typeof problem, resource?: string) {
      problem = next;
      problemWith = resource;
    },
    /** Adds ordinary videos: "aa000000001" and so on. */
    addVideos(count: number, prefix = "aa") {
      const ids = Array.from({ length: count }, (_, i) => prefix + String(i + 1).padStart(9, "0"));
      ids.forEach((id) => videos.set(id, {}));
      return ids;
    },
    stop: () => {
      http.closeAllConnections();
      return new Promise((resolve) => http.close(resolve));
    },
  };
}
