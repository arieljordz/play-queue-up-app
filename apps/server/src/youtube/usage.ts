import { MongoServerError } from "mongodb";
import type { Db } from "../db/db.js";

export type Usage = ReturnType<typeof createUsage>;

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = 14;

/** YouTube counts per day in California. */
const california = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });
const dayOf = (time: number) => california.format(time);
const today = () => dayOf(Date.now());

/** A day such as "2026-12-27", some days later or earlier. */
const shift = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

/** The next midnight in California: 7:00 UTC in summer, and 8:00 in winter. */
export function nextReset(now: number) {
  const tomorrow = shift(dayOf(now), 1);
  const summer = Date.parse(`${tomorrow}T07:00:00Z`);
  return dayOf(summer) === tomorrow ? summer : Date.parse(`${tomorrow}T08:00:00Z`);
}

const total = (byRoom: Record<string, number> = {}) =>
  Object.values(byRoom).reduce((sum, count) => sum + count, 0);

/** Counts what is used of YouTube's daily allowance, so it is never overrun. */
export function createUsage(db: Db, limits: { perDay: number; perRoom: number }) {
  return {
    /** Today and the days before it (A7). */
    async report() {
      const now = Date.now();
      const last = dayOf(now);
      const days = Array.from({ length: DAYS }, (_, i) => shift(last, i + 1 - DAYS));
      const docs = await db.usage.find({ _id: { $in: days } }).toArray();
      const byDay = new Map(docs.map((doc) => [doc._id, doc]));
      const doc = byDay.get(last);
      // The rooms' counts are what was really made: when YouTube refuses, the
      // day's own number is raised to the limit.
      const searches = total(doc?.searchesByRoom);
      return {
        searches,
        perDay: limits.perDay,
        perRoom: limits.perRoom,
        refused: (doc?.searches ?? 0) > searches,
        resetsAt: nextReset(now),
        units: doc?.units ?? 0,
        searchesByRoom: doc?.searchesByRoom ?? {},
        days: days.map((day) => ({ day, searches: total(byDay.get(day)?.searchesByRoom) })),
      };
    },

    async searchesLeft(roomId: string) {
      const doc = await db.usage.findOne({ _id: today() });
      const ofRoom = doc?.searchesByRoom?.[roomId] ?? 0;
      return Math.max(0, Math.min(limits.perDay - (doc?.searches ?? 0), limits.perRoom - ofRoom));
    },

    /** Counts one search in a single database step. False when none is left. */
    async takeSearch(roomId: string) {
      const ofRoom = `searchesByRoom.${roomId}`;
      try {
        await db.usage.updateOne(
          {
            _id: today(),
            searches: { $not: { $gte: limits.perDay } },
            [ofRoom]: { $not: { $gte: limits.perRoom } },
          },
          { $inc: { searches: 1, [ofRoom]: 1 } },
          { upsert: true },
        );
        return true;
      } catch (error) {
        // The day exists, but did not match: a limit is reached.
        if (error instanceof MongoServerError && error.code === 11000) return false;
        throw error;
      }
    },

    /** YouTube says there are none left, whatever was counted here. */
    noMoreSearches: () =>
      db.usage.updateOne({ _id: today() }, { $max: { searches: limits.perDay } }, { upsert: true }),

    addUnits: (units: number) =>
      db.usage.updateOne({ _id: today() }, { $inc: { units } }, { upsert: true }),
  };
}
