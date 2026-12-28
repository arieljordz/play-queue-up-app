import { useRoom } from "../../live/roomStore";
import NowPlaying from "./NowPlaying";
import UpNext from "./UpNext";

/** The room's queue: the playing video, and what is next. */
export default function QueueView() {
  const loaded = useRoom((state) => state.sync.rev >= 0);
  if (!loaded) return <p role="status">Loading the queue…</p>;
  return (
    <div className="space-y-4 lg:space-y-0 tall:in-data-split:flex tall:in-data-split:min-h-0 tall:in-data-split:flex-col">
      <NowPlaying />
      <div className="border-t border-line pt-3 lg:pb-2 tall:in-data-split:flex tall:in-data-split:min-h-0 tall:in-data-split:flex-col">
        <UpNext />
      </div>
    </div>
  );
}
