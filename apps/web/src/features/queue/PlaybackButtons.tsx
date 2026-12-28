import { Pause, Play, Repeat, SkipForward } from "lucide-react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

/** Repeat, play or pause, and next. They work from any device (Q9). */
export default function PlaybackButtons() {
  const ready = useRoom((state) => state.ready);
  const { isPaused, isRepeat } = useRoom((state) => state.sync.shown);
  const item = useRoom((state) => state.sync.shown.items[0]);
  return (
    <>
      <IconButton
        icon={Repeat}
        label="Repeat this video"
        aria-pressed={isRepeat}
        disabled={!ready}
        onClick={() => run({ type: "playback.set", isRepeat: !isRepeat })}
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
