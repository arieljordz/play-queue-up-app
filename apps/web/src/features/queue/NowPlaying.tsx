import { Pause, Play, Repeat, SkipForward } from "lucide-react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import FavoriteButton from "../find/FavoriteButton";
import Elapsed from "./Elapsed";
import { videoDetails, VideoPicture, videoTitle } from "./VideoLabel";
import Volume from "./Volume";

export default function NowPlaying() {
  const ready = useRoom((state) => state.ready);
  const { isPaused, isRepeat } = useRoom((state) => state.sync.shown);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  // Only while a device really plays it.
  const isMoving = useRoom(
    ({ player: { progress } }) =>
      !isPaused && progress !== null && progress.playing && progress.queueId === item?.queueId,
  );

  return (
    <section
      aria-labelledby="now-playing"
      // Sizes inside follow the card's width, which is not the screen's.
      className="@container space-y-3 rounded-xl border border-l-4 border-line border-l-accent bg-surface p-3 sm:p-4"
    >
      {item ? (
        <div className="flex items-start gap-3">
          <VideoPicture video={video} className="w-24 @2xs:w-28 @sm:w-32 @md:w-40 @lg:w-52" />
          <div className="min-w-0 flex-1">
            <h2
              id="now-playing"
              className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-accent-ink"
            >
              {isMoving && <Bars />}
              {isPaused ? "Paused" : "Now playing"}
            </h2>
            <p className="line-clamp-3 font-semibold wrap-anywhere @lg:text-lg">
              {video ? videoTitle(video) : "Loading…"}
            </p>
            {video && <p className="truncate text-sm text-muted">{videoDetails(video)}</p>}
            {item.addedBy && <p className="truncate text-sm text-muted">Added by {item.addedBy}</p>}
          </div>
          {video && <FavoriteButton video={video} />}
        </div>
      ) : (
        <div>
          <h2 id="now-playing" className="font-semibold">
            Nothing is playing
          </h2>
          <p className="text-sm text-muted">The first video you add starts by itself.</p>
        </div>
      )}
      {/* The slider opens over the end of the progress bar, which gets shorter. */}
      <div className="-my-1 flex items-center gap-1">
        <div className="min-w-0 flex-1">
          {item && video && <Elapsed queueId={item.queueId} video={video} />}
        </div>
        <Volume />
      </div>
      <div className="flex flex-wrap items-center gap-1 @2xs:gap-2">
        <IconButton
          icon={isPaused ? Play : Pause}
          label={isPaused ? "Play" : "Pause"}
          className="size-12! rounded-full! bg-primary text-primary-ink hover:bg-primary-hover!"
          disabled={!ready || !item}
          onClick={() => run({ type: "playback.set", isPaused: !isPaused })}
        />
        <IconButton
          icon={SkipForward}
          label="Next"
          disabled={!ready || !item}
          onClick={() => item && run({ type: "queue.skip", queueId: item.queueId })}
        />
        <IconButton
          icon={Repeat}
          label="Repeat this video"
          aria-pressed={isRepeat}
          disabled={!ready}
          onClick={() => run({ type: "playback.set", isRepeat: !isRepeat })}
        />
      </div>
    </section>
  );
}

/** Three bars that move like a sound meter. They stand still with reduced motion. */
function Bars() {
  return (
    <span aria-hidden className="flex h-3 items-end gap-0.5">
      {["0s", "-0.6s", "-0.3s"].map((animationDelay) => (
        <span
          key={animationDelay}
          style={{ animationDelay }}
          className="h-full w-0.75 origin-bottom animate-meter bg-accent"
        />
      ))}
    </span>
  );
}
