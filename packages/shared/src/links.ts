/** What a pasted YouTube link points to. */
export type YouTubeLink =
  | { kind: "video"; videoId: string; playlistId: string | null }
  | { kind: "playlist"; playlistId: string }
  | { kind: "channel"; by: "id" | "forHandle" | "forUsername"; name: string }
  /** YouTube, but nothing the app can read. */
  | { kind: "unsupported"; reason: string };

const LINK =
  /(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)(?:[/?#][^\s<>"]*)?/i;
const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{12,100}$/;

const unsupported = (reason: string): YouTubeLink => ({ kind: "unsupported", reason });
const PRIVATE = unsupported("Watch Later and Liked videos are private. The app cannot read them.");
const MIX = unsupported("YouTube makes mixes for each person. The app cannot read them.");
const UNKNOWN = unsupported("This link does not lead to a video, playlist or channel.");

/** Finds a YouTube link in what was typed, pasted or shared. Null: there is none. */
export function parseLink(text: string): YouTubeLink | null {
  const found = LINK.exec(text)?.[0];
  // Part of another address, such as "notyoutube.com".
  if (!found || /[\w@.-]/.test(text[text.indexOf(found) - 1] ?? "")) return null;
  let url: URL;
  try {
    url = new URL(/^https?:/i.test(found) ? found : `https://${found}`);
  } catch {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean).map(decode);
  const [first = "", second = ""] = parts;
  const list = url.searchParams.get("list");

  let videoId: string | null = null;
  if (/(^|\.)youtu\.be$/i.test(url.hostname)) videoId = first;
  else if (["shorts", "live", "embed", "v"].includes(first)) videoId = second;
  else if (first === "watch") videoId = url.searchParams.get("v");

  if (videoId && VIDEO_ID.test(videoId) && videoId !== "videoseries") {
    return { kind: "video", videoId, playlistId: list && isReadable(list) ? list : null };
  }
  if (list) {
    if (/^(WL|LL|LM)$/.test(list)) return PRIVATE;
    if (/^RD(?!CLAK)/.test(list)) return MIX;
    return isReadable(list) ? { kind: "playlist", playlistId: list } : UNKNOWN;
  }
  if (/^@[^\s/]{1,100}$/.test(first)) return { kind: "channel", by: "forHandle", name: first };
  if (first === "channel" && /^UC[\w-]{22}$/.test(second)) {
    return { kind: "channel", by: "id", name: second };
  }
  if (first === "user" && second) return { kind: "channel", by: "forUsername", name: second };
  // Old custom addresses cannot be looked up, but usually became the handle.
  if (first === "c" && second) return { kind: "channel", by: "forHandle", name: `@${second}` };
  return UNKNOWN;
}

/** Automatic mixes and private lists cannot be read. */
const isReadable = (list: string) => LIST_ID.test(list) && !/^RD(?!CLAK)/.test(list);

function decode(part: string) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
