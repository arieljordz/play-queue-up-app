import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

const SEND_MS = 150;

/** The player's volume, not this device's. */
export default function Volume() {
  const ready = useRoom((state) => state.ready);
  const { volume, isMuted } = useRoom((state) => state.sync.shown);
  // While sliding: where the slider is. Sent once it rests for a moment.
  const [sliding, setSliding] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const slide = (value: number) => {
    setSliding(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      run({ type: "playback.set", volume: value, isMuted: false });
      setSliding(null);
    }, SEND_MS);
  };

  return (
    <span className="flex min-w-48 flex-1 items-center gap-1">
      <IconButton
        icon={isMuted ? VolumeX : Volume2}
        label="Mute"
        aria-pressed={isMuted}
        disabled={!ready}
        onClick={() => run({ type: "playback.set", isMuted: !isMuted })}
      />
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={100}
        value={sliding ?? volume}
        disabled={!ready}
        onChange={(event) => slide(event.target.valueAsNumber)}
        className="h-11 w-full accent-teal-600"
      />
    </span>
  );
}
