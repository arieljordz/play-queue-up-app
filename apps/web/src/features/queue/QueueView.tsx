import { useRoom } from "../../live/roomStore";
import { useIsWide } from "../../ui/useIsWide";
import NowPlaying from "./NowPlaying";
import UpNext from "./UpNext";

/** What is next. On phones also the playing video, which has a bar of its own on wide screens. */
export default function QueueView() {
  const isWide = useIsWide();
  const loaded = useRoom((state) => state.sync.rev >= 0);
  if (!loaded)
    return (
      <p role="status" className="lg:p-4">
        Loading the queue…
      </p>
    );
  if (isWide) return <UpNext hasShuffle={false} />;
  return (
    <div className="space-y-4">
      <NowPlaying />
      <div className="border-t border-line pt-3">
        <UpNext />
      </div>
    </div>
  );
}
