import { normalize, searchText } from "@pqu/shared";

/** What a library entry keeps of its video, for searching and sorting. */
export function libraryText({ title, channelTitle }: { title: string; channelTitle: string }) {
  return {
    searchText: searchText(`${title} ${channelTitle}`),
    // Numbers in order: "Part 2" comes before "Part 10". Removed videos come last.
    sortTitle: normalize(title).replace(/\d+/g, (n) => n.padStart(10, "0")) || "\uffff",
  };
}
