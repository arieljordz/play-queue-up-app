import { normalize } from "@pqu/shared";

/** What a library entry keeps of its video, for searching and sorting. */
export function libraryText({ title, channelTitle }: { title: string; channelTitle: string }) {
  return {
    searchText: normalize(`${title} ${channelTitle}`),
    // Numbers in order: "Part 2" comes before "Part 10". Removed videos come last.
    sortTitle: normalize(title).replace(/\d+/g, (n) => n.padStart(10, "0")) || "\uffff",
  };
}

/** Matches text that has every word, in any order. */
export const everyWord = (q: string) =>
  normalize(q)
    .split(" ")
    .filter(Boolean)
    .map((word) => ({ searchText: { $regex: word.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&") } }));
