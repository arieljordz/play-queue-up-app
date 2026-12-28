import { closePatterns, searchList, searchText } from "@pqu/shared";
import { describe, expect, it } from "vitest";

const find = (typed: string, ...titles: string[]) => searchList(titles, (title) => title, typed);
const exact = (typed: string, title: string) => {
  const { found, isClose } = find(typed, title);
  return found.length === 1 && !isClose;
};

describe("searching without punctuation (L10)", () => {
  it.each([
    ["That's What I Like", ["That's", "thats", "That’s", "THAT`S", "that´s", "like that's"]],
    ["That’s What I Like", ["That's", "thats", "That’s"]],
    ["Don´t Stop", ["don't", "dont"]],
    ["Hip-Hop Mix", ["hiphop", "hip-hop", "hip hop", "hip-ho", "hop"]],
    ["Hip Hop Mix", ["hiphop", "hip-hop", "hip hop"]],
    ["HipHop Mix", ["hiphop", "hip-hop", "hip hop"]],
    ["Hip-Hopper", ["hip-hop"]],
    ["AC/DC: Thunderstruck", ["acdc", "ac/dc", "AC DC", "thunder"]],
    ["Rock & Roll", ["rock and roll", "rock & roll", "rock&roll", "&"]],
    ["Rock and Roll", ["rock & roll", "rock&roll"]],
    ["R&B Hits", ["r&b", "r & b"]],
    ["S.O.S.", ["sos", "s.o.s", "S.O.S."]],
    ["10,000 Hours", ["10000", "10,000"]],
    ["Beyoncé - Déjà Vu", ["beyonce deja", "BEYONCÉ"]],
    ["残酷な天使", ["天使"]],
    ["I ❤️ U", ["❤️"]],
  ])("finds “%s”", (title, typed) => {
    expect(typed.filter((words) => !exact(words, title))).toEqual([]);
  });

  it.each([
    ["love", "Hello Vera"], // Across two words.
    ["thats", "Black Hat Song"],
    [".*", "Anything"],
    ["([\\", "Anything"],
    ["love live", "Love Song"],
  ])("does not find “%s” in “%s”", (typed, title) => {
    expect(find(typed, title).found).toEqual([]);
  });

  it("changes nothing the second time", () => {
    for (const text of ["That’s R&B – 50% (Live) ❤️", "Don´t İstanbul ŉ ½ ＇", ""]) {
      expect(searchText(searchText(text))).toBe(searchText(text));
    }
  });
});

describe("typing mistakes (L10)", () => {
  it.each([
    ["beyonse", "Beyoncé - Halo"], // Wrong.
    ["beyone", "Beyoncé - Halo"], // Missing.
    ["beyoncce", "Beyoncé - Halo"], // Too many.
    ["beyocne halo", "Beyoncé - Halo"], // Swapped.
    ["thundrestrick", "AC/DC - Thunderstruck"], // Two in a long word.
  ])("“%s” finds “%s”", (typed, title) => {
    expect(find(typed, title, "Something else")).toEqual({ found: [title], isClose: true });
  });

  it.each([
    ["love", "Live"], // Short.
    ["bayonse", "Beyoncé"], // Two in a word of 7.
    ["track3", "Track2"],
    ["part 3", "Part 2"],
    ["beyonse hello", "Beyoncé - Halo"], // Every word counts.
  ])("“%s” does not find “%s”", (typed, title) => {
    expect(find(typed, title)).toEqual({ found: [], isClose: false });
  });

  it("are forgiven only when nothing has the typed words", () => {
    expect(find("house", "House Party", "Mouse Party")).toEqual({
      found: ["House Party"],
      isClose: false,
    });
    expect(closePatterns("zzzzzzz", ["house party"])).toBeNull();
  });
});
