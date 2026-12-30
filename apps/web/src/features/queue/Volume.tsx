import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { run, useRoom } from "../../live/roomStore";
import { useUnfold } from "./useUnfold";

const SEND_MS = 150;
/** Key presses closer together than this are one change. The level shows as long. */
const KEYS_MS = 1000;
/** For unmuting when nothing louder is remembered. */
const FALLBACK = 50;

/**
 * The player's volume, not this device's (Q9). A speaker that opens a slider on its
 * left, so that it never moves away from under the mouse. With a mouse or the
 * keyboard the speaker mutes; a tap opens the slider, since fingers cannot hover.
 * Where there is room it is always open, on the right.
 */
export default function Volume({ always = false }: { always?: boolean }) {
  const ready = useRoom((state) => state.ready);
  const { volume, isMuted } = useRoom((state) => state.sync.shown);
  const { isOpen, tap, root, props } = useUnfold();
  // While sliding: where the slider is. Sent once it rests for a moment.
  const [sliding, setSliding] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const sending = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const isSilent = sliding === null ? isMuted || volume === 0 : sliding === 0;
  const shown = isSilent ? 0 : (sliding ?? volume);
  const text = isSilent ? "Muted" : `${shown}%`;
  const Icon = isSilent ? VolumeX : shown < 50 ? Volume1 : Volume2;

  // What unmuting brings back after sliding to 0: the level from before that
  // slide, not the last step on the way down.
  const isChanging = isDragging || isPressing || sliding !== null;
  const audible = useRef(FALLBACK);
  useEffect(() => {
    if (!isChanging && volume > 0) audible.current = volume;
  }, [isChanging, volume]);

  useEffect(
    () => () => {
      clearTimeout(sending.current);
      clearTimeout(pressing.current);
    },
    [],
  );
  // A drag ends wherever it is let go, also outside.
  useEffect(() => {
    if (!isDragging) return;
    const stop = () => setIsDragging(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [isDragging]);

  const slide = (value: number) => {
    setSliding(value);
    clearTimeout(sending.current);
    sending.current = setTimeout(() => {
      run({ type: "playback.set", volume: value, isMuted: false });
      setSliding(null);
    }, SEND_MS);
  };
  const press = () => {
    if (tap() && !always) return;
    // What was just slid to must not arrive after this.
    clearTimeout(sending.current);
    setSliding(null);
    if (!isSilent) run({ type: "playback.set", volume: shown, isMuted: true });
    else run({ type: "playback.set", volume: volume || audible.current, isMuted: false });
  };

  const isUnfolded = always || isOpen || isDragging;
  return (
    <div
      ref={root}
      {...props}
      title={text}
      className={`relative flex shrink-0 items-center ${always ? "" : "flex-row-reverse"}`}
    >
      <button
        type="button"
        aria-label={isSilent ? "Unmute" : "Mute"}
        disabled={!ready}
        onClick={press}
        className={`flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-hover disabled:opacity-40 ${isSilent ? "text-muted" : ""}`}
      >
        <Icon aria-hidden className="size-5" />
      </button>
      {/* Only its width closes, so the Tab key still finds the slider and opens it. */}
      <div
        className={`overflow-hidden transition-[width,opacity] duration-200 ${isUnfolded ? "w-22 pointer-coarse:w-26" : "w-0 opacity-0"}`}
      >
        <input
          type="range"
          aria-label="Volume"
          aria-valuetext={text}
          min={0}
          max={100}
          value={shown}
          disabled={!ready}
          onChange={(event) => slide(event.target.valueAsNumber)}
          onPointerDown={() => setIsDragging(true)}
          onKeyDown={({ key }) => {
            if (key === "Tab" || key === "Escape") return;
            setIsPressing(true);
            clearTimeout(pressing.current);
            pressing.current = setTimeout(() => setIsPressing(false), KEYS_MS);
          }}
          style={{ "--fill": `${shown}%` } as CSSProperties}
          className="volume-slider mx-1.5 block h-11 w-19 pointer-coarse:w-23"
        />
      </div>
      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-9 ${always ? "right-4" : "right-11"} rounded bg-ink px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-page tabular-nums transition-opacity ${isDragging || isPressing ? "" : "opacity-0"}`}
      >
        {text}
      </span>
    </div>
  );
}
