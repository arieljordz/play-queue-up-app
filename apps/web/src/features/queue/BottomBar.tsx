import { ExternalLink, ListVideo } from "lucide-react";
import { useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import FavoriteButton from "../find/FavoriteButton";
import Elapsed from "./Elapsed";
import PlaybackButtons from "./PlaybackButtons";
import RepeatButton from "./RepeatButton";
import ShuffleButton from "./ShuffleButton";
import { channelName, VideoPicture, videoTitle, whoAdded } from "./VideoLabel";
import Volume from "./Volume";

type Props = {
  /** Whether the queue is shown, and how to change that. Null: it has to stay. */
  queue: { isShown: boolean; toggle: () => void } | null;
};

/** On wide screens: what is playing, and its controls, below every page. */
export default function BottomBar({ queue }: Props) {
  const isPaused = useRoom((state) => state.sync.shown.isPaused);
  const loaded = useRoom((state) => state.sync.rev >= 0);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  const about = [video && channelName(video), item && whoAdded(item)];

  return (
    <section
      aria-label={item && isPaused ? "Paused" : "Now playing"}
      className="col-span-full grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-6 px-3"
    >
      <div className="flex min-w-0 items-center gap-3">
        <VideoPicture video={video} square className="w-14" />
        <div className="min-w-0">
          <p className="truncate font-bold" title={video && videoTitle(video)}>
            {video ? videoTitle(video) : loaded && !item ? "Nothing is playing" : "Loading…"}
          </p>
          <p className="truncate text-sm text-muted">
            {item || !loaded
              ? about.filter(Boolean).join(" · ")
              : "The first video you add starts by itself."}
          </p>
        </div>
        {video && <FavoriteButton video={video} />}
      </div>
      <div>
        <div className="flex items-center justify-center gap-3">
          <ShuffleButton />
          <PlaybackButtons />
          <RepeatButton />
        </div>
        {/* Keeps its height, so that the buttons stay where they are. */}
        <div className="h-5">
          {item && video && <Elapsed queueId={item.queueId} video={video} />}
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1">
        {queue && (
          <>
            <a
              href="/player"
              target="pqu-player"
              aria-label="Open the player in its own tab"
              title="Open the player in its own tab"
              className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-hover"
            >
              <ExternalLink aria-hidden className="size-5" />
            </a>
            <IconButton
              icon={ListVideo}
              label="Show the queue"
              aria-pressed={queue.isShown}
              onClick={queue.toggle}
            />
          </>
        )}
        <Volume always />
      </div>
    </section>
  );
}
