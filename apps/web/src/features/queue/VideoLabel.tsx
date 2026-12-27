import type { Video } from "@pqu/shared";
import { formatTime } from "../../ui/time";

export const videoTitle = (video: Video) => video.title || "Removed from YouTube";

/** A video's picture, title, channel and length. */
export default function VideoLabel({ video }: { video: Video | undefined }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <img
        src={video?.thumbnailUrl || undefined}
        alt=""
        loading="lazy"
        draggable={false}
        className="aspect-video w-20 shrink-0 rounded bg-neutral-300 object-cover dark:bg-neutral-800"
      />
      <span className="min-w-0">
        <span className="line-clamp-2 text-sm font-medium">
          {(video && videoTitle(video)) ?? "Loading…"}
        </span>
        {video?.title && (
          <span className="block truncate text-xs text-neutral-600 dark:text-neutral-400">
            {!video.playable && "Cannot be played here · "}
            {formatTime(video.durationSec)} · {video.channelTitle}
          </span>
        )}
      </span>
    </span>
  );
}
