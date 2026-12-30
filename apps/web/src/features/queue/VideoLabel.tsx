import type { QueueItem, Video } from "@pqu/shared";
import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { formatTime } from "../../ui/time";

export const videoTitle = (video: Video) => video.title || "Removed from YouTube";

export const channelName = (video: Video) => video.channelTitle.replace(/ - Topic$/, "");

/** Who put it in the queue, if that is known. */
export const whoAdded = ({ auto, addedBy }: QueueItem) =>
  auto ? "Autoplay" : addedBy && `Added by ${addedBy}`;

/** The line below the title: length, and the channel or what else there is to say. */
export const videoDetails = (video: Video, about = video.channelTitle) =>
  video.title &&
  `${video.playable ? "" : "Cannot be played here · "}${formatTime(video.durationSec)} · ${about}`;

export function VideoPicture({
  video,
  className,
  square = false,
}: {
  video: Video | undefined;
  className: string;
  /** Cut to a square, for lists. */
  square?: boolean;
}) {
  return (
    <img
      src={video?.thumbnailUrl || undefined}
      alt=""
      loading="lazy"
      draggable={false}
      className={`${square ? "aspect-square" : "aspect-video"} shrink-0 rounded-lg bg-raised object-cover ${className}`}
    />
  );
}

type Props = {
  video: Video | undefined;
  /** Instead of the channel. */
  about?: string | undefined;
  /** Makes the picture a button that plays the video. */
  play?: { disabled: boolean; onPlay: () => void };
  /** Before the details. */
  mark?: ReactNode;
};

/** A video's picture, title, channel and length. */
export default function VideoLabel({ video, about, play, mark }: Props) {
  const title = video ? videoTitle(video) : "Loading…";
  const details = video && videoDetails(video, about);
  const picture = <VideoPicture video={video} square className="w-12 min-[100rem]:w-14" />;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      {play ? (
        <button
          type="button"
          aria-label={`Play ${title} now`}
          title="Play now"
          disabled={play.disabled}
          onClick={play.onPlay}
          className="group relative shrink-0 rounded-lg"
        >
          {picture}
          <span className="absolute inset-0 m-auto flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-0">
            <Play aria-hidden className="size-4 fill-current" />
          </span>
        </button>
      ) : (
        picture
      )}
      <span className="min-w-0">
        <span className="line-clamp-3 text-sm font-semibold wrap-anywhere sm:line-clamp-2">
          {title}
        </span>
        {details && (
          <span className="mt-0.5 block truncate text-xs text-muted">
            {mark}
            {details}
          </span>
        )}
      </span>
    </span>
  );
}
