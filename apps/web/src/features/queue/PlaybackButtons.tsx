import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { previous, run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

/** Previous, play or pause, and next. They work from any device (Q9). */
export default function PlaybackButtons() {
  const ready = useRoom((state) => state.ready);
  const isPaused = useRoom((state) => state.sync.shown.isPaused);
  const hasPlayed = useRoom((state) => state.sync.shown.history.length > 0);
  const item = useRoom((state) => state.sync.shown.items[0]);
  return (
    <>
      <IconButton
        icon={SkipBack}
        label="Previous"
        disabled={!ready || (!item && !hasPlayed)}
        onClick={previous}
      />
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
    </>
  );
}
