import { ChevronDown, Volume1, Volume2, VolumeX } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

const SEND_MS = 150;

/**
 * The player's volume, not this device's. A button that says how loud it is, and
 * unfolds the slider on a row of its own. Goes last in a row that wraps.
 */
export default function Volume() {
  const ready = useRoom((state) => state.ready);
  const { volume, isMuted } = useRoom((state) => state.sync.shown);
  const [isOpen, setIsOpen] = useState(false);
  const panel = useId();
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

  const shown = sliding ?? volume;
  const isSilent = shown === 0 || (isMuted && sliding === null);
  const Icon = isSilent ? VolumeX : shown < 50 ? Volume1 : Volume2;
  const level = isMuted && sliding === null ? "Muted" : `${shown}%`;

  return (
    <>
      <button
        type="button"
        aria-label={`Volume: ${level}`}
        title="Volume"
        aria-expanded={isOpen}
        aria-controls={panel}
        onClick={() => setIsOpen(!isOpen)}
        className={`ml-auto flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm tabular-nums hover:bg-line aria-expanded:bg-raised ${isSilent ? "text-accent-ink" : ""}`}
      >
        <Icon aria-hidden className="size-5 shrink-0" />
        <span className="hidden @2xs:inline">{level}</span>
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={panel}
        hidden={!isOpen}
        className="flex w-full animate-appear items-center gap-2 rounded-lg bg-raised pr-3 [&[hidden]]:hidden"
      >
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
          value={shown}
          disabled={!ready}
          onChange={(event) => slide(event.target.valueAsNumber)}
          className="h-11 min-w-0 flex-1 accent-accent"
        />
      </div>
    </>
  );
}
