import { useRoom } from "../../live/roomStore";
import NowPlaying from "./NowPlaying";
import UpNext from "./UpNext";

/** The room's queue: the playing video, and what is next. */
export default function QueueView() {
  const loaded = useRoom((state) => state.sync.rev >= 0);
  if (!loaded) return <p role="status">Loading the queue…</p>;
  return (
    <div className="space-y-6">
      <NowPlaying />
      <UpNext />
    </div>
  );
}
