import { Pause, Play, Repeat, SkipForward } from "lucide-react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import Elapsed from "./Elapsed";
import VideoLabel from "./VideoLabel";
import Volume from "./Volume";

export default function NowPlaying() {
  const ready = useRoom((state) => state.ready);
  const { isPaused, isRepeat } = useRoom((state) => state.sync.shown);
  const item = useRoom((state) => state.sync.shown.items[0]);
  const video = useRoom((state) => item && state.videos[item.videoId]);

  return (
    <section
      aria-labelledby="now-playing"
      className="space-y-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-900"
    >
      <h2 id="now-playing" className="font-semibold">
        {item && isPaused ? "Paused" : "Now playing"}
      </h2>
      {item ? <VideoLabel video={video} /> : <p>Nothing. Add a video to start.</p>}
      {item && video && <Elapsed queueId={item.queueId} video={video} />}
      <div className="flex flex-wrap items-center gap-1">
        <IconButton
          icon={isPaused ? Play : Pause}
          label={isPaused ? "Play" : "Pause"}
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
        <Volume />
      </div>
    </section>
  );
}
