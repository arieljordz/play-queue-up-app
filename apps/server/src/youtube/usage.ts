import { MongoServerError } from "mongodb";
import type { Db } from "../db/db.js";

export type Usage = ReturnType<typeof createUsage>;

/** YouTube counts per day in California. */
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());

/** Counts what is used of YouTube's daily allowance, so it is never overrun. */
export function createUsage(db: Db, limits: { perDay: number; perRoom: number }) {
  return {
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
