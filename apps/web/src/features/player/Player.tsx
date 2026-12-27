import { useEffect, useRef, useState } from "react";
import { MonitorPlay, RotateCw } from "lucide-react";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import { startPlayer, STARTING, type PlayerView } from "./session";

type Props = {
  /** Start even if another device is playing. */
  takeover: boolean;
  className?: string;
};

/** The video, and below it whatever there is to say. Nothing may cover the video. */
export default function Player({ takeover, className = "" }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState({ takeover });
  const [view, setView] = useState<PlayerView>(STARTING);
  useEffect(() => startPlayer(holder.current!, { ...attempt, onView: setView }), [attempt]);

  const next = useRoom((state) => {
    const item = state.sync.shown.items[1];
    return item && state.videos[item.videoId]?.title;
  });
  const isEmpty = useRoom((state) => state.sync.shown.items.length === 0);
  const start = () => {
    setView(STARTING);
    setAttempt({ takeover: true });
  };
  const isOff = view.phase === "elsewhere" || view.phase === "taken";

  return (
    <div className="space-y-2">
      <div
        ref={holder}
        hidden={isOff}
        className={`aspect-video min-h-50 w-full overflow-hidden rounded-lg bg-black ${className}`}
      />
      {isOff ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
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
        <div className="space-y-2">
          <Message>{view.problem}</Message>
          <Button icon={RotateCw} onClick={start}>
            Try again
          </Button>
        </div>
      ) : (
        <p role="status" className="truncate text-sm">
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
