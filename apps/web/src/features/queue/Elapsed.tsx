import type { Video } from "@pqu/shared";
import { useRoom } from "../../live/roomStore";
import { formatTime } from "../../ui/time";
import { useNow } from "../../ui/useNow";

/** Where the playing video is. This device counts the seconds between updates. */
export default function Elapsed({ queueId, video }: { queueId: string; video: Video }) {
  const progress = useRoom((state) => state.player.progress);
  const now = useNow();
  const length = video.durationSec;
  let seconds = 0;
  if (progress?.queueId === queueId) {
    const since = progress.playing ? Math.max(0, now - progress.at) / 1000 : 0;
    seconds = Math.min(length, Math.floor(progress.position + since));
  }
  return (
    <div className="flex items-center gap-3 text-xs tabular-nums">
      <progress
        aria-label="Elapsed"
        value={seconds}
        max={length}
        // Chrome draws its own bar in green, whatever the accent color.
        className="h-1.5 w-0 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-accent"
      />
      <span className="whitespace-nowrap">
        {formatTime(seconds)} / {formatTime(length)}
      </span>
    </div>
  );
}
