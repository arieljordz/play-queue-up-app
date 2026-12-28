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
      className="pointer-events-auto bg-surface short:hidden"
    >
      {video ? (
        <ElapsedLine queueId={item.queueId} video={video} />
      ) : (
        <div className="h-0.5 bg-line" />
      )}
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-1.5">
        <Link to="/room" className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
          <VideoPicture video={video} className="w-16" />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-accent-ink">
              {isPaused ? "Paused" : "Now playing"}
            </span>
            <span className="block truncate text-sm font-medium">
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
