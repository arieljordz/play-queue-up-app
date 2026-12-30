import type { Video } from "@pqu/shared";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { positionOf, seek, useRoom } from "../../live/roomStore";
import { formatTime } from "../../ui/time";
import { useNow } from "../../ui/useNow";

/** How far an arrow key goes. */
const STEP_S = 5;
/** Key presses closer together than this are one move. */
const KEYS_MS = 400;
const STEPS: Record<string, number> = {
  ArrowLeft: -STEP_S,
  ArrowDown: -STEP_S,
  ArrowRight: STEP_S,
  ArrowUp: STEP_S,
};

/** Where the playing video is. This device counts the seconds between updates. */
function useSeconds(queueId: string, length: number) {
  const player = useRoom((state) => state.player);
  const now = useNow();
  return Math.min(length, Math.floor(positionOf(player, queueId, now)));
}

type Props = { queueId: string; video: Video };

/** Only a line, for the top of a small player. */
export function ElapsedLine({ queueId, video }: Props) {
  const done = useSeconds(queueId, video.durationSec) / (video.durationSec || 1);
  return (
    <div aria-hidden className="h-0.5 bg-line">
      <div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${done})` }} />
    </div>
  );
}

/** The time, a bar that moves the video for the whole room (Q16), and the length. */
export default function Elapsed(props: Props) {
  // A new video starts over, also under a finger that is still sliding.
  return <SeekBar key={props.queueId} {...props} />;
}

function SeekBar({ queueId, video }: Props) {
  const length = video.durationSec;
  const ready = useRoom((state) => state.ready);
  const seconds = useSeconds(queueId, length);
  // While sliding: where the thumb is. The video moves once it is let go.
  const [sliding, setSliding] = useState<number | null>(null);
  const target = useRef<number | null>(null);
  const isDragging = useRef(false);
  const sending = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stopListening = useRef<() => void>(undefined);
  useEffect(
    () => () => {
      clearTimeout(sending.current);
      stopListening.current?.();
    },
    [],
  );

  const finish = () => {
    if (target.current !== null) seek(target.current);
    target.current = null;
    setSliding(null);
  };
  const slide = (to: number) => {
    target.current = Math.min(length, Math.max(0, to));
    setSliding(target.current);
    clearTimeout(sending.current);
    if (!isDragging.current) sending.current = setTimeout(finish, KEYS_MS);
  };
  // It is let go wherever that happens, also outside.
  const drag = () => {
    isDragging.current = true;
    clearTimeout(sending.current);
    const end = ({ type }: Event) => {
      isDragging.current = false;
      stopListening.current?.();
      // The finger went on to scroll the page.
      if (type === "pointercancel") target.current = null;
      sending.current = setTimeout(finish);
    };
    stopListening.current?.();
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    stopListening.current = () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  };
  const press = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    slide((target.current ?? seconds) + step);
  };

  const shown = sliding ?? seconds;
  return (
    <div className="flex items-center gap-3 text-xs text-muted tabular-nums">
      <span>{formatTime(shown)}</span>
      <input
        type="range"
        aria-label="Position in the video"
        aria-valuetext={`${formatTime(shown)} of ${formatTime(length)}`}
        min={0}
        max={length || 1}
        value={shown}
        disabled={!ready || length === 0}
        onChange={(event) => slide(event.target.valueAsNumber)}
        onPointerDown={drag}
        onKeyDown={press}
        style={{ "--fill": `${(100 * shown) / (length || 1)}%` } as CSSProperties}
        // Easier to hit than the line looks, without taking more room.
        className="slider seek-slider -my-1 block h-6 w-0 min-w-0 flex-1 pointer-coarse:-my-3.5 pointer-coarse:h-11"
      />
      <span>{formatTime(length)}</span>
    </div>
  );
}
