import { normalize, type Video } from "@pqu/shared";

/** How many versions are offered. */
const MAX_VERSIONS = 5;
/** How much of the title another upload must share. */
const ENOUGH = 0.6;

/** Say how a video was uploaded, not which song it is. */
const NOISE = new Set(
  "official officiel oficial music video videoclip clip audio lyric lyrics letra mv hd hq uhd 4k 1080p 720p 60fps remaster remastered visualizer visualiser feat ft featuring".split(
    " ",
  ),
);
/** Make it another version of the same song. */
const KINDS = new Set(
  "karaoke instrumental live cover remix acoustic piano reaction tutorial slowed nightcore".split(
    " ",
  ),
);

const wordsOf = (text: string) =>
  normalize(text)
    .replace(/['’`]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** "AdeleVEVO" and "Adele - Topic" are Adele. */
const artistOf = ({ channelTitle }: Video) =>
  wordsOf(channelTitle.replace(/\s*-\s*topic$/i, "").replace(/vevo$/i, ""));

function titleOf(video: Video) {
  const all = wordsOf(video.title);
  const kinds = new Set(all.filter((word) => KINDS.has(word)));
  const song = all.filter((word) => !NOISE.has(word) && !KINDS.has(word));
  // A title of nothing else, such as "Karaoke".
  return { kinds, song: [...new Set(song.length > 0 ? song : all)] };
}

/** What to search for, to find other uploads of a video. */
export function versionWords(video: Video) {
  const { song, kinds } = titleOf(video);
  // "Artist - Song" names the artist already.
  const artist = /\s[-–—|]\s/.test(video.title) ? [] : artistOf(video);
  return [...new Set([...song, ...artist, ...kinds])].join(" ").slice(0, 200);
}

/** Judges text that was stored for searching, before its video is read. */
export function couldBeVersion(video: Video) {
  const { song } = titleOf(video);
  return (searchText: string) => {
    const text = searchText.replace(/['’`]/g, "");
    return song.filter((word) => text.includes(word)).length >= song.length * ENOUGH;
  };
}

/** The most likely other uploads of a video: by title first, then by length. */
export function pickVersions(video: Video, candidates: Video[]): Video[] {
  const wanted = titleOf(video);
  const artist = artistOf(video);
  const share = (words: string[], has: (word: string) => boolean) =>
    words.length === 0 ? 0 : words.filter(has).length / words.length;

  return [...new Map(candidates.map((candidate) => [candidate.id, candidate])).values()]
    .filter(({ id, playable, title }) => id !== video.id && playable && title !== "")
    .flatMap((candidate) => {
      const { kinds } = titleOf(candidate);
      const words = new Set(wordsOf(candidate.title));
      const channel = artistOf(candidate).join("");
      const has = (word: string) => words.has(word) || (word.length > 2 && channel.includes(word));
      const sameTitle = share(wanted.song, has);
      if (sameTitle < ENOUGH) return [];
      const otherKinds = [...wanted.kinds, ...kinds].filter(
        (kind) => wanted.kinds.has(kind) !== kinds.has(kind),
      ).length;
      const score = sameTitle + share(artist, has) * 0.1 - otherKinds * 0.25;
      const apart = Math.abs(candidate.durationSec - video.durationSec);
      return { candidate, score, apart };
    })
    .sort((a, b) => b.score - a.score || a.apart - b.apart)
    .slice(0, MAX_VERSIONS)
    .map(({ candidate }) => candidate);
}
