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
        className="h-1.5 flex-1 accent-teal-600"
      />
      {formatTime(seconds)} / {formatTime(length)}
    </div>
  );
}
