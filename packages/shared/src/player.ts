import { z } from "zod";
import { queueId } from "./queue.js";
import { videoId } from "./videos.js";

/** Where the player is in the video. */
export const playerProgress = z.object({
  queueId,
  position: z.number().min(0).max(1e6),
  playing: z.boolean(),
});

/** Asks for the room's player place, or keeps it, and reports the progress. */
export const playerUpdate = z.object({
  playerId: queueId,
  /** Also when another device is playing. */
  takeover: z.boolean(),
  /** Phones stop pages in the background, so those keep their place for longer. */
  hidden: z.boolean(),
  progress: playerProgress.nullable(),
});
export const playerRelease = z.object({ playerId: queueId });
/** Goes to another place in the playing video (Q16). */
export const playerSeek = playerProgress.pick({ queueId: true, position: true });
/** YouTube does not let the video play here. */
export const playerFailed = z.object({ playerId: queueId, videoId });

/** How often the playing device repeats its update. */
export const PLAYER_UPDATE_MS = 20_000;

export type PlayerProgress = z.infer<typeof playerProgress>;
export type PlayerSeek = z.infer<typeof playerSeek>;
export type PlayerUpdate = z.infer<typeof playerUpdate>;

export type PlayerState = {
  /** The device that plays the room, or null. */
  playerId: string | null;
  /** Its place is free after this, unless it is heard from again. */
  expiresInMs: number;
  /** The last known progress, and how old it is. */
  progress: (PlayerProgress & { ageMs: number }) | null;
};

export type PlayerReply =
  | { ok: true; state: PlayerState }
  /** taken: another device has the place. Otherwise something went wrong for a moment. */
  | { ok: false; taken: boolean };
