import { useRoom } from "../../live/roomStore";
import { ExternalLink, MonitorPlay } from "lucide-react";
import { useNow } from "../../ui/useNow";
import Button, { buttonClass } from "../../ui/Button";

/** Says whether something plays the room, and offers to play it here. */
export default function PlayerChoice({ onPlayHere }: { onPlayHere: (takeover: boolean) => void }) {
  const ready = useRoom((state) => state.ready);
  const { playerId, freeAt } = useRoom((state) => state.player);
  const now = useNow();
  const isTaken = playerId !== null && freeAt > now;

  if (isTaken) {
    return (
      <section
        aria-label="Player"
        className="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-raised px-4 py-0.5 text-sm lg:mx-3 lg:mt-3"
      >
        <p role="status" className="min-w-0 text-muted">
          Another device or tab is playing.
        </p>
        <button
          type="button"
          disabled={!ready}
          onClick={() => onPlayHere(true)}
          className="flex min-h-11 shrink-0 items-center gap-2 font-medium underline disabled:opacity-50"
        >
          <MonitorPlay aria-hidden className="size-4" />
          Play here
        </button>
      </section>
    );
  }
  return (
    <section
      aria-label="Player"
      className="shrink-0 space-y-2 rounded-xl bg-raised p-4 lg:mx-3 lg:mt-3"
    >
      <p role="status" className="text-sm">
        No device is playing this room.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button icon={MonitorPlay} disabled={!ready} onClick={() => onPlayHere(false)}>
          Play here
        </Button>
        <a href="/player" target="pqu-player" className={buttonClass("plain")}>
          <ExternalLink aria-hidden className="size-5 max-sm:size-4" />
          Open in its own tab
        </a>
      </div>
    </section>
  );
}
