import type { Room } from "./rooms.js";

/** From this many searches left in a day, the app warns (F8, A7). */
export const FEW_SEARCHES = 10;
/** What YouTube allows a day for everything but searches. */
export const UNITS_PER_DAY = 10_000;

/** What the app used of YouTube's daily allowance (A7). Days are those of California. */
export type UsageReport = {
  /** Made today, as counted by the app. */
  searches: number;
  perDay: number;
  perRoom: number;
  /** YouTube said its limit is reached, although the app counted fewer. */
  refused: boolean;
  /** When YouTube starts counting again, in milliseconds. */
  resetsAt: number;
  /** Other calls today. */
  units: number;
  /** Every room, the most searches first. */
  rooms: (Room & { searches: number })[];
  /** Searches made today in rooms that were deleted since. */
  deletedRooms: number;
  /** The last days, such as "2026-12-27", oldest first. The last one is today. */
  days: { day: string; searches: number }[];
};
