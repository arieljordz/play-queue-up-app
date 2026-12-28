import { normalize } from "./text.js";

const APOSTROPHES = /['`‘’‛ʹʻʼ′]/g;
/** Everything but letters, numbers and emoji. */
const BETWEEN_WORDS = /[^\p{L}\p{N}\p{Extended_Pictographic}]+/u;

/** "That’s" is "thats", and "Rock&Roll" is "rock", "and", "roll". */
const piecesOf = (text: string) =>
  text.replace(APOSTROPHES, "").replace(/&/g, " and ").split(BETWEEN_WORDS).filter(Boolean);
// Taken apart, the accent ´ would leave a space behind.
const plain = (text: string) => normalize(text.replace(/´/g, "'"));

/** What a text is searched by: its words, without punctuation (L10). Doing it twice changes nothing. */
export const searchText = (text: string) => piecesOf(plain(text)).join(" ");

/** The typed words. One with punctuation inside, such as "hip-hop", has several pieces. */
const typedWords = (typed: string) =>
  plain(typed)
    .split(" ")
    .map(piecesOf)
    .filter((pieces) => pieces.length > 0);

/** Finds the word inside others, and "hiphop" where the text has "hip hop". */
function patternOf(pieces: string[]) {
  const [first = "", ...others] = pieces.join("");
  // Of whole words. Starting with a letter, instead of what is before it, is far faster.
  const start = `(?<![^ ]${first})`;
  const patterns = [others.join(""), `${start} ?${others.join(" ?")}(?![^ ])`];
  // Also while "hip-hopper" is still being typed.
  if (pieces.length > 1) patterns.push(start + pieces.join(" ?").slice(first.length));
  return others.length > 0 ? `${first}(?:${patterns.join("|")})` : first;
}

/**
 * Patterns that a searchText must all match, whatever their order. They hold only
 * letters, numbers and emoji, so nothing typed can break them. None: no word was typed.
 */
export const wordPatterns = (typed: string) => typedWords(typed).map(patternOf);

/** How many mistakes are forgiven. "Love" must not find "live", nor 1999 find 1998. */
function mistakesIn(word: string) {
  if (/\p{N}/u.test(word)) return 0;
  const { length } = [...word];
  return length >= 8 ? 2 : length >= 5 ? 1 : 0;
}

/**
 * The same patterns, but forgiving typing mistakes, for when those above find nothing.
 * Null if no other word of the texts is close to what was typed.
 */
export function closePatterns(typed: string, searchTexts: Iterable<string>): string[] | null {
  const known = new Set<string>();
  for (const text of searchTexts) for (const word of text.split(" ")) known.add(word);
  let isAnyClose = false;
  const patterns = typedWords(typed).map((pieces) => {
    const word = pieces.join("");
    const most = mistakesIn(word);
    const close = most > 0 ? [...known].filter((other) => isWithin(word, other, most)) : [];
    if (close.length === 0) return patternOf(pieces);
    isAnyClose = true;
    return `${patternOf(pieces)}|(?:^| )(?:${close.join("|")})(?: |$)`;
  });
  return isAnyClose ? patterns : null;
}

/** Searches a list that is already here, as the server searches the library. */
export function searchList<T>(items: T[], textOf: (item: T) => string, typed: string) {
  const texts = items.map((item) => searchText(textOf(item)));
  const having = (patterns: string[]) => {
    const all = patterns.map((pattern) => new RegExp(pattern, "u"));
    return items.filter((_, index) => all.every((pattern) => pattern.test(texts[index]!)));
  };
  const patterns = wordPatterns(typed);
  // Only punctuation.
  if (patterns.length === 0) return { found: [], isClose: false };
  const exact = having(patterns);
  if (exact.length > 0) return { found: exact, isClose: false };
  const close = closePatterns(typed, texts);
  const found = close ? having(close) : [];
  return { found, isClose: found.length > 0 };
}

/** Whether so few letters are wrong, missing, too many, or swapped with the next one. */
function isWithin(typed: string, other: string, most: number) {
  if (Math.abs(typed.length - other.length) > most) return false;
  // Most words need no closer look: too many of their letters are not in the typed one.
  let strange = 0;
  for (const letter of other) if (!typed.includes(letter) && (strange += 1) > most) return false;

  let before: number[] = [];
  let last = Array.from({ length: other.length + 1 }, (_, j) => j);
  for (let i = 1; i <= typed.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= other.length; j += 1) {
      const isSame = typed[i - 1] === other[j - 1];
      let mistakes = Math.min(last[j - 1]! + (isSame ? 0 : 1), last[j]! + 1, row[j - 1]! + 1);
      if (i > 1 && j > 1 && typed[i - 1] === other[j - 2] && typed[i - 2] === other[j - 1]) {
        mistakes = Math.min(mistakes, before[j - 2]! + 1);
      }
      row.push(mistakes);
    }
    before = last;
    last = row;
  }
  return last[other.length]! <= most;
}
