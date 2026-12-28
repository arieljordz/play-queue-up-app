import type { LibraryFilter } from "@pqu/shared";
import { create } from "zustand";
import { newId } from "../../live/ids";

/** Coming back to the library after this shows newly made recommendations. */
const ORDER_MS = 10 * 60 * 1000;

type FindState = {
  text: string;
  /** What YouTube is searched for. Null: the library is shown. */
  search: string | null;
  /** Keeps the recommended videos in their places, until there is a new one. */
  order: string;
} & Pick<LibraryFilter, "view" | "sort">;

/** What the Find page shows. Kept while other pages are open. */
export const useFind = create<FindState>(() => ({
  text: "",
  search: null,
  view: "all",
  sort: "recommended",
  order: newId(),
}));
export const setFind = (changes: Partial<FindState>) => useFind.setState(changes);

let orderedAt = Date.now();
export function newOrder() {
  orderedAt = Date.now();
  setFind({ order: newId() });
}
/** Someone opened the library, or came back to it. */
export function renewOldOrder() {
  if (!document.hidden && Date.now() - orderedAt > ORDER_MS) newOrder();
}
