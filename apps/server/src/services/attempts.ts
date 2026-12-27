import type { ErrorCode } from "@pqu/shared";
import type { Db } from "../db/db.js";
import { AppError } from "./errors.js";
import { createTurns } from "./turns.js";

export const MAX_FAILS = 5;
export const MAX_ADDRESS_FAILS = 25;
export const LOCK_MS = 15 * 60 * 1000;

type Check = {
  /** What is being guessed: "room:<id>" or "admin". */
  key: string;
  address: string;
  matches: () => Promise<boolean>;
  wrong: { code: ErrorCode; message: string };
};

export type Attempts = ReturnType<typeof createAttempts>;

/**
 * Checks PINs and passwords, and locks after too many wrong ones: 5 for the
 * same room (or the admin), 25 from the same address. Wrong tries are forgotten
 * 15 minutes after the last one.
 *
 * Guesses at the same secret wait for each other. Otherwise many sent at once
 * would all be checked before the first wrong one was counted.
 */
export function createAttempts(db: Db) {
  const inTurn = createTurns();

  const refuseIfLocked = async (keys: string[]) => {
    const docs = await db.attempts.find({ _id: { $in: keys } }).toArray();
    const until = Math.max(0, ...docs.map((d) => d.lockedUntil?.getTime() ?? 0));
    if (until > Date.now()) throw locked(until - Date.now());
  };

  /** Counts one wrong try in a single database step. Returns the count. */
  const countFail = async (key: string, max: number) => {
    const now = new Date();
    const later = new Date(now.getTime() + LOCK_MS);
    const doc = await db.attempts.findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            fails: { $cond: [{ $gt: ["$expiresAt", now] }, { $add: ["$fails", 1] }, 1] },
            expiresAt: later,
          },
        },
        { $set: { lockedUntil: { $cond: [{ $gte: ["$fails", max] }, later, null] } } },
      ],
      { upsert: true, returnDocument: "after" },
    );
    return doc?.fails ?? 1;
  };

  return async function check({ key, address, matches, wrong }: Check) {
    const addressKey = `address:${address}`;
    // Always the address first, then the key, so two checks can never wait for each other.
    await inTurn(addressKey, () =>
      inTurn(key, async () => {
        await refuseIfLocked([key, addressKey]);
        if (await matches()) {
          await db.attempts.deleteOne({ _id: key });
          return;
        }
        const [fails] = await Promise.all([
          countFail(key, MAX_FAILS),
          countFail(addressKey, MAX_ADDRESS_FAILS),
        ]);
        if (fails >= MAX_FAILS) throw locked(LOCK_MS);
        throw new AppError(401, wrong.code, wrong.message, { attemptsLeft: MAX_FAILS - fails });
      }),
    );
  };
}

function locked(retryAfterMs: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return new AppError(
    429,
    "LOCKED",
    `Too many wrong tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
    { retryAfterMs },
  );
}
