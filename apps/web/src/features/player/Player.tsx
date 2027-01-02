import { useEffect, useRef, useState, type ReactNode } from "react";
import { MonitorPlay, RotateCw } from "lucide-react";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import { startPlayer, STARTING, type PlayerView } from "./session";

type Props = {
  /** Start even if another device is playing. */
  takeover: boolean;
  /** Fills the box it is in, in the player's own tab. */
  full?: boolean;
  /** Shown in place of the video while the queue is empty. */
  idle?: ReactNode;
  className?: string;
};

/** The video, and below it whatever there is to say. Nothing may cover the video. */
export default function Player({ takeover, full = false, idle, className = "" }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState({ takeover });
  const [view, setView] = useState<PlayerView>(STARTING);
  useEffect(() => startPlayer(holder.current!, { ...attempt, onView: setView }), [attempt]);

  const next = useRoom((state) => {
    const item = state.sync.shown.items[1];
    return item && state.videos[item.videoId]?.title;
  });
  const isEmpty = useRoom((state) => state.sync.shown.items.length === 0);
  const loaded = useRoom((state) => state.sync.rev >= 0);
  const isPlain = view.phase !== "starting" && !view.blocked;
  const start = () => {
    setView(STARTING);
    setAttempt({ takeover: true });
  };
  const isOff = view.phase === "elsewhere" || view.phase === "taken";

  const isIdle = Boolean(idle) && loaded && isEmpty && !isOff;

  return (
    <div className={full ? "flex min-h-0 min-w-0 flex-col bg-black" : "space-y-2"}>
      <div
        hidden={isOff}
        className={`relative min-h-50 w-full overflow-hidden bg-black ${full ? "flex-1 stacked:aspect-video stacked:flex-none" : "aspect-video rounded-lg"} ${className}`}
      >
        {/* Keeps its size while invisible, so that the next video can start at once. */}
        <div ref={holder} className={`absolute inset-0 ${isIdle ? "invisible" : ""}`} />
        {isIdle && <div className="absolute inset-0">{idle}</div>}
      </div>
      {isOff ? (
        <div
          className={
            full
              ? "flex min-h-50 flex-1 flex-col items-center justify-center gap-4 p-4 text-center sm:text-xl"
              : "flex flex-wrap items-center justify-between gap-3"
          }
        >
          <p role="status">
            {view.phase === "taken"
              ? "Another device took over."
              : "Another device is playing this room."}
          </p>
          <Button icon={MonitorPlay} onClick={start}>
            Play here instead
          </Button>
        </div>
      ) : view.problem ? (
        <div className={full ? "flex flex-wrap items-center gap-2 p-2" : "space-y-2"}>
          <Message>{view.problem}</Message>
          <Button icon={RotateCw} onClick={start}>
            Try again
          </Button>
        </div>
      ) : (
        <p
          role="status"
          // The full player shows the queue itself where there is room for it.
          className={`truncate text-sm ${full ? "px-3 py-1 text-center" : ""} ${full && isPlain ? "stacked:hidden beside:hidden" : ""}`}
        >
          {view.phase === "starting"
            ? "Starting the player…"
            : view.blocked
              ? "Press play in the video to start."
              : isEmpty
                ? "The queue is empty. Add a video to start."
                : next
                  ? `Next: ${next}`
                  : "This is the last video."}
        </p>
      )}
    </div>
  );
}
