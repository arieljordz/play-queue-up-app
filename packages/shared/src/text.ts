/** Without accents and capitals, so that "beyonce" finds "Beyoncé". */
export const normalize = (text: string) =>
  text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Whether the text has every word, in any order. */
export function hasEveryWord(text: string, words: string) {
  const plain = normalize(text);
  return normalize(words)
    .split(" ")
    .every((word) => plain.includes(word));
}
