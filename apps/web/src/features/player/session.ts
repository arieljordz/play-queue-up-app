// One player on this page: asks the server for the room's player place, connects
// YouTube with the queue, and stops when another device takes over.
import { PLAYER_UPDATE_MS } from "@pqu/shared";
import { newId } from "../../live/ids";
import {
  previous,
  releasePlayer,
  reportUnplayable,
  run,
  showToast,
  updatePlayer,
  useRoom,
  type RoomState,
} from "../../live/roomStore";
import { PlayerEngine, type EngineStatus, type Wanted } from "./engine";
import { clearMediaSession, showMediaSession } from "./mediaSession";
import { startedHere } from "./playerHere";
import { createWakeLock } from "./wakeLock";
import { loadYouTube } from "./youtubeApi";

const RETRY_MS = 5000;

export type PlayerView = EngineStatus & {
  /** elsewhere: another device plays. taken: one took over from this one. */
  phase: "starting" | "on" | "elsewhere" | "taken";
};
export const STARTING: PlayerView = {
  phase: "starting",
  playing: false,
  blocked: false,
  problem: null,
};

const wantedOf = ({ sync: { shown } }: RoomState): Wanted => ({
  item: shown.items[0],
  next: shown.items[1],
  isPaused: shown.isPaused,
  isRepeat: shown.isRepeat,
  volume: shown.volume,
  isMuted: shown.isMuted,
});

/** Starts a player inside the holder. Returns how to stop it. */
export function startPlayer(
  holder: HTMLElement,
  { takeover, onView }: { takeover: boolean; onView: (view: PlayerView) => void },
) {
  const playerId = newId();
  const wakeLock = createWakeLock();
  let view = STARTING;
  let stopped = false;
  let hasPlace = false;
  let engine: PlayerEngine | null = null;
  let youtube: YT.Player | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const show = (changes: Partial<PlayerView>) => {
    view = { ...view, ...changes };
    if (!stopped) onView(view);
  };

  const closePlayer = () => {
    engine?.destroy();
    engine = null;
    youtube?.destroy();
    youtube = null;
    holder.replaceChildren();
    wakeLock.set(false);
    clearMediaSession();
  };

  const stopFor = (phase: "elsewhere" | "taken") => {
    hasPlace = false;
    closePlayer();
    show({ ...STARTING, phase });
  };

  /** Asks for the place, or keeps it, and reports the progress. */
  const update = async () => {
    clearTimeout(retry);
    if (stopped || !useRoom.getState().ready) return; // Runs again once connected.
    if (view.phase === "elsewhere" || view.phase === "taken") return;
    const reply = await updatePlayer({
      playerId,
      takeover: takeover && !hasPlace,
      hidden: document.hidden,
      progress: engine?.progress() ?? null,
    });
    if (stopped) return;
    if (reply?.ok) {
      if (hasPlace) return;
      hasPlace = true;
      startedHere(playerId);
      const { progress } = reply.state;
      const age = progress?.playing ? Math.min(progress.ageMs, PLAYER_UPDATE_MS) / 1000 : 0;
      void open(progress && { queueId: progress.queueId, position: progress.position + age });
    } else if (reply?.taken) stopFor(hasPlace ? "taken" : "elsewhere");
    else retry = setTimeout(update, RETRY_MS);
  };

  const open = async (last: { queueId: string; position: number } | null) => {
    try {
      const api = await loadYouTube();
      if (stopped || !hasPlace) return;
      const { item, isPaused } = wantedOf(useRoom.getState());
      const startAt = item && item.queueId === last?.queueId ? last.position : 0;
      const target = document.createElement("div");
      holder.replaceChildren(target);
      const created = new api.Player(target, {
        width: "100%",
        height: "100%",
        ...(item && { videoId: item.videoId }),
        playerVars: {
          autoplay: isPaused ? 0 : 1,
          playsinline: 1,
          rel: 0,
          start: Math.floor(startAt),
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (stopped || youtube !== created) return;
            engine = createEngine(created, item ? { item, startAt } : null);
            show({ phase: "on" });
            engine.begin();
          },
          onStateChange: ({ data }) => engine?.onState(data),
          onError: ({ data }) => engine?.onError(data),
        },
      });
      youtube = created;
    } catch (error) {
      show({ problem: error instanceof Error ? error.message : "The player could not start" });
    }
  };

  const createEngine = (
    player: YT.Player,
    initial: ConstructorParameters<typeof PlayerEngine>[2],
  ) =>
    new PlayerEngine(
      player,
      wantedOf(useRoom.getState()),
      initial,
      {
        isUserInPlayer: () => !document.hidden && document.activeElement === player.getIframe(),
        isOnline: () => navigator.onLine,
      },
      {
        // Removing, not skipping: also right when someone played another video meanwhile.
        onEnded: (queueId) =>
          run({ type: "queue.remove", queueId, ended: true }, { happened: true }),
        onFailed: (queueId, { id, isFinal }) => {
          const video = useRoom.getState().videos[id];
          // Not when it may have been the network.
          if (isFinal) reportUnplayable(playerId, id);
          run({ type: "queue.remove", queueId }, { happened: true });
          const text = `Skipped ${video?.title || "a video"}. It cannot be played here.`;
          showToast(text, {
            skipped: isFinal && video?.title ? { ...video, playable: false } : null,
          });
        },
        onUserPaused: (isPaused) => run({ type: "playback.set", isPaused }, { happened: true }),
        onProgress: () => void update(),
        onStatus: (status) => {
          show(status);
          wakeLock.set(status.playing);
          showInMediaSession();
        },
      },
    );

  const showInMediaSession = () => {
    const { sync, videos } = useRoom.getState();
    const [item, next] = sync.shown.items;
    showMediaSession(item && videos[item.videoId], view.playing, {
      play: () => {
        run({ type: "playback.set", isPaused: false }, { happened: true });
        engine?.nudge(); // The phone may have paused the player, not the room.
      },
      pause: () => run({ type: "playback.set", isPaused: true }, { happened: true }),
      previous,
      next: next
        ? () => item && run({ type: "queue.skip", queueId: item.queueId }, { happened: true })
        : null,
    });
  };

  // Straight from the store, not through React: it also has to work at once in a
  // background tab.
  const unsubscribe = useRoom.subscribe((state, before) => {
    if (state.sync.shown !== before.sync.shown && engine) {
      engine.follow(wantedOf(state));
      showInMediaSession();
    }
    if (state.seek && state.seek !== before.seek) {
      engine?.seek(state.seek.queueId, state.seek.position);
    }
    if (hasPlace && state.player !== before.player) {
      const { playerId: current } = state.player;
      if (current !== null && current !== playerId) stopFor("taken");
    }
    if (state.ready && !before.ready) void update();
  });

  const onVisibility = () => {
    if (!document.hidden) engine?.nudge();
    void update(); // How long the place is kept depends on it.
  };
  const onPageHide = () => {
    if (!hasPlace) return;
    void fetch("/api/player/release", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId }),
    }).catch(() => {});
  };
  // Back from the browser's cache of pages, where everything is as it was.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) void update();
  };
  const onTap = () => engine?.nudge();

  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("pointerdown", onTap);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  const timer = setInterval(update, PLAYER_UPDATE_MS);
  void update();

  return () => {
    stopped = true;
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("pointerdown", onTap);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    clearInterval(timer);
    clearTimeout(retry);
    closePlayer();
    if (hasPlace) releasePlayer(playerId);
  };
}
