import { useRoom } from "../../live/roomStore";
import NowPlaying from "./NowPlaying";
import TestVideos from "./TestVideos";
import ToastBar from "./ToastBar";
import UpNext from "./UpNext";

/** The room's queue: the playing video, what is next, and videos to add. */
export default function QueueView() {
  const loaded = useRoom((state) => state.sync.rev >= 0);
  if (!loaded) return <p role="status">Loading the queue…</p>;
  return (
    <div className="space-y-6 pb-20">
      <NowPlaying />
      <UpNext />
      <TestVideos />
      <ToastBar />
    </div>
  );
}
