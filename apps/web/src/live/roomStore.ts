import {
  undoOf,
  type QueueAction,
  type QueueApplied,
  type QueueCommand,
  type RoomSnapshot,
  type Video,
} from "@pqu/shared";
import { create } from "zustand";
import { newId } from "./ids";
import { socket } from "./socket";
import { addLocal, NEW_SYNC, onApplied, onReply, onSnapshot, type Sync } from "./sync";

const REPLY_MS = 10_000;
const TOAST_MS = 10_000;

export type Toast = { id: string; text: string; undo: QueueAction | null };

type RoomState = {
  /** Connected, with a current copy of the queue. Changes are possible. */
  ready: boolean;
  devices: number;
  sync: Sync;
  /** Details of the videos seen in this room, by id. */
  videos: Record<string, Video>;
  toast: Toast | null;
};

const START: RoomState = { ready: false, devices: 0, sync: NEW_SYNC, videos: {}, toast: null };

/** The room this tab is in. Changed only by the functions below. */
export const useRoom = create<RoomState>(() => START);
const { getState: get, setState: set } = useRoom;

export const resetRoom = () => {
  clearTimeout(toastTimer);
  set(START, true);
};

/** Changes the queue: at once here, then on the server and all other devices. */
export function run(
  action: QueueAction,
  { videos = [], done }: { /** Details of added videos. */ videos?: Video[]; done?: string } = {},
) {
  const { ready, sync } = get();
  if (!ready) return;
  const undo = undoOf(sync.shown, action);
  const command: QueueCommand = { ...action, id: newId() };
  set({ sync: addLocal(sync, command, Date.now()), videos: withVideos(videos) });
  if (done) showToast(done, undo);
  send(command);
}

export function undoLast() {
  const undo = get().toast?.undo;
  closeToast();
  if (undo) run(undo);
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string, undo: QueueAction | null = null) {
  clearTimeout(toastTimer);
  set({ toast: { id: newId(), text, undo } });
  toastTimer = setTimeout(closeToast, TOAST_MS);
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

/** What useRoomConnection passes on from the socket. */
export const connection = {
  setDevices: (devices: number) => set({ devices }),
  lost: () => set({ ready: false }),
  setSnapshot(snapshot: RoomSnapshot) {
    const { sync, resend, givenUp } = onSnapshot(get().sync, snapshot, Date.now());
    set({ ready: true, sync, videos: withVideos(snapshot.videos) });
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
