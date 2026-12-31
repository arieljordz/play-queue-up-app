import {
  MAX_LIST,
  type AdminStatus,
  type DataChanged,
  type FoundLink,
  type LibraryFilter,
  type LibraryPage,
  type ListPage,
  type Playlist,
  type PlaylistSummary,
  type Room,
  type RoomWithDevices,
  type SearchPage,
  type UsageReport,
  type VersionsFound,
} from "@pqu/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { ApiError, api, queryClient } from "./api";
import { isUnreachable, UNTIL_AWAKE, watchServer } from "./serverState";

export const roomsQuery = queryOptions({
  queryKey: ["rooms"],
  queryFn: () =>
    watchServer(api<{ rooms: RoomWithDevices[] }>("GET", "/rooms")).then((data) => data.rooms),
  ...UNTIL_AWAKE,
  // After the last try, someone presses "Try again".
  refetchInterval: ({ state }) => (isUnreachable(state.error) ? false : 15_000),
});

/** The room this browser is signed in to, or null. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () =>
    watchServer(api<{ room: Room | null }>("GET", "/session")).then((data) => data.room),
  ...UNTIL_AWAKE,
});

export const adminQuery = queryOptions({
  queryKey: ["admin"],
  queryFn: ({ signal }) => api<AdminStatus>("GET", "/admin/session", undefined, signal),
  // Notices when the hour is over.
  refetchInterval: 60_000,
});

export const query = (values: Record<string, string | number | undefined>) =>
  new URLSearchParams(
    Object.entries(values).flatMap(([name, value]) =>
      value === undefined || value === "" ? [] : [[name, String(value)]],
    ),
  ).toString();

export const libraryQuery = (filter: LibraryFilter) =>
  infiniteQueryOptions({
    queryKey: ["library", filter],
    queryFn: ({ pageParam, signal }) =>
      api<LibraryPage>(
        "GET",
        `/library?${query({ ...filter, cursor: pageParam })}`,
        undefined,
        signal,
      ),
    initialPageParam: "",
    getNextPageParam: (page) => page.next,
    // Keeps the old list on the screen while typing.
    placeholderData: (previous) => previous,
  });

/** What was used of YouTube's daily allowance (A7). */
export const usageQuery = queryOptions({
  queryKey: ["admin-usage"],
  queryFn: () => api<UsageReport>("GET", "/admin/usage"),
  refetchInterval: 60_000,
});

/** Any room's library, for the admin (A5). */
export const adminLibraryPath = (roomId: string) => `/admin/rooms/${roomId}/library`;
export const adminLibraryQuery = (roomId: string, filter: LibraryFilter) =>
  infiniteQueryOptions({
    queryKey: ["admin-library", roomId, filter],
    queryFn: ({ pageParam, signal }) =>
      api<LibraryPage>(
        "GET",
        `${adminLibraryPath(roomId)}?${query({ ...filter, cursor: pageParam })}`,
        undefined,
        signal,
      ),
    initialPageParam: "",
    getNextPageParam: (page) => page.next,
    placeholderData: (previous) => previous,
  });

/** Ids of the room's favorites. Its key starts with "library", so it is renewed with it. */
export const favoritesQuery = queryOptions({
  queryKey: ["library", "favorites"],
  queryFn: () =>
    api<{ videoIds: string[] }>("GET", "/library/ids?view=favorites").then(
      (data): ReadonlySet<string> => new Set(data.videoIds),
    ),
});

export const playlistsQuery = queryOptions({
  queryKey: ["playlists"],
  queryFn: () =>
    api<{ playlists: PlaylistSummary[] }>("GET", "/playlists").then((data) => data.playlists),
});
export const playlistQuery = (id: string) =>
  queryOptions({
    queryKey: ["playlists", id],
    queryFn: () =>
      api<{ playlist: Playlist }>("GET", `/playlists/${id}`).then((data) => data.playlist),
    retry: (count, error) =>
      count < 3 && !(error instanceof ApiError && error.code === "NOT_FOUND"),
  });

let lastRoom: string | null = null;
/** Forgets what was loaded in another room. */
export function enterRoom(roomId: string) {
  if (lastRoom !== null && lastRoom !== roomId) {
    for (const key of ["library", "playlists", "searches-left", "versions"]) {
      queryClient.removeQueries({ queryKey: [key] });
    }
  }
  lastRoom = roomId;
}

/** Another device changed something: loads it again where it is on the screen. */
export function dataChanged(what: DataChanged) {
  if (what === "playlists") {
    void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    return;
  }
  void queryClient.invalidateQueries({
    queryKey: ["library"],
    predicate: ({ queryKey }) =>
      what === "library" || (queryKey[1] as LibraryFilter | undefined)?.view === "recent",
  });
}

/** What was found on YouTube does not change while someone looks at it. */
const FROM_YOUTUBE = {
  staleTime: Infinity,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const searchesLeftQuery = queryOptions({
  queryKey: ["searches-left"],
  queryFn: () =>
    api<{ searchesLeft: number }>("GET", "/find/left").then((data) => data.searchesLeft),
  retry: false,
});

/** Every page uses one of the day's searches, unless someone made the same one today. */
export const searchQuery = (q: string) =>
  infiniteQueryOptions({
    ...FROM_YOUTUBE,
    queryKey: ["search", q],
    queryFn: async ({ pageParam }) => {
      const page = await api<SearchPage>("GET", `/find/search?${query({ q, page: pageParam })}`);
      queryClient.setQueryData(searchesLeftQuery.queryKey, page.searchesLeft);
      return page;
    },
    initialPageParam: 1,
    getNextPageParam: (page, _pages, last) => (page.hasMore && last < 20 ? last + 1 : null),
  });

/** Other uploads of a video that cannot be played here. Only a search costs something. */
export async function findVersions(id: string, search: boolean) {
  const path = `/find/versions?${query({ id, search: search ? "yes" : undefined })}`;
  const found = await api<VersionsFound>("GET", path);
  queryClient.setQueryData(searchesLeftQuery.queryKey, found.searchesLeft);
  return found;
}
export const versionsQuery = (id: string) =>
  queryOptions({
    ...FROM_YOUTUBE,
    queryKey: ["versions", id],
    queryFn: () => findVersions(id, false),
    // Free, and the library may have changed since.
    staleTime: 0,
  });

export const linkQuery = (link: string) =>
  queryOptions({
    ...FROM_YOUTUBE,
    queryKey: ["link", link],
    queryFn: () => api<FoundLink>("POST", "/find/link", { link }),
  });

export const listQuery = (id: string) =>
  infiniteQueryOptions({
    ...FROM_YOUTUBE,
    queryKey: ["list", id],
    queryFn: ({ pageParam }) =>
      api<ListPage>("GET", `/find/list?${query({ id, page: pageParam })}`),
    initialPageParam: "",
    getNextPageParam: (page, pages) => (pages.length * 50 < MAX_LIST ? page.next : null),
  });
