import type { AdminStatus, Room, RoomWithDevices } from "@pqu/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "./api";

export const roomsQuery = queryOptions({
  queryKey: ["rooms"],
  queryFn: () => api<{ rooms: RoomWithDevices[] }>("GET", "/rooms").then((data) => data.rooms),
  refetchInterval: 15_000,
});

/** The room this browser is signed in to, or null. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () => api<{ room: Room | null }>("GET", "/session").then((data) => data.room),
});

export const adminQuery = queryOptions({
  queryKey: ["admin"],
  queryFn: () => api<AdminStatus>("GET", "/admin/session"),
  // Notices when the hour is over.
  refetchInterval: 60_000,
});
