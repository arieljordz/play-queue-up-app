// Keeps this device's copy of the queue right while changes are under way.
// Only the logic: roomStore.ts connects it to the socket and the screen.
import {
  applyAction,
  EMPTY_QUEUE,
  type CommandReply,
  type Queue,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshot,
} from "@pqu/shared";

/** A change that was held up for longer than this is no longer what the person wants. */
export const MAX_WAIT_MS = 30_000;

/** keep: never given up, because it says what already happened, such as a video that ended. */
export type Waiting = { command: QueueCommand; since: number; keep: boolean };
export type Sync = {
  /** The server's queue, as far as this device knows. -1: nothing yet. */
  rev: number;
  confirmed: Queue;
  /** This device's own changes that the server has not confirmed yet, oldest first. */
  waiting: Waiting[];
  /** What to show: the server's queue with the waiting changes on top. */
  shown: Queue;
};

export const NEW_SYNC: Sync = {
  rev: -1,
  confirmed: EMPTY_QUEUE,
  waiting: [],
  shown: EMPTY_QUEUE,
};

function withShown(sync: Omit<Sync, "shown">): Sync {
  const shown = sync.waiting.reduce(
    (queue, { command }) => applyAction(queue, command),
    sync.confirmed,
  );
  return { ...sync, shown };
}

const without = (waiting: Waiting[], id: string) => waiting.filter((w) => w.command.id !== id);

/** This device makes a change: it shows at once. */
export function addLocal(sync: Sync, command: QueueCommand, now: number, keep = false): Sync {
  return {
    ...sync,
    waiting: [...sync.waiting, { command, since: now, keep }],
    shown: applyAction(sync.shown, command),
  };
}

/** The server announced a change. `missed`: there were others before it. */
export function onApplied(sync: Sync, change: QueueApplied): { sync: Sync; missed: boolean } {
  if (change.rev <= sync.rev) return { sync, missed: false };
  if (change.rev > sync.rev + 1) return { sync, missed: true };
  const next = withShown({
    rev: change.rev,
    confirmed: applyAction(sync.confirmed, change.command),
    waiting: without(sync.waiting, change.command.id),
  });
  return { sync: next, missed: false };
}

/** The server answered one of this device's commands. */
export function onReply(
  sync: Sync,
  id: string,
  reply: CommandReply,
): { sync: Sync; missed: boolean } {
  // Changes are announced before they are answered, so by now this one was seen.
  if (reply.ok && reply.rev > sync.rev) return { sync, missed: true };
  if (!sync.waiting.some((w) => w.command.id === id)) return { sync, missed: false };
  return { sync: withShown({ ...sync, waiting: without(sync.waiting, id) }), missed: false };
}

/** A fresh copy arrived. Returns the commands to send again, and how many were given up. */
export function onSnapshot(sync: Sync, snapshot: RoomSnapshot, now: number) {
  const applied = new Set(snapshot.applied);
  const open = sync.waiting.filter((w) => !applied.has(w.command.id));
  const waiting = open.filter((w) => w.keep || now - w.since <= MAX_WAIT_MS);
  return {
    sync: withShown({ rev: snapshot.rev, confirmed: snapshot.queue, waiting }),
    resend: waiting.map((w) => w.command),
    givenUp: open.length - waiting.length,
  };
}
