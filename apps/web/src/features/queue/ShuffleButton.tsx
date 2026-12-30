import { Shuffle } from "lucide-react";
import { run, useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";

/** Mixes what is up next. The playing video stays (Q6). */
export default function ShuffleButton() {
  const disabled = useRoom((state) => !state.ready || state.sync.shown.items.length < 3);
  return (
    <IconButton
      icon={Shuffle}
      label="Shuffle"
      disabled={disabled}
      onClick={() =>
        run(
          { type: "queue.shuffle", seed: Math.floor(Math.random() * 2 ** 32) },
          { done: "Shuffled" },
        )
      }
    />
  );
}
