import { Pause, Play, SkipForward } from "lucide-react";
import { Link } from "react-router";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { ElapsedLine } from "./Elapsed";
import { VideoPicture, videoTitle } from "./VideoLabel";

/** What is playing, on phones while another page than the queue is open (T6). */
export default function MiniPlayer() {
  const ready = useRoom((state) => state.ready);
  const isPaused = useRoom((state) => state.sync.shown.isPaused);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  if (!item) return null;

  return (
    <section
      aria-label={isPaused ? "Paused" : "Now playing"}
      className="pointer-events-auto mx-auto mb-1.5 w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-xl bg-hover shadow-lg short:hidden"
    >
      {video ? (
        <ElapsedLine queueId={item.queueId} video={video} />
      ) : (
        <div className="h-0.5 bg-line" />
      )}
      <div className="flex items-center gap-1 py-1.5 pr-1 pl-2">
        <Link to="/room/queue" className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
          <VideoPicture video={video} square className="w-11" />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-accent-ink">
              {isPaused ? "Paused" : "Now playing"}
            </span>
            <span className="block truncate text-sm font-bold">
              {video ? videoTitle(video) : "Loading…"}
            </span>
          </span>
        </Link>
        <IconButton
          icon={isPaused ? Play : Pause}
          label={isPaused ? "Play" : "Pause"}
          disabled={!ready}
          onClick={() => run({ type: "playback.set", isPaused: !isPaused })}
        />
        <IconButton
          icon={SkipForward}
          label="Next"
          disabled={!ready}
          onClick={() => run({ type: "queue.skip", queueId: item.queueId })}
        />
      </div>
    </section>
  );
}
