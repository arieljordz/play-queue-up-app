import { describe, expect, it } from "vitest";
import { parseLink } from "@pqu/shared";

const ID = "jNQXAC9IVRw";
const PL = "PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf";
const video = (playlistId: string | null = null) => ({ kind: "video", videoId: ID, playlistId });

describe("links (F3, F4)", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc&t=10`,
    `youtube.com/watch?v=${ID}`,
    `http://m.youtube.com/watch?app=desktop&v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/shorts/${ID}?feature=share`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `Look at this!\nhttps://youtu.be/${ID}`,
    `  https://youtu.be/${ID}  `,
    // Opened from an automatic mix: only the video can be read.
    `https://www.youtube.com/watch?v=${ID}&list=RD${ID}&start_radio=1`,
    `https://www.youtube.com/watch?v=${ID}&list=WL&index=2`,
  ])("finds the video in %s", (text) => expect(parseLink(text)).toEqual(video()));

  it("remembers the playlist a video was opened in", () => {
    expect(parseLink(`https://www.youtube.com/watch?v=${ID}&list=${PL}&index=3`)).toEqual(
      video(PL),
    );
  });
  it("finds playlists", () => {
    const playlist = { kind: "playlist", playlistId: PL };
    expect(parseLink(`https://www.youtube.com/playlist?list=${PL}`)).toEqual(playlist);
    expect(parseLink(`https://music.youtube.com/playlist?list=${PL}&si=x`)).toEqual(playlist);
    expect(parseLink(`https://www.youtube.com/embed/videoseries?list=${PL}`)).toEqual(playlist);
  });
  it("finds channels", () => {
    const channel = (by: string, name: string) => ({ kind: "channel", by, name });
    expect(parseLink("https://www.youtube.com/@Blender/videos")).toEqual(
      channel("forHandle", "@Blender"),
    );
    expect(parseLink("youtube.com/@%E3%83%86%E3%82%B9%E3%83%88")).toEqual(
      channel("forHandle", "@テスト"),
    );
    expect(parseLink("https://www.youtube.com/channel/UC4QobU6STFB0P71PMvOGN5A")).toEqual(
      channel("id", "UC4QobU6STFB0P71PMvOGN5A"),
    );
    expect(parseLink("https://www.youtube.com/user/jawed")).toEqual(
      channel("forUsername", "jawed"),
    );
    expect(parseLink("https://www.youtube.com/c/Blender")).toEqual(
      channel("forHandle", "@Blender"),
    );
  });
  it.each([
    "https://www.youtube.com/playlist?list=WL",
    "https://www.youtube.com/playlist?list=RDjNQXAC9IVRw",
    "https://www.youtube.com/feed/subscriptions",
    "https://www.youtube.com/",
    "https://youtu.be/short",
  ])("says that %s cannot be read", (text) => {
    expect(parseLink(text)?.kind).toBe("unsupported");
  });
  it.each(["bohemian rhapsody", "youtube", "notyoutube.com/watch?v=x", "https://vimeo.com/1", ""])(
    "is not confused by: %s",
    (text) => expect(parseLink(text)).toBeNull(),
  );
});
