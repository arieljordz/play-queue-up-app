import type { Video } from "@pqu/shared";
import { describe, expect, it } from "vitest";
import { couldBeVersion, pickVersions, versionWords } from "../src/services/versions.js";

let count = 0;
const video = (title: string, channelTitle = "Someone", durationSec = 200): Video => ({
  id: `v${(count += 1)}`,
  title,
  channelTitle,
  thumbnailUrl: "",
  durationSec,
  playable: true,
});
const titles = (blocked: Video, candidates: Video[]) =>
  pickVersions(blocked, candidates).map((found) => found.title);

describe("what to search for (F10)", () => {
  it.each([
    ["Adele - Hello (Official Music Video)", "AdeleVEVO", "adele hello"],
    ["Hello (Official Video) [4K]", "AdeleVEVO", "hello adele"],
    ["Hello", "Adele - Topic", "hello adele"],
    ["Beyoncé – Déjà Vu ft. JAY-Z", "Beyoncé", "beyonce deja vu jay z"],
    ["Don't Stop Me Now (Karaoke Version)", "Sing", "dont stop me now version sing karaoke"],
    ["Karaoke", "Sing", "karaoke sing"],
    ["残酷な天使のテーゼ", "高橋洋子", "残酷な天使のテーセ 高橋洋子"],
  ])("%s by %s", (title, channel, words) => {
    expect(versionWords(video(title, channel))).toBe(words);
  });
});

describe("picking versions (F10)", () => {
  const hello = video("Adele - Hello (Official Music Video)", "AdeleVEVO", 367);

  it("puts the best title first, then the closest length", () => {
    const found = titles(hello, [
      video("Hello", "Lionel Richie", 367),
      video("Adele Hello lyrics", "Lyrics", 300),
      video("Adele - Hello (Audio)", "Music", 366),
      video("Adele - Someone Like You", "AdeleVEVO", 367),
    ]);
    expect(found).toEqual(["Adele - Hello (Audio)", "Adele Hello lyrics"]);
  });

  it("puts the same kind first: karaoke for karaoke, and the song for the song", () => {
    const song = video("Adele - Hello", "Music", 300);
    const karaoke = video("Adele - Hello (Karaoke Version)", "Sing", 367);
    expect(titles(hello, [karaoke, song])).toEqual([song.title, karaoke.title]);
    const blocked = video("Adele - Hello - Karaoke", "Other", 367);
    expect(titles(blocked, [song, karaoke])).toEqual([karaoke.title, song.title]);
  });

  it("knows the artist by the channel", () => {
    const blocked = video("Hello", "AdeleVEVO", 367);
    const found = titles(blocked, [
      video("Hello", "Lionel Richie", 367),
      video("Hello (Live)", "Adele", 367),
      video("Adele: Hello", "Lyrics", 300),
    ]);
    expect(found[0]).toBe("Adele: Hello");
  });

  it("offers up to five, each once, that can be played and are not the same video", () => {
    const many = Array.from({ length: 8 }, () => video("Adele - Hello", "Music", 300));
    const bad = { ...video("Adele - Hello"), playable: false };
    const found = pickVersions(hello, [bad, { ...hello, playable: true }, ...many, ...many]);
    expect(found).toEqual(many.slice(0, 5));
  });

  it("never throws away in the library what it would have picked", () => {
    const isClose = couldBeVersion(video("Don't Stop Me Now", "Queen"));
    expect(isClose("queen - don't stop me now queen official")).toBe(true);
    expect(isClose("queen - bohemian rhapsody queen official")).toBe(false);
  });
});
