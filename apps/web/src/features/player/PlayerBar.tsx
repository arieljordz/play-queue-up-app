import type { Room } from "@pqu/shared";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { useRoom } from "../../live/roomStore";
import FavoriteButton from "../find/FavoriteButton";
import Elapsed from "../queue/Elapsed";
import PlaybackButtons from "../queue/PlaybackButtons";
import ToastBar from "../queue/ToastBar";
import RepeatButton from "../queue/RepeatButton";
import { videoTitle, whoAdded } from "../queue/VideoLabel";
import Volume from "../queue/Volume";
import FullScreenButton from "./FullScreenButton";

/** What is playing and its controls: in one row, or in two on an upright screen. */
export default function PlayerBar({ room }: { room: Room }) {
  const loaded = useRoom((state) => state.sync.rev >= 0);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  const title = video ? videoTitle(video) : loaded && !item ? "Nothing is playing" : "Loading…";

  return (
    <section
      aria-label="Now playing"
      className="flex items-center gap-x-3 border-y border-line bg-surface px-2 sm:px-3 beside:col-span-2 stacked:flex-col stacked:items-stretch stacked:gap-y-1 stacked:py-2"
    >
      <div className="relative flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
        <Link
          to="/room/queue"
          aria-label="Back to the queue"
          title="Back to the queue"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-line"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex gap-1 text-xs text-muted short:sr-only min-[100rem]:text-sm">
            <h1 className="truncate">{room.name}</h1>
            {item && whoAdded(item) && <p className="truncate">· {whoAdded(item)}</p>}
          </div>
          <p title={title} className="truncate font-semibold min-[100rem]:text-xl">
            {title}
          </p>
          {item && video && <Elapsed queueId={item.queueId} video={video} />}
        </div>
        {video && <FavoriteButton video={video} />}
        {/* Over the title for a moment: never over the video (P10) or the main buttons. */}
        <div className="absolute inset-x-0 top-1/2 z-10 -translate-y-1/2">
          <ToastBar />
        </div>
      </div>
      <div className="flex shrink-0 items-center sm:gap-1">
        <RepeatButton className="max-[21rem]:hidden" />
        <PlaybackButtons />
        {/* Its slider opens where only the title has to make room. */}
        <div className="order-first stacked:order-none stacked:ml-auto">
          <Volume />
        </div>
        {/* On the narrowest phones the slider needs its place. */}
        <FullScreenButton className="max-[23.5rem]:hidden" />
      </div>
    </section>
  );
}
