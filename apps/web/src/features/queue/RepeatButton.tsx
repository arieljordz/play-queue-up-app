import { Repeat } from "lucide-react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

export default function RepeatButton({ className = "" }: { className?: string }) {
  const ready = useRoom((state) => state.ready);
  const isRepeat = useRoom((state) => state.sync.shown.isRepeat);
  return (
    <IconButton
      icon={Repeat}
      label="Repeat this video"
      aria-pressed={isRepeat}
      disabled={!ready}
      className={className}
      onClick={() => run({ type: "playback.set", isRepeat: !isRepeat })}
    />
  );
}
