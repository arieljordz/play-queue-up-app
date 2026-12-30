import {
  PLAYER_UPDATE_MS,
  type PlayerSeek,
  type PlayerState,
  type PlayerUpdate,
} from "@pqu/shared";
import type { Db, PlayerDoc } from "../db/db.js";
import { roomGone } from "./errors.js";
import type { Library } from "./library.js";
import { createTurns } from "./turns.js";

/** A player that is not heard from loses its place after this. */
export const PLACE_MS = 90_000;
/** One in the background: phones suspend such pages, and wake them much later. */
export const HIDDEN_PLACE_MS = 12 * 60 * 60 * 1000;

/** Next before this many seconds means that nobody wanted to hear it (L9). */
const EARLY_S = 30;

const NOBODY: PlayerState = { playerId: null, expiresInMs: 0, progress: null };

export type Players = ReturnType<typeof createPlayers>;
type Announce = (state: PlayerState) => void;

/** Which device plays a room, and where it is. One at a time. */
export function createPlayers(db: Db, library: Library) {
  const inTurn = createTurns();
  const load = (roomId: string) => db.players.findOne({ _id: roomId });

  return {
    async read(roomId: string) {
      const doc = await load(roomId);
      return doc ? stateOf(doc) : NOBODY;
    },

    /** Returns null when another device has the place. */
    update: (roomId: string, update: PlayerUpdate, announce: Announce) =>
      inTurn(roomId, async () => {
        const doc = await load(roomId);
        const now = Date.now();
        const isFree = !doc?.playerId || doc.expiresAt.getTime() <= now;
        if (!isFree && doc.playerId !== update.playerId && !update.takeover) return null;
        // The room may have been deleted while this waited for its turn.
        if (!doc && !(await db.rooms.findOne({ _id: roomId }))) throw roomGone();

        const { progress } = update;
        const started = progress?.playing ? progress.queueId : doc?.started;
        const next: PlayerDoc = {
          _id: roomId,
          playerId: update.playerId,
          expiresAt: new Date(now + (update.hidden ? HIDDEN_PLACE_MS : PLACE_MS)),
          // A new player does not know yet: it continues where the last one was.
          ...(update.progress || !doc
            ? { progress: update.progress, progressAt: new Date(now) }
            : { progress: doc.progress, progressAt: doc.progressAt }),
          ...(started && { started }),
        };
        await db.players.replaceOne({ _id: roomId }, next, { upsert: true });
        const state = stateOf(next);
        announce(state);
        const before = doc?.progress;
        if (progress?.playing && !(before?.playing && before.queueId === progress.queueId)) {
          await library.played(roomId, progress.queueId, started !== doc?.started);
        }
        return state;
      }),

    /** Moves the playing video. Without a player, the next one starts there. */
    seek: (roomId: string, { queueId, position }: PlayerSeek, announce: Announce) =>
      inTurn(roomId, async () => {
        const queue = await db.queues.findOne({ _id: roomId }, { projection: { items: 1 } });
        if (queue?.items[0]?.queueId !== queueId) return false;
        const doc = await load(roomId);
        const before = doc && stateOf(doc).progress;
        const playing = before?.queueId === queueId && before.playing;
        const next: PlayerDoc = {
          ...(doc ?? { _id: roomId, playerId: null, expiresAt: new Date() }),
          progress: { queueId, position, playing },
          progressAt: new Date(),
        };
        await db.players.replaceOne({ _id: roomId }, next, { upsert: true });
        announce(stateOf(next));
        return true;
      }),

    async isPlaying(roomId: string, playerId: string) {
      const doc = await load(roomId);
      return doc !== null && stateOf(doc).playerId === playerId;
    },

    /** The device stops playing. */
    release: (roomId: string, playerId: string, announce: Announce) =>
      inTurn(roomId, async () => {
        const doc = await load(roomId);
        if (doc?.playerId !== playerId) return;
        const next: PlayerDoc = {
          ...doc,
          playerId: null,
          progress: doc.progress && {
            ...doc.progress,
            position: positionNow(doc),
            playing: false,
          },
          progressAt: new Date(),
        };
        await db.players.replaceOne({ _id: roomId }, next);
        announce(stateOf(next));
      }),

    /** Forgets a deleted room's player. */
    remove: (roomId: string) => inTurn(roomId, () => db.players.deleteOne({ _id: roomId })),
  };
}

/** Whether the item was started, and has not come far. */
export function isEarly(doc: PlayerDoc | null, queueId: string) {
  return (
    doc?.started === queueId && doc.progress?.queueId === queueId && positionNow(doc) < EARLY_S
  );
}

/** Never further than a playing device can be since its last update. */
function positionNow({ progress, progressAt }: PlayerDoc) {
  if (!progress) return 0;
  if (!progress.playing) return progress.position;
  return progress.position + Math.min(Date.now() - progressAt.getTime(), PLAYER_UPDATE_MS) / 1000;
}

function stateOf(doc: PlayerDoc): PlayerState {
  const now = Date.now();
  const expiresInMs = Math.max(0, doc.expiresAt.getTime() - now);
  const isHere = doc.playerId !== null && expiresInMs > 0;
  const { progress, progressAt } = doc;
  return {
    playerId: isHere ? doc.playerId : null,
    expiresInMs: isHere ? expiresInMs : 0,
    progress:
      progress &&
      (isHere
        ? { ...progress, ageMs: now - progressAt.getTime() }
        : { ...progress, position: positionNow(doc), playing: false, ageMs: 0 }),
  };
}
