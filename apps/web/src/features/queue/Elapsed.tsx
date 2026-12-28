import type { Video } from "@pqu/shared";
import { useRoom } from "../../live/roomStore";
import { formatTime } from "../../ui/time";
import { useNow } from "../../ui/useNow";

/** Where the playing video is. This device counts the seconds between updates. */
function useSeconds(queueId: string, length: number) {
  const progress = useRoom((state) => state.player.progress);
  const now = useNow();
  if (progress?.queueId !== queueId) return 0;
  const since = progress.playing ? Math.max(0, now - progress.at) / 1000 : 0;
  return Math.min(length, Math.floor(progress.position + since));
}

type Props = { queueId: string; video: Video };

/** Only a line, for the top of a small player. */
export function ElapsedLine({ queueId, video }: Props) {
  const done = useSeconds(queueId, video.durationSec) / (video.durationSec || 1);
  return (
    <div aria-hidden className="h-0.5 bg-line">
      <div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${done})` }} />
    </div>
  );
}

/** A bar, with the time and the length. */
export default function Elapsed({ queueId, video }: Props) {
  const length = video.durationSec;
  const seconds = useSeconds(queueId, length);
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
