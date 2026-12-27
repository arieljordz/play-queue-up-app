import { useRoom } from "../../live/roomStore";
import { ExternalLink, MonitorPlay } from "lucide-react";
import { useNow } from "../../ui/useNow";
import Button from "../../ui/Button";

/** Says whether something plays the room, and offers to play it here. */
export default function PlayerChoice({ onPlayHere }: { onPlayHere: (takeover: boolean) => void }) {
  const ready = useRoom((state) => state.ready);
  const { playerId, freeAt } = useRoom((state) => state.player);
  const now = useNow();
  const isTaken = playerId !== null && freeAt > now;

  return (
    <section
      aria-label="Player"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 sm:p-4"
    >
      <p
        role="status"
        className={`flex-1 text-sm sm:text-base ${isTaken ? "min-w-32" : "min-w-full sm:max-lg:min-w-40 min-[100rem]:min-w-40"}`}
      >
        {isTaken ? "Another device or tab is playing." : "No device is playing this room."}
      </p>
      <Button
        icon={MonitorPlay}
        look={isTaken ? "plain" : "main"}
        disabled={!ready}
        onClick={() => onPlayHere(isTaken)}
      >
        {isTaken ? "Play here instead" : "Play here"}
      </Button>
      {!isTaken && (
        <a
          href="/player"
          target="pqu-player"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-raised px-4 max-sm:gap-1.5 max-sm:px-3 font-medium hover:bg-line"
        >
          <ExternalLink aria-hidden className="size-5 max-sm:size-4" />
          Open in its own tab
        </a>
      )}
    </section>
  );
}
