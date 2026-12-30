import { useRoom } from "../../live/roomStore";
import FavoriteButton from "../find/FavoriteButton";
import Elapsed from "./Elapsed";
import PlaybackButtons from "./PlaybackButtons";
import RepeatButton from "./RepeatButton";
import { videoDetails, VideoPicture, videoTitle, whoAdded } from "./VideoLabel";
import Volume from "./Volume";

export default function NowPlaying() {
  const isPaused = useRoom((state) => state.sync.shown.isPaused);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  // Only while a device really plays it.
  const isMoving = useRoom(
    ({ player: { progress } }) =>
      !isPaused && progress !== null && progress.playing && progress.queueId === item?.queueId,
  );

  return (
    <section aria-labelledby="now-playing" className="shrink-0">
      {/* Sizes inside follow the panel's width, which is not the screen's. */}
      <div className="@container space-y-3">
        {item ? (
          <div className="flex items-start gap-3">
            <VideoPicture video={video} square className="w-24 rounded-xl!" />
            <div className="min-w-0 flex-1">
              <h2
                id="now-playing"
                className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-accent-ink"
              >
                {isMoving && <Bars />}
                {isPaused ? "Paused" : "Now playing"}
              </h2>
              <p className="line-clamp-2 text-lg/snug font-extrabold wrap-anywhere">
                {video ? videoTitle(video) : "Loading…"}
              </p>
              {video && <p className="truncate text-sm text-muted">{videoDetails(video)}</p>}
              <p className="truncate text-sm text-muted empty:hidden">{whoAdded(item)}</p>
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
        {item && video && <Elapsed queueId={item.queueId} video={video} />}
        {/* Repeat and the speaker are at the ends. Its slider opens towards the buttons. */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <RepeatButton />
          <div className="col-start-2 flex items-center @xs:gap-2">
            <PlaybackButtons />
          </div>
          <div className="flex justify-end">
            <Volume />
          </div>
        </div>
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
