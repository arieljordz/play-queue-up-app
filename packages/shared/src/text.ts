/** Without accents and capitals, so that "beyonce" finds "Beyoncé". */
export const normalize = (text: string) =>
  text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Adds a word to what to search for, unless it is already there. */
export const withWord = (text: string, word: string) =>
  normalize(text).split(" ").includes(word) ? text.trim() : `${text.trim()} ${word}`;
