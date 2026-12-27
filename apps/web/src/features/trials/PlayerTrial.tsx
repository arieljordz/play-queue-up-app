import { useEffect, useRef, useState } from "react";
import Button from "../../ui/Button";
import { loadYouTube } from "../player/youtubeApi";
import TrialLog from "./TrialLog";
import { useLog } from "./useLog";

// "Me at the zoo": 19 seconds. Played three times when the address names no videos.
const DEFAULT_IDS = ["jNQXAC9IVRw", "jNQXAC9IVRw", "jNQXAC9IVRw"];
const VIDEO_ID = /^[\w-]{11}$/;
const STATES: Record<number, string> = {
  [-1]: "unstarted",
  0: "ended",
  1: "playing",
  2: "paused",
  3: "buffering",
  5: "cued",
};

function readIds() {
  const asked = new URLSearchParams(window.location.search).get("v")?.split(",") ?? [];
  const valid = asked.filter((id) => VIDEO_ID.test(id));
  return valid.length > 0 ? valid : DEFAULT_IDS;
}

/**
 * Does one player move through several videos while its tab is in the background?
 * On purpose without any repair of a stuck player: the trial shows whether one is needed.
 */
export default function PlayerTrial() {
  const [ids] = useState(readIds);
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YT.Player | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const { lines, log } = useLog();

  useEffect(() => {
    const onVisibility = () => log(document.hidden ? "Tab went to the background" : "Tab is back");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      player.current?.destroy();
      player.current = null;
    };
  }, [log]);

  const start = async () => {
    setStatus("running");
    let index = 0;
    let startedHidden = 0;
    let waiting = true; // for the current video to start
    log(`Starting ${ids.length} videos`);
    try {
      const api = await loadYouTube();
      if (!holder.current) return;
      const target = document.createElement("div");
      holder.current.replaceChildren(target);
      player.current = new api.Player(target, {
        width: "100%",
        height: "100%",
        videoId: ids[0],
        playerVars: { autoplay: 1, playsinline: 1, origin: window.location.origin },
        events: {
          onStateChange: ({ data, target: p }) => {
            log(`Video ${index + 1}: ${STATES[data] ?? data}`);
            if (data === 1 && waiting) {
              waiting = false;
              if (index > 0 && document.hidden) startedHidden += 1;
            }
            // Ignores a second "ended" for a video that was already left.
            if (data !== 0 || waiting) return;
            index += 1;
            waiting = true;
            const next = ids[index];
            // Inside the event: that is when browsers allow it in the background.
            if (next) return p.loadVideoById(next);
            log(
              `Finished. ${startedHidden} of ${ids.length - 1} changes happened in the background.`,
            );
            setStatus("done");
          },
          onError: ({ data }) => {
            log(`Video ${index + 1}: player error ${data}`);
            setStatus("done");
          },
        },
      });
    } catch (error) {
      log(error instanceof Error ? error.message : "Something went wrong");
      setStatus("idle");
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Trial 2: background playback</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Press Start, and check that the video plays.</li>
        <li>Switch to another tab, or on a phone to another app, before it ends.</li>
        <li>Wait for about two minutes, then come back and copy the log.</li>
        <li>On a phone, try once more with the screen locked.</li>
      </ol>
      <p className="text-sm">
        To use other videos, add their IDs to the address: <code>?v=ID,ID,ID</code>
      </p>
      <Button onClick={start} disabled={status === "running"}>
        {status === "running" ? "Running…" : status === "done" ? "Start again" : "Start"}
      </Button>
      <div
        ref={holder}
        className="aspect-video min-h-50 w-full overflow-hidden rounded-lg bg-black"
      />
      <TrialLog lines={lines} />
    </div>
  );
}
