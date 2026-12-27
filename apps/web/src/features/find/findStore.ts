import type { LibraryFilter } from "@pqu/shared";
import { create } from "zustand";

type FindState = {
  text: string;
  /** What YouTube is searched for. Null: the library is shown. */
  search: string | null;
} & Pick<LibraryFilter, "view" | "sort">;

/** What the Find page shows. Kept while other pages are open. */
export const useFind = create<FindState>(() => ({
  text: "",
  search: null,
  view: "all",
  sort: "added",
}));
export const setFind = (changes: Partial<FindState>) => useFind.setState(changes);
