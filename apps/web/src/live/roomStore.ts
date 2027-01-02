import {
  previousOf,
  undoOf,
  type PlayerProgress,
  type PlayerReply,
  type PlayerSeek,
  type PlayerState,
  type PlayerUpdate,
  type QueueAction,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshotWithPlayer,
  type Video,
} from "@pqu/shared";
import { create } from "zustand";
import { newId } from "./ids";
import { socket } from "./socket";
import { addLocal, NEW_SYNC, onApplied, onReply, onSnapshot, type Sync } from "./sync";

const REPLY_MS = 10_000;
const TOAST_MS = 10_000;
/** With something to decide, on a screen nobody may be holding. */
const LONG_TOAST_MS = 30_000;
/** Previous starts the video again once it is further than this. */
const RESTART_S = 3;

export type Toast = {
  id: string;
  text: string;
  undo: QueueAction | null;
  /** The video that was skipped, to find another version of it (F10). */
  skipped: Video | null;
  /** The video that was not added, because it is queued already (Q19). */
  duplicate: Video | null;
};

/** The room's player, with this device's clock. */
export type RoomPlayer = {
  playerId: string | null;
  /** When its place is free, unless it is heard from again. */
  freeAt: number;
  progress: (PlayerProgress & { at: number }) | null;
};

export type RoomState = {
  /** Connected, with a current copy of the queue. Changes are possible. */
  ready: boolean;
  /** What this device is called on the items it adds. */
  device: string;
  devices: number;
  sync: Sync;
  /** Details of the videos seen in this room, by id. */
  videos: Record<string, Video>;
  toast: Toast | null;
  player: RoomPlayer;
  /** Where someone last moved the video, for the device that plays. */
  seek: PlayerSeek | null;
};

const START: RoomState = {
  ready: false,
  device: "",
  devices: 0,
  sync: NEW_SYNC,
  videos: {},
  toast: null,
  player: { playerId: null, freeAt: 0, progress: null },
  seek: null,
};

/** The room this tab is in. Changed only by the functions below. */
export const useRoom = create<RoomState>(() => START);
const { getState: get, setState: set } = useRoom;

export const resetRoom = () => {
  clearTimeout(toastTimer);
  set(START, true);
};

type RunOptions = {
  /** Details of added videos. */
  videos?: Video[];
  /** What to say, with Undo if possible. */
  done?: string;
  /** The player already did it, so it counts without a connection too. */
  happened?: boolean;
};

/** Changes the queue: at once here, then on the server and all other devices. */
export function run(action: QueueAction, { videos = [], done, happened = false }: RunOptions = {}) {
  const { ready, sync } = get();
  if (!ready && !happened) return;
  const undo = undoOf(sync.shown, action);
  const command: QueueCommand = { ...action, id: newId() };
  set({ sync: addLocal(sync, command, Date.now(), happened), videos: withVideos(videos) });
  if (done) showToast(done, { undo });
  // Without a connection it is sent after connecting again.
  if (ready) send(command);
}

/** Where an item of the queue is, in seconds. Counted on between the player's updates. */
export function positionOf({ progress }: RoomPlayer, queueId: string, now: number) {
  if (progress?.queueId !== queueId) return 0;
  return progress.position + (progress.playing ? Math.max(0, now - progress.at) / 1000 : 0);
}

/** Moves the playing video, on whichever device plays it (Q16). */
export function seek(position: number) {
  const { ready, sync, player } = get();
  const queueId = sync.shown.items[0]?.queueId;
  if (!ready || !queueId) return;
  const playing = player.progress?.queueId === queueId && player.progress.playing;
  set({ player: { ...player, progress: { queueId, position, playing, at: Date.now() } } });
  socket.emit("player:seek", { queueId, position });
}

/** Starts the video again, or goes back to the one before when it has only begun (Q17). */
export function previous() {
  const { sync, player } = get();
  const item = sync.shown.items[0];
  const back = previousOf(sync.shown, newId());
  if (back && !(item && positionOf(player, item.queueId, Date.now()) > RESTART_S)) run(back);
  else seek(0);
}

export function undoLast() {
  const undo = get().toast?.undo;
  closeToast();
  if (undo) run(undo);
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(
  text: string,
  { undo = null, skipped = null, duplicate = null }: Partial<Omit<Toast, "id" | "text">> = {},
) {
  clearTimeout(toastTimer);
  set({ toast: { id: newId(), text, undo, skipped, duplicate } });
  toastTimer = setTimeout(closeToast, skipped ? LONG_TOAST_MS : TOAST_MS);
}
export function closeToast() {
  clearTimeout(toastTimer);
  set({ toast: null });
}

function send(command: QueueCommand) {
  socket.timeout(REPLY_MS).emit("room:command", command, (error, reply) => {
    // No answer. A fresh copy tells whether it arrived, and sends it again if not.
    if (error) return resync();
    const { sync, missed } = onReply(get().sync, command.id, reply);
    set({ sync });
    if (missed) resync();
    if (!reply.ok) showToast(reply.message);
  });
}

function resync() {
  // After a lost connection the server sends a copy by itself.
  if (socket.connected) socket.emit("room:resync");
}

function withVideos(added: Video[]) {
  const { videos } = get();
  const fresh = added.filter((video) => !videos[video.id]);
  if (fresh.length === 0) return videos;
  return { ...videos, ...Object.fromEntries(fresh.map((video) => [video.id, video])) };
}

function localPlayer({ playerId, expiresInMs, progress }: PlayerState): RoomPlayer {
  const now = Date.now();
  return {
    playerId,
    freeAt: now + expiresInMs,
    progress: progress && { ...progress, at: now - progress.ageMs },
  };
}

/** Asks for the player's place, or keeps it. Null when the server did not answer. */
export async function updatePlayer(update: PlayerUpdate): Promise<PlayerReply | null> {
  try {
    return await socket.timeout(REPLY_MS).emitWithAck("player:update", update);
  } catch {
    return null;
  }
}

/** YouTube does not let this video play here. */
export function reportUnplayable(playerId: string, videoId: string) {
  if (socket.connected) socket.emit("player:failed", { playerId, videoId });
}

export function releasePlayer(playerId: string) {
  if (socket.connected) socket.emit("player:release", { playerId });
}

/** What useRoomConnection passes on from the socket. */
export const connection = {
  setDevices: (devices: number) => set({ devices }),
  lost: () => set({ ready: false }),
  setPlayer: (player: PlayerState) => set({ player: localPlayer(player) }),
  setSeek: (seek: PlayerSeek) => set({ seek }),
  setSnapshot({ player, device, ...snapshot }: RoomSnapshotWithPlayer) {
    const { sync, resend, givenUp } = onSnapshot(get().sync, snapshot, Date.now());
    set({
      ready: true,
      device,
      sync,
      videos: withVideos(snapshot.videos),
      player: localPlayer(player),
    });
    resend.forEach(send);
    if (givenUp > 0) showToast("The connection was lost, and your last change was not made.");
  },
  applyChange(change: QueueApplied) {
    if (!get().ready) return; // The copy that is on its way includes it.
    const { sync, missed } = onApplied(get().sync, change);
    set({ sync, videos: withVideos(change.videos) });
    if (missed) resync();
  },
};
