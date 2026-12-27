import type { Video } from "@pqu/shared";
import { Play } from "lucide-react";
import { formatTime } from "../../ui/time";

export const videoTitle = (video: Video) => video.title || "Removed from YouTube";

/** The line below the title: length and channel. */
export const videoDetails = (video: Video) =>
  video.title &&
  `${video.playable ? "" : "Cannot be played here · "}${formatTime(video.durationSec)} · ${video.channelTitle}`;

export function VideoPicture({
  video,
  className,
}: {
  video: Video | undefined;
  className: string;
}) {
  return (
    <img
      src={video?.thumbnailUrl || undefined}
      alt=""
      loading="lazy"
      draggable={false}
      className={`aspect-video shrink-0 rounded bg-raised object-cover ${className}`}
    />
  );
}

type Props = {
  video: Video | undefined;
  /** Who put it in the queue. */
  addedBy?: string | undefined;
  /** Makes the picture a button that plays the video. */
  play?: { disabled: boolean; onPlay: () => void };
};

/** A video's picture, title, channel and length. */
export default function VideoLabel({ video, addedBy, play }: Props) {
  const title = video ? videoTitle(video) : "Loading…";
  const details = video && videoDetails(video);
  const picture = <VideoPicture video={video} className="w-20 min-[100rem]:w-28" />;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      {play ? (
        <button
          type="button"
          aria-label={`Play ${title} now`}
          title="Play now"
          disabled={play.disabled}
          onClick={play.onPlay}
          className="group relative shrink-0 rounded"
        >
          {picture}
          <span className="absolute inset-0 m-auto flex size-7 items-center justify-center rounded-full bg-black/60 text-white group-hover:bg-accent group-disabled:opacity-40">
            <Play aria-hidden className="size-4 fill-current" />
          </span>
        </button>
      ) : (
        picture
      )}
      <span className="min-w-0">
        <span className="line-clamp-3 text-sm font-medium wrap-anywhere sm:line-clamp-2">
          {title}
        </span>
        {details && <span className="block truncate text-xs text-muted">{details}</span>}
        {addedBy && <span className="block truncate text-xs text-muted">Added by {addedBy}</span>}
      </span>
    </span>
  );
}
